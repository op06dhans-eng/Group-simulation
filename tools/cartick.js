  // 車子每一格往前開；開到路段盡頭就從另一端再出現
  var carState = {};
  function carTick(dt) {
    const S = carState; if (!S.list) return; const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), sc = new T.Vector3();
    const DIM = [[0.034, 0.009, 0.017, 0.018, 0.008, 0.015, -0.003, 0.008], [0.034, 0.009, 0.017, 0.018, 0.008, 0.015, -0.003, 0.008], [0.072, 0.012, 0.02, 0.066, 0.007, 0.0205, 0, 0.009], [0.016, 0.014, 0.018, 0.044, 0.019, 0.02, -0.031, 0.0095]];
    S.list.forEach((c, k) => {
      const P = c.P, pts = P.pts; c.s += c.v * dt * c.dir; if (c.s > P.len) c.s -= P.len; if (c.s < 0) c.s += P.len;
      const d = pts[0][5] + c.s; while (c.i < pts.length - 2 && pts[c.i + 1][5] < d) c.i++; while (c.i > 0 && pts[c.i][5] > d) c.i--;
      const a = pts[c.i], b = pts[c.i + 1], f = Math.max(0, Math.min(1, (d - a[5]) / ((b[5] - a[5]) || 1))), tx = (a[3] + (b[3] - a[3]) * f) * c.dir, tz = (a[4] + (b[4] - a[4]) * f) * c.dir;
      const x = a[0] + (b[0] - a[0]) * f - tz * P.wd * c.lane, z = a[2] + (b[2] - a[2]) * f + tx * P.wd * c.lane, y = a[1] + (b[1] - a[1]) * f, h = Math.atan2(-tz, tx), D = DIM[c.type];
      e.set(0, h, 0); q.setFromEuler(e);
      if (c.type === 3) { p.set(x + tx * 0.019, y + D[1] / 2 + 0.002, z + tz * 0.019); } else p.set(x, y + D[1] / 2 + 0.002, z);
      sc.set(D[0], D[1], D[2]); m4.compose(p, q, sc); S.A.setMatrixAt(k, m4);
      p.set(x + tx * D[6], y + (c.type === 3 ? D[4] / 2 + 0.002 : D[1] + D[4] / 2 + 0.001 - (c.type === 2 ? D[1] * 0.45 + 0.003 : 0)), z + tz * D[6]);
      if (c.type === 2) p.y = y + 0.002 + D[1] + 0.0035; sc.set(D[3], D[4], D[5]); m4.compose(p, q, sc); S.B.setMatrixAt(k, m4);
    });
    S.A.instanceMatrix.needsUpdate = true; S.B.instanceMatrix.needsUpdate = true;
  }
