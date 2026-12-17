import { useEffect } from 'react';
import { education, experience, honours, profile, software } from '../content/profile';
import { Picture } from '../components/Picture';
import './pages.css';

export default function About() {
  useEffect(() => { document.title = `About: ${profile.name}`; }, []);

  return (
    <div className="container page">
      <header className="page__head">
        <p className="eyebrow">About</p>
        <h1 className="heading-xl">{profile.name}</h1>
        <p className="page__sub">{profile.title} · {profile.location}</p>
      </header>

      <section className="about-intro" aria-label="Biography">
        <div className="about-intro__photo">
          <Picture image={profile.photo} sizes="(max-width: 760px) 100vw, 30vw" className="about-photo" eager />
        </div>
        <div className="prose about-intro__text">
          {profile.bio.map((p, i) => <p key={i}>{p}</p>)}
          <hr className="rule rule--short" />
          <p className="about-statement">{profile.portfolioStatement}</p>
        </div>
      </section>

      <div className="cv">
        <section className="cv__block cv__block--wide" aria-labelledby="exp-title">
          <h2 id="exp-title" className="heading-lg">Experience</h2>
          <ol className="timeline">
            {experience.map((e, i) => (
              <li key={i}>
                <span className="timeline__years">{e.years}</span>
                <span className="timeline__role">{e.role}</span>
                <span className="timeline__org">{e.org}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="cv__block" aria-labelledby="hon-title">
          <h2 id="hon-title" className="heading-lg">Honours</h2>
          <ul className="plain-list">
            {honours.map((h) => <li key={h}>{h}</li>)}
          </ul>
        </section>

        <section className="cv__block" aria-labelledby="edu-title">
          <h2 id="edu-title" className="heading-lg">Education</h2>
          <ul className="plain-list edu">
            {education.map((e) => (
              <li key={e.level}>
                <span className="eyebrow">{e.level}</span>
                <span className="edu__programme">{e.programme}</span>
                <span>{e.school}</span>
                <span className="edu__years">{e.years}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="cv__block cv__block--wide" aria-labelledby="sw-title">
          <h2 id="sw-title" className="heading-lg">Software</h2>
          <ul className="chips">
            {software.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
