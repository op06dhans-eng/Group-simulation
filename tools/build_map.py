# 由 20 公尺高程資料產生遊戲地圖：底圖 + 六角格地形 + 關鍵地點
import sys, json, math, base64, io
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from matplotlib.colors import LightSource
from scipy.ndimage import gaussian_filter

DEM = sys.argv[1]; OUT = sys.argv[2]; DBG = sys.argv[3]
G = np.load(DEM); GE0, GN0, RES = 280000, 2766000, 20

# ---------- 經緯度 -> TWD97 二度分帶 ----------
def twd97(lon, lat):
    a = 6378137.0; f = 1/298.257222101; k0 = 0.9999; lon0 = math.radians(121); x0 = 250000
    e2 = 2*f - f*f; ep2 = e2/(1-e2)
    phi = math.radians(lat); lam = math.radians(lon)
    N = a/math.sqrt(1-e2*math.sin(phi)**2); T = math.tan(phi)**2; C = ep2*math.cos(phi)**2
    A = (lam-lon0)*math.cos(phi)
    M = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*phi)
           +(15*e2**2/256+45*e2**3/1024)*math.sin(4*phi)-(35*e2**3/3072)*math.sin(6*phi))
    x = x0 + k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)
    y = k0*(M+N*math.tan(phi)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))
    return x, y

# ---------- 戰場範圍與六角格 ----------
E0, E1, N0, N1 = 284000, 300200, 2773800, 2788000
W = 1200.0                      # 六角格平邊到平邊（公尺）
S = W/math.sqrt(3)              # 尖頂六角格的外接半徑
COLS = 13; ROWS = 13
PXKM = 80.0                     # 底圖每公里像素
def m2px(e, n): return ((e-E0)/1000*PXKM, (N1-n)/1000*PXKM)
def center(c, r):
    return (E0 + (c+0.5+0.5*(r & 1))*W, N1 - (S + r*1.5*S))
IMGW = int(round((E1-E0)/1000*PXKM)); IMGH = int(round((N1-N0)/1000*PXKM))

# ---------- 高程視窗 ----------
i0 = int((N0-GN0)/RES); i1 = int((N1-GN0)/RES); j0 = int((E0-GE0)/RES); j1 = int((E1-GE0)/RES)
Z = G[i0:i1, j0:j1].copy()      # 列由南到北
ny, nx = Z.shape
yy, xx = np.mgrid[0:ny, 0:nx]
CE = E0 + (xx+0.5)*RES; CN = N0 + (yy+0.5)*RES

# ---------- 淡水河（中心線 + 寬度，配合低高程判定水面） ----------
river = [(121.4000,25.1830,1100),(121.4130,25.1760,1000),(121.4260,25.1700,800),(121.4370,25.1640,700),
         (121.4460,25.1540,600),(121.4540,25.1420,520),(121.4585,25.1300,420),(121.4600,25.1200,380),
         (121.4640,25.1120,360),(121.4720,25.1020,330),(121.4800,25.0930,300),(121.4860,25.0860,300)]
keelung = [(121.4640,25.1120,260),(121.4760,25.1130,220),(121.4900,25.1100,200),(121.5050,25.1080,200)]
def near_line(pts):
    m = np.zeros(Z.shape, bool)
    P = [(*twd97(lo, la), w) for lo, la, w in pts]
    for (x1, y1, w1), (x2, y2, w2) in zip(P, P[1:]):
        dx, dy = x2-x1, y2-y1; L2 = dx*dx+dy*dy
        t = np.clip(((CE-x1)*dx+(CN-y1)*dy)/L2, 0, 1)
        d = np.hypot(CE-(x1+t*dx), CN-(y1+t*dy))
        m |= d <= (w1+(w2-w1)*t)
    return m
sea = np.isnan(Z)
riv = (near_line(river) | near_line(keelung)) & (np.nan_to_num(Z, nan=99) <= 2.2)
water = sea | riv
Zf = np.where(sea, -3.0, Z)

# ---------- 底圖 ----------
ls = LightSource(315, 45)
hs = ls.hillshade(Zf, vert_exag=2.2, dx=RES, dy=RES)
zn = np.clip(Zf/520.0, 0, 1)
low = np.array([222, 216, 190.]); mid = np.array([176, 186, 140.]); high = np.array([150, 132, 104.])
col = np.where(zn[..., None] < 0.35, low+(mid-low)*(zn[..., None]/0.35), mid+(high-mid)*((zn[..., None]-0.35)/0.65))
col = col*(0.55+0.55*hs[..., None])
col[sea] = [150, 182, 204]; col[riv] = [128, 168, 196]
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)[::-1]).resize((IMGW, IMGH), Image.LANCZOS)

# ---------- 每格地形 ----------
def hexmask(c, r):
    cx, cy = center(c, r); dx = np.abs(CE-cx); dy = np.abs(CN-cy)
    return (dx <= W/2) & (dy <= S) & (dy <= S*2 - dx*(S/(W/2))*1.0 - 0) & (S*0.5*dx/(W/2) + dy <= S)
hexes = {}
for r in range(ROWS):
    for c in range(COLS):
        cx, cy = center(c, r)
        if cx > E1+W*0.3 or cy < N0-S*0.3: continue
        m = hexmask(c, r)
        if m.sum() < 300: continue
        wf = water[m].mean(); z = Zf[m]; land = z[~water[m]]
        elev = float(np.median(land)) if land.size else 0.0
        relief = float(np.percentile(land, 90)-np.percentile(land, 10)) if land.size else 0.0
        t = 'water' if wf > 0.5 else ('hill' if (elev > 110 or relief > 170) else 'open')
        hexes[(c, r)] = dict(c=c, r=r, t=t, e=round(elev), wf=round(float(wf), 2), road=0, name='')

def hex_at(e, n):
    best = None; bd = 1e18
    for (c, r) in hexes:
        cx, cy = center(c, r); d = (cx-e)**2+(cy-n)**2
        if d < bd: bd = d; best = (c, r)
    return best
def ll(lon, lat): return hex_at(*twd97(lon, lat))

# ---------- 人工標記：市區、地名、幹道、橋 ----------
towns = [('淡水', 121.4410, 25.1700), ('淡水', 121.4520, 25.1760), ('沙崙', 121.4180, 25.1860), ('八里', 121.4000, 25.1500),
         ('八里', 121.4120, 25.1560), ('竹圍', 121.4600, 25.1380), ('關渡', 121.4700, 25.1250), ('五股', 121.4380, 25.0850),
         ('蘆洲', 121.4700, 25.0880), ('北投', 121.4950, 25.1300), ('紅樹林', 121.4570, 25.1540)]
for nm, lo, la in towns:
    k = ll(lo, la)
    if hexes[k]['t'] == 'water': continue
    hexes[k]['t'] = 'town'; hexes[k]['name'] = hexes[k]['name'] or nm
named = [('台北港', 121.3780, 25.1560), ('觀音山', 121.4270, 25.1360), ('林口台地', 121.3850, 25.0950), ('下罟海灘', 121.3520, 25.1280),
         ('關渡平原', 121.4850, 25.1220)]
sites = {}
for nm, lo, la in named:
    k = ll(lo, la); hexes[k]['name'] = hexes[k]['name'] or nm; sites[nm] = k
hexes[sites['台北港']]['t'] = 'port'

def nbrs(c, r):
    d = [(-1,0),(1,0),(-1,-1),(0,-1),(-1,1),(0,1)] if r % 2 == 0 else [(-1,0),(1,0),(0,-1),(1,-1),(0,1),(1,1)]
    return [(c+dc, r+dr) for dc, dr in d if (c+dc, r+dr) in hexes]
roadpaths = {
 '西濱快速道路': [(0,8),(0,7),(1,7),(2,6),(2,5),(3,4),(4,4),(5,4),(5,3)],
 '台15線': [(5,3),(6,4),(7,4),(7,5),(8,6),(9,6),(9,7),(9,8),(9,9),(9,10),(8,11),(8,12)],
 '台64線': [(4,4),(4,5),(5,6),(5,7),(6,8),(7,8),(7,9),(8,10),(9,10),(10,10),(10,11),(11,12)],
 '台2線': [(6,1),(7,1),(8,2),(8,3),(9,3),(10,4),(10,5),(10,6),(10,7),(11,7),(12,7)],
}
for nm, p in roadpaths.items():
    for k1, k2 in zip(p, p[1:]): assert k2 in nbrs(*k1), (nm, k1, k2)
    for k in p:
        assert hexes[k]['t'] != 'water', (nm, k); hexes[k]['road'] = 1

links = []
def link(id, typ, name, ka, kb):
    assert hexes[ka]['t'] != 'water' and hexes[kb]['t'] != 'water', (id, ka, kb)
    links.append(dict(id=id, type=typ, name=name, a=list(ka), b=list(kb)))
    return ka, kb
tk = link('tamkang', 'bridge', '淡江大橋', (5,3), (6,1))
gd = link('guandu', 'bridge', '關渡大橋', (9,7), (10,7))
link('tunnel', 'tunnel', '觀音山隧道', (6,8), (7,8))
link('ford_tamsui', 'ford', '八里—淡水渡河點', (7,4), (8,3))
link('ford_zhuwei', 'ford', '竹圍渡河點', (8,5), (10,6))
link('ford_guandu', 'ford', '關渡南渡河點', (9,8), (11,8))
sites['淡江大橋南端'] = tk[0]; sites['淡江大橋北端'] = tk[1]; sites['關渡大橋西端'] = gd[0]; sites['關渡大橋東端'] = gd[1]
sites['淡水市區'] = (8,3); sites['八里'] = (4,5); sites['灘頭'] = (1,7)
hexes[tk[1]]['name'] = hexes[tk[1]]['name'] or '沙崙'
# 南邊與西南邊的都會帶：五股、蘆洲、三重、林口；北邊的淡海新市鎮
for c, r, nm in [(8,11,'五股'),(9,11,'五股'),(9,10,'蘆洲'),(10,10,'蘆洲'),(10,12,'三重'),(11,12,'三重'),(9,12,'五股'),(3,11,'林口'),(3,12,'林口'),(4,12,'林口'),(2,12,'林口'),(7,0,'淡海新市鎮')]:
    assert hexes[(c, r)]['t'] not in ('water',), (c, r, hexes[(c, r)]['t'])
    hexes[(c, r)]['t'] = 'city' if nm in ('五股', '蘆洲', '三重') else 'town'; hexes[(c, r)]['name'] = nm
for k in [(8,12),(10,11)]: hexes[k]['t'] = 'city'      # 原本就標成市區的五股、蘆洲也算舊市區
for k in hexes:
    if hexes[k]['name'] == '林口台地': hexes[k]['name'] = '林口'
sites['北出口'] = (12,7); sites['南出口'] = (11,12)
# 道路的實際走向（依地圖描的近似線，經緯度），畫圖用；橋頭對齊格子中心
def LL(lo, la): return twd97(lo, la)
C = lambda c, r: center(c, r)
road_ll = [
 ('台61線（西濱快速道路）', 'exp', [LL(121.3330,25.1120), LL(121.3440,25.1215), LL(121.3560,25.1320), LL(121.3690,25.1420), LL(121.3800,25.1490), LL(121.3900,25.1535), LL(121.3990,25.1580), LL(121.4060,25.1625), C(5,3)]),
 ('台2線', 'rd', [C(6,1), LL(121.4330,25.1750), LL(121.4440,25.1690), LL(121.4540,25.1560), LL(121.4600,25.1400), LL(121.4650,25.1290), C(10,7), LL(121.4950,25.1260), LL(121.5100,25.1280)]),
 ('台15線', 'rd', [C(5,3), LL(121.4190,25.1580), LL(121.4310,25.1500), LL(121.4420,25.1400), LL(121.4500,25.1290), C(9,7), LL(121.4500,25.1100), LL(121.4400,25.0950), LL(121.4380,25.0850)]),
 ('台64線', 'rd', [LL(121.3900,25.1535), LL(121.3990,25.1440), LL(121.4100,25.1280), C(6,8), C(7,8), LL(121.4380,25.0980), LL(121.4550,25.0900), LL(121.4750,25.0880), C(11,12)]),
]
def chaikin(P, n=3):
    for _ in range(n):
        Q = [P[0]]
        for a, b in zip(P, P[1:]): Q += [(a[0]*0.75+b[0]*0.25, a[1]*0.75+b[1]*0.25), (a[0]*0.25+b[0]*0.75, a[1]*0.25+b[1]*0.75)]
        P = Q + [P[-1]]
    return P
roadlines = []; tunnel = None
for nm, cls, P in road_ll:
    sm = chaikin(P); roadlines.append(dict(name=nm, cls=cls, pts=[[round(v, 1) for v in m2px(*q)] for q in sm]))
    if nm == '台64線':
        a, b = m2px(*C(6,8)), m2px(*C(7,8)); pa = (a[0]*0.72+b[0]*0.28, a[1]*0.72+b[1]*0.28); pb = (a[0]*0.28+b[0]*0.72, a[1]*0.28+b[1]*0.72)
        tunnel = dict(a=[round(v, 1) for v in pa], b=[round(v, 1) for v in pb])
# 兩岸：以淡水河中心線判斷每格在南岸（A）或北岸（B）；基隆河以南、淡水河以東的社子一帶不開放（void）
def side(e, n, pts):
    P = [twd97(lo, la) for lo, la, w in pts]; best = None; bd = 1e18
    for (x1, y1), (x2, y2) in zip(P, P[1:]):
        dx, dy = x2-x1, y2-y1; t = max(0, min(1, ((e-x1)*dx+(n-y1)*dy)/(dx*dx+dy*dy)))
        d = math.hypot(e-(x1+t*dx), n-(y1+t*dy))
        if d < bd: bd = d; best = dx*(n-y1)-dy*(e-x1)
    return 1 if best > 0 else -1
for (c, r), h in hexes.items():
    if h['t'] == 'water': h['bank'] = ''; continue
    e, n = center(c, r); st = side(e, n, river); sk = side(e, n, keelung)
    h['bank'] = 'A' if st < 0 else ('B' if sk > 0 else 'C')
    if h['bank'] == 'C': h['t'] = 'void'; h['road'] = 0
blocked = []
for (c, r), h in hexes.items():
    if h['t'] in ('water', 'void'): continue
    for k2 in nbrs(c, r):
        if k2 <= (c, r) or hexes[k2]['t'] in ('water', 'void'): continue
        if hexes[k2]['bank'] != h['bank']: blocked.append([c, r, k2[0], k2[1]])
print('blocked edges', blocked)
for r in range(ROWS): print(' '*(r % 2)+' '.join((hexes[(c, r)]['bank'] or '~') if (c, r) in hexes else ' ' for c in range(COLS)))
for k in [(0,7),(1,7),(2,6),(0,8),(1,8),(11,7),(12,7),(12,8),(6,4),(5,4),(4,5)]: print(k, hexes[k]['t'], hexes[k]['e'], hexes[k]['wf'])

# ---------- 輸出 ----------
# 立體地形用的高度格網：每 100 公尺一點，0–255 對應 0–640 公尺
HS = 5; hh, hw = ny//HS, nx//HS
Zs = np.nan_to_num(np.where(water, 0, Zf), nan=0)[:hh*HS, :hw*HS].reshape(hh, HS, hw, HS).mean(axis=(1, 3))[::-1]   # 第 0 列是北邊
from scipy.ndimage import gaussian_filter
Zs = gaussian_filter(Zs, 1.6)
hm = dict(w=hw, h=hh, max=640, data=base64.b64encode(np.clip(Zs/640*255, 0, 255).astype(np.uint8).tobytes()).decode())
# ---------- 立體場景：比戰場更大的一圈地形（26 公里見方），邊緣淡入霧色 ----------
FN, FE = G.shape; fy, fx = np.mgrid[0:FN, 0:FE]
FCE = GE0 + (fx+0.5)*RES; FCN = GN0 + (fy+0.5)*RES
def near_full(pts):
    m = np.zeros(G.shape, bool); P = [(*twd97(lo, la), w) for lo, la, w in pts]
    for (x1, y1, w1), (x2, y2, w2) in zip(P, P[1:]):
        dx, dy = x2-x1, y2-y1; t = np.clip(((FCE-x1)*dx+(FCN-y1)*dy)/(dx*dx+dy*dy), 0, 1)
        m |= np.hypot(FCE-(x1+t*dx), FCN-(y1+t*dy)) <= (w1+(w2-w1)*t)
    return m
fsea = np.isnan(G); FZ = np.where(fsea, 0, G)
friv = (near_full(river + [(121.4950,25.0760,300),(121.5050,25.0640,280),(121.5020,25.0480,260)]) | near_full(keelung + [(121.5200,25.1000,180),(121.5300,25.0850,160)])) & (FZ <= 2.4)
fwater = fsea | friv
fhs = LightSource(315, 45).hillshade(gaussian_filter(FZ, 0.8), vert_exag=2.6, dx=RES, dy=RES)
gyy, gxx = np.gradient(gaussian_filter(FZ, 2)); fsl = np.hypot(gxx, gyy)/RES*20
fzn = np.clip(FZ/520, 0, 1); rng = np.random.default_rng(11)
n1 = gaussian_filter(rng.normal(size=G.shape), 1.0); n2 = gaussian_filter(rng.normal(size=G.shape), 12); n2 = n2/np.abs(n2).max()
mixc = lambda a, b, t: np.array(a, float)+(np.array(b, float)-np.array(a, float))*t[..., None]
land3 = mixc((86, 118, 66), (40, 78, 46), np.clip(fzn*1.5+fsl*0.25, 0, 1))
flat3 = (fsl < 0.35) & (FZ < 40)
land3 = np.where(flat3[..., None], mixc((150, 152, 128), (118, 140, 92), np.clip(n2*0.5+0.5, 0, 1)), land3)
land3 = land3*(0.66+0.58*fhs[..., None]) + n1[..., None]*7
dsea = gaussian_filter((~fwater).astype(float), 22)
wat3 = mixc((30, 78, 122), (70, 138, 160), np.clip(dsea*2.2, 0, 1)) + n1[..., None]*3
tex = np.where(fwater[..., None], wat3, land3)
HAZE = np.array([207, 219, 226.])
edge = np.minimum.reduce([fx, fy, FE-1-fx, FN-1-fy]).astype(float)*RES; fade = np.clip(edge/4200, 0, 1); fade = fade*fade*(3-2*fade)
tex = HAZE + (tex-HAZE)*fade[..., None]
tex3 = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8)[::-1]).resize((2080, 2080), Image.LANCZOS)
b3 = io.BytesIO(); tex3.save(b3, 'JPEG', quality=80, optimize=True)
F5 = 5; fh, fw = FN//F5, FE//F5
Zb = (np.where(fwater, 0, FZ)*fade)[:fh*F5, :fw*F5].reshape(fh, F5, fw, F5).mean(axis=(1, 3))[::-1]
Zb = gaussian_filter(Zb, 1.3)
hm2 = dict(w=fw, h=fh, max=1150, e0=GE0, n1=GN0+FN*RES, span=fw*F5*RES, data=base64.b64encode(np.clip(Zb/1150*255, 0, 255).astype(np.uint8).tobytes()).decode(),
           img='data:image/jpeg;base64,'+base64.b64encode(b3.getvalue()).decode())
print('tex3 kb', len(b3.getvalue())//1024, 'hm2', fw, fh, 'zmax', float(Zb.max()))
buf = io.BytesIO(); img.convert('RGB').save(buf, 'JPEG', quality=72, optimize=True)
data = dict(cols=COLS, rows=ROWS, hexW=W/1000*PXKM, hexS=S/1000*PXKM, imgW=IMGW, imgH=IMGH,
            hexes=[hexes[k] for k in sorted(hexes, key=lambda k: (k[1], k[0]))], links=links,
            sites={k: list(v) for k, v in sites.items()}, roads={k: [list(x) for x in v] for k, v in roadpaths.items()}, blocked=blocked, hm=hm, hm2=hm2, roadlines=roadlines, tunnel=tunnel, geo=dict(e0=E0, n1=N1, mpp=1000/PXKM),
            img='data:image/jpeg;base64,'+base64.b64encode(buf.getvalue()).decode())
open(OUT, 'w', encoding='utf-8').write('window.MAPDATA = '+json.dumps(data, ensure_ascii=False, separators=(',', ':'))+';\n')
print('img', IMGW, IMGH, 'jpeg kb', len(buf.getvalue())//1024, 'hexes', len(hexes))
from collections import Counter; print(Counter(h['t'] for h in hexes.values()))
print('sites', sites); print('links', links)

# ---------- 除錯圖 ----------
d = img.copy().convert('RGB'); dr = ImageDraw.Draw(d, 'RGBA')
try: font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 15)
except Exception: font = ImageFont.load_default()
colr = dict(city=(120, 40, 40, 140), void=(0,0,0,150), water=(40, 90, 200, 70), hill=(120, 70, 20, 80), open=(0, 0, 0, 0), town=(200, 40, 40, 90), port=(160, 0, 160, 110))
for (c, r), h in hexes.items():
    cx, cy = m2px(*center(c, r)); s = S/1000*PXKM
    pts = [(cx+s*math.cos(math.radians(60*i-30)), cy+s*math.sin(math.radians(60*i-30))) for i in range(6)]
    dr.polygon(pts, fill=colr[h['t']], outline=(255, 255, 255, 150))
    if h['road']: dr.ellipse([cx-5, cy-5, cx+5, cy+5], fill=(255, 220, 0, 255))
    dr.text((cx-22, cy+8), f"{c},{r}", fill=(0, 0, 0, 255), font=font)
    if h['name']: dr.text((cx-24, cy-22), h['name'], fill=(160, 0, 0, 255), font=font)
for L in links:
    a = m2px(*center(*L['a'])); b = m2px(*center(*L['b']))
    dr.line([a, b], fill=(255, 0, 0, 255) if L['type'] == 'bridge' else (0, 200, 255, 255), width=5)
d.save(DBG)
