  // 捷運的高架橋、車站與列車
  const trains = [];
  {
    const L = [], DECK = '#c9c9c4', PIER = '#a9a9a4', RED = '#d23a2e';
    MRT.forEach((m, mi) => { const P = m.P, last = P.length - 1, under = mi === 0 ? Math.max(0, last - 9) : 1e9;
      const pos = [], idx = [], nor = [];
      P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(last, i + 1)]; let tx = b[0] - a[0], tz = b[2] - a[2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
        let y = p[1]; if (i > under) y = p[1] - (i - under) / (last - under) * (p[1] + 0.02);       // 最後一段往下斜進地下
        p[3] = y; p[4] = tx; p[5] = tz; const w = 0.017;
        pos.push(p[0] - tz * w, y, p[2] + tx * w, p[0] + tz * w, y, p[2] - tx * w); nor.push(0, 1, 0, 0, 1, 0);
        if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        if (i % 3 === 0 && i <= under && y - heightAt(p[0], p[2]) > 0.012) { const gy = heightAt(p[0], p[2]); L.push([0.011, y - gy, 0.011, PIER, p[0], gy + (y - gy) / 2 - 0.004, p[2]]); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      const dk = new T.Mesh(g, new T.MeshLambertMaterial({ color: DECK, side: T.DoubleSide })); dk.castShadow = true; dk.receiveShadow = true; scene.add(dk);
      const sideG = g.clone(); sideG.translate(0, -0.005, 0); const sd = new T.Mesh(sideG, new T.MeshLambertMaterial({ color: RED, side: T.DoubleSide })); scene.add(sd);       // 橋面底下一條紅色的線，遠看就認得出是紅線
      m.st.forEach((i, k) => { if (mi === 1 && k === 0) return; const p = P[i]; if (p[3] < heightAt(p[0], p[2]) - 0.005) return; const y = p[3], hy = heightAt(p[0], p[2]);
        const gp = new T.Group(); gp.position.set(p[0], 0, p[2]); gp.rotation.y = Math.atan2(-p[5], p[4]); scene.add(gp);
        box(gp, 0.15, 0.026, 0.05, 0xf1f1ec, 0, y + 0.012, 0); box(gp, 0.152, 0.006, 0.052, 0xd23a2e, 0, y + 0.003, 0); box(gp, 0.16, 0.006, 0.058, 0x8fa1ad, 0, y + 0.028, 0);
        box(gp, 0.03, Math.max(0.01, y - hy), 0.03, 0xdedcd4, 0.05, hy + (y - hy) / 2, 0.035); box(gp, 0.03, Math.max(0.01, y - hy), 0.03, 0xdedcd4, -0.05, hy + (y - hy) / 2, 0.035); });
    });
    if (L.length) scene.add(merged(L));
    const cars = (n, mi) => { const A = new T.InstancedMesh(BOX, LAM(0xffffff), n * 2), col = new T.Color(); for (let i = 0; i < n; i++) { A.setColorAt(i * 2, col.set(0xf4f4f0)); A.setColorAt(i * 2 + 1, col.set(0xd23a2e)); } A.instanceColor.needsUpdate = true; A.frustumCulled = false; A.castShadow = true; scene.add(A); return A; };
    trains.push({ m: MRT[0], n: 6, A: cars(6), s: 0.6, dir: 1, side: 1, wait: 0 }, { m: MRT[0], n: 6, A: cars(6), s: MRT[0].P.length * MRT[0].step * 0.6, dir: -1, side: -1, wait: 0 }, { m: MRT[1], n: 3, A: cars(3), s: 0.05, dir: 1, side: 1, wait: 0 });
  }
  function trainTick(dt) {
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3();
    for (const t of trains) { const M = t.m, P = M.P, len = (P.length - 1) * M.step, CL = 0.031;
      if (t.wait > 0) t.wait -= dt;
      else { const s0 = t.s; t.s += 0.42 * dt * t.dir;
        const ends = t.dir > 0 ? len - 0.02 : (t.n - 1) * CL + 0.02; if ((t.dir > 0 && t.s >= ends) || (t.dir < 0 && t.s <= ends)) { t.s = ends; t.dir = -t.dir; t.wait = 2.2; }
        else for (const i of M.st) { const ss = i * M.step + (t.dir > 0 ? 0.03 : 0.03 + (t.n - 1) * CL) * 0; if ((s0 - ss) * (t.s - ss) < 0) { t.s = ss; t.wait = 1.4; break; } } }
      for (let c = 0; c < t.n; c++) { const s = Math.max(0, Math.min(len, t.s - c * CL * t.dir)), f = s / M.step, i = Math.min(P.length - 2, Math.floor(f)), u = f - i, a = P[i], b = P[i + 1];
        const tx = a[4], tz = a[5], off = 0.0075 * t.side, x = a[0] + (b[0] - a[0]) * u - tz * off, z = a[2] + (b[2] - a[2]) * u + tx * off, y = (a[3] + (b[3] - a[3]) * u);
        const hid = y < heightAt(x, z) - 0.004;
        e.set(0, Math.atan2(-tz, tx), 0); q.setFromEuler(e); p.set(x, y + 0.0085, z); sc.set(hid ? 0 : 0.029, 0.012, 0.012); m4.compose(p, q, sc); t.A.setMatrixAt(c * 2, m4);
        p.set(x, y + 0.0045, z); sc.set(hid ? 0 : 0.0295, 0.003, 0.0125); m4.compose(p, q, sc); t.A.setMatrixAt(c * 2 + 1, m4); }
      t.A.instanceMatrix.needsUpdate = true; }
  }
