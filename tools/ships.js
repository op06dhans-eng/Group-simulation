  // 外海的船（裝飾用，不是棋子）：兩艘船塢登陸艦靠近灘頭，四艘巡防艦在外圍警戒，幾艘登陸艇正往灘頭開。
  // 船身是「船形輪廓往上拉高」：尖艦艏、往外飄的舷側、內收的艦艉；上層結構用上窄下寬的梯形塊。每艘船最後合成一個物件，畫起來才快
  {
    const HG = 0x8d959c, HG2 = 0xa6aeb4, HG3 = 0x979fa6, DK = 0x596067, DK2 = 0x464c52, BK = 0x22262a, GLS = 0x16222e, RAD = 0x3b434a, WH = 0xf1f3f4, KH = 0x55613f, KH2 = 0x66734a, RD = 0x7c2622;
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
    const bake = P => {
      const pos = [], nor = [], col = [], c = new T.Color(), v = new T.Vector3(), nm = new T.Matrix3();
      for (const [geo, hex, m] of P) { const g = geo.userData.ni || (geo.userData.ni = geo.index ? geo.toNonIndexed() : geo), p = g.attributes.position, n = g.attributes.normal; c.set(hex); nm.getNormalMatrix(m);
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
      t(0.11, 0.026, 0.07, HG2, 0.105, y1 + 0.013, 0, 0.84, 0.86, -0.06); t(0.07, 0.022, 0.064, HG2, 0.108, y2 + 0.011, 0, 0.8, 0.84, -0.08); b(0.066, 0.0065, 0.0615, GLS, 0.106, y2 + 0.013, 0);   // 艦橋與窗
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
      const K = kit(), { b, t, cy, sp, add } = K, L = 0.76, B = 0.15, H = 0.07, D = 0.082, y1 = D + 0.062;
      add(hullGeo(L * 1.004, B * 1.02, 0.013, 0.17, 0.96, 0.9, 0.25), BK, 0, 0, 0, 1, 1, 1); add(hullGeo(L, B, H, 0.17, 0.96, 0.84, 0.3), HG, 0, 0.008, 0, 1, 1, 1); add(hullGeo(L * 0.985, B * 0.93, 0.004, 0.165, 0.96, 1, 0), DK, 0, 0.078, 0, 1, 1, 1);
      for (const s of [-1, 1]) b(0.5, 0.004, 0.002, DK2, -0.05, 0.05, s * 0.0745);                                                               // 舷側的飾條
      cy(0.0012, 0.03, BK, 0.365, D + 0.015, 0); for (const z of [-0.02, 0.02]) { b(0.02, 0.008, 0.012, DK2, 0.3, D + 0.004, z); cy(0.006, 0.01, RAD, 0.275, D + 0.005, z, Math.PI / 2); }   // 錨機
      cy(0.011, 0.008, HG3, 0.225, D + 0.004, 0); sp(0.009, 0.012, 0.009, WH, 0.225, D + 0.018, 0);                                              // 艦艏近迫武器
      t(0.25, 0.062, 0.14, HG2, 0.035, D + 0.031, 0, 0.9, 0.86, -0.02); for (const h of [0.02, 0.042]) b(0.2, 0.0045, 0.14 * (1 - 0.14 * h / 0.062) + 0.002, GLS, 0.03, D + h, 0);   // 上層結構與兩排舷窗
      t(0.085, 0.026, 0.118, HG2, 0.1, y1 + 0.013, 0, 0.8, 0.84, -0.08); b(0.08, 0.007, 0.111, GLS, 0.098, y1 + 0.015, 0);                         // 艦橋
      for (const [x, h, dome] of [[0.055, 0.085, 0], [-0.045, 0.07, 1]]) { t(0.042, h, 0.042, HG3, x, y1 + h / 2, 0, 0.42, 0.42); for (const z of [-0.016, 0.016]) b(0.016, 0.016, 0.002, RAD, x, y1 + h * 0.45, z);
        if (dome) sp(0.012, 0.012, 0.012, WH, x, y1 + h + 0.008, 0); else { b(0.044, 0.014, 0.005, RAD, x, y1 + h + 0.008, 0, 0.4); cy(0.0014, 0.04, BK, x, y1 + h + 0.03, 0); } }   // 兩座封閉式桅杆
      for (const [x, z] of [[0.005, 0.038], [-0.02, -0.038]]) { t(0.034, 0.036, 0.028, HG2, x, y1 + 0.018, z, 0.75, 0.8, -0.15); b(0.022, 0.005, 0.018, BK, x - 0.004, y1 + 0.038, z); }   // 左右錯開的煙囪
      for (const s of [-1, 1]) { sp(0.024, 0.008, 0.009, 0x353a3f, -0.02, D + 0.03, s * 0.073); b(0.004, 0.016, 0.004, RAD, 0.006, D + 0.034, s * 0.072); b(0.004, 0.016, 0.004, RAD, -0.046, D + 0.034, s * 0.072); }   // 舷側小艇
      cy(0.005, 0.045, RAD, -0.105, D + 0.0225, 0.05); add(BOX, 0xd6a21e, -0.14, D + 0.052, 0.05, 0.085, 0.005, 0.006, 0, 0, 0.22);                // 吊車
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
    const put = (g, x, z, rot, k) => { g.position.set(x, 0.006, z); g.rotation.y = rot; g.scale.setScalar(k || 1); g.userData.ship = 1; scene.add(g); };
    const beach = hexXZ('1,7'), amph = [['0,5', 0.75, true], ['1,5', 0.6, false]];
    for (const [k, rot, h] of amph) { const [x, z] = hexXZ(k); put(lpd(h), x, z, rot, 1.05); }
    [['0,3', 0.5, true], ['2,2', 0.25, false], ['1,1', 0.1, true], ['4,1', -0.2, false]].forEach(([k, rot, h]) => { const [x, z] = hexXZ(k); put(frigate(h), x, z, rot, 1); });
    for (const [k, f, off] of [['0,5', 0.5, -0.16], ['0,5', 0.78, 0.1], ['1,5', 0.45, 0.2], ['1,5', 0.72, -0.05], ['1,5', 0.3, -0.22]]) {
      const [sx, sz] = hexXZ(k), dx = beach[0] - sx, dz = beach[1] - sz, n = Math.hypot(dx, dz), x = sx + dx * f - dz / n * off, z = sz + dz * f + dx / n * off;
      if (heightAt(x, z) < 0.004) put(lcu(), x, z, Math.atan2(-dz, dx), 1.15); }
  }
