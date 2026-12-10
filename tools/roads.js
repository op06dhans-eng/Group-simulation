  // 道路：沿著路線鋪一條貼著地面的路面（柏油、路肩、白色邊線、黃色分隔線），不再只是畫在地形貼圖上的一條色帶
  const roadMeshes = [], roadTexC = {};
  const roadTex = (tac, exp) => { const key = (tac ? 't' : 'g') + (exp ? 'e' : 'n'); if (roadTexC[key]) return roadTexC[key];
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
    if (tac) { g.fillStyle = '#0d0d12'; g.fillRect(0, 0, 64, 128); g.fillStyle = exp ? '#ff8a1f' : '#ffd91a'; g.fillRect(8, 0, 48, 128); g.fillStyle = '#0d0d12'; for (const y of [0, 64]) g.fillRect(30, y, 4, 36); }
    else { g.fillStyle = '#d9d3c3'; g.fillRect(0, 0, 64, 128); g.fillStyle = exp ? '#3f454c' : '#50565c'; g.fillRect(5, 0, 54, 128);
      let sd = 5; for (let i = 0; i < 300; i++) { sd = sd * 16807 % 2147483647; const x = 5 + sd % 54; sd = sd * 16807 % 2147483647; g.fillStyle = sd % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(x, sd % 128, 2, 3); }
      g.fillStyle = '#f5f5f0'; g.fillRect(8, 0, 3, 128); g.fillRect(53, 0, 3, 128);
      if (exp) { g.fillStyle = '#f2c230'; g.fillRect(29, 0, 2, 128); g.fillRect(33, 0, 2, 128); g.fillStyle = '#f5f5f0'; for (const y of [0, 64]) { g.fillRect(19, y, 2, 36); g.fillRect(43, y, 2, 36); } }
      else { g.fillStyle = '#f2c230'; for (const y of [0, 64]) g.fillRect(31, y, 2, 38); } }
    const t = new T.CanvasTexture(c); t.wrapT = T.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return (roadTexC[key] = t); };
  {
    const tn = MAP.tunnel, inTunnel = (x, z) => tn && x * 100 > Math.min(tn.a[0], tn.b[0]) && x * 100 < Math.max(tn.a[0], tn.b[0]) && Math.abs(z * 100 - tn.a[1]) < 14;
    for (const r of (MAP.roadlines || [])) {
      const exp = r.cls === 'exp', wd = exp ? 0.115 : 0.08, P = r.pts.map(p => [p[0] / 100, p[1] / 100]), S = [];
      for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.035)); for (let j = 0; j < n; j++) S.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
      S.push(P[P.length - 1]);
      const runs = []; let cur = null;
      S.forEach((p, i) => { const ok = heightAt(p[0], p[1]) > 0.004 && !inTunnel(p[0], p[1]); if (ok) { if (!cur) runs.push(cur = []); cur.push(i); } else cur = null; });
      const pos = [], uv = [], idx = []; let dist = 0;
      for (const run of runs) { if (run.length < 3) continue; const base = pos.length / 3;
        run.forEach((i, n) => { const a = S[Math.max(run[0], i - 1)], b = S[Math.min(run[run.length - 1], i + 1)], p = S[i]; let tx = b[0] - a[0], tz = b[1] - a[1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
          if (n) dist += Math.hypot(p[0] - S[i - 1][0], p[1] - S[i - 1][1]);
          const lx = p[0] - tz * wd / 2, lz = p[1] + tx * wd / 2, rx = p[0] + tz * wd / 2, rz = p[1] - tx * wd / 2, y = Math.max(heightAt(lx, lz), heightAt(rx, rz), heightAt(p[0], p[1])) + 0.008;
          pos.push(lx, y, lz, rx, y, rz); uv.push(0, dist / 0.26, 1, dist / 0.26);
          if (n) { const k = base + n * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: roadTex(false, exp), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide })); m.receiveShadow = true; m.userData.exp = exp; scene.add(m); roadMeshes.push(m);
    }
  }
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
