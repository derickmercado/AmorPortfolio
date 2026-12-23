# Justenia Batula — architecture portfolio

Vite + React + TypeScript, React Three Fiber / drei, GSAP, React Router. Static build for Vercel.

```
npm install
npm run dev        # local development
npm run build      # type-check, build to dist/ and write one HTML file per page
npm run preview    # serve dist/ on http://localhost:4173
```

Deploy: import the folder in Vercel (framework preset "Vite"; build `npm run build`, output `dist`).
`vercel.json` serves the page files without `.html` and sets cache headers.

Pages
- `scripts/prerender.mjs` (part of the build) writes every route as HTML with its own title, description,
  canonical link and share image, plus `404.html` (served with status 404 for unknown addresses),
  `robots.txt` and `sitemap.xml`. Titles and descriptions: `src/content/meta.ts`.
- **If the domain changes, change `SITE` in `src/content/meta.ts`.**
- The site opens on the renders. The 3D code and model load only after "Explore in 3D".

Content and assets
- All text lives in `src/content/projects.ts` and `src/content/profile.ts`, taken from
  `source/portfolio.pdf`. Open questions about that text: `docs/content-review.md`.
- `npm run assets` rebuilds every image from the PDF (AVIF + WebP, several widths) into
  `public/images/` and writes `src/content/image-manifest.json`. Needs Python with PyMuPDF and Pillow.
- `npm run models` compresses GLB files from `source/models/` into `public/models/`.
  See `docs/models.md` for how a real model replaces a simplified model.

Testing switches
- `?debug3d` on a project page exposes the camera and the walker (`window.__viewer`, `window.__walk`) for checks.
- `?webgl=0` on any URL shows the image-only fallback used when WebGL is unavailable.
