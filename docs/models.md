# Replacing a simplified massing model with a real GLB

1. Export the building as GLB in **metres, Y up**. Use the same origin as the massing model
   so the camera views and info points line up:
   - house: left rear lot corner (`src/viewer/house/houseData.ts`)
   - Rio Verde: A. Mabini Street / F. Conception corner of the park (`src/viewer/rio/RioMassing.tsx`)
   - coffee shop: corner of the base deck (`src/viewer/coffee/CoffeeMassing.tsx`)
   - BGC: centre of the station, track along x (`src/viewer/bgc/BgcMassing.tsx`)
2. Save it in `source/models/` named after the project:
   `rio-verde-center.glb`, `two-storey-residence.glb`, `modular-coffee-shop.glb`, `bgc-pulse-station.glb`.
3. Run `npm run models`. It removes unused data, merges duplicates, resizes textures to
   2048 px WebP, Draco-compresses the geometry and writes `public/models/<slug>.glb`.
   It reports each size and fails if one is over the 10 MB target.
4. Rebuild and deploy (`npm run build`).

What changes on the site when a GLB is present (checked on load from the file's glTF header):
- the project page opens in 3D first, with the model's own materials (white clay is an option);
- the "Simplified massing model" label disappears, on the project page and on Home;
- Home shows the GLB in place of the massing model;
- features built on the massing (massing steps, module split, material studies) are hidden,
  because they only make sense on the simplified model. The track ride and section cut still work.

The Draco decoder is served from `public/draco/` (no CDN).

## Rio Verde's Center: converted from her SketchUp export

`public/models/rio-verde-center.glb` is converted from Amor's SketchUp COLLADA export
(`extra_1 5.dae`, about 600 MB, 28.4 million triangles). Blender 5 no longer reads COLLADA, so
the scripts in `scripts/sketchup/` stream the file with Python and numpy (any Python 3 with
`pip install --user numpy`; run it as `py -E -P`, since `-I` hides user-installed packages):

1. `1-structure.py <dae> <tree.pkl>`: node tree and triangle counts.
2. `2-bounds.py <dae> <tree.pkl> <boxes.json>`: where each top-level part sits, in metres.
3. `3-dae-to-gltf.py <dae> <boxes.json> <out_dir>`: keeps **only the visitor's center, its plot and
   the park strip** (`PARK`, `BUILDING`); leaves out the surroundings (houses, church, streets),
   people, cars and render-only water sprays. Components over 25,000 triangles are left out in the
   park but kept inside the visitor's center (furniture, the lobby planter), flagged `heavy`.
   Each SketchUp geometry becomes one glTF mesh in its own space and each placement a node, so
   nothing is merged across the site. It also repairs two faults of her export:
   - faces wound against their own normals (the roof top faced down): about 940,000 triangles are
     turned so three.js lights the side you see;
   - faces written twice, once per side, with two materials (the plaza's tan stone over a grey
     herringbone): about 390,000 back copies are dropped, which removes the z-fighting.
   Building elements imported from IFC keep their class in the name and are never treated as
   planting: her park's edge grass beds are `IfcSlab_-_Floor_CC__GRASS_Floor-Grnd-Susp...`, and the
   word "GRASS" used to drop them with the plants.
   Her trees and bushes are Enscape placeholders, so their positions are written to `plants.json`
   and drawn by the site (`src/viewer/rio/planting.json`).
   Coordinates are mapped into the site frame (x = her y − 117.1, y = her z, z = her x + 201.75).
4. `node --max-old-space-size=12000 scripts/sketchup/4-optimize.mjs <out_dir>/model.gltf public/models/rio-verde-center.glb`:
   - **no simplification** of the architecture, chairs or lounge seats; only `heavy` furniture
     (about 1 cm, measured on each object), the planter leaves (thinned and scaled up) and small
     objects out in the park (1% of their own size) are simplified;
   - drops the white Enscape people, Enscape light markers and a 3D Warehouse credit note in 3D text;
   - materials from her renders (`materials.mjs`): terracotta roof top over the timber soffit,
     clear lightly reflective glass, clear glass tabletops;
   - instances repeated components (about 22,000 instances in 790 batches), merges the rest per
     material, WebP textures (1024 px for large surfaces, 512 px for the rest; TIFF and BMP
     converted first), Draco with 16-bit positions (the default 14 bits is a 2 cm grid over the
     340 m site, enough to tear thin faces).
   - the park's raised ground (`park-ground.mjs`): her park stands about 1.5 m above the streets, but
     the slab it stands on is not in her file. It is built from her own surfaces on a 0.5 m grid: top
     1.46 m (her lawns; most park objects stand at 1.46-1.48 m), or 2 cm under any lower surface of
     hers (terrace steps, a sunken grass strip), with lawn, light paving round the fountain and her
     dark tiles at the pool (pp. 9, 22). Its sides close down to the street in a pale plinth and her
     timber cladding, open at her stepped terraces (their missing bottom step is added) and at her
     two parking openings, where ramps are added. Planter boxes go under her eight edge grass slabs,
     and the street level inside the park and the statue plaza is paved. Every object in the park is
     checked against it: touching pieces count as one object, and an object that rests on nothing is
     lowered whole, or at the street edge the ground is raised under it (list in
     `work/fix/ground-report.txt`). The site's trees and bushes are set on the new ground.
   Result: 13.45 MB, about 4.3 million triangles drawn.

The old pipeline (`4-shrink.mjs`, removed) simplified each material merged across the whole
site, so its error tolerance came to about half a metre: it turned the round roofs into polygons,
dropped the white roof columns, and tore the chairs and the black band.

Explore mode walks on all of this (collision from her model and the ground, `src/viewer/Explore.tsx`).

Streets, crosswalks, the walkway on the visitor's center side of F. Concepcion, the neighbouring
blocks, the faded ground, trees, bushes, interior light and the roof over the middle volume are
drawn by the site (`src/viewer/rio/GlbSite.tsx`). Positions of her model (drums, rooms, streets)
are in `src/viewer/rio/glbLayout.ts`; its views, walkthrough stops and information points are the
`glb*` entries in `src/viewer/rio/config.ts`.

### Planting on the ground (`scripts/sketchup/seat-planting.mjs`)

Her trees and bushes are Enscape placeholders whose pivots sit at their base (checked: within 4 cm;
20 cm for three tree kinds), so a placeholder's height is where she stood the plant. Plants floated
for two reasons:

- **Fixed height from the wrong surface:** when the park ground was added (`park-ground.mjs`), each
  plant was set to the highest of her surfaces in its 0.5 m grid cell, up to 0.6 m above it. Kerbs,
  planter rims and bench seats won, lifting plants beside them 0.17-0.56 m off their soil.
- **No base under them:** at the statue plaza her placeholders stand 0.85-2.16 m up over street
  paving, with nothing under them in her model.

The script grounds each plant with a ray straight down against ground and paving only: grass and
soil always count; a hard surface counts when it is wide (surface within 3 cm at three of four
points 0.35 m round the hit), so kerbs, rims and seats are passed through. A plant moves only when
its lowest point is more than 2 cm above that surface, nothing solid lies between, and its foliage
would not run into a wall. Where a higher rim stands within 2 m, the plant is in a planter missing
its fill (the planter along F. Concepcion has a 0.09 m floor and 2.15 m walls): it keeps her height
and the site fills the planter under it (`beds`). Planting beside the visitor's center is left as it
was. Her six hedge modules are drawn to their footprint from the soil up; bushes next to walls are
kept to the room they have. Street lights, a statue and ornaments that the placeholder names had put
in the tree list ("Street" contains "tree") are dropped.

    py -E -P scripts/sketchup/plant-proxies.py <dae> <boxes.json> work/plants   # proxies.json: names and extents
    node scripts/sketchup/seat-planting.mjs work/plants/proxies.json --from=<planting before> --write

Result: 1,060 plants already on the ground, 108 beside the building left alone, 160 grounded,
23 kept in planters with fill added, 5 held (something solid or a wall below), 63 non-plants dropped.

### Guided tour (`src/viewer/rio/tour.json`, `scripts/sketchup/check-tour.mjs`)

The tour's stops are the Go To places in order; the camera flies between them along routes stored
in `tour.json` (forward order, reversed for Back). `check-tour.mjs` samples every move between every
pair of stops (neighbours and dot jumps, both ways: 72 moves) along the curve the viewer flies and
casts five rays per step against her model, and tests the site's trees and bushes as generous
shapes. All 72 are clear; the only wall passed is her glazed entrance door, which her model draws
closed and free walking already treats as open. Run it after changing the model, planting or routes.
