"""Build site images from source/portfolio.pdf.

Reads the image specs exported from src/content (scripts/list-images.ts) and writes
public/images/<slug>/<name>-<width>.{avif,webp} plus src/content/image-manifest.json.

  embedded: pulls the original image (with its transparency mask) out of the PDF
  crop:     renders that part of the page at 400 DPI (sharp vector drawings)

Usage: npm run assets   (runs list-images.ts first, see package.json)
"""
import json
import math
import os
import subprocess
import sys

import pymupdf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGINALS = os.path.join(ROOT, 'source', 'originals')
PDF = os.path.join(ROOT, 'source', 'portfolio.pdf')
OUT = os.path.join(ROOT, 'public')
MANIFEST = os.path.join(ROOT, 'src', 'content', 'image-manifest.json')

RENDER_WIDTHS = [640, 1024, 1600, 2400]
DRAWING_WIDTHS = [800, 1600, 3200]
CROP_DPI = 400


def specs():
    out = subprocess.run(['node', os.path.join(ROOT, 'scripts', 'list-images.ts')],
                         check=True, capture_output=True, text=True, cwd=ROOT).stdout
    return json.loads(out)


def embedded(doc, page_no, name):
    """name is p<page>_<index>_<w>x<h>.<ext>, index into page.get_images()."""
    index = int(name.split('_')[1])
    xref, smask = doc[page_no - 1].get_images(full=True)[index][:2]
    pix = pymupdf.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 4:  # CMYK -> RGB
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    if smask:
        pix = pymupdf.Pixmap(pix, pymupdf.Pixmap(doc, smask))
    mode = 'RGBA' if pix.alpha else 'RGB'
    im = Image.frombytes(mode, (pix.width, pix.height), pix.samples)
    if mode == 'RGBA':  # flatten onto the page's white
        bg = Image.new('RGB', im.size, 'white')
        bg.paste(im, mask=im.split()[3])
        im = bg
    return im


def page_copy(doc, page_no):
    """A one-page copy we can modify without touching the source PDF."""
    tmp = pymupdf.open()
    tmp.insert_pdf(doc, from_page=page_no - 1, to_page=page_no - 1)
    return tmp, tmp[0]


def shown_colour(page, bbox):
    """Colour the text actually shows on the page (it may sit under a fade layer)."""
    pix = page.get_pixmap(dpi=600, clip=pymupdf.Rect(bbox), alpha=False)
    im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    px = sorted(im.getdata(), key=lambda c: sum(c))
    r, g, b = px[max(0, len(px) // 50)]  # darkest 2%: the glyph ink
    return (r / 255, g / 255, b / 255)


def fix_text(tmp, page, fixes):
    """Swap words in the PDF's text layer. Each replacement letter is placed where the original
    letters were (keeping the letter-spacing), in the same embedded font, size and shown colour."""
    fonts = {f[3].split('+')[-1]: f[0] for f in page.get_fonts(full=True)}
    redo = []
    for block in page.get_text('rawdict')['blocks']:
        for line in block.get('lines', []):
            for span in line['spans']:
                chars = span['chars']
                text = ''.join(c['c'] for c in chars)
                new = text
                for find, repl in fixes:
                    new = new.replace(find, repl)
                if new == text:
                    continue
                old_x = [c['origin'][0] for c in chars]
                xref = fonts.get(span['font'])
                font = pymupdf.Font(fontbuffer=tmp.extract_font(xref)[3]) if xref else pymupdf.Font('helv')
                size = span['size']
                # letter-spacing the designer used = measured gap minus the font's own advance
                gaps = [old_x[i + 1] - old_x[i] - font.text_length(text[i], size) for i in range(len(text) - 1)]
                track = sorted(gaps)[len(gaps) // 2] if gaps else 0
                xs, x = [], old_x[0]
                for ch in new:
                    xs.append(x)
                    x += font.text_length(ch, size) + track
                y = chars[0]['origin'][1]
                redo.append(dict(font=span['font'], size=span['size'], chars=list(zip(new, xs)), y=y,
                                 origin=chars[0]['origin'], dir=line['dir'],
                                 colour=shown_colour(page, span['bbox'])))
                page.add_redact_annot(pymupdf.Rect(span['bbox']), fill=False)
    return fonts, redo


def crop(doc, source):
    page_no, box = source['page'], source['crop']
    mods = source.get('hideImages') or source.get('hideText') or source.get('textFix')
    tmp, page = page_copy(doc, page_no) if mods else (None, doc[page_no - 1])
    r = page.rect
    redo, fonts = [], {}
    if mods:
        images = page.get_images(full=True)
        for xref in {images[idx][0] for idx in source.get('hideImages', [])}:  # a fade layer may be reused
            page.delete_image(xref)
        for hx0, hy0, hx1, hy1 in source.get('hideText', []):
            page.add_redact_annot(pymupdf.Rect(hx0 * r.width, hy0 * r.height, hx1 * r.width, hy1 * r.height), fill=False)
        if source.get('textFix'):
            fonts, redo = fix_text(tmp, page, source['textFix'])
        page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE,
                              graphics=pymupdf.PDF_REDACT_LINE_ART_NONE,
                              text=pymupdf.PDF_REDACT_TEXT_REMOVE)
        for i, item in enumerate(redo):
            xref = fonts.get(item['font'])
            name = f'fix{i}'
            if xref:
                page.insert_font(fontname=name, fontbuffer=tmp.extract_font(xref)[3])
            else:
                name = 'helv'
            ox, oy = item['origin']
            dx, dy = item['dir']  # baseline direction; labels that follow a road are rotated
            angle = math.degrees(math.atan2(dy, dx))
            for ch, x in item['chars']:
                if not ch.strip():
                    continue
                t = x - item['chars'][0][1]
                pos = pymupdf.Point(ox + t * dx, oy + t * dy)
                page.insert_text(pos, ch, fontsize=item['size'], fontname=name, color=item['colour'],
                                 morph=(pos, pymupdf.Matrix(-angle)) if abs(angle) > 0.05 else None)
    clip = pymupdf.Rect(box[0] * r.width, box[1] * r.height, box[2] * r.width, box[3] * r.height)
    zoom = (CROP_DPI / 72) if not source.get('width') else source['width'] / clip.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=clip, alpha=False)
    im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
    if source.get('trim'):
        im = trim_white(im)
    return im


def original(source):
    """An export she supplied (source/originals/...), flattened onto white, optionally cropped."""
    im = Image.open(os.path.join(ORIGINALS, source['file']))
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGB', im.size, 'white')
        bg.paste(im, mask=im.split()[3])
        im = bg
    else:
        im = im.convert('RGB')
    if source.get('crop'):
        x0, y0, x1, y1 = source['crop']
        im = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
    if source.get('trim'):
        im = trim_white(im)
    return im


def trim_white(im, level=253):
    """Drop rows/columns at the edges that are pure white (left by the page's clipping)."""
    g = im.convert('L')
    w, h = g.size
    px = g.load()
    full = lambda xs, ys: all(px[x, y] >= level for x in xs for y in ys)
    x0, x1, y0, y1 = 0, w, 0, h
    while x0 < x1 - 1 and full([x0], range(0, h, 2)): x0 += 1
    while x1 - 1 > x0 and full([x1 - 1], range(0, h, 2)): x1 -= 1
    while y0 < y1 - 1 and full(range(0, w, 2), [y0]): y0 += 1
    while y1 - 1 > y0 and full(range(0, w, 2), [y1 - 1]): y1 -= 1
    return im.crop((x0, y0, x1, y1))


def main():
    doc = pymupdf.open(PDF)
    manifest = {}
    for s in specs():
        src, kind, source = s['src'], s['kind'], s['source']
        if 'file' in source:
            im = original(source)
        elif 'embedded' in source:
            im = embedded(doc, source['page'], source['embedded'])
        else:
            im = crop(doc, source)
        native = im.width
        targets = DRAWING_WIDTHS if kind in ('drawing', 'diagram', 'map') else RENDER_WIDTHS
        widths = sorted({w for w in targets if w < native} | {min(native, targets[-1])})
        folder = os.path.join(OUT, os.path.dirname(src.lstrip('/')))
        os.makedirs(folder, exist_ok=True)
        base = os.path.join(OUT, src.lstrip('/'))
        for w in widths:
            h = round(im.height * w / im.width)
            r = im.resize((w, h), Image.LANCZOS) if w != im.width else im
            r.save(f'{base}-{w}.webp', 'WEBP', quality=82, method=6)
            r.save(f'{base}-{w}.avif', 'AVIF', quality=60, speed=6)
        manifest[src] = {'width': im.width, 'height': im.height, 'widths': widths}
        print(f'{src}: native {native}px -> {widths}', file=sys.stderr)
    with open(MANIFEST, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=1)
    print(f'{len(manifest)} images', file=sys.stderr)


if __name__ == '__main__':
    main()
