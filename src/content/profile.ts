import type { PortfolioImage } from './types';

/**
 * Profile content from PDF pages 1–3. Text is verbatim from the PDF.
 * The phone number on page 2 is deliberately NOT stored here (see review R10).
 */

export const brand = {
  /** Page 1 reads "AMOR / Architectural Portfolio". Meaning of AMOR unconfirmed (R1). */
  coverMark: 'AMOR',
  coverSubtitle: 'Architectural Portfolio',
  review: 'R1',
};

/** Warm tan accent sampled from the rules on pages 1–35 (RGB 184,170,156). */
export const accent = '#B8AA9C';

export const profile = {
  name: 'Justenia Batula',
  /** As printed on page 2 (R2). */
  title: 'Graduating Architecture Student',
  location: 'Manila, Philippines',
  email: 'justeniabatula10@gmail.com',
  photo: {
    id: 'profile-photo',
    src: '/images/profile/portrait',
    alt: 'Portrait of Justenia Batula in a black blazer and white top against a light wall',
    kind: 'photo',
    source: { page: 2, embedded: 'p02_00_928x1389.jpeg' },
  } satisfies PortfolioImage,
  /** Page 2, left column. */
  bio: [
    'I am Justenia Batula, a graduating architecture student with a passion for creating thoughtful, functional, and meaningful spaces that respond to the needs of people and their environment. I have been a JSLA scholar from my 1st to 5th year of architectural education, an experience that has strengthened my dedication, discipline, and commitment to pursuing architecture. Through my academic journey, I have developed my creativity, attention to detail, problem-solving, and critical-thinking skills while learning to approach architectural challenges with both innovation and practicality.',
  ],
  bioReview: ['R2', 'R3'],
  /** Page 2, right column. */
  portfolioStatement:
    'This portfolio presents a collection of my academic works and design projects that showcase my understanding of architectural concepts, planning, design strategies, and technical development. Each project represents a stage of my growth as a designer, reflecting my continuous exploration of ideas, materials, spatial relationships, and user-centered design. I aim to create designs that are not only visually engaging but also purposeful, responsive, and relevant to their context.',
};

/** Page 3, "Experience & Achievement", in PDF order. */
export const experience = [
  { years: '2025', role: 'Architectural Intern', org: 'Quezon City Tourism Office' },
  { years: '2025', role: 'Events Committee', org: 'National University – Architectural Student Council' },
  { years: '2025', role: 'Press & Research', org: 'National University Debate Society' },
  { years: '2024', role: 'Logistics Committee', org: 'National University – Architectural Student Council' },
  {
    years: '2024',
    role: 'Committee for Talents',
    org: 'National University – United Architects of the Philippines Student Auxiliary',
  },
  /** Printed as "2023-2021" (R5). */
  { years: '2021-2023', role: 'Events Committee', org: 'National University – Architectural Student Council', review: 'R5' },
];

/** Page 3, below the timeline. */
export const honours = [
  'Dean’s Lister – Second Honor, 2nd Semester, SY 2021–2022',
  'Dean’s Lister – First Honor, 1st Semester, SY 2022–2023',
  'Dean’s Lister – Second Honor, 2nd Semester, SY 2022–2023',
  'Dean’s Lister – Second Honor, 1st Semester, SY 2025–2026',
];

/** Page 3. */
export const education = [
  {
    level: 'College',
    programme: 'Bachelor of Science in Architecture',
    school: 'National University - Manila',
    years: '2021-2027',
    review: 'R4',
  },
  {
    level: 'Senior High School',
    /** Printed as "SCIENCE, TECHNOLOGY, ENGINEERING, ARTS, AND MATHEMATICS." (R7) */
    programme: 'Science, Technology, Engineering, Arts, and Mathematics',
    school: 'Holy Angel School of Caloocan, Inc.',
    years: '2019-2021',
    review: 'R7',
  },
];

/**
 * Page 3, "Softwares". The PDF rates each with stars; the site lists them
 * without ratings, as instructed. Order as in the PDF.
 */
export const software = ['AutoCAD', 'Revit', 'ArchiCAD', 'SketchUp', 'Enscape', 'D5 Render'];

/** Page 36. */
export const closing = 'Thank you!';

/** Contact page: email link and PDF download only. No phone number (R10). */
export const contact = {
  email: profile.email,
  pdf: {
    href: '/downloads/justenia-batula-portfolio.pdf',
    label: 'Download portfolio (PDF)',
    /** Web copy made by scripts/make_pdf.py: phone number removed, images recompressed. */
    sizeMB: 10.8,
    containsPhoneNumber: false,
  },
};
