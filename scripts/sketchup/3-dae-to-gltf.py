"""Stream a SketchUp COLLADA export into a glTF (JSON + bin + external textures),
keeping only chosen top-level parts and skipping very heavy entourage.

usage: python dae2gltf.py <in.dae> <boxes.json> <out_dir> [cap_component] [cap_geometry]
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

skipped = collections.Counter(); skipped_tris = collections.Counter(); skipped_size = {}
placements = []   # (geom id, binds, world matrix)
kept_by = collections.Counter(); kept_n = collections.Counter(); mat_via = collections.Counter()
I4 = np.eye(4)
def local_size(k):
    return None
def walk(k, M, via='(loose geometry)'):
    n = nodes[k]
    if ENTOURAGE.search(n['name']):
        key = 'entourage: ' + n['name']; skipped[key] += 1; skipped_tris[key] += tris(k); return
    M = M @ (n['m'] if n['m'] is not None else I4)
    for g, binds in n['geoms']:
        if geo_tris.get(g, 0) > CAP_GEOM:
            skipped[f'geometry {g} in {n["name"]}'] += 1; skipped_tris[f'geometry {g} in {n["name"]}'] += geo_tris[g]; continue
        placements.append((g, binds, M)); kept_by[via] += geo_tris.get(g, 0)
        for tgt in set(binds.values()): mat_via[(materials.get(tgt, {}).get('name', tgt), via)] += geo_tris.get(g, 0)
    for i in n['inst']:
        if i not in nodes: continue
        nm = nodes[i]['name']
        if ENTOURAGE.search(nm) or TREE_LIKE.search(nm):
            key = 'entourage: ' + nm; skipped[key] += 1; skipped_tris[key] += tris(i)
            kind = 'tree' if TREE_LIKE.search(nm) else 'bush' if BUSH_LIKE.search(nm) else None
            if kind:
                Mi = M @ (nodes[i]['m'] if nodes[i]['m'] is not None else I4)
                wp = (Mi[:3, 3] * INCH)
                plants.append((kind, round(wp[1] - 117.1, 2), round(wp[2], 2), round(wp[0] + 201.75, 2)))
            continue
        if tris(i) > CAP_COMP:
            key = nodes[i]['name']; skipped[key] += 1; skipped_tris[key] += tris(i)
            skipped_size[key] = (M[:3, 3] * INCH).round(1).tolist()
            continue
        kept_n[nodes[i]['name']] += 1
        walk(i, M, nodes[i]['name'] if via.startswith('top:') else via)
    for c in n['kids']: walk(c, M, via)
M0 = nodes[scene_root]['m'] if nodes[scene_root]['m'] is not None else I4
for k in keep_top: walk(k, M0, 'top:' + nodes[k]['name'])
need = {g for g, _, _ in placements}
print('kept, by top component:')
for name, n in kept_by.most_common(45): print(f'  {n:>9} tris  x{kept_n[name]:<4} {name}')
if os.environ.get('MATS'):
    want = os.environ['MATS'].split(',')
    for (mn, via), n in mat_via.most_common():
        if mn in want and n > 3000: print(f'  {mn:<16} {n:>8}  {via}')
json.dump(plants, open(os.path.join(out_dir, 'plants.json'), 'w'))
print('plants recorded', collections.Counter(p[0] for p in plants))
if os.environ.get('REPORT_ONLY'): sys.exit(0)
print(f'kept {len(keep_top)} top-level parts, {len(placements)} mesh placements, {sum(geo_tris.get(g, 0) for g, _, _ in placements)} triangles')
print('skipped (heavy):')
for name, n in skipped_tris.most_common(60):
    print(f'  {n:>9} tris  x{skipped[name]:<3} {name}  at {skipped_size.get(name)}')

# ---------------------------------------------------------------- pass 2: geometry
by_geom = collections.defaultdict(list)
for g, binds, M in placements: by_geom[g].append((binds, M))
# her frame (inches, Z up) -> site frame (metres, Y up): x = y_her, y = z_her, z = x_her, then shift
SHIFT = np.array([-117.1, 0.0, 201.75])
AX = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], dtype=np.float64)
out = collections.defaultdict(lambda: {'p': [], 'n': [], 'uv': []})   # material id -> lists
def source_array(mesh, sid):
    for s in mesh.findall(T('source')):
        if s.get('id') == sid:
            fa = s.find(T('float_array'))
            acc = s.find(T('technique_common')).find(T('accessor'))
            stride = int(acc.get('stride') or 1)
            return np.array(fa.text.split() if fa.text else [], dtype=np.float32).reshape(-1, stride)
    return None
t0 = time.time(); done = 0
for ev, el in ET.iterparse(src, events=('end',)):
    tag = el.tag[len(NS):]
    if tag == 'geometry':
        gid = el.get('id')
        if gid in by_geom:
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
                    sym = tri.get('material')
                    for binds, M in by_geom[gid]:
                        mat = binds.get(sym, sym)
                        R = M[:3, :3]; tvec = M[:3, 3]
                        wp = (pos.astype(np.float64) @ R.T + tvec) * INCH
                        wp = wp @ AX.T + SHIFT
                        mirror = np.linalg.det(R) < 0
                        if nor is not None:
                            Nm = np.linalg.inv(R).T
                            wn = nor.astype(np.float64) @ Nm.T @ AX.T
                            wn /= np.maximum(np.linalg.norm(wn, axis=1, keepdims=True), 1e-9)
                        else:
                            wn = None
                        if mirror:  # flip winding
                            order = np.arange(len(wp)).reshape(-1, 3)[:, ::-1].reshape(-1)
                            wp = wp[order]; wn = wn[order] if wn is not None else None
                            uvm = uv[order] if uv is not None else None
                        else:
                            uvm = uv
                        o = out[mat]
                        o['p'].append(wp.astype(np.float32))
                        o['n'].append(wn.astype(np.float32) if wn is not None else None)
                        o['uv'].append(uvm.astype(np.float32) if uvm is not None else None)
            done += 1
        el.clear()
    elif tag == 'library_geometries':
        el.clear(); break
print(f'pass 2: {time.time() - t0:.0f}s, {done} geometries read')

# ---------------------------------------------------------------- write glTF
img_dir = os.path.join(os.path.dirname(src))
gl = {'asset': {'version': '2.0', 'generator': 'dae2gltf (SketchUp export of Justenia Batula, Rio Verde Center)'},
      'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': 'rio-verde-center', 'mesh': 0}],
      'meshes': [{'name': 'model', 'primitives': []}], 'materials': [], 'textures': [], 'images': [], 'samplers': [{'wrapS': 10497, 'wrapT': 10497}],
      'accessors': [], 'bufferViews': [], 'buffers': []}
blob = bytearray()
def add(arr, target=None):
    arr = np.ascontiguousarray(arr)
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
total = 0
for mid, o in out.items():
    P = np.concatenate(o['p']); total += len(P) // 3
    has_n = all(n is not None for n in o['n']); has_uv = all(u is not None for u in o['uv'])
    mat = materials.get(mid, {'name': mid, 'effect': None}); eff = effects.get(mat['effect'], {'color': [0.8, 0.8, 0.8, 1], 'image': None, 'alpha': 1})
    m = {'name': mat['name'], 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 0.85}}
    col = list(eff['color'][:3]) + [eff['alpha']]
    img = images.get(eff['image']) if eff['image'] else None
    if img and has_uv:
        path = os.path.join(img_dir, img)
        if os.path.exists(path):
            if img not in img_index:
                dst = f'tex/{len(img_index):04d}{os.path.splitext(img)[1].lower()}'
                shutil.copyfile(path, os.path.join(out_dir, dst))
                gl['images'].append({'uri': dst}); gl['textures'].append({'sampler': 0, 'source': len(gl['images']) - 1})
                img_index[img] = (len(gl['textures']) - 1, has_alpha(path))
            ti, alpha_png = img_index[img]
            m['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti}
            col = [1, 1, 1, eff['alpha']]
            if alpha_png and eff['alpha'] >= 0.99: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.5
    m['pbrMetallicRoughness']['baseColorFactor'] = col
    if eff['alpha'] < 0.99: m['alphaMode'] = 'BLEND'
    gl['materials'].append(m)
    attrs = {'POSITION': add(P, 34962)}
    if has_n: attrs['NORMAL'] = add(np.concatenate(o['n']), 34962)
    if has_uv and 'baseColorTexture' in m['pbrMetallicRoughness']:
        uv = np.concatenate(o['uv']).copy(); uv[:, 1] = 1 - uv[:, 1]
        attrs['TEXCOORD_0'] = add(uv, 34962)
    gl['meshes'][0]['primitives'].append({'attributes': attrs, 'material': len(gl['materials']) - 1})
with open(os.path.join(out_dir, 'model.bin'), 'wb') as f: f.write(blob)
gl['buffers'].append({'uri': 'model.bin', 'byteLength': len(blob)})
json.dump(gl, open(os.path.join(out_dir, 'model.gltf'), 'w'))
print(f'wrote {total} triangles, {len(gl["materials"])} materials, {len(gl["images"])} textures, bin {len(blob) / 1e6:.0f} MB')
