import sys, collections, json, time
import xml.etree.ElementTree as ET
NS = '{http://www.collada.org/2005/11/COLLADASchema}'
path = sys.argv[1]
geo_tris = {}; geo_name = {}
nodes = {}  # id -> (name, [geom urls], [node urls], [child node ids])
lib_nodes = {}
t = time.time()
stack = []
def strip(u): return u[1:] if u.startswith('#') else u
roots = []
counter = 0
for ev, el in ET.iterparse(path, events=('start', 'end')):
    tag = el.tag[len(NS):] if el.tag.startswith(NS) else el.tag
    if ev == 'start':
        if tag == 'node':
            key = el.get('id') or f'anon{counter}'; counter += 1
            nodes[key] = [el.get('name') or '', [], [], []]
            if stack: nodes[stack[-1]][3].append(key)
            stack.append(key)
        continue
    if tag == 'instance_geometry' and stack: nodes[stack[-1]][1].append(strip(el.get('url')))
    elif tag == 'instance_node' and stack: nodes[stack[-1]][2].append(strip(el.get('url')))
    elif tag == 'node':
        k = stack.pop()
        if not stack: roots.append(k)
    elif tag == 'triangles' or tag == 'polylist' or tag == 'lines':
        pass
    elif tag == 'geometry':
        n = 0
        for tr in el.iter(NS + 'triangles'): n += int(tr.get('count'))
        geo_tris[el.get('id')] = n; geo_name[el.get('id')] = el.get('name')
        el.clear()
    elif tag in ('library_geometries',):
        el.clear()
print('parsed in', round(time.time() - t), 's; geometries', len(geo_tris), 'nodes', len(nodes), 'roots', len(roots))
memo = {}
def tris(k):
    if k in memo: return memo[k]
    name, gs, ins, ch = nodes[k]
    n = sum(geo_tris.get(g, 0) for g in gs) + sum(tris(i) for i in ins if i in nodes) + sum(tris(c) for c in ch)
    memo[k] = n; return n
sys.setrecursionlimit(100000)
total = sum(tris(r) for r in roots)
print('total triangles in scene', total)
# breakdown: walk down from roots while a node holds >40% of its parent
def report(k, depth, budget):
    name, gs, ins, ch = nodes[k]
    kids = [(tris(c), c) for c in ch] + [(tris(i), i) for i in ins if i in nodes]
    kids.sort(reverse=True)
    print('  ' * depth + f'{tris(k):>10}  {name}  (own {sum(geo_tris.get(g,0) for g in gs)}, {len(ch)} children, {len(ins)} instances)')
    if depth < 3:
        for n, c in kids[:12]:
            if n > total * 0.01: report(c, depth + 1, budget)
import pickle
pickle.dump({'nodes': nodes, 'geo_tris': geo_tris, 'roots': roots}, open(sys.argv[2], 'wb'))
def show(k, depth):
    name, gs, ins, ch = nodes[k]
    print('  ' * depth + f'{tris(k):>10}  {name}  [{k}]')
    if depth < 2:
        kids = sorted([(tris(c), c) for c in ch] + [(tris(i), i) for i in ins if i in nodes], reverse=True)
        for n, c in kids[:25]:
            if n > 20000: show(c, depth + 1)
        small = [c for n, c in kids if n <= 20000]
        if small: print('  ' * (depth + 1) + f'... {len(small)} smaller parts, {sum(tris(c) for c in small)} tris')
for r in roots: show(r, 0)
