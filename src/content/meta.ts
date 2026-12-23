import { profile } from './profile';
import { projects } from './projects';
import type { PortfolioImage } from './types';

/** Public address of the site, for canonical links, share images and the sitemap. Change it here if the domain changes. */
export const SITE = 'https://amor-portfolio-lilac.vercel.app';

export interface PageMeta { path: string; title: string; description: string; image: PortfolioImage; ogImage: string }

const page = (path: string, title: string, description: string, image: PortfolioImage, name: string): PageMeta =>
  ({ path, title, description, image, ogImage: `/og/${name}.jpg` });

/** First sentences of a text, up to a length search results show in full. */
const short = (text: string) => {
  const sentences = text.match(/[^.?!]+[.?!]+/g) ?? [text];
  let out = '';
  for (const s of sentences) { if (out && (out + s).length > 200) break; out += s; }
  return out.trim();
};

const cover = projects[0].hero;

export const pages: PageMeta[] = [
  page('/', `${profile.name}: Architecture Portfolio`, `Architecture portfolio of ${profile.name}, ${profile.title.toLowerCase()} in ${profile.location}.`, cover, 'home'),
  page('/projects', `Projects: ${profile.name}`, `Four architecture projects by ${profile.name}: ${projects.map((p) => p.title).join(', ')}.`, cover, 'home'),
  ...projects.map((p) => page(`/projects/${p.slug}`, `${p.title}: ${profile.name}`, short(p.intro[0]), p.hero, p.slug)),
  page('/about', `About: ${profile.name}`, `${profile.name}, ${profile.title.toLowerCase()} in ${profile.location}: experience, education, honours and software.`, cover, 'home'),
  page('/contact', `Contact: ${profile.name}`, `Contact ${profile.name} by email, or download the portfolio as a PDF.`, cover, 'home'),
];

export const notFound: Pick<PageMeta, 'title' | 'description'> = { title: `Page not found: ${profile.name}`, description: 'The page you were looking for does not exist.' };

export const metaFor = (path: string) => pages.find((p) => p.path === (path.replace(/\/+$/, '') || '/'));
