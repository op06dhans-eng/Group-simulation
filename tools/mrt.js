  // ---------- 捷運淡水信義線（淡水河右岸）：高架橋、車站、會跑的列車；民權西路以南轉入地下 ----------
  const MRT_ST = [['淡水', 294908, 2784427], ['紅樹林', 296264, 2782925], ['竹圍', 296341, 2781020], ['關渡', 297101, 2779771], ['忠義', 297725, 2780360], ['復興崗', 298932, 2781095], ['北投', 300275, 2780491], ['奇岩', 300530, 2779772], ['唭哩岸', 301056, 2779265], ['石牌', 301987, 2778570], ['明德', 302332, 2778029], ['芝山', 302708, 2777299], ['士林', 303075, 2776259], ['劍潭', 302958, 2775262], ['圓山', 302469, 2773776], ['民權西路', 302402, 2772845]];
  const MRT_BR = [['北投', 300275, 2780491], ['新北投', 300717, 2781036]];
  const mrtPath = list => { const c = new T.CatmullRomCurve3(list.map(s => { const [x, z] = geoXZ(s[1], s[2]); return new T.Vector3(x, 0, z); }), false, 'centripetal'), L = c.getLength(), n = Math.max(20, Math.round(L / 0.03)), P = c.getSpacedPoints(n);
    let raw = P.map(p => { let h = 0; for (const [dx, dz] of [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]]) h = Math.max(h, heightAt(p.x + dx, p.z + dz)); return h + 0.04; });
    for (let k = 0; k < 6; k++) raw = raw.map((h, i) => Math.max(h - 0.006, (raw[Math.max(0, i - 1)] + h + raw[Math.min(raw.length - 1, i + 1)]) / 3));
    const st = list.map(s => { const [x, z] = geoXZ(s[1], s[2]); let bi = 0, bd = 9; P.forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; bi = i; } }); return bi; });
    return { P: P.map((p, i) => [p.x, raw[i], p.z]), st, step: L / n }; };
  const MRT = [mrtPath(MRT_ST), mrtPath(MRT_BR)];
  for (const m of MRT) for (const p of m.P) LMK.push([p[0], p[2], 0.04]);       // 高架橋經過的地方不放背景樓房
