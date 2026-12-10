  // ---------- 第二種畫面：數位戰術圖台（深色）。地形只留明暗和等高線，樓房變成發亮的線框，雲和水波收起來 ----------
  let skin = 'game', tacCv = null;
  const TACBG = 0x060b0d, tacMat = new Map(), tacDark = new T.Color(0x0e2227);
  const TACWIN = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffffff';
    for (let i = 0; i < 64; i += 16) { g.fillRect(i + 15, 0, 1, 64); g.fillRect(0, i + 15, 64, 1); } g.fillStyle = '#0a0a0a'; g.fillRect(0, 60, 3, 4);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
  function tacBase() {
    const N = 1300, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
    let wm = null; try { const wi = waterU.mask.value && waterU.mask.value.image; if (wi && wi.width) { const wc = document.createElement('canvas'); wc.width = wc.height = N; const wg = wc.getContext('2d'); wg.drawImage(wi, 0, 0, N, N); wm = wg.getImageData(0, 0, N, N).data; } } catch (e) { wm = null; }
    const H = new Float32Array(N * N), fw = (hm.w - 1) / (N - 1), fh = (hm.h - 1) / (N - 1), raw = (i, j) => hb.charCodeAt(j * hm.w + i), mpp = hm.span / N;
    for (let y = 0; y < N; y++) { const fy = y * fh, j = Math.min(hm.h - 2, Math.floor(fy)), b = fy - j;
      for (let x = 0; x < N; x++) { const fx = x * fw, i = Math.min(hm.w - 2, Math.floor(fx)), a = fx - i; H[y * N + x] = ((raw(i, j) * (1 - a) + raw(i + 1, j) * a) * (1 - b) + (raw(i, j + 1) * (1 - a) + raw(i + 1, j + 1) * a) * b) / 255 * hm.max; } }
    const wet = n => wm ? wm[n * 4] > 107 : H[n] < 1, GK = Math.round(2000 / mpp);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const n = y * N + x, nr = x < N - 1 ? n + 1 : n, nd = y < N - 1 ? n + N : n, h = H[n], hr = H[nr], hd = H[nd], w = wet(n), edge = w !== wet(nr) || w !== wet(nd);
      let r, gg, b;
      if (w) { r = 7; gg = 28; b = 46; }
      else { const t = Math.min(1, h / 600), sh = Math.max(0.5, Math.min(1.7, 0.85 + ((h - hr) + (h - hd)) / mpp * 1.5)); r = (22 + 46 * t) * sh; gg = (36 + 50 * t) * sh; b = (33 + 34 * t) * sh;
        const l0 = Math.floor(h / 40), l1 = Math.max(Math.floor(hr / 40), Math.floor(hd / 40)), l2 = Math.min(Math.floor(hr / 40), Math.floor(hd / 40));
        if (l0 !== l1 || l0 !== l2) { const top = Math.max(l0, l1); if (top % 5 === 0) { r = 150; gg = 235; b = 160; } else { r = r * 0.35 + 56; gg = gg * 0.35 + 110; b = b * 0.35 + 66; } } }
      if (edge) { r = 80; gg = 185; b = 235; }
      else if (x % GK === 0 || y % GK === 0) { const k = w ? 0.22 : 0.3; r += (90 - r) * k; gg += (225 - gg) * k; b += (225 - b) * k; }
      d[n * 4] = r; d[n * 4 + 1] = gg; d[n * 4 + 2] = b; d[n * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }
  function setSkin(name) {
    name = name === 'tac' ? 'tac' : 'game'; if (name === skin) return; skin = name; const tac = skin === 'tac';
    scene.background.set(tac ? TACBG : HAZE); scene.fog.color.set(tac ? TACBG : HAZE);
    clouds.forEach(c => { c.g.visible = !tac; });
    for (const m of [VC, BGM[0]]) { if (!m) continue; m.vertexColors = tac ? false : m === VC; m.map = tac ? null : WIN; m.color.set(tac ? 0x122429 : 0xffffff); m.emissive.set(tac ? 0x35c4cc : 0x000000); m.emissiveMap = tac ? TACWIN : null; m.needsUpdate = true; }
    if (BGM[1]) BGM[1].color.set(tac ? 0x122429 : 0xd8d4cc);
    SHIPM.color.set(tac ? 0x5d8796 : 0xffffff); SHIPM.emissive.set(tac ? 0x08161a : 0x000000);
    const keep = new Set(); for (const id of Object.keys(bridges)) bridges[id].g.traverse(x => keep.add(x));
    const dim = m => { let k = tacMat.get(m); if (!k) { k = m.clone(); k.color.lerp(tacDark, 0.7); k.emissive.set(0x071417); tacMat.set(m, k); } return k; };
    scene.traverse(o => {
      if (o.userData.sky) o.visible = !tac; if (o.userData.gnd) o.material.color.set(tac ? TACBG : HAZE);
      if (!o.isMesh || o.userData.uid !== undefined || keep.has(o)) return;
      if (!tac) { if (o.userData.m0) { o.material = o.userData.m0; o.userData.m0 = null; } return; }
      const m = o.material; if (Array.isArray(m) || !m.isMeshLambertMaterial || m.transparent || m === VC || m === SHIPM || m === terrMat || BGM.includes(m)) return;
      o.userData.m0 = m; o.material = dim(m);
    });
    shadowDirty = true; paint();
  }
