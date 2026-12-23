# Models

Rio Verde uses the project's own SketchUp model. The other three are simplified models drawn in code from
the PDF drawings (`src/viewer/house`, `coffee`, `bgc`).

## Replacing a simplified model with a real GLB

1. Export the building as GLB in **metres, Y up**, with the origin of the simplified model, so the views and
   points line up: the house from its left rear lot corner (`houseData.ts`), the coffee shop from the corner of
   its base deck, the station from its centre with the track along x.
2. Save it in `source/models/<slug>.glb` and run `npm run models`. Aim for under 5 MB.
3. In the project's viewer config (`src/viewer/<project>/config.ts`) set `model: '/models/<slug>.glb'` and remove
   `Massing`, `finishes`, `sections` or `modules` where they only suit the simplified model. This is the only
   switch: the site never asks for a file that is not declared there.
4. `npm run build`, then check every view.

The Draco decoder is served from `public/draco/` (no CDN).

## Rio Verde's Center: converted from the SketchUp export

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
   nothing is merged across the site. It also repairs two faults of the export:
   - faces wound against their own normals (the roof top faced down): about 940,000 triangles are
     turned so three.js lights the side you see;
   - faces written twice, once per side, with two materials (the plaza's tan stone over a grey
     herringbone): about 390,000 back copies are dropped, which removes the z-fighting.
   Building elements imported from IFC keep their class in the name and are never treated as
   planting: the park's edge grass beds are `IfcSlab_-_Floor_CC__GRASS_Floor-Grnd-Susp...`, and the
   word "GRASS" used to drop them with the plants.
   The trees and bushes are Enscape placeholders, so their positions are written to `plants.json`
   and drawn by the site (`src/viewer/rio/planting.json`).
   Coordinates are mapped into the site frame (x = the y − 117.1, y = the z, z = the x + 201.75).
4. `node --max-old-space-size=12000 scripts/sketchup/4-optimize.mjs <out_dir>/model.gltf public/models/rio-verde-center.glb`:
   - **no simplification** of the architecture, chairs or lounge seats; only `heavy` furniture
     (about 1 cm, measured on each object), the planter leaves (thinned and scaled up) and small
     objects out in the park (1% of their own size) are simplified;
   - drops the white Enscape people, Enscape light markers and a 3D Warehouse credit note in 3D text;
   - materials from the renders (`materials.mjs`): terracotta roof top over the timber soffit,
     clear lightly reflective glass, clear glass tabletops;
   - instances repeated components (about 22,000 instances in 790 batches), merges the rest per
     material, WebP textures (1024 px for large surfaces, 512 px for the rest; TIFF and BMP
     converted first), Draco with 16-bit positions (the default 14 bits is a 2 cm grid over the
     340 m site, enough to tear thin faces).
   - the park's raised ground (`park-ground.mjs`): the park stands about 1.5 m above the streets, but
     the slab it stands on is not in the file. It is built from the model's own surfaces on a 0.5 m grid: top
     1.46 m (the lawns; most park objects stand at 1.46-1.48 m), or 2 cm under any lower surface in
     the model (terrace steps, a sunken grass strip), with lawn, light paving round the fountain and the
     dark tiles at the pool (pp. 9, 22). Its sides close down to the street in a pale plinth and the
     timber cladding, open at the stepped terraces (their missing bottom step is added) and at the
     two parking openings, where ramps are added. Planter boxes go under the eight edge grass slabs,
     and the street level inside the park and the statue plaza is paved. Every object in the park is
     checked against it: touching pieces count as one object, and an object that rests on nothing is
     lowered whole, or at the street edge the ground is raised under it (list in
     `work/fix/ground-report.txt`). The site's trees and bushes are set on the new ground.
   Result: 13.45 MB, about 4.3 million triangles drawn. This is the source of the next step (`work/v2/source.glb`).
5. `node --max-old-space-size=4000 scripts/sketchup/5-lighten.mjs work/v2/source.glb work/v2/light.glb`: the web copy.
   Simplifies furniture, plants and small objects by their own size, closes the roof seam, keeps the
   architecture, and splits the model into `shell`, `inside`, `park-*` and `door-*` so the rooms can be left out
   when seen from afar. Result: **4.99 MB, 0.66 million triangles**.
6. `6-walk.mjs`: footprints of furniture as boxes the walker cannot enter (`src/viewer/rio/walk.json`).

The old pipeline (`4-shrink.mjs`, removed) simplified each material merged across the whole
site, so its error tolerance came to about half a metre: it turned the round roofs into polygons,
dropped the white roof columns, and tore the chairs and the black band.

Walking (`src/viewer/Walk.tsx`) collides with walls, furniture boxes, low objects and the neighbouring blocks.
`check-walk.mjs` checks recorded walks (one position per frame) for steps through walls or into furniture.

Streets, crosswalks, the walkway on the visitor's center side of F. Concepcion, the neighbouring
blocks, trees, bushes and interior light are
drawn by the site (`src/viewer/rio/RioSite.tsx`). Positions of the model (drums, rooms, streets)
are in `src/viewer/rio/glbLayout.ts`; its views, walking places and information points are in `src/viewer/rio/config.ts`.

### Nothing floating (`scripts/sketchup/check-floating.mjs`)

    node --max-old-space-size=3000 scripts/sketchup/check-floating.mjs   # about 15 s, exit code 1 if anything hangs

Run it after every rebuild of the web copy. It finds every part of the model that touches nothing standing on the
ground (gaps over 10-20 cm). Trees and bushes are drawn by the site and are not part of it (see below).

The statue plaza is about 1.84 m above the building's street in the SketchUp file, with streets that climb to it. Neither
that ground nor the slopes are in the export, so the site draws the plaza level with the street and step 5 brings
its statue, timber screen, bollards, railing and walkway down with it. Step 5 also adds the screen's 0.6 m base
(seen in "perspectives (2).png", missing from the export), rods in place of the swings' chains and the cord
of the reception lamp.

### Planting on the ground (`scripts/sketchup/seat-planting.mjs`)

The trees and bushes are Enscape placeholders whose pivots sit at their base (checked: within 4 cm;
20 cm for three tree kinds), so a placeholder's height is where the plant was placed. Plants floated
for two reasons:

- **Fixed height from the wrong surface:** when the park ground was added (`park-ground.mjs`), each
  plant was set to the highest of the surfaces in its 0.5 m grid cell, up to 0.6 m above it. Kerbs,
  planter rims and bench seats won, lifting plants beside them 0.17-0.56 m off their soil.
- **No base under them:** at the statue plaza the placeholders stand 0.85-2.16 m up over street
  paving, with nothing under them in the model.

The script grounds each plant with a ray straight down against ground and paving only: grass and
soil always count; a hard surface counts when it is wide (surface within 3 cm at three of four
points 0.35 m round the hit), so kerbs, rims and seats are passed through. A plant moves only when
its lowest point is more than 2 cm above that surface, nothing solid lies between, and its foliage
would not run into a wall. Where a higher rim stands within 2 m, the plant is in a planter missing
its fill (the planter along F. Concepcion has a 0.09 m floor and 2.15 m walls): it keeps the height
and the site fills the planter under it (`beds`). Planting beside the visitor's center is left as it
was. The six hedge modules are drawn to their footprint from the soil up; bushes next to walls are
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
casts five rays per step against the model, and tests the site's trees and bushes as generous
shapes. All 72 are clear; the only wall passed is the glazed entrance door, which the model draws
closed and free walking already treats as open. Run it after changing the model, planting or routes.
