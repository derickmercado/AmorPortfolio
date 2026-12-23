import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { projectBySlug, projects } from '../content/projects';
import type { PortfolioImage, Project, Section } from '../content/types';
import { Picture } from '../components/Picture';
import { ZoomViewer } from '../components/ZoomViewer';
import { ArrowLeft, ArrowRight, Magnify } from '../components/Icons';
import { ProjectHero } from '../components/ProjectHero';
import NotFound from './NotFound';
import './project.css';

/** Consecutive sections that share a `part` become one group in the page index. */
interface Group { key: string; anchor: string; label: string; part?: string; sections: { section: Section; anchor: string }[] }

const partId = (part: string) => part.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '-');

function groupSections(project: Project): Group[] {
  const groups: Group[] = [];
  project.sections.forEach((section, i) => {
    const anchor = `${section.id}-${i + 1}`;
    const last = groups[groups.length - 1];
    if (section.part && last?.part === section.part) last.sections.push({ section, anchor });
    else groups.push({ key: anchor, anchor: section.part ? partId(section.part) : anchor, label: section.part ?? section.title, part: section.part, sections: [{ section, anchor }] });
  });
  return groups;
}

/** Choose a layout from what a section holds. */
function layoutFor(images: PortfolioImage[]) {
  const drawings = images.every((i) => i.kind !== 'render' && i.kind !== 'photo');
  if (images.length === 1) return drawings ? 'single-drawing' : 'single';
  if (drawings) return 'drawings';
  return images.length % 3 === 0 || images.length > 4 ? 'grid-3' : 'grid-2';
}

const sizesFor: Record<string, string> = {
  single: '(max-width: 900px) 100vw, 80rem',
  'single-drawing': '(max-width: 900px) 100vw, 80rem',
  drawings: '(max-width: 900px) 100vw, 45vw',
  'grid-2': '(max-width: 700px) 100vw, 45vw',
  'grid-3': '(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 30vw',
};

function Figures({ images, onOpen }: { images: PortfolioImage[]; onOpen: (index: number) => void }) {
  const layout = layoutFor(images);
  return (
    <div className={`figures figures--${layout}`}>
      {images.map((image, k) => (
        <figure key={image.id} className={`figure figure--${image.kind}`}>
          <button className="figure__open" onClick={() => onOpen(k)} aria-label={`Enlarge ${image.zoomable ? 'drawing' : 'image'}: ${image.caption ?? image.alt}`}>
            <Picture image={image} sizes={sizesFor[layout]} />
            <span className="figure__badge" aria-hidden="true"><Magnify /></span>
          </button>
          {(image.caption || image.legend) && (
            <figcaption>
              {image.caption}
              {image.legend && (
                <ol className="figure__legend" aria-label="Legend">
                  {image.legend.map((l) => <li key={l}>{l}</li>)}
                </ol>
              )}
            </figcaption>
          )}
        </figure>
      ))}
    </div>
  );
}

/** The section being read: the last one whose top has passed under the section bar, or the last at the page's end. */
function useCurrentSection(ids: string[]) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const bar = document.querySelector('.project-index')?.getBoundingClientRect().bottom ?? 0;
      let now = '';
      for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= bar + 40) now = id; }
      setCurrent(now);
    };
    const later = () => { frame ||= requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    const sizes = new ResizeObserver(later); sizes.observe(document.body);
    return () => { cancelAnimationFrame(frame); sizes.disconnect(); window.removeEventListener('scroll', later); window.removeEventListener('resize', later); };
  }, [ids]);
  // keep the marked link in sight when the bar itself scrolls sideways (phones)
  useEffect(() => {
    const link = document.querySelector<HTMLElement>('.project-index a[aria-current]'), bar = link?.closest('ul');
    if (link && bar) bar.scrollTo({ left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2, behavior: 'instant' });
  }, [current]);
  return current;
}

export default function ProjectPage() {
  const { slug = '' } = useParams();
  const project = projectBySlug(slug);
  const [zoom, setZoom] = useState<{ items: PortfolioImage[]; index: number } | null>(null);
  const groups = useMemo(() => (project ? groupSections(project) : []), [project]);

  // Deep links such as /projects/x#plans-2: the page is lazy-loaded, so scroll once it exists.
  // A link into a part that is shown short opens the whole part first.
  const { hash } = useLocation();
  const [open, setOpen] = useState<string[]>([]);
  const [allDims, setAllDims] = useState(false);
  useEffect(() => { setOpen([]); setAllDims(false); setZoom(null); }, [project]);
  useEffect(() => {
    if (!hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const part = groups.find((g) => g.part && g.sections.some((s) => s.anchor === id))?.part;
    if (part) setOpen((o) => (o.includes(part) ? o : [...o, part]));
    // after the router's ScrollRestoration has run
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' }), 80);
    return () => window.clearTimeout(t);
  }, [hash, project, groups]);

  const current = useCurrentSection(useMemo(() => ['overview', ...groups.map((g) => g.anchor)], [groups]));

  if (!project) return <NotFound />;

  const i = projects.indexOf(project);
  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];

  return (
    <article className="project">
      <ProjectHero project={project} />

      <nav className="project-index" aria-label={`${project.title} sections`}>
        <ul className="container">
          {[{ anchor: 'overview', label: 'Overview' }, ...groups].map((g) => (
            <li key={g.anchor}><a href={`#${g.anchor}`} aria-current={current === g.anchor ? 'true' : undefined}>{g.label}</a></li>
          ))}
        </ul>
      </nav>

      <section id="overview" className="container project-overview" aria-labelledby="overview-title">
        <div>
          <h2 id="overview-title" className="heading-lg">Overview</h2>
          <hr className="rule rule--short" />
        </div>
        <div className="prose">
          {project.intro.map((p, k) => <p key={k}>{p}</p>)}
        </div>
        {project.dimensions.length > 0 && (
          <aside className="project-dims" aria-labelledby="dims-title">
            <h3 id="dims-title" className="eyebrow">Dimensions from the drawings</h3>
            {project.mainDimensions && (
              <dl className="project-dims__main">
                {project.mainDimensions.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}
              </dl>
            )}
            {(!project.mainDimensions || allDims) && (
              <dl id="all-dims">
                {project.dimensions.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}
              </dl>
            )}
            {project.mainDimensions && (
              <button className="text-btn" aria-expanded={allDims} aria-controls="all-dims" onClick={() => setAllDims((v) => !v)}>
                {allDims ? 'Show fewer dimensions' : 'Show all dimensions'}
              </button>
            )}
          </aside>
        )}
      </section>

      {groups.map((g) => {
        const summary = project.parts?.find((p) => p.part === g.part), short = !!summary && !open.includes(summary.part);
        const key = summary ? g.sections.flatMap(({ section }) => section.images).filter((i) => summary.images.includes(i.id.slice(project.slug.length + 1))) : [];
        return (
          <div key={g.key} id={g.part ? g.anchor : undefined} className={g.part ? 'project-part' : undefined}>
            {g.part && (
              <div className="container project-part__head">
                <p className="eyebrow">Part of {project.title}</p>
                <h2 className="heading-xl project-part__title">{g.part}</h2>
              </div>
            )}
            {short && (
              <div className="container project-section">
                <div className="prose project-section__body"><p>{summary.text}</p></div>
                <Figures images={key} onOpen={(index) => setZoom({ items: key, index })} />
              </div>
            )}
            {!short && g.sections.map(({ section, anchor }) => {
              const Heading = g.part ? 'h3' : 'h2';
              return (
                <section key={anchor} id={anchor} className="container project-section" aria-label={g.part ? `${section.title}, ${g.part}` : section.title}>
                  <div className="project-section__head">
                    <Heading className="heading-lg">{section.title}</Heading>
                    <hr className="rule" />
                  </div>
                  {section.body && section.body.length > 0 && (
                    <div className="prose project-section__body">{section.body.map((p, k) => <p key={k}>{p}</p>)}</div>
                  )}
                  {section.steps && (
                    <ol className="project-steps">
                      {section.steps.map((st) => (
                        <li key={st.label}>
                          <span className="project-steps__label">{st.label}</span>
                          <p>{st.text}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <Figures images={section.images} onOpen={(index) => setZoom({ items: section.images, index })} />
                </section>
              );
            })}
            {summary && (
              <div className="container project-part__more">
                <button
                  className="btn"
                  aria-expanded={!short}
                  onClick={() => {
                    setOpen((o) => (short ? [...o, summary.part] : o.filter((p) => p !== summary.part)));
                    if (!short) requestAnimationFrame(() => document.getElementById(g.anchor)?.scrollIntoView({ block: 'start', behavior: 'instant' }));
                  }}
                >
                  {short ? 'Show all drawings' : 'Show fewer drawings'}
                  <span className="visually-hidden"> of the {summary.part}</span>
                </button>
              </div>
            )}
          </div>
        );
      })}

      <nav className="container project-pager" aria-label="More projects">
        <Link to={`/projects/${prev.slug}`} className="project-pager__link">
          <ArrowLeft />
          <span><span className="eyebrow">Previous</span><span className="heading-md">{prev.title}</span></span>
        </Link>
        <Link to={`/projects/${next.slug}`} className="project-pager__link project-pager__link--next">
          <span><span className="eyebrow">Next</span><span className="heading-md">{next.title}</span></span>
          <ArrowRight />
        </Link>
      </nav>

      {zoom && (
        <ZoomViewer
          items={zoom.items}
          index={zoom.index}
          onIndex={(index) => setZoom({ ...zoom, index })}
          onClose={() => setZoom(null)}
        />
      )}
    </article>
  );
}
