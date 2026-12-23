"""Step 1 of the tree pipeline: slim a multi-million-triangle Poly Haven scan
down to what the browser baker needs, and split its canopy into clusters.

    python3 tools/prep.py <asset> <variant> <out-name>

Reads tools/raw/<asset>/, writes tools/raw/_prep/<out-name>.{bin,json}.
Meshes whose material name contains a WOOD word are kept as solid wood; all
other triangles (leaves, twigs, fine branches) are grouped into CLUSTERS.
"""
import json, os, sys
import numpy as np
from scipy.cluster.vq import kmeans2
from scipy.spatial import cKDTree

CLUSTERS = 196
asset, variant, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
here = os.path.dirname(os.path.abspath(__file__))
src = f'{here}/raw/{asset}'
g = json.load(open(f'{src}/{asset}.gltf'))
buf = np.memmap(f'{src}/{g["buffers"][0]["uri"]}', dtype=np.uint8, mode='r')
DT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    n = NC[a['type']]; d = np.dtype(DT[a['componentType']])
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = v.get('byteStride')
    if st and st != d.itemsize * n:
        raw = np.lib.stride_tricks.as_strided(buf[off:], (a['count'], d.itemsize * n), (st, 1))
        return np.ascontiguousarray(raw).view(d).reshape(-1, n)
    return np.frombuffer(buf[off:off + a['count'] * n * d.itemsize].tobytes(), d).reshape(-1, n)

def tex(mat):
    def uri(t): return f"{asset}/{g['images'][g['textures'][t['index']]['source']]['uri']}" if t else None
    p = mat.get('pbrMetallicRoughness', {})
    return dict(map=uri(p.get('baseColorTexture')), normal=uri(mat.get('normalTexture')), arm=uri(p.get('metallicRoughnessTexture')))

parts = []
for p in g['meshes'][variant]['primitives']:
    m = g['materials'][p['material']]; at = p['attributes']
    parts.append(dict(name=m['name'], tex=tex(m), pos=acc(at['POSITION']).astype(np.float32), nor=acc(at['NORMAL']).astype(np.float32),
                      uv=acc(at['TEXCOORD_0']).astype(np.float32), idx=acc(p['indices']).reshape(-1, 3).astype(np.uint32)))

def alpha(name):
    # Poly Haven ships cut-outs as separate maps that its glTF files leave out.
    n = name.replace(asset, '').strip('_')
    for f in ([f'{n}_alpha'] if n else []) + (['Alpha', 'opacity'] if not n else []):
        for ext in ('png', 'jpg'):
            if os.path.exists(f'{src}/textures/{f}.{ext}'): return f'{asset}/textures/{f}.{ext}'
for p in parts: p['tex']['alpha'] = alpha(p['name']) if p['name'] != asset else None

def is_wood(n):
    n = n.replace(asset, '')
    return n == '' or any(w in n for w in ('trunk', 'bark'))
wood = [p for p in parts if is_wood(p['name'])]
soft = [p for p in parts if not is_wood(p['name'])]
print(asset, 'wood', [(p['name'], len(p['idx'])) for p in wood], 'canopy', [(p['name'], len(p['idx'])) for p in soft])

# Centre on the foot of the trunk, stand on y = 0.
w = np.concatenate([p['pos'] for p in wood]); y0 = w[:, 1].min()
foot = w[w[:, 1] < y0 + 0.03 * np.ptp(w[:, 1])][:, [0, 2]].mean(0)
for p in parts:
    p['pos'] = p['pos'] - np.array([foot[0], y0, foot[1]], np.float32)
allp = np.concatenate([p['pos'][:: max(1, len(p['pos']) // 200000)] for p in parts])
height = float(allp[:, 1].max()); radius = float(np.hypot(allp[:, 0], allp[:, 2]).max())

rng = np.random.default_rng(7)
cent = [p['pos'][p['idx']].mean(1) for p in soft]
leafy = [c for p, c in zip(soft, cent) if 'branch' not in p['name']] or cent
samp = np.concatenate(leafy); samp = samp[rng.choice(len(samp), min(120000, len(samp)), replace=False)]
ctr, _ = kmeans2(samp, CLUSTERS, iter=25, minit='++', seed=7)
tree = cKDTree(ctr)

blob, meta = [], dict(asset=asset, height=height, radius=radius, wood=[], soft=[], clusters=[])
size = 0
def put(a):
    global size
    b = np.ascontiguousarray(a).tobytes(); o = size; blob.append(b); size += len(b); return [o, len(b)]
for p in wood:
    meta['wood'].append(dict(name=p['name'], tex=p['tex'], pos=put(p['pos']), nor=put(p['nor']), uv=put(p['uv']), idx=put(p['idx'])))
labels = [tree.query(c, workers=-1)[1] for c in cent]
for p, l in zip(soft, labels):
    o = np.argsort(l, kind='stable'); n = np.bincount(l, minlength=CLUSTERS); s = np.concatenate([[0], np.cumsum(n)])
    meta['soft'].append(dict(name=p['name'], tex=p['tex'], pos=put(p['pos']), nor=put(p['nor']), uv=put(p['uv']), idx=put(p['idx'][o]), start=s.tolist()))
for k in range(CLUSTERS):
    pts = np.concatenate([c[l == k] for c, l in zip(cent, labels)])
    c = ctr[k]; r = np.percentile(np.linalg.norm(pts - c, axis=1), 97) * 1.1 if len(pts) else 0.01
    meta['clusters'].append([round(float(x), 4) for x in (*c, r)])
os.makedirs(f'{here}/raw/_prep', exist_ok=True)
open(f'{here}/raw/_prep/{out}.bin', 'wb').write(b''.join(blob))
json.dump(meta, open(f'{here}/raw/_prep/{out}.json', 'w'))
print(out, 'height', round(height, 2), 'radius', round(radius, 2), 'MB', size // 1000000, 'median cluster radius', round(float(np.median([c[3] for c in meta['clusters']])), 2))
