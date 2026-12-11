# 重畫立體場景的大底圖（26 公里見方）：補上台北盆地的河道、市區街廓、河濱綠地，並輸出背景樓房要用的密度格網
# 用法：python3 -I tools/paint3d.py <高程.npy> src/mapdata.js <預覽圖.png>
import sys, json, math, base64, io
import numpy as np
from PIL import Image, ImageDraw
from matplotlib.colors import LightSource
from scipy.ndimage import gaussian_filter, binary_opening, binary_closing, binary_dilation, distance_transform_edt, zoom

DEM, MAPJS, DBG = sys.argv[1:4]
G = np.load(DEM); GE0, GN0, RES = 280000, 2766000, 20
src = open(MAPJS, encoding='utf-8').read(); head = 'window.MAPDATA = '; data = json.loads(src[len(head):src.rindex(';')])

def twd97(lon, lat):
    a = 6378137.0; f = 1/298.257222101; k0 = 0.9999; lon0 = math.radians(121); x0 = 250000
    e2 = 2*f - f*f; ep2 = e2/(1-e2); phi = math.radians(lat); lam = math.radians(lon)
    N = a/math.sqrt(1-e2*math.sin(phi)**2); T = math.tan(phi)**2; C = ep2*math.cos(phi)**2; A = (lam-lon0)*math.cos(phi)
    M = a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*math.sin(2*phi)+(15*e2**2/256+45*e2**3/1024)*math.sin(4*phi)-(35*e2**3/3072)*math.sin(6*phi))
    return (x0 + k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120), k0*(M+N*math.tan(phi)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720)))

FN, FE = G.shape; fy, fx = np.mgrid[0:FN, 0:FE]
CE = GE0 + (fx+0.5)*RES; CN = GN0 + (fy+0.5)*RES          # 列由南到北
fsea = np.isnan(G); FZ = np.where(fsea, 0, G)

def near(P, w):        # P：TWD97 座標點列；w：半寬（公尺）或每點半寬
    m = np.zeros(G.shape, bool); ws = w if isinstance(w, (list, tuple)) else [w]*len(P)
    for (x1, y1), (x2, y2), w1, w2 in zip(P, P[1:], ws, ws[1:]):
        dx, dy = x2-x1, y2-y1; t = np.clip(((CE-x1)*dx+(CN-y1)*dy)/(dx*dx+dy*dy), 0, 1)
        m |= np.hypot(CE-(x1+t*dx), CN-(y1+t*dy)) <= (w1+(w2-w1)*t)
    return m
def poly(P):           # 多邊形遮罩
    im = Image.new('1', (FE, FN), 0); ImageDraw.Draw(im).polygon([((e-GE0)/RES, (n-GN0)/RES) for e, n in P], fill=1); return np.array(im, bool)
px = lambda L: [(292000+10*x, 2782000-10*y) for x, y in L]      # 從高程分級圖上量的座標

# ---------- 水面 ----------
est = [(121.4000,25.1830,1100),(121.4130,25.1760,1000),(121.4260,25.1700,800),(121.4370,25.1640,700),(121.4460,25.1540,600),(121.4540,25.1420,520),(121.4585,25.1300,420),(121.4600,25.1200,380),(121.4640,25.1120,360)]
estP = [twd97(lo, la) for lo, la, w in est]
TAM = px([(360,0),(385,120),(420,260),(440,360),(480,440),(600,470),(720,520),(830,610),(895,700),(915,800),(900,920),(850,1040),(780,1100),(700,1140)])
DAH = px([(700,1140),(600,1160),(500,1185),(400,1240),(320,1330),(260,1440),(225,1540),(210,1640)])
XIN = px([(700,1140),(680,1200),(700,1290),(735,1380),(760,1440),(820,1475),(880,1450),(930,1395),(1000,1375),(1070,1420),(1130,1500),(1175,1590),(1185,1640)])
KEE = px([(480,400),(560,385),(640,355),(710,340),(780,360),(815,420),(835,480),(880,520),(940,545),(975,590),(990,660),(1030,730),(1085,780),(1115,800),(1135,775),(1180,760),(1280,762),(1410,770)])
FLOOD = px([(462,505),(400,560),(345,640),(330,720),(360,790),(420,850),(500,900),(580,960),(640,1060),(700,1100),(725,1085),(690,1040),(620,940),(530,880),(450,830),(400,790),(385,720),(395,640),(430,560),(475,512)])
friv = (near(estP, [w for _, _, w in est]) & (FZ <= 2.4)) | ((near(TAM, 520) | near(DAH, 320) | near(XIN, 320) | near(KEE, 240)) & (FZ < 1.3)) | (poly(FLOOD) & (FZ < 0.45))
friv = binary_closing(binary_opening(friv, iterations=1), iterations=2)
fwater = fsea | friv

# ---------- 哪裡是市區 ----------
gyy, gxx = np.gradient(gaussian_filter(FZ, 2)); fsl = np.hypot(gxx, gyy)/RES*20
flat = (fsl < 0.35) & ~fwater
dwat = distance_transform_edt(~friv)*RES                        # 離河道多遠
basin = flat & (FZ < 28) & (CE > 291000) & (CN < 2779900)
north = (fsl < 0.5) & ~fwater & (FZ < 85) & (CE > 299300) & (CN > 2775000) & (CN < 2784800)      # 北投、石牌、天母、士林
linkou = (fsl < 0.3) & (FZ > 195) & (FZ < 275) & (CE > 283000) & (CE < 291200) & (CN > 2769000) & (CN < 2776200)
farm = (FZ < 2.7) & (CE > 296700) & (CE < 301900) & (CN > 2776400) & (CN < 2781300) & ~near(KEE, 1)     # 關渡平原的水田
farm = binary_closing(farm, iterations=4) & (dwat > 60)
shezi = poly(px([(480,415),(560,405),(690,365),(770,378),(800,430),(815,480),(740,500),(600,455),(500,428)]))   # 社子島北半：農地與零星聚落
park = poly(FLOOD) | ((dwat < 150) & ~friv & (FZ < 9))            # 疏洪道與河濱綠地
urb = (basin | north | linkou) & ~farm & ~park
urb = binary_opening(urb, iterations=2)
dens = gaussian_filter(urb.astype(float), 3)
dens = np.where(shezi, dens*0.25, dens)

# ---------- 戰場內：照六角格的地形決定要不要畫成市區（開闊地、山地不畫，免得和規則對不上） ----------
E0, N1, Wh = data['geo']['e0'], data['geo']['n1'], 1200.0; Sx = Wh/math.sqrt(3)
hx = {(h['c'], h['r']): h for h in data['hexes']}
rr = np.round((N1 - CN - Sx)/(1.5*Sx)).astype(int); best = None
for dr in (-1, 0, 1):          # 找每個像素所屬的六角格：比較上下三列的最近中心
    r = rr+dr; c = np.round((CE-E0)/Wh - 0.5 - 0.5*(r & 1)).astype(int)
    d = np.hypot(CE-(E0+(c+0.5+0.5*(r & 1))*Wh), CN-(N1-(Sx+r*1.5*Sx)))
    if best is None: best = (d, c, r)
    else: m = d < best[0]; best = (np.where(m, d, best[0]), np.where(m, c, best[1]), np.where(m, r, best[2]))
_, HC, HR = best; inb = (HC >= 0) & (HC < data['cols']) & (HR >= 0) & (HR < data['rows'])
tcode = np.zeros(G.shape, np.uint8)      # 0 戰場外 1 開闊/山地/水 2 城鎮 3 舊市區 4 不能進入
for (c, r), h in hx.items(): tcode[inb & (HC == c) & (HR == r)] = {'town': 2, 'city': 3, 'port': 2, 'void': 4}.get(h['t'], 1)
play = tcode == 1
realfrac = {}
for (c, r), h in hx.items():
    if h['t'] in ('open',): m = inb & (HC == c) & (HR == r); realfrac[(c, r)] = float(urb[m].mean())
vill = sorted(set(k for k, v in realfrac.items() if v > 0.45) | {(9, 7), (9, 8), (8, 9), (9, 9)})       # 後四格是淡水河左岸沿台15線的龍形、頂寮、五股聚落（坡地，自動判斷抓不到）       # 實際上有聚落的開闊地格子：只加幾間矮房子當風景
print('open hexes that are really built-up:', vill); print({k: round(v, 2) for k, v in realfrac.items() if k[0] >= 7 and 6 <= k[1] <= 10})
townish = ((tcode == 2) | (tcode == 3)) & (fsl < 0.7) & ~fwater
villm = np.zeros(G.shape, bool)
for c, r in vill: villm |= inb & (HC == c) & (HR == r)
strip = gaussian_filter(((FZ < 45) & (fsl < 0.9) & ~fwater & villm).astype(float), 2)*0.6       # 左岸聚落：沿河的窄長地帶
tdens = np.where(play, np.where(villm, np.maximum(dens*0.55, strip), 0), dens)       # 地面畫成市區的程度
tdens = np.maximum(tdens, gaussian_filter(townish.astype(float), 2)*np.where(tcode == 3, 1.0, 0.8))
tdens = np.clip(gaussian_filter(tdens, 1.2), 0, 1)
bdens = np.where(inb & (tcode != 4), 0, dens)                     # 背景樓房只放在戰場外和不能進入的格子

# ---------- 上色（先在 20 公尺格網算好地形色，再放大到 10 公尺畫街廓） ----------
TS = 2600; ZO = TS/FE
up = lambda a: zoom(a.astype(np.float32), ZO, order=1)[:TS, :TS]
fhs = LightSource(315, 45).hillshade(gaussian_filter(FZ, 0.8), vert_exag=2.6, dx=RES, dy=RES)
fzn = np.clip(FZ/520, 0, 1); rng = np.random.default_rng(11)
n1 = gaussian_filter(rng.normal(size=G.shape), 1.0); n2 = gaussian_filter(rng.normal(size=G.shape), 12); n2 = n2/np.abs(n2).max()
mixc = lambda a, b, t: np.array(a, float)+(np.array(b, float)-np.array(a, float))*t[..., None]
land = mixc((86, 118, 66), (40, 78, 46), np.clip(fzn*1.5+fsl*0.25, 0, 1))
flat3 = (fsl < 0.35) & (FZ < 40)
land = np.where(flat3[..., None], mixc((150, 152, 128), (118, 140, 92), np.clip(n2*0.5+0.5, 0, 1)), land)
land = np.where((farm & ~fwater)[..., None], mixc((132, 158, 92), (160, 168, 104), np.clip(n1*0.8+0.5, 0, 1)), land)          # 水田：亮一點的黃綠
land = np.where((park & ~fwater & flat3)[..., None], mixc((104, 146, 84), (124, 160, 96), np.clip(n2*0.5+0.5, 0, 1)), land)   # 河濱與疏洪道：草綠
landU = np.stack([up(land[..., i]) for i in range(3)], -1)
# 街廓：依地區轉不同角度的棋盤格，每塊顏色略有不同，中間是深色的街道
H = TS; yy, xx = np.mgrid[0:H, 0:H].astype(np.float32); mx = xx*(FE*RES/TS); my = yy*(FE*RES/TS)       # 公尺
zone = up(gaussian_filter(rng.normal(size=G.shape), 40)); zone = (zone-zone.min())/(zone.max()-zone.min())
blocks = np.zeros((H, H), np.float32); street = np.zeros((H, H), np.float32)
for i, ang in enumerate((8, 34, 62, -18)):
    a = math.radians(ang); u = mx*math.cos(a)+my*math.sin(a); v = -mx*math.sin(a)+my*math.cos(a); bs = (118, 104, 132, 110)[i]
    fu = (u/bs) % 1; fv = (v/bs) % 1; iu = np.floor(u/bs); iv = np.floor(v/bs)
    hsh = np.modf(np.sin(iu*127.1+iv*311.7+i*17.0)*43758.5453)[0] % 1
    big = ((iu % 4 == 0) & (fu < 0.26)) | ((iv % 5 == 0) & (fv < 0.26))
    st = np.maximum((fu < 0.14) | (fv < 0.14), big).astype(np.float32)
    m = (zone >= i/4) & (zone < (i+1)/4+1e-6); blocks[m] = hsh[m]; street[m] = st[m]
street = gaussian_filter(street, 0.55)
PAL = np.array([(188, 180, 164), (172, 168, 158), (196, 186, 166), (160, 164, 168), (182, 164, 148), (186, 184, 174), (168, 156, 146), (140, 172, 120)], np.float32)   # 最後一個是小公園
cityc = PAL[np.minimum((blocks*len(PAL)).astype(int), len(PAL)-1)]
cityc = cityc*(1-street[..., None]) + np.array([100, 102, 104], np.float32)*street[..., None]
td = up(tdens)[..., None]; td = np.clip(td*1.25, 0, 1)
# ---------- 綠地的細節：平地切成一塊一塊的農田（顏色各不同，田埂較深、農路較淺），山坡上有樹冠的斑駁 ----------
FARMP = np.array([(122, 158, 80), (146, 170, 92), (172, 172, 102), (150, 128, 88), (104, 142, 70), (188, 182, 118), (132, 166, 110), (160, 150, 96)], np.float32)
PADDY = np.array([(110, 150, 104), (96, 140, 116), (130, 164, 96), (120, 158, 120)], np.float32)
fpar = np.zeros((H, H), np.float32); fedge = np.zeros((H, H), np.float32); flane = np.zeros((H, H), np.float32)
for i, ang in enumerate((14, -27, 41, 3)):
    a = math.radians(ang); u = mx*math.cos(a)+my*math.sin(a); v = -mx*math.sin(a)+my*math.cos(a); su, sv = (58, 72, 64, 52)[i], (88, 76, 104, 96)[i]
    iu = np.floor(u/su); iv = np.floor(v/sv); fu = (u/su) % 1; fv = (v/sv) % 1
    hsh = np.modf(np.abs(np.sin(iu*91.7+iv*203.3+i*7.0))*43758.5453)[0] % 1
    m = (zone >= i/4) & (zone < (i+1)/4+1e-6); fpar[m] = hsh[m]
    fedge[m] = ((fu < 0.06) | (fv < 0.05))[m]; flane[m] = (((iu % 4 == 0) & (fu < 0.09)) | ((iv % 3 == 0) & (fv < 0.07)))[m]
fieldc = FARMP[np.minimum((fpar*len(FARMP)).astype(int), len(FARMP)-1)]
paddyc = PADDY[np.minimum((fpar*len(PADDY)).astype(int), len(PADDY)-1)]
farmU = up(farm.astype(np.float32))[..., None]
fieldc = fieldc*(1-farmU) + paddyc*farmU
fieldc = fieldc*(1-0.35*fedge[..., None]) + np.array([92, 110, 66], np.float32)*0.35*fedge[..., None]
fieldc = np.where(flane[..., None] > 0, np.array([200, 190, 152], np.float32), fieldc)
lowflat = up((flat3 & ~fwater & ~park & (FZ < 40)).astype(np.float32))
keep = np.clip(up(gaussian_filter(rng.normal(size=G.shape), 6))*3+0.6, 0, 1)          # 有些平地維持草地、雜木林，不是全部都切成田
fw_ = (lowflat*keep)[..., None]*(1-td)
landU = landU*(1-fw_*0.85) + fieldc*fw_*0.85
# 台北港的填海新生地：水泥地與一排排貨櫃場，不是農田
dsea_ = distance_transform_edt(~fsea)*RES
portm = up(gaussian_filter(((CE < 290600) & (CN > 2779800) & (FZ < 9) & (dsea_ < 1500) & ~fwater).astype(float), 1.2))[..., None]
bi, bj = np.floor(mx/140), np.floor(my/70); bh = np.modf(np.abs(np.sin(bi*12.9898+bj*78.233))*43758.5453)[0] % 1
fu_, fv_ = (mx/140) % 1, (my/70) % 1; road_ = (fu_ < 0.1) | (fv_ < 0.14)
row = np.floor(fv_*5); cc = np.modf(np.abs(np.sin(np.floor(mx/40)*3.1+row*7.7+bi))*917.3)[0] % 1
CONT = np.array([(168, 112, 100), (118, 140, 166), (184, 168, 120), (120, 150, 126), (200, 200, 196)], np.float32)
contc = np.where(((bh < 0.35) & ((fv_*5 % 1) > 0.25))[..., None], CONT[np.minimum((cc*5).astype(int), 4)], np.array([182, 182, 176], np.float32))
contc = np.where(road_[..., None], np.array([118, 120, 122], np.float32), contc)
landU = landU*(1-portm) + contc*portm
slope = up(np.clip((fsl-0.2)*2, 0, 1)*(~fwater) + np.clip((FZ-40)/80, 0, 1)*(~fwater))
slope = np.clip(slope, 0, 1)[..., None]*(1-td)
crown = gaussian_filter(rng.normal(size=(H, H)).astype(np.float32), 1.1); crown /= np.abs(crown).max()
patch = gaussian_filter(rng.normal(size=(H, H)).astype(np.float32), 7); patch /= np.abs(patch).max()
decid = np.array([118, 146, 70], np.float32); conif = np.array([34, 70, 44], np.float32)
landU = landU*(1-slope*0.45*np.clip(patch[..., None]*1.4, 0, 1)) + decid*slope*0.45*np.clip(patch[..., None]*1.4, 0, 1)
landU = landU*(1-slope*0.35*np.clip(-patch[..., None]*1.4, 0, 1)) + conif*slope*0.35*np.clip(-patch[..., None]*1.4, 0, 1)
landU = landU*(1+slope*0.28*crown[..., None])
tex = landU*(1-td) + cityc*td
hsU = up(fhs)[..., None]; n1U = up(n1)[..., None]
tex = tex*(0.66+0.58*hsU) + n1U*6
fwU = up(fwater.astype(np.float32)) > 0.5
dsea = up(gaussian_filter((~fwater).astype(float), 22))
wat = mixc((30, 78, 122), (70, 138, 160), np.clip(dsea*2.2, 0, 1)) + n1U*3
bank = np.clip(up(gaussian_filter(fwater.astype(float), 1.2))*2-0.2, 0, 1)[..., None]       # 岸邊柔一點
tex = np.where(fwU[..., None], wat, tex*(1-bank*0.35) + wat*bank*0.35)
HAZE = np.array([207, 219, 226.])
edge = np.minimum.reduce([fx, fy, FE-1-fx, FN-1-fy]).astype(float)*RES; fade = np.clip(edge/600, 0, 1); fade = fade*fade*(3-2*fade)
tex = HAZE + (tex-HAZE)*up(fade)[..., None]
im = Image.fromarray(np.clip(tex, 0, 255).astype(np.uint8)[::-1])

# ---------- 盆地裡的橋：沿河道中心線在幾個位置畫一道橫跨水面的橋 ----------
def crossings(P, fr):
    out = []; seg = [math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(P, P[1:])]; L = sum(seg)
    for f in fr:
        s = f*L; i = 0
        while s > seg[i]: s -= seg[i]; i += 1
        a, b = P[i], P[i+1]; t = s/seg[i]; cx, cy = a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t; dx, dy = (b[0]-a[0])/seg[i], (b[1]-a[1])/seg[i]; nx, ny = -dy, dx
        def reach(sg):
            last = 0; gap = 0
            for d in range(0, 900, 20):
                j = int((cx+sg*nx*d-GE0)/RES); i2 = int((cy+sg*ny*d-GN0)/RES)
                if friv[i2, j]: last = d; gap = 0
                else:
                    gap += 20
                    if gap > 120: break
            return last+110
        d1, d2 = reach(1), reach(-1); out.append([round(cx+nx*d1), round(cy+ny*d1), round(cx-nx*d2), round(cy-ny*d2)])
    return out
bridges = crossings(TAM, [0.50, 0.63, 0.74, 0.83, 0.92]) + crossings(DAH, [0.22, 0.48]) + crossings(XIN, [0.12, 0.34]) + crossings(KEE, [0.30, 0.52, 0.66, 0.80])
dr = ImageDraw.Draw(im); P2 = lambda e, n: ((e-GE0)/(FE*RES)*TS, TS-(n-GN0)/(FE*RES)*TS)
for e1, n1_, e2, n2_ in bridges:
    f = float(fade[int(((n1_+n2_)/2-GN0)/RES), int(((e1+e2)/2-GE0)/RES)])
    if f > 0.25: dr.line([P2(e1, n1_), P2(e2, n2_)], fill=(232, 230, 222), width=4)
b3 = io.BytesIO(); im.save(b3, 'JPEG', quality=78, optimize=True)

# ---------- 高度格網、樓房密度格網 ----------
F5 = 5; fh, fw = FN//F5, FE//F5
Zb = (np.where(fwater, 0, FZ)*fade)[:fh*F5, :fw*F5].reshape(fh, F5, fw, F5).mean(axis=(1, 3))[::-1]; Zb = gaussian_filter(Zb, 1.3)
U = 10; uh, uw = FN//U, FE//U
ud = (bdens*fade)[:uh*U, :uw*U].reshape(uh, U, uw, U).mean(axis=(1, 3))[::-1]
core = np.exp(-(((CE-302300)**2+(CN-2771400)**2)/2600**2)) + 0.7*np.exp(-(((CE-297300)**2+(CN-2768000)**2)/1500**2)) + 0.5*np.exp(-(((CE-295800)**2+(CN-2771600)**2)/1400**2))   # 台北車站一帶、板橋、新莊副都心：樓比較高
uc = core[:uh*U, :uw*U].reshape(uh, U, uw, U).mean(axis=(1, 3))[::-1]
hm2 = data['hm2']
# 水面遮罩（給立體畫面的水波與岸邊浪花用）：模糊過的水域，北在上，灰階
wmk = gaussian_filter(fwater.astype(float), 3.2)*fade
wim = Image.fromarray(np.clip(wmk*255, 0, 255).astype(np.uint8)[::-1]).resize((768, 768), Image.BILINEAR); bw = io.BytesIO(); wim.save(bw, 'JPEG', quality=72, optimize=True)
hm2['wmask'] = 'data:image/jpeg;base64,'+base64.b64encode(bw.getvalue()).decode(); print('water mask kb', len(bw.getvalue())//1024)
hm2.update(data=base64.b64encode(np.clip(Zb/1150*255, 0, 255).astype(np.uint8).tobytes()).decode(), img='data:image/jpeg;base64,'+base64.b64encode(b3.getvalue()).decode(),
           urb=dict(w=uw, h=uh, data=base64.b64encode(np.clip(ud*255, 0, 255).astype(np.uint8).tobytes()).decode(), tall=base64.b64encode(np.clip(uc*255, 0, 255).astype(np.uint8).tobytes()).decode()),
           bridges=[b for b in bridges if fade[int(((b[1]+b[3])/2-GN0)/RES), int(((b[0]+b[2])/2-GE0)/RES)] > 0.25], villages=[list(k) for k in vill])
open(MAPJS, 'w', encoding='utf-8').write(head+json.dumps(data, ensure_ascii=False, separators=(',', ':'))+';\n')
print('texture kb', len(b3.getvalue())//1024, 'bridges', len(hm2['bridges']), 'urban cells', int((ud > 0.3).sum()))
im.resize((1300, 1300)).save(DBG)
