import { useEffect } from 'react';
import { contact, profile } from '../content/profile';
import { Download, Mail } from '../components/Icons';
import './pages.css';

export default function Contact() {
  useEffect(() => { document.title = `Contact: ${profile.name}`; }, []);

  return (
    <div className="container page contact">
      <header className="page__head">
        <p className="eyebrow">Contact</p>
        <h1 className="heading-xl">Get in touch</h1>
        <p className="page__sub">{profile.location}</p>
      </header>

      <div className="contact__cards">
        <a className="contact__card" href={`mailto:${contact.email}`}>
          <Mail />
          <span className="eyebrow">Email</span>
          <span className="contact__value">{contact.email}</span>
        </a>
        <a className="contact__card" href={contact.pdf.href} download>
          <Download />
          <span className="eyebrow">Portfolio</span>
          <span className="contact__value">{contact.pdf.label}</span>
          <span className="contact__meta">PDF, {contact.pdf.sizeMB} MB, 36 pages</span>
        </a>
      </div>
    </div>
  );
}
