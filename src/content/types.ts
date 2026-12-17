/**
 * Content types. Every string in src/content comes from source/portfolio.pdf.
 * Text is kept as it appears in the PDF (including its typos) until the owner
 * approves corrections; open questions are listed in docs/content-review.md
 * and referenced here as `review: "R12"`.
 */

/** Where an image comes from in the PDF, so the asset script can rebuild it. */
export interface ImageSource {
  /** 1-based PDF page. */
  page: number;
  /** Embedded image file from work/pdf/images, when the clean original is usable. */
  embedded?: string;
  /**
   * Crop of the page render, as fractions [x0, y0, x1, y1] of page width/height.
   * Used for vector drawings (rendered at high DPI) and composed sheets.
   */
  crop?: [number, number, number, number];
}

export type ImageKind = 'render' | 'drawing' | 'diagram' | 'map' | 'photo';

export interface PortfolioImage {
  id: string;
  /** Output path under public/, written by the Stage A asset script (WebP + AVIF). */
  src: string;
  alt: string;
  /** Caption taken from the PDF label, if it has one. */
  caption?: string;
  kind: ImageKind;
  /** Drawings open in the zoom viewer. */
  zoomable?: boolean;
  source: ImageSource;
  /** Native pixel width of the best source we have (to warn about soft images). */
  sourceWidth?: number;
  review?: string;
}

/** A dimension that is printed in the PDF. Nothing else may be shown as a dimension. */
export interface PdfDimension {
  label: string;
  /** Exactly as printed, in the PDF's unit. */
  value: string;
  page: number;
}

export interface Section {
  id: 'concept' | 'site' | 'massing' | 'plans' | 'sections' | 'elevations' | 'interiors' | 'renders';
  title: string;
  /** Sub-part of a project, e.g. "Public Bathroom" inside Rio Verde. */
  part?: string;
  body?: string[];
  images: PortfolioImage[];
}

export type SpecialFeature =
  | { type: 'massing-steps'; steps: { label: string; text: string }[]; sourcePage: number }
  | { type: 'section-and-finishes'; finishes: { id: string; label: string; original: boolean }[] }
  | { type: 'modules'; note: string }
  | { type: 'track-camera'; note: string };

export interface ModelSpec {
  /** Drop a GLB here to replace the simplified massing model. */
  glb: string;
  /** True only when a real GLB from source/models exists. */
  hasModel: boolean;
  /** Shown on screen whenever the fallback massing model is displayed. */
  fallbackLabel: 'Simplified massing model';
  /** What the simplified model is built from. */
  massingBasis: string;
}

export interface Project {
  slug: string;
  number: 1 | 2 | 3 | 4;
  title: string;
  tagline: string;
  pdfPages: [number, number];
  hero: PortfolioImage;
  intro: string[];
  sections: Section[];
  dimensions: PdfDimension[];
  model: ModelSpec;
  feature: SpecialFeature;
  /** Viewer tools to show; tools with no content are left out. */
  tools: Array<'views' | 'section' | 'materials' | 'drawings' | 'info'>;
}
