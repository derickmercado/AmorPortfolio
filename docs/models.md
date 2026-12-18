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
the scripts in `scripts/sketchup/` stream the file with Blender's bundled Python (it has numpy):

1. `1-structure.py <dae> <tree.pkl>`: node tree and triangle counts.
2. `2-bounds.py <dae> <tree.pkl> <boxes.json>`: where each top-level part sits, in metres.
3. `3-dae-to-gltf.py <dae> <boxes.json> <out_dir>`: keeps **only the visitor's center, its plot and
   the park strip** (`PARK`, `BUILDING`); leaves out the surroundings (houses, church, streets),
   people, cars, render-only water sprays and any single component over 25,000 triangles
   (office chairs, potted plants). Her trees and bushes are Enscape placeholders, so their
   positions are written to `plants.json` and drawn by the site (`src/viewer/rio/planting.json`).
   Coordinates are mapped into the site frame (x = her y − 117.1, y = her z, z = her x + 201.75).
4. `node scripts/sketchup/4-shrink.mjs <out_dir>/model.gltf public/models/rio-verde-center.glb 0.25 0.002 1024`:
   weld, simplify, 1024 px WebP textures, Draco. Result: about 1.6 million triangles, 8 MB.
