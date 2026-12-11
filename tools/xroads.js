  // ---------- 立體畫面裡額外的道路：台北、三重、新莊、蘆洲、士林的主要幹道（照實際走向），以及林口的連外道路（沿坡度最緩的地方走） ----------
  const UBG = hm.urb ? atob(hm.urb.data) : null, urbG = (x, z) => { if (!UBG) return 0; const i = Math.floor((x - X0) / SP * hm.urb.w), j = Math.floor((z - Z0) / SP * hm.urb.h); return i < 0 || j < 0 || i >= hm.urb.w || j >= hm.urb.h ? 0 : UBG.charCodeAt(j * hm.urb.w + i) / 255; };
  const ART = {"中山北路": [[302742, 2770897], [302719, 2771694], [302685, 2772824], [302691, 2773688], [302789, 2774630], [302907, 2775295], [303005, 2776071]], "承德路": [[302267, 2771194], [302210, 2772822], [302156, 2773852], [302049, 2775403]], "重慶北路": [[301813, 2771082], [301777, 2772821], [301701, 2774072], [301597, 2774958]], "延平北路": [[301509, 2771634], [301400, 2773628], [300938, 2775841]], "忠孝西東路": [[301057, 2771023], [302167, 2771005], [302975, 2770809], [303783, 2770535], [304893, 2770507], [306104, 2770489]], "南京西東路": [[301458, 2771745], [302669, 2771661], [303779, 2771643], [304889, 2771648], [306100, 2771597]], "民生西東路": [[301305, 2772243], [302667, 2772270], [303776, 2772308], [304886, 2772312], [306097, 2772317]], "民權西東路": [[301151, 2772818], [302664, 2772824], [303774, 2772817], [304884, 2772811], [306095, 2772816]], "民族西東路": [[301653, 2773463], [302662, 2773500], [303771, 2773526]], "新生北路": [[303277, 2770866], [303267, 2773413]], "建國北路": [[304236, 2770759], [304275, 2773639]], "復興北路": [[304893, 2770540], [304876, 2774749]], "敦化北路": [[305398, 2770487], [305285, 2773421]], "中山南路": [[302742, 2770897], [302576, 2769534]], "重慶南路": [[301814, 2770971], [301972, 2769199]], "重新路": [[298932, 2772677], [299940, 2772792], [300546, 2772849]], "新莊中正路": [[293695, 2769835], [295408, 2770505], [296919, 2771175], [298329, 2772066]], "蘆洲中正路": [[297409, 2775386], [298420, 2774725], [299231, 2773620]], "士林中正路": [[301946, 2776067], [303054, 2776293], [304466, 2776520]]};
  const XR = Object.entries(ART).map(([name, pts]) => ({ name, kind: 'city', P: pts.map(p => geoXZ(p[0], p[1])) }));
  {
    const R0 = (MAP.roadlines || []).map(r => r.pts.map(p => [p[0] / 100, p[1] / 100]));
    const nearOn = (pts, q) => { let bd = 1e9, best = pts[0]; pts.forEach(p => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = p; } }); return best; };
    const route = (a, b) => {       // 在高程上找一條坡度最緩、不下水的路
      const g = 0.05, x0 = Math.min(a[0], b[0]) - 1.2, z0 = Math.min(a[1], b[1]) - 1.2, nx = Math.ceil((Math.abs(a[0] - b[0]) + 2.4) / g), nz = Math.ceil((Math.abs(a[1] - b[1]) + 2.4) / g), N = nx * nz;
      const H = new Float32Array(N); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = heightAt(x0 + i * g, z0 + j * g);
      const id = p => Math.round((p[1] - z0) / g) * nx + Math.round((p[0] - x0) / g), S = id(a), E = id(b), D = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N);
      const heap = [[0, S]]; D[S] = 0; const push = (c, k) => { heap.push([c, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
      while (heap.length) { const [c, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === E) break; const i = k % nx, j = (k / nx) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue; const kk = jj * nx + ii, L = Math.hypot(di, dj) * g, dh = Math.abs(H[kk] - H[k]);
          const nc = c + L * (1 + 90 * dh / L + (H[kk] <= 0.0005 ? 80 : 0)); if (nc < D[kk]) { D[kk] = nc; from[kk] = k; push(nc, kk); } } }
      let pts = []; for (let k = E; k >= 0; k = from[k]) { pts.push([x0 + (k % nx) * g, z0 + ((k / nx) | 0) * g]); if (k === S) break; } pts.reverse();
      pts = pts.filter((p, i) => i % 4 === 0 || i === pts.length - 1); pts[0] = a.slice(); pts[pts.length - 1] = b.slice();
      for (let r = 0; r < 2; r++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; o.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); } o.push(pts[pts.length - 1]); pts = o; }
      return pts; };
    const L1 = hexXZ('3,11'), L2 = hexXZ('2,12'), L3 = hexXZ('3,12'), L4 = hexXZ('4,12');
    XR.push({ name: '林口市區', kind: 'lk', P: route(L2, L4) });
    XR.push({ name: '林口往西濱', kind: 'lk', P: route(L1, nearOn(R0[0], [2.2, 7.6])) });
    XR.push({ name: '林口往台64線', kind: 'lk', P: route(L1, nearOn(R0[3], [6.2, 7.6])) });
    XR.push({ name: '林口往五股', kind: 'lk', P: route(L4, hexXZ('8,12')) });
    XR.push({ name: '林口往南', kind: 'lk', P: route(L3, [L3[0] + 0.4, Z0 + SP - 0.6]) });
  }
  const XRP = []; for (const r of XR) for (let i = 0; i < r.P.length - 1; i++) { const a = r.P[i], b = r.P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); for (let k = 0; k < n; k++) XRP.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, r.kind === 'city' ? 0.075 : 0.08]); }
  for (const p of XRP) CLR.push(p);
