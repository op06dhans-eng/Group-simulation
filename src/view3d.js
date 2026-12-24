// 立體場景：有天空、霧、山、海的淡水河口，城鎮是小樓房，部隊是小模型；可以 360 度旋轉、傾斜、縮放
(function (root) {
'use strict';
function make3D(el, MAP, cb) {
  const T = root.THREE; if (!T || !MAP.hm2) return null;
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); renderer.domElement.style.filter = 'contrast(1.1) saturate(1.22)';       // 整體色調：對比和彩度各加一點
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;       // 影子只在場景真的有變動時重算；只有雲在飄的畫面不重算，比較省
  el.appendChild(renderer.domElement);
  const UM = 1250, EX = (root.RELIEF && root.RELIEF.ex) || 2.5;                               // 一個單位 = 1250 公尺；高度誇張倍數
  const W = MAP.imgW / 100, D = MAP.imgH / 100, hm = MAP.hm2, SP = hm.span / UM;
  const X0 = (hm.e0 - MAP.geo.e0) / UM, Z0 = (MAP.geo.n1 - hm.n1) / UM;
  const hb = atob(hm.data), hvRaw = (i, j) => hb.charCodeAt(Math.max(0, Math.min(hm.h - 1, j)) * hm.w + Math.max(0, Math.min(hm.w - 1, i))) / 255 * hm.max / UM * EX;
  const TK = MAP.tk, CK = 0.42, CAMP = { x: (TK.campus[0] - MAP.geo.e0) / UM, z: (MAP.geo.n1 - TK.campus[1]) / UM, ax: 1.32 * CK, az: 0.62 * CK, k: CK };       // 淡江大學：照真實位置放在淡水老街東北的五虎崗上，模型是官方地圖比例的 0.42 倍
  const campE = (x, z) => Math.sqrt(((x - CAMP.x) / CAMP.ax) ** 4 + ((z - CAMP.z) / CAMP.az) ** 4);       // 圓角長方形的範圍
  { let s = 0, n = 0; for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) { const x = X0 + i / (hm.w - 1) * SP, z = Z0 + j / (hm.h - 1) * SP; if (campE(x, z) < 1) { s += hvRaw(i, j); n++; } } CAMP.L = n ? s / n * 0.85 : 0.3; }
  // 觀音山隧道：立體畫面裡把隧道畫長（沿台64線實際走向約 1.5 公里），隧道上方的山體略微墊高，讓路看得出是從山裡穿過去
  const TUN = (() => { const rl = (MAP.roadlines || [])[3]; if (!rl || !MAP.tunnel) return null; const P = rl.pts, near = q => { let bi = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
    const i0 = near([620, 701]), i1 = near([726, 749]), pts = P.slice(Math.min(i0, i1), Math.max(i0, i1) + 1).map(p => [p[0] / 100, p[1] / 100]), acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = acc[acc.length - 1], sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, B = 0.3, WB = 0.62, RAMP = 0.15, S0 = 0.05;
    const bump = (x, z) => { let bd = 1e9, bs = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < bd) { bd = d; bs = acc[i] + Math.sqrt(l2) * t; } }
      return bd >= WB ? 0 : B * sm((bs - S0) / RAMP) * sm((L - bs - S0) / RAMP) * (0.5 + 0.5 * Math.cos(Math.PI * bd / WB)); };
    return { a: pts[0], b: pts[pts.length - 1], pts, L, bump }; })();
  const tunB = new Float32Array(hm.w * hm.h); if (TUN) for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) tunB[j * hm.w + i] = TUN.bump(X0 + i / (hm.w - 1) * SP, Z0 + j / (hm.h - 1) * SP);
  const hvC = (i, j) => { const h = hvRaw(i, j), x = X0 + Math.max(0, Math.min(hm.w - 1, i)) / (hm.w - 1) * SP, z = Z0 + Math.max(0, Math.min(hm.h - 1, j)) / (hm.h - 1) * SP, e = campE(x, z); if (e > 2.2) return h; const t = e <= 1.08 ? 1 : 1 - (e - 1.08) / 1.12, k = t * t * (3 - 2 * t); return h + (CAMP.L - h) * k; };
  const hv = (i, j) => hvC(i, j) + tunB[Math.max(0, Math.min(hm.h - 1, j)) * hm.w + Math.max(0, Math.min(hm.w - 1, i))];
  function heightAt(x, z) {
    const fx = (x - X0) / SP * (hm.w - 1), fz = (z - Z0) / SP * (hm.h - 1), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    return (hv(i, j) * (1 - a) + hv(i + 1, j) * a) * (1 - b) + (hv(i, j + 1) * (1 - a) + hv(i + 1, j + 1) * a) * b;
  }
  const geoXZ = (e, n) => [(e - MAP.geo.e0) / UM, (MAP.geo.n1 - n) / UM];       // 實際座標（公尺）換成場景座標
  const hexXZ = k => { const [c, r] = k.split(',').map(Number); return [(c + 0.5 + 0.5 * (r & 1)) * MAP.hexW / 100, (MAP.hexS + r * 1.5 * MAP.hexS) / 100]; };
  const HAZE = 0xcfdbe2, scene = new T.Scene(); scene.background = new T.Color(HAZE); scene.fog = new T.Fog(HAZE, 26, 62);
  let skyMat = null;
  { // 天空：頭頂偏藍，地平線是霧色
    const g = new T.SphereGeometry(150, 24, 12), p = g.attributes.position, cols = [], top = new T.Color(0x7ea6cc), hor = new T.Color(HAZE), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = Math.max(0, p.getY(i) / 150); c.copy(hor).lerp(top, Math.pow(y, 0.7)); cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    { skyMat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }); const m0 = new T.Mesh(g, skyMat); m0.userData.sky = 1; scene.add(m0); }
  }
  const LH = 0.84, LS = 1.24; const hemi = new T.HemisphereLight(0xfff6e6, 0x5a6b5c, 0.74 * LH); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffe9c4, 0.82 * LS); sun.position.set(W / 2 - 9, 14, D / 2 - 7); sun.target.position.set(W / 2, 0, D / 2); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.0012;
  { const g = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshBasicMaterial({ color: HAZE })); g.rotation.x = -Math.PI / 2; g.position.y = -0.03; g.userData.gnd = 1; scene.add(g); }
  // 天空：地平線是霧白色，往上漸漸變成藍色
  { const g = new T.SphereGeometry(190, 32, 16), p = g.attributes.position, c = [], hz = new T.Color(HAZE), mid = new T.Color(0x9cc4e6), top = new T.Color(0x4f8fd0), k = new T.Color();
    for (let i = 0; i < p.count; i++) { const h = Math.max(0, p.getY(i) / 190); if (h < 0.06) k.copy(hz).lerp(mid, h / 0.06); else k.copy(mid).lerp(top, Math.min(1, (h - 0.06) / 0.4)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); m.renderOrder = -5; m.position.set(W / 2, -2, D / 2); m.userData.sky = 1; scene.add(m); }
  // 地形
  const pos = new Float32Array(hm.w * hm.h * 3), uv = new Float32Array(hm.w * hm.h * 2), idx = [];
  for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) {
    const n = j * hm.w + i; pos[n * 3] = X0 + i / (hm.w - 1) * SP; pos[n * 3 + 1] = hv(i, j); pos[n * 3 + 2] = Z0 + j / (hm.h - 1) * SP;
    uv[n * 2] = i / (hm.w - 1); uv[n * 2 + 1] = 1 - j / (hm.h - 1);
    if (i < hm.w - 1 && j < hm.h - 1) idx.push(n, n + hm.w, n + 1, n + 1, n + hm.w, n + hm.w + 1);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  // 山勢加強：打光用的法線改從「稍微抹平再放大坡度」的高度算，山脊受光面和背光面的明暗差會拉開；地形本身的高度不變
  const RELIEF = Object.assign({ k: 3.0, dark: 0.72, light: 0.42, tint: 0.55 }, root.RELIEF || {});
  const hs = (() => { const a = new Float32Array(hm.w * hm.h); for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) { let t = 0, n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const w = (di ? 1 : 2) * (dj ? 1 : 2); t += hv(i + di, j + dj) * w; n += w; } a[j * hm.w + i] = t / n; } return (i, j) => a[Math.max(0, Math.min(hm.h - 1, j)) * hm.w + Math.max(0, Math.min(hm.w - 1, i))]; })();
  { const nm = geo.attributes.normal, cs = SP / (hm.w - 1); for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) { const gx = (hs(i + 1, j) - hs(i - 1, j)) / (2 * cs) * RELIEF.k, gz = (hs(i, j + 1) - hs(i, j - 1)) / (2 * cs) * RELIEF.k, l = Math.hypot(gx, 1, gz); nm.setXYZ(j * hm.w + i, -gx / l, 1 / l, -gz / l); } nm.needsUpdate = true; }
  // 山谷壓暗、山脊提亮、陡坡略暗：算成一張半透明的圖，疊在地表貼圖上（和太陽方向無關，早晚都成立）
  const reliefCv = (() => { const R = 2, w = hm.w * R, h = hm.h * R, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), cs = SP / (hm.w - 1);
    const H2 = (x, y) => { const fx = x / R, fy = y / R, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j; return (hs(i, j) * (1 - a) + hs(i + 1, j) * a) * (1 - b) + (hs(i, j + 1) * (1 - a) + hs(i + 1, j + 1) * a) * b; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const h0 = H2(x, y), d = 3, sl = Math.hypot(H2(x + d, y) - H2(x - d, y), H2(x, y + d) - H2(x, y - d)) / (2 * d * cs / R), D2 = 6, cv2 = (H2(x + D2, y) + H2(x - D2, y) + H2(x, y + D2) + H2(x, y - D2)) / 4 - h0;
      let v = -Math.min(1, sl * 0.5) * 0.5 - Math.max(-1, Math.min(1, cv2 * 34)) * 0.8 + Math.max(0, Math.min(1, (h0 * UM / EX - 140) / 420)) * RELIEF.tint; v = Math.max(-1, Math.min(1, v)); const n = (y * w + x) * 4;
      if (v < 0) { im.data[n] = 18; im.data[n + 1] = 30; im.data[n + 2] = 24; im.data[n + 3] = -v * RELIEF.dark * 255; } else { im.data[n] = 255; im.data[n + 1] = 246; im.data[n + 2] = 205; im.data[n + 3] = v * RELIEF.light * 255; } }
    g.putImageData(im, 0, 0); return c; })();
  const TC = 2600, cv = document.createElement('canvas'); cv.width = cv.height = TC; const cx = cv.getContext('2d'); cx.fillStyle = '#cfdbe2'; cx.fillRect(0, 0, TC, TC);
  const tex = new T.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  // 地面近看的細節：把一張小小的雜點貼圖重複鋪上去，鏡頭拉近時地面才不會糊成一片
  const detail = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128); let sd = 7;
    for (let i = 0; i < 128 * 128; i++) { sd = sd * 16807 % 2147483647; const v = 150 + (sd % 106); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); g.globalAlpha = 0.5; g.filter = 'blur(1px)'; g.drawImage(c, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const terrMat = new T.MeshLambertMaterial({ map: tex });
  terrMat.onBeforeCompile = sh => { sh.uniforms.detailMap = { value: detail }; sh.fragmentShader = 'uniform sampler2D detailMap;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= 0.8 + 0.4 * mix(texture2D(detailMap, vUv * 110.0).r, texture2D(detailMap, vUv * 23.0).r, 0.45);'); };
  const terrain = new T.Mesh(geo, terrMat); terrain.receiveShadow = true; scene.add(terrain);
  // 水面：波光、明暗起伏和岸邊的浪花，只畫在有水的地方（用一張水域遮罩判斷）
  const waterU = { mask: { value: null }, t: { value: 0 } };
  // 部隊站的位置不能在水上：用水域遮罩判斷。格子中心靠水（橋頭、河岸）時，改站到格子裡最近、四周也是陸地的位置
  let WET = null; const ANC = new Map();
  const dryAt = (x, z, r) => { if (WET(x, z)) return false; for (let a = 0; a < 8; a++) if (WET(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return false; return true; };
  function anchor(x, z) { if (!WET) return [x, z]; const key = x.toFixed(3) + ',' + z.toFixed(3); let v = ANC.get(key); if (v) return v;
    v = [x, z];
    if (!dryAt(x, z, 0.12)) { found: for (const cl of [0.12, 0.07]) for (let rad = 0.025; rad <= 0.42; rad += 0.025) { const n = Math.max(8, Math.round(rad * 60)); for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2, px = x + Math.cos(q) * rad, pz = z + Math.sin(q) * rad; if (dryAt(px, pz, cl)) { v = [px, pz]; break found; } } } }
    ANC.set(key, v); return v; }
  if (hm.wmask) { waterU.mask.value = new T.TextureLoader().load(hm.wmask, tx => {       // 水域遮罩載入後，才知道道路哪一段在水上（橋的位置）要斷開
      let wet = (x, z) => heightAt(x, z) <= 0.0005;
      try { const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.drawImage(tx.image, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data; wet = (x, z) => { const i = Math.max(0, Math.min(N - 1, Math.round((x - X0) / SP * N))), j = Math.max(0, Math.min(N - 1, Math.round((z - Z0) / SP * N))); return d[(j * N + i) * 4] > 107; }; WET = wet; ANC.clear(); } catch (e) { /* 讀不到就用高度判斷（部隊站位就維持格子中心） */ }
      buildRoads(wet); render(); });
    const wm = new T.Mesh(new T.PlaneGeometry(SP, SP), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: waterU,
      vertexShader: 'varying vec2 vUv; varying vec2 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D mask; uniform float t; varying vec2 vUv; varying vec2 vW;
        void main(){ float m = texture2D(mask, vUv).r; if (m < 0.42) discard; vec2 p = vec2(vW.x * 4.2, vW.y * 9.5);
          vec2 q = p + 0.9 * vec2(sin(p.y * 0.43 + t * 0.35), cos(p.x * 0.57 - t * 0.28));       // 先把座標扭一下，波光才不會排成整齊的格子
          float w = sin(q.x * 1.9 + q.y * 0.5 + t * 1.2) * sin(q.x * -0.7 + q.y * 1.3 - t * 0.8) + 0.55 * sin((q.x * 1.3 + q.y * 0.9) * 2.1 + t * 1.6) * sin(q.x * 0.37 - t * 0.5);
          float glint = smoothstep(0.82, 1.3, w) * 0.7;
          float swell = 0.5 + 0.5 * sin(p.x * 0.33 + p.y * 0.21 + t * 0.55);
          float shore = smoothstep(0.42, 0.55, m) * (1.0 - smoothstep(0.58, 0.8, m));
          float foam = shore * (0.5 + 0.5 * sin(m * 55.0 - t * 1.8 + sin(p.x * 0.9) * 1.5));
          float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)), fade = clamp(e / 0.14, 0.0, 1.0);
          float sw = 0.6 * sin(p.x * 0.85 + p.y * 0.3 + t * 0.9 + 1.4 * sin(p.y * 0.2 - t * 0.17)) + 0.4 * sin(p.x * -0.38 + p.y * 0.75 + t * 0.6);       // 一道一道往岸邊推的湧浪
          float crest = smoothstep(0.5, 0.95, sw), trough = smoothstep(0.25, 0.95, -sw);
          float k = smoothstep(0.42, 0.52, m) * fade, al = (glint * 0.42 + swell * 0.06 + crest * 0.3 + foam * 0.6) * k, ad = trough * 0.2 * k;
          vec3 lit = mix(vec3(0.72, 0.88, 1.0), vec3(1.0), max(max(glint, foam), crest * 0.7));
          gl_FragColor = vec4(mix(vec3(0.02, 0.14, 0.34), lit, al / max(al + ad, 0.001)), al + ad); }` }));
    wm.rotation.x = -Math.PI / 2; wm.position.set(X0 + SP / 2, 0.014, Z0 + SP / 2); wm.renderOrder = 2; wm.userData.sky = 1; scene.add(wm); }
  const OV = { x: -X0 / SP * TC, y: -Z0 / SP * TC, w: W / SP * TC, h: D / SP * TC };

  // ---------- 小零件 ----------
  const lam = {}, LAM = c => lam[c] || (lam[c] = new T.MeshLambertMaterial({ color: c }));
  const BOX = new T.BoxGeometry(1, 1, 1);
  // 窗戶貼圖：白牆上一格一格的深色窗，少數亮著燈；乘上樓房本身的顏色。左下角留白，給屋頂用
  const WIN = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); let sd = 11;
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { sd = sd * 16807 % 2147483647; g.fillStyle = sd % 9 === 0 ? '#ffe9a8' : (sd % 4 === 0 ? '#7f93a8' : '#5d7186'); g.fillRect(q * 16 + 5, r * 16 + 5, 8, 9); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; t.anisotropy = 4; return t; })();
  const VC = new T.MeshLambertMaterial({ vertexColors: true, map: WIN });
  const BGM = [];
  const SHIPM = new T.MeshLambertMaterial({ vertexColors: true });       // 外海的船共用的材質（顏色存在頂點上）
  const MD = root.MODELS || {}, geoCache = {}, VCOL = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const box = (parent, w, h, d, c, x, y, z) => { const m = new T.Mesh(BOX, LAM(c)); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  let onRoad = null; const BLD = [];       // onRoad：道路占用格網（道路全部定案後才建立）；BLD：實際擺上去的樓房，給檢查程式用
  function merged(list, filt) {          // 把很多上了色的方塊合成一個物件，畫起來才快；filt 不是 false 時，壓到路面的方塊一律不放
    if (filt !== false && onRoad) list = list.filter(e => { if (e.keep) return true; const rr = Math.min(e[0], e[2]) * 0.42; if (onRoad(e[4], e[6], rr)) return false; if (e[1] > 0.012) BLD.push([e[4], e[6], rr, e[5] + e[1] / 2]); return true; });
    const P = [], N = [], C = [], U = [], col = new T.Color(), src = BOX.toNonIndexed(), p = src.attributes.position.array, n = src.attributes.normal.array, uv = src.attributes.uv.array;
    for (const [w, h, d, c, x, y, z, win] of list) {       // 第八個值是 1 的才是有窗戶的樓房；其他（橋墩、貨櫃、屋頂）整面素色
      col.set(c);
      for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { P.push(p[i] * w + x, p[i + 1] * h + y, p[i + 2] * d + z); N.push(n[i], n[i + 1], n[i + 2]); C.push(col.r, col.g, col.b);
        if (win && Math.abs(n[i + 1]) < 0.5) U.push(uv[j] * Math.max(0.25, Math.round((Math.abs(n[i]) > 0.5 ? d : w) * 9 * 4) / 4), uv[j + 1] * Math.max(0.25, Math.round(h * 9 * 4) / 4)); else U.push(0.02, 0.02); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    const m = new T.Mesh(g, VC); m.castShadow = true; m.receiveShadow = true; return m;
  }
  let seed = 20270108; const rnd = (a, b) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a);
  // ---------- 捷運淡水信義線（淡水河右岸）：淡水到關渡這一段，捷運貼著河岸走，台2線（中正東路）在它的內陸側 ----------
  const MRT_ST = [['淡水', 294908, 2784427], ['紅樹林', 296264, 2782925], ['竹圍', 296341, 2781020], ['關渡', 297101, 2779771], ['忠義', 297725, 2780360], ['復興崗', 298932, 2781095], ['北投', 300275, 2780491], ['奇岩', 300530, 2779772], ['唭哩岸', 301056, 2779265], ['石牌', 301987, 2778570], ['明德', 302332, 2778029], ['芝山', 302708, 2777299], ['士林', 303075, 2776259], ['劍潭', 302958, 2775262], ['圓山', 302469, 2773776], ['民權西路', 302402, 2772845]];
  const MRT_BR = [['北投', 300275, 2780491], ['新北投', 300717, 2781036]];
  const R2 = ((MAP.roadlines || [])[1] || { pts: [] }).pts.map(p => [p[0] / 100, p[1] / 100]), RIV = { a: 18, b: 51 };
  const rivN = (() => { const raw = R2.map((p, i) => { const a = R2[Math.max(0, i - 1)], b = R2[Math.min(R2.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; let nx = -tz, nz = tx;
      const hp = heightAt(p[0] + nx * 0.22, p[1] + nz * 0.22) + heightAt(p[0] + nx * 0.35, p[1] + nz * 0.35), hn = heightAt(p[0] - nx * 0.22, p[1] - nz * 0.22) + heightAt(p[0] - nx * 0.35, p[1] - nz * 0.35); if (hp > hn) { nx = -nx; nz = -nz; } return [nx, nz]; });
    return raw.map((_, i) => { let x = 0, z = 0; for (let k = -3; k <= 3; k++) { const q = raw[Math.max(0, Math.min(raw.length - 1, i + k))]; x += q[0]; z += q[1]; } const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }); })();       // 每一點指向河的那一側
  const rivW = i => i < RIV.a || i > RIV.b ? 0 : Math.min(1, (i - RIV.a) / 3, (RIV.b - i) / 3);
  const R2S = R2.map((p, i) => [p[0] - rivN[i][0] * 0.13 * rivW(i), p[1] - rivN[i][1] * 0.13 * rivW(i)]);       // 立體畫面裡，這一段台2線往內陸挪，把河岸讓給捷運
  const mrtPath = (ctrl, stations) => { const c = new T.CatmullRomCurve3(ctrl.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'), L = c.getLength(), n = Math.max(20, Math.round(L / 0.03)), P = c.getSpacedPoints(n);
    let raw = P.map(p => { let h = 0; for (const [dx, dz] of [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]]) h = Math.max(h, heightAt(p.x + dx, p.z + dz)); return h + 0.05; });
    for (let k = 0; k < 6; k++) raw = raw.map((h, i) => Math.max(h - 0.006, (raw[Math.max(0, i - 1)] + h + raw[Math.min(raw.length - 1, i + 1)]) / 3));
    if (stations[0][0] === '淡水') raw = raw.map((h, i) => { const d = i * L / n, g = heightAt(P[i].x, P[i].z) + 0.008, f = Math.max(0, Math.min(1, (d - 0.7) / 0.6)); return g + (h - g) * f; });       // 淡水站一帶是平面軌道
    const st = stations.map(s => { const [x, z] = geoXZ(s[1], s[2]); let bi = 0, bd = 9; P.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; bi = i; } }); return bi; });
    return { P: P.map((p, i) => [p.x, raw[i], p.z]), st, step: L / n }; };
  const MAINC = [geoXZ(MRT_ST[0][1], MRT_ST[0][2])];
  for (let i = RIV.a + 4; i <= RIV.b - 3; i += 3) MAINC.push([R2[i][0] + rivN[i][0] * 0.01, R2[i][1] + rivN[i][1] * 0.01]);       // 原本台2線的位置，稍微再靠河一點
  for (const s2 of MRT_ST.slice(4)) MAINC.push(geoXZ(s2[1], s2[2]));
  const MRT = [mrtPath(MAINC, MRT_ST), mrtPath(MRT_BR.map(s2 => geoXZ(s2[1], s2[2])), MRT_BR)];
  // 淡海輕軌綠山線：從捷運紅樹林站旁出發，沿台2線（淡金路）高架往北，經淡江大學站，到淡水行政中心後轉濱海路，下到地面往沙崙、淡海新市鎮、崁頂
  const LRT_ST = TK.st;
  { const L = mrtPath(TK.path.map(q => geoXZ(q[0], q[1])), LRT_ST), g7 = L.st[6]; L.lrt = 1;
    L.P.forEach((p, i) => { const gy = heightAt(p[0], p[2]) + 0.006, f = Math.max(0, Math.min(1, (i - g7 - 2) / 14)); p[1] = p[1] + (gy - p[1]) * f; });
    MRT.push(L); }
  // 捷運高架橋和挪過的台2線經過的地方，城鎮格的樓房不能蓋在上面
  const CLR = []; for (const m of MRT) for (const p of m.P) CLR.push([p[0], p[2], 0.05]);
  for (let i = RIV.a - 2; i < Math.min(R2S.length - 1, RIV.b + 3); i++) for (let k = 0; k < 4; k++) { const a = R2S[i], b = R2S[i + 1]; CLR.push([a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4, 0.09]); }
  // 捷運外側（靠河那一邊）是水筆仔的泥灘地，不能蓋房子
  const riverSide = (x, z, r) => { if (campE(x, z) < 1.5) return true; let bi = -1, bd = 9; for (let i = RIV.a; i <= RIV.b; i++) { const d = Math.hypot(R2[i][0] - x, R2[i][1] - z); if (d < bd) { bd = d; bi = i; } } if (bi < 0 || bd > 0.6) return false; return (x - R2[bi][0]) * rivN[bi][0] + (z - R2[bi][1]) * rivN[bi][1] > -0.03 - r; };
  const blocked = (x, z, w, d) => { const r = Math.max(w, d) / 2; return riverSide(x, z, r) || CLR.some(c => Math.abs(c[0] - x) < r + c[2] && Math.abs(c[1] - z) < r + c[2]); };
  // ---------- 立體畫面裡額外的道路：台北、三重、新莊、蘆洲、士林的主要幹道（照實際走向），以及林口的連外道路（沿坡度最緩的地方走） ----------
  const UBG = hm.urb ? atob(hm.urb.data) : null, urbG = (x, z) => { if (!UBG) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UBG.charCodeAt(j * hm.urb.w + i) / 255; };
  const ART = {"中山北路": [[302742, 2770897], [302719, 2771694], [302685, 2772824], [302691, 2773688], [302789, 2774630], [302907, 2775295], [303005, 2776071]], "承德路": [[302267, 2771194], [302210, 2772822], [302156, 2773852], [302049, 2775403]], "重慶北路": [[301813, 2771082], [301777, 2772821], [301701, 2774072], [301597, 2774958]], "延平北路": [[301509, 2771634], [301400, 2773628], [300938, 2775841]], "忠孝西東路": [[301057, 2771023], [302167, 2771005], [302975, 2770809], [303783, 2770535], [304893, 2770507], [306104, 2770489]], "南京西東路": [[301458, 2771745], [302669, 2771661], [303779, 2771643], [304889, 2771648], [306100, 2771597]], "民生西東路": [[301305, 2772243], [302667, 2772270], [303776, 2772308], [304886, 2772312], [306097, 2772317]], "民權西東路": [[301151, 2772818], [302664, 2772824], [303774, 2772817], [304884, 2772811], [306095, 2772816]], "民族西東路": [[301653, 2773463], [302662, 2773500], [303771, 2773526]], "新生北路": [[303277, 2770866], [303267, 2773413]], "建國北路": [[304236, 2770759], [304275, 2773639]], "復興北路": [[304893, 2770540], [304876, 2774749]], "敦化北路": [[305398, 2770487], [305285, 2773421]], "中山南路": [[302742, 2770897], [302576, 2769534]], "重慶南路": [[301814, 2770971], [301972, 2769199]], "重新路": [[298932, 2772677], [299940, 2772792], [300546, 2772849]], "新莊中正路": [[293695, 2769835], [295408, 2770505], [296919, 2771175], [298329, 2772066]], "蘆洲中正路": [[297409, 2775386], [298420, 2774725], [299231, 2773620]], "士林中正路": [[301946, 2776067], [303054, 2776293], [304466, 2776520]]};
  const XR = Object.entries(ART).map(([name, pts]) => ({ name, kind: 'city', P: pts.map(p => geoXZ(p[0], p[1])) }));
  XR.push({ name: '台2線（淡金路）', kind: 'lk', P: TK.t2.slice(0, -1).map(q => geoXZ(q[0], q[1])) }); for (const [name, pts] of Object.entries(TK.roads)) XR.push({ name, kind: 'st', P: pts.map(q => geoXZ(q[0], q[1])) });
  {
    const R0 = (MAP.roadlines || []).map(r => r.pts.map(p => [p[0] / 100, p[1] / 100]));
    const nearOn = (pts, q) => { let bd = 1e9, best = pts[0]; pts.forEach(p => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = p; } }); return best; };
    const route = (a, b) => {       // 在高程上找一條坡度最緩、不下水的路
      const g = 0.05, x0 = Math.min(a[0], b[0]) - 1.2, z0 = Math.min(a[1], b[1]) - 1.2, nx = Math.ceil((Math.abs(a[0] - b[0]) + 2.4) / g), nz = Math.ceil((Math.abs(a[1] - b[1]) + 2.4) / g), N = nx * nz;
      const H = new Float32Array(N); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = heightAt(x0 + i * g, z0 + j * g);
      const id = p => Math.round((p[1] - z0) / g) * nx + Math.round((p[0] - x0) / g), S = id(a), E = id(b), D = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
      const heap = [[0, S]]; D[S] = 0; const push = (c, k) => { heap.push([c, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
      while (heap.length) { const [c, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === E) break; const i = k % nx, j = (k / nx) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const kk = jj * nx + ii, L = Math.hypot(di, dj) * g, dh = Math.abs(H[kk] - H[k]);
          const nc = c + L * (1 + 90 * dh / L + (H[kk] <= 0.0005 ? 80 : 0)); if (nc < D[kk]) { D[kk] = nc; from[kk] = k; push(nc, kk); } } }
      let pts = []; for (let k = E; k >= 0; k = from[k]) { pts.push([x0 + (k % nx) * g, z0 + ((k / nx) | 0) * g]); if (k === S) break; } pts.reverse();
      pts = pts.filter((p, i) => i % 4 === 0 || i === pts.length - 1); pts[0] = a.slice(); pts[pts.length - 1] = b.slice();
      for (let r = 0; r < 2; r++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; o.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); } o.push(pts[pts.length - 1]); pts = o; }
      return pts; };
    const L1 = hexXZ('3,11'), L2 = hexXZ('2,12'), L3 = hexXZ('3,12'), L4 = hexXZ('4,12');
    XR.push({ name: '林口市區', kind: 'lk', P: route(L2, L4) });
    XR.push({ name: '林口往西濱', kind: 'lk', P: route(L1, nearOn(R0[0], [2.2, 7.6])) });
    XR.push({ name: '林口往台64線', kind: 'lk', P: route(L1, nearOn(R0[3], [5.6, 6.5])) });
    XR.push({ name: '林口往五股', kind: 'lk', P: route(L4, hexXZ('8,12')) });
    XR.push({ name: '林口往南', kind: 'lk', P: route(L3, [L3[0] + 0.4, Z0 + SP - 0.6]) });
    { const a = R0[0][0], b = R0[0][3], l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, lead = [a[0] + (a[0] - b[0]) / l * 0.45, a[1] + (a[1] - b[1]) / l * 0.45]; const rdp = (P, eps) => { if (P.length < 3) return P; let bi = 0, bd = 0; const A = P[0], B = P[P.length - 1], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz) || 1; for (let i = 1; i < P.length - 1; i++) { const d = Math.abs((P[i][0] - A[0]) * dz - (P[i][1] - A[1]) * dx) / L; if (d > bd) { bd = d; bi = i; } } return bd < eps ? [A, B] : rdp(P.slice(0, bi + 1), eps).slice(0, -1).concat(rdp(P.slice(bi), eps)); };
      XR.push({ name: '台61線往南', kind: 'six', P: [a.slice()].concat(rdp(route(lead, [X0 + 0.3, a[1] + 2.4]), 0.09)) }); }       // 西濱快速道路出了戰場繼續沿海岸往南
    // 淡水東北的山區：台2線往三芝接下去、101 縣道經天元宮往陽明山、坪頂路從竿蓁林上小坪頂再下北投。沿著地形找坡度最緩的路
    const viaR = pts => { let out = []; for (let i = 0; i < pts.length - 1; i++) { const seg = route(pts[i], pts[i + 1]); out = out.concat(i ? seg.slice(1) : seg); } return out; };
    const T2E = TK.t2.slice(0, -1).map(q => geoXZ(q[0], q[1]));
    XR.push({ name: '台2線往三芝', kind: 'lk', mtn: 1, P: viaR([T2E[T2E.length - 1], [10.2, -1.0], [11.0, -2.1], [11.7, -3.0]]) });
    XR.push({ name: '101 縣道', kind: 'st', mtn: 1, P: viaR([geoXZ(TK.st[4][1], TK.st[4][2]), [10.6, 1.2], [11.7, 0.55], [12.7, 0.15], [14.4, 0.05], [16.0, -0.3], [17.4, -0.5]]) });
    XR.push({ name: '坪頂路', kind: 'st', mtn: 1, P: viaR([geoXZ(TK.st[1][1], TK.st[1][2]), [10.9, 3.55], [11.8, 3.65], [12.6, 3.85], [13.0, 4.6], [13.1, 5.35]]) });
    XR.push({ name: '天元宮往北新莊', kind: 'st', mtn: 1, P: viaR([[12.7, 0.15], [12.4, -0.9], [11.9, -1.9], [11.3, -2.4]]) });
  }
  // 台北、新北市區再補幾條幹道（場景座標）：台北南邊的仁愛、信義、和平、羅斯福路與南北向幾條路，新莊、三重、板橋、永和的主要道路
  for (const [name, P] of [['仁愛路', [[15.0, 14.15], [17.68, 14.42]]], ['信義路', [[14.95, 14.5], [17.68, 14.78]]], ['和平東西路', [[13.55, 15.3], [15.0, 15.4], [17.68, 15.62]]], ['羅斯福路', [[14.86, 14.77], [15.4, 15.6], [15.9, 16.5], [16.3, 17.3]]],
      ['新生南路', [[15.42, 13.71], [15.45, 15.9]]], ['建國南路', [[16.19, 13.79], [16.24, 16.3]]], ['復興南路', [[16.71, 13.97], [16.76, 16.4]]], ['敦化南路', [[17.12, 14.01], [17.12, 15.3]]], ['基隆路', [[17.5, 14.9], [16.9, 15.9], [16.4, 16.9]]],
      ['萬華西園路', [[13.75, 14.1], [13.8, 15.6], [14.1, 16.4]]], ['新北大道', [[5.2, 14.5], [6.9, 13.9], [9.0, 13.15], [11.0, 12.4], [11.9, 12.2]]], ['三重重陽路', [[11.2, 11.6], [12.2, 11.75], [13.3, 11.85]]],
      ['板橋文化路', [[11.9, 14.7], [11.1, 15.6], [10.4, 16.5], [9.8, 17.3]]], ['板橋縣民大道', [[6.2, 16.5], [8.2, 16.25], [10.3, 16.2], [12.3, 16.0]]], ['板橋中山路', [[10.9, 14.95], [10.1, 15.75], [9.2, 16.65], [8.6, 17.3]]], ['新莊思源路', [[8.6, 13.6], [9.0, 14.5], [9.4, 15.5]]], ['永和中正路', [[13.1, 15.9], [13.6, 16.6], [14.2, 17.4]]], ['大度路', [[13.94, 6.36], [14.25, 7.3], [14.4, 8.4], [14.357, 9.546]]]])
    XR.push({ name, kind: 'city', P });
  const WB = hm.wbits ? atob(hm.wbits.data) : null, wetS = (x, z) => { if (!WB) return heightAt(x, z) <= 0.0005; const N = hm.wbits.n, i = Math.max(0, Math.min(N - 1, Math.round((x - X0) / SP * N))), j = Math.max(0, Math.min(N - 1, Math.round((z - Z0) / SP * N))), k = j * N + i; return (WB.charCodeAt(k >> 3) >> (k & 7)) & 1; };
  // 這一點是不是在「可以打仗的格子」裡（社子島那種不開放的格子不算，造景道路可以經過）
  const HEXC = MAP.hexes.map(h => hexXZ(h.c + ',' + h.r).concat([h.t])), inField = (x, z) => { let bd = 1e9, t = null; for (const q of HEXC) { const d = (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z); if (d < bd) { bd = d; t = q[2]; } } return bd < 0.31 && t !== 'void'; };
  const ABUT = []; for (const [e1, n1, e2, n2] of (hm.bridges || [])) { const A = geoXZ(e1, n1), B = geoXZ(e2, n2), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l;       // 橋頭接一小段引道上岸
    if (inField(A[0], A[1]) || inField(B[0], B[1])) continue; ABUT.push(A, B); XR.push({ name: '橋', kind: 'city', P: [[A[0] - ux * 0.14, A[1] - uz * 0.14], A.slice(), B.slice(), [B[0] + ux * 0.14, B[1] + uz * 0.14]] }); }
  // 斷頭路：每一條路的兩端都要接到東西（別條路、橋頭或地圖邊緣），不能停在半路。戰場六角格範圍內的路照遊戲規則，不動它
  { const R0b = (MAP.roadlines || []).map(r => ({ name: 'game', kind: 'game', P: r.pts.map(p => [p[0] / 100, p[1] / 100]) })), ALL = XR.concat(R0b);
    const field = inField, wetP = wetS, edgeD = (x, z) => Math.min(x - X0, z - Z0, X0 + SP - x, Z0 + SP - z);
    const clearLine = (a, b) => { const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03)); for (let k = 1; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (wetP(x, z) || field(x, z) || campE(x, z) < 1.05) return false; } return true; };
    const proj = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)); return [a[0] + dx * t, a[1] + dz * t]; };
    const nearest = (p, skip) => { let best = null, bd = 1e9; ALL.forEach((r, ri) => { if (ri === skip || r.dead) return; for (let i = 0; i < r.P.length - 1; i++) { const q = proj(p, r.P[i], r.P[i + 1]), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = { q, d, ri }; } } }); return best; };
    const JUN = [], hubFree = q => !JUN.some(j => Math.hypot(j[0] - q[0], j[1] - q[1]) < 0.22);
    const ABx = ABUT.map(q => q.slice());
    const fix = (r, ri, end) => { const P = r.P, a = end ? P[P.length - 1] : P[0], b = end ? P[P.length - 2] : P[1]; if (!b) return;
      if (field(a[0], a[1]) || edgeD(a[0], a[1]) < 0.3) return;
      const nb = nearest(a, ri); if (nb && nb.d < 0.08) return;       // 已經接上別條路
      let dx = a[0] - b[0], dz = a[1] - b[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let tgt = null;
      // 1. 往前直走，碰到別條路就成 T 字路口；走到地圖邊緣也算接好
      let crossed = 0; for (let k = 1; k <= 60; k++) { const x = a[0] + dx * 0.05 * k, z = a[1] + dz * 0.05 * k; if (edgeD(x, z) < 0.25) { tgt = [x, z]; break; }
        if (wetP(x, z) && !crossed) { let land = 0; for (let j = 1; j <= 20; j++) { const xx = x + dx * 0.05 * j, zz = z + dz * 0.05 * j; if (field(xx, zz)) break; if (!wetP(xx, zz)) { land = j; break; } } if (land && land <= 18) { crossed = 1; k += land; continue; } break; }
        if (wetP(x, z) || field(x, z) || campE(x, z) < 1.05) break;
        const h = nearest([x, z], ri); if (h && h.d < 0.045) { if (hubFree(h.q)) tgt = h.q; break; } }
      // 2. 前面接不到：找最近的別條路或橋頭，直線接過去（不能往回走、不能過河）
      if (!tgt) { const cands = []; ALL.forEach((q, qi) => { if (qi === ri) return; for (let i = 0; i < q.P.length - 1; i++) cands.push(proj(a, q.P[i], q.P[i + 1])); }); ABx.forEach(q => cands.push(q));
        cands.map(q => ({ q, d: Math.hypot(q[0] - a[0], q[1] - a[1]) })).filter(c => c.d > 0.05 && c.d < 1.4 && ((c.q[0] - a[0]) * dx + (c.q[1] - a[1]) * dz) / c.d > -0.2).sort((u, v) => u.d - v.d).some(c => { if (hubFree(c.q) && clearLine(a, c.q)) { tgt = c.q; return true; } return false; }); }
      if (!tgt) { const ed = [[X0 + 0.2, a[1]], [X0 + SP - 0.2, a[1]], [a[0], Z0 + 0.2], [a[0], Z0 + SP - 0.2]].map(q => ({ q, d: Math.hypot(q[0] - a[0], q[1] - a[1]) })).sort((u, v) => u.d - v.d)[0]; if (ed.d < 1.2 && clearLine(a, ed.q)) tgt = ed.q; }       // 3. 靠近地圖邊緣就直接拉到邊上
      if (!tgt) { let bd = 0.8; ALL.forEach((q, qi) => { if (qi === ri) return; for (let i = 0; i < q.P.length - 1; i++) { const c = proj(a, q.P[i], q.P[i + 1]), d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d < bd && d > 0.05 && hubFree(c)) { let ok = true; for (let k = 1; k < 12; k++) if (field(a[0] + (c[0] - a[0]) * k / 12, a[1] + (c[1] - a[1]) * k / 12)) ok = false; if (ok) { bd = d; tgt = c; } } } }); }       // 4. 最後一招：就近接上（中間有河就架橋）
      if (tgt) { JUN.push(tgt.slice()); if (end) P.push(tgt.slice()); else P.unshift(tgt.slice()); } };
    for (let pass = 0; pass < 2; pass++) XR.forEach((r, ri) => { if (r.kind === 'game') return; fix(r, ri, true); fix(r, ri, false); });
    // 遊戲本身的公路在戰場外的那一端，也接一段造景道路出去
    R0b.forEach((r, gi) => { for (const end of [0, 1]) { const P = r.P, a = end ? P[P.length - 1] : P[0], b = end ? P[P.length - 2] : P[1]; if (field(a[0], a[1]) || edgeD(a[0], a[1]) < 0.3) continue; const S = { name: '延伸', kind: gi === 0 || gi === 3 ? 'six' : 'rd', P: [b.slice(), a.slice()] }; XR.push(S); ALL.push(S); fix(S, ALL.length - 1, true); if (S.P.length === 2) { XR.pop(); ALL.pop(); } else S.P.shift(); } });
    // 還是接不上的路尾：往回剪到最後一個路口為止，不留下停在半路的斷頭路
    const plen = P => { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; };
    const trim = (r, ri, end) => { const P = r.P, a = end ? P[P.length - 1] : P[0]; if (field(a[0], a[1]) || edgeD(a[0], a[1]) < 0.3) return false; const nb = nearest(a, ri); if (nb && nb.d < 0.08) return false;
      const Q = end ? P.slice().reverse() : P.slice(); let walked = 0;
      for (let i = 0; i < Q.length - 1; i++) { const p = Q[i], q = Q[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 0.03));
        for (let k = 0; k <= n; k++) { const x = p[0] + (q[0] - p[0]) * k / n, z = p[1] + (q[1] - p[1]) * k / n; walked += L / n; if (walked < 0.1) continue; const h = nearest([x, z], ri);
          if (h && h.d < 0.04) { const keep = [h.q.slice()].concat(Q.slice(i + 1)); r.P = end ? keep.reverse() : keep; if (r.P.length < 2 || plen(r.P) < 0.12) r.dead = true; return true; } } }
      r.dead = true; return true; };
    for (let pass = 0; pass < 5; pass++) { let ch = false; XR.forEach((r, ri) => { if (r.dead) return; if (trim(r, ri, true)) ch = true; if (!r.dead && trim(r, ri, false)) ch = true; }); if (!ch) break; }
    for (let i = XR.length - 1; i >= 0; i--) if (XR[i].dead) XR.splice(i, 1);
    // 轉折的地方改成圓弧，路才不會折出尖角
    const round = P => { if (P.length < 3) return P; const out = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = out[out.length - 1], v = P[i], b = P[i + 1], l1 = Math.hypot(v[0] - a[0], v[1] - a[1]), l2 = Math.hypot(b[0] - v[0], b[1] - v[1]); if (l1 < 1e-4 || l2 < 1e-4) continue;
        const u1 = [(v[0] - a[0]) / l1, (v[1] - a[1]) / l1], u2 = [(b[0] - v[0]) / l2, (b[1] - v[1]) / l2], cs = u1[0] * u2[0] + u1[1] * u2[1]; if (cs > 0.985) { out.push(v); continue; }
        const d = Math.min(cs < 0.3 ? 0.2 : 0.14, l1 * 0.45, l2 * 0.45), A = [v[0] - u1[0] * d, v[1] - u1[1] * d], B = [v[0] + u2[0] * d, v[1] + u2[1] * d];
        for (let k = 0; k <= 6; k++) { const t = k / 6; out.push([(1 - t) * (1 - t) * A[0] + 2 * t * (1 - t) * v[0] + t * t * B[0], (1 - t) * (1 - t) * A[1] + 2 * t * (1 - t) * v[1] + t * t * B[1]]); } }
      out.push(P[P.length - 1]); return out; };
    for (const r of XR) r.P = round(r.P);
  }
  // 道路網：遊戲公路加上所有造景道路，路口的端點接到另一條路的路邊（同步算好，擺樓房和鋪路面都用同一份）
  const RWD = { six: 0.3, rd: 0.165, city: 0.13, lk: 0.14, st: 0.075 }; let NET = null;
  const roadNet = () => { if (NET) return NET;
    const ALL = (MAP.roadlines || []).map((r, i) => ({ kind: i === 0 || i === 3 ? 'six' : 'rd', game: 1, gan: i === 0, P: (i === 1 ? R2S : r.pts.map(p => [p[0] / 100, p[1] / 100])).map(p => p.slice()) })).concat(XR.map(x => ({ kind: x.kind, P: x.P.map(p => p.slice()) })));
    const WD = RWD, JN = [];
    // 路口：一條路的端點靠近另一條路，就把端點接到那條路的中線上，再鋪一塊路口的柏油
    const projOn = (P, q) => { let bd = 1e9, best = null; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vz) / L2)), x = a[0] + vx * t, z = a[1] + vz * t, d = Math.hypot(x - q[0], z - q[1]); if (d < bd) { bd = d; best = [x, z]; } } return [bd, best]; };
    ALL.forEach((A, ai) => { for (const end of [0, 1]) { const q = end ? A.P[A.P.length - 1] : A.P[0]; let bd = 0.4, best = null, bk = null;
      let BB = null; ALL.forEach((B, bi) => { if (bi === ai) return; const [d, pt] = projOn(B.P, q); if (d < bd) { bd = d; best = pt; bk = B.kind; BB = B; } });
      if (!best) continue; while (A.P.length > 3 && projOn(BB.P, A.P[end ? A.P.length - 2 : 1])[0] < WD[bk] / 2 + 0.02) A.P.splice(end ? A.P.length - 2 : 1, 1);       // 壓在主線路面上的點先拿掉
      const nb = A.P[end ? A.P.length - 2 : 1], vx = nb[0] - best[0], vz = nb[1] - best[1], vl = Math.hypot(vx, vz) || 1, off = WD[bk] / 2 - 0.004;       // 接到另一條路的路邊為止，不壓到它的路面
      const tip = [best[0], best[1]]; if (Math.hypot(tip[0] - q[0], tip[1] - q[1]) > 0.004) { if (bd < WD[bk] / 2) { if (end) A.P[A.P.length - 1] = tip; else A.P[0] = tip; } else if (end) A.P.push(tip); else A.P.unshift(tip); }       // 支線接到主線的中線，跨在主線上的那一段會畫成路口的純柏油
      JN.push([best[0], best[1], Math.min(WD[A.kind], WD[bk])]); } });
    return NET = { ALL, JN }; };
  { const RW = { six: 0.15, rd: 0.0825, city: 0.065, lk: 0.07, st: 0.0375 }, RG = new Map(), C = 0.1, add = (x, z, r) => { const k = Math.floor(x / C) + ',' + Math.floor(z / C); let a = RG.get(k); if (!a) RG.set(k, a = []); a.push([x, z, r]); };
    const addLine = (P, r) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02)); for (let k = 0; k <= n; k++) add(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r); } };
    for (const r of roadNet().ALL) addLine(r.P, RWD[r.kind] / 2);
    for (const m of MRT) addLine(m.P.map(p => [p[0], p[2]]), 0.04);
    for (const r of XR) for (const q of [r.P[0], r.P[r.P.length - 1]]) add(q[0], q[1], 0.13); (MAP.roadlines || []).forEach(r => { for (const q of [r.pts[0], r.pts[r.pts.length - 1]]) add(q[0] / 100, q[1] / 100, 0.13); });       // 路口：道路接到別條路時會再往前補一小段，路端周圍也留空
    onRoad = (x, z, rr) => { const i0 = Math.floor((x - 0.2 - rr) / C), i1 = Math.floor((x + 0.2 + rr) / C), j0 = Math.floor((z - 0.2 - rr) / C), j1 = Math.floor((z + 0.2 + rr) / C);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = RG.get(i + ',' + j); if (a) for (const q of a) { const d = q[2] + rr; if (Math.abs(q[0] - x) < d && Math.abs(q[1] - z) < d && Math.hypot(q[0] - x, q[1] - z) < d) return true; } } return false; };
    root.__chk = { BLD, onRoad }; }
  root.__xr = XR; root.__inField = inField; const XRP = []; for (const r of XR) for (let i = 0; i < r.P.length - 1; i++) { const a = r.P[i], b = r.P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); for (let k = 0; k < n; k++) XRP.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, RWD[r.kind] / 2 + 0.012]); }
  for (const p of XRP) CLR.push(p);
  // 城鎮：每個市區格一圈高高低低的樓房，中間留空給部隊站
  {
    const ROOF = ['#b5553c', '#a8483a', '#7d8a8f', '#5f8f7a', '#c9c2b6', '#8a6f5a', '#6f7f95'];
    const L = [], PAL = ['#f2efe8', '#e2ded6', '#cfd4da', '#eadbc6', '#b9c9d6', '#f2efe8', '#d9d6cf', '#e8a79d', '#86c9c4', '#efcf80', '#8fb1dc'];
    for (const h of MAP.hexes) {
      if (h.t === 'city') {      // 舊市區：整格擠滿低矮密集的房子
        const [x, z] = hexXZ(h.c + ',' + h.r), OLD = ['#d8d2c8', '#c9c2b6', '#b8b1a6', '#a9a39a', '#d6c9b4', '#bfb7aa', '#c98f80', '#8f9aa3'];
        for (let i = 0; i < 46; i++) {
          const a = rnd(0, Math.PI * 2), r = Math.sqrt(rnd(0.03, 1)) * 0.44, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r * 0.92, w = rnd(0.05, 0.09), d = rnd(0.05, 0.09), hh = i % 11 === 0 ? rnd(0.16, 0.26) : rnd(0.05, 0.12), y = heightAt(bx, bz); if (blocked(bx, bz, w, d)) continue;
          L.push([w, hh, d, OLD[Math.floor(rnd(0, OLD.length))], bx, y + hh / 2, bz, 1]);
          if (i % 3 !== 1) L.push([w * 1.08, 0.012, d * 1.08, ROOF[Math.floor(rnd(0, ROOF.length))], bx, y + hh + 0.006, bz]);       // 屋頂：紅瓦、灰瓦、綠鐵皮
        }
        continue;
      }
      if (h.t !== 'town') continue; const [x, z] = h.name === '淡水' ? [8.5, 2.72] : hexXZ(h.c + ',' + h.r);       // 淡水：樓房集中在河邊的老街與捷運站一帶，山坡上是淡江大學
      for (let i = 0; i < (h.name === '淡水' ? 40 : 17); i++) {
        const a = rnd(0, Math.PI * 2), r = rnd(0.2, 0.43), bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r * 0.92, w = rnd(0.07, 0.13), d = rnd(0.07, 0.13), hh = i % 5 === 0 ? rnd(0.3, 0.52) : rnd(0.08, 0.26), y = heightAt(bx, bz); if (blocked(bx, bz, w, d)) continue;
        L.push([w, hh, d, PAL[Math.floor(rnd(0, PAL.length))], bx, y + hh / 2, bz, 1]);
        if (hh > 0.3) { L.push([w * 0.6, 0.03, d * 0.6, '#9aa3ad', bx, y + hh + 0.015, bz]); L.push([0.008, 0.07, 0.008, '#e8e8e8', bx + w * 0.2, y + hh + 0.065, bz]); }       // 高樓：樓頂機房和天線
        else { L.push([w * 1.05, 0.012, d * 1.05, ROOF[Math.floor(rnd(0, ROOF.length))], bx, y + hh + 0.006, bz]); if (i % 3 === 0) L.push([w * 0.3, 0.025, d * 0.3, '#8f979e', bx - w * 0.2, y + hh + 0.024, bz + d * 0.15]); }       // 一般樓房：不同顏色的屋頂，有些有水塔
      }
    }
    const nPort = L.length;
    // 台北港：貨櫃、碼頭和兩座起重機
    const [px, pz] = hexXZ(MAP.sites['台北港'].join(',')), py = heightAt(px, pz) + 0.005, CC = ['#c8503c', '#2f6fb0', '#e0a030', '#3c8c5a', '#d9d9d9'];
    L.push([0.8, 0.02, 0.62, '#b9bcc0', px, py + 0.01, pz]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { if (Math.abs(c - 2.5) < 1 && Math.abs(r - 1.5) < 1) continue; const n = 1 + Math.floor(rnd(0, 3)); for (let s = 0; s < n; s++) L.push([0.1, 0.045, 0.05, CC[Math.floor(rnd(0, CC.length))], px - 0.31 + c * 0.125, py + 0.045 + s * 0.047, pz - 0.2 + r * 0.13]); }
    for (const dz of [-0.33, 0.33]) { L.push([0.03, 0.36, 0.03, '#c8503c', px - 0.2, py + 0.18, pz + dz], [0.03, 0.36, 0.03, '#c8503c', px + 0.02, py + 0.18, pz + dz], [0.5, 0.03, 0.04, '#c8503c', px - 0.2, py + 0.36, pz + dz], [0.05, 0.05, 0.06, '#f2efe8', px - 0.1, py + 0.4, pz + dz]); }
    for (let i = nPort; i < L.length; i++) L[i].keep = 1;
    // 開闊地上的零星聚落（淡水河左岸沿台15線的龍形、頂寮、五股一帶）：只有幾間矮房子，純風景，規則上仍是開闊地
    const VP = ['#e6dfd2', '#d9cdb8', '#cfc6b8', '#c98f80', '#b9c2c9', '#e0d6c2'];
    for (const [c, r] of (hm.villages || [])) { const [x, z] = hexXZ(c + ',' + r); let n = 0;
      for (let i = 0; i < 60 && n < 11; i++) { const a = rnd(0, Math.PI * 2), rr = rnd(0.24, 0.45), bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr * 0.92, y = heightAt(bx, bz); if (y < 0.006 || y > 0.1) continue;
        const w = rnd(0.045, 0.08), d = rnd(0.045, 0.08), hh = rnd(0.035, 0.075); L.push([w, hh, d, VP[Math.floor(rnd(0, VP.length))], bx, y + hh / 2, bz, 1], [w * 1.1, 0.012, d * 1.1, ROOF[Math.floor(rnd(0, 3))], bx, y + hh + 0.006, bz]); n++; } }
    // 盆地裡跨河的橋：白色的細橋面加幾根橋墩
    const nLm = L.length;
    // 地標：圓山大飯店（紅柱金瓦）、台北車站前的高樓
    { const [x, z] = geoXZ(303081, 2774576), y = heightAt(x, z);
      L.push([0.2, 0.02, 0.11, '#d8d2c4', x, y + 0.01, z], [0.17, 0.1, 0.085, '#b5352b', x, y + 0.07, z], [0.2, 0.016, 0.11, '#e2a52e', x, y + 0.128, z], [0.13, 0.04, 0.06, '#b5352b', x, y + 0.156, z], [0.17, 0.018, 0.09, '#e2a52e', x, y + 0.185, z], [0.08, 0.02, 0.04, '#e2a52e', x, y + 0.204, z]); }
    { const [x, z] = geoXZ(302166, 2771172), y = heightAt(x, z);
      L.push([0.12, 0.035, 0.09, '#c9c2b6', x, y + 0.018, z + 0.1], [0.13, 0.01, 0.1, '#b9785e', x, y + 0.04, z + 0.1], [0.05, 0.34, 0.05, '#cdb9a4', x - 0.02, y + 0.17, z - 0.05], [0.03, 0.05, 0.03, '#b7a48f', x - 0.02, y + 0.365, z - 0.05], [0.055, 0.22, 0.055, '#9fb3c4', x + 0.09, y + 0.11, z - 0.02], [0.05, 0.18, 0.05, '#d9d3c7', x - 0.11, y + 0.09, z + 0.0]); }
    for (let i = nLm; i < L.length; i++) L[i].keep = 1;
    scene.add(merged(L));
  }
  // 可愛風的小地標：比實際大好幾倍、顏色鮮明的積木造型，讓人一眼認得出台北市區
  const LMK = [geoXZ(303081, 2774576).concat([0.2]), geoXZ(302166, 2771172).concat([0.2])];       // 地標周圍不放背景樓房
  for (const m of MRT) for (const p of m.P) LMK.push([p[0], p[2], 0.055]);       // 高架橋經過的地方不放背景樓房
  for (const p of XRP) LMK.push([p[0], p[1], p[2] * 0.9]);       // 額外道路經過的地方也不放
  {
    const cone = (parent, r, h, seg, c, x, y, z, rot) => { const m = new T.Mesh(new T.ConeGeometry(r, h, seg), LAM(c)); m.position.set(x, y, z); m.rotation.y = rot || 0; m.castShadow = true; parent.add(m); return m; };
    const put = (e, n, r, build, k) => { k = k || 1.7; const [x, z] = geoXZ(e, n), g = new T.Group(); g.position.set(x, heightAt(x, z), z); g.scale.setScalar(k); build(g); scene.add(g); LMK.push([x, z, r * k]); };
    const WHITE = 0xf6f2e8, BRICK = 0xb8442f, LAWN = 0xa9cc8f;
    put(301655, 2770306, 0.27, G => {       // 總統府：紅磚配白色橫帶（辰野式）、俯看是「日」字形的三排樓、正面中央凸出的拱廊門廳、兩端角樓的斜屋頂、中央六十公尺高塔。正面朝東，對著凱達格蘭大道
      const g = new T.Group(); g.rotation.y = Math.PI / 2; G.add(g);
      const facTex = (cols, rows, arch) => { const c = document.createElement('canvas'); c.width = 64 * cols; c.height = 64 * rows; const x = c.getContext('2d');
        x.fillStyle = '#b4472f'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = 'rgba(80,25,15,.25)'; x.lineWidth = 1; for (let y = 4; y < c.height; y += 8) { x.beginPath(); x.moveTo(0, y); x.lineTo(c.width, y); x.stroke(); }
        for (let r = 0; r < rows; r++) { x.fillStyle = '#f4efe4'; x.fillRect(0, r * 64 + 56, c.width, 8); x.fillRect(0, r * 64 + 26, c.width, 4);
          for (let k = 0; k < cols; k++) { const wx = k * 64 + 18, wy = r * 64 + 12; x.fillStyle = '#f4efe4'; x.fillRect(wx - 4, wy - 2, 36, 44); x.fillStyle = '#2c3b4c';
            if (arch || r === rows - 1) { x.beginPath(); x.moveTo(wx, wy + 40); x.lineTo(wx, wy + 14); x.arc(wx + 14, wy + 14, 14, Math.PI, 0); x.lineTo(wx + 28, wy + 40); x.closePath(); x.fill(); } else x.fillRect(wx, wy + 4, 28, 36);
            x.fillStyle = '#f4efe4'; x.fillRect(wx + 12, wy + 6, 4, 34); } }
        x.fillStyle = '#f4efe4'; x.fillRect(0, 0, c.width, 6); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
      const TX = {}, tx = (c, r, a) => TX[c + '_' + r + a] || (TX[c + '_' + r + a] = facTex(c, r, a)), M = c => new T.MeshLambertMaterial({ color: c });
      const ROOF = M(0x58616b), TRIM = M(0xf4efe4), DOME = M(0x6f8f88);
      const tbox = (w, h, d, x, y, z, cols, rows, arch) => { const fm = new T.MeshLambertMaterial({ map: tx(cols, rows, arch) }), sm = new T.MeshLambertMaterial({ map: tx(Math.max(1, Math.round(cols * d / w)), rows, arch) }), m = new T.Mesh(new T.BoxGeometry(w, h, d), [sm, sm, TRIM, TRIM, fm, fm]); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      const roof = (w, d, x, y, z, h) => { const r = new T.Group(); r.position.set(x, y, z); r.scale.set(w / 1.414, 1, d / 1.414); g.add(r); const m = new T.Mesh(new T.CylinderGeometry(0.62, 1, h, 4, 1), ROOF); m.rotation.y = Math.PI / 4; m.position.y = h / 2; m.castShadow = true; r.add(m); const e = new T.Mesh(new T.BoxGeometry(w + 0.006, 0.004, d + 0.006), TRIM); e.position.set(x, y, z); g.add(e); };
      box(G, 0.48, 0.01, 0.42, 0xa9cc8f, 0.02, 0.005, 0); box(G, 0.1, 0.011, 0.34, 0xd8d2c4, 0.2, 0.0055, 0);       // 前庭草坪與廣場
      const H = 0.07;
      tbox(0.34, H, 0.05, 0, 0.01, 0.085, 10, 4); tbox(0.34, H, 0.045, 0, 0.01, -0.09, 10, 4); tbox(0.3, H * 0.92, 0.04, 0, 0.01, 0, 9, 4);       // 前、中、後三排樓（日字形）
      for (const sx of [-0.15, 0.15]) tbox(0.045, H, 0.22, sx, 0.01, 0, 1, 4);
      roof(0.34, 0.05, 0, 0.01 + H, 0.085, 0.016); roof(0.34, 0.045, 0, 0.01 + H, -0.09, 0.014); roof(0.3, 0.04, 0, 0.01 + H * 0.92, 0, 0.012); for (const sx of [-0.15, 0.15]) roof(0.045, 0.22, sx, 0.01 + H, 0, 0.014);
      for (const sx of [-0.155, 0.155]) { tbox(0.06, H + 0.012, 0.065, sx, 0.01, 0.09, 2, 4, 1); roof(0.064, 0.069, sx, 0.022 + H, 0.09, 0.03); const d = new T.Mesh(new T.SphereGeometry(0.009, 10, 8), DOME); d.position.set(sx, 0.022 + H + 0.034, 0.09); g.add(d); }       // 兩端角樓
      // 正面中央：凸出的門廳，一樓是三道白色拱門的拱廊，上面陽台
      tbox(0.1, H + 0.02, 0.05, 0, 0.01, 0.115, 3, 4, 1); roof(0.1, 0.05, 0, 0.03 + H, 0.115, 0.02);
      for (let i = 0; i < 3; i++) { const a = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.004, 14, 1, false, 0, Math.PI), TRIM); a.rotation.x = Math.PI / 2; a.rotation.z = Math.PI; a.position.set(-0.03 + i * 0.03, 0.028, 0.141); g.add(a); const p = new T.Mesh(new T.BoxGeometry(0.02, 0.018, 0.003), M(0x3a2a22)); p.position.set(-0.03 + i * 0.03, 0.019, 0.1415); g.add(p); }
      box(g, 0.104, 0.004, 0.012, 0xf4efe4, 0, 0.034, 0.146);
      // 中央高塔：方形磚造塔身、白色石帶，上段四面拱窗，頂端小亭和尖頂、旗桿
      tbox(0.05, 0.16, 0.05, 0, 0.01 + H, 0.1, 1, 5, 1); box(g, 0.056, 0.006, 0.056, 0xf4efe4, 0, 0.01 + H + 0.163, 0.1);
      tbox(0.04, 0.05, 0.04, 0, 0.01 + H + 0.166, 0.1, 1, 1, 1); box(g, 0.046, 0.006, 0.046, 0xf4efe4, 0, 0.01 + H + 0.219, 0.1);
      for (const [dx, dz] of [[-0.018, -0.018], [0.018, -0.018], [-0.018, 0.018], [0.018, 0.018]]) box(g, 0.006, 0.026, 0.006, 0xf4efe4, dx, 0.01 + H + 0.235, 0.1 + dz);
      box(g, 0.03, 0.026, 0.03, 0xb4472f, 0, 0.01 + H + 0.235, 0.1); const cap = new T.Mesh(new T.ConeGeometry(0.03, 0.04, 4), ROOF); cap.rotation.y = Math.PI / 4; cap.position.set(0, 0.01 + H + 0.268, 0.1); cap.castShadow = true; g.add(cap);
      const sp = new T.Mesh(new T.SphereGeometry(0.006, 10, 8), DOME); sp.position.set(0, 0.01 + H + 0.29, 0.1); g.add(sp);
      box(g, 0.003, 0.05, 0.003, 0xffffff, 0, 0.01 + H + 0.32, 0.1);
      // 前庭兩側的行道樹
      for (let i = 0; i < 5; i++) for (const sz of [-0.2, 0.2]) { const t = new T.Mesh(new T.IcosahedronGeometry(0.018, 0), M(0x4f8a3e)); t.position.set(0.1 + i * 0.045, 0.026, sz); t.castShadow = true; G.add(t); } });
    put(302666, 2769711, 0.27, g => {       // 中正紀念堂：白色堂體、藍色八角屋頂，前面一座牌樓
      box(g, 0.42, 0.012, 0.36, LAWN, 0, 0.006, 0.03); box(g, 0.25, 0.03, 0.25, WHITE, 0, 0.027, 0); box(g, 0.21, 0.03, 0.21, WHITE, 0, 0.057, 0); box(g, 0.06, 0.05, 0.08, 0xe6e0d2, 0, 0.03, 0.15);
      box(g, 0.15, 0.15, 0.15, 0xfbf9f3, 0, 0.147, 0); box(g, 0.045, 0.09, 0.006, 0x8a2a22, 0, 0.118, 0.077); cone(g, 0.14, 0.12, 8, 0x2350a8, 0, 0.282, 0, Math.PI / 8); cone(g, 0.022, 0.045, 8, 0xe0a030, 0, 0.355, 0);
      for (const sx of [-0.06, 0.06]) box(g, 0.022, 0.075, 0.022, WHITE, sx, 0.05, 0.26); box(g, 0.18, 0.016, 0.04, 0x2350a8, 0, 0.094, 0.26); box(g, 0.09, 0.014, 0.034, 0x2350a8, 0, 0.11, 0.26); });
    put(300445, 2769991, 0.2, g => {       // 艋舺龍山寺：紅牆、兩層橘金色屋簷、翹起的簷角
      box(g, 0.28, 0.012, 0.24, 0xd9cdb8, 0, 0.006, 0.02); box(g, 0.2, 0.05, 0.13, 0xc23b2c, 0, 0.037, 0); box(g, 0.24, 0.014, 0.17, 0xe2892b, 0, 0.069, 0); box(g, 0.13, 0.035, 0.09, 0xc23b2c, 0, 0.093, 0); box(g, 0.17, 0.014, 0.12, 0xe2892b, 0, 0.117, 0); box(g, 0.1, 0.014, 0.022, 0x2f8f6a, 0, 0.131, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(g, 0.022, 0.022, 0.022, 0xf2c230, sx * 0.118, 0.082, sz * 0.083); box(g, 0.018, 0.02, 0.018, 0xf2c230, sx * 0.083, 0.13, sz * 0.058); }
      box(g, 0.12, 0.035, 0.04, 0xc23b2c, 0, 0.03, 0.115); box(g, 0.15, 0.012, 0.06, 0xe2892b, 0, 0.054, 0.115); box(g, 0.022, 0.022, 0.022, 0x8a6a2a, 0, 0.023, 0.08); });
    put(301591, 2771169, 0.13, g => {       // 北門：紅色城門、深色門洞、灰綠屋頂
      box(g, 0.12, 0.07, 0.085, BRICK, 0, 0.035, 0); box(g, 0.034, 0.048, 0.088, 0x3a2a22, 0, 0.024, 0); box(g, 0.14, 0.012, 0.105, 0x6f7f78, 0, 0.076, 0); const c = cone(g, 0.07, 0.04, 4, 0x6f7f78, 0, 0.102, 0, Math.PI / 4); c.scale.set(1.3, 1, 0.95); });
  }
  // 戰場外的背景市區：照底圖的市區密度撒滿小樓房，台北車站、板橋、新莊副都心一帶樓比較高。純風景，不投影子，畫起來才快
  if (hm.urb) {
    const U = hm.urb, ub = atob(U.data), cell = SP / U.w, items = [], top = [], roofs = [], awn = [], ptree = [], BC = [0xe6dfd2, 0xd9d2c4, 0xcfc8ba, 0xc4c9cf, 0xdccdb6, 0xb9b3a8, 0xc99a8c, 0xa9b9c6, 0xe9e4da, 0xf0d9a8, 0xd8e2c8, 0xe8c4b8, 0xc9d6e3, 0xf2e6c8], GLASS = [0x8fb1d6, 0x9fb7c9, 0x7fa3bf, 0xa8c4d8];
    const SCH = []; for (let t = 0; t < 4000 && SCH.length < 12; t++) { const i = Math.floor(rnd(0, U.w)), j = Math.floor(rnd(0, U.h)), d = ub.charCodeAt(j * U.w + i) / 255; if (d < 0.4 || d > 0.8) continue; const x = X0 + (i + 0.5) * cell, z = Z0 + (j + 0.5) * cell; if (heightAt(x, z) < 0.003 || SCH.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.2) || LMK.some(m => Math.hypot(x - m[0], z - m[1]) < m[2] + 0.15)) continue; SCH.push([x, z, rnd(0, 0.5)]); LMK.push([x, z, 0.13]); }       // 學校：預留位置，旁邊不蓋樓
    const cores = [[302300, 2771400, 2600, 1], [297300, 2768000, 1500, 0.7], [295800, 2771600, 1400, 0.5]].map(c => geoXZ(c[0], c[1]).concat([c[2] / UM, c[3]]));
    for (let j = 0; j < U.h; j++) for (let i = 0; i < U.w; i++) {
      const d = ub.charCodeAt(j * U.w + i) / 255; if (d < 0.3) continue;
      for (let rep = 0; rep < 4; rep++) { if (rnd(0, 1) > d * (0.95 - rep * 0.17)) continue;
      const x = X0 + (i + rnd(0.15, 0.85)) * cell, z = Z0 + (j + rnd(0.15, 0.85)) * cell; if (LMK.some(m => Math.hypot(x - m[0], z - m[1]) < m[2]) || onRoad(x, z, 0.03)) continue; let tall = 0; for (const c of cores) tall += c[3] * Math.exp(-((x - c[0]) * (x - c[0]) + (z - c[1]) * (z - c[1])) / (c[2] * c[2]));
      const hh = (rnd(0, 1) < 0.07 ? rnd(0.07, 0.13) : rnd(0.02, 0.055)) + (rnd(0, 1) < tall * 0.4 ? rnd(0.04, 0.12) * tall : 0);
      if (rnd(0, 1) < 0.025) { for (let t = 0; t < 4; t++) ptree.push([x + rnd(-0.04, 0.04), z + rnd(-0.04, 0.04), rnd(0.7, 1.1)]); continue; }       // 巷弄裡的小公園
      const bw = rnd(0.03, 0.062), bd = rnd(0.03, 0.062), ry = rnd(0, 0.5), y0 = heightAt(x, z) + hh, gy = heightAt(x, z), fx = Math.sin(ry) * bd / 2, fz = Math.cos(ry) * bd / 2;
      const tallB = hh > 0.09, glass = tallB && rnd(0, 1) < 0.45;
      if (onRoad(x, z, Math.max(bw, bd) * 0.5)) continue; BLD.push([x, z, Math.max(bw, bd) * 0.45, gy + hh]);
      items.push([bw, hh, bd, x, gy + hh / 2, z, ry, glass ? GLASS[Math.floor(rnd(0, 4))] : BC[Math.floor(rnd(0, BC.length))]]);
      if (tallB && rnd(0, 1) < 0.55) items.push([bw * 1.45, 0.024, bd * 1.45, x, gy + 0.012, z, ry, BC[Math.floor(rnd(0, BC.length))]]);       // 大樓底下的裙樓
      if (tallB && rnd(0, 1) < 0.4) top.push([bw * 0.62, 0.016, bd * 0.62, x, y0 + 0.008, z, ry, 0xb8bec4]);       // 樓頂的機房、造型頂
      if (!tallB && hh < 0.05 && rnd(0, 1) < 0.38) roofs.push([bw * 1.06, rnd(0.012, 0.02), bd * 1.06, x, y0, z, ry, [0xb5553c, 0xa8483a, 0x7d8a8f, 0x5f8f7a, 0x8a6f5a][Math.floor(rnd(0, 5))]]);       // 透天厝的斜屋頂
      else if (!tallB && rnd(0, 1) < 0.35) awn.push([bw * 0.96, 0.003, 0.01, x + fx, gy + 0.011, z + fz, ry, [0xd9483b, 0xf0a030, 0x2e8f4e, 0x2a7fc8, 0xf2c230, 0xe86aa0][Math.floor(rnd(0, 6))]]);       // 一樓店面的遮雨棚
      if (rnd(0, 1) < 0.05 && !tallB) items.push([bw * 0.5, hh * 0.7, bd * 0.9, x + Math.cos(ry) * bw * 0.72, gy + hh * 0.35, z - Math.sin(ry) * bw * 0.72, ry, BC[Math.floor(rnd(0, BC.length))]]);       // L 形加蓋
      const rr = rnd(0, 1); if (rr < 0.38) top.push([0.009, 0.009, 0.009, x + bw * 0.22, y0 + 0.0045, z - bd * 0.2, ry, rnd(0, 1) < 0.6 ? 0xd9dde0 : 0x3f7fbf]);       // 樓頂的水塔（不鏽鋼或藍色塑膠）
      else if (rr < 0.62) top.push([bw * 0.55, 0.008, bd * 0.6, x - bw * 0.12, y0 + 0.004, z + bd * 0.1, ry, [0x4f7fb0, 0x6c8ea6, 0x9aa3a8, 0xc46a4a][Math.floor(rnd(0, 4))]]);       // 頂樓的鐵皮加蓋
      else if (rr < 0.66 && hh > 0.08) top.push([0.003, 0.03, 0.003, x, y0 + 0.015, z, 0, 0xc8ccd0]); }
    }
    const sideM = new T.MeshLambertMaterial({ color: 0xffffff, map: WIN }), topM = new T.MeshLambertMaterial({ color: 0xd8d4cc }); BGM.push(sideM, topM);
    const im = new T.InstancedMesh(BOX, [sideM, sideM, topM, topM, sideM, sideM], items.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3(), col = new T.Color();
    items.forEach((b, i) => { p.set(b[3], b[4], b[5]); sc.set(b[0], b[1], b[2]); e.set(0, b[6], 0); q.setFromEuler(e); m4.compose(p, q, sc); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(b[7])); });
    if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im); root.__bgBoxes = items.length;
    const tm = new T.InstancedMesh(BOX, LAM(0xffffff), top.length); top.forEach((b, i) => { p.set(b[3], b[4], b[5]); sc.set(b[0], b[1], b[2]); e.set(0, b[6], 0); q.setFromEuler(e); m4.compose(p, q, sc); tm.setMatrixAt(i, m4); tm.setColorAt(i, col.set(b[7])); });
    if (tm.instanceColor) tm.instanceColor.needsUpdate = true; tm.frustumCulled = false; tm.userData.tree = 1; scene.add(tm);
    const prism = (() => { const sh = new T.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0, 1); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })();
    const inst = (geo, list, tree) => { const m = new T.InstancedMesh(geo, LAM(0xffffff), Math.max(1, list.length)); list.forEach((b, i) => { p.set(b[3], b[4], b[5]); sc.set(b[0], b[1], b[2]); e.set(0, b[6], 0); q.setFromEuler(e); m4.compose(p, q, sc); m.setMatrixAt(i, m4); m.setColorAt(i, col.set(b[7])); }); m.count = list.length; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; if (tree) m.userData.tree = 1; scene.add(m); return m; };
    inst(prism, roofs, true); inst(BOX, awn, true);
    inst(new T.IcosahedronGeometry(1, 0), ptree.map(t => [0.024 * t[2], 0.026 * t[2], 0.024 * t[2], t[0], heightAt(t[0], t[1]) + 0.024 * t[2], t[1], rnd(0, 6), [0x4f8a45, 0x5f9a46, 0x3f7a3a][Math.floor(rnd(0, 3))]]), true);
    // 學校：紅色跑道的操場加一棟ㄇ字形的白色校舍
    const trackTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 144; const g = c.getContext('2d'); g.fillStyle = '#c9583e'; g.beginPath(); g.roundRect(4, 4, 248, 136, 68); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; for (const k of [14, 24, 34]) { g.beginPath(); g.roundRect(4 + k, 4 + k, 248 - k * 2, 136 - k * 2, 68 - k); g.stroke(); } g.fillStyle = '#5f9a46'; g.beginPath(); g.roundRect(44, 44, 168, 56, 28); g.fill(); g.strokeStyle = '#fff'; g.strokeRect(80, 54, 96, 36); return new T.CanvasTexture(c); })();
    for (const [x, z, ry] of SCH) { const gy = heightAt(x, z), tk = new T.Mesh(new T.PlaneGeometry(0.17, 0.095), new T.MeshLambertMaterial({ map: trackTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); tk.rotation.set(-Math.PI / 2, 0, ry); tk.position.set(x, gy + 0.004, z); tk.userData.tree = 1; scene.add(tk);
      const gp = new T.Group(); gp.position.set(x, gy, z); gp.rotation.y = ry; gp.userData.tree = 1; scene.add(gp); const W2 = 0xf2efe6;
      box(gp, 0.16, 0.035, 0.022, W2, 0, 0.0175, -0.075); box(gp, 0.022, 0.035, 0.06, W2, -0.07, 0.0175, -0.05); box(gp, 0.022, 0.035, 0.06, W2, 0.07, 0.0175, -0.05); box(gp, 0.162, 0.004, 0.024, 0xb5553c, 0, 0.037, -0.075);
      box(gp, 0.003, 0.05, 0.003, 0x9aa0a6, 0.09, 0.025, 0.05); box(gp, 0.014, 0.009, 0.001, 0xd23a2e, 0.097, 0.045, 0.05); }
  }
  // 樹：山坡上撒一些小樹
  {
    const N = 2600, im = new T.InstancedMesh(new T.ConeGeometry(0.035, 0.12, 5), LAM(0x2f5a36), N), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(); let n = 0, guard = 0;
    const UB = hm.urb ? atob(hm.urb.data) : null, urbAt = (x, z) => { if (!UB) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UB.charCodeAt(j * hm.urb.w + i) / 255; };       // 背景市區裡不種樹
    const TW = MAP.hexes.filter(h => h.t === 'town' || h.t === 'city' || h.t === 'port').map(h => hexXZ(h.c + ',' + h.r)), townAt = (x, z) => TW.some(t => Math.hypot(t[0] - x, t[1] - z) < 0.5);
    while (n < N && guard++ < 40000) {
      const x = rnd(-2, W + 3.5), z = rnd(-2.5, D + 3), y = heightAt(x, z); if (y < 0.07 || rnd(0, 1) > Math.min(1, y * 2.2) || townAt(x, z) || campE(x, z) < 1.5 || urbAt(x, z) > 0.3 || onRoad(x, z, 0.02)) continue;
      const k = rnd(0.7, 1.5); p.set(x, y + 0.055 * k, z); s.set(k, k, k); m4.compose(p, q, s); im.setMatrixAt(n++, m4);
    }
    im.count = n; im.userData.tree = 1; scene.add(im);
  }
  // 闊葉樹：圓圓的樹冠，深淺不同的綠，種在低地、河濱公園、農田邊和山腳，市區裡零星的行道樹
  {
    const N = 3400, im = new T.InstancedMesh(new T.IcosahedronGeometry(0.03, 0), LAM(0xffffff), N), m4 = new T.Matrix4(), q = new T.Quaternion(), s2 = new T.Vector3(), p = new T.Vector3(), col = new T.Color(); let n = 0, guard = 0;
    const UB = hm.urb ? atob(hm.urb.data) : null, urbAt = (x, z) => { if (!UB) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UB.charCodeAt(j * hm.urb.w + i) / 255; };
    const RP = []; for (const r of (MAP.roadlines || [])) for (const q2 of r.pts) RP.push([q2[0] / 100, q2[1] / 100]); for (const q2 of XRP) RP.push([q2[0], q2[1]]);
    const HCN = MAP.hexes.map(h => hexXZ(h.c + ',' + h.r)), GC = [0x5f9a46, 0x6fa84e, 0x4f8a3e, 0x7fb455, 0x8a9e3e, 0x3f7a3a];
    while (n < N && guard++ < 90000) {
      const x = rnd(-2, W + 3.5), z = rnd(-2.5, D + 3), y = heightAt(x, z); if (y < 0.0045) continue; const u = urbAt(x, z);
      if (u > 0.3 && rnd(0, 1) > 0.06) continue; if (riverSide(x, z, 0.02) || onRoad(x, z, 0.02)) continue; if (y > 0.07 && rnd(0, 1) > 0.25) continue;
      if (RP.some(r => Math.abs(r[0] - x) < 0.11 && Math.abs(r[1] - z) < 0.11)) continue; if (HCN.some(h => Math.hypot(h[0] - x, h[1] - z) < 0.2)) continue;
      const k = rnd(0.6, 1.25); p.set(x, y + 0.028 * k, z); s2.set(k, k * rnd(0.8, 1.05), k); q.setFromEuler(new T.Euler(0, rnd(0, 6), 0)); m4.compose(p, q, s2); im.setMatrixAt(n, m4); im.setColorAt(n, col.set(GC[Math.floor(rnd(0, GC.length))])); n++;
    }
    im.count = n; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.castShadow = true; im.userData.tree = 1; scene.add(im);
  }
  // 雲：十幾朵大小不一的雲，順著冬天的東北季風慢慢往西南飄，飄出場外就從另一頭再進來。純裝飾：不擋點擊，飄到畫面中央時會變淡，免得遮住棋子
  const clouds = [];
  { const CG = new T.SphereGeometry(1, 9, 7), CX0 = -6, CX1 = W + 8, CZ0 = -6, CZ1 = D + 8;
    const src = CG.toNonIndexed(), sp = src.attributes.position.array, sn = src.attributes.normal.array, m4 = new T.Matrix4(), v3 = new T.Vector3(), PRE = new T.MeshBasicMaterial({ colorWrite: false, transparent: true });
    for (let i = 0; i < 18; i++) { const g = new T.Group(), mat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x7d848c, transparent: true, opacity: 0.6, depthWrite: false }), sz = rnd(0.55, 1.25), n = 4 + Math.floor(rnd(0, 5)), P = [], N = [];
      for (let j = 0; j < n; j++) { const r = rnd(0.32, 0.62) * sz, sx = r * rnd(1.1, 1.7), sy = r * rnd(0.42, 0.62), szz = r * rnd(0.9, 1.3), ox = (j - (n - 1) / 2) * 0.42 * sz + rnd(-0.12, 0.12), oy = rnd(-0.06, 0.1) * sz, oz = rnd(-0.3, 0.3) * sz;
        for (let k = 0; k < sp.length; k += 3) { P.push(sp[k] * sx + ox, sp[k + 1] * sy + oy, sp[k + 2] * szz + oz); v3.set(sn[k] / sx, sn[k + 1] / sy, sn[k + 2] / szz).normalize(); N.push(v3.x, v3.y, v3.z); } }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      const pre = new T.Mesh(geo, PRE), body = new T.Mesh(geo, mat); pre.renderOrder = 6; body.renderOrder = 7; g.add(pre, body);       // 先只寫深度、再上色：好幾團疊在一起也只算一層，不會看到裡面的接縫
      g.position.set(rnd(CX0, CX1), rnd(2.6, 3.7), rnd(CZ0, CZ1)); g.rotation.y = rnd(-0.5, 0.5); scene.add(g); clouds.push({ g, mat, v: rnd(0.045, 0.085) }); }
    let last = performance.now(), slow = 0, skipN = 0;
    setInterval(() => {
      const t = performance.now(), dt = Math.min(0.5, (t - last) / 1000); if (root.document.hidden || !el.clientWidth) { last = t; return; }
      if (slow > 6 && (skipN = (skipN + 1) % 4)) return;       // 裝置跑不動時，自動降成每秒三、四格
      last = t;
      carTick(dt); trainTick(dt); bubbleTick(); { const tt = performance.now() / 1000; youPin.head.position.y = 0.2 + 0.07 * Math.abs(Math.sin(tt * 2.6)); youPin.head.rotation.y = tt * 0.8; youPin.ring.scale.setScalar(1 + 0.25 * ((tt * 0.9) % 1)); youPin.ring.material.opacity = 0.8 * (1 - (tt * 0.9) % 1); } for (let si = spin.length - 1; si >= 0; si--) { const s2 = spin[si]; if (s2.unit) { let q = s2.g; while (q.parent) q = q.parent; if (q !== scene) { if (++s2.gone > 40) spin.splice(si, 1); continue; } s2.gone = 0; } s2.a += s2.v * dt; if (s2.ax) { s2.g.rotation[s2.ax] = s2.a; continue; } s2.g.rotation.x = s2.a; }
      for (const c of clouds) { const p = c.g.position; p.x -= c.v * dt; p.z += c.v * 0.62 * dt; if (p.x < CX0) { p.x = CX1; p.z = rnd(CZ0, CZ1); } if (p.z > CZ1) { p.z = CZ0; p.x = rnd(CX0, CX1); }
        const dc = p.distanceTo(camera.position), k = Math.max(0, Math.min(1, (dc - cam.dist * 0.65) / (cam.dist * 0.4))); c.mat.opacity = 0.17 + 0.53 * k * k * (3 - 2 * k); }       // 比鏡頭對準的地方還近的雲（會擋在棋盤前面）幾乎全透明，遠處的才看得清楚
      if (!need) { const t0 = performance.now(); need = true; requestAnimationFrame(() => { frame(); slow = performance.now() - t0 > 45 ? slow + 1 : Math.max(0, slow - 1); }); }
    }, 45);
  }
  // 突破口（北出口、南出口）：一圈浮在地面上、不會被樓房擋住的紅色六角框，加一面紅旗
  for (const nm of ['北出口', '南出口']) { const st = MAP.sites[nm]; if (!st) continue; const [x, z] = hexXZ(st.join(',')), y = heightAt(x, z);
    const ring = new T.Mesh(new T.RingGeometry(MAP.hexS / 100 * 0.86, MAP.hexS / 100 * 0.99, 6, 1), new T.MeshBasicMaterial({ color: 0xff2a1f, side: T.DoubleSide, transparent: true, opacity: 0.9, depthTest: false }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.set(x, y + 0.03, z); ring.renderOrder = 4; scene.add(ring);
    const fx0 = x + 0.36, fz0 = z - 0.3; box(scene, 0.022, 0.8, 0.022, 0xf4f2ee, fx0, y + 0.4, fz0); box(scene, 0.26, 0.15, 0.012, 0xe0101a, fx0 + 0.14, y + 0.72, fz0); }
  // 橋：橋面、橋墩；淡江大橋一根高塔加斜張鋼索，關渡大橋三個紅色拱
  const bridges = {};
  for (const l of MAP.links) {
    if (l.type !== 'bridge') continue;
    const [ax, az] = hexXZ(l.a.join(',')), [bx, bz] = hexXZ(l.b.join(',')), len = Math.hypot(bx - ax, bz - az), g = new T.Group(), y = 0.11;
    g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = -Math.atan2(bz - az, bx - ax);
    const mid = new T.Group(), bar = new T.Group(); g.add(mid, bar); let off = 0;
    if (l.id === 'guandu') {       // 關渡大橋：先量這條線上哪一段是水面，把三個大紅拱和兩個小拱正好跨在河上；橋面從拱的中間穿過去
      const ux = (bx - ax) / len, uz = (bz - az) / len, cx0 = (ax + bx) / 2, cz0 = (az + bz) / 2; let w0 = null, w1 = null;
      for (let t = -len * 0.75; t <= len * 0.75; t += 0.01) if (heightAt(cx0 + ux * t, cz0 + uz * t) < 0.005) { if (w0 === null) w0 = t; w1 = t; }
      if (w0 === null) { w0 = -len * 0.25; w1 = len * 0.25; }
      const span = Math.max(0.42, w1 - w0 + 0.1), wc = (w0 + w1) / 2, c = span * 0.26, cs = span * 0.11, RED = 0xc9302b, dk = 0.105; off = wc;
      const x0 = Math.min(-len / 2, wc - span / 2 - 0.08), x1 = Math.max(len / 2, wc + span / 2 + 0.08);
      box(g, (wc - c / 2) - x0, 0.022, 0.1, 0xe8e6e0, (x0 + wc - c / 2) / 2, dk, 0); box(g, x1 - (wc + c / 2), 0.022, 0.1, 0xe8e6e0, (x1 + wc + c / 2) / 2, dk, 0); box(mid, c, 0.022, 0.1, 0xe8e6e0, wc, dk, 0);
      for (const zz of [-0.052, 0.052]) box(g, x1 - x0, 0.012, 0.006, 0xf4f2ee, (x0 + x1) / 2, dk + 0.02, zz);       // 欄杆
      const arch = (parent, xc, chord, rise) => {       // 一個拱：左右兩道拱肋（用小段方塊沿拋物線排），拱頂有橫撐，往下有吊桿
        const N = 12, y0 = dk - 0.035;
        for (const zz of [-0.047, 0.047]) for (let i = 0; i < N; i++) { const s0 = -1 + 2 * i / N, s1 = -1 + 2 * (i + 1) / N, xa = xc + s0 * chord / 2, xb = xc + s1 * chord / 2, ya = y0 + rise * (1 - s0 * s0), yb = y0 + rise * (1 - s1 * s1), L = Math.hypot(xb - xa, yb - ya);
          const m = box(parent, L + 0.004, 0.016, 0.016, RED, (xa + xb) / 2, (ya + yb) / 2, zz); m.rotation.z = Math.atan2(yb - ya, xb - xa);
          const sm = (s0 + s1) / 2, ym = y0 + rise * (1 - sm * sm); if (ym > dk + 0.03 && i % 2 === 1) box(parent, 0.004, ym - dk, 0.004, 0xf4f2ee, xc + sm * chord / 2, (ym + dk) / 2, zz); }
        for (const s of [-0.45, 0, 0.45]) { const ym = y0 + rise * (1 - s * s); box(parent, 0.012, 0.012, 0.094, RED, xc + s * chord / 2, ym, 0); }
      };
      arch(mid, wc, c, 0.2); arch(g, wc - c, c, 0.2); arch(g, wc + c, c, 0.2); arch(g, wc - c * 1.5 - cs / 2, cs, 0.085); arch(g, wc + c * 1.5 + cs / 2, cs, 0.085);
      for (const px of [-c * 1.5 - cs, -c * 1.5, -c / 2, c / 2, c * 1.5, c * 1.5 + cs]) box(g, 0.035, dk, 0.11, 0xbfbdb6, wc + px, dk / 2, 0);       // 橋墩
      for (let px = x0 + 0.1; px < wc - span / 2 - 0.05; px += 0.13) box(g, 0.025, dk, 0.05, 0xbfbdb6, px, dk / 2, 0);
      for (let px = x1 - 0.1; px > wc + span / 2 + 0.05; px -= 0.13) box(g, 0.025, dk, 0.05, 0xbfbdb6, px, dk / 2, 0);
    } else {
      const end = len * 0.3; box(g, end, 0.025, 0.1, 0xe8e6e0, -len / 2 + end / 2, y, 0); box(g, end, 0.025, 0.1, 0xe8e6e0, len / 2 - end / 2, y, 0); box(mid, len - end * 2, 0.025, 0.1, 0xe8e6e0, 0, y, 0);
      for (let i = 1; i < 6; i++) box(i === 3 ? mid : g, 0.03, y, 0.06, 0xbfbdb6, -len / 2 + len * i / 6, y / 2, 0);
    }
    if (l.id === 'tamkang') {
      const tx = -len * 0.12; box(mid, 0.05, 1.0, 0.05, 0xf4f2ee, tx, y + 0.5, 0);
      const pts = []; for (let i = 1; i <= 6; i++) { pts.push(tx, y + 1.0 - i * 0.07, 0, tx + i * len * 0.085, y + 0.02, 0); pts.push(tx, y + 1.0 - i * 0.07, 0, tx - i * len * 0.045, y + 0.02, 0); }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); mid.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xffffff })));
    }
    for (let i = -1; i <= 1; i++) { box(bar, 0.03, 0.06, 0.12, i ? 0xf0f0f0 : 0xff8a1f, off + i * 0.09, y + 0.045, 0); }
    bar.visible = false; scene.add(g); bridges[l.id] = { mid, bar, g, len, y, off };
  }
  const fxHold = new Set();
  function setLinks(st) { for (const id of Object.keys(bridges)) { if (fxHold.has(id)) continue; const s = st[id] || {}; bridges[id].mid.visible = s.state !== 'blown'; bridges[id].bar.visible = s.state === 'blocked'; } render(); }

  const SIDE = { red: { main: 0xc23a30, dark: 0x7d221c, lite: 0xe0685f }, blue: { main: 0x2f66b8, dark: 0x1b3f78, lite: 0x6a9be0 } };
  const HEAD = new T.SphereGeometry(0.02, 8, 6), HELM = new T.SphereGeometry(0.024, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), CYL = new T.CylinderGeometry(1, 1, 1, 12), DARK = 0x2a2c2a, STEEL = 0x4a4f54;
  // 隧道口：台64線鑽進觀音山的兩個洞口。洞口寬度跟路面一樣，洞口面對著路，兩側有翼牆，洞裡是暗的，路面一路鋪到洞口
  const portal = (P, ux, uz, y, RWv, TL) => {
    {
      const g = new T.Group(); g.position.set(P[0], y, P[1]); g.rotation.y = -Math.atan2(uz, ux); g.scale.set(1, 1.25, 1); scene.add(g);       // 區域座標：x 往洞裡，z 橫跨路面
      const CON = 0xc4c6c4, DARK = 0x16181b, H = 0.1;
      box(g, 0.035, H + 0.06, 0.05, CON, 0.0, (H + 0.06) / 2, RWv / 2 + 0.025); box(g, 0.035, H + 0.06, 0.05, CON, 0.0, (H + 0.06) / 2, -RWv / 2 - 0.025);       // 洞口兩側
      box(g, 0.035, 0.06, RWv + 0.1, CON, 0.0, H + 0.03, 0); box(g, 0.05, 0.012, RWv + 0.12, 0xdcdedc, 0.0, H + 0.066, 0);                                       // 洞口上方的橫樑與壓頂
      box(g, 0.004, 0.018, 0.12, 0x2f6fb0, -0.019, H + 0.032, 0);
      // 洞口後面不另外堆土丘：隧道上方的地形本身會隆起成山坡；洞口往山裡接一段混凝土明隧道，頂上覆土
      box(g, 0.2, H + 0.035, RWv + 0.07, CON, 0.125, (H + 0.035) / 2, 0); box(g, 0.19, 0.012, RWv + 0.03, 0x4f7444, 0.13, H + 0.04, 0);
      box(g, 0.12, H, RWv, DARK, 0.08, H / 2, 0); box(g, 0.004, H, RWv, DARK, 0.14, H / 2, 0);                                                         // 洞裡
      for (let k = 0; k < 2; k++) box(g, 0.012, 0.004, 0.008, 0xffe9a8, 0.024 + k * 0.012, H - 0.008, 0);                                                         // 洞頂的燈
      for (const sd of [-1, 1]) { const w = new T.Group(); w.position.set(-0.01, 0, sd * (RWv / 2 + 0.04)); w.rotation.y = sd * 0.55; g.add(w); box(w, 0.16, 0.07, 0.025, CON, -0.08, 0.035, 0); box(w, 0.08, 0.05, 0.025, CON, -0.08, 0.095, 0); }       // 翼牆
    }
  };
  // 車子每一格往前開；開到路段盡頭就從另一端再出現
  var carState = {};
  function laneFor(P) { return P.kind === 'six' ? [0.1, 0.25, 0.4][Math.floor(Math.random() * 3)] : P.kind === 'city' ? 0.25 : 0.22; }
  function carTick(dt) {
    const S = carState; if (!S.list) return; const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3();
    const DIM = [[0.034, 0.009, 0.017, 0.018, 0.008, 0.015, -0.003, 0.008], [0.034, 0.009, 0.017, 0.018, 0.008, 0.015, -0.003, 0.008], [0.072, 0.012, 0.02, 0.066, 0.007, 0.0205, 0, 0.009], [0.016, 0.014, 0.018, 0.044, 0.019, 0.02, -0.031, 0.0095]];
    S.list.forEach((c, k) => {
      c.s += c.v * dt * c.dir;
      if (c.s > c.P.len || c.s < 0) { const e = c.s > c.P.len ? 1 : 0, opt = c.P.ends ? c.P.ends[e].filter(o => o.Q !== c.from) : [];       // 到了路口：轉進相連的路；死路就迴轉
        if (opt.length) { const o = opt[Math.floor(Math.random() * opt.length)]; c.from = c.P; c.P = o.Q; c.s = o.s; c.dir = o.d; c.i = 0; c.lane = laneFor(o.Q); }
        else { c.dir = -c.dir; c.s = Math.max(0, Math.min(c.P.len, c.s)); c.from = null; } }
      const P = c.P, pts = P.pts;
      const d = pts[0][5] + c.s; while (c.i < pts.length - 2 && pts[c.i + 1][5] < d) c.i++; while (c.i > 0 && pts[c.i][5] > d) c.i--;
      const a = pts[c.i], b = pts[c.i + 1], f = Math.max(0, Math.min(1, (d - a[5]) / ((b[5] - a[5]) || 1))), tx = (a[3] + (b[3] - a[3]) * f) * c.dir, tz = (a[4] + (b[4] - a[4]) * f) * c.dir;
      const x = a[0] + (b[0] - a[0]) * f - tz * P.wd * c.lane, z = a[2] + (b[2] - a[2]) * f + tx * P.wd * c.lane, y = a[1] + (b[1] - a[1]) * f, h = Math.atan2(-tz, tx), D = DIM[c.type];
      e.set(0, h, 0); q.setFromEuler(e);
      if (c.type === 3) { p.set(x + tx * 0.019, y + D[1] / 2 + 0.002, z + tz * 0.019); } else p.set(x, y + D[1] / 2 + 0.002, z);
      sc.set(D[0], D[1], D[2]); m4.compose(p, q, sc); S.A.setMatrixAt(k, m4);
      p.set(x + tx * D[6], y + (c.type === 3 ? D[4] / 2 + 0.002 : D[1] + D[4] / 2 + 0.001 - (c.type === 2 ? D[1] * 0.45 + 0.003 : 0)), z + tz * D[6]);
      if (c.type === 2) p.y = y + 0.002 + D[1] + 0.0035; sc.set(D[3], D[4], D[5]); m4.compose(p, q, sc); S.B.setMatrixAt(k, m4);
    });
    S.A.instanceMatrix.needsUpdate = true; S.B.instanceMatrix.needsUpdate = true;
  }
  // 道路：沿著路線鋪一條貼著地面的路面（柏油、路肩、白色邊線、黃色分隔線），不再只是畫在地形貼圖上的一條色帶
  const roadMeshes = [], roadTexC = {}, padMeshes = [];
  // 路面貼圖分三種：side（人行道加路緣石）、asph（柏油，所有道路共用同一張，用世界座標貼，疊在一起花紋也對得上）、mk（透明底的標線與路面痕跡）
  const roadTex = (tac, kind) => { const lay = kind.split(':')[0], rk = kind.split(':')[1] || '', exp = rk === 'six', key = (tac ? 't' : 'g') + (lay === 'asph' && !tac ? 'asph' : kind); if (roadTexC[key]) return roadTexC[key];
    const c = document.createElement('canvas'); c.width = 128; c.height = lay === 'asph' ? 128 : 256; const g = c.getContext('2d'), H = c.height, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    let sd = 7; const rnd = n => { sd = sd * 16807 % 2147483647; return sd % n; }, X = x => (x - 13) * 128 / 102, Wd = w => w * 128 / 102;
    if (lay === 'side') { if (tac) R(0, 0, 128, H, '#0d0d12'); else { R(0, 0, 128, H, '#cfc9ba'); for (let y = 0; y < H; y += 32) R(0, y, 108, 1, '#aaa494'); R(106, 0, 22, H, '#8d887b'); } }
    else if (lay === 'asph') { if (tac) R(0, 0, 128, H, exp ? '#ff8a1f' : rk === 'city' || rk === 'st' ? '#e8e8f0' : '#ffd91a'); else { R(0, 0, 128, H, '#4a5056'); for (let i = 0; i < 700; i++) R(rnd(128), rnd(128), 1 + rnd(2), 1 + rnd(3), rnd(2) ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.09)'); } }
    else if (tac) { for (const y of [0, 128]) R(59, y, 10, 72, '#0d0d12'); }
    else {
      for (const x of exp ? [30, 52, 76, 98] : rk === 'st' ? [] : [38, 90]) R(X(x - 5), 0, Wd(10), H, 'rgba(0,0,0,.07)');                                          // 輪胎壓出來的深色帶
      for (let i = 0; i < 5; i++) R(X(16 + rnd(80)), rnd(230), Wd(10 + rnd(14)), 8 + rnd(16), 'rgba(20,22,26,.2)');                                                 // 補過的路面
      g.strokeStyle = 'rgba(15,16,18,.4)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { let x = X(20 + rnd(88)), y = rnd(200); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rnd(13) - 6; y += 6 + rnd(10); g.lineTo(x, y); } g.stroke(); }   // 裂縫
      g.fillStyle = '#2a2d31'; g.beginPath(); g.arc(X(exp ? 40 : 34), 60, 3.5, 0, 6.3); g.arc(X(exp ? 88 : 94), 190, 3.5, 0, 6.3); g.fill();                         // 人孔蓋
      R(X(16), 0, Wd(3), H, '#f3f3ee'); R(X(109), 0, Wd(3), H, '#f3f3ee');                                                                                           // 白色邊線
      if (exp) { R(X(58), 0, Wd(12), H, '#b9b6ac'); R(X(58), 0, Wd(2), H, '#6f6c64'); R(X(68), 0, Wd(2), H, '#6f6c64'); for (let y = 0; y < H; y += 16) R(X(62), y, Wd(4), 8, '#8f8c82');       // 中央分隔島（紐澤西護欄）
        R(X(54), 0, Wd(2), H, '#f2c230'); R(X(72), 0, Wd(2), H, '#f2c230'); for (const y of [0, 128]) for (const x of [28, 41, 85, 98]) R(X(x), y, Wd(2), 64, '#f3f3ee'); }       // 單向三線道：兩條白色車道虛線
      else if (rk === 'st') { for (const y of [0, 128]) R(62, y, 4, 70, '#f2c230'); }                                                                                 // 小街：只有一條黃色中線
      else { R(X(61), 0, Wd(2), H, '#f2c230'); R(X(65), 0, Wd(2), H, '#f2c230'); for (const y of [0, 128]) { R(X(38), y, Wd(2), 60, '#f3f3ee'); R(X(88), y, Wd(2), 60, '#f3f3ee'); } } }
    const t = new T.CanvasTexture(c); t.wrapT = T.RepeatWrapping; if (lay === 'asph') t.wrapS = T.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return (roadTexC[key] = t); };
  const zebraTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#f3f3ee'; for (let x = 18; x < 110; x += 12) g.fillRect(x, 3, 7, 26); return new T.CanvasTexture(c); })();
  function buildRoads(wet) {
    const FUR = [], ZB = [], ZU = [], ZI = [], GAN = [], CARP = [], BRL = [], RDS = [], MP = [], SL = []; root.__rds = RDS; let ri0 = 0; let sigN = 0, lampN = 0, busN = 0;
    const HC = MAP.hexes.map(h => [(h.c + 0.5 + 0.5 * (h.r & 1)) * 0.96, 0.554 + h.r * 0.831, h]), hexAt = (x, z) => { let best = null, bd = 1e9; for (const [hx, hz, h] of HC) { const d = (hx - x) * (hx - x) + (hz - z) * (hz - z); if (d < bd) { bd = d; best = h; } } return bd < 0.5 ? best : null; };
    const tn = MAP.tunnel, inTunnel = (x, z) => tn && x * 100 > Math.min(tn.a[0], tn.b[0]) && x * 100 < Math.max(tn.a[0], tn.b[0]) && Math.abs(z * 100 - tn.a[1]) < 14;
    const { ALL, JN } = roadNet(), WD = RWD, GAPS = []; root.__gaps = GAPS;
    // 第一遍：每條路的取樣點、哪裡是水、哪裡架橋、路面高度
    for (const r of ALL) { const kind = r.kind, wd = WD[kind], P = r.P, S = [];
      for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.035)); for (let j = 0; j < n; j++) S.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
      S.push(P[P.length - 1]);
      // 跨河的地方：一般道路直接接成橋（橋面抬高、兩頭緩坡上橋），遊戲本身的公路另有專門的大橋模型，照舊在水面斷開
      const W8 = S.map(p => wet(p[0], p[1])), BR = S.map(() => false);
      { let i = 0; while (i < S.length) { if (!W8[i]) { i++; continue; } let j = i; while (j < S.length && W8[j]) j++; if ((j - i) * 0.035 < 0.14) { for (let k = i; k < j; k++) W8[k] = false; } else if ((i > 0 && j < S.length && (j - i) * 0.035 < 1.6) || ((i === 0) !== (j === S.length) && (j - i) * 0.035 < 0.5)) for (let k = i; k < j; k++) BR[k] = true; i = j; } }       // 路的一頭伸在水面上接著別條橋的，也算橋
      const Y = S.map((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        return Math.max(heightAt(p[0] - tz * wd / 2, p[1] + tx * wd / 2), heightAt(p[0] + tz * wd / 2, p[1] - tx * wd / 2), heightAt(p[0], p[1])) + 0.008; });
      { let i = 0; while (i < S.length) { if (!BR[i]) { i++; continue; } let j = i; while (j < S.length && BR[j]) j++; const H = Math.max(Y[i - 1] || 0, Y[j] || 0, 0.024), R = 5;
          for (let k = i; k < j; k++) Y[k] = H; for (let k = 1; k <= R; k++) { const t = 1 - k / (R + 1), sm = t * t * (3 - 2 * t); if (i - k >= 0 && !BR[i - k]) Y[i - k] = Math.max(Y[i - k], Y[i - k] + (H - Y[i - k]) * sm); if (j - 1 + k < S.length && !BR[j - 1 + k]) Y[j - 1 + k] = Math.max(Y[j - 1 + k], Y[j - 1 + k] + (H - Y[j - 1 + k]) * sm); } i = j; } }
      r._tun = S.map(() => false);
      if (r === ALL[3] && TUN) { const A = TUN.a, B = TUN.b, arg = Q => { let bi = 0, bd = 1e9; S.forEach((p, i) => { const d = Math.hypot(p[0] - Q[0], p[1] - Q[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
        const i0 = Math.min(arg(A), arg(B)), i1 = Math.max(arg(A), arg(B)); for (let i = i0; i <= i1; i++) r._tun[i] = true;
        for (const [i, k] of [[i0, 1], [i1, -1]]) { const p = S[i], q = S[Math.max(0, Math.min(S.length - 1, i + k * 2))], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; portal(p, (q[0] - p[0]) / L, (q[1] - p[1]) / L, Y[i], wd, Math.hypot(S[i1][0] - S[i0][0], S[i1][1] - S[i0][1])); } }
      S.forEach((p, i) => { if (wet(p[0], p[1]) && !BR[i]) Y[i] = Math.max(Y[i], 0.022); });       // 涵洞上的路面至少要高過水面
      { let i = 0; while (i < S.length) { if (!W8[i] || BR[i] || r._tun[i]) { i++; continue; } let j = i; while (j < S.length && W8[j] && !BR[j]) j++; GAPS.push([+S[i][0].toFixed(2), +S[i][1].toFixed(2), +((j - i) * 0.035).toFixed(2), r.game ? 'game' : r.kind]); i = j; } }
      r._S = S; r._W8 = W8; r._BR = BR; r._Y = Y; }
    const RK = { six: 5, rd: 4, lk: 3, city: 2, st: 1 };
    // 第二遍：路口兩邊的路面高度對齊（一條路的端點接到另一條路上時，端點高度改成那條路的高度，再用幾個點慢慢過渡）
    { const C = 0.1, G = new Map(); ALL.forEach((r, ri) => r._S.forEach((p, i) => { const k = Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C); let a = G.get(k); if (!a) G.set(k, a = []); a.push([p[0], p[1], ri, i]); }));
      for (let it = 0; it < 4; it++) ALL.forEach((r, ri) => { const S = r._S, Y = r._Y, wd = WD[r.kind]; for (const end of [0, S.length - 1]) { const p = S[end]; let best = null, bd = wd / 2 + 0.09;
          for (let i = Math.floor((p[0] - 0.2) / C); i <= Math.floor((p[0] + 0.2) / C); i++) for (let j = Math.floor((p[1] - 0.2) / C); j <= Math.floor((p[1] + 0.2) / C); j++) { const a = G.get(i + ',' + j); if (a) for (const q of a) { if (q[2] === ri) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } } }
          if (!best) continue; const Q = ALL[best[2]], qEnd = best[3] < 3 || best[3] > Q._S.length - 4; if (qEnd && !(RK[Q.kind] > RK[r.kind] || (RK[Q.kind] === RK[r.kind] && best[2] < ri))) continue;       // 兩條路頭對頭：等級低的那條去配合等級高的
          const ty = Q._Y[best[3]], dy = ty - Y[end]; if (Math.abs(dy) < 0.0005 || r._BR[end]) continue; const R = 8;
          for (let k = 0; k <= R; k++) { const i = end === 0 ? k : S.length - 1 - k; if (i < 0 || i >= S.length || r._BR[i]) break; const t = 1 - k / (R + 1); Y[i] += dy * t * t * (3 - 2 * t); } } }); }
    // 第三遍：路口。每條路分三層畫：兩側人行道、柏油、標線。柏油整條連續鋪，所有道路用同一種柏油、同樣的打光，兩條路疊在一起看不出接縫；
    // 人行道和標線一碰到別條路的柏油就斷開，所以路口裡只剩一整片連續的柏油，跟實際的路口一樣
    const HA = 0.398, GR = new Map(), GC = 0.12;
    ALL.forEach((r, ri) => { const S = r._S, N = S.length; r._hw = WD[r.kind] * HA; r._drawn = S.map((p, i) => (!r._W8[i] || r._BR[i]) && !r._tun[i]);
      r._T = S.map((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(N - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; });
      r._D = []; let d = 0; S.forEach((p, i) => { if (i) d += Math.hypot(p[0] - S[i - 1][0], p[1] - S[i - 1][1]); r._D.push(d); });
      S.forEach((p, i) => { if (!r._drawn[i]) return; const k = Math.floor(p[0] / GC) + ',' + Math.floor(p[1] / GC); let a = GR.get(k); if (!a) GR.set(k, a = []); a.push([p[0], p[1], ri, i]); }); });
    const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
    // 這一點是不是落在「別條路」的柏油裡：是的話回傳那條路上最近的取樣點
    const inAsph = (x, z, ri, mg) => { let best = null, bm = 0; for (let i = Math.floor((x - 0.2) / GC); i <= Math.floor((x + 0.2) / GC); i++) for (let j = Math.floor((z - 0.2) / GC); j <= Math.floor((z + 0.2) / GC); j++) { const a = GR.get(i + ',' + j); if (!a) continue;
        for (const q of a) { if (q[2] === ri) continue; const Q = ALL[q[2]], lim = Q._hw + mg; if (Math.abs(q[0] - x) > lim + 0.04 || Math.abs(q[1] - z) > lim + 0.04) continue; const S2 = Q._S, k = q[3];
          let d = Math.hypot(q[0] - x, q[1] - z); if (k > 0 && Q._drawn[k - 1]) d = Math.min(d, segD(x, z, S2[k - 1], q)); if (k < S2.length - 1 && Q._drawn[k + 1]) d = Math.min(d, segD(x, z, q, S2[k + 1]));
          if (d < lim && lim - d > bm) { bm = lim - d; best = q; } } } return best; };
    ALL.forEach((r, ri) => { const S = r._S, N = S.length, J = S.map((p, i) => r._drawn[i] ? inAsph(p[0], p[1], ri, 0) : null);
      for (let i = 0; i < N; i++) { const q = J[i]; if (!q || (i > 5 && i < N - 6)) continue; const Q = ALL[q[2]]; if (q[3] > 5 && q[3] < Q._S.length - 6) continue;       // 兩條路頭對頭順順地接下去（同一條路的延伸）：不算路口，標線照畫
        const t1 = r._T[i], t2 = Q._T[q[3]]; if (Math.abs(t1[0] * t2[0] + t1[1] * t2[1]) > 0.85 && Math.abs(WD[r.kind] - WD[Q.kind]) < 0.05) J[i] = null; }
      let i = 0; while (i < N) { if (!J[i]) { i++; continue; } let j = i; while (j < N && J[j]) j++;       // 兩條路長距離重疊：等級高的那條照常畫標線
        if (j - i > 14) for (let k = i; k < j; k++) { const qi = J[k][2], Q = ALL[qi]; if (RK[r.kind] > RK[Q.kind] || (RK[r.kind] === RK[Q.kind] && ri < qi)) J[k] = null; } i = j; }
      r._J = J; });
    const at = (r, f) => { const S = r._S, i = Math.min(S.length - 2, Math.max(0, Math.floor(f))), u = f - i, a = S[i], b = S[i + 1] || a, ta = r._T[i], tb = r._T[i + 1] || ta, y0 = r._Y[i], y1 = r._Y[i + 1] === undefined ? y0 : r._Y[i + 1], d0 = r._D[i], d1 = r._D[i + 1] === undefined ? d0 : r._D[i + 1];
      let tx = ta[0] + (tb[0] - ta[0]) * u, tz = ta[1] + (tb[1] - ta[1]) * u; const L = Math.hypot(tx, tz) || 1; return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, tx: tx / L, tz: tz / L, y: y0 + (y1 - y0) * u, d: d0 + (d1 - d0) * u }; };
    // 連續可畫的區段；兩頭用二分法找出精確的邊界（不是停在最近的取樣點）
    const runsOf = (N, okI, okF) => { const out = []; let i = 0; while (i < N) { if (!okI(i)) { i++; continue; } let j = i; while (j + 1 < N && okI(j + 1)) j++; let f0 = i, f1 = j;
        if (okF) { if (i > 0) { let lo = i - 1, hi = i; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (okF(m)) hi = m; else lo = m; } f0 = hi; } if (j < N - 1) { let lo = j, hi = j + 1; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (okF(m)) lo = m; else hi = m; } f1 = lo; } }
        const fs = []; if (f0 < i) fs.push(f0); for (let k = i; k <= j; k++) fs.push(k); if (f1 > j) fs.push(f1); if (fs.length >= 2) out.push(fs); i = j + 1; } return out; };
    const LAY = {}, acc = key => LAY[key] || (LAY[key] = { pos: [], uv: [], idx: [] });
    const strip = (L, r, fs, oa, ob, dy, uvf) => { const hi = Math.max(oa, ob), lo = Math.min(oa, ob), base = L.pos.length / 3; fs.forEach((f, n) => { const q = at(r, f), nx = -q.tz, nz = q.tx;
        L.pos.push(q.x + nx * hi, q.y + dy, q.z + nz * hi, q.x + nx * lo, q.y + dy, q.z + nz * lo); uvf(L.uv, q, hi, lo, nx, nz); if (n) { const k = base + n * 2; L.idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); };
    const fan = (L, p, y, ox, oz, rad, uvf) => { const base = L.pos.length / 3; L.pos.push(p[0], y, p[1]); uvf(L.uv, p[0], p[1], 0);
      for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 10, dx = ox * Math.cos(a) - oz * Math.sin(a), dz = ox * Math.sin(a) + oz * Math.cos(a); L.pos.push(p[0] + dx * rad, y, p[1] + dz * rad); uvf(L.uv, p[0] + dx * rad, p[1] + dz * rad, k / 10);
        if (k) { const i1 = base + k, i2 = base + k + 1, x1 = L.pos[i1 * 3] - p[0], z1 = L.pos[i1 * 3 + 2] - p[1], x2 = L.pos[i2 * 3] - p[0], z2 = L.pos[i2 * 3 + 2] - p[1]; if (z1 * x2 - x1 * z2 > 0) L.idx.push(base, i1, i2); else L.idx.push(base, i2, i1); } } };
    const uvW = (U, q, hi, lo, nx, nz) => U.push((q.x + nx * hi) * 2.2, (q.z + nz * hi) * 2.2, (q.x + nx * lo) * 2.2, (q.z + nz * lo) * 2.2);
    const quad4 = (arr, c, hx, hz, half, len, y, s0, s1) => { const rx = -hz, rz = hx; for (const [a, b] of [[s0, -1], [s1, -1], [s0, 1], [s1, 1]]) arr.push([c.x + rx * half * a + hx * len * b, y, c.z + rz * half * a + hz * len * b]); };
    let sigN2 = 0;
    ALL.forEach((r, ri) => { ri0++; const S = r._S, N = S.length, kind = r.kind, exp = kind === 'six', wd = WD[kind], ha = r._hw, drawn = r._drawn, J = r._J, BR = r._BR, Y = r._Y; if (N < 2) return;
      const dF = f => drawn[Math.floor(f)] && drawn[Math.ceil(f)];
      // ---- 柏油：整條連續 ----
      let dist = 0, lastLamp = -1, lastGan = -1, lastBus = -0.3;
      for (const fs of runsOf(N, i => drawn[i])) { strip(acc('asph:' + kind), r, fs, ha, -ha, 0.0015, uvW); const lane = [];
        fs.forEach((i, n) => { const p = S[i], tx = r._T[i][0], tz = r._T[i][1], y = Y[i] + 0.0015, lx = p[0] - tz * wd / 2, lz = p[1] + tx * wd / 2, rx = p[0] + tz * wd / 2, rz = p[1] - tx * wd / 2; dist = r._D[i];
          if (BR[i] || (BR[i - 1] && !BR[i])) { const pv = BRL.length ? BRL[BRL.length - 1] : null; if (BR[i] && (!pv || pv.i !== i - 1 || pv.r !== r)) BRL.push(null); BRL.push({ i, r, lx, lz, rx, rz, y, x: p[0], z: p[1] }); }
          const nearJ = J[i] || J[Math.max(0, i - 2)] || J[Math.min(N - 1, i + 2)];
          if (n > 2 && n < fs.length - 3 && !nearJ && !BR[i] && !BR[Math.max(0, i - 6)] && !BR[Math.min(N - 1, i + 6)]) { const hx = hexAt(p[0], p[1]), urban = (hx && (hx.t === 'town' || hx.t === 'city' || hx.t === 'port')) || urbG(p[0], p[1]) > 0.35;       // 市區路段隔一段放公車站，郊外放路燈
            if (urban && dist - lastBus > 0.75 && busN < 90) { lastBus = dist; busN++; const sgn = busN % 2 ? 1 : -1, qx = p[0] - tz * (wd / 2 + 0.016) * sgn, qz = p[1] + tx * (wd / 2 + 0.016) * sgn, qy = heightAt(qx, qz);       // 公車站：候車亭和站牌
              FUR.push([0.034, 0.003, 0.014, 0x2a7fc8, qx, qy + 0.021, qz], [0.03, 0.016, 0.002, 0xbfe3f2, qx + tz * 0.006 * sgn, qy + 0.011, qz - tx * 0.006 * sgn], [0.003, 0.02, 0.003, 0x6a6e72, qx - 0.015, qy + 0.01, qz], [0.003, 0.02, 0.003, 0x6a6e72, qx + 0.015, qy + 0.01, qz], [0.026, 0.002, 0.006, 0xe8e2d0, qx, qy + 0.005, qz], [0.0025, 0.034, 0.0025, 0x9aa0a6, qx + tx * 0.03, qy + 0.017, qz + tz * 0.03], [0.012, 0.01, 0.002, 0x2e8f4e, qx + tx * 0.03, qy + 0.034, qz + tz * 0.03]); }
            else if (!urban && dist - lastLamp > 0.5 && lampN < 70) { lastLamp = dist; lampN++; const sgn = lampN % 2 ? 1 : -1, qx = p[0] - tz * (wd / 2 + 0.01) * sgn, qz = p[1] + tx * (wd / 2 + 0.01) * sgn, qy = heightAt(qx, qz);
              FUR.push([0.005, 0.13, 0.005, 0x8a9096, qx, qy + 0.065, qz], [0.022, 0.006, 0.022, 0xfff2b8, qx + tz * 0.014 * sgn, qy + 0.131, qz - tx * 0.014 * sgn]); } }
          lane.push([p[0], y, p[1], tx, tz, dist]); RDS.push([p[0], p[1], Y[i], wd / 2, ri0, i === 0 || i === N - 1 ? 1 : 0]);
          if (r.gan && n > 3 && n < fs.length - 4 && !nearJ && dist - lastGan > 1.5 && !(hexAt(p[0], p[1]) && /town|city|port/.test(hexAt(p[0], p[1]).t))) { lastGan = dist; GAN.push([p[0], y, p[1], tx, tz, wd]); } });
        if (lane.length > 6) CARP.push({ pts: lane, len: lane[lane.length - 1][5] - lane[0][5], wd, exp, kind }); }
      // ---- 兩側人行道：碰到別條路的柏油就斷開 ----
      for (const sd of [1, -1]) { const oc = sd * wd * 0.449, ok = f => { if (!dF(f)) return false; const q = at(r, f); return !inAsph(q.x - q.tz * oc, q.z + q.tx * oc, ri, 0.004); };
        const uvS = (U, q, hi, lo) => U.push(Math.abs(hi) > wd * 0.45 ? 0 : 1, q.d / 0.42, Math.abs(lo) > wd * 0.45 ? 0 : 1, q.d / 0.42);
        for (const fs of runsOf(N, ok, ok)) strip(acc('side'), r, fs, sd * wd * 0.5, sd * (ha - 0.004), 0, uvS); }
      // ---- 標線：進了路口就不畫；路口前畫停止線、斑馬線、號誌 ----
      const uvM = (U, q) => U.push(0, q.d / 0.42, 1, q.d / 0.42), okI = i => drawn[i] && !J[i], okM = f => { if (!dF(f)) return false; const q = at(r, f); return !inAsph(q.x, q.z, ri, 0); };
      for (const fs of runsOf(N, okI, okM)) { const f0 = fs[0], f1 = fs[fs.length - 1], len = at(r, f1).d - at(r, f0).d; if (len < 0.07) continue; strip(acc('mk:' + kind), r, fs, ha, -ha, 0.003, uvM);
        if (wd < 0.13 || len < 0.26) continue;
        for (const [fe, dir, jq] of [[f0, -1, Math.ceil(f0) > 0 ? J[Math.ceil(f0) - 1] : null], [f1, 1, Math.floor(f1) < N - 1 ? J[Math.floor(f1) + 1] : null]]) { if (!jq) continue; const Q = ALL[jq[2]]; if (WD[Q.kind] < 0.1) continue;
          const zc = at(r, fe - dir * 0.03 / 0.035), sc = at(r, fe - dir * 0.062 / 0.035), hx = sc.tx * dir, hz = sc.tz * dir, hxp = hexAt(sc.x, sc.z), urban = (hxp && (hxp.t === 'town' || hxp.t === 'city' || hxp.t === 'port')) || urbG(sc.x, sc.z) > 0.35;
          quad4(SL, sc, hx, hz, ha * 0.93, 0.004, sc.y + 0.0042, exp ? 0.14 : 0.04, 1);       // 停止線：只畫在進路口那一側的車道
          if (urban && !exp) { const zx = zc.tx * dir, zz = zc.tz * dir, zb = ZB.length / 3, V = []; quad4(V, zc, zx, zz, ha * 0.92, 0.016, zc.y + 0.0042, -1, 1); V.forEach((v, k) => { ZB.push(v[0], v[1], v[2]); ZU.push(k % 2, k < 2 ? 0 : 1); }); ZI.push(zb, zb + 2, zb + 1, zb + 1, zb + 2, zb + 3);
            const jk = Math.round(jq[0] * 7) * 31 + Math.round(jq[1] * 7); if (WD[Q.kind] >= 0.13 && jk % 2 === 0 && sigN2 < 320) { sigN2++; const qx = sc.x - hz * (wd / 2 + 0.012), qz = sc.z + hx * (wd / 2 + 0.012), qy = heightAt(qx, qz), ax = Math.abs(hx) > Math.abs(hz), fx = ax ? Math.sign(hx) : 0, fz = ax ? 0 : Math.sign(hz);
              FUR.push([0.004, 0.07, 0.004, 0x40464c, qx, qy + 0.035, qz], [0.011, 0.026, 0.011, 0x17191c, qx, qy + 0.078, qz]);       // 紅綠燈：立在路口右前方，燈面朝著來車
              [[0xff3b30, 0.0865], [0xffcc00, 0.078], [0x34c759, 0.0695]].forEach(([c, h]) => FUR.push([ax ? 0.004 : 0.0065, 0.0065, ax ? 0.0065 : 0.004, c, qx - fx * 0.0062, qy + h, qz - fz * 0.0062])); } } } }
      // ---- 路的盡頭：兩條路頭對頭接在一起（轉角）或真的到底時，補一個圓頭，轉角外側才不會缺一塊 ----
      for (const e of [0, N - 1]) { if (!drawn[e]) continue; const p = S[e], out = e ? 1 : -1, ox = r._T[e][0] * out, oz = r._T[e][1] * out; if (Math.min(p[0] - X0, p[1] - Z0, X0 + SP - p[0], Z0 + SP - p[1]) < 0.45) continue;
        const q = inAsph(p[0], p[1], ri, 0.02); if (q) { const Q = ALL[q[2]], t2 = Q._T[q[3]]; if (q[3] > 3 && q[3] < Q._S.length - 4) continue; if (Math.abs(ox * t2[0] + oz * t2[1]) > 0.85) continue; }       // 接在別條路中段（丁字路口）、或順順地接著另一條路走，都不用補
        fan(acc('side'), p, Y[e] - 0.001, ox, oz, wd * 0.5, (U, x, z, t) => U.push(0.3, t)); fan(acc('asph:' + kind), p, Y[e] + 0.0015, ox, oz, ha, (U, x, z) => U.push(x * 2.2, z * 2.2)); } });
    for (const key of Object.keys(LAY)) { const L = LAY[key], lay = key.split(':')[0]; if (!L.idx.length) continue; const g = new T.BufferGeometry(), nr = new Float32Array(L.pos.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1;
      g.setAttribute('position', new T.Float32BufferAttribute(L.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(L.uv, 2)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setIndex(L.idx);
      const off = lay === 'side' ? -4 : lay === 'asph' ? -5 : -6, tac = skin === 'tac';
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: roadTex(tac, key), emissive: tac && lay === 'asph' ? 0x6a5a10 : 0x000000, transparent: lay === 'mk', depthWrite: lay !== 'mk', polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off, side: T.DoubleSide }));
      m.receiveShadow = true; m.userData.kind = key; if (lay === 'mk') m.renderOrder = 3; m.frustumCulled = false; scene.add(m); roadMeshes.push(m); }
    if (SL.length) { const P3 = [], nr = []; for (let i = 0; i < SL.length; i += 4) for (const k of [0, 2, 1, 1, 2, 3]) { P3.push(...SL[i + k]); nr.push(0, 1, 0); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P3, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nr, 3));
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: 0xf3f3ee, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })); m.receiveShadow = true; m.userData.tree = 1; scene.add(m); }
    { const P3 = [], C3 = [], col = new T.Color(), quad = (a, b, y0, y1, c) => { col.set(c); const v = [[a[0], y0, a[1]], [b[0], y0, b[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]]; for (const k of [0, 1, 2, 2, 1, 3]) { P3.push(...v[k]); C3.push(col.r, col.g, col.b); } };
      let pier = 0; for (let k = 1; k < BRL.length; k++) { const A = BRL[k - 1], B = BRL[k]; if (!A || !B) continue;
        for (const sd of ['l', 'r']) { const a = [A[sd + 'x'], A[sd + 'z']], b = [B[sd + 'x'], B[sd + 'z']]; quad(a, b, A.y - 0.001, A.y + 0.008, skin === 'tac' ? 0xffffff : 0xf1efe8); quad(a, b, A.y - 0.016, A.y - 0.001, skin === 'tac' ? 0x5a6270 : 0x9a9a94); }
        quad([A.lx, A.lz], [B.lx, B.lz], A.y + 0.008, A.y + 0.0095, 0xd23a2e);
        if (++pier % 4 === 0 && A.y > 0.012) FUR.push([0.022, A.y - 0.014, 0.022, 0xb5b3ab, A.x, (A.y - 0.014) / 2, A.z]); }
      if (P3.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P3, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C3, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.castShadow = true; scene.add(m); } }
    // 台61線的門架指示牌
    { const signTex = txt => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1f7a45'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, 244, 84);
        g.fillStyle = '#fff'; g.font = '900 40px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 50); return new T.CanvasTexture(c); };
      const ST = [signTex('台北港 ➜'), signTex('↑ 八里 淡水'), signTex('台61 西濱快速')], PM = LAM(0x9aa0a6);
      GAN.forEach(([x, y, z, tx, tz, w], i) => { const nx = -tz, nz = tx, gp = new T.Group(); gp.userData.tree = 1; scene.add(gp);
        for (const s of [-1, 1]) { const po = new T.Mesh(BOX, PM); po.scale.set(0.006, 0.085, 0.006); po.position.set(x + nx * s * (w / 2 + 0.012), y + 0.042, z + nz * s * (w / 2 + 0.012)); gp.add(po); }
        const bm = new T.Mesh(BOX, PM); bm.scale.set(w + 0.03, 0.006, 0.006); bm.position.set(x, y + 0.083, z); bm.rotation.y = -Math.atan2(nz, nx); gp.add(bm);
        for (const s of [-1, 1]) { const pl = new T.Mesh(new T.PlaneGeometry(0.075, 0.028), new T.MeshBasicMaterial({ map: ST[(i + (s > 0 ? 0 : 1)) % 3], side: T.DoubleSide })); pl.position.set(x + nx * s * w * 0.22 + tx * s * 0.004, y + 0.07, z + nz * s * w * 0.22 + tz * s * 0.004); pl.rotation.y = Math.atan2(tx * s, tz * s); gp.add(pl); } }); }
    // 道路上跑的車：轎車、計程車、公車、貨車，靠右行駛，兩個方向都有
    { const list = [], CC = [0xf2f2ee, 0xf2f2ee, 0xb9bec4, 0x2a2e33, 0xb8342c, 0x2f5f9e, 0x7a8288, 0xe8e4da];
      for (const P of CARP) { const n = Math.round(P.len * ({ six: 4.6, rd: 2.8, city: 3.4, lk: 2, st: 1.4 }[P.kind] || 2.8)), bus = P.kind === 'city' ? 0.2 : 0.09; for (let i = 0; i < n; i++) { const r = rnd(0, 1), type = r < 0.76 - bus ? 0 : r < 0.84 - bus ? 1 : r < 0.85 ? 2 : 3;
        list.push({ P, s: rnd(0, P.len), dir: rnd(0, 1) < 0.5 ? 1 : -1, v: (P.exp ? rnd(0.2, 0.3) : rnd(0.12, 0.19)) * (type >= 2 ? 0.8 : 1), lane: laneFor(P), type, i: 0, c: type === 1 ? 0xf2c230 : type === 2 ? (rnd(0, 1) < 0.5 ? 0x2e8f4e : 0x2f6fbd) : CC[Math.floor(rnd(0, CC.length))] }); } }
      const A = new T.InstancedMesh(BOX, LAM(0xffffff), list.length), B = new T.InstancedMesh(BOX, LAM(0xffffff), list.length), col = new T.Color();
      list.forEach((c, i) => { A.setColorAt(i, col.set(c.c)); B.setColorAt(i, col.set(c.type === 3 ? 0xe6e6e2 : 0x26303a)); });
      A.userData.tree = 1; B.userData.tree = 1; A.frustumCulled = B.frustumCulled = false; scene.add(A); scene.add(B);
      for (const P of CARP) P.ends = [0, 1].map(e => { const q = e ? P.pts[P.pts.length - 1] : P.pts[0], out = [];       // 每條路兩端接到哪些路：車開到盡頭就轉進去
        for (const Q of CARP) { if (Q === P) continue; let bi = -1, bd = 0.2; Q.pts.forEach((t, i) => { const d = Math.hypot(t[0] - q[0], t[2] - q[2]); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) continue;
          const s2 = Q.pts[bi][5] - Q.pts[0][5]; if (s2 < Q.len - 0.06) out.push({ Q, s: s2, d: 1 }); if (s2 > 0.06) out.push({ Q, s: s2, d: -1 }); }
        return out; });
      carState.list = list; carState.A = A; carState.B = B; root.__cars = carState; carTick(0); }
    if (FUR.length) { const fm = merged(FUR, false); fm.castShadow = true; scene.add(fm); }
    if (ZI.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ZB, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(ZU, 2)); g.setIndex(ZI); const zm = new T.Mesh(g, new T.MeshBasicMaterial({ map: zebraTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, side: T.DoubleSide, depthWrite: false })); zm.userData.tree = 1; zm.renderOrder = 4; scene.add(zm); }
    shadowDirty = true; render();
  }
  if (!hm.wmask) buildRoads((x, z) => heightAt(x, z) <= 0.0005);
  // 地圖外面：一張深色的圖桌（有細格線），圖的四周加一圈外框，旁邊印上圖名、指北針和比例尺，縮到最小時才不會一片空白
  const tableTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2c3b4c'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let i = 0; i < 256; i += 51.2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(120, 120); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; })();
  scene.traverse(o => { if (o.userData.gnd) { o.material.map = tableTex; o.material.color.set(0xffffff); o.material.needsUpdate = true; } });
  {
    const FR = 0x18222c, th = 0.2, hh = 0.05, cx = X0 + SP / 2, cz = Z0 + SP / 2;
    for (const [w, d, x, z] of [[SP + th * 2, th, cx, Z0 - th / 2], [SP + th * 2, th, cx, Z0 + SP + th / 2], [th, SP, X0 - th / 2, cz], [th, SP, X0 + SP + th / 2, cz]]) { const b = box(scene, w, hh, d, FR, x, hh / 2 - 0.02, z); b.castShadow = false; }
    const c = document.createElement('canvas'); c.width = 2048; c.height = 320; const g = c.getContext('2d'), F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    g.fillStyle = '#e8eef3'; g.textBaseline = 'middle'; g.font = '900 150px ' + F; g.fillText('淡水河口：紅藍對抗', 30, 110); g.font = '600 58px ' + F; g.fillStyle = '#9fb3c4'; g.fillText('兵棋推演圖台｜教學用假想情境', 36, 250);
    const kmU = 1000 / UM, pxU = 2048 / 20.48, bx = 1180, by = 250; g.fillStyle = '#e8eef3'; for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#2c3b4c' : '#e8eef3'; g.fillRect(bx + i * kmU * pxU, by - 12, kmU * pxU, 24); } g.strokeStyle = '#e8eef3'; g.lineWidth = 4; g.strokeRect(bx, by - 12, 5 * kmU * pxU, 24);
    g.fillStyle = '#e8eef3'; g.font = '700 50px ' + F; g.fillText('0', bx - 12, by - 52); g.fillText('5 公里', bx + 5 * kmU * pxU - 40, by - 52);
    g.translate(1900, 150); g.beginPath(); g.moveTo(0, -120); g.lineTo(46, 60); g.lineTo(0, 24); g.lineTo(-46, 60); g.closePath(); g.fill(); g.font = '900 86px ' + F; g.textAlign = 'center'; g.fillText('北', 0, 112);
    const m = new T.Mesh(new T.PlaneGeometry(20.48, 3.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(cx, -0.012, Z0 + SP + th + 2.1); m.renderOrder = 1; scene.add(m);
  }
  // 捷運外側的泥灘地與水筆仔（紅樹林）：一條灰褐色的泥灘，上面長滿低矮的深綠色灌叢，紅樹林到竹圍最密
  {
    const pos = [], idx = [], A = 24, B = RIV.b - 2;
    for (let i = A; i <= B; i++) { const p = R2[i], n = rivN[i], w0 = 0.025, w1 = 0.2, k = (i - A) * 2;
      pos.push(p[0] + n[0] * w0, 0, p[1] + n[1] * w0, p[0] + n[0] * w1, 0, p[1] + n[1] * w1);
      pos[pos.length - 5] = Math.max(heightAt(p[0] + n[0] * w0, p[1] + n[1] * w0), 0) + 0.006; pos[pos.length - 2] = 0.004;
      if (i > A) idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mudTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#7d7458'; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) { x.fillStyle = ['rgba(90,84,60,.5)', 'rgba(140,130,96,.45)', 'rgba(70,96,70,.5)', 'rgba(120,150,150,.35)'][i % 4]; x.fillRect(rnd(0, 128), rnd(0, 128), rnd(1, 5), rnd(1, 3)); }
      x.strokeStyle = 'rgba(120,160,170,.55)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); let a = rnd(0, 128), b = 0; x.moveTo(a, b); while (b < 128) { a += rnd(-8, 8); b += rnd(6, 14); x.lineTo(a, b); } x.stroke(); }       // 退潮時的小水道
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
    const uv = []; for (let i = A; i <= B; i++) uv.push((i - A) * 0.5, 0, (i - A) * 0.5, 1); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const mud = new T.Mesh(g, new T.MeshLambertMaterial({ map: mudTex, transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide })); mud.receiveShadow = true; mud.userData.tree = 1; scene.add(mud);
    const N = 900, im = new T.InstancedMesh(new T.IcosahedronGeometry(0.014, 0), LAM(0xffffff), N), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), pp = new T.Vector3(), col = new T.Color(); let n = 0;
    for (let t = 0; t < N * 3 && n < N; t++) { const i = Math.floor(rnd(A, B)), f = rnd(0, 1), p = R2[i], p2 = R2[i + 1], nn = rivN[i], dense = i >= 25 && i <= 45;
      if (!dense && rnd(0, 1) > 0.35) continue; const w = rnd(0.035, dense ? 0.19 : 0.12), x = p[0] + (p2[0] - p[0]) * f + nn[0] * w, z = p[1] + (p2[1] - p[1]) * f + nn[1] * w, k = rnd(0.7, 1.5);
      pp.set(x, Math.max(0.004, heightAt(x, z)) + 0.006 * k, z); sc.set(k * rnd(1, 1.6), k * 0.6, k * rnd(1, 1.6)); q.setFromEuler(new T.Euler(0, rnd(0, 6), 0)); m4.compose(pp, q, sc); im.setMatrixAt(n, m4); im.setColorAt(n, col.set([0x2f5a34, 0x3d6b3a, 0x4a7a3e, 0x557f46][Math.floor(rnd(0, 4))])); n++; }
    im.count = n; im.instanceColor.needsUpdate = true; im.castShadow = true; im.userData.tree = 1; scene.add(im);
  }
  // 淡水站靠河的一側：淡水捷運公園（草地、步道、大樹）和停滿小船的小漁港
  {
    const pos = [], idx = [], uv = [], A = 19, B = 24;
    for (let i = A; i <= B; i++) { const p = R2[i], n = rivN[i], k = (i - A) * 2;
      for (const w of [0.025, 0.2]) { const x = p[0] + n[0] * w, z = p[1] + n[1] * w; pos.push(x, Math.max(heightAt(x, z), 0.003) + 0.007, z); }
      uv.push((i - A) * 0.6, 0, (i - A) * 0.6, 1); if (i > A) idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const lawn = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#7fae5a'; x.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 500; i++) { x.fillStyle = i % 2 ? 'rgba(60,110,50,.35)' : 'rgba(170,200,110,.3)'; x.fillRect(rnd(0, 128), rnd(0, 128), rnd(2, 6), rnd(2, 6)); }
      x.strokeStyle = '#d9cfb6'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 30); x.bezierCurveTo(40, 60, 80, 10, 128, 40); x.stroke(); x.beginPath(); x.moveTo(0, 100); x.lineTo(128, 96); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(64, 30); x.lineTo(70, 98); x.stroke();
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
    const pk = new T.Mesh(g, new T.MeshLambertMaterial({ map: lawn, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide })); pk.receiveShadow = true; pk.userData.tree = 1; scene.add(pk);
    const TR = new T.InstancedMesh(new T.IcosahedronGeometry(0.026, 0), LAM(0xffffff), 60), BT = new T.InstancedMesh(BOX, LAM(0xffffff), 70), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), pp = new T.Vector3(), col = new T.Color(); let nt = 0, nb = 0;
    for (let t = 0; t < 300 && nt < 60; t++) { const i = Math.floor(rnd(A, B)), f = rnd(0, 1), w = rnd(0.05, 0.18), p = R2[i], p2 = R2[i + 1], nn = rivN[i], x = p[0] + (p2[0] - p[0]) * f + nn[0] * w, z = p[1] + (p2[1] - p[1]) * f + nn[1] * w, k = rnd(0.7, 1.3);
      pp.set(x, Math.max(heightAt(x, z), 0.003) + 0.03 * k, z); sc.set(k, k, k); q.setFromEuler(new T.Euler(0, rnd(0, 6), 0)); m4.compose(pp, q, sc); TR.setMatrixAt(nt, m4); TR.setColorAt(nt, col.set([0x3f7a3a, 0x4f8a45, 0x2f6a34][nt % 3])); nt++; }
    for (let b = 0; b < 70; b++) { const i = 21 + Math.floor(b / 24), row = Math.floor((b % 24) / 12), j = b % 12, f = j / 12, p = R2[i], p2 = R2[i + 1], nn = rivN[i], w = 0.24 + row * 0.04;       // 漁港裡一排排的小船
      const x = p[0] + (p2[0] - p[0]) * f + nn[0] * w, z = p[1] + (p2[1] - p[1]) * f + nn[1] * w; pp.set(x, 0.012, z); q.setFromEuler(new T.Euler(0, Math.atan2(-nn[1], nn[0]), 0)); sc.set(0.022, 0.006, 0.008); m4.compose(pp, q, sc); BT.setMatrixAt(nb, m4); BT.setColorAt(nb, col.set([0xf4f4f0, 0xf4f4f0, 0x3f7fbf, 0xe0e0da, 0xc8503c][b % 5])); nb++; }
    TR.count = nt; BT.count = nb; TR.instanceColor.needsUpdate = true; BT.instanceColor.needsUpdate = true; TR.castShadow = true; TR.userData.tree = 1; BT.userData.tree = 1; scene.add(TR); scene.add(BT);
  }
  // 捷運的高架橋、車站與列車
  const trains = [];
  {
    const L = [], DECK = '#c9c9c4', PIER = '#a9a9a4', RED = '#d23a2e';
    MRT.forEach((m, mi) => { const P = m.P, last = P.length - 1, under = mi === 0 ? Math.max(0, last - 9) : 1e9, LC = m.lrt ? '#2e9e5b' : RED, LCH = m.lrt ? 0x2e9e5b : 0xd23a2e;
      const pos = [], idx = [], nor = [];
      P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(last, i + 1)]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        let y = p[1]; if (i > under) y = p[1] - (i - under) / (last - under) * (p[1] + 0.02);       // 最後一段往下斜進地下
        p[3] = y; p[4] = tx; p[5] = tz; const w = 0.036;
        pos.push(p[0] - tz * w, y, p[2] + tx * w, p[0] + tz * w, y, p[2] - tx * w); nor.push(0, 1, 0, 0, 1, 0);
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        if (i % 3 === 0 && i <= under && y - heightAt(p[0], p[2]) > 0.012) { const gy = heightAt(p[0], p[2]); L.push([0.018, y - gy, 0.024, PIER, p[0], gy + (y - gy) / 2 - 0.004, p[2]]); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      const dk = new T.Mesh(g, new T.MeshLambertMaterial({ color: DECK, side: T.DoubleSide })); dk.castShadow = true; dk.receiveShadow = true; scene.add(dk);
      { const rp = [], ri = []; let n0 = 0; const SL = [];
        for (const tr of [-0.017, 0.017]) for (const rr of [-0.0055, 0.0055]) { const o = tr + rr, base = rp.length / 3;
          P.forEach((p, i) => { const y = p[3] + 0.003, tx = p[4], tz = p[5]; rp.push(p[0] - tz * (o - 0.0012), y, p[2] + tx * (o - 0.0012), p[0] - tz * (o + 0.0012), y, p[2] + tx * (o + 0.0012)); if (i) { const k = base + i * 2; ri.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); }
        const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals(); scene.add(new T.Mesh(rg, new T.MeshBasicMaterial({ color: 0x6f747a, side: T.DoubleSide })));
        const step = m.step, every = Math.max(1, Math.round(0.011 / step)), cnt = Math.ceil(P.length / every) * 2, SI = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), LAM(0x8a7f72), cnt), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3(0.004, 0.0015, 0.017); let k = 0;
        P.forEach((p, i) => { if (i % every) return; for (const tr of [-0.017, 0.017]) { e.set(0, Math.atan2(-p[5], p[4]), 0); q.setFromEuler(e); v.set(p[0] - p[5] * tr, p[3] + 0.0018, p[2] + p[4] * tr); m4.compose(v, q, sc); SI.setMatrixAt(k++, m4); } });
        SI.count = k; SI.receiveShadow = true; scene.add(SI); }
      const sideG = g.clone(); sideG.scale(1, 1, 1); sideG.translate(0, -0.006, 0); const sd = new T.Mesh(sideG, new T.MeshLambertMaterial({ color: LC, side: T.DoubleSide })); scene.add(sd);       // 橋面底下一條紅色的線，遠看就認得出是紅線
      // 車站：高架站是一節有圓弧屋頂的玻璃月台，底下有穿堂、地面有入口亭、手扶梯和電梯；淡水站是平面的終點站，長長的黃色月台棚加一棟紅磚站房
      const nameTex = (nm, big) => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 72); g.fillStyle = LC; g.fillRect(0, 0, 256, 10); g.fillRect(0, 62, 256, 10);
        g.beginPath(); g.arc(34, 36, 18, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = '900 22px "Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.lrt ? '輕' : '捷', 34, 37);
        g.fillStyle = '#20262c'; g.font = '900 ' + (nm.length > 3 ? 32 : 38) + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText(nm + (big ? '' : '站'), 150, 38); return new T.CanvasTexture(c); };
      const plane = (gp, tex, w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; gp.add(m); return m; };
      const roofG = (() => { const g = new T.CylinderGeometry(0.046, 0.046, 1, 18, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(Math.PI / 2); return g; })();
      const RM = new T.MeshLambertMaterial({ color: 0xf6f6f2, side: T.DoubleSide }), GL = new T.MeshLambertMaterial({ color: 0x8fd0ec, transparent: true, opacity: 0.75 });
      const STN = (mi === 0 ? MRT_ST : mi === 1 ? MRT_BR : LRT_ST);
      m.st.forEach((i, k) => { if (mi === 1 && k === 0) return; const p = P[i]; if (p[3] < heightAt(p[0], p[2]) - 0.005) return; const y = p[3], hy = heightAt(p[0], p[2]), nm = STN[k][0];
        const gp = new T.Group(), ry = Math.atan2(-p[5], p[4]); gp.position.set(p[0], 0, p[2]); gp.rotation.y = ry; scene.add(gp);
        let si = 0, bd = 9; R2.forEach((q, j) => { const d = Math.hypot(q[0] - p[0], q[1] - p[2]); if (d < bd) { bd = d; si = j; } });
        const s = bd > 0.5 ? 1 : (Math.sin(ry) * -rivN[si][0] + Math.cos(ry) * -rivN[si][1]) > 0 ? 1 : -1;       // s：站房、入口放在內陸那一側
        if (mi === 0 && k === 0) {       // 淡水終點站
          const g0 = hy + 0.004;
          box(gp, 0.36, 0.006, 0.11, 0xcfcac0, 0, g0, 0);
          for (const z of [-0.03, 0.03]) box(gp, 0.33, 0.008, 0.022, 0xdcd8ce, 0, g0 + 0.006, z);
          for (let x = -0.15; x <= 0.151; x += 0.06) for (const z of [-0.03, 0.03]) box(gp, 0.004, 0.03, 0.004, 0x9aa0a6, x, g0 + 0.02, z);
          box(gp, 0.35, 0.005, 0.1, 0xe0c784, 0, g0 + 0.037, 0); box(gp, 0.35, 0.003, 0.004, 0xd23a2e, 0, g0 + 0.035, 0.05); box(gp, 0.35, 0.003, 0.004, 0xd23a2e, 0, g0 + 0.035, -0.05);
          const hz = s * 0.11; box(gp, 0.2, 0.004, 0.09, 0xd8cfbf, -0.02, g0, s * 0.1);       // 站前廣場
          box(gp, 0.13, 0.05, 0.065, 0xb85a40, 0.02, g0 + 0.025, hz); box(gp, 0.132, 0.008, 0.067, 0xf2efe6, 0.02, g0 + 0.022, hz);
          for (const t of [-1, 1]) { const r = box(gp, 0.14, 0.006, 0.045, 0x5d6168, 0.02, g0 + 0.06, hz + t * 0.017); r.rotation.x = t * 0.5; }
          box(gp, 0.022, 0.09, 0.022, 0xb85a40, -0.06, g0 + 0.045, hz); box(gp, 0.026, 0.01, 0.026, 0x5d6168, -0.06, g0 + 0.095, hz);
          const ck = new T.Mesh(new T.CircleGeometry(0.008, 16), new T.MeshBasicMaterial({ color: 0xfaf6ea })); ck.position.set(-0.06, g0 + 0.075, hz + s * 0.0115); ck.rotation.y = s > 0 ? 0 : Math.PI; gp.add(ck);
          plane(gp, nameTex(nm, true), 0.085, 0.024, 0.03, g0 + 0.038, hz + s * 0.0335, s > 0 ? 0 : Math.PI);
          return; }
        const L = 0.2, el = y - hy > 0.03;
        box(gp, L, 0.008, 0.1, 0xd9d6cf, 0, y - 0.003, 0);                                     // 月台
        for (const z of [-0.05, 0.05]) { box(gp, L, 0.016, 0.004, 0xf4f4ef, 0, y + 0.007, z); const gl = new T.Mesh(BOX, GL); gl.scale.set(L * 0.9, 0.009, 0.005); gl.position.set(0, y + 0.01, z); gp.add(gl); }
        const rf = new T.Mesh(roofG, RM); rf.scale.set(L + 0.02, 0.6, 1.3); rf.position.set(0, y + 0.017, 0); rf.castShadow = true; gp.add(rf);      // 圓弧屋頂
        for (const z of [-0.06, 0.06]) box(gp, L + 0.02, 0.004, 0.005, LCH, 0, y + 0.017, z);
        plane(gp, nameTex(nm), 0.08, 0.023, 0, y + 0.008, 0.0525, 0); plane(gp, nameTex(nm), 0.08, 0.023, 0, y + 0.008, -0.0525, Math.PI);
        if (el) {
          const h = y - hy, cy = hy + (y - hy) * 0.55;
          box(gp, 0.11, 0.022, 0.066, 0xf1efe8, 0, y - 0.019, 0); box(gp, 0.112, 0.005, 0.068, LCH, 0, y - 0.03, 0);      // 穿堂
          for (const x of [-0.065, 0.065]) box(gp, 0.026, h, 0.05, 0xdedcd4, x, hy + h / 2 - 0.006, 0);                      // 橋墩
          const ev = new T.Mesh(BOX, GL); ev.scale.set(0.014, h, 0.014); ev.position.set(-0.03, hy + h / 2, 0.05 * s); gp.add(ev); box(gp, 0.018, 0.005, 0.018, LCH, -0.03, y, 0.05 * s);   // 玻璃電梯
          const x0 = 0.09, x1 = 0.03, ln = Math.hypot(x0 - x1, h * 0.8), es = box(gp, ln, 0.005, 0.016, 0x9aa0a6, (x0 + x1) / 2, hy + h * 0.4, 0.055 * s); es.rotation.z = Math.atan2(h * 0.8, x1 - x0) + Math.PI;   // 手扶梯
          box(gp, 0.04, 0.022, 0.03, 0xf4f4ef, 0.105, hy + 0.011, 0.055 * s); box(gp, 0.046, 0.005, 0.036, LCH, 0.105, hy + 0.024, 0.055 * s);    // 入口亭
          box(gp, 0.003, 0.04, 0.003, 0x6a6e72, 0.135, hy + 0.02, 0.075 * s); const sg = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.003, 16), new T.MeshLambertMaterial({ color: LCH })); sg.rotation.x = Math.PI / 2; sg.position.set(0.135, hy + 0.043, 0.075 * s); gp.add(sg);   // 路邊的捷運指標
        } });
    });
    if (L.length) scene.add(merged(L, false));
    const cars = (n, c2) => { const A = new T.InstancedMesh(BOX, LAM(0xffffff), n * 3), col = new T.Color(); for (let i = 0; i < n; i++) { A.setColorAt(i * 3, col.set(0xf4f4f0)); A.setColorAt(i * 3 + 1, col.set(c2 || 0xd23a2e)); A.setColorAt(i * 3 + 2, col.set(0x2b3a4a)); } A.instanceColor.needsUpdate = true; A.frustumCulled = false; A.castShadow = true; scene.add(A); return A; };
    trains.push({ m: MRT[0], n: 6, A: cars(6), s: 0.6, dir: 1, side: 1, wait: 0 }, { m: MRT[0], n: 6, A: cars(6), s: MRT[0].P.length * MRT[0].step * 0.6, dir: -1, side: -1, wait: 0 }, { m: MRT[1], n: 3, A: cars(3), s: 0.05, dir: 1, side: 1, wait: 0 }, { m: MRT[2], n: 3, A: cars(3, 0x3aa0d8), s: 0.05, dir: 1, side: 1, wait: 0 }, { m: MRT[2], n: 3, A: cars(3, 0x3aa0d8), s: MRT[2].P.length * MRT[2].step * 0.55, dir: -1, side: -1, wait: 0 });
  }
  function trainTick(dt) {
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3();
    for (const t of trains) { const M = t.m, P = M.P, len = (P.length - 1) * M.step, CL = 0.044;
      if (t.wait > 0) t.wait -= dt;
      else { const s0 = t.s; t.s += 0.42 * dt * t.dir;
        const ends = t.dir > 0 ? len - 0.02 : (t.n - 1) * CL + 0.02; if ((t.dir > 0 && t.s >= ends) || (t.dir < 0 && t.s <= ends)) { t.s = ends; t.dir = -t.dir; t.wait = 2.2; }
        else for (const i of M.st) { const ss = i * M.step + (t.dir > 0 ? 0.03 : 0.03 + (t.n - 1) * CL) * 0; if ((s0 - ss) * (t.s - ss) < 0) { t.s = ss; t.wait = 1.4; break; } } }
      for (let c = 0; c < t.n; c++) { const s = Math.max(0, Math.min(len, t.s - c * CL * t.dir)), f = s / M.step, i = Math.min(P.length - 2, Math.floor(f)), u = f - i, a = P[i], b = P[i + 1];
        const tx = a[4], tz = a[5], off = 0.017 * t.side, x = a[0] + (b[0] - a[0]) * u - tz * off, z = a[2] + (b[2] - a[2]) * u + tx * off, y = (a[3] + (b[3] - a[3]) * u);
        const hid = y < heightAt(x, z) - 0.004;
        e.set(0, Math.atan2(-tz, tx), 0); q.setFromEuler(e); p.set(x, y + 0.012, z); sc.set(hid ? 0 : 0.042, 0.019, 0.0185); m4.compose(p, q, sc); t.A.setMatrixAt(c * 3, m4);
        p.set(x, y + 0.006, z); sc.set(hid ? 0 : 0.0425, 0.005, 0.019); m4.compose(p, q, sc); t.A.setMatrixAt(c * 3 + 1, m4);
        p.set(x, y + 0.0145, z); sc.set(hid ? 0 : 0.036, 0.0055, 0.019); m4.compose(p, q, sc); t.A.setMatrixAt(c * 3 + 2, m4); }
      t.A.instanceMatrix.needsUpdate = true; }
  }
  // ---------- 部隊頭上的對話框（只有文字） ----------
  const bubbles = [];
  const pickW = a => a[Math.floor(Math.random() * a.length)];
  const LINES = { atk: ['衝啊！', '火力掩護，往前推！', '跟緊，別脫隊！'], atkArm: ['開砲！', '裝甲前進！', '砲塔鎖定目標！'], def: ['頂住！', '守住陣地！', '別讓他們過來！'], hurt: ['請求支援！', '我們被打中了！', '醫護兵！'], retreat: ['先撤一步！', '撤退，重新整隊！'], win: ['陣地拿下了！', '前進占領！', '成功了！'], fire: ['砲擊！找掩護！', '趴下！', '頭抬不起來了…'], drop: ['著陸成功！', '傘降完成，集合！'] };
  function bubbleTex(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), F = '800 38px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.font = F;
    const w = Math.ceil(g.measureText(text).width) + 44, h = 64, tail = 18; c.width = w; c.height = h + tail;
    g.font = F; g.fillStyle = '#ffffff'; g.strokeStyle = '#1d2733'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(24, 2); g.arcTo(w - 2, 2, w - 2, h, 22); g.arcTo(w - 2, h, 2, h, 22); g.lineTo(38, h); g.lineTo(14, h + tail - 2); g.lineTo(22, h); g.arcTo(2, h, 2, 2, 22); g.arcTo(2, 2, w - 2, 2, 22); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1d2733'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
    return { tex: new T.CanvasTexture(c), w, h: h + tail };
  }
  function say(id, text, delay) {
    const o = units.get(id); if (!o || !text) return;
    const t0 = performance.now() / 1000 + (delay || 0), old = bubbles.findIndex(b => b.o === o && b.t0 <= t0 + 0.01 && b.t0 + b.dur > t0); if (old >= 0) { scene.remove(bubbles[old].sp); bubbles[old].sp.material.map.dispose(); bubbles[old].sp.material.dispose(); bubbles.splice(old, 1); }
    const { tex, w, h } = bubbleTex(text), sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, opacity: 0 })), HH = 0.27;
    sp.scale.set(w / h * HH, HH, 1); sp.center.set(0.08, 0); sp.renderOrder = 16; sp.visible = false; scene.add(sp);
    bubbles.push({ o, sp, t0, dur: 2.4 + text.length * 0.07 });
  }
  function bubbleTick() {
    const t = performance.now() / 1000;
    for (let i = bubbles.length - 1; i >= 0; i--) { const b = bubbles[i], k = (t - b.t0) / b.dur;
      if (k >= 1 || !b.o.g.parent) { scene.remove(b.sp); b.sp.material.map.dispose(); b.sp.material.dispose(); bubbles.splice(i, 1); continue; }
      if (k < 0) { b.sp.visible = false; continue; } b.sp.visible = true; const p = b.o.g.position, pop = k < 0.06 ? 0.7 + 0.3 * k / 0.06 : 1;
      b.sp.position.set(p.x + 0.06, p.y + 1.22 + 0.06 * Math.min(1, k * 5), p.z); b.sp.material.opacity = k < 0.06 ? k / 0.06 : (k > 0.85 ? (1 - k) / 0.15 : 1); b.sp.scale.y = 0.27 * pop; b.sp.scale.x = b.sp.material.map.image.width / b.sp.material.map.image.height * 0.27 * pop; }
  }
  const nearUnits = (k, r) => { const [x, z] = hexXZ(k); return [...units.entries()].filter(([, o]) => Math.hypot(o.g.position.x - x, o.g.position.z - z) < (r || 0.55)).map(([id]) => id); };
  // ---------- 一天的光影：第 1 回合清晨，最後一回合黃昏 ----------
  let timeF = -1;
  function setTime(f) {
    if (Math.abs(f - timeF) < 0.001) return; timeF = f;
    const L = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t), k3 = (a, b, c) => f < 0.5 ? L(a, b, f * 2) : L(b, c, (f - 0.5) * 2), n3 = (a, b, c) => f < 0.5 ? a + (b - a) * f * 2 : b + (c - b) * (f - 0.5) * 2;
    sun.color.copy(k3(0xffc490, 0xfff0d8, 0xff9a5c)); sun.intensity = n3(0.66, 0.86, 0.72) * LS;
    sun.position.set(W / 2 + n3(13, 0, -13), n3(6, 16, 6), D / 2 + n3(1, -6, 2)); shadowDirty = true;
    hemi.color.copy(k3(0xffe6cc, 0xfff6e6, 0xffcfa6)); hemi.intensity = n3(0.68, 0.76, 0.7) * LH;
    if (skin === 'tac') return;
    if (skyMat) skyMat.color.copy(k3(0xffe0c8, 0xffffff, 0xffb98c));
    const hz = k3(0xe8d6c8, HAZE, 0xeec2a2); scene.background.copy(hz); scene.fog.color.copy(hz);
  }
  // ---------- 淡江大學淡水校園：占兩格（純造景，對遊戲沒有影響）。照學校官方的「淡水校園地圖」擺放：OM() 把官方地圖上的位置轉成場景座標 ----------
  const OM = (px, py) => { const dx = px - 760, dy = py - 1000, c = 0.469, s = -0.883; return [(dx * c - dy * s + 119) * 0.0017, (dx * s + dy * c + 90) * 0.0017]; };
  const OS = 0.0017, RY = 0.35;       // 官方地圖一個像素多長；建築沿著驚聲路的方向擺
  const CP = { plaza: OM(999, 1049), cs: OM(992, 1212), av0: OM(520, 690), av1: OM(738, 995), gate: OM(415, 598), statue: OM(447, 648), track: OM(300, 405), lib: OM(818, 1228) };
  const campus = (() => {
    const C = CAMP, y0 = heightAt(C.x, C.z) + 0.002, root = new T.Group(); root.position.set(C.x, y0, C.z); root.scale.set(C.k, C.k * 1.4, C.k); scene.add(root);
    const ML = {}, mat = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return ML[k] || (ML[k] = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); };
    const add = (geo, m, x, y, z, ry, par) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (ry) o.rotation.y = ry; o.castShadow = o.receiveShadow = true; (par || root).add(o); return o; };
    const cvTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
    const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    const TX = {}, winTex = (cols, rows, wall, glass, band) => { const k = [cols, rows, wall, glass, band].join(); return TX[k] || (TX[k] = cvTex(128, 256, (g, w, h) => { g.fillStyle = wall; g.fillRect(0, 0, w, h); const ch = h / rows, cw = w / cols;
      for (let r = 0; r < rows; r++) { if (band) { g.fillStyle = glass; g.fillRect(4, r * ch + ch * 0.3, w - 8, ch * 0.42); continue; } for (let c = 0; c < cols; c++) { g.fillStyle = glass; g.fillRect(c * cw + cw * 0.25, r * ch + ch * 0.28, cw * 0.5, ch * 0.46); } } })); };
    const solar = cvTex(128, 128, (g, w, h) => { g.fillStyle = '#9aa4ad'; g.fillRect(0, 0, w, h); for (let y = 6; y < h - 6; y += 12) for (let x = 6; x < w - 6; x += 20) { g.fillStyle = '#34506e'; g.fillRect(x, y, 18, 10); g.fillStyle = '#4c6d90'; g.fillRect(x, y, 18, 2); } });
    const along = (a, b, t, off) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; return [a[0] + dx * t + nx * off, a[1] + dz * t + nz * off]; };
    // ---- 一般校舍：[官方地圖 x, y, 沿路長, 垂直寬（像素）, 高, 牆色, 窗色, 窗欄, 窗層, 屋頂, 名稱] ----
    const BL = [
      [560, 540, 110, 90, 0.06, '#d8e9f0', '#4f9cc4', 6, 2, 'solar', '紹謨紀念游泳館'], [655, 668, 100, 80, 0.08, '#dfe6ea', '#7aa6c8', 8, 3, 0x7fb455, '守謙國際會議中心'],
      [792, 682, 90, 85, 0.1, '#ece5d6', '#5d7f9e', 5, 4, 0xb5523b, '驄先紀念科學館'], [955, 708, 150, 110, 0.1, '#e8e8e4', '#6f8aa5', 8, 3, 'solar', '紹謨紀念體育館'],
      [800, 800, 95, 80, 0.1, '#efe7d8', '#5d7f9e', 5, 4, 0xb5523b, '鍾靈化學館'], [880, 815, 65, 60, 0.09, '#e7e2d6', '#5d7f9e', 4, 4, 0xc9c9c2, '傳播館'],
      [1010, 850, 95, 70, 0.1, '#efe9dc', '#5d7f9e', 5, 4, 0xb5523b, '文學館'], [930, 902, 60, 55, 0.07, '#efe9dc', '#5d7f9e', 4, 3, 0xb5523b, '會文館'],
      [1140, 960, 130, 70, 0.28, '#f2f2ee', '#4f6f8e', 6, 11, 0xc9c9c2, '商管大樓'], 
      [1275, 1125, 60, 60, 0.1, '#e3e3de', '#3f5f80', 4, 4, 0xc9c9c2, '工學館'], [1105, 1270, 160, 60, 0.16, '#dfe5ea', '#3f5f80', 8, 6, 0xc9c9c2, '工學大樓'],
      [1118, 1440, 110, 40, 0.1, '#e3e3de', '#3f5f80', 6, 4, 0xc9c9c2, '教育館'], [722, 890, 70, 60, 0.12, '#efe9dc', '#5d7f9e', 4, 5, 0xb5523b, '行政大樓'],
      [782, 935, 50, 40, 0.06, '#efe9dc', '#5d7f9e', 3, 2, 0xc9c9c2, '視聽教育館'], [760, 1100, 85, 70, 0.08, '#f1f1ec', '#5d7f9e', 5, 3, 0xc9c9c2, '學生活動中心'],
      [818, 1228, 130, 110, 0.2, '#ece7dc', '#5d7f9e', 7, 9, 0xcfcabd, '覺生紀念圖書館'], [745, 1238, 55, 60, 0.22, '#e9e4d8', '#5d7f9e', 3, 10, 0xcfcabd, '覺生綜合大樓'],
      [872, 1330, 85, 60, 0.16, '#efe9dc', '#5d7f9e', 5, 7, 0xc9c9c2, '外國語文大樓'], [882, 1440, 70, 70, 0.08, '#eef3f6', '#4f9cc4', 4, 3, 0xc9c9c2, '文錙藝術中心'],
      [840, 1385, 50, 45, 0.12, '#f3d8cc', '#6a7f96', 3, 5, 0xb5523b, '松濤館'], [1000, 1450, 50, 45, 0.12, '#f3d8cc', '#6a7f96', 3, 5, 0xb5523b, '松濤館'],
      [930, 1535, 50, 45, 0.12, '#f3d8cc', '#6a7f96', 3, 5, 0xb5523b, '松濤館'], [1050, 1505, 45, 45, 0.12, '#f3d8cc', '#6a7f96', 3, 5, 0xb5523b, '松濤館'],
      [922, 560, 30, 30, 0.08, '#efe9dc', '#5d7f9e', 2, 3, 0xb5523b, '麗澤國際學舍']];
    for (const [px, py, lw, ld, h, wall, glass, cols, rows, roof, nm] of BL) { const [x, z] = OM(px, py), s = new T.MeshLambertMaterial({ map: winTex(cols, rows, wall, glass) }), r = roof === 'solar' ? new T.MeshLambertMaterial({ map: solar }) : mat(roof);
      add(new T.BoxGeometry(lw * OS * 0.92, h, ld * OS * 0.92), [s, s, r, r, s, s], x, h / 2, z, RY).userData.nm = nm; }
    // ---- 驚聲紀念大樓：正面對著書卷廣場。左邊是圓形四層、白色花格外牆；中間白色主體一層層窗帶；右邊十二層白色主塔，邊上一條深色玻璃，牆上直寫「驚聲紀念大樓」 ----
    { const [bx, bz] = CP.cs, face = Math.atan2(CP.plaza[0] - bx, CP.plaza[1] - bz), B = new T.Group(); B.position.set(bx, 0, bz); B.rotation.y = face; root.add(B);
      const white = mat(0xeeebe3), tan = mat(0xb89c78), glassD = mat(0x23303c), rail = mat(0xffffff);
      const lat = cvTex(512, 256, (g, w, h) => { g.fillStyle = '#b89c78'; g.fillRect(0, 0, w, h); const band = (y0, y1) => { g.fillStyle = '#8f8a80'; g.fillRect(0, y0, w, y1 - y0); g.strokeStyle = '#ffffff'; g.lineWidth = 6; const s = 26;
          g.save(); g.beginPath(); g.rect(0, y0, w, y1 - y0); g.clip(); for (let x = -80; x < w + 80; x += s) for (let y = y0; y < y1; y += s) { g.beginPath(); g.moveTo(x, y + s / 2); g.lineTo(x + s / 2, y); g.lineTo(x + s, y + s / 2); g.lineTo(x + s / 2, y + s); g.closePath(); g.stroke(); } g.restore();
          g.fillStyle = '#ffffff'; g.fillRect(0, y0 - 6, w, 8); g.fillRect(0, y1 - 2, w, 8); }; band(14, 96); band(150, 240); });
      lat.wrapS = T.RepeatWrapping; lat.repeat.x = 3;
      add(new T.CylinderGeometry(0.07, 0.07, 0.095, 40), [new T.MeshLambertMaterial({ map: lat }), white, white], -0.105, 0.0475, 0.03, 0, B);
      add(new T.CylinderGeometry(0.073, 0.073, 0.007, 40), rail, -0.105, 0.098, 0.03, 0, B);
      add(new T.BoxGeometry(0.06, 0.09, 0.09), tan, -0.035, 0.045, 0.01, 0, B);
      const bm = new T.MeshLambertMaterial({ map: winTex(1, 9, '#efece4', '#55636f', true) });
      add(new T.BoxGeometry(0.13, 0.3, 0.07), [bm, bm, white, white, bm, bm], -0.02, 0.15, -0.07, 0, B);
      add(new T.BoxGeometry(0.1, 0.25, 0.06), [bm, bm, white, white, bm, bm], -0.09, 0.125, -0.13, 0, B);
      add(new T.BoxGeometry(0.05, 0.28, 0.05), white, -0.15, 0.14, -0.09, 0, B);
      const tw = cvTex(128, 512, (g, w, h) => { g.fillStyle = '#eeebe3'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b4652'; for (let r = 0; r < 12; r++) { g.fillRect(18, 20 + r * 40, 10, 18); g.fillRect(100, 20 + r * 40, 10, 18); }
        g.fillStyle = '#2b2b2b'; g.font = '700 22px ' + FONT; g.textAlign = 'center'; [...'驚聲紀念大樓'].forEach((ch, i) => g.fillText(ch, 64, 230 + i * 26)); });
      const twm = new T.MeshLambertMaterial({ map: tw });
      add(new T.BoxGeometry(0.075, 0.42, 0.08), [white, white, white, white, twm, white], 0.075, 0.21, -0.02, 0, B);
      add(new T.BoxGeometry(0.02, 0.4, 0.07), glassD, 0.122, 0.2, -0.02, 0, B);
      add(new T.BoxGeometry(0.035, 0.05, 0.05), white, 0.09, 0.445, -0.03, 0, B);
      add(new T.BoxGeometry(0.06, 0.03, 0.05), white, 0.03, 0.315, -0.05, 0, B);
      add(new T.BoxGeometry(0.09, 0.006, 0.035), rail, 0.02, 0.05, 0.075, 0, B);
      for (let i = 0; i < 10; i++) add(new T.BoxGeometry(0.002, 0.01, 0.002), rail, -0.022 + i * 0.0093, 0.058, 0.092, 0, B);
      add(new T.BoxGeometry(0.06, 0.032, 0.004), mat(0x7a2a22), 0.02, 0.016, 0.058, 0, B);
      add(new T.BoxGeometry(0.1, 0.006, 0.03), mat(0xb9b2a5), 0.02, 0.003, 0.075, 0, B);
      for (const [px, pz] of [[-0.04, 0.12], [0.07, 0.11], [0.13, 0.09]]) { add(new T.CylinderGeometry(0.002, 0.003, 0.09, 5), mat(0x8a7a5a), px, 0.045, pz, 0, B); for (let k = 0; k < 6; k++) { const l = add(new T.BoxGeometry(0.034, 0.002, 0.008), mat(0x3f8a3e), px + Math.cos(k) * 0.012, 0.09, pz + Math.sin(k) * 0.012, k * 1.05, B); l.rotation.z = -0.4; } }
      B.updateMatrixWorld(true); const v = new T.Vector3(0.075, 0.49, -0.02); B.localToWorld(v); root.worldToLocal(v); root.userData.top = [v.x, v.y, v.z]; }
    // ---- 書卷廣場：草坪中間的多層石階圓台，上面是四片高低不同的白色弧形板（中間最高的一片是直的） ----
    { const [X, Z] = CP.plaza, stone = mat(0x9f9a90), stone2 = mat(0xb7b1a5), wh = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x404040, side: T.DoubleSide });
      [0.07, 0.062, 0.054, 0.046, 0.034].forEach((r, i) => add(new T.CylinderGeometry(r, r + 0.002, 0.005, 40), i % 2 ? stone2 : stone, X, 0.0025 + i * 0.005, Z));
      const top = 0.025;
      add(new T.BoxGeometry(0.008, 0.13, 0.008), wh, X, top + 0.065, Z);
      [[0.075, 0.022, 0], [0.1, 0.02, 1], [0.06, 0.024, 2], [0.085, 0.021, 3]].forEach(([h, r, i]) => { const a = i * Math.PI / 2;
        const p = add(new T.CylinderGeometry(r, r, h, 16, 1, true, 0, Math.PI * 0.55), wh, X + Math.cos(a) * 0.02, top + h / 2, Z + Math.sin(a) * 0.02, -a + 0.3); }); }
    { const [X, Z] = CP.plaza; for (const [dx, dz, r] of [[-0.12, 0.06, 0.03], [-0.07, -0.1, 0.022], [0.1, 0.1, 0.018]]) { const b = add(new T.SphereGeometry(r, 12, 9), mat(0x3f8a3e), X + dx, r * 0.8, Z + dz); b.scale.y = 0.8; }
      for (const [dx, dz] of [[-0.16, -0.04], [-0.2, 0.08], [0.05, -0.16]]) { add(new T.CylinderGeometry(0.0025, 0.0035, 0.07, 5), mat(0x9a8a6a), X + dx, 0.035, Z + dz); for (let k = 0; k < 6; k++) { const l = add(new T.BoxGeometry(0.03, 0.002, 0.007), mat(0x4f9a45), X + dx + Math.cos(k) * 0.01, 0.07, Z + dz + Math.sin(k) * 0.01, k * 1.05); l.rotation.z = -0.4; } } }
    // ---- 宮燈大道（右任路）：灰色石板，兩旁杜鵑和龍柏，白柱宮燈；兩側紅牆深灰瓦的宮燈教室。盡頭圓環是海豚里程碑 ----
    { const A = CP.av0, Bp = CP.av1, ang = Math.atan2(Bp[0] - A[0], Bp[1] - A[1]);
      const post = mat(0xf2f2ee), gold = mat(0xd4a64a), frame = mat(0x4a3324), lan = mat(0xfff6dd, { emissive: 0x8a7a50 }), red = mat(0xa63a2c), roof = mat(0x4b4f52), base = mat(0xe2ddd2), jun = mat(0x2f5f3a);
      for (let i = 0; i <= 9; i++) { const t = i / 9; for (const off of [-0.03, 0.03]) { const [x, z] = along(A, Bp, t, off), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ang; root.add(g);
          add(new T.CylinderGeometry(0.0022, 0.0028, 0.07, 6), post, 0, 0.035, 0, 0, g); add(new T.BoxGeometry(0.03, 0.003, 0.003), gold, 0, 0.068, 0, Math.PI / 2, g);
          for (const s of [-0.012, 0.012]) { add(new T.BoxGeometry(0.009, 0.0025, 0.009), frame, 0, 0.064, s, 0, g); add(new T.BoxGeometry(0.007, 0.01, 0.007), lan, 0, 0.057, s, 0, g); } } }
      for (let i = 0; i < 16; i++) for (const off of [-0.045, 0.045]) { const [x, z] = along(A, Bp, (i + 0.5) / 16, off); add(new T.ConeGeometry(0.007, 0.028, 6), jun, x, 0.014, z); }
      for (let i = 0; i < 4; i++) for (const off of [-0.095, 0.095]) { if (off > 0 && i === 3) continue; const [x, z] = along(A, Bp, 0.13 + i * 0.24, off), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ang; root.add(g);
        add(new T.BoxGeometry(0.06, 0.006, 0.095), base, 0, 0.003, 0, 0, g); add(new T.BoxGeometry(0.05, 0.032, 0.085), red, 0, 0.022, 0, 0, g);
        for (let k = 0; k < 6; k++) add(new T.BoxGeometry(0.004, 0.032, 0.004), mat(0x7a2620), (off < 0 ? 0.026 : -0.026), 0.022, -0.035 + k * 0.014, 0, g);
        const rg = new T.Group(); rg.position.y = 0.051; rg.scale.set(0.62, 1, 1.05); g.add(rg); add(new T.ConeGeometry(0.0707, 0.028, 4, 1), roof, 0, 0, 0, Math.PI / 4, rg); add(new T.BoxGeometry(0.1, 0.004, 0.1), roof, 0, -0.013, 0, 0, rg);
        add(new T.BoxGeometry(0.004, 0.005, 0.03), roof, 0, 0.066, 0, 0, g); }
      { const [x, z] = Bp; add(new T.CylinderGeometry(0.035, 0.035, 0.004, 24), mat(0xb9b2a5), x, 0.002, z); add(new T.CylinderGeometry(0.008, 0.01, 0.02, 10), mat(0x8f8a80), x, 0.012, z);
        const d = add(new T.TorusGeometry(0.016, 0.006, 8, 16, Math.PI * 0.9), mat(0x2f7fc0), x, 0.03, z, ang + Math.PI / 2); } }
    // ---- 大門管制站與驚聲銅像廣場 ----
    { const [X, Z] = CP.gate; add(new T.BoxGeometry(0.03, 0.025, 0.02), mat(0xe9e4d8), X, 0.0125, Z, RY); add(new T.BoxGeometry(0.036, 0.004, 0.026), mat(0x2f6fb0), X, 0.027, Z, RY);
      const [sx, sz] = CP.statue; add(new T.CylinderGeometry(0.05, 0.05, 0.004, 32), mat(0xd9d3c4), sx, 0.002, sz); add(new T.BoxGeometry(0.014, 0.02, 0.014), mat(0xcfc8b8), sx, 0.012, sz); add(new T.CylinderGeometry(0.004, 0.005, 0.02, 8), mat(0x6b4a2a), sx, 0.032, sz); add(new T.SphereGeometry(0.0045, 8, 6), mat(0x6b4a2a), sx, 0.045, sz); }
    // ---- 西北角：溜冰場、停車場、地球村雕塑；南坡：覺軒花園、國祥亭、先覺亭、白樓、瀛苑、歐式花園、牧羊草坪的吉他雕塑（照官方地圖） ----
    { const red = mat(0xa63a2c), roofD = mat(0x4b4f52), wall = mat(0xf4efe2), stone = mat(0xb9b2a5);
      // 溜冰場旁的小看台
      add(new T.BoxGeometry(0.14, 0.012, 0.02), mat(0xd9d6cf), -0.42, 0.006, -0.3, RY); add(new T.BoxGeometry(0.14, 0.012, 0.02), mat(0x2f6fb0), -0.42 + 0.005, 0.018, -0.318, RY);
      // 停車場的車
      const CC = [0xd23a2e, 0xf2f2f2, 0x2f6fb0, 0x3b3b3b, 0xe0b040, 0x9aa0a6]; for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { if ((r * 7 + c) % 4 === 3) continue; const g = new T.Group(); g.position.set(-0.78 + c * 0.034 * Math.cos(RY), 0, -0.22 + r * 0.06 - c * 0.034 * Math.sin(RY)); g.rotation.y = RY; root.add(g); add(new T.BoxGeometry(0.016, 0.01, 0.03), mat(CC[(r * 3 + c) % CC.length]), 0, 0.005, 0, 0, g); add(new T.BoxGeometry(0.014, 0.008, 0.016), mat(0x34485c), 0, 0.013, 0, 0, g); }
      // 地球村雕塑
      { const [x, z] = OM(550, 612); add(new T.CylinderGeometry(0.022, 0.025, 0.012, 16), stone, x, 0.006, z); add(new T.SphereGeometry(0.02, 16, 12), mat(0x3a8fd0), x, 0.034, z); add(new T.TorusGeometry(0.026, 0.003, 6, 24), mat(0xd4a64a), x, 0.034, z).rotation.x = 1.2; }
      // 覺軒花園：水池、紅柱亭子、曲折迴廊
      { const [x, z] = OM(480, 800), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = RY; root.add(g);
        for (let k = 0; k < 4; k++) add(new T.CylinderGeometry(0.003, 0.003, 0.03, 6), red, (k % 2 ? 0.016 : -0.016), 0.015, (k < 2 ? 0.016 : -0.016), 0, g);
        add(new T.ConeGeometry(0.035, 0.022, 4), roofD, 0, 0.041, 0, Math.PI / 4, g); add(new T.BoxGeometry(0.04, 0.004, 0.04), stone, 0, 0.002, 0, 0, g);
        for (let i = 0; i < 5; i++) { const cx = 0.03 + i * 0.022, cz = (i % 2 ? 0.012 : -0.012) + 0.04; add(new T.BoxGeometry(0.024, 0.003, 0.012), roofD, cx, 0.028, cz, i % 2 ? 0.5 : -0.5, g); add(new T.CylinderGeometry(0.002, 0.002, 0.026, 5), red, cx, 0.013, cz, 0, g); } }
      // 六角亭：國祥亭、先覺亭
      for (const q of [[525, 840], [470, 935]]) { const [x, z] = OM(...q); for (let k = 0; k < 6; k++) add(new T.CylinderGeometry(0.0025, 0.0025, 0.026, 5), red, x + Math.cos(k * 1.047) * 0.014, 0.013, z + Math.sin(k * 1.047) * 0.014); add(new T.ConeGeometry(0.026, 0.02, 6), roofD, x, 0.036, z); add(new T.CylinderGeometry(0.019, 0.019, 0.004, 6), stone, x, 0.002, z); }
      // 白樓、瀛苑
      { const [x, z] = OM(470, 905); add(new T.BoxGeometry(0.06, 0.04, 0.04), mat(0xfafaf6), x + 0.04, 0.02, z - 0.02, RY); add(new T.BoxGeometry(0.064, 0.006, 0.044), mat(0xb5553c), x + 0.04, 0.043, z - 0.02, RY); }
      { const [x, z] = OM(555, 982); add(new T.BoxGeometry(0.05, 0.026, 0.04), wall, x, 0.013, z, RY); const r = add(new T.ConeGeometry(0.042, 0.02, 4), roofD, x, 0.036, z, RY + Math.PI / 4); r.scale.set(1, 1, 0.8); }
      // 歐式花園：圓形花壇和噴水池
      { const [x, z] = OM(633, 1083); add(new T.CylinderGeometry(0.03, 0.03, 0.006, 24), stone, x, 0.003, z); add(new T.CylinderGeometry(0.022, 0.022, 0.007, 24), mat(0x5aa6d6), x, 0.0045, z); add(new T.CylinderGeometry(0.004, 0.006, 0.02, 8), mat(0xeeeeee), x, 0.012, z); }
      // 牧羊草坪：石碑上的吉他雕塑（校園民歌的發源地）
      { const [x, z] = OM(655, 1170), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = RY; root.add(g); add(new T.BoxGeometry(0.03, 0.014, 0.012), stone, 0, 0.007, 0, 0, g);
        const wood = mat(0xc98b52); for (const [r, y] of [[0.009, 0.026], [0.007, 0.041]]) { const b = add(new T.CylinderGeometry(r, r, 0.004, 16), wood, 0, y, 0, 0, g); b.rotation.x = Math.PI / 2; }
        add(new T.BoxGeometry(0.003, 0.03, 0.003), mat(0x5a3a22), 0, 0.064, 0, 0, g); }
      // 南坡和西北角的樹林
      const tg = new T.IcosahedronGeometry(0.018, 0), cs = [0x3f7f3a, 0x4f8a3e, 0x5f9a46, 0x2f6a35], keep = [[480, 800, 0.09], [525, 840, 0.04], [470, 935, 0.04], [470, 905, 0.07], [555, 982, 0.05], [633, 1083, 0.05], [655, 1170, 0.12], [550, 612, 0.05], [775, 575, 0.13], [447, 648, 0.09], [415, 598, 0.06]].map(([a, b, r]) => [...OM(a, b), r]);
      const A = CP.av0, Bp = CP.av1, adx = Bp[0] - A[0], adz = Bp[1] - A[1], aL = Math.hypot(adx, adz);
      let nt = 0; for (let t = 0; t < 2500 && nt < 150; t++) { const x = rnd(-1.0, 0.6), z = rnd(-0.55, 0.58); if (Math.sqrt((x / 1.32) ** 4 + (z / 0.62) ** 4) > 0.88) continue;
        const off = ((x - A[0]) * -adz + (z - A[1]) * adx) / aL, along = ((x - A[0]) * adx + (z - A[1]) * adz) / aL / aL; const south = off > 0.15 && along > -0.3 && along < 1.15, nw = x < -0.25 && x > -1.05 && z < (x < -0.55 ? 0.3 : -0.02);
        if (!south && !nw) continue; if (keep.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] + 0.02) || Math.hypot(x - CP.track[0], z - CP.track[1]) < 0.25 || (x > -0.9 && x < -0.62 && z > -0.33 && z < -0.08)) continue;
        add(new T.CylinderGeometry(0.003, 0.004, 0.02, 5), mat(0x7a5a3a), x, 0.01, z); const tr = add(tg, mat(cs[nt % 4]), x, 0.03, z); tr.scale.set(1, 1.2, 1); nt++; } }
    // ---- 操場的看台（司令台） ----
    { const [tx, tz] = CP.track, g = new T.Group(); g.position.set(tx, 0, tz); g.rotation.y = 0.1; root.add(g); const st = mat(0xd9d6cf), seat = mat(0x2f6fb0);
      for (let k = 0; k < 4; k++) add(new T.BoxGeometry(0.2, 0.01, 0.016), k % 2 ? seat : st, 0.02, 0.005 + k * 0.01, -0.185 - k * 0.016, 0, g);
      add(new T.BoxGeometry(0.2, 0.004, 0.07), mat(0xffffff), 0.02, 0.06, -0.21, 0, g); for (const dx of [-0.07, 0.11]) add(new T.BoxGeometry(0.005, 0.06, 0.005), mat(0x9a9a9a), dx, 0.03, -0.24, 0, g); }
    // ---- 校園裡的樹：外圈一圈，加上草坪上零星幾棵 ----
    { const tg = new T.IcosahedronGeometry(0.02, 0), cs = [0x5f9a46, 0x6fa84e, 0x4f8a3e, 0x7fb455], P = [];
      for (let i = 0; i < 80; i++) { const a = i / 80 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push([Math.sign(c) * Math.sqrt(Math.abs(c)) * C.ax / C.k * 0.93, Math.sign(s) * Math.sqrt(Math.abs(s)) * C.az / C.k * 0.9]); }
      for (const q of [[640, 1060], [600, 1000], [680, 1110], [560, 960], [1000, 1150], [890, 1170], [960, 1040], [470, 700], [700, 1180], [1180, 1050]]) P.push(OM(...q));
      P.forEach(([x, z], i) => { add(new T.CylinderGeometry(0.003, 0.004, 0.02, 5), mat(0x7a5a3a), x, 0.01, z); const t = add(tg, mat(cs[i % 4]), x, 0.032, z); t.scale.y = 1.15; }); }
    return root; })();
  // 校園地面：一片高解析度的貼片，蓋在整平的台地上；格線和格子的顏色標示會另外疊上去（見 paint）
  const campCv = (() => { const AX = CAMP.ax / CAMP.k, AZ = CAMP.az / CAMP.k, PX = 125, w = Math.round(AX * 2 * PX), h = Math.round(AZ * 2 * PX), SC = 1100 / w, c = document.createElement('canvas'); c.width = Math.round(w * SC); c.height = Math.round(h * SC); const g = c.getContext('2d'); g.scale(SC, SC);
    const L = (x, z) => [(x + AX) * PX, (z + AZ) * PX], LO = (px, py) => L(...OM(px, py));
    g.save(); g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, cc = Math.cos(a), ss = Math.sin(a); const p = [w / 2 + Math.sign(cc) * Math.sqrt(Math.abs(cc)) * w / 2 * 0.98, h / 2 + Math.sign(ss) * Math.sqrt(Math.abs(ss)) * h / 2 * 0.97]; i ? g.lineTo(...p) : g.moveTo(...p); } g.clip();
    g.fillStyle = '#8fbf74'; g.fillRect(0, 0, w, h);
    const road = (pts, wd, col) => { g.strokeStyle = col; g.lineWidth = wd; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...LO(...p)) : g.moveTo(...LO(...p))); g.stroke(); };
    const RD = '#5f6468';
    road([[200, 460], [330, 610], [430, 600]], 6, RD);                                            // 操場旁進校的路
    road([[430, 560], [760, 870], [1070, 1120], [1230, 1260]], 9, RD);                            // 驚聲路
    road([[430, 600], [480, 760], [560, 1000], [700, 1180], [900, 1340], [1000, 1600]], 6, RD);   // 水源街一側
    road([[740, 1000], [980, 770], [1060, 690]], 6, RD); road([[880, 1160], [1150, 920]], 6, RD); road([[1000, 1250], [1230, 1060]], 5, RD); road([[650, 580], [1000, 580], [1150, 700], [1230, 900], [1230, 1260]], 6, RD);
    road([[1180, 1250], [1180, 1560], [1060, 1600]], 5, RD);
    // 右任路：宮燈大道（粉紅杜鵑、綠籬、灰石板）
    road([[520, 690], [738, 995]], 14, '#e48ab8'); road([[520, 690], [738, 995]], 10, '#5d8f4a'); road([[520, 690], [738, 995]], 6, '#c3c2bd');
    // 書卷廣場：一大片草皮，邊上一圈矮樹籬，中間石階圓台，草地上一條踏石小徑
    { const LAWN = [[0.3, -0.25], [0.6, -0.3], [0.58, -0.0], [0.3, 0.0]].map(p => L(...p)); g.fillStyle = '#5faa4a'; g.beginPath(); LAWN.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill();
      g.strokeStyle = '#3f7f37'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(...L(0.3 + i * 0.022, -0.27)); g.lineTo(...L(0.3 + i * 0.022 + 0.01, 0)); g.lineTo(...L(0.3 + i * 0.022 + 0.02, 0)); g.lineTo(...L(0.3 + i * 0.022 + 0.01, -0.27)); g.fill(); }
      const [px, pz] = L(...CP.plaza); g.fillStyle = '#9f9a90'; g.beginPath(); g.arc(px, pz, 0.075 * PX, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d8d2c4'; g.setLineDash([2.2, 1.6]); g.lineWidth = 2.4; g.beginPath(); g.moveTo(...L(0.31, -0.03)); g.bezierCurveTo(...L(0.38, -0.12), ...L(0.42, -0.08), px - 0.07 * PX, pz + 0.02 * PX); g.stroke();
      g.beginPath(); g.moveTo(...L(0.57, -0.02)); g.bezierCurveTo(...L(0.52, -0.08), ...L(0.55, -0.14), px + 0.06 * PX, pz + 0.04 * PX); g.stroke(); g.setLineDash([]); }
    // 溜冰場（深綠色橢圓場地）和旁邊的停車場
    { const [rx, rz] = L(-0.42, -0.21); g.save(); g.translate(rx, rz); g.rotate(-RY); g.fillStyle = '#c9a26a'; g.fillRect(-0.1 * PX, -0.06 * PX, 0.2 * PX, 0.12 * PX); g.fillStyle = '#1f4f3a'; g.beginPath(); g.ellipse(0, 0, 0.085 * PX, 0.045 * PX, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 0.065 * PX, 0.03 * PX, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
    { const [px2, pz2] = L(-0.68, -0.16); g.save(); g.translate(px2, pz2); g.rotate(-RY); g.fillStyle = '#8d9196'; g.fillRect(-0.15 * PX, -0.1 * PX, 0.27 * PX, 0.18 * PX); g.strokeStyle = '#f2f2f2'; g.lineWidth = 0.8; for (let r = 0; r < 3; r++) for (let c = 0; c <= 7; c++) { g.beginPath(); g.moveTo((-0.117 + c * 0.034) * PX, (-0.085 + r * 0.06) * PX); g.lineTo((-0.117 + c * 0.034) * PX, (-0.045 + r * 0.06) * PX); g.stroke(); } g.restore(); }
    // 南坡的庭園：覺軒花園的水池、步道
    { const [jx, jz] = L(...OM(480, 800)); g.fillStyle = '#5aa6d6'; g.beginPath(); g.ellipse(jx + 0.06 * PX, jz + 0.05 * PX, 0.05 * PX, 0.028 * PX, -RY, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#c9c2b2'; g.lineWidth = 1.5; g.stroke(); }
    road([[480, 800], [525, 840], [555, 982], [633, 1083], [655, 1170]], 2.5, '#d9d2c2'); road([[525, 840], [470, 905], [470, 935]], 2.5, '#d9d2c2');
    // 網球場
    g.save(); g.translate(...LO(822, 1000)); g.rotate(-RY); g.fillStyle = '#2f6b47'; g.fillRect(-0.075 * PX, -0.05 * PX, 0.15 * PX, 0.1 * PX); g.strokeStyle = '#ffffff'; g.lineWidth = 1; for (const dx of [-0.037, 0.037]) g.strokeRect((dx - 0.03) * PX, -0.04 * PX, 0.06 * PX, 0.08 * PX); g.restore();
    // 操場：紅色跑道、白色分道線、草地足球場
    const [tx, tz] = L(...CP.track), R = 0.155 * PX, S = 0.12 * PX; g.save(); g.translate(tx, tz); g.rotate(-0.1);
    const stad = r => { g.beginPath(); g.arc(-S, 0, r, Math.PI / 2, Math.PI * 1.5); g.lineTo(S, -r); g.arc(S, 0, r, -Math.PI / 2, Math.PI / 2); g.closePath(); };
    g.fillStyle = '#b8513c'; stad(R); g.fill(); g.fillStyle = '#4f9a45'; stad(R * 0.66); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.4; for (let i = 1; i < 4; i++) { stad(R * (0.66 + i * 0.34 / 4)); g.stroke(); } g.lineWidth = 2; stad(R * 0.66); g.stroke(); stad(R * 0.995); g.stroke();
    const fw = (S + R * 0.3) * 2; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#56a04a' : '#4a9241'; g.fillRect(-fw / 2 + i * fw / 8, -R * 0.5, fw / 8, R); }
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(-fw / 2, -R * 0.5, fw, R); g.beginPath(); g.moveTo(0, -R * 0.5); g.lineTo(0, R * 0.5); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.16, 0, Math.PI * 2); g.stroke(); g.restore();
    g.restore(); return c; })();
  const campDecal = (() => { const c = document.createElement('canvas'); c.width = campCv.width; c.height = campCv.height; const t = new T.CanvasTexture(c); t.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(CAMP.ax * 2, CAMP.az * 2), new T.MeshLambertMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(CAMP.x, campus.position.y + 0.0015, CAMP.z); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    return { m, update(ov) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(campCv, 0, 0); if (ov && ov.width) { g.save(); g.globalCompositeOperation = 'source-atop'; const kx = ov.width / W, kz = ov.height / D; g.drawImage(ov, (CAMP.x - CAMP.ax) * kx, (CAMP.z - CAMP.az) * kz, CAMP.ax * 2 * kx, CAMP.az * 2 * kz, 0, 0, c.width, c.height); g.restore(); } t.needsUpdate = true; } }; })();
  // 淡江校園外圍：學府路、水源街沿線擠滿四五層的住宅和店面（照空拍圖），補滿校園和外圍道路之間的空地
  { const L = [], PAL = ['#f2efe8', '#e2ded6', '#cfd4da', '#eadbc6', '#d9d6cf', '#e8c8b8', '#c9d6c4'], ROOF = ['#b5553c', '#7d8a8f', '#c9c2b6', '#8a6f5a', '#5f8f7a'];
    const nearRd = (x, z) => XRP.some(r => Math.abs(r[0] - x) < r[2] + 0.012 && Math.abs(r[1] - z) < r[2] + 0.012);
    let n = 0; for (let t = 0; t < 2600 && n < 150; t++) { const x = CAMP.x + rnd(-1, 1) * CAMP.ax * 1.9, z = CAMP.z + rnd(-1, 1) * CAMP.az * 2.6, e = campE(x, z); if (e < 1.04 || e > 2.6) continue;
      if (nearRd(x, z) || MRT.some(m => m.P.some(p => Math.abs(p[0] - x) < 0.06 && Math.abs(p[2] - z) < 0.06))) continue;
      const w = rnd(0.03, 0.055), d = rnd(0.03, 0.05), hh = n % 9 === 0 ? rnd(0.09, 0.15) : rnd(0.035, 0.07), y = heightAt(x, z); if (y < 0.004) continue;
      L.push([w, hh, d, PAL[Math.floor(rnd(0, PAL.length))], x, y + hh / 2, z, 1]); if (n % 2) L.push([w * 1.06, 0.008, d * 1.06, ROOF[Math.floor(rnd(0, ROOF.length))], x, y + hh + 0.004, z]); n++; }
    // 竿蓁林、紅樹林一帶：淡水河岸和台2線之間的住宅區，靠捷運站和輕軌站的地方有幾棟高樓
    n = 0; for (let t = 0; t < 4000 && n < 170; t++) { const x = rnd(8.85, 10.35), z = rnd(2.45, 4.05), y = heightAt(x, z); if (y < 0.004 || y > 0.2) continue;
      const nearSt = Math.min(...TK.st.slice(0, 4).map(q => Math.hypot((q[1] - MAP.geo.e0) / UM - x, (MAP.geo.n1 - q[2]) / UM - z))), dens = nearSt < 0.35 ? 1 : nearSt < 0.7 ? 0.55 : 0.2; if (rnd(0, 1) > dens) continue;
      const w = rnd(0.035, 0.065), d = rnd(0.035, 0.06); if (blocked(x, z, w, d) || nearRd(x, z) || campE(x, z) < 1.6 || MRT.some(m => m.P.some(p => Math.abs(p[0] - x) < 0.06 && Math.abs(p[2] - z) < 0.06))) continue;
      const hh = nearSt < 0.35 && n % 4 === 0 ? rnd(0.16, 0.3) : rnd(0.04, 0.09);
      L.push([w, hh, d, PAL[Math.floor(rnd(0, PAL.length))], x, y + hh / 2, z, 1]); if (n % 2) L.push([w * 1.06, 0.008, d * 1.06, ROOF[Math.floor(rnd(0, ROOF.length))], x, y + hh + 0.004, z]); n++; }
    // 山區道路沿線：散居的小聚落，每隔一段路就有三五間紅瓦、灰瓦的平房和鐵皮屋，偶爾一間小廟
    for (const r of XR) { if (!r.mtn) continue; let acc = 0.2; for (let i = 1; i < r.P.length; i++) { const a = r.P[i - 1], b = r.P[i]; acc += Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc < 0.38) continue; acc = rnd(-0.12, 0.05); if (rnd(0, 1) > 0.75) continue;
        const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl, side = rnd(0, 1) < 0.5 ? -1 : 1, m = 3 + Math.floor(rnd(0, 4));
        for (let j = 0; j < m; j++) { const sd = j % 3 === 2 ? -side : side, off = rnd(0.07, 0.16) * sd, al = rnd(-0.1, 0.1), x = b[0] + nx * off + tx / tl * al, z = b[1] + nz * off + tz / tl * al, y = heightAt(x, z); if (y < 0.004 || nearRd(x, z) || campE(x, z) < 1.6) continue;
          const w = rnd(0.028, 0.045), d = rnd(0.022, 0.035), hh = rnd(0.018, 0.035), temple = j === 0 && rnd(0, 1) < 0.15;
          L.push([w, hh, d, temple ? '#c9483a' : ['#efe9dc', '#e2ded6', '#d8cfc0', '#cfd4da'][Math.floor(rnd(0, 4))], x, y + hh / 2, z]);
          L.push([w * 1.12, 0.008, d * 1.15, temple ? '#e0a83a' : ['#b5553c', '#a8483a', '#7d8a8f', '#5f8f9f'][Math.floor(rnd(0, 4))], x, y + hh + 0.004, z]); } } }
    if (L.length) scene.add(merged(L)); }
  // ---------- 「你在這裡」：驚聲大樓頂上插一支會跳的大頭針 ----------
  const youPin = (() => { campus.updateMatrixWorld(true); const tp = campus.localToWorld(new T.Vector3(...campus.userData.top)), g = new T.Group(); g.position.set(tp.x, tp.y - 0.02, tp.z); g.scale.setScalar(0.7); scene.add(g);
    const pole = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.7, 8), LAM(0xd9d9d9)); pole.position.y = 0.35; pole.visible = false; g.add(pole);
    const head = new T.Group(); head.scale.setScalar(1.6); head.position.y = 0.2; g.add(head);
    const ball = new T.Mesh(new T.SphereGeometry(0.06, 18, 14), new T.MeshLambertMaterial({ color: 0xff3b5c, emissive: 0x551020 })); head.add(ball);
    const tip = new T.Mesh(new T.ConeGeometry(0.045, 0.09, 16), ball.material); tip.rotation.x = Math.PI; tip.position.y = -0.065; head.add(tip);
    const dot = new T.Mesh(new T.SphereGeometry(0.022, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff })); dot.position.set(0, 0.012, 0.045); head.add(dot);
    const ring = new T.Mesh(new T.RingGeometry(0.07, 0.1, 28), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; ring.visible = false; g.add(ring);
    return { head, ring }; })();
  const ships = [];
  // ---------- 郊外與市區的造景：三合院、溫室、小廟、海邊的風力發電機、樓頂水塔與鐵皮加蓋、道路上跑的車 ----------
  const spin = [], cars = [];
  {
    const UB2 = hm.urb ? atob(hm.urb.data) : null, urbAt2 = (x, z) => { if (!UB2) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UB2.charCodeAt(j * hm.urb.w + i) / 255; };
    const HCX = MAP.hexes.map(h => hexXZ(h.c + ',' + h.r).concat([h.t])), nearHex = (x, z) => { let bd = 9, t = null; for (const [hx, hz, ht] of HCX) { const d = Math.hypot(hx - x, hz - z); if (d < bd) { bd = d; t = ht; } } return [bd, t]; };
    const RP = []; for (const r of (MAP.roadlines || [])) for (let i = 0; i < r.pts.length; i += 2) RP.push([r.pts[i][0] / 100, r.pts[i][1] / 100]); for (let i = 0; i < XRP.length; i += 3) RP.push([XRP[i][0], XRP[i][1]]);
    const nearRoad = (x, z, d) => RP.some(p => Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d);
    const flatAt = (x, z) => Math.abs(heightAt(x + 0.05, z) - heightAt(x - 0.05, z)) + Math.abs(heightAt(x, z + 0.05) - heightAt(x, z - 0.05));
    const okSpot = (x, z, maxH) => { if (riverSide(x, z, 0.04)) return false; const y = heightAt(x, z); if (y < 0.006 || y > maxH || flatAt(x, z) > 0.03 || urbAt2(x, z) > 0.2 || nearRoad(x, z, 0.12)) return false; const [d, t] = nearHex(x, z); if (d < 0.6 && (t === 'town' || t === 'city' || t === 'port' || d < 0.3)) return false; return true; };
    const L = [], WALL = ['#efe7d6', '#e3d5bd', '#d9c2a2', '#c98f6e'], TILE = ['#b8532f', '#c4603a', '#a9472a'];
    let n = 0;
    for (let i = 0; i < 9000 && n < 70; i++) {       // 三合院：正身加左右護龍，紅瓦屋頂，中間是曬穀的埕
      const x = rnd(-1.5, W + 3), z = rnd(-1.5, D + 2.5); if (!okSpot(x, z, 0.09)) continue; const y = heightAt(x, z), wl = WALL[Math.floor(rnd(0, 4))], rf = TILE[Math.floor(rnd(0, 3))], k = rnd(0.85, 1.15), sx = rnd(0, 1) < 0.5 ? 1 : -1;
      L.push([0.075 * k, 0.003, 0.06 * k, '#cfc5ae', x, y + 0.0015, z]);
      L.push([0.07 * k, 0.022, 0.022 * k, wl, x, y + 0.011, z - 0.02 * k * sx], [0.078 * k, 0.008, 0.028 * k, rf, x, y + 0.026, z - 0.02 * k * sx]);
      for (const s of [-1, 1]) L.push([0.017 * k, 0.017, 0.04 * k, wl, x + s * 0.028 * k, y + 0.0085, z + 0.008 * k * sx], [0.022 * k, 0.007, 0.044 * k, rf, x + s * 0.028 * k, y + 0.02, z + 0.008 * k * sx]);
      if (rnd(0, 1) < 0.5) L.push([0.008, 0.03, 0.008, '#3e6b3a', x + 0.05 * k, y + 0.015, z + 0.03 * k], [0.026, 0.022, 0.026, '#4f8a45', x + 0.05 * k, y + 0.036, z + 0.03 * k]);       // 院子旁的大樹
      n++; }
    let g = 0;
    for (let i = 0; i < 9000 && g < 28; i++) {       // 溫室：一排排白色的塑膠布溫室
      const x = rnd(-1.5, W + 3), z = rnd(-1.5, D + 2.5); if (!okSpot(x, z, 0.05)) continue; const y = heightAt(x, z), m = 3 + Math.floor(rnd(0, 4));
      for (let j = 0; j < m; j++) L.push([0.085, 0.013, 0.018, j % 2 ? '#e9f1ee' : '#dfeae6', x, y + 0.0065, z + j * 0.023], [0.085, 0.003, 0.008, '#f7fbfa', x, y + 0.0145, z + j * 0.023]);
      g++; }
    let t = 0;
    for (let i = 0; i < 9000 && t < 14; i++) {       // 小廟：紅牆、橘色燕尾屋脊，前面一小塊廣場
      const x = rnd(-1.5, W + 3), z = rnd(-1.5, D + 2.5); if (!okSpot(x, z, 0.12)) continue; const y = heightAt(x, z);
      L.push([0.06, 0.003, 0.07, '#d8cdb6', x, y + 0.0015, z + 0.01], [0.042, 0.022, 0.03, '#c23b2c', x, y + 0.011, z - 0.006], [0.05, 0.006, 0.036, '#e2892b', x, y + 0.025, z - 0.006], [0.034, 0.008, 0.026, '#c23b2c', x, y + 0.032, z - 0.006], [0.042, 0.005, 0.03, '#e2892b', x, y + 0.038, z - 0.006], [0.046, 0.004, 0.004, '#2f8f6a', x, y + 0.042, z - 0.006], [0.006, 0.014, 0.006, '#7a5a3a', x + 0.02, y + 0.007, z + 0.03]);
      t++; }
    // 道路沿線：公車亭、便利商店、加油站（只在郊外的路邊，一點一點）
    let st = 0;
    for (const p of RP) { if (st >= 26 || rnd(0, 1) > 0.09) continue; const x = p[0] + rnd(-1, 1) * 0.14, z = p[1] + (rnd(0, 1) < 0.5 ? -1 : 1) * 0.15, y = heightAt(x, z); if (y < 0.006 || y > 0.12 || urbAt2(x, z) > 0.2 || riverSide(x, z, 0.04)) continue; const [d, ht] = nearHex(x, z); if (ht === 'town' || ht === 'city' || ht === 'port' || d < 0.3) continue;
      const k = rnd(0, 3);
      if (k < 1) L.push([0.03, 0.016, 0.026, '#f4f4f0', x, y + 0.008, z], [0.032, 0.004, 0.028, '#2e8f4e', x, y + 0.0165, z], [0.032, 0.003, 0.002, '#e8562a', x, y + 0.013, z + 0.0135], [0.032, 0.0015, 0.002, '#2a7fc8', x, y + 0.011, z + 0.0135]);       // 便利商店
      else if (k < 2) L.push([0.05, 0.002, 0.034, '#7b7f84', x, y + 0.001, z], [0.04, 0.004, 0.026, '#f2f2ee', x, y + 0.02, z], [0.04, 0.003, 0.026, '#2f6fbd', x, y + 0.0235, z], [0.004, 0.018, 0.004, '#d8d8d4', x - 0.015, y + 0.009, z], [0.004, 0.018, 0.004, '#d8d8d4', x + 0.015, y + 0.009, z], [0.005, 0.007, 0.004, '#d63a2e', x - 0.006, y + 0.0035, z], [0.005, 0.007, 0.004, '#d63a2e', x + 0.006, y + 0.0035, z], [0.004, 0.034, 0.004, '#9aa0a6', x + 0.03, y + 0.017, z + 0.014], [0.014, 0.014, 0.003, '#f2c230', x + 0.03, y + 0.036, z + 0.014]);       // 加油站
      else L.push([0.026, 0.002, 0.008, '#b8b6ae', x, y + 0.012, z], [0.002, 0.012, 0.002, '#6a6e72', x - 0.011, y + 0.006, z], [0.002, 0.012, 0.002, '#6a6e72', x + 0.011, y + 0.006, z], [0.02, 0.008, 0.0015, '#2a7fc8', x, y + 0.006, z - 0.003]);       // 公車亭
      st++; }
    if (L.length) { const m = merged(L); m.userData.tree = 1; scene.add(m); }
    // 海邊的風力發電機：白色塔柱、三片會轉的葉片
    const TW = LAM(0xf4f6f6); let wt = 0;
    const r61 = (MAP.roadlines[0] || { pts: [] }).pts.map(p => [p[0] / 100, p[1] / 100]);
    for (let i = 4; i < r61.length - 2 && wt < 8; i += 5) { const [ax, az] = r61[i], [bx, bz] = r61[i + 1], L2 = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L2, nz = (bx - ax) / L2;
      let best = null; for (const sg of [1, -1]) for (const off of [0.22, 0.3]) { const x = ax + nx * off * sg, z = az + nz * off * sg, y = heightAt(x, z); if (y > 0.003 && y < 0.05 && (!best || y < best[2])) best = [x, z, y]; }
      if (!best || urbAt2(best[0], best[1]) > 0.2) continue; const [x, z, y] = best; if (nearHex(x, z)[0] < 0.28) continue;
      const gp = new T.Group(); gp.position.set(x, y, z); gp.userData.tree = 1; scene.add(gp);
      const tw = new T.Mesh(new T.CylinderGeometry(0.006, 0.012, 0.42, 8), TW); tw.position.y = 0.21; tw.castShadow = true; gp.add(tw);
      const nc = new T.Mesh(BOX, TW); nc.scale.set(0.034, 0.014, 0.016); nc.position.set(0.006, 0.425, 0); gp.add(nc);
      const hub = new T.Group(); hub.position.set(-0.013, 0.425, 0); gp.add(hub); gp.rotation.y = 0.9 + rnd(-0.2, 0.2);
      for (let b = 0; b < 3; b++) { const bl = new T.Mesh(BOX, TW); bl.scale.set(0.003, 0.17, 0.012); bl.position.y = 0.085; const arm = new T.Group(); arm.rotation.x = b * Math.PI * 2 / 3; arm.add(bl); hub.add(arm); }
      spin.push({ g: hub, v: rnd(0.9, 1.4), a: rnd(0, 6) }); wt++; }
  }
  // 藍軍的海馬士發射陣地（造景，不是棋子）：放在關渡平原東緣、最東邊那排六角格的外面（沒有單位站得到），藍軍的多管火箭從這裡打出去
  let HIM = MD.himars ? { x: W - 0.2, z: 7.22 } : null;
  if (HIM) { const g = new T.Group(); if (asset(g, 'himars', { size: 0.52, rot: -Math.PI / 2 + 0.55, tint: 0x6f7d52, low: 0.075 })) { HIM.y = heightAt(HIM.x, HIM.z); g.position.set(HIM.x, HIM.y, HIM.z); scene.add(g); } else HIM = null; }
  // 外海的船（裝飾用，不是棋子）：兩艘船塢登陸艦靠近灘頭，四艘巡防艦在外圍警戒，幾艘登陸艇正往灘頭開。
  // 船身是「船形輪廓往上拉高」：尖艦艏、往外飄的舷側、內收的艦艉；上層結構用上窄下寬的梯形塊。每艘船最後合成一個物件，畫起來才快
  {
    const HG = 0x8796a6, HG2 = 0xa9b8c6, HG3 = 0x97a6b5, DK = 0x566069, DK2 = 0x434b54, BK = 0x22262a, GLS = 0x16222e, RAD = 0x3b434a, WH = 0xf1f3f4, KH = 0x55613f, KH2 = 0x66734a, RD = 0x7c2622;
    const CYG = new T.CylinderGeometry(1, 1, 1, 10), SPG = new T.SphereGeometry(1, 10, 8), RNG = new T.RingGeometry(0.72, 1, 22); RNG.rotateX(-Math.PI / 2);
    const hullGeo = (L, B, H, bow, stern, flare, rake) => {
      const s = new T.Shape(), h = B / 2, xs = -L / 2, xa = xs + L * 0.14, xb = L / 2 - bow;
      s.moveTo(xs, -h * stern); s.lineTo(xa, -h); s.lineTo(xb, -h); s.quadraticCurveTo(L / 2 - bow * 0.3, -h * 0.7, L / 2, 0); s.quadraticCurveTo(L / 2 - bow * 0.3, h * 0.7, xb, h); s.lineTo(xa, h); s.lineTo(xs, h * stern); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 9 }); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;       // 水線那一圈往內收，艦艏往後縮：舷側外飄、艦艏前傾
      for (let i = 0; i < p.count; i++) if (p.getY(i) < H * 0.5) { const x = p.getX(i); p.setZ(i, p.getZ(i) * flare); if (x > xb) p.setX(i, x - (x - xb) * rake); else if (x < xa) p.setX(i, x + (xa - x) * 0.3); }
      g.computeVertexNormals(); return g;
    };
    const taper = (tx, tz, sx) => { const g = BOX.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tx + (sx || 0)); p.setZ(i, p.getZ(i) * tz); } g.computeVertexNormals(); return g; };
    const kit = () => {
      const P = [], add = (geo, c, x, y, z, sx, sy, sz, rx, ry, rz) => { P.push([geo, c, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz))]); };
      return { P, add, b: (w, h, d, c, x, y, z, ry) => add(BOX, c, x, y, z, w, h, d, 0, ry || 0, 0), t: (w, h, d, c, x, y, z, tx, tz, sx) => add(taper(tx, tz, sx), c, x, y, z, w, h, d),
        cy: (r, len, c, x, y, z, rx, rz) => add(CYG, c, x, y, z, r, len, r, rx || 0, 0, rz || 0), sp: (rx, ry, rz, c, x, y, z) => add(SPG, c, x, y, z, rx, ry, rz) };
    };
    const NI = new Map();
    const bake = P => {
      const pos = [], nor = [], col = [], c = new T.Color(), v = new T.Vector3(), nm = new T.Matrix3();
      for (const [geo, hex, m] of P) { let g = NI.get(geo); if (!g) { g = geo.index ? geo.toNonIndexed() : geo; NI.set(geo, g); } const p = g.attributes.position, n = g.attributes.normal; c.set(hex); nm.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const m = new T.Mesh(g, SHIPM); m.castShadow = true; m.receiveShadow = true; return m;
    };
    // 船尾拖出來的白色航跡、艦艏兩側的浪
    const wakeTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'), gr = g.createLinearGradient(256, 0, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.35, 'rgba(240,250,255,.5)'); gr.addColorStop(1, 'rgba(240,250,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(256, 40); g.lineTo(0, 0); g.lineTo(0, 30); g.lineTo(200, 46); g.lineTo(200, 50); g.lineTo(0, 66); g.lineTo(0, 96); g.lineTo(256, 56); g.closePath(); g.fill();
      const g2 = g.createLinearGradient(256, 0, 60, 0); g2.addColorStop(0, 'rgba(255,255,255,.8)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = g2; g.fillRect(60, 40, 196, 16); return new T.CanvasTexture(c); })();
    const wake = (g, len, wid, x, op) => { const m = new T.Mesh(new T.PlaneGeometry(len, wid), new T.MeshBasicMaterial({ map: wakeTex, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x - len / 2, 0.012, 0); m.renderOrder = 3; g.add(m); };
    const helo = (K, x, y, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
      let q = at(0, 0); K.add(SPG, 0x56616b, q[0], y + 0.011, q[1], 0.022, 0.0105, 0.011, 0, ry, 0); q = at(0.012, 0); K.add(SPG, GLS, q[0], y + 0.0125, q[1], 0.011, 0.008, 0.0095, 0, ry, 0);
      q = at(-0.03, 0); K.add(BOX, 0x56616b, q[0], y + 0.013, q[1], 0.036, 0.004, 0.004, 0, ry, 0); q = at(-0.047, 0); K.add(BOX, 0x56616b, q[0], y + 0.019, q[1], 0.006, 0.014, 0.002, 0, ry, 0);
      K.add(CYG, BK, x, y + 0.0225, z, 0.002, 0.004, 0.002); K.add(BOX, BK, x, y + 0.025, z, 0.062, 0.001, 0.004, 0, ry + 0.5, 0); K.add(BOX, BK, x, y + 0.025, z, 0.062, 0.001, 0.004, 0, ry + 0.5 + Math.PI / 2, 0);
      for (const dz of [-0.008, 0.008]) { q = at(0.004, dz); K.add(BOX, BK, q[0], y + 0.002, q[1], 0.006, 0.004, 0.003, 0, ry, 0); } };
    // 巡防艦：艦艏主砲、垂直發射器、艦橋與封閉式桅杆、煙囪、反艦飛彈、機庫與直升機甲板
    const frigate = (withHelo) => {
      const K = kit(), { b, t, cy, sp, add } = K, L = 0.8, B = 0.088, H = 0.05, D = 0.062, y1 = D + 0.02, y2 = y1 + 0.026;
      add(hullGeo(L * 1.004, B * 1.03, 0.013, 0.22, 0.82, 0.8, 0.3), BK, 0, 0, 0, 1, 1, 1); add(hullGeo(L, B, H, 0.22, 0.82, 0.74, 0.34), HG, 0, 0.008, 0, 1, 1, 1); add(hullGeo(L * 0.985, B * 0.9, 0.004, 0.21, 0.82, 1, 0), DK, 0, 0.058, 0, 1, 1, 1);
      cy(0.0012, 0.03, BK, 0.385, D + 0.015, 0);                                                                                              // 艦艏旗杆
      cy(0.016, 0.006, HG3, 0.275, D + 0.003, 0); t(0.036, 0.02, 0.03, HG2, 0.275, D + 0.016, 0, 0.7, 0.75, 0.08); cy(0.0032, 0.055, RAD, 0.318, D + 0.021, 0, 0, -Math.PI / 2 + 0.13);   // 主砲
      b(0.052, 0.007, 0.046, DK2, 0.2, D + 0.0035, 0); for (let i = 0; i < 4; i++) for (const z of [-0.011, 0.011]) b(0.008, 0.002, 0.014, 0x7d868d, 0.182 + i * 0.012, D + 0.008, z);   // 垂直發射器
      t(0.37, 0.02, 0.076, HG2, -0.02, D + 0.01, 0, 0.97, 0.9);                                                                                // 上層結構底層
      t(0.11, 0.026, 0.07, HG2, 0.105, y1 + 0.013, 0, 0.84, 0.86, -0.06); t(0.07, 0.022, 0.064, HG2, 0.108, y2 + 0.011, 0, 0.8, 0.84, -0.08); b(0.066, 0.0075, 0.0625, GLS, 0.1045, y2 + 0.0125, 0);   // 艦橋與窗
      for (const z of [-0.027, 0.027]) b(0.022, 0.016, 0.002, RAD, 0.075, y2 + 0.01, z);                                                        // 相位陣列雷達面板
      t(0.036, 0.085, 0.036, HG3, 0.06, y2 + 0.0425, 0, 0.36, 0.36); b(0.004, 0.003, 0.074, RAD, 0.06, y2 + 0.055, 0); b(0.042, 0.013, 0.005, RAD, 0.06, y2 + 0.093, 0, 0.5); cy(0.0014, 0.04, BK, 0.06, y2 + 0.118, 0);   // 桅杆、橫桁、對空雷達
      sp(0.0075, 0.0075, 0.0075, WH, 0.092, y2 + 0.029, 0);                                                                                    // 艦橋頂的圓頂
      t(0.058, 0.05, 0.046, HG2, -0.03, y1 + 0.025, 0, 0.72, 0.8, -0.2); b(0.036, 0.005, 0.03, BK, -0.042, y1 + 0.052, 0);                         // 煙囪
      for (const s of [-1, 1]) for (const dx of [0, 0.014]) cy(0.0052, 0.044, 0x70787f, -0.105 - dx, y1 + 0.016, s * 0.012, s * (Math.PI / 2 - 0.55), 0);   // 反艦飛彈發射筒
      for (const s of [-1, 1]) { sp(0.02, 0.006, 0.0075, 0x353a3f, -0.11, y1 + 0.004, s * 0.031); b(0.003, 0.012, 0.003, RAD, -0.092, y1 + 0.006, s * 0.034); }   // 小艇與吊架
      t(0.028, 0.04, 0.028, HG3, -0.155, y1 + 0.02, 0, 0.5, 0.5); sp(0.011, 0.011, 0.011, WH, -0.155, y1 + 0.049, 0);                            // 後桅與衛星天線罩
      b(0.09, 0.022, 0.078, HG2, -0.235, y1 + 0.011, 0); b(0.002, 0.03, 0.05, DK2, -0.281, D + 0.017, 0);                                       // 機庫與機庫門
      cy(0.006, 0.008, HG3, -0.215, y1 + 0.026, 0); sp(0.007, 0.01, 0.007, WH, -0.215, y1 + 0.038, 0); cy(0.0014, 0.014, BK, -0.226, y1 + 0.036, 0, 0, Math.PI / 2 - 0.3);   // 近迫武器
      b(0.108, 0.0012, 0.076, DK2, -0.338, D + 0.0008, 0); add(RNG, WH, -0.335, D + 0.0022, 0, 0.022, 1, 0.022); b(0.1, 0.0012, 0.002, WH, -0.338, D + 0.002, 0); b(0.004, 0.0012, 0.03, WH, -0.335, D + 0.0024, 0);   // 直升機甲板
      if (withHelo) helo(K, -0.335, D + 0.002, 0, 0.25);
      cy(0.0012, 0.028, BK, -0.392, D + 0.014, 0); b(0.022, 0.012, 0.001, 0xc23a30, -0.38, D + 0.022, 0);                                         // 艦艉旗
      const g = new T.Group(); g.add(bake(K.P)); wake(g, 0.7, 0.26, -0.33, 0.6); wake(g, 0.62, 0.17, 0.4, 0.32); return g;
    };
    // 船塢登陸艦：寬船身、前段高大的上層結構、兩座封閉式桅杆、後段大片飛行甲板、艦艉塢門
    const lpd = (withHelo) => {
      if (MD.yuzhao) { const g = new T.Group(); if (asset(g, 'yuzhao', { size: 0.8, rot: -Math.PI / 2, y: -0.03, tint: 0x99a2a8 })) { wake(g, 0.6, 0.36, -0.33, 0.5); wake(g, 0.5, 0.24, 0.37, 0.25); return g; } }       // 玉昭級（071 型）外部模型：染成和其他軍艦一樣的灰色，吃水線以下沉進海裡
      const K = kit(), { b, t, cy, sp, add } = K, L = 0.76, B = 0.15, H = 0.07, D = 0.082, y1 = D + 0.062;
      add(hullGeo(L * 1.004, B * 1.02, 0.013, 0.17, 0.96, 0.9, 0.25), BK, 0, 0, 0, 1, 1, 1); add(hullGeo(L, B, H, 0.17, 0.96, 0.84, 0.3), HG, 0, 0.008, 0, 1, 1, 1); add(hullGeo(L * 0.985, B * 0.93, 0.004, 0.165, 0.96, 1, 0), DK, 0, 0.078, 0, 1, 1, 1);
      for (const s of [-1, 1]) b(0.5, 0.004, 0.002, DK2, -0.05, 0.05, s * 0.0745);                                                               // 舷側的飾條
      cy(0.0012, 0.03, BK, 0.365, D + 0.015, 0); for (const z of [-0.02, 0.02]) { b(0.02, 0.008, 0.012, DK2, 0.3, D + 0.004, z); cy(0.006, 0.01, RAD, 0.275, D + 0.005, z, Math.PI / 2); }   // 錨機
      cy(0.011, 0.008, HG3, 0.225, D + 0.004, 0); sp(0.009, 0.012, 0.009, WH, 0.225, D + 0.018, 0);                                              // 艦艏近迫武器
      t(0.25, 0.062, 0.14, HG2, 0.035, D + 0.031, 0, 0.9, 0.86, -0.02); for (const h of [0.02, 0.042]) b(0.2, 0.005, 0.14 * (1 - 0.14 * h / 0.062) + 0.003, GLS, 0.03, D + h, 0);   // 上層結構與兩排舷窗
      t(0.085, 0.026, 0.118, HG2, 0.1, y1 + 0.013, 0, 0.8, 0.84, -0.08); b(0.08, 0.008, 0.112, GLS, 0.0965, y1 + 0.0145, 0);                         // 艦橋
      for (const [x, h, dome] of [[0.055, 0.085, 0], [-0.045, 0.07, 1]]) { t(0.042, h, 0.042, HG3, x, y1 + h / 2, 0, 0.42, 0.42); for (const z of [-0.016, 0.016]) b(0.016, 0.016, 0.002, RAD, x, y1 + h * 0.45, z);
        if (dome) sp(0.012, 0.012, 0.012, WH, x, y1 + h + 0.008, 0); else { b(0.044, 0.014, 0.005, RAD, x, y1 + h + 0.008, 0, 0.4); cy(0.0014, 0.04, BK, x, y1 + h + 0.03, 0); } }   // 兩座封閉式桅杆
      for (const [x, z] of [[0.005, 0.038], [-0.02, -0.038]]) { t(0.034, 0.036, 0.028, HG2, x, y1 + 0.018, z, 0.75, 0.8, -0.15); b(0.022, 0.005, 0.018, BK, x - 0.004, y1 + 0.038, z); }   // 左右錯開的煙囪
      for (const s of [-1, 1]) { sp(0.024, 0.008, 0.009, 0x353a3f, -0.02, D + 0.03, s * 0.073); b(0.004, 0.016, 0.004, RAD, 0.006, D + 0.034, s * 0.072); b(0.004, 0.016, 0.004, RAD, -0.046, D + 0.034, s * 0.072); }   // 舷側小艇
      cy(0.005, 0.04, RAD, -0.093, D + 0.02, 0.06); add(BOX, 0xd6a21e, -0.112, D + 0.05, 0.06, 0.05, 0.005, 0.006, 0, 0, 0.5);                // 吊車
      b(0.275, 0.0012, 0.136, DK2, -0.235, D + 0.0008, 0); for (const x of [-0.175, -0.295]) { add(RNG, WH, x, D + 0.0022, 0, 0.03, 1, 0.03); b(0.004, 0.0012, 0.04, WH, x, D + 0.0024, 0); }
      for (let i = 0; i < 6; i++) b(0.026, 0.0012, 0.0025, WH, -0.115 - i * 0.045, D + 0.002, 0); for (const s of [-1, 1]) b(0.27, 0.0012, 0.002, 0xe6c64a, -0.235, D + 0.002, s * 0.064);   // 飛行甲板標線
      if (withHelo) { helo(K, -0.175, D + 0.002, 0, 0.2); helo(K, -0.295, D + 0.002, 0.01, -0.35); } else helo(K, -0.295, D + 0.002, 0, 0.15);
      b(0.004, 0.046, 0.1, 0x15181b, -0.371, 0.038, 0); b(0.006, 0.006, 0.112, HG3, -0.372, 0.064, 0);                                            // 艦艉塢門
      cy(0.0012, 0.028, BK, -0.368, D + 0.014, 0.06); b(0.022, 0.012, 0.001, 0xc23a30, -0.356, D + 0.022, 0.06);
      const g = new T.Group(); g.add(bake(K.P)); wake(g, 0.6, 0.36, -0.33, 0.5); wake(g, 0.5, 0.24, 0.37, 0.25); return g;
    };
    // 登陸艇：方頭、艇艏跳板、中間載著兩輛車、艇艉駕駛台
    const lcu = () => {
      const K = kit(), { b, t, add } = K, L = 0.17, B = 0.058;
      add(hullGeo(L, B, 0.02, 0.02, 1, 0.88, 0.5), 0x7f878d, 0, 0, 0, 1, 1, 1); b(0.118, 0.002, 0.044, DK2, 0.012, 0.0205, 0); for (const s of [-1, 1]) b(0.122, 0.012, 0.004, 0x8b9399, 0.012, 0.026, s * 0.026);
      add(BOX, 0x6c747a, 0.082, 0.03, 0, 0.004, 0.024, 0.046, 0, 0, -0.5); t(0.032, 0.022, 0.05, HG2, -0.062, 0.031, 0, 0.85, 0.9); b(0.029, 0.006, 0.047, GLS, -0.061, 0.035, 0); b(0.002, 0.02, 0.002, BK, -0.07, 0.052, 0.012);
      for (const [x, c] of [[0.045, KH], [0.0, KH2]]) { b(0.034, 0.011, 0.02, c, x, 0.027, 0); t(0.014, 0.007, 0.013, c, x - 0.003, 0.036, 0, 0.8, 0.8); add(CYG, BK, x + 0.012, 0.037, 0, 0.0012, 0.02, 0.0012, 0, 0, -Math.PI / 2); }
      const g = new T.Group(); g.add(bake(K.P)); wake(g, 0.2, 0.1, -0.07, 0.55); return g;
    };
    const put = (g, x, z, rot, k) => { g.position.set(x, 0.006, z); g.rotation.y = rot; g.scale.setScalar(k || 1); g.userData.ship = 1; scene.add(g); ships.push({ g, ph: ships.length * 1.7, k: (k || 1) > 1.1 ? 1.6 : 1 }); };
    const beach = hexXZ('1,7'), amph = [['0,5', 0.75, true], ['1,5', 0.6, false]];
    for (const [k, rot, h] of amph) { const [x, z] = hexXZ(k); put(lpd(h), x, z, rot, 1.05); }
    [['0,3', 0.5, true], ['2,2', 0.25, false], ['1,1', 0.1, true], ['4,1', -0.2, false]].forEach(([k, rot, h]) => { const [x, z] = hexXZ(k); put(frigate(h), x, z, rot, 1); });
    for (const [k, f, off] of [['0,5', 0.5, -0.16], ['0,5', 0.78, 0.1], ['1,5', 0.45, 0.2], ['1,5', 0.72, -0.05], ['1,5', 0.3, -0.22]]) {
      const [sx, sz] = hexXZ(k), dx = beach[0] - sx, dz = beach[1] - sz, n = Math.hypot(dx, dz), x = sx + dx * f - dz / n * off, z = sz + dz * f + dx / n * off;
      if (heightAt(x, z) < 0.004) put(lcu(), x, z, Math.atan2(-dz, dx), 1.15); }
  }

  // ---------- 外部立體模型（公開素材，已減面；顏色存在頂點上，可以整個染成陣營色） ----------
  function assetGeo(name, tint, low, hi, ex) {       // ex：額外上色——trk [外側多寬, 多前面, 多高] 以內塗成履帶深色（車身沿 z 軸的模型）；whl [外側多寬, 多高] 塗成輪胎深色（車身沿 x 軸的模型）；bz 以前（推土鏟）塗成 bc 的顏色
    const key = [name, tint, low, hi, ex ? JSON.stringify(ex) : ''].join('|'); if (geoCache[key] !== undefined) return geoCache[key];
    const o = MD[name]; if (!o) return (geoCache[key] = null);
    const b = s => { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
    const p = new Int16Array(b(o.p).buffer), c = b(o.c), ib = b(o.i), idx = o.w === 4 ? new Uint32Array(ib.buffer) : new Uint16Array(ib.buffer);
    const pf = new Float32Array(p.length), cf = new Float32Array(c.length), tc = tint != null ? new T.Color(tint) : null, th = hi != null ? new T.Color(hi) : null; let exc = null;
    for (let k = 0; k < p.length; k++) pf[k] = p[k] / 30000;
    for (let v = 0; v < c.length / 3; v++) {
      let r = c[v * 3] / 255, g = c[v * 3 + 1] / 255, bl = c[v * 3 + 2] / 255;
      if (tc) { const l = Math.min(1.12, 0.66 + 0.75 * (0.3 * r + 0.59 * g + 0.11 * bl)), y = pf[v * 3 + 1], use = th && y > o.dim[1] * 0.62 ? th : tc; r = use.r * l; g = use.g * l; bl = use.b * l; if (low && y < low) { r = 0.17; g = 0.18; bl = 0.17; }
        if (ex) { const x = pf[v * 3], z = pf[v * 3 + 2]; if (ex.bz != null && z > ex.bz) { const bc = exc || (exc = new T.Color(ex.bc)); r = bc.r * l; g = bc.g * l; bl = bc.b * l; } else if ((ex.trk && Math.abs(x) > ex.trk[0] && z < ex.trk[1] && y < ex.trk[2]) || (ex.whl && Math.abs(z) > ex.whl[0] && y < ex.whl[1])) { r = 0.17; g = 0.18; bl = 0.17; } } }
      cf[v * 3] = r; cf[v * 3 + 1] = g; cf[v * 3 + 2] = bl;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pf, 3)); g.setAttribute('color', new T.BufferAttribute(cf, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeVertexNormals();
    return (geoCache[key] = g);
  }
  function asset(parent, name, o) {       // o：size 大小、rot 轉向、tint 陣營色、low 低於這個高度塗成履帶的深色、hi 上半部用的顏色
    const g = assetGeo(name, o.tint, o.low, o.hi, o.ex); if (!g) return null;
    const m = new T.Mesh(g, VCOL); m.scale.setScalar(o.size || 1); m.rotation.y = o.rot || 0; m.position.set(o.x || 0, o.y || 0, o.z || 0); m.castShadow = true; parent.add(m); return m;
  }

  // ---------- 部隊模型 ----------
  function cyl(g, r, len, c, x, y, z, axis) { const m = new T.Mesh(CYL, LAM(c)); m.scale.set(r, len, r); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
  function soldier(g, c, x, z, rot) {     // 小兵：腿、身體、背包、手臂、頭、鋼盔、步槍
    const s = new T.Group(); s.position.set(x, 0.05, z); s.rotation.y = rot || 0; g.add(s);
    if (asset(s, 'inf', { size: 0.135, tint: c.main })) { const r = box(s, 0.09, 0.009, 0.009, DARK, 0.024, 0.082, 0.004); r.rotation.z = 0.55; r.rotation.y = 0.25; return s; }       // 外部步兵模型，整個染成陣營色，再加一把步槍
    box(s, 0.018, 0.06, 0.02, c.dark, 0, 0.03, -0.013); box(s, 0.018, 0.06, 0.02, c.dark, 0, 0.03, 0.013);
    box(s, 0.034, 0.065, 0.05, c.main, 0, 0.093, 0); box(s, 0.022, 0.05, 0.036, c.dark, -0.028, 0.098, 0);
    box(s, 0.016, 0.05, 0.014, c.dark, 0.006, 0.095, -0.033); box(s, 0.016, 0.05, 0.014, c.dark, 0.006, 0.095, 0.033);
    const h = new T.Mesh(HEAD, LAM(0xd9b08c)); h.position.set(0, 0.145, 0); h.castShadow = true; s.add(h);
    const k = new T.Mesh(HELM, LAM(c.dark)); k.position.set(0, 0.146, 0); k.castShadow = true; s.add(k);
    const r = box(s, 0.085, 0.01, 0.01, DARK, 0.035, 0.105, 0.022); r.rotation.z = 0.35; return s;
  }
  function tracks(g, len, wz, k) { for (const z of [-wz, wz]) { box(g, len, 0.045 * k, 0.05 * k, DARK, 0, 0.073 * k, z); for (let i = 0; i < 5; i++) cyl(g, 0.024 * k, 0.052 * k, STEEL, -len / 2 + len * (i + 0.5) / 5, 0.07 * k, z, 'z'); box(g, len * 0.96, 0.014 * k, 0.06 * k, 0x3a3d3a, 0, 0.102 * k, z); } }
  function tank(g, c, k) {                  // 戰車：履帶、路輪、傾斜前裝甲、砲塔、砲管、車長艙蓋、天線
    tracks(g, 0.36 * k, 0.085 * k, k);
    box(g, 0.34 * k, 0.05 * k, 0.13 * k, c.main, 0, 0.115 * k, 0); const gl = box(g, 0.1 * k, 0.012 * k, 0.13 * k, c.lite, 0.165 * k, 0.118 * k, 0); gl.rotation.z = -0.5;
    box(g, 0.08 * k, 0.03 * k, 0.11 * k, c.dark, -0.14 * k, 0.15 * k, 0);
    const t = new T.Group(); t.position.set(0.01 * k, 0.14 * k, 0); t.rotation.y = 0.18; g.add(t);
    box(t, 0.17 * k, 0.05 * k, 0.125 * k, c.main, 0, 0.03 * k, 0); box(t, 0.07 * k, 0.04 * k, 0.1 * k, c.dark, -0.11 * k, 0.03 * k, 0); box(t, 0.04 * k, 0.04 * k, 0.06 * k, c.dark, 0.095 * k, 0.03 * k, 0);
    cyl(t, 0.011 * k, 0.26 * k, STEEL, 0.24 * k, 0.032 * k, 0, 'x'); cyl(t, 0.016 * k, 0.03 * k, DARK, 0.36 * k, 0.032 * k, 0, 'x');
    cyl(t, 0.026 * k, 0.014 * k, c.dark, -0.02 * k, 0.062 * k, 0.03 * k); cyl(t, 0.004, 0.012, DARK, -0.02 * k, 0.075 * k, 0.03 * k); box(t, 0.004, 0.14 * k, 0.004, DARK, -0.07 * k, 0.12 * k, -0.045 * k);
  }
  function wheels(g, xs, wz, r) { for (const x of xs) for (const z of [-wz, wz]) { cyl(g, r, 0.035, DARK, x, r + 0.05, z, 'z'); cyl(g, r * 0.5, 0.038, STEEL, x, r + 0.05, z, 'z'); } }
  function model(u) {
    const g = new T.Group(), c = SIDE[u.side], t = u.type;
    // 底座：一片薄薄的陣營色圓盤（原本是厚厚的米色底座加色邊，會搶走模型的注意力）
    const rim = new T.Mesh(CYL, new T.MeshLambertMaterial({ color: c.main, transparent: true, opacity: 0.6 })); rim.scale.set(0.36, 0.012, 0.36); rim.position.y = 0.006; rim.receiveShadow = true; g.add(rim); g.userData.rim = rim;
    const m = new T.Group(); g.add(m); m.rotation.y = u.side === 'red' ? -0.5 : Math.PI + 0.5; m.scale.setScalar(1.42); m.position.y = -0.058;
    g.userData.m = m; g.userData.ry = m.rotation.y; g.userData.ph = Math.random() * 6.28;
    if (t === 'arm' && u.side === 'blue' && asset(m, 'm60', { size: 0.5, rot: Math.PI / 2, tint: c.main, hi: c.lite, low: 0.105, y: 0.05, x: -0.05 })) { /* 守方戰車：M60 */ }
    else if (t === 'arm' && u.side === 'red' && asset(m, 'ztz', { size: 0.5, rot: Math.PI / 2, tint: c.main, low: 0.075, y: 0.05, x: -0.05 })) { /* 攻擊軍戰車：ZTZ-99A */ }
    else if (t === 'heavy' && u.side === 'red' && asset(m, 'ztz', { size: 0.56, rot: Math.PI / 2, tint: c.dark, hi: c.main, low: 0.075, y: 0.05, x: -0.05 })) { box(m, 0.2, 0.012, 0.012, c.lite, -0.02, 0.2, 0.07); box(m, 0.2, 0.012, 0.012, c.lite, -0.02, 0.2, -0.07); }
    else if (t === 'arm') tank(m, c, 0.92);
    else if (t === 'heavy') { tank(m, c, 1.02); box(m, 0.2, 0.012, 0.012, c.lite, 0, 0.13, 0.068); box(m, 0.2, 0.012, 0.012, c.lite, 0, 0.13, -0.068); }
    else if (t === 'mech' && asset(m, 'boxer', { size: 0.41, tint: c.main, y: 0.05, ex: { whl: [0.125, 0.2] } })) { /* 機步營：八輪甲車（外部模型，染成陣營色，輪胎深色） */ }
    else if (t === 'mech') {            // 沒有模型時的備用畫法：八輪、斜車頭、小砲塔
      wheels(m, [-0.12, -0.04, 0.04, 0.12], 0.075, 0.03); box(m, 0.33, 0.07, 0.12, c.main, 0, 0.135, 0); const f = box(m, 0.09, 0.012, 0.12, c.lite, 0.165, 0.14, 0); f.rotation.z = -0.6;
      box(m, 0.2, 0.02, 0.1, c.dark, -0.04, 0.178, 0); box(m, 0.07, 0.04, 0.07, c.dark, 0.03, 0.205, 0); cyl(m, 0.006, 0.14, STEEL, 0.12, 0.21, 0, 'x'); box(m, 0.02, 0.03, 0.08, DARK, -0.17, 0.13, 0);
    } else if (t === 'mar') {           // 陸戰營：兩棲突擊車（外部模型，染成陣營色），車後插一面黃色的錨旗
      if (asset(m, 'lvtp', { size: 0.4, tint: c.main, low: 0.1, y: 0.05, x: -0.01 })) { box(m, 0.006, 0.14, 0.006, DARK, -0.15, 0.27, 0.05); box(m, 0.07, 0.045, 0.004, 0xf2c230, -0.113, 0.318, 0.05); box(m, 0.004, 0.03, 0.005, 0x1d3f6e, -0.113, 0.318, 0.052); box(m, 0.022, 0.004, 0.005, 0x1d3f6e, -0.113, 0.311, 0.052); }
      else {
      tracks(m, 0.3, 0.08, 0.95); box(m, 0.34, 0.1, 0.14, c.main, -0.01, 0.15, 0); const bow = box(m, 0.11, 0.1, 0.14, c.main, 0.17, 0.165, 0); bow.rotation.z = 0.55; const pl = box(m, 0.1, 0.008, 0.15, c.lite, 0.215, 0.175, 0); pl.rotation.z = 0.95;
      box(m, 0.3, 0.012, 0.12, c.dark, -0.02, 0.206, 0); box(m, 0.07, 0.04, 0.07, c.dark, 0.05, 0.23, 0.02); cyl(m, 0.006, 0.1, STEEL, 0.12, 0.235, 0.02, 'x'); box(m, 0.05, 0.02, 0.05, c.lite, -0.07, 0.22, -0.03);
      box(m, 0.006, 0.16, 0.006, DARK, -0.16, 0.28, 0.05); box(m, 0.07, 0.045, 0.004, 0xf2c230, -0.123, 0.335, 0.05); box(m, 0.004, 0.03, 0.005, 0x1d3f6e, -0.123, 0.335, 0.052); box(m, 0.022, 0.004, 0.005, 0x1d3f6e, -0.123, 0.328, 0.052);
      }
    } else if (t === 'sof') {           // 特戰營：一架墨綠色的雙旋翼運輸直升機（外部模型，旋翼另外做成會轉的），旁邊三個兵
      const h = new T.Group(); h.position.set(-0.04, 0.05, -0.07); h.rotation.y = 0.3; m.add(h); const HS = 0.36, md = MD.ch47;
      const rope = new T.Group(); rope.visible = false; box(rope, 0.004, 1, 0.004, 0x2a2a2a, 0.07, -0.5, 0.035); box(rope, 0.004, 1, 0.004, 0x2a2a2a, 0.07, -0.5, -0.035); h.add(rope); g.userData.heli = h; g.userData.rope = rope;
      if (md && asset(h, 'ch47', { size: HS, rot: Math.PI, tint: 0x2e4a2a })) {
        (md.hubs || []).forEach((hb, k) => { const r = new T.Group(); r.position.set(-hb[0] * HS, hb[1] * HS + 0.004, -hb[2] * HS); h.add(r); const R = 0.52 * HS;
          cyl(r, 0.008, 0.012, DARK, 0, 0, 0); for (let b = 0; b < 3; b++) { const bl = new T.Group(); bl.rotation.y = b * Math.PI * 2 / 3 + k * Math.PI / 3; r.add(bl); box(bl, R, 0.003, 0.014, 0x23282c, R / 2, 0.004, 0); box(bl, R * 0.12, 0.0032, 0.0142, 0xe0a030, R * 0.94, 0.004, 0); }
          const disc = new T.Mesh(new T.CylinderGeometry(R, R, 0.002, 24), new T.MeshBasicMaterial({ color: 0x20262c, transparent: true, opacity: 0.12, depthWrite: false })); disc.position.y = 0.004; r.add(disc);
          spin.push({ g: r, v: k ? -9 : 9, a: k * 1.0, ax: 'y', unit: 1, gone: 0 }); });
      } else {
      h.position.set(-0.07, 0.07, -0.05);
      const body = new T.Mesh(new T.SphereGeometry(0.06, 14, 10), LAM(c.main)); body.scale.set(1.5, 0.95, 0.9); body.position.y = 0.09; body.castShadow = true; h.add(body);
      const nose = new T.Mesh(new T.SphereGeometry(0.045, 12, 8), LAM(0x243240)); nose.scale.set(1.1, 0.8, 0.85); nose.position.set(0.055, 0.095, 0); h.add(nose);
      box(h, 0.17, 0.018, 0.018, c.dark, -0.15, 0.105, 0); box(h, 0.012, 0.05, 0.006, c.dark, -0.23, 0.13, 0); box(h, 0.004, 0.05, 0.004, DARK, -0.232, 0.13, 0.008).rotation.x = 0.6;
      cyl(h, 0.006, 0.03, DARK, 0, 0.16, 0); const rot = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.003, 20), new T.MeshLambertMaterial({ color: 0x20262c, transparent: true, opacity: 0.35 })); rot.position.y = 0.178; h.add(rot);
      box(h, 0.3, 0.004, 0.014, DARK, 0, 0.18, 0); box(h, 0.014, 0.004, 0.3, DARK, 0, 0.18, 0);
      for (const z of [-0.045, 0.045]) { box(h, 0.14, 0.006, 0.006, DARK, 0, 0.012, z); box(h, 0.005, 0.03, 0.005, DARK, 0.04, 0.03, z); box(h, 0.005, 0.03, 0.005, DARK, -0.04, 0.03, z); }
      }
      g.userData.men = [soldier(m, c, 0.15, 0.1, 0), soldier(m, c, 0.13, -0.08, 0.2), soldier(m, c, 0.05, 0.17, -0.2)];
    } else if (t === 'eng' && asset(m, 'dozer', { size: 0.36, rot: Math.PI / 2, tint: c.main, y: 0.05, ex: { trk: [0.185, 0.29, 0.27], bz: 0.29, bc: 0xe8b530 } })) {       // 工兵：推土機（外部模型，車身染成陣營色、推土鏟黃色、履帶深色）
    } else if (t === 'eng') {           // 沒有模型時的備用畫法：履帶底盤、推土鏟、挖斗手臂
      tracks(m, 0.28, 0.075, 0.9); box(m, 0.24, 0.06, 0.12, c.main, -0.01, 0.125, 0); box(m, 0.09, 0.06, 0.09, c.dark, -0.06, 0.185, 0);
      box(m, 0.025, 0.09, 0.2, 0xe8b530, 0.19, 0.09, 0); box(m, 0.06, 0.014, 0.014, DARK, 0.15, 0.1, 0.06); box(m, 0.06, 0.014, 0.014, DARK, 0.15, 0.1, -0.06);
      const a1 = box(m, 0.16, 0.018, 0.018, 0xe8b530, 0.04, 0.24, 0); a1.rotation.z = 0.6; const a2 = box(m, 0.1, 0.016, 0.016, 0xe8b530, 0.135, 0.25, 0); a2.rotation.z = -0.9; box(m, 0.035, 0.03, 0.04, DARK, 0.165, 0.2, 0);
    } else if (t === 'lav') {           // 空降輕裝甲營：小一號的裝甲車，旁邊是收攏的降落傘
      if (!asset(m, 'zbd97', { size: 0.4, rot: -Math.PI / 2, tint: c.lite, y: 0.05, x: -0.02, ex: { trk: [0.16, 9, 0.17] } }) && !asset(m, 'ztz', { size: 0.4, rot: Math.PI / 2, tint: c.lite, low: 0.06, y: 0.05, x: -0.04 })) tank(m, c, 0.75);
      const cp = new T.Mesh(new T.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), LAM(c.main)); cp.scale.set(1.1, 0.36, 0.8); cp.position.set(-0.12, 0.05, 0.17); cp.castShadow = true; m.add(cp);
    } else if (t === 'air') {           // 空降營：四個傘兵、落地後收攏的降落傘、空投補給箱
      soldier(m, c, 0.1, -0.04, 0); soldier(m, c, 0.02, 0.09, -0.2); soldier(m, c, 0.0, -0.13, 0.2); soldier(m, c, -0.1, 0.02, 0.1);
      const cp = new T.Mesh(new T.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), LAM(c.main)); cp.scale.set(1.15, 0.38, 0.85); cp.position.set(-0.1, 0.05, 0.16); cp.rotation.z = 0.25; cp.castShadow = true; m.add(cp);
      const cp2 = new T.Mesh(new T.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), LAM(c.lite)); cp2.scale.set(0.8, 0.3, 0.7); cp2.position.set(0.12, 0.05, 0.17); cp2.castShadow = true; m.add(cp2);
      box(m, 0.07, 0.055, 0.07, 0x5a6b45, -0.14, 0.078, -0.12); box(m, 0.074, 0.008, 0.02, 0xd9d4c6, -0.14, 0.108, -0.12); box(m, 0.02, 0.008, 0.074, 0xd9d4c6, -0.14, 0.108, -0.12);
    } else if (t === 'amph') {          // 兩棲裝甲營：ZBD-97 步兵戰車（外部模型，染成陣營色），車尾一面白色波浪旗
      if (!asset(m, 'zbd97', { size: 0.45, rot: -Math.PI / 2, tint: c.main, y: 0.05, ex: { trk: [0.16, 9, 0.17] } }) && !asset(m, 'lvtp', { size: 0.37, tint: c.main, low: 0.1, y: 0.05, x: -0.01 })) tank(m, c, 0.8);
      box(m, 0.006, 0.14, 0.006, DARK, -0.2, 0.26, 0.06); box(m, 0.07, 0.04, 0.004, 0xffffff, -0.163, 0.31, 0.06); box(m, 0.07, 0.01, 0.005, 0x2f7fd0, -0.163, 0.303, 0.06);
    } else if (t === 'art') {           // 砲兵營：M109 自走砲（外部模型，砲管抬高三十度，染成陣營色），旁邊兩個砲手
      if (!asset(m, 'm109', { size: 0.47, tint: c.main, low: 0.1, y: 0.05, x: 0.025 })) {
      tracks(m, 0.3, 0.08, 0.95); box(m, 0.34, 0.07, 0.15, c.main, 0, 0.145, 0); box(m, 0.17, 0.085, 0.14, c.dark, -0.07, 0.222, 0); box(m, 0.05, 0.03, 0.06, c.lite, -0.1, 0.28, 0.02);
      { const br = cyl(m, 0.013, 0.34, STEEL, 0.13, 0.3, 0, 'x'); br.rotation.z = Math.PI / 2 - 0.42; const mz = cyl(m, 0.02, 0.04, DARK, 0.27, 0.362, 0, 'x'); mz.rotation.z = Math.PI / 2 - 0.42; }
      }
      soldier(m, c, -0.02, 0.17, -0.3); soldier(m, c, -0.14, -0.16, 0.3);
    } else if (t === 'res') {           // 後備營：兩個兵、一頂小帳篷和補給箱（臨時動員，人不多）
      soldier(m, c, 0.08, -0.05, 0); soldier(m, c, -0.01, 0.09, -0.25);
      { const tent = new T.Mesh(new T.ConeGeometry(0.075, 0.09, 4), LAM(0x8a8f63)); tent.position.set(-0.11, 0.095, -0.07); tent.rotation.y = Math.PI / 4; tent.castShadow = true; m.add(tent); }
      box(m, 0.05, 0.035, 0.04, 0x9a7b4f, -0.1, 0.068, 0.1);
    } else if (t === 'gar') {           // 守備營：沙包工事、機槍、三個兵
      for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) box(m, 0.045, 0.035, 0.058, r ? 0xcbb98c : 0xb9a57a, 0.14 - Math.abs(i) * 0.022, 0.068 + r * 0.035, i * 0.06 + (r ? 0.015 : 0));
      box(m, 0.11, 0.01, 0.01, DARK, 0.15, 0.15, 0); soldier(m, c, 0.05, 0, 0); soldier(m, c, 0.0, -0.1, 0.25); soldier(m, c, 0.0, 0.1, -0.25);
    } else {                            // 步兵營：五個兵成楔形，帶一面隊旗
      soldier(m, c, 0.12, 0, 0); soldier(m, c, 0.03, -0.085, 0.1); soldier(m, c, 0.03, 0.085, -0.1); soldier(m, c, -0.07, -0.15, 0.15); soldier(m, c, -0.07, 0.15, -0.15);
      box(m, 0.008, 0.24, 0.008, DARK, -0.08, 0.17, 0); box(m, 0.1, 0.06, 0.005, c.main, -0.03, 0.26, 0); box(m, 0.1, 0.012, 0.006, 0xffffff, -0.03, 0.26, 0);
    }
    return g;
  }
  const texCache = {};
  function tagTex(u) {       // 浮在模型上方的小牌子：兵種字、兵力圓點、暴露標記
    const key = [u.side, u.ch, u.no || '', u.str, u.max, u.exposed ? 1 : 0, u.sel ? 1 : 0, u.has ? 1 : 0, u.tgt ? 1 : 0, u.atkN || 0].join('|'); if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = 160; c.height = 170; const g = c.getContext('2d'), X = 80, Y = 104, r = 16, s = 92, x0 = X - 46, y0 = Y - 46;
    g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + s, y0, x0 + s, y0 + s, r); g.arcTo(x0 + s, y0 + s, x0, y0 + s, r); g.arcTo(x0, y0 + s, x0, y0, r); g.arcTo(x0, y0, x0 + s, y0, r); g.closePath();
    g.fillStyle = u.side === 'blue' ? '#1f5fb4' : '#c62f2b'; g.fill();
    if (u.tgt) { g.lineWidth = 20; g.strokeStyle = '#ff2a1f'; g.stroke(); }
    g.lineWidth = u.sel ? 11 : (u.has ? 9 : 5); g.strokeStyle = u.sel ? '#ffd866' : (u.has ? '#19c37d' : '#ffffff'); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 46px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (u.no) { const FT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', two = u.no.length > 1; g.font = '800 ' + (two ? 38 : 42) + 'px ' + FT; const cw = g.measureText(u.ch).width; g.font = '800 ' + (two ? 28 : 36) + 'px ' + FT; const nw = g.measureText(u.no).width, L = X - (cw + nw + 2) / 2;       // 番號：兵種字右邊接一個數字（守1、戰2、陸66）
      g.font = '800 ' + (two ? 38 : 42) + 'px ' + FT; g.fillText(u.ch, L + cw / 2, Y - 8); g.fillStyle = '#ffe838'; g.font = '800 ' + (two ? 28 : 36) + 'px ' + FT; g.fillText(u.no, L + cw + 2 + nw / 2, Y - 6); g.fillStyle = '#fff'; }
    else g.fillText(u.ch, X, Y - 8);
    for (let i = 0; i < u.max; i++) { g.beginPath(); g.arc(X - (u.max - 1) * 10 + i * 20, Y + 30, 7, 0, Math.PI * 2); g.fillStyle = i < u.str ? '#fff' : 'rgba(0,0,0,.4)'; g.fill(); }
    if (u.exposed) { g.fillStyle = '#ffd400'; g.fillRect(X - 38, 14, 76, 32); g.fillStyle = '#222'; g.font = '800 24px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText('暴露', X, 31); }
    if (u.atkN) { const bx = X + 2, by = 52, bw = 76, bh = 34;       // 這回合被我方幾個單位攻擊：右上角的紅色小牌「攻×3」
      g.beginPath(); g.moveTo(bx + 17, by); g.arcTo(bx + bw, by, bx + bw, by + bh, 17); g.arcTo(bx + bw, by + bh, bx, by + bh, 17); g.arcTo(bx, by + bh, bx, by, 17); g.arcTo(bx, by, bx + bw, by, 17); g.closePath(); g.fillStyle = '#ff2a1f'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#fff'; g.font = '800 24px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText('攻×' + u.atkN, bx + bw / 2, by + bh / 2 + 1); }
    return (texCache[key] = new T.CanvasTexture(c));
  }
  // 影子棋子：下了移動命令的單位，在目的地浮一塊半透明的小牌子（虛線框是那個單位自己的顏色）
  const ghosts = new Map(), ghostCache = {};
  function ghostTex(u) {
    const key = [u.side, u.text, u.color, u.atk ? 1 : 0, u.sel ? 1 : 0].join('|'); if (ghostCache[key]) return ghostCache[key];
    const c = document.createElement('canvas'); c.width = 176; c.height = 132; const g = c.getContext('2d'), x0 = 14, y0 = 30, w = 132, h = 88, r = 18;
    g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + w, y0, x0 + w, y0 + h, r); g.arcTo(x0 + w, y0 + h, x0, y0 + h, r); g.arcTo(x0, y0 + h, x0, y0, r); g.arcTo(x0, y0, x0 + w, y0, r); g.closePath();
    g.globalAlpha = u.sel ? 0.92 : 0.6; g.fillStyle = u.side === 'blue' ? '#1f5fb4' : '#c62f2b'; g.fill(); g.globalAlpha = 1;
    g.lineWidth = u.sel ? 12 : 9; g.strokeStyle = u.color; if (!u.sel) g.setLineDash([16, 9]); g.stroke(); g.setLineDash([]);
    g.font = '800 50px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#0b1620'; g.strokeText(u.text, x0 + w / 2, y0 + h / 2 + 3); g.fillStyle = '#fff'; g.fillText(u.text, x0 + w / 2, y0 + h / 2 + 3);
    if (u.atk) { g.beginPath(); g.arc(x0 + w - 2, y0 + 2, 26, 0, Math.PI * 2); g.fillStyle = '#ff2a1f'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '800 30px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText('攻', x0 + w - 2, y0 + 4); }
    return (ghostCache[key] = new T.CanvasTexture(c));
  }
  function setGhosts(list) {
    const seen = new Set();
    for (const u of list) { seen.add(u.id); let sp = ghosts.get(u.id);
      if (!sp) { sp = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true })); sp.scale.set(0.5, 0.375, 1); sp.center.set(0.5, 0); sp.renderOrder = 9; scene.add(sp); ghosts.set(u.id, sp); }
      sp.material.map = ghostTex(u); sp.material.needsUpdate = true; const [x, z] = anchor(u.px / 100, u.py / 100); sp.userData.d = { x, z, y: heightAt(x, z), slot: u.slot, n: u.n }; const k = u.sel ? 1.5 : 1; sp.scale.set(0.5 * k, 0.375 * k, 1); sp.renderOrder = u.sel ? 12 : 9; sp.userData.sel = !!u.sel; }
    ghosts.forEach((sp, id) => { if (!seen.has(id)) { scene.remove(sp); ghosts.delete(id); } });
    render();
  }
  // 選取標示：被選中的單位頭上有一個上下跳的黃色箭頭、腳下一圈會脈動的黃圈；它的目的地有黃色六角框和箭頭，中間用一串會流動的黃點連起來；要攻擊的目標用紅點連過去、加紅框。全部不受樓房遮擋
  const FM = c => new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.97, side: T.DoubleSide });
  const fcone = c => { const m = new T.Mesh(new T.ConeGeometry(0.14, 0.3, 4), FM(c)); m.rotation.x = Math.PI; m.renderOrder = 13; m.visible = false; scene.add(m); return m; };
  const fring = (c, r0, r1, seg) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, seg, 1), FM(c)); m.rotation.x = -Math.PI / 2; if (seg === 6) m.rotation.z = Math.PI / 6; m.renderOrder = 8; m.visible = false; scene.add(m); return m; };
  const fdots = (c, n) => { const a = [], geo = new T.SphereGeometry(0.04, 8, 6), mat = FM(c); for (let i = 0; i < n; i++) { const m = new T.Mesh(geo, mat); m.renderOrder = 12; m.visible = false; scene.add(m); a.push(m); } return a; };
  const HS = MAP.hexS / 100, focus = { f: null, a: fcone(0xffe14d), ar: fring(0xffe14d, 0.45, 0.56, 40), b: fcone(0xffe14d), br: fring(0xffe14d, HS * 0.8, HS * 0.97, 6), tr: fring(0xff2a1f, HS * 0.8, HS * 0.97, 6), bf: fring(0xffe14d, 0, HS * 0.8, 6), dots: fdots(0xffe14d, 14), rdots: fdots(0xff3a2f, 8) };
  function setFocus(f) { focus.f = f; render(); }
  function focusTick() {
    const f = focus.f, t = performance.now() / 1000, bob = Math.sin(t * 5) * 0.07, o = f && f.id ? units.get(f.id) : null, on = !!f && !fxList.length, bl = 0.5 + 0.5 * Math.sin(t * 7.5);       // bl：0 到 1 來回，用來閃爍
    units.forEach(u => { u.tag.material.opacity = 1; }); ghosts.forEach(sp => { sp.material.opacity = sp.userData.sel && on ? 0.45 + 0.55 * bl : 1; });
    const arc = (dots, ax, ay, az, bx, by, bz, show) => { const d = Math.hypot(bx - ax, bz - az), h = Math.min(1.1, 0.3 + d * 0.28), ph = (t * 0.9) % 1; dots.forEach((m, i) => { m.visible = show; if (!show) return; const s = (i + ph) / dots.length; m.position.set(ax + (bx - ax) * s, ay + (by - ay) * s + Math.sin(Math.PI * s) * h, az + (bz - az) * s); }); };
    const p = o ? o.g.position : null; focus.a.visible = focus.ar.visible = on && !!p;
    if (on && p) { focus.a.position.set(p.x, p.y + 1.32 + bob, p.z); focus.ar.position.set(p.x, p.y + 0.035, p.z); focus.ar.scale.setScalar(1 + 0.1 * Math.sin(t * 5)); focus.ar.material.opacity = 0.35 + 0.65 * bl; o.tag.material.opacity = 0.5 + 0.5 * bl; }       // 選中的單位：牌子和腳下的黃圈一起閃
    const to = on && f.to ? [f.to[0], heightAt(f.to[0], f.to[1]), f.to[1]] : null; focus.b.visible = focus.br.visible = focus.bf.visible = !!to;
    if (to) { focus.b.position.set(to[0], to[1] + 0.82 + bob, to[2]); focus.br.position.set(to[0], to[1] + 0.045, to[2]); focus.bf.position.set(to[0], to[1] + 0.04, to[2]); focus.bf.material.opacity = 0.08 + 0.5 * (1 - bl); focus.br.material.opacity = 0.4 + 0.6 * (1 - bl); }       // 目的地：整格黃色一明一暗地閃
    arc(focus.dots, p ? p.x : 0, p ? p.y + 0.5 : 0, p ? p.z : 0, to ? to[0] : 0, to ? to[1] + 0.35 : 0, to ? to[2] : 0, !!(p && to));
    const at = on && f.atk ? [f.atk[0], heightAt(f.atk[0], f.atk[1]), f.atk[1]] : null, from = to || (p ? [p.x, p.y, p.z] : null); focus.tr.visible = !!at;
    if (at) focus.tr.position.set(at[0], at[1] + 0.05, at[2]);
    arc(focus.rdots, from ? from[0] : 0, from ? from[1] + 0.45 : 0, from ? from[2] : 0, at ? at[0] : 0, at ? at[1] + 0.45 : 0, at ? at[2] : 0, !!(at && from));
  }
  const RING = new T.RingGeometry(0.33, 0.4, 28), ringMat = {}, RM = c => ringMat[c] || (ringMat[c] = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
  const units = new Map();
  // 行進：每種部隊有固定的速度（車輛比步兵快），起步和停下各有一小段加減速；出發前先原地轉向要走的方向，路上跟著路線轉彎
  const SPD = t => /^(arm|heavy|mech|lav|mar|amph|art)$/.test(t) ? 2.3 : (t === 'eng' ? 1.9 : 1.5), TA = 0.28, TURN = 4.6;       // 速度（格／秒左右）、加減速時間、轉向速度（弧度／秒）
  const legDur = (L, v) => L < v * TA ? 2 * Math.sqrt(L * TA / v) : L / v + TA;
  const legDist = (t, L, v) => { if (L < v * TA) { const a = v / TA, th = Math.sqrt(L / a); return t >= 2 * th ? L : (t < th ? 0.5 * a * t * t : L - 0.5 * a * (2 * th - t) * (2 * th - t)); }
    const Tt = L / v + TA; return t >= Tt ? L : (t < TA ? 0.5 * v / TA * t * t : (t > Tt - TA ? L - 0.5 * v / TA * (Tt - t) * (Tt - t) : v * (t - TA / 2))); };
  const angd = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const headTo = (ax, az, bx, bz) => Math.atan2(-(bz - az), bx - ax);       // 從 a 看向 b 的朝向（模型的正前方是自己的 +x）
  // 轉彎的地方修成圓弧：車子是順著弧線轉過去，不是到了格子中心才突然折向
  const roundPath = pts => { if (pts.length < 3) return pts; const out = [pts[0]], R = 0.34;
    for (let i = 1; i < pts.length - 1; i++) { const A = pts[i - 1], B = pts[i], C = pts[i + 1], la = Math.hypot(A[0] - B[0], A[1] - B[1]), lc = Math.hypot(C[0] - B[0], C[1] - B[1]); if (la < 1e-6 || lc < 1e-6) continue;
      const ra = Math.min(R, la / 2), rc = Math.min(R, lc / 2), p1 = [B[0] + (A[0] - B[0]) / la * ra, B[1] + (A[1] - B[1]) / la * ra], p2 = [B[0] + (C[0] - B[0]) / lc * rc, B[1] + (C[1] - B[1]) / lc * rc];
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; out.push([u * u * p1[0] + 2 * u * t * B[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * B[1] + t * t * p2[1]]); } }
    out.push(pts[pts.length - 1]); return out; };
  const mkLeg = (raw, v, t0) => { const pts = roundPath(raw), len = []; let L = 0; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); len.push(L); } return { pts, len, L, v, t0, dur: legDur(L, v) }; };
  const roofAt = (x, z, r) => { let t = -1; for (const b of BLD) { if (b[2] > 0.012 && b[3] > t && Math.hypot(b[0] - x, b[1] - z) < r + b[2]) t = b[3]; } return t; };       // 這一點附近最高的屋頂
  const tagDraw = o => { if (!o.u) return; o.tag.material.map = tagTex(o.shown != null ? Object.assign({}, o.u, { str: o.shown }) : o.u); o.tag.material.needsUpdate = true; };
  function hitNow(id, n) {       // 這個單位此刻被打掉 n 點：牌子上的圓點馬上少掉、閃紅，頭上浮出「−n」
    const o = units.get(id); if (!o || !n || !o.u) return; const fin = o.dying ? 0 : o.fin; if (o.shown == null && o.dying) o.shown = o.u.str;
    let d = n; if (o.shown != null) { d = Math.min(n, o.shown - fin); if (d <= 0) return; o.shown -= d; tagDraw(o); }
    const p = o.g.position; floatText('−' + d, p.x, p.y + 1.15, p.z, '#ff5a4d', null, now(), 1.1, 0.4);
    fxAdd({ t0: now(), update: t => { if (t >= 0.7) { o.tag.material.color.set(0xffffff); return false; } o.tag.material.color.set(Math.sin(t * 21) > 0 ? 0xff7a6e : 0xffffff); }, end: () => o.tag.material.color.set(0xffffff) });
  }
  const hitAll = loss => { for (const id of Object.keys(loss || {})) hitNow(id, loss[id]); };
  const hitAt = (id, n, at) => fxAdd({ t0: at, update: () => false, end: () => hitNow(id, n) });
  const tagSync = () => units.forEach(o => { if (o.shown != null) { o.shown = null; tagDraw(o); } });       // 動畫播完（或被略過）：牌子一律回到結算後的兵力
  function setUnits(list, anim, delay) {
    const seen = new Set(); let moveEnd = 0;
    for (const u of list) {
      seen.add(u.id); let o = units.get(u.id);
      if (!o) {
        const g = model(u), tag = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true })); tag.scale.set(0.6, 0.6375, 1); tag.center.set(0.5, 0); tag.position.y = 0.4; tag.renderOrder = 10; g.add(tag);
        const ring = new T.Mesh(RING, RM(0xffffff)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; ring.renderOrder = 5; g.add(ring);
        g.traverse(x => { x.userData.uid = u.id; }); scene.add(g); o = { g, tag, ring }; units.set(u.id, o);
      }
      o.u = u; o.fin = u.str; if (anim) o.shown = u.str0 != null && u.str0 > u.str ? u.str0 : null; else if (o.shown != null && o.shown <= u.str) o.shown = null;       // 結算動畫：牌子先顯示開打前的兵力，被打中的那一刻才扣
      o.tag.material.map = tagTex(o.shown != null ? Object.assign({}, u, { str: o.shown }) : u); o.tag.material.needsUpdate = true; o.tag.scale.set(u.sel ? 0.8 : 0.6, u.sel ? 0.85 : 0.6375, 1); o.tag.renderOrder = u.sel ? 11 : 10;       // 選中的單位牌子放大
      const rc = u.tgt ? 0xff2a1f : (u.sel ? 0 : (u.has ? 0x19c37d : 0)); o.ring.visible = !!rc; if (rc) o.ring.material = RM(rc);
      const [x, z] = anchor(u.px / 100, u.py / 100), mid = anim && u.mid ? anchor(u.mid[0] / 100, u.mid[1] / 100) : null, e1 = mid || [x, z], v = SPD(u.type);       // mid：開打前站的位置。先走到那裡，交戰演完再走第二段（後撤或前進）
      o.type = u.type; o.side = u.side;
      if (o.h === undefined) { o.h = o.ht = u.aim ? headTo(x, z, u.aim[0] / 100, u.aim[1] / 100) : (u.side === 'red' ? 0.3 : Math.PI - 0.3); }       // 剛出現的部隊：面向最近的對手
      if (anim) o.mv2 = mid && o.d ? mkLeg([mid, [x, z]], v, 1e9) : null;       // 第二段的出發時間等交戰排好才知道
      else if (o.mv2 && (Math.abs(o.mv2.pts[o.mv2.pts.length - 1][0] - x) > 0.02 || Math.abs(o.mv2.pts[o.mv2.pts.length - 1][1] - z) > 0.02)) o.mv2 = null;       // 動畫播到一半畫面重畫：原本排好的第二段照舊，除非目的地變了
      if (anim && o.d && (Math.abs(o.d.x - e1[0]) > 0.02 || Math.abs(o.d.z - e1[1]) > 0.02)) {       // 位置變了：沿著走過的路開過去
        const m = mkLeg([[o.d.x, o.d.z]].concat((u.via || []).map(p => [p[0] / 100, p[1] / 100])).concat([e1]), v, now() + 0.2 + (delay || 0));
        const df = Math.abs(angd(headTo(m.pts[0][0], m.pts[0][1], m.pts[1][0], m.pts[1][1]), o.h)); m.turn = df > 0.3 ? df / TURN : 0; o.mv = m; moveEnd = Math.max(moveEnd, 0.2 + (delay || 0) + m.turn + m.dur);
      }
      o.d = { id: u.id, k: u.k, x, z, cx: u.px / 100, cz: u.py / 100, y: heightAt(x, z) + 0.01, slot: u.slot, n: u.n };
      if (o.g.userData.heli) { const up = Math.max(0.013, roofAt(x, z, 0.3) - o.d.y + 0.03), hv = (up + 0.058) / 1.42, hg = o.g.userData.heli, rp = o.g.userData.rope; hg.position.y = hv; rp.visible = up > 0.08; rp.scale.y = Math.max(0.01, hv - 0.03); o.tag.position.y = Math.max(0.4, up + 0.26); }       // 直升機：腳下有樓房就停在樓頂上方，放繩子下來；空地就落地
    }
    units.forEach((o, id) => { if (seen.has(id)) return; if (anim || o.dying) { o.dying = true; return; } scene.remove(o.g); units.delete(id); });       // 被打掉的單位：有動畫要播時先留著，等輪到它那一段演完才消失（由 playClash 安排）
    if (moveEnd) fxAdd({ t0: now(), update: t => t < moveEnd + 0.1 });
    render(); return Math.max(moveEnd, (delay || 0) + 0.2);
  }

  // ---------- 動畫：無人機偵察、遠程火力、空中支援、空降、炸橋 ----------
  const fxList = []; let fxOn = false;
  let fxSkew = 0;
  const now = () => (root.__fxT != null ? root.__fxT : performance.now() / 1000) + fxSkew, lerp = (a, b, t) => a + (b - a) * t, cl01 = t => Math.max(0, Math.min(1, t));
  const oops = (where, e) => { root.__v3err = where + '：' + String(e && e.stack || e); if (root.console) console.error(root.__v3err); };
  function fxStep() {       // 把動畫清單走一輪。任何一段出錯都只丟掉那一段（先讓它收尾），不能讓整個迴圈停擺
    const t = now();
    for (let i = fxList.length - 1; i >= 0; i--) { const a = fxList[i], dt = t - a.t0; if (dt < 0) continue; let done = false;
      try { if (!a.on) { a.on = true; if (a.start) a.start(); } done = a.update(dt) === false; } catch (e) { oops('動畫', e); done = true; }
      if (done) { try { if (a.end) a.end(); } catch (e) { oops('動畫收尾', e); } const j = fxList.indexOf(a); if (j >= 0) fxList.splice(j, 1); } }
  }
  function fxTick() { fxStep(); shadowDirty = true; frame(); if (fxList.length) requestAnimationFrame(fxTick); else fxOn = false; }
  // 把還沒播完的動畫一次收掉：部隊直接站到定位、被藏起來的增援顯示出來、鏡頭回到原本的視角
  function flush() {
    if (cutNow) cutAbort();
    for (let n = 0; n < 60 && fxList.length; n++) { fxSkew += 600; fxStep(); }
    if (fxList.length) fxList.length = 0;       // 還收不乾淨就直接清空
    units.forEach((o, id) => { if (o.dying) { scene.remove(o.g); units.delete(id); } });
    units.forEach(o => { o.mv = o.mv2 = o.act = null; o.g.visible = true; o.tag.visible = true; if (o.g.userData.rim) o.g.userData.rim.visible = true; o.sink = 0; if (o.shown != null) { o.shown = null; tagDraw(o); } o.tag.material.color.set(0xffffff); });
    dropHide.clear(); hidCut.forEach(id => { const o = units.get(id); if (o) o.g.visible = false; });       // 等著播登場過場的增援繼續藏著
    if (cb.onCut) cb.onCut(null); render();
  }
  const fxAdd = a => { fxList.push(a); if (!fxOn) { fxOn = true; requestAnimationFrame(fxTick); } };
  const SPH = new T.SphereGeometry(1, 10, 8);
  function puff(x, y, z, color, size, dur, rise, delay) {       // 一團會變大、上升、淡掉的煙或火光
    const m = new T.Mesh(SPH, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    fxAdd({ t0: now() + (delay || 0), start: () => { m.position.set(x, y, z); scene.add(m); }, update: t => { const k = t / dur; if (k >= 1) return false; m.scale.setScalar(size * (0.35 + 0.65 * Math.sqrt(k))); m.position.y = y + rise * k; m.material.opacity = (1 - k) * 0.85; }, end: () => { scene.remove(m); m.material.dispose(); } });
  }
  function boom(x, z, size, delay) {       // 爆炸：火球、地面震波、往上冒的煙
    const y = heightAt(x, z), d = delay || 0;
    puff(x, y + 0.08, z, 0xffe08a, 0.36 * size, 0.4, 0.1, d); puff(x, y + 0.1, z, 0xff6a10, 0.46 * size, 0.7, 0.2, d + 0.03); puff(x, y + 0.16, z, 0xff9a2a, 0.3 * size, 0.9, 0.35, d + 0.1);
    for (let i = 0; i < 5; i++) puff(x + (Math.random() - 0.5) * 0.3 * size, y + 0.12, z + (Math.random() - 0.5) * 0.3 * size, i % 2 ? 0x4a4a4a : 0x77726a, (0.22 + Math.random() * 0.2) * size, 1.5 + Math.random() * 0.6, 0.7 + Math.random() * 0.5, d + 0.12 + i * 0.07);
    const ring = new T.Mesh(new T.RingGeometry(0.8, 1, 28), new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2;
    fxAdd({ t0: now() + d, start: () => { ring.position.set(x, y + 0.03, z); scene.add(ring); }, update: t => { const k = t / 0.6; if (k >= 1) return false; ring.scale.setScalar(0.1 + k * 0.75 * size); ring.material.opacity = (1 - k) * 0.9; }, end: () => { scene.remove(ring); ring.material.dispose(); } });
  }
  function mkDrone() { const g = new T.Group(); if (asset(g, 'drone', { size: 0.42, rot: -Math.PI / 2, tint: 0x565c63, y: -0.06 })) return g; box(g, 0.1, 0.03, 0.05, 0x3a3f44, 0, 0, 0); box(g, 0.03, 0.012, 0.34, 0x8a939a, 0.01, 0.012, 0); box(g, 0.012, 0.012, 0.1, 0x8a939a, -0.07, 0.02, 0); box(g, 0.035, 0.035, 0.035, 0x111111, 0.05, -0.025, 0); g.scale.setScalar(2.2); return g; }
  // ---------- 轟炸機（自己建的模型，寫實風格）----------
  // 放樣：把一串剖面（x 位置、半寬、半高、中心高度、方正程度）連成平滑外殼；機身、發動機艙、飛彈都用它
  function loftGeo(st, seg) {
    const pos = [], idx = [], n = st.length; seg = seg || 18;
    for (const q of st) for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), e = 2 / (q[4] || 2); pos.push(q[0], (q[3] || 0) + q[2] * Math.sign(sa) * Math.pow(Math.abs(sa), e), q[1] * Math.sign(ca) * Math.pow(Math.abs(ca), e)); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const p = i * seg + j, q = i * seg + (j + 1) % seg; idx.push(p, q, q + seg, p, q + seg, p + seg); }
    for (const i of [0, n - 1]) { const c = pos.length / 3; pos.push(st[i][0], st[i][3] || 0, 0); for (let j = 0; j < seg; j++) idx.push(c, i * seg + j, i * seg + (j + 1) % seg); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 機翼：沿翼展放幾個翼剖面（z 位置、前緣 x、弦長、高度、厚弦比），剖面是真的翼型（前緣圓、後緣尖）
  const AFX = [0, 0.015, 0.06, 0.16, 0.32, 0.52, 0.76, 1], afT = x => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  function airfoilGeo(st) {
    const pos = [], idx = [], R = 14;
    for (const q of st) { const [z, xle, c, y, tc] = q; for (let i = 0; i < 8; i++) pos.push(xle - c * AFX[i], y + tc * c * afT(AFX[i]) * 1.1, z); for (let i = 6; i >= 1; i--) pos.push(xle - c * AFX[i], y - tc * c * afT(AFX[i]) * 0.8, z); }
    for (let k = 0; k < st.length - 1; k++) for (let j = 0; j < R; j++) { const p = k * R + j, q = k * R + (j + 1) % R; idx.push(p, q, q + R, p, q + R, p + R); }
    const last = (st.length - 1) * R, c = pos.length / 3, t = st[st.length - 1]; pos.push(t[1] - t[2] * 0.4, t[3], t[0]); for (let j = 0; j < R; j++) idx.push(c, last + j, last + (j + 1) % R);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // 上下兩色塗裝：依表面朝上或朝下給顏色
  function livery(g, top, belly) { const n = g.attributes.normal, c = new Float32Array(n.count * 3), a = new T.Color(top), b = new T.Color(belly === undefined ? top : belly); for (let i = 0; i < n.count; i++) { const k = Math.max(0, Math.min(1, (n.getY(i) + 0.55) / 0.5)); c[i * 3] = b.r + (a.r - b.r) * k; c[i * 3 + 1] = b.g + (a.g - b.g) * k; c[i * 3 + 2] = b.b + (a.b - b.b) * k; } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }
  const PAINT = new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x1d2226, side: T.DoubleSide }), GLASS = new T.MeshPhongMaterial({ color: 0x16222e, shininess: 90, specular: 0x8899aa }), MATT = c => new T.MeshPhongMaterial({ color: c, shininess: 12, specular: 0x222222, side: T.DoubleSide });
  const UNIT_SPH = new T.SphereGeometry(1, 16, 10), UNIT_DISC = new T.CircleGeometry(1, 18).rotateY(Math.PI / 2);
  const podGeo = (L, r) => loftGeo([[L / 2, r * 0.8, r * 0.8], [L / 2 - L * 0.06, r, r], [0, r * 1.06, r * 1.06], [-L / 2 + L * 0.2, r * 0.92, r * 0.92], [-L / 2, r * 0.62, r * 0.62]], 14);
  const mslGeo = (L, r) => loftGeo([[L / 2, r * 0.1, r * 0.1], [L / 2 - L * 0.12, r * 0.8, r * 0.8], [L / 2 - L * 0.25, r, r], [-L / 2 + L * 0.1, r, r], [-L / 2, r * 0.7, r * 0.7]], 8);
  const planeParts = {};
  function planeKit(kind) {
    if (planeParts[kind]) return planeParts[kind]; const P = {};
    if (kind === 'red') {       // 參考轟-6（源自 Tu-16）：中單翼、大後掠、發動機埋在翼根、翼上有翼刀、翼下六枚飛彈
      const top = 0xaab3ba, belly = 0xc9d0d5;
      P.body = livery(loftGeo([[0.5, 0.004, 0.004, -0.004], [0.485, 0.014, 0.015, -0.003], [0.45, 0.026, 0.028, -0.001], [0.39, 0.036, 0.04, 0.002], [0.3, 0.042, 0.046, 0.003], [0.12, 0.044, 0.047, 0.003], [-0.12, 0.043, 0.046, 0.003], [-0.28, 0.036, 0.04, 0.006], [-0.4, 0.024, 0.029, 0.012], [-0.47, 0.014, 0.018, 0.016], [-0.5, 0.007, 0.01, 0.018]], 20), top, belly);
      P.wing = livery(airfoilGeo([[0.03, 0.185, 0.275, -0.006, 0.1], [0.11, 0.125, 0.21, -0.008, 0.1], [0.19, 0.062, 0.15, -0.011, 0.095], [0.33, -0.045, 0.1, -0.017, 0.09], [0.47, -0.152, 0.058, -0.024, 0.085]]), top, belly);
      P.nac = livery(loftGeo([[0.215, 0.024, 0.03, -0.006, 2.6], [0.19, 0.03, 0.036, -0.006, 2.6], [0.08, 0.033, 0.037, -0.006, 2.3], [-0.06, 0.03, 0.034, -0.008, 2], [-0.15, 0.024, 0.026, -0.01, 2]], 16), 0x9aa3aa, 0xb4bcc2);
      P.gear = livery(loftGeo([[0.05, 0.002, 0.002, 0], [0.02, 0.012, 0.013, 0], [-0.06, 0.014, 0.015, 0], [-0.13, 0.009, 0.01, 0], [-0.165, 0.002, 0.002, 0]], 10), top, belly);
      P.tail = livery(airfoilGeo([[0.012, -0.335, 0.125, 0.024, 0.08], [0.1, -0.395, 0.08, 0.027, 0.08], [0.185, -0.452, 0.045, 0.03, 0.075]]), top, belly);
      P.fin = livery(airfoilGeo([[0.02, -0.255, 0.2, 0, 0.07], [0.07, -0.305, 0.15, 0, 0.07], [0.2, -0.41, 0.07, 0, 0.065]]).rotateX(-Math.PI / 2), top, top);
      P.msl = livery(mslGeo(0.125, 0.0075), 0xe6e8e4, 0xd0d3cf);
    } else {                     // 以 B-52 為原型：方正的長機身、肩翼、八具發動機分成四組吊在翼下、高大的垂直尾翼、翼尖副油箱
      const top = 0x626a72, belly = 0x7d858c;
      P.body = livery(loftGeo([[0.5, 0.006, 0.008, -0.012], [0.485, 0.018, 0.022, -0.008, 2.4], [0.455, 0.028, 0.035, -0.002, 2.8], [0.41, 0.033, 0.044, 0.002, 3], [0.3, 0.034, 0.046, 0.002, 3.2], [-0.1, 0.034, 0.046, 0.002, 3.2], [-0.28, 0.03, 0.04, 0.006, 3], [-0.4, 0.022, 0.028, 0.014, 2.6], [-0.47, 0.014, 0.017, 0.02, 2.2], [-0.5, 0.008, 0.009, 0.022]], 20), top, belly);
      P.wing = livery(airfoilGeo([[0.02, 0.17, 0.2, 0.036, 0.11], [0.12, 0.1, 0.165, 0.038, 0.105], [0.3, -0.03, 0.115, 0.043, 0.1], [0.46, -0.145, 0.078, 0.05, 0.095], [0.585, -0.235, 0.05, 0.058, 0.09]]), top, belly);
      P.pod = livery(podGeo(0.095, 0.0125), 0x565d64, 0x6f777e);
      P.tank = livery(loftGeo([[0.06, 0.001, 0.001, 0], [0.03, 0.008, 0.008, 0], [-0.03, 0.009, 0.009, 0], [-0.075, 0.001, 0.001, 0]], 10), top, belly);
      P.tail = livery(airfoilGeo([[0.012, -0.33, 0.135, 0.016, 0.08], [0.12, -0.385, 0.085, 0.017, 0.08], [0.21, -0.43, 0.05, 0.018, 0.075]]), top, belly);
      P.fin = livery(airfoilGeo([[0.02, -0.3, 0.175, 0, 0.075], [0.09, -0.34, 0.14, 0, 0.07], [0.215, -0.41, 0.085, 0, 0.065]]).rotateX(-Math.PI / 2), top, top);
    }
    return (planeParts[kind] = P);
  }
  function mkBomber(c, kind) {
    kind = kind || 'red'; if (kind === 'red' && MD.h6) { const h = new T.Group(); if (asset(h, 'h6', { size: 1.32, rot: Math.PI / 2, y: -0.09 })) return h; }       // 紅軍：轟-6（外部模型，保留原本的塗裝）
    const P = planeKit(kind), g = new T.Group();
    const add = (geo, mat, x, y, z, sz) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); if (sz) m.scale.z = sz; m.castShadow = true; g.add(m); return m; };
    const blob = (mat, x, y, z, sx, sy, sz) => { const m = add(UNIT_SPH, mat, x, y, z); m.scale.set(sx, sy, sz); return m; }, disc = (col, x, y, z, ry, rz) => { const m = add(UNIT_DISC, MATT(col), x, y, z); m.scale.set(1, ry, rz); return m; };
    const pbox = (col, w, h, d, x, y, z) => { const m = new T.Mesh(BOX, MATT(col)); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(P.body, PAINT);
    if (kind === 'red') {
      blob(MATT(0x4f585f), 0.468, -0.003, 0, 0.034, 0.021, 0.02);                                                    // 機鼻雷達罩（實心機鼻）
      blob(GLASS, 0.395, 0.03, 0, 0.05, 0.02, 0.03); pbox(0x8f989f, 0.004, 0.02, 0.058, 0.4, 0.036, 0); pbox(0x8f989f, 0.08, 0.004, 0.004, 0.395, 0.048, 0);      // 座艙玻璃與窗框
      blob(MATT(0x8c959c), 0.15, 0.05, 0, 0.03, 0.008, 0.01); blob(MATT(0x8c959c), -0.02, 0.05, 0, 0.022, 0.007, 0.009);                                           // 機背天線罩
      for (const s of [1, -1]) {
        add(P.wing, PAINT, 0, 0, 0, s); add(P.nac, PAINT, 0, 0, s * 0.07); disc(0x0d0f11, 0.2155, -0.006, s * 0.07, 0.026, 0.02); disc(0x2b2420, -0.151, -0.01, s * 0.07, 0.023, 0.021);
        add(P.gear, PAINT, -0.07, -0.02, s * 0.2); add(P.tail, PAINT, 0, 0, 0, s);
        for (const [z, x] of [[0.2, 0.01], [0.335, -0.09]]) pbox(0x8f989f, 0.085, 0.012, 0.003, x, 0.006, s * z);                                                 // 翼刀
        for (const z of [0.125, 0.25, 0.37]) { const x = 0.105 - z * 0.72; pbox(0x7b848b, 0.06, 0.016, 0.005, x - 0.02, -0.027, s * z); add(P.msl, PAINT, x - 0.01, -0.043, s * z); pbox(c.main, 0.012, 0.0155, 0.0155, x + 0.02, -0.043, s * z); pbox(0xbfc4c0, 0.02, 0.002, 0.036, x - 0.055, -0.043, s * z); }       // 掛架與飛彈
      }
      add(P.fin, PAINT, 0, 0.03, 0); pbox(c.main, 0.055, 0.03, 0.009, -0.4, 0.205, 0);                                // 垂直尾翼與紅色識別帶
      const band = add(loftGeo([[-0.3, 0.0355, 0.0395, 0.0055], [-0.325, 0.0335, 0.0375, 0.0075]], 20), MATT(c.main)); band.castShadow = false;
      blob(MATT(0x5a636a), -0.5, 0.02, 0, 0.012, 0.01, 0.009);                                                         // 尾部整流罩
      g.scale.setScalar(1.3);
    } else {
      blob(MATT(0x3d444a), 0.482, -0.009, 0, 0.022, 0.02, 0.019);                                                      // 機鼻雷達罩
      pbox(0x121c26, 0.022, 0.012, 0.05, 0.435, 0.036, 0).rotation.z = -0.5; pbox(0x121c26, 0.03, 0.011, 0.066, 0.41, 0.036, 0);                                   // 擋風玻璃與側窗
      for (const s of [1, -1]) {
        add(P.wing, PAINT, 0, 0, 0, s); add(P.tail, PAINT, 0, 0, 0, s);
        for (const z of [0.2, 0.37]) { const xl = 0.185 - z * 0.72;                                                    // 每組兩具發動機，用掛架吊在翼前下方
          pbox(0x565d64, 0.1, 0.026, 0.006, xl + 0.01, 0.016, s * z).rotation.z = 0.12;
          for (const dz of [-0.0145, 0.0145]) { add(P.pod, PAINT, xl + 0.055, -0.004, s * (z + dz)); disc(0x0c0e10, xl + 0.1028, -0.004, s * (z + dz), 0.0098, 0.0098); disc(0x29221e, xl + 0.0072, -0.004, s * (z + dz), 0.0076, 0.0076); } }
        add(P.tank, PAINT, -0.19, 0.036, s * 0.5); pbox(0x565d64, 0.04, 0.016, 0.004, -0.19, 0.046, s * 0.5);          // 翼尖副油箱
      }
      add(P.fin, PAINT, 0, 0.035, 0); pbox(c.main, 0.07, 0.03, 0.009, -0.395, 0.215, 0);                               // 垂直尾翼與藍色識別帶
      const band = add(loftGeo([[-0.26, 0.0312, 0.0412, 0.0052, 3], [-0.285, 0.0304, 0.0402, 0.0062, 3]], 20), MATT(c.main)); band.castShadow = false;
      pbox(0x3d444a, 0.1, 0.006, 0.02, 0.05, -0.044, 0);                                                               // 機腹彈艙門
      g.scale.setScalar(1.45);
    }
    return g;
  }
  function mkHeli(c) { const h = new T.Group(), ah = MD.ah64;
    if (ah && asset(h, 'ah64', { size: 1.05, rot: Math.PI, y: -0.1 })) {       // AH-64：機身用外部模型，主旋翼另外做成會轉的
      const r = new T.Group(), R = ah.hub[3] * 1.05; for (let i = 0; i < 4; i++) { const b = box(r, R, 0.004, 0.03, 0x22262a, R / 2, 0, 0), p = new T.Group(); r.remove(b); p.add(b); p.rotation.y = i * Math.PI / 2; r.add(p); }
      const disc = new T.Mesh(new T.CircleGeometry(R, 24), new T.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; r.add(disc);
      r.position.set(-ah.hub[0] * 1.05, ah.hub[1] * 1.05 - 0.1 + 0.004, 0); h.add(r); h.userData.rotor = r; return h; }
 box(h, 0.24, 0.085, 0.09, 0x5a6b45, 0, 0, 0); box(h, 0.08, 0.05, 0.085, 0x9fd0e8, 0.12, 0.01, 0); box(h, 0.24, 0.022, 0.026, 0x4f5540, -0.22, 0.02, 0); box(h, 0.02, 0.08, 0.012, c.main, -0.33, 0.05, 0); box(h, 0.05, 0.012, 0.22, 0x3a3f38, 0.0, -0.03, 0); const r = new T.Group(); box(r, 0.56, 0.006, 0.03, 0x1d1d1d, 0, 0, 0); box(r, 0.03, 0.006, 0.56, 0x1d1d1d, 0, 0, 0); r.position.y = 0.07; h.add(r); h.userData.rotor = r; h.scale.setScalar(1.7); return h; }
  function mkTransport() {       // 運輸機：粗機身、高單翼、四具發動機、T 型尾翼
    const g = new T.Group(); if (asset(g, 'y8', { size: 1.45, rot: Math.PI / 2, y: -0.12 })) return g;
    box(g, 0.9, 0.16, 0.16, 0x8f979e, 0, 0, 0); box(g, 0.14, 0.12, 0.13, 0x7d858c, 0.5, -0.01, 0); box(g, 0.1, 0.05, 0.1, 0x9fd0e8, 0.47, 0.06, 0);
    box(g, 0.2, 0.03, 1.3, 0x7d858c, 0.05, 0.09, 0); for (const z of [-0.48, -0.24, 0.24, 0.48]) { box(g, 0.16, 0.05, 0.05, 0x59626a, 0.12, 0.05, z); const p = box(g, 0.006, 0.16, 0.02, 0x1d1d1d, 0.21, 0.05, z); p.userData.prop = 1; }
    const tl = box(g, 0.3, 0.1, 0.1, 0x8f979e, -0.52, 0.05, 0); tl.rotation.z = -0.25; box(g, 0.14, 0.24, 0.02, 0x7d858c, -0.62, 0.2, 0); box(g, 0.12, 0.02, 0.42, 0x7d858c, -0.64, 0.32, 0); box(g, 0.1, 0.06, 0.004, 0xc23a30, -0.62, 0.22, 0.012);
    return g;
  }
  // 傘兵：圓傘（一瓣一瓣的傘面、頂端通氣孔）、傘繩收到兩肩上方、雙手上舉拉著吊帶
  const CANOPY = (() => { const g = new T.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0.13, Math.PI / 2 - 0.13), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), puff = 1 + 0.07 * Math.abs(Math.sin(a * 6)) * r; p.setXYZ(i, x * puff, y * 0.82 * (1 + 0.05 * Math.abs(Math.sin(a * 6)) * r), z * puff); } g.computeVertexNormals(); return g; })();
  const CANOPY_OUT = new T.MeshLambertMaterial({ color: 0xd4443a, side: T.FrontSide }), CANOPY_IN = new T.MeshLambertMaterial({ color: 0x8f2a23, side: T.BackSide }), LINE = new T.LineBasicMaterial({ color: 0xf2f2f2, transparent: true, opacity: 0.85 });
  function mkChute(c) {
    const g = new T.Group(), R = 0.15, top = 0.3;
    const cv = new T.Group(); cv.position.y = top - 0.02; cv.scale.setScalar(R); cv.add(new T.Mesh(CANOPY, CANOPY_OUT), new T.Mesh(CANOPY, CANOPY_IN)); cv.children[0].castShadow = true; g.add(cv); g.userData.canopy = cv;
    const pts = [], N = 12; for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * Math.PI * 2, sx = Math.sin(a) > 0 ? 0.022 : -0.022; pts.push(Math.cos(a) * R * 1.03, top - 0.02, Math.sin(a) * R * 1.03, 0, 0.085, sx); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); const ln = new T.LineSegments(lg, LINE); g.add(ln); g.userData.lines = ln;
    box(g, 0.036, 0.05, 0.05, c.main, 0, 0.012, 0); box(g, 0.042, 0.032, 0.056, c.dark, 0, 0.018, 0); box(g, 0.02, 0.04, 0.04, c.dark, -0.028, 0.014, 0);      // 身體、戰術背心、背包
    const h = new T.Mesh(HEAD, LAM(0xd9b08c)); h.position.y = 0.052; g.add(h); const k = new T.Mesh(HELM, LAM(c.dark)); k.position.y = 0.054; g.add(k);
    for (const z of [-1, 1]) { const arm = box(g, 0.012, 0.06, 0.012, c.main, 0, 0.058, z * 0.03); arm.rotation.x = -z * 0.22; const leg = box(g, 0.016, 0.055, 0.017, c.dark, 0.004, -0.04, z * 0.012); leg.rotation.z = 0.12; box(g, 0.024, 0.012, 0.016, DARK, 0.012, -0.072, z * 0.012); box(g, 0.004, 0.03, 0.004, 0x3a3a3a, 0, 0.085 + 0.0, z * 0.022); }
    g.scale.setScalar(1.25); return g;
  }
  // 火箭：彈體、紅色彈頭、四片尾翼、尾焰；沿著 +Z 方向飛
  const RK_BODY = new T.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2), RK_NOSE = new T.ConeGeometry(1, 1, 10).rotateX(Math.PI / 2), RK_FLAME = new T.ConeGeometry(1, 1, 8).rotateX(-Math.PI / 2);
  function mkRocket() {
    const g = new T.Group(), body = new T.Mesh(RK_BODY, LAM(0xe9ebe6)); body.scale.set(0.016, 0.016, 0.17); g.add(body);
    const band = new T.Mesh(RK_BODY, LAM(0x4c5a3c)); band.scale.set(0.0165, 0.0165, 0.05); band.position.z = -0.03; g.add(band);
    const nose = new T.Mesh(RK_NOSE, LAM(0xc8322b)); nose.scale.set(0.016, 0.016, 0.05); nose.position.z = 0.11; g.add(nose);
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(BOX, LAM(0x3c4148)); f.scale.set(0.05, 0.003, 0.04); f.position.z = -0.075; f.rotation.z = i * Math.PI / 4 * 2 + Math.PI / 4; g.add(f); }
    const fl = new T.Mesh(RK_FLAME, new T.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.95, depthWrite: false })); fl.scale.set(0.016, 0.016, 0.1); fl.position.z = -0.135; g.add(fl); g.userData.flame = fl;
    const fl2 = new T.Mesh(RK_FLAME, new T.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.6, depthWrite: false })); fl2.scale.set(0.026, 0.026, 0.16); fl2.position.z = -0.165; g.add(fl2); g.userData.flame2 = fl2;
    g.scale.setScalar(1.5); return g;
  }
  const EDGE = side => side === 'red' ? { x: -3.5, z: D * 0.35 } : { x: W + 3, z: D * 0.15 };
  function fxDrone(f, t0) {
    const [x, z] = hexXZ(f.k), y = heightAt(x, z), d = mkDrone(), e = EDGE(f.side), alt = 1.0, R = 0.55;
    const cone = new T.Mesh(new T.ConeGeometry(0.75, alt, 20, 1, true), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false }));
    const ring = new T.Mesh(new T.RingGeometry(0.8, 1, 36), new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2;
    fxAdd({ t0, start: () => { scene.add(d, cone, ring); }, update: t => {
      const D1 = 0.7, D2 = 2.0, D3 = 0.6; if (t > D1 + D2 + D3) return false;
      let px, pz; if (t < D1) { const k = t / D1; px = lerp(e.x, x + R, k); pz = lerp(e.z, z, k); } else if (t < D1 + D2) { const a = (t - D1) / D2 * Math.PI * 3; px = x + Math.cos(a) * R; pz = z + Math.sin(a) * R; d.rotation.y = -a - Math.PI / 2; } else { const k = (t - D1 - D2) / D3; px = lerp(x - R, e.x, k * 0.5); pz = lerp(z, e.z, k * 0.5); }
      d.position.set(px, y + alt + 0.05, pz); const scan = t > D1 && t < D1 + D2; cone.visible = ring.visible = scan;
      if (scan) { cone.position.set(px, y + alt / 2 + 0.03, pz); const k = ((t - D1) * 1.3) % 1; ring.position.set(x, y + 0.04, z); ring.scale.setScalar(0.2 + k * 1.1); ring.material.opacity = 0.9 * (1 - k); }
    }, end: () => { scene.remove(d, cone, ring); cone.material.dispose(); ring.material.dispose(); } });
    return 3.0;
  }
  function fxFire(f, t0) {       // 遠程火力：四枚火箭齊射，拖著尾焰和白煙沿拋物線飛到目標
    nearUnits(f.k).forEach((id, i) => say(id, pickW(LINES.fire), Math.max(0, t0 - now()) + 1.4 + i * 0.2));
    const [x, z] = hexXZ(f.k), y = heightAt(x, z), src0 = f.side === 'red' ? { x: hexXZ('0,3')[0], z: hexXZ('0,3')[1], y: 0.14 } : (HIM ? { x: HIM.x, z: HIM.z, y: HIM.y + 0.24 } : { x: W + 2.5, z: 0.5, y: 0.4 }), src = f.from ? { x: hexXZ(f.from)[0], z: hexXZ(f.from)[1], y: heightAt(hexXZ(f.from)[0], hexXZ(f.from)[1]) + 0.3 } : src0, spread = f.miss ? 0.75 : 0.32;
    for (let i = 0; i < 4; i++) {
      const tx = x + (Math.random() - 0.5) * spread, tz = z + (Math.random() - 0.5) * spread, m = mkRocket(), d0 = i * 0.3, dur = 1.25, sx = src.x + (i - 1.5) * 0.05, H = 2.6 + Math.random() * 0.4, nx = new T.Vector3();
      const at = k => nx.set(lerp(sx, tx, k), lerp(src.y, y, k) + Math.sin(k * Math.PI) * H, lerp(src.z, tz, k));
      puff(sx, src.y + 0.05, src.z, 0xffd27a, 0.26, 0.35, 0.05, t0 - now() + d0); for (let j = 0; j < 3; j++) puff(sx + (Math.random() - 0.5) * 0.15, src.y + 0.05, src.z + (Math.random() - 0.5) * 0.15, 0xe6e6e6, 0.2, 1.1, 0.25, t0 - now() + d0 + 0.05 * j);
      fxAdd({ t0: t0 + d0, start: () => scene.add(m), update: t => { const k = t / dur; if (k >= 1) return false; at(k); m.position.copy(nx); at(Math.min(1, k + 0.02)); m.lookAt(nx);
          const fk = 0.8 + Math.random() * 0.5; m.userData.flame.scale.z = 0.1 * fk; m.userData.flame2.scale.z = 0.16 * fk; m.userData.flame.visible = m.userData.flame2.visible = k < 0.7;
          if (k < 0.75) puff(m.position.x, m.position.y, m.position.z, 0xf4f4f4, 0.055, 0.9, 0.02, 0); },
        end: () => { scene.remove(m); boom(tx, tz, f.miss ? 0.9 : 1.4, 0); if (i === 0) hitAll(f.loss); } });
    }
    return 3.0;
  }
  function fxAir(f, t0) {
    nearUnits(f.k).forEach((id, i) => say(id, pickW(LINES.fire), Math.max(0, t0 - now()) + 1.8 + i * 0.2));
    const [x, z] = hexXZ(f.k), y = heightAt(x, z), c = SIDE[f.side], heli = f.side === 'blue', a = heli ? mkHeli(c) : mkBomber(c, 'red'), e = EDGE(f.side), dir = Math.atan2(z - e.z, x - e.x), alt = heli ? 0.9 : 1.35, dur = heli ? 3.0 : 3.4;       // 藍軍：AH-64 攻擊直升機；紅軍：轟炸機
    const far = { x: x + Math.cos(dir) * 9, z: z + Math.sin(dir) * 9 }; a.rotation.y = -dir; let fired = false;
    fxAdd({ t0, start: () => scene.add(a), update: t => {
      const k = t / dur; if (k >= 1) return false; if (a.userData.rotor) a.userData.rotor.rotation.y = t * 40;
      if (f.shot) { const kk = Math.min(k, 0.5) * 2; a.position.set(lerp(e.x, x - Math.cos(dir) * 2.2, kk), y + alt, lerp(e.z, z - Math.sin(dir) * 2.2, kk)); if (k > 0.5) { a.rotation.z = (k - 0.5) * 3; a.position.y = y + alt - (k - 0.5) * 2.2; if (!fired) { fired = true; for (let i = 0; i < 4; i++) puff(a.position.x + (Math.random() - 0.5) * 0.5, a.position.y + (Math.random() - 0.5) * 0.3, a.position.z + (Math.random() - 0.5) * 0.5, i % 2 ? 0xffffff : 0x55595e, 0.16, 0.8, 0.1, i * 0.08); puff(a.position.x, a.position.y, a.position.z, 0xff7a1a, 0.25, 0.5, 0, 0.2); } } return; }
      if (heli) { const kk = cl01(k / 0.35), back = cl01((k - 0.7) / 0.3); const hx = x - Math.cos(dir) * 1.8, hz = z - Math.sin(dir) * 1.8; a.position.set(lerp(lerp(e.x, hx, kk), e.x, back * 0.6), y + alt + Math.sin(t * 5) * 0.02, lerp(lerp(e.z, hz, kk), e.z, back * 0.6)); a.rotation.y = back > 0 ? -dir + Math.PI * back : -dir;
        if (k > 0.4 && !fired) { fired = true; for (let i = 0; i < 4; i++) { const r = new T.Mesh(SPH, new T.MeshBasicMaterial({ color: 0xfff1c8 })); r.scale.set(0.05, 0.015, 0.015); const sx = hx, sy = y + alt - 0.04, sz = hz, ex = x + (Math.random() - 0.5) * (f.miss ? 0.7 : 0.3), ez = z + (Math.random() - 0.5) * (f.miss ? 0.7 : 0.3); r.rotation.y = -dir;
          fxAdd({ t0: now() + i * 0.18, start: () => scene.add(r), update: tt => { const q = tt / 0.4; if (q >= 1) return false; r.position.set(lerp(sx, ex, q), lerp(sy, y + 0.05, q), lerp(sz, ez, q)); puff(r.position.x, r.position.y, r.position.z, 0xeeeeee, 0.03, 0.3, 0, 0); }, end: () => { scene.remove(r); r.material.dispose(); boom(ex, ez, f.miss ? 0.8 : 1.2, 0); if (i === 0) hitAll(f.loss); } }); } } }
      else {       // 轟炸機：通過目標前投下一串炸彈
        a.position.set(lerp(e.x, far.x, k), y + alt, lerp(e.z, far.z, k)); a.rotation.z = Math.sin(t * 1.3) * 0.03; const kx = (x - e.x) / (far.x - e.x);
        if (k > kx - 0.115 && !fired) { fired = true; const px = a.position.x, py = a.position.y - 0.06, pz = a.position.z;
          for (let i = 0; i < 5; i++) { const bm = new T.Mesh(SPH, LAM(0x30343a)); bm.scale.set(0.035, 0.014, 0.014); bm.rotation.y = -dir; const sp = f.miss ? 0.75 : 0.34, ex = x + Math.cos(dir) * (i - 2) * 0.11 + (Math.random() - 0.5) * sp, ez = z + Math.sin(dir) * (i - 2) * 0.11 + (Math.random() - 0.5) * sp, ey = heightAt(ex, ez), fall = 0.42 + i * 0.05;
            fxAdd({ t0: now() + i * 0.05, start: () => scene.add(bm), update: tt => { const q = tt / fall; if (q >= 1) return false; bm.position.set(lerp(px + Math.cos(dir) * i * 0.22, ex, q), lerp(py, ey, Math.pow(q, 1.5)), lerp(pz + Math.sin(dir) * i * 0.22, ez, q)); bm.rotation.z = -q * 1.1; }, end: () => { scene.remove(bm); boom(ex, ez, f.miss ? 0.8 : (i === 2 ? 1.5 : 1.0), 0); if (i === 0) hitAll(f.loss); } }); } }
      }
    }, end: () => scene.remove(a) });
    return dur + 0.4;
  }
  function fxDrop(f, t0) {
    say(f.id, pickW(LINES.drop), Math.max(0, t0 - now()) + 3.4);
    const [x, z] = hexXZ(f.k), y = heightAt(x, z), p = mkTransport(), alt = 1.7, dur = 3.6, x0 = -5, x1 = W + 6, c = SIDE.red, O = () => units.get(f.id), land = () => { dropHide.delete(f.id); const o = O(); if (o) o.g.visible = true; }; let dropped = 0; dropHide.add(f.id); { const o = O(); if (o) o.g.visible = false; } const N = 6, props = []; p.traverse(m => { if (m.userData.prop) props.push(m); });
    const kOver = (x - x0) / (x1 - x0);
    fxAdd({ t0, start: () => { scene.add(p); const o = O(); if (o && dropHide.has(f.id)) o.g.visible = false; }, update: t => {
      const k = t / dur; if (k >= 1) return false; p.position.set(lerp(x0, x1, k), y + alt + Math.sin(t * 2) * 0.03, z - 0.15); props.forEach(m => { m.rotation.x = t * 50; });
      while (dropped < N && k > kOver - 0.05 + dropped * 0.022) { const i = dropped++, ch = mkChute(c), sx = p.position.x - 0.3, sy = p.position.y - 0.12, sz = p.position.z, a = i / N * Math.PI * 2, ex = x + Math.cos(a) * 0.22 + (Math.random() - 0.5) * 0.1, ez = z + Math.sin(a) * 0.2, ey = heightAt(ex, ez) + 0.11, fall = 2.3 + Math.random() * 0.4, ph = Math.random() * 6;
        fxAdd({ t0: now(), start: () => scene.add(ch), update: tt => { const q = tt / fall; if (q >= 1) return false; const open = cl01(q / 0.18), cvs = 0.15 * (0.25 + 0.75 * open); ch.userData.canopy.scale.set(cvs, 0.15 * (0.5 + 0.5 * open), cvs); ch.userData.lines.scale.set(0.25 + 0.75 * open, 1, 0.25 + 0.75 * open); const e = 1 - Math.pow(1 - q, 1.6); ch.position.set(lerp(sx, ex, e) + Math.sin(tt * 2.2 + ph) * 0.05 * (1 - q), lerp(sy, ey, q < 0.18 ? q * 1.6 : 0.288 + (q - 0.18) * 0.868), lerp(sz, ez, e)); ch.rotation.z = Math.sin(tt * 2.2 + ph) * 0.12; },
          end: () => { scene.remove(ch); if (i === N - 1) { land(); puff(x, y + 0.05, z, 0xd9d4c6, 0.3, 0.6, 0.1, 0); } } }); }
    }, end: () => { scene.remove(p); if (dropped === 0) land(); } });
    fxAdd({ t0: t0 + 6.5, update: () => false, end: land });       // 保險：不管動畫有沒有跑完，最後一定把部隊顯示出來
    return 5.2;
  }
  function fxBlast(f, t0) {
    const b = bridges[f.link]; if (!b) return 0; fxHold.add(f.link); const ang = -b.g.rotation.y, cx0 = b.g.position.x, cz0 = b.g.position.z, at = s => [cx0 + Math.cos(ang) * (s + (b.off || 0)), cz0 + Math.sin(ang) * (s + (b.off || 0))];
    fxAdd({ t0, start: () => { b.mid.visible = true; }, update: t => t < 0.05, end: () => {} });
    [-0.16, 0.1, 0, 0.18, -0.08].forEach((s, i) => { const [px, pz] = at(s * b.len); boom(px, pz, i === 2 ? 1.5 : 1.0, t0 - now() + 0.25 + i * 0.22); });
    const bits = []; for (let i = 0; i < 16; i++) { const m = new T.Mesh(BOX, LAM(i % 3 ? 0xe8e6e0 : 0x8d8f92)); m.scale.set(0.05 + Math.random() * 0.08, 0.02, 0.04 + Math.random() * 0.05); const [px, pz] = at((Math.random() - 0.5) * b.len * 0.4); bits.push({ m, x: px, z: pz, vx: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, vy: 1.6 + Math.random() * 1.8, r: Math.random() * 8 }); }
    fxAdd({ t0: t0 + 0.7, start: () => { b.mid.visible = false; bits.forEach(o => scene.add(o.m)); }, update: t => { if (t > 2.2) return false; let all = true; bits.forEach(o => { const yy = b.y + o.vy * t - 2.6 * t * t; if (yy > 0) { all = false; o.m.position.set(o.x + o.vx * t, yy, o.z + o.vz * t); o.m.rotation.set(o.r * t, o.r * t * 0.7, 0); } else if (!o.sp) { o.sp = 1; o.m.visible = false; puff(o.x + o.vx * t, 0.05, o.z + o.vz * t, 0xffffff, 0.12, 0.5, 0.25, 0); } }); },
      end: () => { bits.forEach(o => scene.remove(o.m)); fxHold.delete(f.link); } });
    return 3.2;
  }
  let demoObj = null;
  function demo(kind, k, alt, rot) { if (demoObj) { scene.remove(demoObj); demoObj = null; } const mk = { bomber: () => mkBomber(SIDE.red, 'red'), bomberB: () => mkBomber(SIDE.blue, 'blue'), heli: () => mkHeli(SIDE.blue), y8: mkTransport, drone: mkDrone }[kind]; if (!mk) { render(); return; } const [x, z] = hexXZ(k); demoObj = mk(); demoObj.position.set(x, heightAt(x, z) + (alt || 0.6), z); demoObj.rotation.y = rot || 0; scene.add(demoObj); render(); }       // 把一架飛機擺在某一格上空，拍照用
  function skip() { if (cutState() === 'wait') cutJump(); else if (fxList.length) flush(); }       // 有增援過場還沒播：只略過前面的戰鬥，過場照播；再按一次才連過場一起略過
  let phaseT = null;
  // 曳光彈：一小段發亮的線，從 a 飛到 b
  const VX = new T.Vector3(1, 0, 0), vDir = new T.Vector3();
  function tracer(ax, ay, az, bx, by, bz, color, t0, dur, thick) {
    const m = new T.Mesh(BOX, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthTest: false })), gl = new T.Mesh(BOX, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthTest: false }));
    vDir.set(bx - ax, by - ay, bz - az); const d = vDir.length(), len = Math.min(0.34, d * 0.5); m.scale.set(len, thick, thick); gl.scale.set(len * 1.25, thick * 3.2, thick * 3.2); m.quaternion.setFromUnitVectors(VX, vDir.normalize()); gl.quaternion.copy(m.quaternion); m.renderOrder = 13; gl.renderOrder = 12;
    fxAdd({ t0, start: () => { scene.add(gl, m); }, update: t => { const k = t / dur; if (k >= 1) return false; m.position.set(lerp(ax, bx, k), lerp(ay, by, k), lerp(az, bz, k)); gl.position.copy(m.position); }, end: () => { scene.remove(m, gl); m.material.dispose(); gl.material.dispose(); } });
  }
  // 浮起來的字：損失的點數、交戰結果
  function floatText(text, x, y, z, fg, bg, t0, dur, size) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 46; g.font = '800 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; const w = Math.ceil(g.measureText(text).width) + 44; c.width = w; c.height = 72;
    g.font = '800 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bg) { g.fillStyle = bg; g.beginPath(); g.moveTo(34, 4); g.arcTo(w - 4, 4, w - 4, 68, 30); g.arcTo(w - 4, 68, 4, 68, 30); g.arcTo(4, 68, 4, 4, 30); g.arcTo(4, 4, w - 4, 4, 30); g.closePath(); g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); }
    else { g.lineWidth = 9; g.strokeStyle = '#1a0f0f'; g.strokeText(text, w / 2, 38); }
    g.fillStyle = fg; g.fillText(text, w / 2, 38);
    const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true, opacity: 0 })); sp.scale.set(w / 72 * size, size, 1); sp.renderOrder = 14;
    fxAdd({ t0, start: () => { sp.position.set(x, y, z); scene.add(sp); }, update: t => { const k = t / dur; if (k >= 1) return false; sp.position.y = y + 0.35 * Math.min(1, k * 2.2); sp.material.opacity = k < 0.12 ? k / 0.12 : (k > 0.75 ? (1 - k) / 0.25 : 1); const pop = k < 0.15 ? 0.6 + 0.4 * (k / 0.15) : 1; sp.scale.set(w / 72 * size * pop, size * pop, 1); }, end: () => { scene.remove(sp); sp.material.map.dispose(); sp.material.dispose(); } });
  }
  // 交戰：攻方面向目標往前壓，戰車開砲（砲口火光、砲彈、彈著爆炸）、步兵連發曳光彈；守方同時還擊；最後浮出各單位的損失和交戰結果
  const TRC = { red: 0xffb04a, blue: 0x9fe8ff }, ARMOR = /^(arm|heavy|lav|mech|mar|amph)$/, DUR = 2.9, AIM = 0.5;       // AIM：開打前留給雙方轉向對手的時間
  function fxClash(f, t0) {       // 一場交戰：攻方的單位一個一個輪流開火（順序隨機），守方每挨一輪就扣一點；攻方都打完，再換守方還擊
    const [tx, tz] = hexXZ(f.k), ty = heightAt(tx, tz), nA = Math.max(1, (f.as || []).filter(id => units.get(id)).length), SLOT = 1.0, tRet = AIM + nA * SLOT, dur = tRet + 2.0;
    fxAdd({ t0, update: t => t < dur, start: () => {
      const aid = (f.as || []).filter(id => units.get(id)), did = (f.ds || []).filter(id => units.get(id)), A = aid.map(id => units.get(id)), Dn = did.map(id => units.get(id)), jit = r => (Math.random() - 0.5) * r, T0 = now(), loss = f.loss || {};
      const ap = A.map(o => o.g.position.clone()), dp = Dn.length ? Dn.map(o => o.g.position.clone()) : [new T.Vector3(tx, ty, tz)];
      if (!ap.length) { for (let i = 0; i < 4; i++) puff(tx + jit(0.3), ty + 0.1, tz + jit(0.3), i % 2 ? 0x8a8478 : 0xb8b0a0, 0.2, 0.9, 0.3, i * 0.12); hitAll(loss); return; }
      const cA = ap.reduce((v, p) => v.add(p), new T.Vector3()).multiplyScalar(1 / ap.length);       // 攻方的中心，守方朝這裡還擊
      A.forEach((o, i) => { const tg = dp[i % dp.length], dx = tg.x - ap[i].x, dz = tg.z - ap[i].z, L = Math.hypot(dx, dz) || 1; o.act = { t0: T0, t1: T0 + dur, dx: dx / L, dz: dz / L }; });       // 攻方面向它瞄準的守軍
      Dn.forEach((o, i) => { const dx = cA.x - dp[i].x, dz = cA.z - dp[i].z, L = Math.hypot(dx, dz) || 1; o.act = { t0: T0, t1: T0 + dur, dx: dx / L, dz: dz / L }; });       // 守方面向攻方
      const volley = (o, from, to, col, t) => {       // 一個單位朝對方打一輪
        const sx = from.x, sy = from.y + 0.17, sz = from.z;
        if (ARMOR.test(o.type)) { const ix = to.x + jit(0.2), iz = to.z + jit(0.2), dx = ix - sx, dz = iz - sz, L = Math.hypot(dx, dz) || 1;
          puff(sx + dx / L * 0.2, sy + 0.02, sz + dz / L * 0.2, 0xfff3c0, 0.13, 0.16, 0.02, t); puff(sx + dx / L * 0.22, sy + 0.03, sz + dz / L * 0.22, 0xb9b3a8, 0.12, 0.5, 0.12, t + 0.05);
          tracer(sx + dx / L * 0.2, sy, sz + dz / L * 0.2, ix, to.y + 0.1, iz, 0xffd27a, T0 + t, 0.2, 0.034); boom(ix, iz, 0.55, t + 0.2); }
        else for (let b = 0; b < 5; b++) { const ix = to.x + jit(0.28), iz = to.z + jit(0.28); tracer(sx + jit(0.12), sy - 0.04, sz + jit(0.12), ix, to.y + 0.08, iz, col, T0 + t + b * 0.05, 0.19, 0.014); puff(ix, to.y + 0.07, iz, 0xfff0b0, 0.08, 0.2, 0.04, t + b * 0.05 + 0.19); if (b % 2 === 0) puff(ix, to.y + 0.05, iz, 0xa39c8e, 0.12, 0.7, 0.16, t + b * 0.05 + 0.2); }
      };
      // 誰先打：隨機排。守方這一場總共要扣幾點，就分給攻方的各輪射擊（點數不夠分時，隨機挑幾輪）
      const order = A.map((o, i) => i).sort(() => Math.random() - 0.5), dTok = []; did.forEach(id => { for (let n = 0; n < (loss[id] || 0); n++) dTok.push(id); });
      const slotTok = order.map(() => []); if (dTok.length >= order.length) dTok.forEach((id, j) => slotTok[j % order.length].push(id)); else { const pick = order.map((o, i) => i).sort(() => Math.random() - 0.5).slice(0, dTok.length).sort((x, y) => x - y); dTok.forEach((id, j) => slotTok[pick[j]].push(id)); }
      order.forEach((ai, s) => { const o = A[ai], ts = AIM + s * SLOT, tgI = slotTok[s].length ? Math.max(0, did.indexOf(slotTok[s][0])) : ai % dp.length, arm = ARMOR.test(o.type);
        for (let v = 0; v < (arm ? 2 : 3); v++) volley(o, ap[ai], dp[tgI % dp.length], TRC[f.side], ts + v * (arm ? 0.42 : 0.28));
        say(aid[ai], pickW(arm ? LINES.atkArm : LINES.atk), ts);
        slotTok[s].forEach((id, j) => hitAt(id, 1, T0 + ts + 0.5 + j * 0.3)); });
      // 守方還擊：攻方該扣的點數在這時候扣
      Dn.forEach((o, i) => { for (let v = 0; v < 2; v++) volley(o, dp[i], ap[(v + i) % ap.length], TRC[f.side === 'red' ? 'blue' : 'red'], tRet + 0.05 + v * 0.38 + i * 0.1); });
      { let j = 0; aid.forEach(id => { for (let n = 0; n < (loss[id] || 0); n++) hitAt(id, 1, T0 + tRet + 0.5 + (j++) * 0.25); }); }
      for (let i = 0; i < 3; i++) puff(tx + jit(0.35), ty + 0.08, tz + jit(0.35), i % 2 ? 0x8a8478 : 0xb8b0a0, 0.2, 1.2, 0.35, 0.5 + i * 0.4);       // 目標格揚起的塵土
      { const ring = new T.Mesh(new T.RingGeometry(MAP.hexS / 100 * 0.84, MAP.hexS / 100 * 0.99, 6, 1), new T.MeshBasicMaterial({ color: 0xff5a1f, side: T.DoubleSide, transparent: true, opacity: 0.9, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.set(tx, ty + 0.05, tz); ring.renderOrder = 8;       // 交戰中的那一格：橘紅色的框一閃一閃
        fxAdd({ t0: T0, start: () => { scene.add(ring); }, update: t => { if (t >= dur - 0.3) return false; ring.material.opacity = 0.35 + 0.6 * Math.abs(Math.sin(t * 9)); ring.scale.setScalar(1 + 0.04 * Math.sin(t * 9)); }, end: () => { scene.remove(ring); ring.material.dispose(); ring.geometry.dispose(); } }); }
      floatText('交戰', tx, ty + 0.75, tz, '#ffffff', '#d4380d', T0 + 0.02, AIM + 0.9, 0.34);
      aid.forEach((id, i) => { if (loss[id]) say(id, pickW(LINES.hurt), tRet + 0.9 + i * 0.15); else if (f.r) say(id, pickW(LINES.win), tRet + 1.1 + i * 0.15); });
      did.forEach((id, i) => { if (f.r) say(id, pickW(LINES.retreat), tRet + 0.9 + i * 0.2); else if (loss[id]) say(id, pickW(LINES.hurt), AIM + 0.9 + i * 0.2); else say(id, pickW(LINES.def), 0.45 + i * 0.25); });
      if (f.name) floatText(f.name, tx, ty + 0.75, tz, f.r ? '#3a2a00' : '#ffffff', f.r ? '#ffd24d' : (f.name === '追擊' ? '#c0392b' : '#33475a'), T0 + tRet + 1.0, 1.35, 0.34);
    } });
    return dur;
  }

  // ---------- 增援登場的過場動畫：鏡頭飛過去，看部隊怎麼進場，播完再飛回原本的視角 ----------
  const smooth = k => { k = cl01(k); return k * k * (3 - 2 * k); };
  function cutCam(a, b, k) { const e = smooth(k); let da = b.az - a.az; da = Math.atan2(Math.sin(da), Math.cos(da)); cam.az = a.az + da * e; cam.pol = lerp(a.pol, b.pol, e); cam.dist = lerp(a.dist, b.dist, e); cam.tx = lerp(a.tx, b.tx, e); cam.tz = lerp(a.tz, b.tz, e); }
  const rot2 = (d, a) => [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)];
  function seaDir(x, z) {       // 從這一格往哪個方向出去是一整片海（登陸艇從那裡來）
    let best = [-0.94, 0.34], bs = -9;
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2, d = [Math.cos(a), Math.sin(a)]; let ok = true; for (let r = 0.8; r <= 2.5; r += 0.17) if (!wetS(x + d[0] * r, z + d[1] * r)) { ok = false; break; } if (!ok) continue; const sc = d[0] * -0.94 + d[1] * 0.34; if (sc > bs) { bs = sc; best = d; } }
    return best;
  }
  function landDir(x, z) {       // 車隊從哪個方向開進來：偏向後方（東南），挑沿途樓房最少的一條
    let best = [0.7, 0.7], bs = 1e9;
    for (let i = -5; i <= 5; i++) { const d = rot2([0.707, 0.707], i * 0.2); let sc = Math.abs(i) * 0.3; for (let r = 0.2; r <= 1.15; r += 0.08) { const px = x + d[0] * r, pz = z + d[1] * r; if (wetS(px, pz)) sc += 5; if (roofAt(px, pz, 0.07) - heightAt(px, pz) > 0.03) sc += 1; } if (sc < bs) { bs = sc; best = d; } }
    return best;
  }
  let cutNow = null;       // 正在播（或排隊中）的那一批過場
  const dropHide = new Set();       // 正在空降、傘兵還沒落地的單位：棋子和牌子先不顯示
  const hidCut = new Set();       // 已經抵達、但登場過場還沒播的增援：先不顯示
  function reveal() { if (!hidCut.size) return; hidCut.forEach(id => { const o = units.get(id); if (o) o.g.visible = true; }); hidCut.clear(); render(); }       // 不播過場了（換到別的畫面、下一回合已經開打）：直接顯示
  function cutAbort() {       // 使用者拖曳、縮放或要求略過：過場立刻結束，鏡頭馬上還給使用者
    const b = cutNow; if (!b) return; cutNow = null; b.abort = true; const t = now(); (b.fx || []).forEach(a => { if (a.t0 > t) a.t0 = t; });
    if (b.saved) { Object.assign(cam, b.saved); b.saved = null; } if (phaseT && phaseT.e) phaseT.e = t; if (cb.onCut) cb.onCut(null);
  }
  const cutState = () => cutNow ? (cutNow.cur ? 'play' : 'wait') : null;       // wait：排著還沒開始；play：正在播
  function cutJump() {       // 略過前面的火力、移動、交戰，直接從增援的過場開始播
    if (!cutNow || cutNow.cur || !cutNow.fx || !cutNow.fx.length) return false; const dt = Math.min(...cutNow.fx.map(a => a.t0)) - now(); if (dt > 0) fxSkew += dt; render(); return true;
  }
  function fxReinf(f, t0, batch, last) {
    const D = f.how === 'march' ? 4.6 : 5.4, [hx, hz] = hexXZ(f.k), S = {}; let o = null, from = null, to = null;
    const show = v => { if (!o) return; o.tag.visible = v; if (o.g.userData.rim) o.g.userData.rim.visible = v; };
    const finish = () => {       // 不管動畫有沒有播完（例如被略過），最後一定回到正常狀態
      (S.props || []).forEach(p => scene.remove(p));
      if (!o) return; o.g.visible = true; show(true); o.sink = 0; if (S.leg && o.mv === S.leg) o.mv = null;
      const ud = o.g.userData; if (ud.heli && S.rest) { ud.heli.position.copy(S.rest); ud.heli.rotation.set(0, 0.3, 0); ud.rope.scale.y = S.ropeY; ud.rope.visible = S.ropeV; }
      (ud.men || []).forEach(m => { m.visible = true; m.position.y = 0.05; m.scale.setScalar(1); }); };
    const arrive = () => { if (S.arrived) return; S.arrived = true; show(true); say(f.id, { march: '66 旅出動！', landing: '陸戰隊，上岸！', heli: '特戰營機降完成！' }[f.how] || '', 0); };
    const fx = { t0, start: () => {
      o = units.get(f.id); if (batch.abort) { from = to = Object.assign({}, cam); return; } if (!batch.saved) batch.saved = Object.assign({}, cam); from = Object.assign({}, cam);
      batch.cur = f.id; if (cb.onCut) cb.onCut({ how: f.how, label: f.label });
      to = { az: from.az, pol: 1.0, dist: 4.6, tx: hx, tz: hz }; if (!o) return;
      const ud = o.g.userData; o.g.visible = true; show(false);
      if (ud.heli) {       // 機降：直升機從東南方（後方）飛進來，懸停、放繩、人員滑下
        const W = [2.9, 1.0, 1.9], th = o.h, c = Math.cos(th), sn = Math.sin(th), k = ud.m ? ud.m.scale.x : 1.42;
        S.rest = ud.heli.position.clone(); S.ropeY = ud.rope.scale.y; S.ropeV = ud.rope.visible; ud.rope.visible = false; (ud.men || []).forEach(m => { m.visible = false; });
        S.off = new T.Vector3((W[0] * c - W[2] * sn) / k, W[1] / k, (W[0] * sn + W[2] * c) / k); S.yaw = Math.atan2(W[2], -W[0]) - th; S.yaw = 0.3 + Math.atan2(Math.sin(S.yaw - 0.3), Math.cos(S.yaw - 0.3));
        ud.heli.position.copy(S.rest).add(S.off); ud.heli.rotation.set(0, S.yaw, -0.15);
        const d = [W[0] / Math.hypot(W[0], W[2]), W[2] / Math.hypot(W[0], W[2])], cd = rot2([-d[0], -d[1]], 0.55); to = { az: Math.atan2(cd[0], cd[1]), pol: 1.1, dist: 3.3, tx: o.d.x + d[0] * 0.35, tz: o.d.z + d[1] * 0.35 };
      } else {       // 逆登陸：兩棲車從海上游上岸；駐地出動：車隊從後方開進來
        const sea = f.how === 'landing', d = sea ? seaDir(o.d.x, o.d.z) : landDir(o.d.x, o.d.z), L = sea ? 2.3 : 1.1, sx = o.d.x + d[0] * L, sz = o.d.z + d[1] * L, dur = D - 2.2;
        o.h = o.ht = headTo(sx, sz, o.d.x, o.d.z); S.leg = o.mv = mkLeg([[sx, sz], [o.d.x, o.d.z]], L / dur, t0 + 0.8); S.leg.turn = 0; S.end = 0.8 + S.leg.dur; S.sk = 0; S.puff = 0; S.wet = sea; S.d = d;
        S.props = [0, 1].map(() => { const g = new T.Group(); if (!asset(g, 'lvtp', { size: 0.4, tint: SIDE.blue.main, low: 0.1, y: 0.05 })) box(g, 0.34, 0.12, 0.16, SIDE.blue.main, 0, 0.1, 0); g.scale.setScalar(1.15); g.visible = false; scene.add(g); return g; });
        const cd = rot2([-d[0], -d[1]], sea ? 0.6 : 0.7); to = { az: Math.atan2(cd[0], cd[1]), pol: sea ? 1.02 : 1.0, dist: sea ? 4.5 : 4.2, tx: o.d.x + d[0] * (sea ? 0.7 : 0.3), tz: o.d.z + d[1] * (sea ? 0.7 : 0.3) };
      }
    }, update: t => {
      if (t >= D || batch.abort) return false;
      cutCam(from, to, t / 0.9); cam.az += 0.05 * Math.max(0, t - 0.9);
      if (!o) return; const ud = o.g.userData;
      if (ud.heli && S.rest) {
        const k = cl01((t - 0.4) / 3.0), e = 1 - (1 - k) * (1 - k) * (1 - k), tr = smooth((t - 2.5) / 0.9);
        ud.heli.position.copy(S.rest).addScaledVector(S.off, 1 - e); ud.heli.position.y += Math.sin(t * 3.1) * 0.006;
        ud.heli.rotation.set(0, lerp(S.yaw, 0.3, tr), -0.15 * (1 - k) + 0.1 * Math.sin(Math.PI * cl01((t - 2.4) / 1.1)));
        if (S.ropeV && t > 3.4) { ud.rope.visible = true; ud.rope.scale.y = Math.max(0.01, S.ropeY * cl01((t - 3.4) / 0.4)); }
        (ud.men || []).forEach((m, i) => { const q = (t - 3.75 - i * 0.28) / 0.5; if (q <= 0) return; m.visible = true; if (S.ropeV) m.position.y = lerp(S.rest.y, 0.05, smooth(q)); else m.scale.setScalar(smooth(q)); });
        if (t > 4.75) arrive();
      } else if (S.leg) {
        const p = o.g.position, wet = wetS(p.x, p.z), fw = [Math.cos(o.h), -Math.sin(o.h)], sd = [fw[1], -fw[0]], going = t > 0.8 && t < S.end;
        S.sk += ((wet ? 0.1 : 0) - S.sk) * 0.18; o.sink = S.sk;
        if (S.wet && !wet) { S.wet = false; for (let i = 0; i < 5; i++) puff(p.x + (Math.random() - 0.5) * 0.3, 0.03, p.z + (Math.random() - 0.5) * 0.3, 0xffffff, 0.13, 0.7, 0.08, i * 0.05); }       // 衝上沙灘：濺起一片水花
        const gone = smooth((t - S.end - 0.15) / 0.45), all = [[p.x, p.z]];
        S.props.forEach((g, i) => { const sgn = i ? -1 : 1, bx = p.x - fw[0] * 0.42 * (1 - gone) + sd[0] * 0.36 * sgn * (1 - gone), bz = p.z - fw[1] * 0.42 * (1 - gone) + sd[1] * 0.36 * sgn * (1 - gone), w2 = wetS(bx, bz);
          g.visible = gone < 1; g.position.set(bx, heightAt(bx, bz) + 0.01 - 0.058 - (w2 ? 0.1 : 0), bz); g.rotation.y = o.h; g.scale.setScalar(1.15 * (1 - gone)); if (gone < 0.05) all.push([bx, bz]); });
        if (going && t > S.puff) { S.puff = t + 0.11; for (const q of all) { const w2 = wetS(q[0], q[1]); puff(q[0] - fw[0] * 0.2 + (Math.random() - 0.5) * 0.05, w2 ? 0.012 : heightAt(q[0], q[1]) + 0.03, q[1] - fw[1] * 0.2 + (Math.random() - 0.5) * 0.05, w2 ? 0xffffff : 0xcdbb98, w2 ? 0.075 : 0.06, w2 ? 0.9 : 0.6, w2 ? 0 : 0.05, 0); } }
        if (t > S.end + 0.5) arrive();
      }
    }, end: () => {
      finish(); if (cb.onCut && batch.cur === f.id) cb.onCut(null);
      if (last) { if (cutNow === batch) cutNow = null; if (cb.onCutEnd) cb.onCutEnd(); if (batch.saved && !batch.abort) { const a = Object.assign({}, cam), b = batch.saved; batch.saved = null; fxAdd({ t0: now(), update: t => { if (t >= 0.8 || batch.abort) { if (!batch.abort) Object.assign(cam, b); return false; } cutCam(a, b, t / 0.8); } }); } }
    } };
    (batch.fx = batch.fx || []).push(fx); fxAdd(fx);
    return D;
  }
  function cut(list, at) {       // 依序播放一批增援的過場；回傳全部播完的時間點
    if (cutNow) cutAbort(); const batch = {}; cutNow = batch; let t = at || now() + 0.15; list.forEach((f, i) => { hidCut.delete(f.id); const o = units.get(f.id); if (o) o.g.visible = false; t += fxReinf(f, t, batch, i === list.length - 1); }); render(); return t + 0.85;
  }
  // 一回合的動畫照結算順序分三段播：先是引爆、偵察、火力（這時候棋子還在原地），再是移動與空降，最後是交戰。回傳各段的時間，讓棋子知道什麼時候開始走
  let pend = null;
  function play(list) { reveal(); flush();       // 上一回合還沒播完的先收掉。第一段：引爆、火力、空中支援（棋子還在原地）；空降跟著移動一起開始
    const pre = { blast: fxBlast, drone: fxDrone, fire: fxFire, air: fxAir }, t0 = now() + 0.25; let t = t0;
    for (const f of list) if (pre[f.t]) t += pre[f.t](f, t) * 0.8;
    const fireEnd = t === t0 ? 0 : t - now() - 0.3;       // 沒有火力階段就不用等
    let td = now() + fireEnd; for (const f of list) if (f.t === 'drop') { fxDrop(f, td); td += 0.5; }
    pend = { list, a: now(), fireEnd }; phaseT = { a: now(), b: now() + fireEnd, c: 1e9, d: 1e9, clash: false };
    return { fireEnd };
  }
  function playClash(moveEnd) {       // 第三段：等所有部隊都走到位（moveEnd 秒後）才開打；打完才後撤、前進
    if (!pend) return; dropHide.forEach(id => { const o = units.get(id); if (o) o.g.visible = false; });       // 剛建立的空降單位先藏起來，等傘兵落地
    const list = pend.list, clashAt = now() + moveEnd + 0.25; let tc = clashAt, ce = clashAt, seenClash = false; const done = {}, deadPre = [], deadPost = [];
    for (const f of list) { if (f.t === 'dead') (seenClash ? deadPost : deadPre).push(f.id); else if (f.t === 'clash') { seenClash = true; if (!done[f.k + '|' + f.side]) { done[f.k + '|' + f.side] = 1; ce = Math.max(ce, tc + fxClash(f, tc)); tc += 1.4; } } }       // 每場交戰錯開一點播
    let legs = 0; units.forEach((o, id) => { if (o.mv2) { o.mv2.t0 = ce + 0.1; legs = 1; }
      if (o.dying) { const at = deadPre.includes(id) ? pend.a + Math.max(0, pend.fireEnd - 0.2) : (deadPost.includes(id) ? ce + 0.2 : clashAt); fxAdd({ t0: at, update: () => false, end: () => { scene.remove(o.g); if (units.get(id) === o) units.delete(id); } }); } });
    phaseT = { a: pend.a, b: pend.a + pend.fireEnd, c: clashAt, d: ce + (legs ? 2.0 : 0.6), clash: ce > clashAt };
    list.filter(f => f.t === 'reinf' && f.how).forEach(f => { hidCut.add(f.id); const o = units.get(f.id); if (o) o.g.visible = false; });       // 有登場過場的增援先藏起來：過場改在下一回合一開始播（外面呼叫 cut），結算動畫裡不播
    fxAdd({ t0: now(), update: () => now() < (phaseT.e || phaseT.d) });
    fxAdd({ t0: phaseT.d - 0.05, update: () => false, end: tagSync });       // 讓「動畫播放中」一直維持到最後一段
    pend = null;
  }
  // 現在播到哪一段：1 偵察與火力、2 移動、3 交戰、0 沒在播
  function phase() { if (!phaseT || !fxList.length) return 0; const t = now(); return t >= phaseT.d ? (phaseT.e && t < phaseT.e - 0.85 ? 4 : 0) : t < phaseT.b ? 1 : (t < phaseT.c || !phaseT.clash) ? 2 : 3; }

  // 地名與橋名：永遠面向鏡頭的小字牌，不會被山坡扭曲
  const labels = new T.Group(); scene.add(labels); let labelKey = '';
  function setLabels(list) {
    const key = JSON.stringify(list); if (key === labelKey) return; labelKey = key;
    while (labels.children.length) { const c = labels.children.pop(); c.material.map.dispose(); c.material.dispose(); }
    for (const L of list) {
      const FT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', fs = L.big ? 34 : (L.small ? 21 : 28), c = document.createElement('canvas'), g = c.getContext('2d'); g.font = '800 ' + fs + 'px ' + FT;
      const tw = L.text ? Math.ceil(g.measureText(L.text).width) + 20 : 0, th = L.text ? fs + 16 : 0; let pw = 0; if (L.sub) { g.font = '800 21px ' + FT; pw = Math.ceil(g.measureText(L.sub.text).width) + 30; }
      const w = Math.max(tw, pw + 8, 8); c.width = w; c.height = th + (L.sub ? 40 : 0); g.textAlign = 'center'; g.textBaseline = 'middle';
      if (L.text) { g.font = '800 ' + fs + 'px ' + FT; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = L.dark ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.92)'; g.strokeText(L.text, w / 2, th / 2 + 1); g.fillStyle = L.color || '#14202b'; g.fillText(L.text, w / 2, th / 2 + 1); }
      if (L.sub) { const x0 = (w - pw) / 2, y0 = th + 3, ph = 32, r = 16; g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + pw, y0, x0 + pw, y0 + ph, r); g.arcTo(x0 + pw, y0 + ph, x0, y0 + ph, r); g.arcTo(x0, y0 + ph, x0, y0, r); g.arcTo(x0, y0, x0 + pw, y0, r); g.closePath();
        g.fillStyle = L.sub.bg; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.stroke(); g.font = '800 21px ' + FT; g.fillStyle = '#ffffff'; g.fillText(L.sub.text, w / 2, y0 + ph / 2 + 1); }
      const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); const k = 0.0062;
      sp.scale.set(w * k, c.height * k, 1); sp.center.set(0.5, 1); sp.position.set(L.x / 100, heightAt(L.x / 100, L.y / 100) + (L.up || 0), L.y / 100 + (L.dz === undefined ? 0.42 : L.dz)); sp.renderOrder = 20; sp.userData.text = L.text || ''; labels.add(sp);
    }
    render();
  }

  // ---------- 鏡頭 ----------
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 400);
  const home0 = { az: 0.2, pol: 0.8, dist: 9.2, tx: W * 0.36, tz: D * 0.4 }, home = () => { if (!el.clientWidth || !el.clientHeight) return Object.assign({}, home0); const a = el.clientWidth / el.clientHeight; return Object.assign({}, home0, a < 0.95 ? { dist: home0.dist * Math.min(1.5, 0.95 / a), tx: home0.tx - 0.4 } : {}); }, cam = home();       // 手機直拿畫面窄：開場鏡頭拉遠一點、往灘頭偏，左邊的紅軍才看得到       // 開場鏡頭拉近，對準灘頭、港口、淡江大橋這一帶
  let need = false, shadowDirty = true, camSeen = [null, null], lastT = null;
  let frameBad = 0;
  function frame() { try { frame0(); frameBad = 0; } catch (e) { need = false; oops('畫面', e); if (++frameBad === 5 && cb.onFail) setTimeout(() => cb.onFail('error'), 0); } }
  function frame0() {
    need = false; for (const k of ['az', 'pol', 'dist', 'tx', 'tz']) if (!isFinite(cam[k])) { Object.assign(cam, home()); break; }       // 鏡頭數值壞掉（不是數字）就回到預設視角，免得整個畫面再也轉不動
    renderer.shadowMap.needsUpdate = shadowDirty; shadowDirty = false; focusTick(); const idleT = performance.now() / 1000; waterU.t.value = idleT;
    for (const s of ships) { s.g.position.y = 0.006 + 0.0032 * s.k * Math.sin(idleT * 1.15 / s.k + s.ph); s.g.rotation.z = 0.02 * Math.sin(idleT * 0.85 / s.k + s.ph * 1.7); s.g.rotation.x = 0.011 * Math.sin(idleT * 0.6 + s.ph); }
    if (cb.onCam && (cam.tx !== camSeen[0] || cam.tz !== camSeen[1])) { camSeen = [cam.tx, cam.tz]; setTimeout(cb.onCam, 0); }       // 鏡頭移動了：通知小地圖更新準星
    cam.pol = Math.max(0.08, Math.min(1.42, cam.pol)); cam.dist = Math.max(1.8, Math.min(30, cam.dist)); cam.tx = Math.max(-1, Math.min(W + 4, cam.tx)); cam.tz = Math.max(-1, Math.min(D + 4.6, cam.tz));       // 可以把鏡頭移到戰場外的台北市區看地標
    const s = Math.sin(cam.pol), ty = heightAt(cam.tx, cam.tz);
    camera.position.set(cam.tx + cam.dist * s * Math.sin(cam.az), ty + cam.dist * Math.cos(cam.pol), cam.tz + cam.dist * s * Math.cos(cam.az)); camera.lookAt(cam.tx, ty, cam.tz);
    const rx = Math.cos(cam.az), rz = -Math.sin(cam.az);      // 同一格兩個單位沿畫面左右排開
    const tNow = now(), dt = Math.min(0.25, Math.max(0, tNow - (lastT === null ? tNow : lastT))); lastT = tNow;
    units.forEach(o => { const d = o.d; if (!d) return; const off = (d.slot - (d.n - 1) / 2) * (d.n > 2 ? 0.31 : 0.45); let x = d.x, z = d.z, y = d.y;
      const run = m => {       // 照一段路線算出現在的位置和朝向；回傳 false 表示這一段走完了
        const t = tNow - m.t0, h0 = headTo(m.pts[0][0], m.pts[0][1], m.pts[1][0], m.pts[1][1]);
        if (t < 0) { x = m.pts[0][0]; z = m.pts[0][1]; y = heightAt(x, z) + 0.01; return true; }       // 還沒輪到：停在起點
        if (m.turn === undefined) { const df = Math.abs(angd(h0, o.h)); m.turn = df > 0.3 ? df / TURN : 0; }
        const tm = t - m.turn; if (tm >= m.dur) return false;
        if (tm <= 0) { x = m.pts[0][0]; z = m.pts[0][1]; o.ht = h0; }       // 先原地把車頭轉向要走的方向
        else { const s = legDist(tm, m.L, m.v); let i = 0; while (i < m.len.length - 1 && m.len[i] < s) i++; const s0 = i ? m.len[i - 1] : 0, f = m.len[i] - s0 > 1e-6 ? (s - s0) / (m.len[i] - s0) : 1;
          x = m.pts[i][0] + (m.pts[i + 1][0] - m.pts[i][0]) * f; z = m.pts[i][1] + (m.pts[i + 1][1] - m.pts[i][1]) * f; o.ht = headTo(m.pts[i][0], m.pts[i][1], m.pts[i + 1][0], m.pts[i + 1][1]); }       // 車頭永遠朝著正在走的那一段路
        y = heightAt(x, z) + 0.01; return true; };
      if (o.mv && !run(o.mv)) o.mv = null;
      if (!o.mv && o.mv2 && !run(o.mv2)) o.mv2 = null;
      if (o.act) { const a = o.act; if (tNow >= a.t1) o.act = null; else if (tNow >= a.t0 && !o.mv) o.ht = Math.atan2(-a.dz, a.dx); }       // 交戰中：轉向對手，位置不動
      const df = angd(o.ht, o.h); o.h += Math.max(-TURN * dt, Math.min(TURN * dt, df));       // 朝向用固定的速度慢慢轉過去，不會瞬間跳
      let ox = rx * off, oz = rz * off;
      if (!o.mv && !o.mv2 && WET) { [x, z] = anchor(d.cx, d.cz);       // 停著的部隊：站在岸上；同格錯開後如果落水，就縮小間距或改成前後錯開
        if (off) { const tries = [[ox, oz], [ox * 0.6, oz * 0.6], [-rz * off, rx * off], [rz * off, -rx * off], [ox * 0.3, oz * 0.3], [0, 0]]; for (const t of tries) if (dryAt(x + t[0], z + t[1], 0.05)) { ox = t[0]; oz = t[1]; break; } }
        y = heightAt(x + ox, z + oz) + 0.01; }
      o.g.position.set(x + ox, y, z + oz); o.g.scale.setScalar(d.n > 2 ? 0.6 : d.n > 1 ? 0.76 : 1);
      const ud = o.g.userData; if (ud.m) { ud.m.rotation.y = o.h; ud.m.position.y = -0.058 - (o.sink || 0); ud.m.scale.setScalar(d.n > 1 ? 1.14 : 1.42); } });       // 沒有任務的部隊完全靜止
    { const fx = Math.sin(cam.az) * 0.24, fz = Math.cos(cam.az) * 0.24;       // 影子棋子排在那一格靠鏡頭的這一側，不擋住原本站在那裡的棋子
      ghosts.forEach(sp => { const d = sp.userData.d, off = (d.slot - (d.n - 1) / 2) * (d.n > 2 ? 0.31 : 0.45); sp.position.set(d.x + rx * off + fx, d.y + 0.03, d.z + rz * off + fz); }); }
    renderer.render(scene, camera);
  }
  const render = () => { shadowDirty = true; if (!need) { need = true; requestAnimationFrame(frame); } };
  let camTouched = false;       // 玩家還沒動過鏡頭：畫面大小一變（開局、手機轉向）就重新套用開場鏡頭
  function resize() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; if (!camTouched) Object.assign(cam, home()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); }
  if (root.ResizeObserver) new ResizeObserver(resize).observe(el); root.addEventListener('resize', resize);
  // 貼圖：自然色地形 + 目前的格線、箭頭、標記
  const base = new Image(); let baseOk = false, ovImg = null, seq = 0;
  // 戰場外的陸地也畫上淡淡的六角格，跟戰場的格子接在一起（只是畫面，部隊開不進去）
  let outGrid = null; const outerGrid = () => { if (outGrid) return outGrid; const c = document.createElement('canvas'); c.width = c.height = TC; const g = c.getContext('2d'), HX = MAP.hexW / 100, HS = MAP.hexS / 100, IN = new Set(MAP.hexes.map(h => h.c + ',' + h.r)), px = (x, z) => [(x - X0) / SP * TC, (z - Z0) / SP * TC];
    g.lineWidth = 2.2; g.lineJoin = 'round';
    for (let r = Math.floor((Z0 - 0.554) / (1.5 * HS)) - 1; r <= Math.ceil((Z0 + SP) / (1.5 * HS)); r++) for (let cc = Math.floor(X0 / HX) - 2; cc <= Math.ceil((X0 + SP) / HX); cc++) {
      if (IN.has(cc + ',' + r)) continue; const x = (cc + 0.5 + 0.5 * (r & 1)) * HX, z = HS + r * 1.5 * HS, ed = Math.min(x - X0, z - Z0, X0 + SP - x, Z0 + SP - z); if (ed < 1.0) continue;
      let wn = 0; for (let k = 0; k < 7; k++) { const a = k * Math.PI / 3; if (wetS(x + (k < 6 ? Math.cos(a) * HS * 0.6 : 0), z + (k < 6 ? Math.sin(a) * HS * 0.6 : 0))) wn++; } if (wn >= 4) continue;
      g.strokeStyle = 'rgba(255,255,255,' + (0.32 * Math.min(1, (ed - 1.0) / 1.2)).toFixed(3) + ')'; g.beginPath();
      for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, [u, v] = px(x + Math.cos(a) * HS, z + Math.sin(a) * HS); k ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke(); }
    return outGrid = c; };
  function paint() { if (skin === 'tac') { if (!tacCv) tacCv = tacBase(); cx.drawImage(tacCv, 0, 0, TC, TC); } else if (baseOk) { cx.drawImage(base, 0, 0, TC, TC); cx.imageSmoothingEnabled = true; cx.drawImage(reliefCv, 0, 0, TC, TC); } cx.drawImage(outerGrid(), 0, 0); campDecal.m.visible = skin !== 'tac'; campDecal.update(ovImg); if (ovImg) cx.drawImage(ovImg, OV.x, OV.y, OV.w, OV.h); tex.needsUpdate = true; render(); }
  // ---------- 第二種畫面：戰術圖台。靛藍色的陸地、寶藍色的海、黃色等高線、白色樓房與格線，顏色對比拉開，一眼分得出海、陸、城鎮、道路 ----------
  let skin = 'game', tacCv = null;
  const TACBG = 0x0c1436;
  const TACWIN = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#2b3470';
    for (let i = 0; i < 64; i += 16) { g.fillRect(i + 14, 0, 2, 64); g.fillRect(0, i + 14, 64, 2); } g.fillStyle = '#ffffff'; g.fillRect(0, 58, 6, 6);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
  function tacBase() {
    const N = 1300, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
    let wm = null; try { const wi = waterU.mask.value && waterU.mask.value.image; if (wi && wi.width) { const wc = document.createElement('canvas'); wc.width = wc.height = N; const wg = wc.getContext('2d'); wg.drawImage(wi, 0, 0, N, N); wm = wg.getImageData(0, 0, N, N).data; } } catch (e) { wm = null; }
    const H = new Float32Array(N * N), fw = (hm.w - 1) / (N - 1), fh = (hm.h - 1) / (N - 1), raw = (i, j) => hb.charCodeAt(j * hm.w + i), mpp = hm.span / N;
    for (let y = 0; y < N; y++) { const fy = y * fh, j = Math.min(hm.h - 2, Math.floor(fy)), b = fy - j;
      for (let x = 0; x < N; x++) { const fx = x * fw, i = Math.min(hm.w - 2, Math.floor(fx)), a = fx - i; H[y * N + x] = ((raw(i, j) * (1 - a) + raw(i + 1, j) * a) * (1 - b) + (raw(i, j + 1) * (1 - a) + raw(i + 1, j + 1) * a) * b) / 255 * hm.max; } }
    const wet = n => wm ? wm[n * 4] > 107 : H[n] < 1, GK = Math.round(2000 / mpp), LOW = [50, 60, 118], MID = [92, 84, 168], HIGH = [176, 150, 226];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const n = y * N + x, nr = x < N - 1 ? n + 1 : n, nd = y < N - 1 ? n + N : n, h = H[n], hr = H[nr], hd = H[nd], w = wet(n), edge = w !== wet(nr) || w !== wet(nd) || (x > 0 && w !== wet(n - 1)) || (y > 0 && w !== wet(n - N));
      let r, gg, b;
      if (w) { r = 22; gg = 78; b = 190; }
      else { const t = Math.min(1, h / 520), A = t < 0.4 ? LOW : MID, B = t < 0.4 ? MID : HIGH, f = t < 0.4 ? t / 0.4 : (t - 0.4) / 0.6, sh = Math.max(0.62, Math.min(1.55, 0.92 + ((h - hr) + (h - hd)) / mpp * 1.7));
        r = (A[0] + (B[0] - A[0]) * f) * sh; gg = (A[1] + (B[1] - A[1]) * f) * sh; b = (A[2] + (B[2] - A[2]) * f) * sh;
        const l0 = Math.floor(h / 40), l1 = Math.max(Math.floor(hr / 40), Math.floor(hd / 40)), l2 = Math.min(Math.floor(hr / 40), Math.floor(hd / 40));
        if (l0 !== l1 || l0 !== l2) { const top = Math.max(l0, l1); if (top % 5 === 0) { r = 255; gg = 226; b = 110; } else { r = r * 0.45 + 140; gg = gg * 0.45 + 116; b = b * 0.45 + 40; } } }
      if (edge) { r = 245; gg = 250; b = 255; }
      else if (x % GK === 0 || y % GK === 0) { const k = 0.2; r += (255 - r) * k; gg += (255 - gg) * k; b += (255 - b) * k; }
      d[n * 4] = r; d[n * 4 + 1] = gg; d[n * 4 + 2] = b; d[n * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }
  function setSkin(name) {
    name = name === 'tac' ? 'tac' : 'game'; if (name === skin) return; skin = name; const tac = skin === 'tac';
    scene.background.set(tac ? TACBG : HAZE); scene.fog.color.set(tac ? TACBG : HAZE);
    clouds.forEach(c => { c.g.visible = !tac; });
    for (const m of [VC, BGM[0]]) { if (!m) continue; m.vertexColors = tac ? false : m === VC; m.map = tac ? TACWIN : WIN; m.color.set(tac ? 0xf4f6ff : 0xffffff); m.emissive.set(tac ? 0x4c5282 : 0x000000); m.needsUpdate = true; }
    if (BGM[1]) { BGM[1].color.set(tac ? 0xf4f6ff : 0xd8d4cc); BGM[1].emissive.set(tac ? 0x4c5282 : 0x000000); }
    for (const m of padMeshes) { if (m.userData.asph) { m.material.map = tac ? null : m.userData.asph; m.material.color.set(tac ? 0xffd91a : 0xffffff); m.material.needsUpdate = true; } else m.material.color.set(tac ? 0xffd91a : 0x4a5056); }
    for (const m of roadMeshes) { m.material.map = roadTex(tac, m.userData.kind); m.material.emissive.set(tac && /^asph/.test(m.userData.kind) ? 0x6a5a10 : 0x000000); m.material.needsUpdate = true; }
    scene.traverse(o => { if (o.userData.sky || o.userData.tree) o.visible = !tac; if (o.userData.gnd) o.material.color.set(tac ? 0x5f6bb0 : 0xffffff); });
    shadowDirty = true; paint();
  }
  base.onload = () => { baseOk = true; paint(); }; base.src = hm.img;
  function setOverlay(svg) {
    const my = ++seq, im = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    im.onload = () => { URL.revokeObjectURL(url); if (my === seq) { ovImg = im; paint(); } }; im.onerror = () => { URL.revokeObjectURL(url); }; im.src = url;
  }
  // 操作：拖曳旋轉、滾輪或兩指縮放、右鍵或兩指拖曳平移、輕點選取
  const dom = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, mid = null;
  const pan = (dx, dy) => { const k = cam.dist * 0.0016, rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az); cam.tx += (-dx * rx + dy * fx) * k; cam.tz += (-dx * rz + dy * fz) * k; };
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('pointerdown', e => { camTouched = true; if (e.isPrimary) pts.clear(); try { dom.setPointerCapture(e.pointerId); } catch (x) {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); if (pts.size === 1) moved = 0; pinch = 0; mid = null; });
  dom.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (cutNow) return;       // 增援登場的過場播放中：鏡頭由過場帶著走，拖曳和縮放先不理（要結束請按畫面上的「略過動畫」）
    if (pts.size === 1) { if (p.b === 2 || p.sh) pan(dx, dy); else if (moved > 6) { cam.az -= dx * 0.006; cam.pol -= dy * 0.005; } }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch) cam.dist *= pinch / d; pinch = d; if (mid) pan(m.x - mid.x, m.y - mid.y); mid = m; }
    render();
  });
  const up = e => { const p = pts.get(e.pointerId); if (!p) return; const single = pts.size === 1; pts.delete(e.pointerId); pinch = 0; mid = null; if (single && moved <= 6 && p.b !== 2 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
  dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up); dom.addEventListener('lostpointercapture', e => { pts.delete(e.pointerId); }); root.addEventListener('blur', () => { pts.clear(); pinch = 0; mid = null; });
  // 繪圖環境被系統收回（顯示卡忙不過來、分頁被丟到背景太久）：先擋下預設行為，等它恢復再重畫；通知外面
  dom.addEventListener('webglcontextlost', e => { e.preventDefault(); if (cb.onFail) cb.onFail('lost'); }); dom.addEventListener('webglcontextrestored', () => { shadowDirty = true; render(); if (cb.onFail) cb.onFail('back'); });
  dom.addEventListener('wheel', e => { e.preventDefault(); camTouched = true; if (cutNow) return; cam.dist *= Math.exp(e.deltaY * 0.0012); render(); }, { passive: false });
  const ray = new T.Raycaster();
  function pick(clientX, clientY) {
    const r = dom.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    const hs = [], got = new Set();
    for (const h of ray.intersectObjects([...units.values()].filter(o => o.g.visible && o.d).map(o => o.g), true)) { const id = h.object.userData.uid, o = units.get(id); if (id && o && o.d && !got.has(id)) { got.add(id); hs.push({ k: o.d.k, id }); } }
    const hit = ray.intersectObject(terrain)[0]; let lab = null;
    try { const lh = ray.intersectObjects(labels.children, false).find(h => h.object.userData.text); if (lh) lab = lh.object.userData.text; } catch (e) {}       // 點到地名、地標的名字：告訴外面是哪一個，好顯示小知識
    cb.onPick(hs, hit ? cb.hexAt(hit.point.x * 100, hit.point.z * 100) : null, { label: lab, x: hit ? hit.point.x * 100 : null, y: hit ? hit.point.z * 100 : null });
  }
  resize();
  function screenOf(k) { const [x, z] = hexXZ(k), v = new T.Vector3(x, heightAt(x, z), z).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }       // 某一格在畫面上的位置（測試用）
  return { hAt: (x, z) => heightAt(x, z), wetAt: (x, z) => WET ? WET(x, z) : null, dbg: () => [...units].map(([id, o]) => ({ id, vis: o.g.visible, shown: o.shown, fin: o.fin, h: o.h, x: o.g.position.x, z: o.g.position.z, y: o.g.userData.m ? o.g.userData.m.position.y : 0, ry: o.g.userData.m ? o.g.userData.m.rotation.y : 0 })), himars: HIM ? [HIM.x * 100, HIM.z * 100] : null, setOverlay, setUnits, setGhosts, setFocus, setLinks, setLabels, play, playClash, cut, cutState, cutJump, reveal, skip, flush, phase, demo, screenOf, busy: () => fxList.length > 0, say, setTime, setSkin, skin: () => skin, shot: () => { renderer.render(scene, camera); return renderer.domElement; }, resize, render,
    turn: d => { camTouched = true; cam.az += d; render(); }, zoom: f => { camTouched = true; cam.dist *= f; render(); }, tilt: d => { camTouched = true; cam.pol += d; render(); }, reset: () => { flush(); pts.clear(); pinch = 0; mid = null; Object.assign(cam, home()); render(); }, view: o => { camTouched = true; Object.assign(cam, o); render(); }, getView: () => ({ tx: cam.tx, tz: cam.tz, dist: cam.dist }) };
}
root.make3D = make3D;
})(typeof window !== 'undefined' ? window : globalThis);
