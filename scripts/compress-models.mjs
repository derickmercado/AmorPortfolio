// Clean up and compress building models for the web.
//
//   source/models/<project-slug>.glb  ->  public/models/<project-slug>.glb
//
// Steps: remove unused data, merge duplicate meshes/materials, weld vertices,
// resize textures to at most 2048 px and re-encode them as WebP, then Draco-compress
// geometry. Warns when a result is over the 10 MB target.
// Usage: npm run models          (all files in source/models)
//        npm run models -- a.glb (just one)
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, prune, resample, textureCompress, weld } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const SRC = 'source/models';
const OUT = 'public/models';
const LIMIT_MB = 10;
const SLUGS = ['rio-verde-center', 'two-storey-residence', 'modular-coffee-shop', 'bgc-pulse-station'];

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(SRC).filter((f) => f.toLowerCase().endsWith('.glb')).map((f) => join(SRC, f));

if (!files.length) {
  console.log(`No .glb files in ${SRC}. Name them after a project slug: ${SLUGS.join(', ')}`);
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
let failed = false;
for (const file of files) {
  const name = basename(file);
  const slug = name.replace(/\.glb$/i, '');
  if (!SLUGS.includes(slug)) console.warn(`! ${name}: not a project slug (${SLUGS.join(', ')}); the site will not load it`);
  const doc = await io.read(file);
  await doc.transform(
    prune(),
    dedup(),
    weld(),
    resample(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048] }),
    draco({ method: 'edgebreaker' }),
  );
  const out = join(OUT, name);
  await io.write(out, doc);
  const before = statSync(file).size / 1e6, after = statSync(out).size / 1e6;
  const flag = after > LIMIT_MB ? `  OVER ${LIMIT_MB} MB TARGET` : '';
  if (after > LIMIT_MB) failed = true;
  console.log(`${name}: ${before.toFixed(2)} MB -> ${after.toFixed(2)} MB${flag}`);
}
process.exit(failed ? 1 : 0);
