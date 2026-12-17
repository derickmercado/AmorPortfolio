import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { projectBySlug, projects } from '../content/projects';
import type { PortfolioImage, Project, Section } from '../content/types';
import { profile } from '../content/profile';
import { Picture } from '../components/Picture';
import { ZoomViewer } from '../components/ZoomViewer';
import { ArrowLeft, ArrowRight, Magnify } from '../components/Icons';
import { ProjectHero } from '../components/ProjectHero';
import NotFound from './NotFound';
import './project.css';

/** Consecutive sections that share a `part` become one group in the page index. */
interface Group { key: string; label: string; part?: string; sections: { section: Section; anchor: string }[] }

function groupSections(project: Project): Group[] {
  const groups: Group[] = [];
  project.sections.forEach((section, i) => {
    const anchor = `${section.id}-${i + 1}`;
    const last = groups[groups.length - 1];
    if (section.part && last?.part === section.part) last.sections.push({ section, anchor });
    else groups.push({ key: anchor, label: section.part ?? section.title, part: section.part, sections: [{ section, anchor }] });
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

export default function ProjectPage() {
  const { slug = '' } = useParams();
  const project = projectBySlug(slug);
  const [zoom, setZoom] = useState<{ items: PortfolioImage[]; index: number } | null>(null);
  const groups = useMemo(() => (project ? groupSections(project) : []), [project]);

  useEffect(() => {
    if (project) document.title = `${project.title}: ${profile.name}`;
  }, [project]);

  // Deep links such as /projects/x#plans-2: the page is lazy-loaded, so scroll once it exists.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    // after the router's ScrollRestoration has run
    const t = window.setTimeout(() => el?.scrollIntoView({ block: 'start', behavior: 'instant' }), 80);
    return () => window.clearTimeout(t);
  }, [hash, project]);

  if (!project) return <NotFound />;

  const i = projects.indexOf(project);
  const prev = projects[(i - 1 + projects.length) % projects.length];
  const next = projects[(i + 1) % projects.length];

  return (
    <article className="project">
      <ProjectHero project={project} />

      <nav className="project-index" aria-label={`${project.title} sections`}>
        <ul className="container">
          <li><a href="#overview">Overview</a></li>
          {groups.map((g) => <li key={g.key}><a href={`#${g.sections[0].anchor}`}>{g.label}</a></li>)}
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
            <dl>
              {project.dimensions.map((d) => (
                <div key={d.label}>
                  <dt>{d.label}</dt>
                  <dd>{d.value} <span className="project-dims__page">p.{d.page}</span></dd>
                </div>
              ))}
            </dl>
            <p className="project-dims__note">Values as printed on the drawings, with their PDF page.</p>
          </aside>
        )}
      </section>

      {groups.map((g) => (
        <div key={g.key} className={g.part ? 'project-part' : undefined}>
          {g.part && (
            <div className="container project-part__head">
              <p className="eyebrow">Part of {project.title}</p>
              <h2 className="heading-xl project-part__title">{g.part}</h2>
            </div>
          )}
          {g.sections.map(({ section, anchor }) => {
            const layout = layoutFor(section.images);
            const Heading = g.part ? 'h3' : 'h2';
            return (
              <section key={anchor} id={anchor} className="container project-section" aria-label={g.part ? `${section.title}, ${g.part}` : section.title}>
                <div className="project-section__head">
                  <Heading id={`${anchor}-title`} className="heading-lg">{section.title}</Heading>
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
                <div className={`figures figures--${layout}`}>
                  {section.images.map((image, k) => (
                    <figure key={image.id} className={`figure figure--${image.kind}`}>
                      <button
                        className="figure__open"
                        onClick={() => setZoom({ items: section.images, index: k })}
                        aria-label={`Enlarge ${image.zoomable ? 'drawing' : 'image'}: ${image.caption ?? image.alt}`}
                      >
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
              </section>
            );
          })}
        </div>
      ))}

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
