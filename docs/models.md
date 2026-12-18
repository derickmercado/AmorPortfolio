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
