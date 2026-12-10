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
    for (const m of roadMeshes) { m.material.map = roadTex(tac, m.userData.exp); m.material.emissive.set(tac ? 0x6a5a10 : 0x000000); m.material.needsUpdate = true; }
    scene.traverse(o => { if (o.userData.sky || o.userData.tree) o.visible = !tac; if (o.userData.gnd) o.material.color.set(tac ? 0x5f6bb0 : 0xffffff); });
    shadowDirty = true; paint();
  }
