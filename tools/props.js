  // ---------- 郊外與市區的造景：三合院、溫室、小廟、海邊的風力發電機、樓頂水塔與鐵皮加蓋、道路上跑的車 ----------
  const spin = [], cars = [];
  {
    const UB2 = hm.urb ? atob(hm.urb.data) : null, urbAt2 = (x, z) => { if (!UB2) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UB2.charCodeAt(j * hm.urb.w + i) / 255; };
    const HCX = MAP.hexes.map(h => hexXZ(h.c + ',' + h.r).concat([h.t])), nearHex = (x, z) => { let bd = 9, t = null; for (const [hx, hz, ht] of HCX) { const d = Math.hypot(hx - x, hz - z); if (d < bd) { bd = d; t = ht; } } return [bd, t]; };
    const RP = []; for (const r of (MAP.roadlines || [])) for (let i = 0; i < r.pts.length; i += 2) RP.push([r.pts[i][0] / 100, r.pts[i][1] / 100]);
    const nearRoad = (x, z, d) => RP.some(p => Math.abs(p[0] - x) < d && Math.abs(p[1] - z) < d);
    const flatAt = (x, z) => Math.abs(heightAt(x + 0.05, z) - heightAt(x - 0.05, z)) + Math.abs(heightAt(x, z + 0.05) - heightAt(x, z - 0.05));
    const okSpot = (x, z, maxH) => { const y = heightAt(x, z); if (y < 0.006 || y > maxH || flatAt(x, z) > 0.03 || urbAt2(x, z) > 0.2 || nearRoad(x, z, 0.12)) return false; const [d, t] = nearHex(x, z); if (d < 0.6 && (t === 'town' || t === 'city' || t === 'port' || d < 0.3)) return false; return true; };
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
    for (const p of RP) { if (st >= 26 || rnd(0, 1) > 0.09) continue; const x = p[0] + rnd(-1, 1) * 0.14, z = p[1] + (rnd(0, 1) < 0.5 ? -1 : 1) * 0.15, y = heightAt(x, z); if (y < 0.006 || y > 0.12 || urbAt2(x, z) > 0.2) continue; const [d, ht] = nearHex(x, z); if (ht === 'town' || ht === 'city' || ht === 'port' || d < 0.3) continue;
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
