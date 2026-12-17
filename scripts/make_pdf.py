"""Web copy of the portfolio PDF: phone number removed, images recompressed.
Usage: python -I scripts/make_pdf.py source/portfolio.pdf public/downloads/justenia-batula-portfolio.pdf"""
import re, sys, pymupdf
src, out = sys.argv[1], sys.argv[2]
doc = pymupdf.open(src)
p = doc[1]
# find the Philippine mobile number (+63 ...) by pattern, so the number itself is not stored here
PHONE = re.compile(r'\+63[\d\s-]{9,}')
numbers = {m.group().strip() for m in PHONE.finditer(p.get_text())}
assert numbers, 'phone number not found on page 2'
hits = [r for n in numbers for r in p.search_for(n)]
for r in hits:
    # cover the number and the phone icon just to its left
    p.add_redact_annot(pymupdf.Rect(r.x0 - 22, r.y0 - 4, r.x1 + 2, r.y1 + 4), fill=(1, 1, 1))
p.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS, graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED)
doc.rewrite_images(dpi_threshold=180, dpi_target=150, quality=72)
doc.save(out, garbage=4, deflate=True)
check = pymupdf.open(out)
assert not PHONE.search(check[1].get_text()), 'phone number still present'
print('ok', out)
