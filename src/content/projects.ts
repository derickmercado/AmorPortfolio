import type { ImageKind, ImageSource, PortfolioImage, Project } from './types';

/**
 * All project content from source/portfolio.pdf, pages 5–35.
 * Text is verbatim from the rendered pages (not from text extraction, which
 * scrambles plan labels). Open questions: docs/content-review.md (R-numbers).
 *
 * Images: `embedded` = clean original pulled from the PDF; `crop` = cut from a
 * page render (vector drawings are rendered at 400 DPI so they stay sharp when zoomed).
 */

function img(
  slug: string,
  name: string,
  kind: ImageKind,
  alt: string,
  source: ImageSource,
  extra: Partial<PortfolioImage> = {},
): PortfolioImage {
  return {
    id: `${slug}-${name}`,
    src: `/images/${slug}/${name}`,
    alt,
    kind,
    zoomable: kind === 'drawing' || kind === 'diagram' || kind === 'map',
    source,
    ...extra,
  };
}

/** A render rebuilt from its page: base image plus the separate people layers, without fades or labels. */
const layered = (page: number, box: [number, number, number, number], width: number, hideImages: number[] = []): ImageSource =>
  ({ page, crop: box, width, hideImages, hideText: [[0, 0, 1, 1]], trim: true });

/** Rio Verde massing steps (PDF p.10), shown as text on the page and in the 3D panel. */
const RIO_STEPS = [
  { label: 'Block', text: 'Start with a basic geometric shape, such as a simple oblong or plain block. This is your starting mass or "shell."' },
  { label: 'Curves', text: 'Begin subtracting from the base form to soften the edges and to create an elliptical or circular form. This process introduces fluidity and curvature, breaking the rigid lines of the original base.' },
  { label: 'Final form', text: 'Adding cylinders, positioned strategically, forms a cohesive design. Finally, refine the massing diagram into a finished form. The three shapes should now appear as a unified design, each contributing to the overall aesthetic and function of the structure.' },
];

/* ------------------------------------------------------------------ */
/* Project 1 — Rio Verde's Center (pages 5–22)                         */
/* ------------------------------------------------------------------ */

const RV = 'rio-verde-center';
/** Grid cells of the nine site perspectives on p.22, row by row. */
const SITE_CELLS: [number, number, number, number][] = [
  [0.035, 0.100, 0.326, 0.332], [0.354, 0.100, 0.646, 0.332], [0.674, 0.100, 0.965, 0.332],
  [0.035, 0.382, 0.326, 0.613], [0.355, 0.382, 0.645, 0.613], [0.674, 0.382, 0.965, 0.613],
  [0.035, 0.663, 0.327, 0.895], [0.354, 0.663, 0.646, 0.895], [0.674, 0.663, 0.965, 0.895],
];

const rioVerde: Project = {
  slug: RV,
  number: 1,
  title: 'Rio Verde’s Center',
  tagline: '“A place to arrive, discover, and connect”',
  pdfPages: [5, 22],
  hero: img(RV, 'hero', 'render', 'Aerial render of the Rio Verde’s Center: a round glazed pavilion with a planted roof deck beside a street with a pink, blue and teal painted walkway, with a domed church behind', { page: 5, embedded: 'p05_00_1152x648.png' }, { sourceWidth: 1152 }),
  intro: [
    'The Rio Verde’s Center is designed as a welcoming gateway where visitors can arrive, gather, and begin their journey. The project creates a balance between functionality, comfort, and a strong sense of place. Thoughtful circulation and open spaces help guide visitors while encouraging interaction and exploration. The design also connects the building with its surrounding environment, creating a seamless transition between architecture and nature. More than a place for information, the Visitor’s Center becomes the first experience that shapes how visitors remember the site.',
  ],
  sections: [
    {
      id: 'site',
      title: 'Location & Vicinity Maps',
      body: [],
      images: [
        img(RV, 'vicinity-map', 'map', 'Vicinity map of the 9,945 sqm site between Alcalde Jose and F. Concepcion streets in Pasig, with the Pasig River to the west, nearby landmarks marked and a north arrow', { page: 6, crop: [0.015, 0.118, 0.969, 0.962], hideText: [[0.4, 0.93, 1, 0.99]], textFix: [['F. CONCEPTION', 'F. CONCEPCION']] }, {
          caption: 'Site 9945 sqm. Nearby: University of the City of Pasig, Plaza Familia, Bernardino Heritage House, Pasig City Museum, Immaculate Conception Cathedral of Pasig, Department of Education (Divisional Office), Pasig River.',
          review: 'R14',
        }),
      ],
    },
    {
      id: 'site',
      title: 'Site Analysis',
      body: [
        'Pasig City is prone to typhoons primarily due to its geographical location in the Philippines, which lies along the typhoon belt in the Northwestern Pacific Basin.',
        'This region experiences an average of 20 typhoons each year, with many making landfall and affecting various parts of the country.',
        'Several factors contribute to Pasig City’s vulnerability.',
        'Geographical Location: The Philippines’ position in the Pacific Ocean makes it a frequent target for tropical cyclones.',
        'Urbanization: Rapid urbanization and environmental degradation have increased the risk of flooding and other impacts from typhoons.',
        'Climate Change: Changes in climate patterns have led to more intense and frequent weather events, including typhoons.',
      ],
      images: [
        img(RV, 'sun-wind', 'diagram', 'Site model diagram showing the sun path from sunrise to sunset over the site, with northeast and southwest monsoon winds, noise sources and a north arrow', { page: 7, crop: [0.015, 0.09, 0.81, 0.545], hideImages: [0, 1, 11, 12], hideText: [[0.66, 0.33, 0.82, 0.37]] }, { caption: 'Sun path, NE and SW monsoon' }),
        img(RV, 'typhoon-path', 'diagram', 'Typhoon path wind rose over a plan of the neighbourhood, with the longest bars from the east', { page: 7, crop: [0.47, 0.33, 0.985, 0.985], hideImages: [2, 3, 4, 5, 6, 7, 8, 9, 10], hideText: [[0, 0.55, 0.48, 1], [0.4, 0.93, 1, 0.99]] }, { caption: 'Typhoon path' }),
      ],
    },
    {
      id: 'site',
      title: 'Site Elevation',
      images: [
        img(RV, 'site-elevation', 'drawing', 'Long site elevation with eight numbered zones and a thumbnail render of each zone', { page: 8, crop: [0, 0.1, 1, 0.97], hideText: [[0.38, 0.925, 1, 0.96]], textFix: [['Legends:', 'Legend:']] }, {
          caption: 'Legend: 1. Plaza (Statue) 2. Parking Entrance 3. Visitor Center 4. Public Bathroom 5. Fountain 6. Playground 7. Parking Exit 8. Recreational area',
        }),
      ],
    },
    {
      id: 'site',
      title: 'Site Development Plan',
      images: [
        img(RV, 'site-development-plan', 'drawing', 'Site development plan of the 221 m by 45 m linear park along Alcalde Jose, with the visitor center at the A. Mabini Street end and zones 1 to 8 marked', { page: 9, crop: [0, 0.19, 1, 0.89], textFix: [['F. CONCEPTION', 'F. CONCEPCION']] }, {
          caption: '45 m × 221 m. A. Mabini Street, F. Concepcion, Alcalde Jose',
          legend: ['Plaza (Statue)', 'Parking Entrance', 'Visitor Center', 'Public Bathroom', 'Fountain', 'Playground', 'Parking Exit', 'Recreational area'],
        }),
      ],
    },
    {
      id: 'massing',
      title: 'Massing',
      part: 'Visitor’s Center',
      steps: RIO_STEPS,
      images: [
        img(RV, 'massing-diagram', 'diagram', 'Three-step massing diagram: a rounded oblong block, then two cylinders with a small cylinder between them, then the final two-volume pavilion with roof deck and curved stair', { page: 10, crop: [0.04, 0.2, 0.98, 0.385] }, { review: 'R18' }),
        img(RV, 'massing-render', 'render', 'Dusk render of the visitor center’s curved timber-clad wall with the Rio Verde Center sign', { page: 10, embedded: 'p10_03_768x432.png' }, { sourceWidth: 768 }),
      ],
    },
    {
      id: 'plans',
      title: 'Floor Plans',
      part: 'Visitor’s Center',
      body: [
        'The Visitor’s Center is imagined as more than a place to receive guests—it is the first chapter of their journey. Two circular volumes come together to create a flowing sequence, beginning with the reception and information area before leading visitors toward the exhibition and community spaces. At the heart of the administrative wing, a planted courtyard introduces a moment of calm, while the open exhibition space becomes a place for discovery, learning, and connection. As visitors move through the curved spaces, they encounter areas to rest, recharge, gather, and engage with the community. Every curve guides the journey, and every space tells a story—transforming the simple act of arrival into an experience worth remembering.',
      ],
      images: [
        img(RV, 'plan-ground', 'drawing', 'Visitor’s center floor plan: administrative wing ring around a planted courtyard, reception desk, notice board area, exhibition area, Wi-Fi charging station and resting lounge', { page: 11, file: 'rio-verde-center/vistors center fp.jpg', trim: true }, { caption: 'Proposed Visitor’s Center Floor Plan, scale 1:100', sourceWidth: 2000, review: 'R21' }),
        img(RV, 'plan-roof-deck', 'drawing', 'Roof deck floor plan with rings of round tables around two planted openings and a curved external stair', { page: 11, file: 'rio-verde-center/roof deck fp.jpg', trim: true }, { caption: 'Roof Deck Floor Plan, scale 1:100', sourceWidth: 2000 }),
      ],
    },
    {
      id: 'sections',
      title: 'Sections',
      part: 'Visitor’s Center',
      images: [
        img(RV, 'section-long', 'drawing', 'Rendered longitudinal section through the visitor’s center showing the lounge, green walls, reception and roof deck seating', { page: 12, crop: [0.1, 0.1, 0.9, 0.46] }, { caption: 'Longitudinal Section, scale 1:100' }),
        img(RV, 'section-cross', 'drawing', 'Rendered cross section showing the exhibition wall, green wall and roof deck', { page: 12, crop: [0.1, 0.56, 0.9, 0.91] }, { caption: 'Cross Section, scale 1:100' }),
      ],
    },
    {
      id: 'elevations',
      title: 'Elevations',
      part: 'Visitor’s Center',
      images: [
        img(RV, 'elevation-front', 'drawing', 'Front elevation: curved timber wall with the Rio Verde Center sign, glazed bay and roof deck with trees', { page: 13, crop: [0.1, 0.15, 0.9, 0.49] }, { caption: 'Front Elevation, scale 1:100' }),
        img(RV, 'elevation-right', 'drawing', 'Right-side elevation with the ramped external stair rising to the roof deck', { page: 13, crop: [0.1, 0.6, 0.9, 0.94] }, { caption: 'Right-Side Elevation, scale 1:100' }),
      ],
    },
    {
      id: 'interiors',
      title: 'Interior Perspectives',
      part: 'Visitor’s Center',
      images: [
        img(RV, 'int-reception', 'render', 'Reception area with a white curved desk, timber slat wall and two green walls', { page: 14, file: 'rio-verde-center/reception pers.png', crop: [0, 0, 1, 0.89] }, { caption: 'Reception Area', sourceWidth: 900 }),
        img(RV, 'int-exhibition', 'render', 'Exhibition area with framed Pasig maps, a portrait panel and display cases', { page: 14, file: 'rio-verde-center/exhibit pers.png', crop: [0, 0, 1, 0.875] }, { caption: 'Exhibition Area', sourceWidth: 946 }),
        img(RV, 'int-information', 'render', 'Information area with easels of colourful boards and a gold ring sculpture', { page: 14, file: 'rio-verde-center/info pers.png', crop: [0, 0, 1, 0.915] }, { caption: 'Information Area', sourceWidth: 888 }),
        img(RV, 'int-lobby', 'render', 'Wide view of the round interior with a circular skylight, pink planter bench, lounge seating and exhibition walls', layered(14, [0.439, 0.517, 0.999, 0.900], 953, [3]), { sourceWidth: 953 }),
        img(RV, 'deck-tree', 'render', 'Roof deck dining area under a timber canopy with a circular opening around a tree', layered(15, [0.472, 0.512, 0.960, 0.900], 768, [2]), { sourceWidth: 768, review: 'R20' }),
        img(RV, 'deck-street', 'render', 'Roof deck tables looking over the street and the second pavilion', { page: 15, file: 'rio-verde-center/perspectives (2).png' }, { sourceWidth: 922 }),
        img(RV, 'deck-planter', 'render', 'Roof deck with orange chairs around a round planter under a ring canopy', { page: 15, file: 'rio-verde-center/perspectives (4).png' }, { sourceWidth: 940 }),
        img(RV, 'deck-edge', 'render', 'Roof deck edge with a curved railing above the painted street', { page: 15, file: 'rio-verde-center/perspectives (3).png' }, { sourceWidth: 932 }),
      ],
    },
    {
      id: 'massing',
      title: 'Massing of Public Bathroom',
      part: 'Public Bathroom',
      body: [
        'Start with a basic geometric shape, such as a simple oblong or plain block. This is your starting mass or "shell."',
        'Subtract the sides of the base form to introduce dynamic, wavy shapes. These waves should form ripples that meet each other, creating a fluid, organic flow in the massing. The wavy edges start to give the form an abstract and sculptural quality, breaking away from the rigid geometry of the base.',
        'Divide the wavy form into three distinct circular elements. These circles serve as separate components of the design, each with its own volume and identity. Introduce another circular form between two of the original circles to separate and define the individual masses further. This introduces a sense of spatial organization and clarity in the design, maintaining separation while creating visual interest.',
        'Strategically locating the stalls ensures that visitors, especially those spending extended time in the park, have easy access to necessary amenities. This is particularly important for families, seniors, and individuals with disabilities, who may need to use the facilities more frequently. Properly placed stalls also encourage longer visits, as people are more likely to stay and engage in recreational activities if they feel comfortable and have access to basic needs.',
      ],
      images: [
        img(RV, 'bath-massing', 'diagram', 'Public bathroom massing diagram: oblong block, separated cylinders, then two round toilet blocks each with a tree in a central opening', { page: 16, crop: [0.04, 0.12, 0.99, 0.34] }, { review: 'R19' }),
        img(RV, 'bath-exterior', 'render', 'Public bathroom entrance with a male sign, timber slat screen, stone planter wall and the Rio Verde Banyo sign', { page: 16, embedded: 'p16_00_768x432.png' }, { sourceWidth: 768, review: 'R15' }),
      ],
    },
    {
      id: 'plans',
      title: 'Floor Plan',
      part: 'Public Bathroom',
      images: [
        img(RV, 'bath-plan', 'drawing', 'Floor plan of two round toilet blocks around planted courtyards: female toilet with breastfeeding room, separate diaper changing room, and male toilet with PWD and utility rooms', { page: 17, crop: [0.1, 0.09, 0.95, 0.92] }, { caption: 'Proposed Bathroom Ground on Site Development Plan, scale 1:100', review: 'R22' }),
      ],
    },
    {
      id: 'sections',
      title: 'Sections',
      part: 'Public Bathroom',
      images: [
        img(RV, 'bath-section-long', 'drawing', 'Rendered longitudinal section of the public bathroom with a tree rising through the open centre', { page: 18, crop: [0.15, 0.09, 0.85, 0.47] }, { caption: 'Longitudinal Section, scale 1:100' }),
        img(RV, 'bath-section-cross', 'drawing', 'Rendered cross section of the public bathroom showing patterned tile walls and round mirrors', { page: 18, crop: [0.15, 0.55, 0.85, 0.92] }, { caption: 'Cross Section, scale 1:100' }),
      ],
    },
    {
      id: 'elevations',
      title: 'Elevations',
      part: 'Public Bathroom',
      images: [
        img(RV, 'bath-elevation-right', 'drawing', 'Right elevation of the two bathroom blocks with timber slat screens and stone bases', { page: 19, crop: [0.1, 0.15, 0.9, 0.5] }, { caption: 'Right Elevation, scale 1:100' }),
        img(RV, 'bath-elevation-left', 'drawing', 'Left elevation of the two bathroom blocks', { page: 19, crop: [0.1, 0.58, 0.9, 0.92] }, { caption: 'Left Elevation, scale 1:100' }),
      ],
    },
    {
      id: 'interiors',
      title: 'Interior Perspectives',
      part: 'Public Bathroom',
      images: [
        img(RV, 'bath-int-1', 'render', 'Bathroom interior with a tree in a stone planter under a round skylight, urinals behind and vessel basins on a terrazzo counter', layered(20, [0.233, 0.128, 0.805, 0.583], 960, [1]), { sourceWidth: 960 }),
        img(RV, 'bath-int-2', 'render', 'Bathroom interior with the central tree planter, cubicles and geometric tile wall', layered(20, [0.155, 0.616, 0.521, 0.907], 768, [1]), { sourceWidth: 768 }),
        img(RV, 'bath-int-3', 'render', 'Bathroom interior with the round skylight over the tree planter and green tiled wash area', layered(20, [0.576, 0.616, 0.945, 0.910], 768, [1]), { sourceWidth: 768 }),
        img(RV, 'bath-int-4', 'render', 'Curved terrazzo vanity with white vessel basins, black taps and oval mirrors on green tiles with trailing plants', { page: 21, embedded: 'p21_00_768x432.png' }, { sourceWidth: 768 }),
        img(RV, 'bath-int-5', 'render', 'Close view of the curved vanity and hanging plants', { page: 21, embedded: 'p21_01_768x432.png' }, { sourceWidth: 768 }),
        img(RV, 'bath-int-6', 'render', 'Row of round mirrors above the terrazzo counter', { page: 21, embedded: 'p21_02_768x432.png' }, { sourceWidth: 768, review: 'R25' }),
      ],
    },
    {
      id: 'interiors',
      title: 'Material Board',
      part: 'Public Bathroom',
      images: [
        img(RV, 'bath-material-board', 'diagram', 'Material board: a lit vanity with oval mirrors, grey stone tiles, green wall tiles, outdoor toilet blocks among trees and a trailing ivy', { page: 21, crop: [0.777, 0.225, 0.97, 0.815] }),
      ],
    },
    {
      id: 'renders',
      title: 'Site Perspectives',
      images: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
        img(RV, `site-persp-${i + 1}`, 'render', [
          'Park path with timber decking, lawns and a pergola, with people walking',
          'Plaza with a fountain, red and yellow paths and benches beside mid-rise buildings',
          'Cyclist on a timber path past umbrellas and planting',
          'Picnic tables and a cyclist on a curved path',
          'Timber bench seating among trees and umbrellas',
          'Parking exit ramp under a timber fence with the painted walkway in front',
          'Playground with a slide on pink and yellow paths',
          'Lawn with trees and outdoor exercise equipment',
          'Curved timber and red path through planting and picnic tables',
        ][i], layered(22, SITE_CELLS[i], 576), { sourceWidth: 576 }),
      ),
    },
  ],
  dimensions: [
    { label: 'Site area', value: '9945 SQM', page: 6 },
    { label: 'Site width', value: '45 m', page: 9 },
    { label: 'Site length', value: '221 m', page: 9 },
    { label: 'Drawing scale', value: '1:100', page: 11 },
  ],
  model: {
    glb: '/models/rio-verde-center.glb',
    hasModel: false,
    fallbackLabel: 'Simplified massing model',
    massingBasis: 'Footprint traced from the page 11 floor plan (two circular volumes and the reception lobe) and the page 10 massing steps. No plan diameters or heights are legible in the PDF, so proportions are estimated and no dimensions are shown on the model.',
  },
  feature: {
    type: 'massing-steps',
    sourcePage: 10,
    steps: RIO_STEPS,
  },
  tools: ['views', 'drawings', 'info'],
};

/* ------------------------------------------------------------------ */
/* Project 2 — Two-Storey Residence House (pages 23–27)                */
/* ------------------------------------------------------------------ */

const TS = 'two-storey-residence';

const house: Project = {
  slug: TS,
  number: 2,
  title: 'Two-Storey Residence',
  tagline: 'Contemporary Residential Design',
  pdfPages: [23, 27],
  hero: img(TS, 'hero', 'render', 'Dusk render of a cream two-storey house with a red hip roof and timber soffit, tall black-framed windows, a stone-clad pier, glass balconies and two cars in the carport', { page: 23, embedded: 'p23_00_1004x565.png' }, { sourceWidth: 1004, review: 'R30' }),
  intro: [
    'This two-storey residential project showcases a contemporary architectural approach that combines clean geometric forms, functional spaces, and elegant material finishes. The design features a distinctive hip roof, expansive floor-to-ceiling windows, glass balcony railings, and warm wood accents that create a balance between modern aesthetics and residential comfort.',
  ],
  sections: [
    {
      id: 'plans',
      title: 'Floor Plans',
      images: [
        img(TS, 'plan-ground', 'drawing', 'Ground floor plan on a 20 m by 15 m lot: two-car carport, guest room, maid’s room, kitchen with island, dining area, double-height living area, lanai, porch and rear service area', { page: 24, crop: [0.02, 0.17, 0.53, 0.86] }, { caption: 'Proposed Ground Floor Plan', review: 'R32' }),
        img(TS, 'plan-second', 'drawing', 'Second floor plan: master bedroom with walk-in closet and bath, bedrooms 1 and 2, hallway, open-to-below void and two balconies', { page: 24, crop: [0.55, 0.17, 0.99, 0.86] }, { caption: 'Proposed Second Floor Plan, scale 1:100' }),
      ],
    },
    {
      id: 'sections',
      title: 'Sections',
      images: [
        img(TS, 'section-cross', 'drawing', 'Cross section through A showing the stair, two floors and hip roof, with level marks up to the roof apex at plus 8300', { page: 25, crop: [0.04, 0.24, 0.42, 0.67] }, { caption: 'Cross Section thru A, scale 1:100 MTS', review: 'R33' }),
        img(TS, 'section-long', 'drawing', 'Longitudinal section through B showing the double-height living area and bedrooms above', { page: 25, crop: [0.54, 0.26, 0.98, 0.67] }, { caption: 'Longitudinal Section thru B, scale 1:100 MTS' }),
      ],
    },
    {
      id: 'elevations',
      title: 'Elevations',
      images: [
        img(TS, 'elevation-front', 'drawing', 'Front elevation with carport, balcony, tall window bays and hip roof, dimensioned 16650 overall', { page: 26, crop: [0.01, 0.31, 0.5, 0.73] }, { caption: 'Front Elevation, scale 1:100 MTS' }),
        img(TS, 'elevation-right', 'drawing', 'Right side elevation with a tall gridded window bay and a planter wall', { page: 26, crop: [0.52, 0.31, 0.99, 0.73] }, { caption: 'Right Side Elevation, scale 1:100 MTS' }),
      ],
    },
    {
      id: 'interiors',
      title: 'Interiors',
      images: [
        img(TS, 'int-bedroom', 'render', 'Master bedroom in beige tones with an upholstered headboard wall, ring pendant, marble TV wall and lit shelving', { page: 27, embedded: 'p27_00_669x377.png' }, { sourceWidth: 669, review: 'R30' }),
        img(TS, 'int-kitchen', 'render', 'Dining table with pendant lights in front of a kitchen with island, marble backsplash and black-framed window', { page: 27, embedded: 'p27_01_669x377.png' }, { sourceWidth: 669 }),
        img(TS, 'int-living', 'render', 'Double-height living area with tall curtained windows and a beige sectional sofa', { page: 27, embedded: 'p27_02_724x543.png' }, { sourceWidth: 724 }),
      ],
    },
  ],
  dimensions: [
    { label: 'Lot width', value: '20000', page: 24 },
    { label: 'Lot depth', value: '15000', page: 24 },
    { label: 'Building width (grid 2–4)', value: '11500', page: 24 },
    { label: 'Building depth (grid A–C)', value: '8500', page: 24 },
    { label: 'Front setback', value: '4500', page: 24 },
    { label: 'Rear setback', value: '2000', page: 24 },
    { label: 'Road right of way', value: '10.0 M.', page: 24 },
    { label: 'Natural ground line (NGL)', value: '± 0000', page: 25 },
    { label: 'Ground finished floor line (F.F.L)', value: '± 600', page: 25 },
    { label: 'Ground finished ceiling line (FCL)', value: '± 3200', page: 25 },
    { label: 'Second F.F.L', value: '± 3700', page: 25 },
    { label: 'Second FCL', value: '± 6300', page: 25 },
    { label: 'Top of the beam', value: '± 6500', page: 25 },
    { label: 'Roof apex', value: '± 8300', page: 25 },
  ],
  model: {
    glb: '/models/two-storey-residence.glb',
    hasModel: false,
    fallbackLabel: 'Simplified massing model',
    massingBasis: 'Walls and slabs traced from the page 24 plans (grid 11500 × 8500, carport, porch, balconies), floor and roof levels from the page 25 sections, hip roof to the apex at +8300. Interior partitions from the plans so the section cut has something to reveal. No furniture or window detail.',
  },
  feature: {
    type: 'section-and-finishes',
    finishes: [
      { id: 'original', label: 'As rendered (cream render, red roof, timber soffit, stone pier)', original: true },
      { id: 'study-white', label: 'Material study: white render, charcoal roof', original: false },
      { id: 'study-timber', label: 'Material study: timber cladding, dark roof', original: false },
      { id: 'study-concrete', label: 'Material study: board-formed concrete', original: false },
    ],
  },
  tools: ['views', 'section', 'materials', 'drawings', 'info'],
};

/* ------------------------------------------------------------------ */
/* Project 3 — Modular Coffee Shop (pages 28–30)                       */
/* ------------------------------------------------------------------ */

const CS = 'modular-coffee-shop';

const coffee: Project = {
  slug: CS,
  number: 3,
  title: 'Modular Coffee Shop',
  tagline: '“Designed to move, built to adapt, and created to bring people together—one module at a time.”',
  pdfPages: [28, 30],
  hero: img(CS, 'hero', 'render', 'Small timber and black coffee kiosk with a tall CUP sign, set on a lawn under large trees with umbrellas and outdoor tables', { page: 28, embedded: 'p28_00_1152x648.png' }, { sourceWidth: 1152 }),
  intro: [
    'The concept began with a simple question: What if a coffee shop could be more than a fixed place? This modular coffee shop explores how architecture can create a compact yet inviting space that responds to changing needs, users, and environments.',
    'Each module is carefully arranged to create a balance between function, comfort, and character. The design allows spaces to be assembled, adjusted, or expanded while maintaining a cohesive architectural identity. Instead of being limited by a permanent footprint, the coffee shop becomes a flexible structure that can adapt to different settings and possibilities.',
  ],
  sections: [
    {
      id: 'plans',
      title: 'Plan',
      images: [
        img(CS, 'plan', 'drawing', 'Plan of the kiosk: a square service module with counters and equipment along three walls, and a canopy area with a round table to one side', { page: 29, embedded: 'p29_00_548x391.png' }, { sourceWidth: 548, review: 'R37' }),
      ],
    },
    {
      id: 'concept',
      title: 'Module',
      images: [
        img(CS, 'axonometric', 'diagram', 'Axonometric of the kiosk: white roof slab, glazed service front with a wavy timber band, curved corner, black canopy with seating, and the CUP sign on the roof', { page: 29, embedded: 'p29_02_770x455.png' }, { sourceWidth: 770 }),
        img(CS, 'garden-view', 'render', 'Kiosk seen from a round table built around a tree trunk, with rattan chairs', { page: 29, embedded: 'p29_01_1152x648.png' }, { sourceWidth: 1152 }),
      ],
    },
    {
      id: 'renders',
      title: 'Perspectives',
      images: [
        img(CS, 'persp-1', 'render', 'Kiosk in a park beside a paved path, with umbrellas, tables and banners on a lamp post', { page: 30, embedded: 'p30_00_768x432.png' }, { sourceWidth: 768, review: 'R39' }),
        img(CS, 'persp-2', 'render', 'Kiosk behind umbrellas and dining sets, with sunlight through the trees', { page: 30, embedded: 'p30_01_576x324.png' }, { sourceWidth: 576 }),
        img(CS, 'persp-3', 'render', 'Kiosk and outdoor tables beside a curving path and lamp post', { page: 30, embedded: 'p30_02_576x324.png' }, { sourceWidth: 576 }),
      ],
    },
  ],
  dimensions: [],
  model: {
    glb: '/models/modular-coffee-shop.glb',
    hasModel: false,
    fallbackLabel: 'Simplified massing model',
    massingBasis: 'Proportions read from the page 29 plan and axonometric only; the PDF gives no dimensions or scale. Split into the parts visible in the axonometric (service module, roof slab, canopy, sign tower, base deck) for the separate-and-reassemble feature.',
  },
  feature: {
    type: 'modules',
    note: 'The PDF does not define individual modules. The split follows the parts visible in the page 29 axonometric and is labelled as an interpretation (R37).',
  },
  tools: ['views', 'drawings', 'info'],
};

/* ------------------------------------------------------------------ */
/* Project 4 — BGC Pulse Station (pages 31–35)                         */
/* ------------------------------------------------------------------ */

const BG = 'bgc-pulse-station';

const bgc: Project = {
  slug: BG,
  number: 4,
  title: 'BGC Pulse Station',
  tagline: '“Different walks of life connected by one system”',
  pdfPages: [31, 35],
  hero: img(BG, 'hero', 'render', 'Elevated train station with a long timber-slat facade crossed by white wave bands and green planters, large gold BGC letters, and a train arriving on the viaduct beside it', { page: 31, embedded: 'p31_02_1152x648.png' }, { sourceWidth: 1152 }),
  intro: [
    'The design of the BGC Pulse Station aims to embody Filipino identity while celebrating the energy and diversity of Bonifacio Global City. The station will serve as a cultural landmark that reflects tradition, fosters community cooperation, and integrates seamlessly into the vibrant urban environment.',
  ],
  sections: [
    {
      id: 'site',
      title: 'Site Analysis',
      images: [
        img(BG, 'site-analysis', 'diagram', 'Route map of stations from Guadalupe to NAIA Terminal 3, a close-up of the station location at SM Aura, and a site model with sun path and NE and SW monsoon winds', { page: 32, crop: [0.03, 0.13, 0.98, 0.92] }, { caption: 'Station’s location, train track. SM Aura (connected to the Market Market terminal). Map imagery: Google.', review: 'R41' }),
      ],
    },
    {
      id: 'plans',
      title: 'Floor Plans',
      images: [
        img(BG, 'plan-concourse', 'drawing', 'Concourse level floor plan with numbered rooms and blue circulation arrows', { page: 33, crop: [0.1, 0.18, 0.5, 0.8], textFix: [['LACKTATING', 'LACTATING']] }, {
          caption: 'Concourse Level Floor Plan. 1. Ticketing Booth 2. Turnstile 3. Food Stall 4. Toilets 5. PWD Toilet 6. Lactating Room 7. Help Desk 8. Security Check 9. Fire Exits 10. Staff Room 11. CCTV Room 12. Utilities 13. Storage 14. Mall Entrance',
          sourceWidth: 1852,
          review: 'R40',
        }),
        img(BG, 'plan-platform', 'drawing', 'Platform level floor plan with tracks down the middle and waiting areas on both platforms', { page: 33, crop: [0.56, 0.18, 0.98, 0.8], textFix: [['PLATFROM', 'PLATFORM']] }, {
          caption: 'Platform Level Floor Plan. 1. Special Boarding Area 2. Security 3. Fire Exits 4. Waiting Area',
          sourceWidth: 1482,
          review: 'R40',
        }),
      ],
    },
    {
      id: 'elevations',
      title: 'Elevations',
      images: [
        img(BG, 'elevation-front', 'drawing', 'Front elevation: timber slat facade with white wave bands, green planters and BGC lettering on a column', { page: 34, crop: [0.05, 0.2, 0.55, 0.45] }, { caption: 'Front Elevation' }),
        img(BG, 'elevation-left', 'drawing', 'Left-side elevation showing the wave-shaped roof and the footbridge connection', { page: 34, crop: [0.6, 0.2, 0.95, 0.45] }, { caption: 'Left-Side Elevation' }),
      ],
    },
    {
      id: 'sections',
      title: 'Sections',
      images: [
        img(BG, 'section-long', 'drawing', 'Longitudinal section through concourse and platform levels with escalators', { page: 34, crop: [0.05, 0.6, 0.62, 0.86] }, { caption: 'Longitudinal Section' }),
        img(BG, 'section-cross', 'drawing', 'Cross section through the station and its wave roof', { page: 34, crop: [0.66, 0.6, 0.96, 0.86] }, { caption: 'Cross Section' }),
      ],
    },
    {
      id: 'interiors',
      title: 'Interior Perspectives',
      images: [
        ['p35_03_576x324.jpeg', 'Ticketing Booth', 'Ticketing booth with a timber front and blue frame under a wavy slatted ceiling'],
        ['p35_06_576x324.jpeg', 'Turnstile Area', 'Row of turnstiles between green walls with a yellow tactile path'],
        ['p35_05_768x432.jpeg', 'Map Signage', 'Station map sign framed by green walls and timber'],
        ['p35_07_576x324.jpeg', 'Lobby', 'Lobby wall with the station logo and the line “Different walks of life connected by one system”'],
        ['p35_02_576x324.jpeg', 'Going to Platform Level', 'Stair and escalator up to the platform with a green wall and a Philippine map motif'],
        ['p35_01_576x324.jpeg', 'Toilets', 'Toilet room with urinals, timber walls and stone cladding'],
        ['p35_04_576x324.jpeg', 'Men, Women and PWD Toilets', 'Entrances to men’s, women’s and PWD toilets with large pictogram signs'],
        ['p35_08_576x324.jpeg', 'Platform Area', 'Platform with a train arriving, platform screen doors and a timber slat ceiling'],
        ['p35_09_576x324.jpeg', 'Exterior', 'Station exterior among towers and trees'],
      ].map(([file, caption, alt], i) =>
        img(BG, `int-${i + 1}`, 'render', alt, { page: 35, embedded: file }, { caption, sourceWidth: parseInt(file.split('_')[2], 10) }),
      ),
    },
  ],
  dimensions: [],
  model: {
    glb: '/models/bgc-pulse-station.glb',
    hasModel: false,
    fallbackLabel: 'Simplified massing model',
    massingBasis: 'Two-level box (concourse, platform) with a wave roof, following the page 33 plans and page 34 sections; proportions estimated, as the PDF has no dimensions or scale. Straight viaduct and track along the long axis for the track camera.',
  },
  feature: {
    type: 'track-camera',
    note: 'Camera travels along the track axis shown on the page 33 platform plan. Track length is not given in the PDF, so no distance is displayed.',
  },
  tools: ['views', 'drawings', 'info'],
};

export const projects: Project[] = [rioVerde, house, coffee, bgc];

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);
