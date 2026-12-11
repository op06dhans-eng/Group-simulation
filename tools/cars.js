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
      for (const P of CARP) { const n = Math.round(P.len * (P.exp ? 4.2 : 2.8)); for (let i = 0; i < n; i++) { const r = rnd(0, 1), type = r < 0.68 ? 0 : r < 0.76 ? 1 : r < 0.85 ? 2 : 3;
        list.push({ P, s: rnd(0, P.len), dir: rnd(0, 1) < 0.5 ? 1 : -1, v: (P.exp ? rnd(0.2, 0.3) : rnd(0.12, 0.19)) * (type >= 2 ? 0.8 : 1), lane: P.exp ? (rnd(0, 1) < 0.5 ? 0.16 : 0.3) : 0.22, type, i: 0, c: type === 1 ? 0xf2c230 : type === 2 ? (rnd(0, 1) < 0.5 ? 0x2e8f4e : 0x2f6fbd) : CC[Math.floor(rnd(0, CC.length))] }); } }
      const A = new T.InstancedMesh(BOX, LAM(0xffffff), list.length), B = new T.InstancedMesh(BOX, LAM(0xffffff), list.length), col = new T.Color();
      list.forEach((c, i) => { A.setColorAt(i, col.set(c.c)); B.setColorAt(i, col.set(c.type === 3 ? 0xe6e6e2 : 0x26303a)); });
      A.userData.tree = 1; B.userData.tree = 1; A.frustumCulled = B.frustumCulled = false; scene.add(A); scene.add(B);
      carState.list = list; carState.A = A; carState.B = B; carTick(0); }
