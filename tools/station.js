      // 車站：高架站是一節有圓弧屋頂的玻璃月台，底下有穿堂、地面有入口亭、手扶梯和電梯；淡水站是平面的終點站，長長的黃色月台棚加一棟紅磚站房
      const nameTex = (nm, big) => { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 72); g.fillStyle = '#d23a2e'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 62, 256, 10);
        g.beginPath(); g.arc(34, 36, 18, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = '900 22px "Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('捷', 34, 37);
        g.fillStyle = '#20262c'; g.font = '900 ' + (nm.length > 3 ? 32 : 38) + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.fillText(nm + (big ? '' : '站'), 150, 38); return new T.CanvasTexture(c); };
      const plane = (gp, tex, w, h, x, y, z, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex })); m.position.set(x, y, z); m.rotation.y = ry; gp.add(m); return m; };
      const roofG = (() => { const g = new T.CylinderGeometry(0.046, 0.046, 1, 18, 1, true, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(Math.PI / 2); return g; })();
      const RM = new T.MeshLambertMaterial({ color: 0xf6f6f2, side: T.DoubleSide }), GL = new T.MeshLambertMaterial({ color: 0x8fd0ec, transparent: true, opacity: 0.75 });
      const STN = (mi === 0 ? MRT_ST : MRT_BR);
      m.st.forEach((i, k) => { if (mi === 1 && k === 0) return; const p = P[i]; if (p[3] < heightAt(p[0], p[2]) - 0.005) return; const y = p[3], hy = heightAt(p[0], p[2]), nm = STN[k][0];
        const gp = new T.Group(), ry = Math.atan2(-p[5], p[4]); gp.position.set(p[0], 0, p[2]); gp.rotation.y = ry; scene.add(gp);
        if (mi === 0 && k === 0) {       // 淡水終點站
          let si = 0, bd = 9; R2.forEach((q, j) => { const d = Math.hypot(q[0] - p[0], q[1] - p[2]); if (d < bd) { bd = d; si = j; } });
          const s = (Math.sin(ry) * -rivN[si][0] + Math.cos(ry) * -rivN[si][1]) > 0 ? 1 : -1, g0 = hy + 0.004;       // s：站房放在內陸那一側
          box(gp, 0.36, 0.006, 0.11, 0xcfcac0, 0, g0, 0);
          for (const z of [-0.03, 0.03]) box(gp, 0.33, 0.008, 0.022, 0xdcd8ce, 0, g0 + 0.006, z);
          for (let x = -0.15; x <= 0.151; x += 0.06) for (const z of [-0.03, 0.03]) box(gp, 0.004, 0.03, 0.004, 0x9aa0a6, x, g0 + 0.02, z);
          box(gp, 0.35, 0.005, 0.1, 0xe9c46a, 0, g0 + 0.037, 0); box(gp, 0.35, 0.003, 0.004, 0xd23a2e, 0, g0 + 0.035, 0.05); box(gp, 0.35, 0.003, 0.004, 0xd23a2e, 0, g0 + 0.035, -0.05);
          const hz = s * 0.11; box(gp, 0.2, 0.004, 0.09, 0xd8cfbf, -0.02, g0, s * 0.1);       // 站前廣場
          box(gp, 0.13, 0.05, 0.065, 0xb85a40, 0.02, g0 + 0.025, hz); box(gp, 0.132, 0.008, 0.067, 0xf2efe6, 0.02, g0 + 0.022, hz);
          for (const t of [-1, 1]) { const r = box(gp, 0.14, 0.006, 0.045, 0x5d6168, 0.02, g0 + 0.06, hz + t * 0.017); r.rotation.x = t * 0.5; }
          box(gp, 0.022, 0.09, 0.022, 0xb85a40, -0.06, g0 + 0.045, hz); box(gp, 0.026, 0.01, 0.026, 0x5d6168, -0.06, g0 + 0.095, hz);
          const ck = new T.Mesh(new T.CircleGeometry(0.008, 16), new T.MeshBasicMaterial({ color: 0xfaf6ea })); ck.position.set(-0.06, g0 + 0.075, hz + s * 0.0115); ck.rotation.y = s > 0 ? 0 : Math.PI; gp.add(ck);
          plane(gp, nameTex(nm, true), 0.085, 0.024, 0.03, g0 + 0.038, hz + s * 0.0335, s > 0 ? 0 : Math.PI);
          return; }
        const L = 0.2, el = y - hy > 0.03;
        box(gp, L, 0.008, 0.078, 0xd9d6cf, 0, y - 0.003, 0);                                     // 月台
        for (const z of [-0.036, 0.036]) { box(gp, L, 0.016, 0.004, 0xf4f4ef, 0, y + 0.007, z); const gl = new T.Mesh(BOX, GL); gl.scale.set(L * 0.9, 0.009, 0.005); gl.position.set(0, y + 0.01, z); gp.add(gl); }
        const rf = new T.Mesh(roofG, RM); rf.scale.set(L + 0.02, 0.5, 1); rf.position.set(0, y + 0.017, 0); rf.castShadow = true; gp.add(rf);      // 圓弧屋頂
        for (const z of [-0.046, 0.046]) box(gp, L + 0.02, 0.004, 0.005, 0xd23a2e, 0, y + 0.017, z);
        plane(gp, nameTex(nm), 0.07, 0.02, 0, y + 0.006, 0.0395, 0); plane(gp, nameTex(nm), 0.07, 0.02, 0, y + 0.006, -0.0395, Math.PI);
        if (el) {
          const h = y - hy, cy = hy + (y - hy) * 0.55;
          box(gp, 0.11, 0.022, 0.066, 0xf1efe8, 0, y - 0.019, 0); box(gp, 0.112, 0.005, 0.068, 0xd23a2e, 0, y - 0.03, 0);      // 穿堂
          for (const x of [-0.065, 0.065]) box(gp, 0.026, h, 0.05, 0xdedcd4, x, hy + h / 2 - 0.006, 0);                      // 橋墩
          const ev = new T.Mesh(BOX, GL); ev.scale.set(0.014, h, 0.014); ev.position.set(-0.03, hy + h / 2, 0.05); gp.add(ev); box(gp, 0.018, 0.005, 0.018, 0xd23a2e, -0.03, y, 0.05);   // 玻璃電梯
          const x0 = 0.09, x1 = 0.03, ln = Math.hypot(x0 - x1, h * 0.8), es = box(gp, ln, 0.005, 0.016, 0x9aa0a6, (x0 + x1) / 2, hy + h * 0.4, 0.055); es.rotation.z = Math.atan2(h * 0.8, x1 - x0) + Math.PI;   // 手扶梯
          box(gp, 0.04, 0.022, 0.03, 0xf4f4ef, 0.105, hy + 0.011, 0.055); box(gp, 0.046, 0.005, 0.036, 0xd23a2e, 0.105, hy + 0.024, 0.055);    // 入口亭
          box(gp, 0.003, 0.04, 0.003, 0x6a6e72, 0.135, hy + 0.02, 0.075); const sg = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.003, 16), new T.MeshLambertMaterial({ color: 0xd23a2e })); sg.rotation.x = Math.PI / 2; sg.position.set(0.135, hy + 0.043, 0.075); gp.add(sg);   // 路邊的捷運指標
        } });
