// After `vite build`: writes one HTML file per route with its own title, description, canonical link and
// share image, plus 404.html, robots.txt and sitemap.xml. Run by `npm run build`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import sharp from 'sharp';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const { render, pages, notFound, imageEntry, SITE } = await vite.ssrLoadModule('/src/prerender.tsx');
  const template = readFileSync('dist/index.html', 'utf8');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const head = (m) => [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    ...(m.path ? [
      `<link rel="canonical" href="${SITE}${m.path}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${esc(m.title)}" />`,
      `<meta property="og:description" content="${esc(m.description)}" />`,
      `<meta property="og:url" content="${SITE}${m.path}" />`,
      `<meta property="og:image" content="${SITE}${m.ogImage}" />`,
      `<meta property="og:image:alt" content="${esc(m.image.alt)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    ] : ['<meta name="robots" content="noindex" />']),
  ].join('\n    ');
  const write = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
  const html = async (path, m) => template
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/<title>.*?<\/title>/s, () => head(m))
    .replace('<div id="root"></div>', `<div id="root">${'\u0000'}</div>`)
    .split('\u0000').join(await render(path));

  for (const m of pages) write(m.path === '/' ? 'dist/index.html' : `dist${m.path}.html`, await html(m.path, m));
  write('dist/404.html', await html('/404', notFound));

  // share images as JPEG, which every link preview can show
  mkdirSync('dist/og', { recursive: true });
  for (const [out, image] of new Map(pages.map((m) => [m.ogImage, m.image]))) {
    const { widths } = imageEntry(image);
    await sharp(`public${image.src}-${widths.at(-1)}.webp`).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toFile(`dist${out}`);
  }

  write('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  write('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((m) => `  <url><loc>${SITE}${m.path}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(`prerendered ${pages.length} pages, 404.html, robots.txt and sitemap.xml`);
} finally {
  await vite.close();
}
