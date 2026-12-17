// Prints every image spec from the content files as JSON, for build_assets.py.
import { projects } from '../src/content/projects.ts';
import { profile } from '../src/content/profile.ts';
import type { PortfolioImage } from '../src/content/types.ts';

const all: PortfolioImage[] = [profile.photo];
for (const p of projects) {
  all.push(p.hero);
  for (const s of p.sections) all.push(...s.images);
}
const ids = new Set<string>();
for (const i of all) {
  if (ids.has(i.src)) throw new Error(`Duplicate image src ${i.src}`);
  ids.add(i.src);
}
process.stdout.write(JSON.stringify(all.map(({ src, kind, source }) => ({ src, kind, source })), null, 1));
