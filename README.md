# Justenia Batula — architecture portfolio

Vite + React + TypeScript, React Three Fiber / drei, GSAP, React Router. Static build for Vercel.

```
npm install
npm run dev        # local development
npm run build      # type-check and build to dist/
npm run preview    # serve dist/ on http://localhost:4173
```

Deploy: import the folder in Vercel (framework preset "Vite"; build `npm run build`, output `dist`).
`vercel.json` routes every page to the app and sets cache headers.

Content and assets
- All text lives in `src/content/projects.ts` and `src/content/profile.ts`, taken from
  `source/portfolio.pdf`. Open questions about that text: `docs/content-review.md`.
- `npm run assets` rebuilds every image from the PDF (AVIF + WebP, several widths) into
  `public/images/` and writes `src/content/image-manifest.json`. Needs Python with PyMuPDF and Pillow.
- `npm run models` compresses GLB files from `source/models/` into `public/models/`.
  See `docs/models.md` for how a real model replaces a simplified massing model.

Testing switches
- `?webgl=0` on any URL shows the image-only fallback used when WebGL is unavailable.
