"""Her tree and bush placeholders (Enscape proxies) with names and extents, for seat-planting.mjs.

The same walk over her COLLADA export as 3-dae-to-gltf.py (same parts kept), stopping before any
geometry is written: each tree or bush placeholder is recorded with its name, its pivot and the box
round its geometry, in the site frame.

usage: py -E -P plant-proxies.py <in.dae> <boxes.json> <out_dir>   ->  <out_dir>/proxies.json
"""
import sys, os, json, time, struct, collections, shutil
from urllib.parse import unquote
import re
import numpy as np
import xml.etree.ElementTree as ET

NS = '{http://www.collada.org/2005/11/COLLADASchema}'
src, boxes_path, out_dir = sys.argv[1:4]
CAP_COMP = int(sys.argv[4]) if len(sys.argv) > 4 else 25000
CAP_GEOM = int(sys.argv[5]) if len(sys.argv) > 5 else 150000
PARK = (-206.5, -179.5, 98, 442)        # her x, y (metres): the park strip
BUILDING = {'ID221278', 'ID115035'}      # visitor's center and its plot
EXCLUDE = {'ID115897', 'ID2361'}         # surroundings: houses, church, streets
EXCLUDE_NAMES = {'Object050'}
# Building elements imported from IFC keep their class in the name; "IfcSlab_-_Floor_CC__GRASS_Floor-Grnd-Susp..."
# is the park's raised ground slab, not planting. Without this, "grass" in the name dropped the whole ground.
BUILDING_ELEMENT = re.compile(r'^Ifc(Slab|Wall|Stair|Railing|Ramp|Beam|Column|Covering|Footing|Roof|Plate|Member)', re.I)
is_entourage = lambda name: bool(ENTOURAGE.search(name)) and not BUILDING_ELEMENT.search(name)
TREE_LIKE = re.compile(r'tree|palm|元件_2$', re.I)
BUSH_LIKE = re.compile(r'^(bush|shrub|hedge)', re.I)  # outdoor bushes only; climbers and pot plants are not redrawn
plants = []            # fountain water-spray effects (render-only)
INCH = 0.0254
# entourage left out: plants, people and vehicles (the site draws its own trees)
ENTOURAGE = re.compile(r'tree|bush|shrub|flower|creeper|ivy|fern|palm|grass|plant(?!er)|planta|plantinha|zamioculcas|alocasia|monstera|leaf|leaves|hedge|vine|'
                       r'people|person|guy|girl|dame|man_|woman|silhouette|human|child|kid|police|'
                       r'car\b|cartire|bmw|suv|truck|tire|wheel|vehicle|araç|bike|bicycle|motor', re.I)
os.makedirs(out_dir, exist_ok=True)
T = lambda tag: NS + tag
strip = lambda u: u[1:] if u and u.startswith('#') else u

# ---------------------------------------------------------------- pass 1: structure
nodes = {}       # id -> dict(name, m, geoms=[(geom, {symbol: material})], inst=[ids], kids=[ids])
roots, stack, counter = [], [], 0
images, effects, materials = {}, {}, {}
geo_tris = {}
geo_box = {}
t0 = time.time()
for ev, el in ET.iterparse(src, events=('start', 'end')):
    tag = el.tag[len(NS):]
    if ev == 'start':
        if tag == 'node':
            k = el.get('id') or f'anon{counter}'; counter += 1
            nodes[k] = {'name': el.get('name') or '', 'm': None, 'geoms': [], 'inst': [], 'kids': []}
            if stack: nodes[stack[-1]]['kids'].append(k)
            stack.append(k)
        continue
    if tag == 'matrix' and stack and nodes[stack[-1]]['m'] is None and el.text:
        nodes[stack[-1]]['m'] = np.array(el.text.split(), dtype=np.float64).reshape(4, 4)
    elif tag == 'instance_geometry' and stack:
        binds = {im.get('symbol'): strip(im.get('target')) for im in el.iter(T('instance_material'))}
        nodes[stack[-1]]['geoms'].append((strip(el.get('url')), binds))
    elif tag == 'instance_node' and stack:
        nodes[stack[-1]]['inst'].append(strip(el.get('url')))
    elif tag == 'node':
        k = stack.pop()
        if not stack: roots.append(k)
    elif tag == 'geometry':
        geo_tris[el.get('id')] = sum(int(t.get('count')) for t in el.iter(T('triangles')))
        mesh = el.find(T('mesh'))
        vx = mesh.find(T('vertices')) if mesh is not None else None
        if vx is not None:
            pid = strip(vx.find(T("input[@semantic='POSITION']")).get('source'))
            for so in mesh.findall(T('source')):
                if so.get('id') == pid and so.find(T('float_array')) is not None and so.find(T('float_array')).text:
                    a = np.array(so.find(T('float_array')).text.split(), dtype=np.float64).reshape(-1, 3)
                    geo_box[el.get('id')] = (a.min(0), a.max(0))
        el.clear()
    elif tag == 'image':
        f = el.find(T('init_from'))
        images[el.get('id')] = unquote(f.text) if f is not None else None
    elif tag == 'effect':
        e = {'color': [0.8, 0.8, 0.8, 1.0], 'image': None, 'alpha': 1.0}
        params = {}
        for np_ in el.iter(T('newparam')):
            s = np_.find(T('surface'))
            if s is not None and s.find(T('init_from')) is not None: params[np_.get('sid')] = ('surface', s.find(T('init_from')).text)
            s2 = np_.find(T('sampler2D'))
            if s2 is not None and s2.find(T('source')) is not None: params[np_.get('sid')] = ('sampler', s2.find(T('source')).text)
        dif = next(el.iter(T('diffuse')), None)
        if dif is not None:
            c = dif.find(T('color')); tx = dif.find(T('texture'))
            if c is not None: e['color'] = [float(v) for v in c.text.split()]
            if tx is not None:
                p = params.get(tx.get('texture'))
                if p and p[0] == 'sampler': p = params.get(p[1])
                e['image'] = p[1] if p else tx.get('texture')
        tr = next(el.iter(T('transparent')), None); ty = next(el.iter(T('transparency')), None)
        if tr is not None and tr.find(T('color')) is not None:
            col = [float(v) for v in tr.find(T('color')).text.split()]
            amt = float(ty.find(T('float')).text) if ty is not None and ty.find(T('float')) is not None else 1.0
            e['alpha'] = (1 - sum(col[:3]) / 3 * amt) if tr.get('opaque') == 'RGB_ZERO' else (col[3] * amt if len(col) > 3 else 1.0)
            e['alpha'] = max(0.0, min(1.0, e['alpha']))
        effects[el.get('id')] = e
        el.clear()
    elif tag == 'material':
        ie = el.find(T('instance_effect'))
        materials[el.get('id')] = {'name': el.get('name') or el.get('id'), 'effect': strip(ie.get('url')) if ie is not None else None}
    elif tag in ('library_geometries', 'library_effects'):
        el.clear()
print(f'pass 1: {time.time() - t0:.0f}s, {len(nodes)} nodes, {len(geo_tris)} geometries, {len(materials)} materials, {len(images)} images')

# ---------------------------------------------------------------- choose what to keep
sys.setrecursionlimit(100000)
memo = {}
def tris(k):
    if k in memo: return memo[k]
    n = nodes[k]
    memo[k] = sum(geo_tris.get(g, 0) for g, _ in n['geoms']) + sum(tris(i) for i in n['inst'] if i in nodes) + sum(tris(c) for c in n['kids'])
    return memo[k]
boxes = {b['id']: b for b in json.load(open(boxes_path)) if b['depth'] == 0}
scene_root = [r for r in roots if nodes[r]['name'] == 'SketchUp'][0]
keep_top = []
for k in nodes[scene_root]['kids']:
    b = boxes.get(k)
    if k in EXCLUDE or b is None or nodes[k]['name'] in EXCLUDE_NAMES: continue
    # only her design: parts lying wholly inside the park strip, plus the visitor's center and its plot
    lo, hi = b['lo'], b['hi']
    inside = PARK[0] - 0.5 <= lo[0] and hi[0] <= PARK[1] + 0.5 and PARK[2] - 0.5 <= lo[1] and hi[1] <= PARK[3] + 0.5
    if inside or k in BUILDING: keep_top.append(k)

# Interior furniture over CAP_COMP is kept when it stands inside the visitor's center (her x, y in metres):
# the site simplifies it per object (scripts/sketchup/4-optimize.mjs). Elsewhere it is still left out.
INTERIOR = (-237.5, -209.5, 121.5, 166.5)
HEAVY_MAX = int(os.environ.get('HEAVY_MAX', 12_000_000))
def inside_building(Mi):
    p = Mi[:3, 3] * INCH
    return INTERIOR[0] <= p[0] <= INTERIOR[1] and INTERIOR[2] <= p[1] <= INTERIOR[3]

skipped = collections.Counter(); skipped_tris = collections.Counter(); skipped_size = {}
placements = []   # (geom id, binds, world matrix, component name, heavy)
kept_by = collections.Counter(); kept_n = collections.Counter()
I4 = np.eye(4)
proxies = []
def proxy_points(k, M):
    # world corners of every geometry under component k, placed with M (k's own matrix included)
    out = []
    def rec(k, M, first):
        n = nodes[k]
        if not first: M = M @ (n['m'] if n['m'] is not None else I4)
        for g, _ in n['geoms']:
            if g in geo_box:
                lo, hi = geo_box[g]
                c = np.array([[x, y, z, 1] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
                out.append((M @ c.T).T[:, :3])
        for i in n['inst']:
            if i in nodes: rec(i, M @ (nodes[i]['m'] if nodes[i]['m'] is not None else I4), True)
        for c in n['kids']: rec(c, M, False)
    rec(k, M, True)
    return np.vstack(out) if out else None
def walk(k, M, via='(loose geometry)', leaf='(loose)', heavy=False):
    n = nodes[k]
    if is_entourage(n['name']):
        key = 'entourage: ' + n['name']; skipped[key] += 1; skipped_tris[key] += tris(k); return
    M = M @ (n['m'] if n['m'] is not None else I4)
    for g, binds in n['geoms']:
        if geo_tris.get(g, 0) > CAP_GEOM and not (heavy or inside_building(M)):
            skipped[f'geometry {g} in {n["name"]}'] += 1; skipped_tris[f'geometry {g} in {n["name"]}'] += geo_tris[g]; continue
        placements.append((g, binds, M, leaf, heavy or geo_tris.get(g, 0) > CAP_GEOM)); kept_by[via] += geo_tris.get(g, 0)
    for i in n['inst']:
        if i not in nodes: continue
        nm = nodes[i]['name']
        if is_entourage(nm) or (TREE_LIKE.search(nm) and not BUILDING_ELEMENT.search(nm)):
            key = 'entourage: ' + nm; skipped[key] += 1; skipped_tris[key] += tris(i)
            kind = 'tree' if TREE_LIKE.search(nm) else 'bush' if BUSH_LIKE.search(nm) else None
            if kind:
                Mi = M @ (nodes[i]['m'] if nodes[i]['m'] is not None else I4)
                wp = (Mi[:3, 3] * INCH)
                pts = proxy_points(i, Mi)
                if pts is not None:
                    w = pts * INCH
                    site = np.stack([w[:, 1] - 117.1, w[:, 2], w[:, 0] + 201.75], 1)
                    proxies.append({'kind': kind, 'name': nm, 'origin': [round(wp[1] - 117.1, 3), round(wp[2], 3), round(wp[0] + 201.75, 3)],
                                    'min': site.min(0).round(3).tolist(), 'max': site.max(0).round(3).tolist()})
            continue
        h = heavy
        if tris(i) > CAP_COMP:
            Mi = M @ (nodes[i]['m'] if nodes[i]['m'] is not None else I4)
            if not inside_building(Mi) or tris(i) > HEAVY_MAX:
                key = nm; skipped[key] += 1; skipped_tris[key] += tris(i)
                skipped_size[key] = (Mi[:3, 3] * INCH).round(1).tolist()
                continue
            h = True
        kept_n[nm] += 1
        walk(i, M, nm if via.startswith('top:') else via, nm, h)
    for c in n['kids']: walk(c, M, via, leaf, heavy)
M0 = nodes[scene_root]['m'] if nodes[scene_root]['m'] is not None else I4
for k in keep_top: walk(k, M0, 'top:' + nodes[k]['name'])
need = {g for g, *_ in placements}
print('kept, by top component:')
for name, n in kept_by.most_common(45): print(f'  {n:>9} tris  x{kept_n[name]:<4} {name}')
json.dump(proxies, open(os.path.join(out_dir, 'proxies.json'), 'w')); print('proxies', len(proxies)); sys.exit(0)
print('plants recorded', collections.Counter(p[0] for p in plants))
print(f'kept {len(keep_top)} top-level parts, {len(placements)} mesh placements, {sum(geo_tris.get(g, 0) for g, *_ in placements)} triangles, '
      f'{len(need)} distinct geometries ({sum(geo_tris.get(g, 0) for g in need)} triangles)')
print('heavy (simplified per object later):', collections.Counter(c for *_, c, h in placements if h).most_common(20))
print('skipped (heavy):')
for name, n in skipped_tris.most_common(int(os.environ.get('REPORT_N', 40))):
    print(f'  {n:>9} tris  x{skipped[name]:<3} {name}  at {skipped_size.get(name)}')
if os.environ.get('REPORT_ONLY'): sys.exit(0)

# ---------------------------------------------------------------- pass 2: geometry, kept in each component's own space
def source_array(mesh, sid):
    for s in mesh.findall(T('source')):
        if s.get('id') == sid:
            fa = s.find(T('float_array'))
            acc = s.find(T('technique_common')).find(T('accessor'))
            stride = int(acc.get('stride') or 1)
            return np.array(fa.text.split() if fa.text else [], dtype=np.float32).reshape(-1, stride)
    return None
geo = {}   # geom id -> [(material symbol, positions, normals | None, uvs | None)]
t0 = time.time()
for ev, el in ET.iterparse(src, events=('end',)):
    tag = el.tag[len(NS):]
    if tag == 'geometry':
        gid = el.get('id')
        if gid in need:
            parts = []
            mesh = el.find(T('mesh'))
            vx = mesh.find(T('vertices')) if mesh is not None else None
            if vx is not None:
                vsem = {i.get('semantic'): strip(i.get('source')) for i in vx.findall(T('input'))}
                P = source_array(mesh, vsem.get('POSITION'))
                N = source_array(mesh, vsem['NORMAL']) if 'NORMAL' in vsem else None
                for tri in mesh.findall(T('triangles')):
                    pe = tri.find(T('p'))
                    if pe is None or not pe.text: continue
                    ins = tri.findall(T('input'))
                    stride = max(int(i.get('offset')) for i in ins) + 1
                    idx = np.array(pe.text.split(), dtype=np.int64).reshape(-1, stride)
                    vo = next(int(i.get('offset')) for i in ins if i.get('semantic') == 'VERTEX')
                    pos = P[idx[:, vo]][:, :3]
                    nor = None
                    ni = next((i for i in ins if i.get('semantic') == 'NORMAL'), None)
                    if ni is not None: nor = source_array(mesh, strip(ni.get('source')))[idx[:, int(ni.get('offset'))]][:, :3]
                    elif N is not None: nor = N[idx[:, vo]][:, :3]
                    ti = next((i for i in ins if i.get('semantic') == 'TEXCOORD'), None)
                    uv = source_array(mesh, strip(ti.get('source')))[idx[:, int(ti.get('offset'))]][:, :2] if ti is not None else None
                    parts.append((tri.get('material'), pos, nor, uv))
            geo[gid] = parts
        el.clear()
    elif tag == 'library_geometries':
        el.clear(); break
print(f'pass 2: {time.time() - t0:.0f}s, {len(geo)} geometries read')

# ---------------------------------------------------------------- write glTF: one mesh per geometry, one node per placement
# her frame (inches, Z up) -> site frame (metres, Y up): x = y_her, y = z_her, z = x_her, then shift
SHIFT = np.array([-117.1, 0.0, 201.75])
AX = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], dtype=np.float64)
F = np.eye(4); F[:3, :3] = AX * INCH; F[:3, 3] = SHIFT
MIRROR = np.diag([-1.0, 1.0, 1.0, 1.0])
img_dir = os.path.join(os.path.dirname(src))
gl = {'asset': {'version': '2.0', 'generator': 'dae2gltf (SketchUp export of Justenia Batula, Rio Verde Center)'},
      'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [],
      'samplers': [{'wrapS': 10497, 'wrapT': 10497}], 'accessors': [], 'bufferViews': [], 'buffers': []}
blob = bytearray()
def add(arr, target=None):
    arr = np.ascontiguousarray(arr, dtype=np.float32)
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob.extend(arr.tobytes())
    gl['bufferViews'].append({'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes, **({'target': target} if target else {})})
    acc = {'bufferView': len(gl['bufferViews']) - 1, 'componentType': 5126, 'count': len(arr), 'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3'}[arr.shape[1]]}
    if arr.shape[1] == 3: acc['min'] = arr.min(0).tolist(); acc['max'] = arr.max(0).tolist()
    gl['accessors'].append(acc)
    return len(gl['accessors']) - 1
img_index = {}
def has_alpha(path):
    try:
        with open(path, 'rb') as f: h = f.read(32)
        return h[:8] == b'\x89PNG\r\n\x1a\n' and h[25] in (4, 6)
    except OSError: return False
os.makedirs(os.path.join(out_dir, 'tex'), exist_ok=True)
mat_index = {}
def material(mid):
    if mid in mat_index: return mat_index[mid]
    mat = materials.get(mid, {'name': mid, 'effect': None}); eff = effects.get(mat['effect'], {'color': [0.8, 0.8, 0.8, 1], 'image': None, 'alpha': 1})
    m = {'name': mat['name'], 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.85}}
    col = list(eff['color'][:3]) + [eff['alpha']]
    img = images.get(eff['image']) if eff['image'] else None
    if img:
        path = os.path.join(img_dir, img)
        if os.path.exists(path):
            if img not in img_index:
                dst = f'tex/{len(img_index):04d}{os.path.splitext(img)[1].lower()}'
                shutil.copyfile(path, os.path.join(out_dir, dst))
                gl['images'].append({'uri': dst, 'name': os.path.splitext(os.path.basename(img))[0]})
                gl['textures'].append({'sampler': 0, 'source': len(gl['images']) - 1})
                img_index[img] = (len(gl['textures']) - 1, has_alpha(path))
            ti, alpha_png = img_index[img]
            m['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti}
            col = [1, 1, 1, eff['alpha']]
            if alpha_png and eff['alpha'] >= 0.99: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5
    m['pbrMetallicRoughness']['baseColorFactor'] = col
    if eff['alpha'] < 0.99: m['alphaMode'] = 'BLEND'
    gl['materials'].append(m)
    mat_index[mid] = len(gl['materials']) - 1
    return mat_index[mid]

# Her export writes some faces twice, once per side, each with its own material (the plaza's tan
# stone and a grey herringbone, for one): drawn double-sided, the two copies fight. Keep one copy:
# for a horizontal face the one facing up, otherwise the first one written.
def drop_duplicate_faces(parts):
    seen = {}                      # triangle (rounded, vertex order ignored) -> (part, index, up)
    keeps = [np.ones(len(pos) // 3, bool) for _, pos, _, _ in parts]
    dropped = 0
    for k, (sym, pos, nor, uv) in enumerate(parts):
        if not len(pos): continue
        P3 = np.round(pos.reshape(-1, 3, 3), 2)
        up = nor.reshape(-1, 3, 3)[:, :, 2].mean(1) if nor is not None else np.zeros(len(P3))   # her frame is Z up
        for t in range(len(P3)):
            kb = tuple(sorted(map(tuple, P3[t].tolist())))
            prev = seen.get(kb)
            if prev is None: seen[kb] = (k, t, up[t]); continue
            pk, pt, pup = prev
            if pk == k: continue           # same material twice: not a two-sided pair
            dropped += 1
            if abs(up[t]) > 0.7 and up[t] > pup:
                keeps[pk][pt] = False; seen[kb] = (k, t, up[t])   # this copy faces up: it wins
            else:
                keeps[k][t] = False
    out = []
    for (sym, pos, nor, uv), keep in zip(parts, keeps):
        if keep.all(): out.append((sym, pos, nor, uv)); continue
        m = np.repeat(keep, 3)
        out.append((sym, pos[m], nor[m] if nor is not None else None, uv[m] if uv is not None else None))
    return out, dropped
duplicates = [0]
for gid in list(geo):
    geo[gid], d = drop_duplicate_faces(geo[gid])
    duplicates[0] += d
print(f'two-sided duplicates removed: {duplicates[0]} triangles')

mesh_index = {}   # (geom, mirrored, binds) -> mesh
rewound = [0, 0]
def mesh_for(gid, mirrored, binds):
    key = (gid, mirrored, tuple(sorted(binds.items())))
    if key in mesh_index: return mesh_index[key]
    prims = []
    for sym, pos, nor, uv in geo.get(gid, []):
        if not len(pos): continue   # every face of this part was the back copy of another
        mi = material(binds.get(sym, sym))
        p = pos.astype(np.float32).copy(); n = nor.astype(np.float32).copy() if nor is not None else None; u = uv
        if n is not None and len(p):
            # Many of her faces are wound against their own normals (the roof top faces down, its soffit up):
            # three.js then lights the visible side with the reversed normal and it renders dark.
            # Turn each such triangle so its winding agrees with its normals.
            P3 = p.reshape(-1, 3, 3); N3 = n.reshape(-1, 3, 3)
            face = np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0])
            bad = np.einsum('ij,ij->i', face, N3.sum(1)) < 0
            if bad.any():
                order = np.arange(len(p)).reshape(-1, 3)
                order[bad] = order[bad][:, [0, 2, 1]]
                order = order.reshape(-1)
                p = p[order]; n = n[order]; u = u[order] if u is not None else None
                rewound[0] += int(bad.sum()); rewound[1] += len(bad)
        if mirrored:   # mirror in the component's own space so the node matrix keeps a positive determinant
            p[:, 0] *= -1
            if n is not None: n[:, 0] *= -1
            order = np.arange(len(p)).reshape(-1, 3)[:, ::-1].reshape(-1)
            p = p[order]; n = n[order] if n is not None else None; u = u[order] if u is not None else None
        attrs = {'POSITION': add(p, 34962)}
        if n is not None: attrs['NORMAL'] = add(n, 34962)
        if u is not None and 'baseColorTexture' in gl['materials'][mi]['pbrMetallicRoughness']:
            u = u.astype(np.float32).copy(); u[:, 1] = 1 - u[:, 1]
            attrs['TEXCOORD_0'] = add(u, 34962)
        prims.append({'attributes': attrs, 'material': mi})
    if not prims: mesh_index[key] = None; return None
    gl['meshes'].append({'name': gid, 'primitives': prims})
    mesh_index[key] = len(gl['meshes']) - 1
    return mesh_index[key]

total = 0
for g, binds, M, comp, heavy in placements:
    mirrored = np.linalg.det(M[:3, :3]) < 0
    mi = mesh_for(g, mirrored, binds)
    if mi is None: continue
    W = F @ M @ (MIRROR if mirrored else I4)
    gl['nodes'].append({'name': comp, 'mesh': mi, 'matrix': W.T.reshape(-1).tolist(), 'extras': {'heavy': bool(heavy)}})
    gl['scenes'][0]['nodes'].append(len(gl['nodes']) - 1)
    total += geo_tris.get(g, 0)
with open(os.path.join(out_dir, 'model.bin'), 'wb') as f: f.write(blob)
gl['buffers'].append({'uri': 'model.bin', 'byteLength': len(blob)})
json.dump(gl, open(os.path.join(out_dir, 'model.gltf'), 'w'))
print(f'rewound {rewound[0]} of {rewound[1]} triangles to match their normals')
print(f'wrote {len(gl["nodes"])} nodes, {len(gl["meshes"])} meshes, {total} placed triangles, {len(gl["materials"])} materials, '
      f'{len(gl["images"])} textures, bin {len(blob) / 1e6:.0f} MB')
