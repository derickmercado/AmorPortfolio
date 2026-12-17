"""Build site images from source/portfolio.pdf.

Reads the image specs exported from src/content (scripts/list-images.ts) and writes
public/images/<slug>/<name>-<width>.{avif,webp} plus src/content/image-manifest.json.

  embedded: pulls the original image (with its transparency mask) out of the PDF
  crop:     renders that part of the page at 400 DPI (sharp vector drawings)

Usage: npm run assets   (runs list-images.ts first, see package.json)
"""
import json
import os
import subprocess
import sys

import pymupdf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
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


def crop(doc, page_no, box):
    page = doc[page_no - 1]
    r = page.rect
    clip = pymupdf.Rect(box[0] * r.width, box[1] * r.height, box[2] * r.width, box[3] * r.height)
    pix = page.get_pixmap(dpi=CROP_DPI, clip=clip, alpha=False)
    return Image.frombytes('RGB', (pix.width, pix.height), pix.samples)


def main():
    doc = pymupdf.open(PDF)
    manifest = {}
    for s in specs():
        src, kind, source = s['src'], s['kind'], s['source']
        im = embedded(doc, source['page'], source['embedded']) if 'embedded' in source \
            else crop(doc, source['page'], source['crop'])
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
