p='/home/claude/tamsui_game/src/view3d.js'; s=open(p,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:80]); s=s.replace(a,b)
# 1. 額外道路區塊，放在 blocked 定義之後
a=s[s.index("  const blocked = (x, z, w, d) =>"):]; a=a[:a.index("\n")+1]
rep(a, a+open('/home/claude/tamsui_game/tools/xroads.js',encoding='utf-8').read())
rep("  for (const m of MRT) for (const p of m.P) LMK.push([p[0], p[2], 0.04]);       // 高架橋經過的地方不放背景樓房\n",
    "  for (const m of MRT) for (const p of m.P) LMK.push([p[0], p[2], 0.04]);       // 高架橋經過的地方不放背景樓房\n  for (const p of XRP) LMK.push([p[0], p[1], p[2] * 0.9]);       // 額外道路經過的地方也不放\n")
rep("    const RP = []; for (const r of (MAP.roadlines || [])) for (const q2 of r.pts) RP.push([q2[0] / 100, q2[1] / 100]);",
    "    const RP = []; for (const r of (MAP.roadlines || [])) for (const q2 of r.pts) RP.push([q2[0] / 100, q2[1] / 100]); for (const q2 of XRP) RP.push([q2[0], q2[1]]);")
rep("    const RP = []; for (const r of (MAP.roadlines || [])) for (let i = 0; i < r.pts.length; i += 2) RP.push([r.pts[i][0] / 100, r.pts[i][1] / 100]);",
    "    const RP = []; for (const r of (MAP.roadlines || [])) for (let i = 0; i < r.pts.length; i += 2) RP.push([r.pts[i][0] / 100, r.pts[i][1] / 100]); for (let i = 0; i < XRP.length; i += 3) RP.push([XRP[i][0], XRP[i][1]]);")
# 2. 路面貼圖：加上雙向六線道
rep("  const roadTex = (tac, exp) => { const key = (tac ? 't' : 'g') + (exp ? 'e' : 'n'); if (roadTexC[key]) return roadTexC[key];",
    "  const roadTex = (tac, kind) => { const exp = kind === 'six', key = (tac ? 't' : 'g') + (kind || 'rd'); if (roadTexC[key]) return roadTexC[key];")
rep("      if (exp) { R(58, 0, 12, 256, '#b9b6ac'); R(58, 0, 2, 256, '#6f6c64'); R(68, 0, 2, 256, '#6f6c64'); for (let y = 0; y < 256; y += 16) R(62, y, 4, 8, '#8f8c82');       // 中央分隔島（紐澤西護欄）\n        R(54, 0, 2, 256, '#f2c230'); R(72, 0, 2, 256, '#f2c230'); for (const y of [0, 128]) { R(36, y, 3, 70, '#f3f3ee'); R(89, y, 3, 70, '#f3f3ee'); } }",
    "      if (exp) { R(58, 0, 12, 256, '#b9b6ac'); R(58, 0, 2, 256, '#6f6c64'); R(68, 0, 2, 256, '#6f6c64'); for (let y = 0; y < 256; y += 16) R(62, y, 4, 8, '#8f8c82');       // 中央分隔島（紐澤西護欄）\n        R(54, 0, 2, 256, '#f2c230'); R(72, 0, 2, 256, '#f2c230'); for (const y of [0, 128]) for (const x of [28, 41, 85, 98]) R(x, y, 2, 64, '#f3f3ee'); }       // 單向三線道：兩條白色車道虛線")
rep("    if (tac) { R(0, 0, 128, 256, '#0d0d12'); R(14, 0, 100, 256, exp ? '#ff8a1f' : '#ffd91a'); for (const y of [0, 128]) R(60, y, 8, 72, '#0d0d12'); }",
    "    if (tac) { R(0, 0, 128, 256, '#0d0d12'); R(14, 0, 100, 256, exp ? '#ff8a1f' : kind === 'city' ? '#e8e8f0' : '#ffd91a'); for (const y of [0, 128]) R(60, y, 8, 72, '#0d0d12'); }")
rep("    for (const m of roadMeshes) { m.material.map = roadTex(tac, m.userData.exp);","    for (const m of padMeshes) m.material.color.set(tac ? 0xffd91a : 0x4a5056);\n    for (const m of roadMeshes) { m.material.map = roadTex(tac, m.userData.kind);")
rep("  const roadMeshes = [], roadTexC = {};","  const roadMeshes = [], roadTexC = {}, padMeshes = [];")
# 3. 道路建模：全部道路一起處理，路口接合
rep("    for (const r of (MAP.roadlines || [])) {\n      const exp = r.cls === 'exp', wd = exp ? 0.22 : 0.165, P = r === MAP.roadlines[1] ? R2S : r.pts.map(p => [p[0] / 100, p[1] / 100]), S = [];",
"""    const ALL = (MAP.roadlines || []).map((r, i) => ({ kind: i === 0 || i === 3 ? 'six' : 'rd', gan: i === 0, P: (i === 1 ? R2S : r.pts.map(p => [p[0] / 100, p[1] / 100])).map(p => p.slice()) })).concat(XR.map(x => ({ kind: x.kind, P: x.P.map(p => p.slice()) })));
    const WD = { six: 0.3, rd: 0.165, city: 0.13, lk: 0.14 }, JN = [];
    // 路口：一條路的端點靠近另一條路，就把端點接到那條路的中線上，再鋪一塊路口的柏油
    const projOn = (P, q) => { let bd = 1e9, best = null; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vz) / L2)), x = a[0] + vx * t, z = a[1] + vz * t, d = Math.hypot(x - q[0], z - q[1]); if (d < bd) { bd = d; best = [x, z]; } } return [bd, best]; };
    ALL.forEach((A, ai) => { for (const end of [0, 1]) { const q = end ? A.P[A.P.length - 1] : A.P[0]; let bd = 0.4, best = null, bk = null;
      ALL.forEach((B, bi) => { if (bi === ai) return; const [d, pt] = projOn(B.P, q); if (d < bd) { bd = d; best = pt; bk = B.kind; } });
      if (!best) continue; if (bd > 0.004) { if (end) A.P.push(best); else A.P.unshift(best); } JN.push([best[0], best[1], Math.max(WD[A.kind], WD[bk])]); } });
    for (const r of ALL) {
      const kind = r.kind, exp = kind === 'six', wd = WD[kind], P = r.P, S = [];""")
rep("    const FUR = [], ZB = [], ZU = [], ZI = [], GAN = [], CARP = []; let sigN = 0, lampN = 0;","    const FUR = [], ZB = [], ZU = [], ZI = [], GAN = [], CARP = []; let sigN = 0, lampN = 0, busN = 0;")
rep("      const pos = [], uv = [], idx = []; let dist = 0, lastSig = -1, lastLamp = -1, lastGan = -1, lane = [];","      const pos = [], uv = [], idx = []; let dist = 0, lastSig = -1, lastLamp = -1, lastGan = -1, lastBus = -0.3, lane = [];")
rep("urban = hx && (hx.t === 'town' || hx.t === 'city' || hx.t === 'port');","urban = (hx && (hx.t === 'town' || hx.t === 'city' || hx.t === 'port')) || urbG(p[0], p[1]) > 0.35;")
rep("            if (urban && dist - lastSig > 0.62 && sigN < 44) {","            if (urban && dist - lastBus > 0.75 && busN < 90) { lastBus = dist; busN++; const sgn = busN % 2 ? 1 : -1, qx = p[0] - tz * (wd / 2 + 0.016) * sgn, qz = p[1] + tx * (wd / 2 + 0.016) * sgn, qy = heightAt(qx, qz);       // 公車站：候車亭和站牌\n              FUR.push([0.034, 0.003, 0.014, 0x2a7fc8, qx, qy + 0.021, qz], [0.03, 0.016, 0.002, 0xbfe3f2, qx + tz * 0.006 * sgn, qy + 0.011, qz - tx * 0.006 * sgn], [0.003, 0.02, 0.003, 0x6a6e72, qx - 0.015, qy + 0.01, qz], [0.003, 0.02, 0.003, 0x6a6e72, qx + 0.015, qy + 0.01, qz], [0.026, 0.002, 0.006, 0xe8e2d0, qx, qy + 0.005, qz], [0.0025, 0.034, 0.0025, 0x9aa0a6, qx + tx * 0.03, qy + 0.017, qz + tz * 0.03], [0.012, 0.01, 0.002, 0x2e8f4e, qx + tx * 0.03, qy + 0.034, qz + tz * 0.03]); }\n            if (urban && dist - lastSig > (kind === 'city' ? 0.5 : 0.62) && sigN < 160) {")
rep("          if (exp && n > 3 && n < run.length - 4 && dist - lastGan > 1.5 &&","          if (r.gan && n > 3 && n < run.length - 4 && dist - lastGan > 1.5 &&")
rep("        if (lane.length > 6) CARP.push({ pts: lane, len: lane[lane.length - 1][5] - lane[0][5], wd, exp }); lane = []; }","        if (lane.length > 6) CARP.push({ pts: lane, len: lane[lane.length - 1][5] - lane[0][5], wd, exp, kind }); lane = []; }")
rep("new T.MeshLambertMaterial({ map: roadTex(skin === 'tac', exp),","new T.MeshLambertMaterial({ map: roadTex(skin === 'tac', kind),")
rep("m.userData.exp = exp; scene.add(m); roadMeshes.push(m);","m.userData.exp = exp; m.userData.kind = kind; scene.add(m); roadMeshes.push(m);")
# 路口的柏油
rep("    // 台61線的門架指示牌\n","""    for (const [x, z, w] of JN) { const pd = new T.Mesh(new T.CircleGeometry(w * 0.62, 20), new T.MeshLambertMaterial({ color: skin === 'tac' ? 0xffd91a : 0x4a5056, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); pd.rotation.x = -Math.PI / 2;
      let y = 0; for (const [dx, dz] of [[0, 0], [w / 2, 0], [-w / 2, 0], [0, w / 2], [0, -w / 2]]) y = Math.max(y, heightAt(x + dx, z + dz)); pd.position.set(x, y + 0.0083, z); pd.receiveShadow = true; scene.add(pd); padMeshes.push(pd); }
    // 台61線的門架指示牌
""")
# 4. 車：車道、密度、路口轉彎
rep("      for (const P of CARP) { const n = Math.round(P.len * (P.exp ? 4.2 : 2.8)); for (let i = 0; i < n; i++) { const r = rnd(0, 1), type = r < 0.68 ? 0 : r < 0.76 ? 1 : r < 0.85 ? 2 : 3;",
    "      for (const P of CARP) { const n = Math.round(P.len * ({ six: 4.6, rd: 2.8, city: 3.4, lk: 2 }[P.kind] || 2.8)), bus = P.kind === 'city' ? 0.2 : 0.09; for (let i = 0; i < n; i++) { const r = rnd(0, 1), type = r < 0.76 - bus ? 0 : r < 0.84 - bus ? 1 : r < 0.85 ? 2 : 3;")
s=s.replace("lane: P.exp ? (rnd(0, 1) < 0.5 ? 0.16 : 0.3) : 0.22, type,","lane: laneFor(P), type,")
assert "lane: laneFor(P), type," in s
rep("      carState.list = list; carState.A = A; carState.B = B; carTick(0); }",
"""      for (const P of CARP) P.ends = [0, 1].map(e => { const q = e ? P.pts[P.pts.length - 1] : P.pts[0], out = [];       // 每條路兩端接到哪些路：車開到盡頭就轉進去
        for (const Q of CARP) { if (Q === P) continue; let bi = -1, bd = 0.2; Q.pts.forEach((t, i) => { const d = Math.hypot(t[0] - q[0], t[2] - q[2]); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) continue;
          const s2 = Q.pts[bi][5] - Q.pts[0][5]; if (s2 < Q.len - 0.06) out.push({ Q, s: s2, d: 1 }); if (s2 > 0.06) out.push({ Q, s: s2, d: -1 }); }
        return out; });
      carState.list = list; carState.A = A; carState.B = B; carTick(0); }""")
rep("  var carState = {};","  var carState = {};\n  function laneFor(P) { return P.kind === 'six' ? [0.1, 0.25, 0.4][Math.floor(Math.random() * 3)] : P.kind === 'city' ? 0.25 : 0.22; }")
rep("      const P = c.P, pts = P.pts; c.s += c.v * dt * c.dir; if (c.s > P.len) c.s -= P.len; if (c.s < 0) c.s += P.len;",
"""      c.s += c.v * dt * c.dir;
      if (c.s > c.P.len || c.s < 0) { const e = c.s > c.P.len ? 1 : 0, opt = c.P.ends ? c.P.ends[e].filter(o => o.Q !== c.from) : [];       // 到了路口：轉進相連的路；死路就迴轉
        if (opt.length) { const o = opt[Math.floor(Math.random() * opt.length)]; c.from = c.P; c.P = o.Q; c.s = o.s; c.dir = o.d; c.i = 0; c.lane = laneFor(o.Q); }
        else { c.dir = -c.dir; c.s = Math.max(0, Math.min(c.P.len, c.s)); c.from = null; } }
      const P = c.P, pts = P.pts;""")
# 5. 背景樓房多樣化
rep("    const U = hm.urb, ub = atob(U.data), cell = SP / U.w, items = [], top = [], BC = [0xe6dfd2, 0xd9d2c4, 0xcfc8ba, 0xc4c9cf, 0xdccdb6, 0xb9b3a8, 0xc99a8c, 0xa9b9c6, 0xe9e4da];",
    "    const U = hm.urb, ub = atob(U.data), cell = SP / U.w, items = [], top = [], roofs = [], awn = [], ptree = [], BC = [0xe6dfd2, 0xd9d2c4, 0xcfc8ba, 0xc4c9cf, 0xdccdb6, 0xb9b3a8, 0xc99a8c, 0xa9b9c6, 0xe9e4da, 0xf0d9a8, 0xd8e2c8, 0xe8c4b8, 0xc9d6e3, 0xf2e6c8], GLASS = [0x8fb1d6, 0x9fb7c9, 0x7fa3bf, 0xa8c4d8];\n    const SCH = []; for (let t = 0; t < 4000 && SCH.length < 12; t++) { const i = Math.floor(rnd(0, U.w)), j = Math.floor(rnd(0, U.h)), d = ub.charCodeAt(j * U.w + i) / 255; if (d < 0.4 || d > 0.8) continue; const x = X0 + (i + 0.5) * cell, z = Z0 + (j + 0.5) * cell; if (heightAt(x, z) < 0.003 || SCH.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.2) || LMK.some(m => Math.hypot(x - m[0], z - m[1]) < m[2] + 0.15)) continue; SCH.push([x, z, rnd(0, 0.5)]); LMK.push([x, z, 0.13]); }       // 學校：預留位置，旁邊不蓋樓")
rep("      const bw = rnd(0.03, 0.062), bd = rnd(0.03, 0.062), ry = rnd(0, 0.5), y0 = heightAt(x, z) + hh;\n      items.push([bw, hh, bd, x, heightAt(x, z) + hh / 2, z, ry, BC[Math.floor(rnd(0, BC.length))]]);",
"""      if (rnd(0, 1) < 0.025) { for (let t = 0; t < 4; t++) ptree.push([x + rnd(-0.04, 0.04), z + rnd(-0.04, 0.04), rnd(0.7, 1.1)]); continue; }       // 巷弄裡的小公園
      const bw = rnd(0.03, 0.062), bd = rnd(0.03, 0.062), ry = rnd(0, 0.5), y0 = heightAt(x, z) + hh, gy = heightAt(x, z), fx = Math.sin(ry) * bd / 2, fz = Math.cos(ry) * bd / 2;
      const tallB = hh > 0.09, glass = tallB && rnd(0, 1) < 0.45;
      items.push([bw, hh, bd, x, gy + hh / 2, z, ry, glass ? GLASS[Math.floor(rnd(0, 4))] : BC[Math.floor(rnd(0, BC.length))]]);
      if (tallB && rnd(0, 1) < 0.55) items.push([bw * 1.45, 0.024, bd * 1.45, x, gy + 0.012, z, ry, BC[Math.floor(rnd(0, BC.length))]]);       // 大樓底下的裙樓
      if (tallB && rnd(0, 1) < 0.4) top.push([bw * 0.62, 0.016, bd * 0.62, x, y0 + 0.008, z, ry, 0xb8bec4]);       // 樓頂的機房、造型頂
      if (!tallB && hh < 0.05 && rnd(0, 1) < 0.38) roofs.push([bw * 1.06, rnd(0.012, 0.02), bd * 1.06, x, y0, z, ry, [0xb5553c, 0xa8483a, 0x7d8a8f, 0x5f8f7a, 0x8a6f5a][Math.floor(rnd(0, 5))]]);       // 透天厝的斜屋頂
      else if (!tallB && rnd(0, 1) < 0.35) awn.push([bw * 0.96, 0.003, 0.01, x + fx, gy + 0.011, z + fz, ry, [0xd9483b, 0xf0a030, 0x2e8f4e, 0x2a7fc8, 0xf2c230, 0xe86aa0][Math.floor(rnd(0, 6))]]);       // 一樓店面的遮雨棚
      if (rnd(0, 1) < 0.05 && !tallB) items.push([bw * 0.5, hh * 0.7, bd * 0.9, x + Math.cos(ry) * bw * 0.72, gy + hh * 0.35, z - Math.sin(ry) * bw * 0.72, ry, BC[Math.floor(rnd(0, BC.length))]]);       // L 形加蓋""")
rep("    if (tm.instanceColor) tm.instanceColor.needsUpdate = true; tm.frustumCulled = false; tm.userData.tree = 1; scene.add(tm);\n  }",
"""    if (tm.instanceColor) tm.instanceColor.needsUpdate = true; tm.frustumCulled = false; tm.userData.tree = 1; scene.add(tm);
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
  }""")
open(p,'w',encoding='utf-8').write(s)
print('patched')
