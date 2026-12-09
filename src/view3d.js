// 立體場景：有天空、霧、山、海的淡水河口，城鎮是小樓房，部隊是小模型；可以 360 度旋轉、傾斜、縮放
(function (root) {
'use strict';
function make3D(el, MAP, cb) {
  const T = root.THREE; if (!T || !MAP.hm2) return null;
  let renderer;
  try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  el.appendChild(renderer.domElement);
  const UM = 1250, EX = 1.9;                               // 一個單位 = 1250 公尺；高度誇張倍數
  const W = MAP.imgW / 100, D = MAP.imgH / 100, hm = MAP.hm2, SP = hm.span / UM;
  const X0 = (hm.e0 - MAP.geo.e0) / UM, Z0 = (MAP.geo.n1 - hm.n1) / UM;
  const hb = atob(hm.data), hv = (i, j) => hb.charCodeAt(Math.max(0, Math.min(hm.h - 1, j)) * hm.w + Math.max(0, Math.min(hm.w - 1, i))) / 255 * hm.max / UM * EX;
  function heightAt(x, z) {
    const fx = (x - X0) / SP * (hm.w - 1), fz = (z - Z0) / SP * (hm.h - 1), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j;
    return (hv(i, j) * (1 - a) + hv(i + 1, j) * a) * (1 - b) + (hv(i, j + 1) * (1 - a) + hv(i + 1, j + 1) * a) * b;
  }
  const hexXZ = k => { const [c, r] = k.split(',').map(Number); return [(c + 0.5 + 0.5 * (r & 1)) * MAP.hexW / 100, (MAP.hexS + r * 1.5 * MAP.hexS) / 100]; };
  const HAZE = 0xcfdbe2, scene = new T.Scene(); scene.background = new T.Color(HAZE); scene.fog = new T.Fog(HAZE, 26, 62);
  { // 天空：頭頂偏藍，地平線是霧色
    const g = new T.SphereGeometry(150, 24, 12), p = g.attributes.position, cols = [], top = new T.Color(0x7ea6cc), hor = new T.Color(HAZE), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = Math.max(0, p.getY(i) / 150); c.copy(hor).lerp(top, Math.pow(y, 0.7)); cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })));
  }
  scene.add(new T.HemisphereLight(0xfff3dc, 0x5d6f58, 0.78));
  const sun = new T.DirectionalLight(0xfff0d2, 0.72); sun.position.set(W / 2 - 9, 14, D / 2 - 7); sun.target.position.set(W / 2, 0, D / 2); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.0012;
  { const g = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshBasicMaterial({ color: HAZE })); g.rotation.x = -Math.PI / 2; g.position.y = -0.03; scene.add(g); }
  // 地形
  const pos = new Float32Array(hm.w * hm.h * 3), uv = new Float32Array(hm.w * hm.h * 2), idx = [];
  for (let j = 0; j < hm.h; j++) for (let i = 0; i < hm.w; i++) {
    const n = j * hm.w + i; pos[n * 3] = X0 + i / (hm.w - 1) * SP; pos[n * 3 + 1] = hv(i, j); pos[n * 3 + 2] = Z0 + j / (hm.h - 1) * SP;
    uv[n * 2] = i / (hm.w - 1); uv[n * 2 + 1] = 1 - j / (hm.h - 1);
    if (i < hm.w - 1 && j < hm.h - 1) idx.push(n, n + hm.w, n + 1, n + 1, n + hm.w, n + hm.w + 1);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const TC = 2600, cv = document.createElement('canvas'); cv.width = cv.height = TC; const cx = cv.getContext('2d'); cx.fillStyle = '#cfdbe2'; cx.fillRect(0, 0, TC, TC);
  const tex = new T.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const terrain = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex })); terrain.receiveShadow = true; scene.add(terrain);
  const OV = { x: -X0 / SP * TC, y: -Z0 / SP * TC, w: W / SP * TC, h: D / SP * TC };

  // ---------- 小零件 ----------
  const lam = {}, LAM = c => lam[c] || (lam[c] = new T.MeshLambertMaterial({ color: c }));
  const BOX = new T.BoxGeometry(1, 1, 1), VC = new T.MeshLambertMaterial({ vertexColors: true });
  const box = (parent, w, h, d, c, x, y, z) => { const m = new T.Mesh(BOX, LAM(c)); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  function merged(list) {          // 把很多上了色的方塊合成一個物件，畫起來才快
    const P = [], N = [], C = [], col = new T.Color(), src = BOX.toNonIndexed(), p = src.attributes.position.array, n = src.attributes.normal.array;
    for (const [w, h, d, c, x, y, z] of list) {
      col.set(c);
      for (let i = 0; i < p.length; i += 3) { P.push(p[i] * w + x, p[i + 1] * h + y, p[i + 2] * d + z); N.push(n[i], n[i + 1], n[i + 2]); C.push(col.r, col.g, col.b); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    const m = new T.Mesh(g, VC); m.castShadow = true; m.receiveShadow = true; return m;
  }
  let seed = 20270108; const rnd = (a, b) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a);
  // 城鎮：每個市區格一圈高高低低的樓房，中間留空給部隊站
  {
    const L = [], PAL = ['#f2efe8', '#e2ded6', '#cfd4da', '#eadbc6', '#b9c9d6', '#f2efe8', '#d9d6cf', '#e8a79d', '#86c9c4', '#efcf80', '#8fb1dc'];
    for (const h of MAP.hexes) {
      if (h.t === 'city') {      // 舊市區：整格擠滿低矮密集的房子
        const [x, z] = hexXZ(h.c + ',' + h.r), OLD = ['#d8d2c8', '#c9c2b6', '#b8b1a6', '#a9a39a', '#d6c9b4', '#bfb7aa', '#c98f80', '#8f9aa3'];
        for (let i = 0; i < 46; i++) {
          const a = rnd(0, Math.PI * 2), r = Math.sqrt(rnd(0.03, 1)) * 0.44, bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r * 0.92, w = rnd(0.05, 0.09), d = rnd(0.05, 0.09), hh = i % 11 === 0 ? rnd(0.16, 0.26) : rnd(0.05, 0.12), y = heightAt(bx, bz);
          L.push([w, hh, d, OLD[Math.floor(rnd(0, OLD.length))], bx, y + hh / 2, bz]);
        }
        continue;
      }
      if (h.t !== 'town') continue; const [x, z] = hexXZ(h.c + ',' + h.r);
      for (let i = 0; i < 17; i++) {
        const a = rnd(0, Math.PI * 2), r = rnd(0.2, 0.43), bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r * 0.92, w = rnd(0.07, 0.13), d = rnd(0.07, 0.13), hh = i % 5 === 0 ? rnd(0.3, 0.52) : rnd(0.08, 0.26), y = heightAt(bx, bz);
        L.push([w, hh, d, PAL[Math.floor(rnd(0, PAL.length))], bx, y + hh / 2, bz]);
        if (hh > 0.3) L.push([w * 0.6, 0.03, d * 0.6, '#9aa3ad', bx, y + hh + 0.015, bz]);
      }
    }
    // 台北港：貨櫃、碼頭和兩座起重機
    const [px, pz] = hexXZ(MAP.sites['台北港'].join(',')), py = heightAt(px, pz) + 0.005, CC = ['#c8503c', '#2f6fb0', '#e0a030', '#3c8c5a', '#d9d9d9'];
    L.push([0.8, 0.02, 0.62, '#b9bcc0', px, py + 0.01, pz]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { if (Math.abs(c - 2.5) < 1 && Math.abs(r - 1.5) < 1) continue; const n = 1 + Math.floor(rnd(0, 3)); for (let s = 0; s < n; s++) L.push([0.1, 0.045, 0.05, CC[Math.floor(rnd(0, CC.length))], px - 0.31 + c * 0.125, py + 0.045 + s * 0.047, pz - 0.2 + r * 0.13]); }
    for (const dz of [-0.33, 0.33]) { L.push([0.03, 0.36, 0.03, '#c8503c', px - 0.2, py + 0.18, pz + dz], [0.03, 0.36, 0.03, '#c8503c', px + 0.02, py + 0.18, pz + dz], [0.5, 0.03, 0.04, '#c8503c', px - 0.2, py + 0.36, pz + dz], [0.05, 0.05, 0.06, '#f2efe8', px - 0.1, py + 0.4, pz + dz]); }
    scene.add(merged(L));
  }
  // 樹：山坡上撒一些小樹
  {
    const N = 2600, im = new T.InstancedMesh(new T.ConeGeometry(0.035, 0.12, 5), LAM(0x2f5a36), N), m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(); let n = 0, guard = 0;
    const TW = MAP.hexes.filter(h => h.t === 'town' || h.t === 'city' || h.t === 'port').map(h => hexXZ(h.c + ',' + h.r)), townAt = (x, z) => TW.some(t => Math.hypot(t[0] - x, t[1] - z) < 0.5);
    while (n < N && guard++ < 40000) {
      const x = rnd(-2, W + 3.5), z = rnd(-2.5, D + 3), y = heightAt(x, z); if (y < 0.07 || rnd(0, 1) > Math.min(1, y * 2.2) || townAt(x, z)) continue;
      const k = rnd(0.7, 1.5); p.set(x, y + 0.055 * k, z); s.set(k, k, k); m4.compose(p, q, s); im.setMatrixAt(n++, m4);
    }
    im.count = n; scene.add(im);
  }
  // 橋：橋面、橋墩；淡江大橋一根高塔加斜張鋼索，關渡大橋三個紅色拱
  const bridges = {};
  for (const l of MAP.links) {
    if (l.type !== 'bridge') continue;
    const [ax, az] = hexXZ(l.a.join(',')), [bx, bz] = hexXZ(l.b.join(',')), len = Math.hypot(bx - ax, bz - az), g = new T.Group(), y = 0.11;
    g.position.set((ax + bx) / 2, 0, (az + bz) / 2); g.rotation.y = -Math.atan2(bz - az, bx - ax);
    const end = len * 0.3, mid = new T.Group(), bar = new T.Group(); g.add(mid, bar);
    box(g, end, 0.025, 0.1, 0xe8e6e0, -len / 2 + end / 2, y, 0); box(g, end, 0.025, 0.1, 0xe8e6e0, len / 2 - end / 2, y, 0); box(mid, len - end * 2, 0.025, 0.1, 0xe8e6e0, 0, y, 0);
    for (let i = 1; i < 6; i++) box(i === 3 ? mid : g, 0.03, y, 0.06, 0xbfbdb6, -len / 2 + len * i / 6, y / 2, 0);
    if (l.id === 'tamkang') {
      const tx = -len * 0.12; box(mid, 0.05, 1.0, 0.05, 0xf4f2ee, tx, y + 0.5, 0);
      const pts = []; for (let i = 1; i <= 6; i++) { pts.push(tx, y + 1.0 - i * 0.07, 0, tx + i * len * 0.085, y + 0.02, 0); pts.push(tx, y + 1.0 - i * 0.07, 0, tx - i * len * 0.045, y + 0.02, 0); }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); mid.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xffffff })));
    } else {
      for (let i = -1; i <= 1; i++) { const a = new T.Mesh(new T.TorusGeometry(len / 6.4, 0.014, 6, 14, Math.PI), LAM(0xc9302b)); a.position.set(i * len / 3.2, y, 0); a.castShadow = true; (i === 0 ? mid : g).add(a); }
    }
    for (let i = -1; i <= 1; i++) { box(bar, 0.03, 0.06, 0.12, i ? 0xf0f0f0 : 0xff8a1f, i * 0.09, y + 0.045, 0); }
    bar.visible = false; scene.add(g); bridges[l.id] = { mid, bar };
  }
  function setLinks(st) { for (const id of Object.keys(bridges)) { const s = st[id] || {}; bridges[id].mid.visible = s.state !== 'blown'; bridges[id].bar.visible = s.state === 'blocked'; } render(); }

  const SIDE = { red: { main: 0xc23a30, dark: 0x7d221c, lite: 0xe0685f }, blue: { main: 0x2f66b8, dark: 0x1b3f78, lite: 0x6a9be0 } };
  const HEAD = new T.SphereGeometry(0.02, 8, 6), HELM = new T.SphereGeometry(0.024, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), CYL = new T.CylinderGeometry(1, 1, 1, 12), DARK = 0x2a2c2a, STEEL = 0x4a4f54;
  // 隧道口：台64線鑽進觀音山的兩個洞口
  {
    const t = MAP.tunnel, ax = t.a[0] / 100, az = t.a[1] / 100, bx = t.b[0] / 100, bz = t.b[1] / 100, ang = -Math.atan2(bz - az, bx - ax);
    for (const [x, z, dir] of [[ax, az, 1], [bx, bz, -1]]) {
      const g = new T.Group(), y = heightAt(x, z); g.position.set(x, y - 0.02, z); g.rotation.y = ang;
      box(g, 0.05, 0.2, 0.3, 0x8d8f92, 0, 0.1, 0); box(g, 0.07, 0.05, 0.34, 0xb9bcc0, 0, 0.21, 0); box(g, 0.052, 0.13, 0.16, 0x111111, -0.004 * dir, 0.065, 0);
      box(g, 0.25, 0.012, 0.14, 0x3a3a3a, -0.13 * dir, 0.02, 0); scene.add(g);
    }
  }
  // 外海的船：兩艘登陸艦靠近灘頭，兩艘護衛的軍艦在外圍（裝飾用，不是棋子）
  {
    const ship = (k, type, rot) => {
      const [x, z] = hexXZ(k), g = new T.Group(); g.position.set(x, 0.012, z); g.rotation.y = rot;
      if (type === 'lst') {       // 登陸艦：方頭、平甲板、艦尾有艦橋
        box(g, 0.62, 0.07, 0.16, 0x7d858c, 0, 0.035, 0); box(g, 0.1, 0.09, 0.16, 0x8f979e, 0.31, 0.045, 0); box(g, 0.14, 0.11, 0.13, 0xa7aeb4, -0.2, 0.125, 0); box(g, 0.05, 0.05, 0.09, 0xa7aeb4, -0.2, 0.2, 0);
        box(g, 0.012, 0.14, 0.012, 0x4a4f54, -0.2, 0.28, 0); for (let i = 0; i < 3; i++) box(g, 0.07, 0.035, 0.05, [0x4b5d3a, 0x5a6b45, 0x3f4f33][i], 0.02 + i * 0.09, 0.09, i % 2 ? 0.03 : -0.03);
      } else {                    // 軍艦：細長船身、艦橋、桅杆、艦砲
        box(g, 0.74, 0.06, 0.1, 0x6f7880, 0, 0.03, 0); box(g, 0.12, 0.05, 0.06, 0x6f7880, 0.4, 0.035, 0); box(g, 0.2, 0.08, 0.085, 0x98a1a8, -0.02, 0.1, 0); box(g, 0.09, 0.06, 0.07, 0xaab2b8, 0.0, 0.17, 0);
        box(g, 0.012, 0.2, 0.012, 0x4a4f54, -0.01, 0.3, 0); box(g, 0.05, 0.012, 0.1, 0x4a4f54, -0.01, 0.34, 0); box(g, 0.05, 0.035, 0.045, 0x59626a, 0.25, 0.078, 0); cyl(g, 0.007, 0.1, 0x3a3f44, 0.31, 0.085, 0, 'x'); box(g, 0.1, 0.04, 0.06, 0x8a939a, -0.24, 0.08, 0);
      }
      box(g, 0.07, 0.04, 0.004, 0xc23a30, -0.33, 0.16, 0); box(g, 0.006, 0.12, 0.006, 0x4a4f54, -0.365, 0.12, 0);
      const wake = new T.Mesh(new T.PlaneGeometry(0.5, 0.16), new T.MeshBasicMaterial({ color: 0xe8f4fa, transparent: true, opacity: 0.35 })); wake.rotation.x = -Math.PI / 2; wake.position.set(-0.55, 0.002, 0); g.add(wake); scene.add(g);
    };
    ship('0,5', 'lst', 0.75); ship('1,5', 'lst', 0.6); ship('0,3', 'war', 0.5); ship('2,2', 'war', 0.25); ship('1,1', 'war', 0.1); ship('4,1', 'war', -0.2);
  }

  // ---------- 部隊模型 ----------
  function cyl(g, r, len, c, x, y, z, axis) { const m = new T.Mesh(CYL, LAM(c)); m.scale.set(r, len, r); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'z') m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
  function soldier(g, c, x, z, rot) {     // 小兵：腿、身體、背包、手臂、頭、鋼盔、步槍
    const s = new T.Group(); s.position.set(x, 0.05, z); s.rotation.y = rot || 0; g.add(s);
    box(s, 0.018, 0.06, 0.02, 0x3d4236, 0, 0.03, -0.013); box(s, 0.018, 0.06, 0.02, 0x3d4236, 0, 0.03, 0.013);
    box(s, 0.034, 0.065, 0.05, c.main, 0, 0.093, 0); box(s, 0.022, 0.05, 0.036, 0x4f5540, -0.028, 0.098, 0);
    box(s, 0.016, 0.05, 0.014, c.dark, 0.006, 0.095, -0.033); box(s, 0.016, 0.05, 0.014, c.dark, 0.006, 0.095, 0.033);
    const h = new T.Mesh(HEAD, LAM(0xd9b08c)); h.position.set(0, 0.145, 0); h.castShadow = true; s.add(h);
    const k = new T.Mesh(HELM, LAM(c.dark)); k.position.set(0, 0.146, 0); k.castShadow = true; s.add(k);
    const r = box(s, 0.085, 0.01, 0.01, DARK, 0.035, 0.105, 0.022); r.rotation.z = 0.35;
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
    const rim = new T.Mesh(CYL, LAM(c.main)); rim.scale.set(0.34, 0.03, 0.34); rim.position.y = 0.015; rim.castShadow = true; g.add(rim);
    const b = new T.Mesh(CYL, LAM(0xd9d4c6)); b.scale.set(0.3, 0.05, 0.3); b.position.y = 0.025; b.receiveShadow = true; g.add(b);
    const m = new T.Group(); g.add(m); m.rotation.y = u.side === 'red' ? -0.5 : Math.PI + 0.5; m.scale.setScalar(1.25); m.position.y = -0.0125;
    if (t === 'arm') tank(m, c, 0.92);
    else if (t === 'heavy') { tank(m, c, 1.02); box(m, 0.2, 0.012, 0.012, c.lite, 0, 0.13, 0.068); box(m, 0.2, 0.012, 0.012, c.lite, 0, 0.13, -0.068); }
    else if (t === 'mech') {            // 輪型裝甲車：八輪、斜車頭、小砲塔
      wheels(m, [-0.12, -0.04, 0.04, 0.12], 0.075, 0.03); box(m, 0.33, 0.07, 0.12, c.main, 0, 0.135, 0); const f = box(m, 0.09, 0.012, 0.12, c.lite, 0.165, 0.14, 0); f.rotation.z = -0.6;
      box(m, 0.2, 0.02, 0.1, c.dark, -0.04, 0.178, 0); box(m, 0.07, 0.04, 0.07, c.dark, 0.03, 0.205, 0); cyl(m, 0.006, 0.14, STEEL, 0.12, 0.21, 0, 'x'); box(m, 0.02, 0.03, 0.08, DARK, -0.17, 0.13, 0);
    } else if (t === 'eng') {           // 工兵車：履帶底盤、推土鏟、挖斗手臂
      tracks(m, 0.28, 0.075, 0.9); box(m, 0.24, 0.06, 0.12, c.main, -0.01, 0.125, 0); box(m, 0.09, 0.06, 0.09, c.dark, -0.06, 0.185, 0);
      box(m, 0.025, 0.09, 0.2, 0xe8b530, 0.19, 0.09, 0); box(m, 0.06, 0.014, 0.014, DARK, 0.15, 0.1, 0.06); box(m, 0.06, 0.014, 0.014, DARK, 0.15, 0.1, -0.06);
      const a1 = box(m, 0.16, 0.018, 0.018, 0xe8b530, 0.04, 0.24, 0); a1.rotation.z = 0.6; const a2 = box(m, 0.1, 0.016, 0.016, 0xe8b530, 0.135, 0.25, 0); a2.rotation.z = -0.9; box(m, 0.035, 0.03, 0.04, DARK, 0.165, 0.2, 0);
    } else if (t === 'air') {           // 直升機：機身、尾桁、旋翼、滑橇，旁邊兩個兵
      const h = new T.Group(); h.position.y = 0.26; m.add(h);
      box(h, 0.2, 0.075, 0.085, c.main, 0, 0.06, 0); box(h, 0.07, 0.05, 0.08, 0x9fd0e8, 0.1, 0.065, 0); box(h, 0.2, 0.022, 0.026, c.dark, -0.18, 0.075, 0); box(h, 0.02, 0.07, 0.012, c.dark, -0.27, 0.105, 0);
      cyl(h, 0.008, 0.04, DARK, 0, 0.115, 0); box(h, 0.46, 0.006, 0.025, DARK, 0, 0.138, 0); box(h, 0.025, 0.006, 0.46, DARK, 0, 0.138, 0); box(h, 0.006, 0.09, 0.012, DARK, -0.275, 0.11, 0.012);
      for (const z of [-0.05, 0.05]) { box(h, 0.18, 0.008, 0.008, DARK, 0, 0.0, z); box(h, 0.008, 0.03, 0.008, DARK, 0.05, 0.015, z); box(h, 0.008, 0.03, 0.008, DARK, -0.05, 0.015, z); }
      soldier(m, c, 0.05, 0.14, 0.3); soldier(m, c, -0.06, -0.14, -0.2);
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
    const key = [u.side, u.ch, u.str, u.max, u.exposed ? 1 : 0, u.sel ? 1 : 0, u.has ? 1 : 0, u.tgt ? 1 : 0].join('|'); if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = 160; c.height = 170; const g = c.getContext('2d'), X = 80, Y = 104, r = 16, s = 92, x0 = X - 46, y0 = Y - 46;
    g.beginPath(); g.moveTo(x0 + r, y0); g.arcTo(x0 + s, y0, x0 + s, y0 + s, r); g.arcTo(x0 + s, y0 + s, x0, y0 + s, r); g.arcTo(x0, y0 + s, x0, y0, r); g.arcTo(x0, y0, x0 + s, y0, r); g.closePath();
    g.fillStyle = u.side === 'blue' ? '#1f5fb4' : '#c62f2b'; g.fill();
    if (u.tgt) { g.lineWidth = 20; g.strokeStyle = '#ff2a1f'; g.stroke(); }
    g.lineWidth = u.sel ? 11 : (u.has ? 9 : 5); g.strokeStyle = u.sel ? '#ffd866' : (u.has ? '#19c37d' : '#ffffff'); g.stroke();
    g.fillStyle = '#fff'; g.font = '800 46px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(u.ch, X, Y - 8);
    for (let i = 0; i < u.max; i++) { g.beginPath(); g.arc(X - (u.max - 1) * 10 + i * 20, Y + 30, 7, 0, Math.PI * 2); g.fillStyle = i < u.str ? '#fff' : 'rgba(0,0,0,.4)'; g.fill(); }
    if (u.exposed) { g.fillStyle = '#ffd400'; g.fillRect(X - 38, 14, 76, 32); g.fillStyle = '#222'; g.font = '800 24px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText('暴露', X, 31); }
    return (texCache[key] = new T.CanvasTexture(c));
  }
  const RING = new T.RingGeometry(0.33, 0.4, 28), ringMat = {}, RM = c => ringMat[c] || (ringMat[c] = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
  const units = new Map();
  function setUnits(list) {
    const seen = new Set();
    for (const u of list) {
      seen.add(u.id); let o = units.get(u.id);
      if (!o) {
        const g = model(u), tag = new T.Sprite(new T.SpriteMaterial({ depthTest: false, transparent: true })); tag.scale.set(0.6, 0.6375, 1); tag.center.set(0.5, 0); tag.position.y = u.type === 'air' ? 0.6 : 0.4; tag.renderOrder = 10; g.add(tag);
        const ring = new T.Mesh(RING, RM(0xffffff)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; ring.renderOrder = 5; g.add(ring);
        g.traverse(x => { x.userData.uid = u.id; }); scene.add(g); o = { g, tag, ring }; units.set(u.id, o);
      }
      o.tag.material.map = tagTex(u); o.tag.material.needsUpdate = true;
      const rc = u.tgt ? 0xff2a1f : (u.sel ? 0xffd866 : (u.has ? 0x19c37d : (u.exposed ? 0xffd400 : 0))); o.ring.visible = !!rc; if (rc) o.ring.material = RM(rc);
      const x = u.px / 100, z = u.py / 100; o.d = { id: u.id, k: u.k, x, z, y: heightAt(x, z) + 0.01, slot: u.slot, n: u.n };
    }
    units.forEach((o, id) => { if (!seen.has(id)) { scene.remove(o.g); units.delete(id); } });
    render();
  }

  // 地名與橋名：永遠面向鏡頭的小字牌，不會被山坡扭曲
  const labels = new T.Group(); scene.add(labels); let labelKey = '';
  function setLabels(list) {
    const key = JSON.stringify(list); if (key === labelKey) return; labelKey = key;
    while (labels.children.length) { const c = labels.children.pop(); c.material.map.dispose(); c.material.dispose(); }
    for (const L of list) {
      const fs = L.big ? 34 : 28, c = document.createElement('canvas'), g = c.getContext('2d'); g.font = '800 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
      const w = Math.ceil(g.measureText(L.text).width) + 20; c.width = w; c.height = fs + 16; g.font = '800 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = L.dark ? 'rgba(0,0,0,.85)' : 'rgba(255,255,255,.92)'; g.strokeText(L.text, w / 2, c.height / 2 + 1); g.fillStyle = L.color || '#14202b'; g.fillText(L.text, w / 2, c.height / 2 + 1);
      const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, transparent: true })); const k = 0.0062;
      sp.scale.set(w * k, c.height * k, 1); sp.center.set(0.5, 1); sp.position.set(L.x / 100, heightAt(L.x / 100, L.y / 100) + (L.up || 0), L.y / 100 + 0.42); sp.renderOrder = 8; labels.add(sp);
    }
    render();
  }

  // ---------- 鏡頭 ----------
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 400);
  const home = { az: 0.2, pol: 0.84, dist: 12.4, tx: W / 2 - 0.2, tz: D / 2 + 0.2 }, cam = Object.assign({}, home);
  let need = false;
  function frame() {
    need = false;
    cam.pol = Math.max(0.08, Math.min(1.42, cam.pol)); cam.dist = Math.max(3.2, Math.min(30, cam.dist)); cam.tx = Math.max(-1, Math.min(W + 1, cam.tx)); cam.tz = Math.max(-1, Math.min(D + 1, cam.tz));
    const s = Math.sin(cam.pol), ty = heightAt(cam.tx, cam.tz);
    camera.position.set(cam.tx + cam.dist * s * Math.sin(cam.az), ty + cam.dist * Math.cos(cam.pol), cam.tz + cam.dist * s * Math.cos(cam.az)); camera.lookAt(cam.tx, ty, cam.tz);
    const rx = Math.cos(cam.az), rz = -Math.sin(cam.az);      // 同一格兩個單位沿畫面左右排開
    units.forEach(o => { const d = o.d, off = (d.slot - (d.n - 1) / 2) * 0.5; o.g.position.set(d.x + rx * off, d.y, d.z + rz * off); o.g.scale.setScalar(d.n > 1 ? 0.82 : 1); });
    renderer.render(scene, camera);
  }
  const render = () => { if (!need) { need = true; requestAnimationFrame(frame); } };
  function resize() { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render(); }
  if (root.ResizeObserver) new ResizeObserver(resize).observe(el); root.addEventListener('resize', resize);
  // 貼圖：自然色地形 + 目前的格線、箭頭、標記
  const base = new Image(); let baseOk = false, ovImg = null, seq = 0;
  function paint() { if (baseOk) cx.drawImage(base, 0, 0, TC, TC); if (ovImg) cx.drawImage(ovImg, OV.x, OV.y, OV.w, OV.h); tex.needsUpdate = true; render(); }
  base.onload = () => { baseOk = true; paint(); }; base.src = hm.img;
  function setOverlay(svg) {
    const my = ++seq, im = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    im.onload = () => { URL.revokeObjectURL(url); if (my === seq) { ovImg = im; paint(); } }; im.onerror = () => { URL.revokeObjectURL(url); }; im.src = url;
  }
  // 操作：拖曳旋轉、滾輪或兩指縮放、右鍵或兩指拖曳平移、輕點選取
  const dom = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, mid = null;
  const pan = (dx, dy) => { const k = cam.dist * 0.0016, rx = Math.cos(cam.az), rz = -Math.sin(cam.az), fx = -Math.sin(cam.az), fz = -Math.cos(cam.az); cam.tx += (-dx * rx + dy * fx) * k; cam.tz += (-dx * rz + dy * fz) * k; };
  dom.addEventListener('contextmenu', e => e.preventDefault());
  dom.addEventListener('pointerdown', e => { dom.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); if (pts.size === 1) moved = 0; pinch = 0; mid = null; });
  dom.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) { if (p.b === 2 || p.sh) pan(dx, dy); else if (moved > 6) { cam.az -= dx * 0.006; cam.pol -= dy * 0.005; } }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch) cam.dist *= pinch / d; pinch = d; if (mid) pan(m.x - mid.x, m.y - mid.y); mid = m; }
    render();
  });
  const up = e => { const p = pts.get(e.pointerId); if (!p) return; const single = pts.size === 1; pts.delete(e.pointerId); pinch = 0; mid = null; if (single && moved <= 6 && p.b !== 2 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
  dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  dom.addEventListener('wheel', e => { e.preventDefault(); cam.dist *= Math.exp(e.deltaY * 0.0012); render(); }, { passive: false });
  const ray = new T.Raycaster();
  function pick(clientX, clientY) {
    const r = dom.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((clientX - r.left) / r.width * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), camera);
    const hs = [], got = new Set();
    for (const h of ray.intersectObjects([...units.values()].map(o => o.g), true)) { const id = h.object.userData.uid; if (id && !got.has(id)) { got.add(id); hs.push({ k: units.get(id).d.k, id }); } }
    const hit = ray.intersectObject(terrain)[0];
    cb.onPick(hs, hit ? cb.hexAt(hit.point.x * 100, hit.point.z * 100) : null);
  }
  resize();
  return { setOverlay, setUnits, setLinks, setLabels, resize, render,
    turn: d => { cam.az += d; render(); }, zoom: f => { cam.dist *= f; render(); }, tilt: d => { cam.pol += d; render(); }, reset: () => { Object.assign(cam, home); render(); }, view: o => { Object.assign(cam, o); render(); } };
}
root.make3D = make3D;
})(typeof window !== 'undefined' ? window : globalThis);
