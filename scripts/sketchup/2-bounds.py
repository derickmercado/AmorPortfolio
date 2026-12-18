import sys, time, pickle, json
import numpy as np
import xml.etree.ElementTree as ET
NS = '{http://www.collada.org/2005/11/COLLADASchema}'
path = sys.argv[1]
d = pickle.load(open(sys.argv[2], 'rb')); nodes, geo_tris, roots = d['nodes'], d['geo_tris'], d['roots']
geo_box = {}; mats = {}
stack = []; counter = 0
t = time.time()
for ev, el in ET.iterparse(path, events=('start', 'end')):
    tag = el.tag[len(NS):]
    if ev == 'start':
        if tag == 'node':
            key = el.get('id') or f'anon{counter}'; counter += 1
            stack.append(key)
        continue
    if tag == 'matrix' and stack and stack[-1] not in mats:
        mats[stack[-1]] = np.array(el.text.split(), dtype=np.float64).reshape(4, 4)
    elif tag == 'node': stack.pop()
    elif tag == 'geometry':
        mesh = el.find(NS + 'mesh')
        vx = mesh.find(NS + 'vertices') if mesh is not None else None
        pos_id = vx.find(NS + "input[@semantic='POSITION']").get('source')[1:] if vx is not None else None
        for src in (mesh.findall(NS + 'source') if pos_id else []):
            if src.get('id') == pos_id:
                a = np.array(src.find(NS + 'float_array').text.split(), dtype=np.float64).reshape(-1, 3)
                geo_box[el.get('id')] = (a.min(0), a.max(0)) if len(a) else None
        el.clear()
    elif tag == 'library_geometries': el.clear()
print('pass seconds', round(time.time() - t))
sys.setrecursionlimit(100000)
def corners(b):
    lo, hi = b
    return np.array([[x, y, z, 1] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
memo = {}
def box(k):  # local bbox of node k including its own matrix
    if k in memo: return memo[k]
    name, gs, ins, ch = nodes[k]
    pts = []
    for g in gs:
        if geo_box.get(g) is not None: pts.append(corners(geo_box[g]))
    for i in ins:
        if i in nodes and box(i) is not None: pts.append(corners(box(i)))
    for c in ch:
        if box(c) is not None: pts.append(corners(box(c)))
    if not pts: memo[k] = None; return None
    P = np.vstack(pts)
    M = mats.get(k, np.eye(4))
    W = (M @ P.T).T[:, :3]
    memo[k] = (W.min(0), W.max(0)); return memo[k]
tm = {}
def tris(k):
    if k in tm: return tm[k]
    name, gs, ins, ch = nodes[k]
    tm[k] = sum(geo_tris.get(g, 0) for g in gs) + sum(tris(i) for i in ins if i in nodes) + sum(tris(c) for c in ch); return tm[k]
root = [r for r in roots if nodes[r][0] == 'SketchUp'][0]
M0 = mats.get(root, np.eye(4))
def world(k, M):
    b = box(k)
    return None if b is None else b
out = []
def emit(k, M, depth):
    # world box: apply parent transform M to this node's (already self-transformed) local box
    b = box(k)
    if b is None: return
    c = (M @ corners(b).T).T[:, :3]
    lo, hi = c.min(0) * 0.0254, c.max(0) * 0.0254
    name, gs, ins, ch = nodes[k]
    label = name
    if ins and ins[0] in nodes and (not name or name.startswith(('SketchUp_Instance', 'group_'))): label = f'{name}->{nodes[ins[0]][0]}'
    out.append({'id': k, 'name': label, 'tris': tris(k), 'lo': lo.tolist(), 'hi': hi.tolist(), 'depth': depth})
    if depth < 2 and tris(k) > 300000:
        Mk = M @ mats.get(k, np.eye(4))
        for cc in ch + [i for i in ins if i in nodes]: emit(cc, Mk, depth + 1)
for k in nodes[root][3]: emit(k, M0, 0)
json.dump(out, open(sys.argv[3], 'w'))
lo = np.array([o['lo'] for o in out if o['depth'] == 0]).min(0); hi = np.array([o['hi'] for o in out if o['depth'] == 0]).max(0)
print('scene extent metres', lo.round(1), hi.round(1))
for o in sorted([o for o in out if o['depth'] == 0], key=lambda o: -o['tris'])[:12]:
    print(o['tris'], o['name'], np.round(o['lo'], 1), np.round(o['hi'], 1))
