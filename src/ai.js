// 電腦對手：紅軍（攻方）與藍軍（守方）都能代打
(function (root) {
'use strict';
function makeAI(G) {
  const { H, LINKS, SITE, TYPES } = G;
  const enemyAt = (S, k, side) => { const e = G.unitAt(S, k); return e && e.side !== side ? e : null; };
  // 找路：回傳從棋子所在格到目標格的路徑（不含起點）；每一步附帶走法
  function route(S, u, goal, load) {
    const hasEng = G.alive(S, u.side).some(e => e.type === 'eng');
    const cost = { [u.k]: 0 }, prev = {}, open = [u.k];
    while (open.length) {
      open.sort((a, b) => cost[a] - cost[b]); const k = open.shift();
      if (k === goal) break;
      const cand = G.steps(S, k, 'normal', true).map(s => ({ to: s.to, link: s.link, via: 'land' }));
      if (u.side === 'red' ? TYPES[u.type].ford : hasEng)
        for (const l of Object.values(LINKS)) if (l.type === 'ford' && (l.a === k || l.b === k)) cand.push({ to: l.a === k ? l.b : l.a, link: l.id, via: 'ford' });
      for (const s of cand) {
        let c = s.via === 'ford' ? 1.6 : (H[k].road && H[s.to].road ? 0.3 : (G.enterCost(s.to) === 2 ? 1 : 0.5));
        if (s.via === 'land' && s.link && S.links[s.link].state === 'blocked') { if (!hasEng) continue; c += 2; }
        if (enemyAt(S, s.to, u.side)) c += 1.5;
        if (load && (load[s.to] || 0) >= G.STACK && s.to !== goal) c += 2;
        const nc = cost[k] + c;
        if (cost[s.to] === undefined || nc < cost[s.to]) { cost[s.to] = nc; prev[s.to] = { from: k, via: s.via, link: s.link }; if (!open.includes(s.to)) open.push(s.to); }
      }
    }
    if (cost[goal] === undefined) return null;
    const path = []; let k = goal;
    while (k !== u.k) { path.unshift({ k, via: prev[k].via, link: prev[k].link }); k = prev[k].from; }
    path.cost = cost[goal]; return path;
  }
  const nearestEnemy = (S, u) => Math.min(99, ...G.alive(S).filter(e => e.side !== u.side).map(e => G.dist(e.k, u.k)));
  // 沿著路徑走：能走大路且安全就走大路，否則利用地形
  function advance(S, u, path, allowRoad, load) {
    const opt = G.options(S, u), keys = path.map(p => p.k);
    let road = [], norm = [];
    for (let i = 0; i < keys.length && i < 4; i++) { const p = keys.slice(0, i + 1); if (opt.road[keys[i]] && opt.road[keys[i]].join('|') === p.join('|')) road = p; else break; }
    for (let i = 0; i < keys.length && i < 2; i++) { if (opt.normal[keys[i]]) norm = opt.normal[keys[i]]; else break; }
    const free = p => { while (p.length && load && (load[p[p.length - 1]] || 0) >= G.STACK) p = p.slice(0, -1); return p; };
    road = free(road); norm = free(norm);
    if (allowRoad && road.length > norm.length) return { type: 'road', path: road };
    if (norm.length) return { type: 'move', path: norm };
    if (road.length && allowRoad) return { type: 'road', path: road };
    return { type: 'hold' };
  }
  // 對目標格安排「偵察 → 火力」；回傳是否排到了火力
  function support(S, side, O, target, wantAssault) {
    const sup = S.sup[side], left = t => sup[t] - O.support.filter(s => s.type === t).length;
    const es = G.unitsAt(S, target).filter(e => e.side !== side); if (!es.length) return false;
    if (O.support.some(s => (s.type === 'fire' || s.type === 'air') && s.target === target)) return true;
    let exposed = es.some(e => e.exposed) || O.support.some(s => s.type === 'recon' && G.dist(s.target, target) <= 1);
    const canFire = left('fire') > 0 && G.inFireRange(S, side, target), canAir = left('air') > 0 && (wantAssault || !G.inAD(S, G.other(side), target));
    if (!canFire && !canAir) return false;
    if (!exposed) { if (left('recon') <= 0) return false; O.support.push({ type: 'recon', target }); exposed = true; }
    O.support.push({ type: canFire ? 'fire' : 'air', target }); return true;
  }
  const mk = (O, load) => (u, o) => {
    if (o && o.type !== 'hold') O.units[u.id] = o;
    const k = o && (o.type === 'move' || o.type === 'road') ? o.path[o.path.length - 1] : (o && o.type === 'land' ? o.target : u.k);
    if (k) load[k] = (load[k] || 0) + 1;
  };

  function planRed(S) {
    const O = G.emptyOrders(), mem = S.ai.red || (S.ai.red = {});
    if (!mem.plan) { mem.plan = G.rnd(S) < 0.65 ? 'port' : 'bridge'; mem.assign = {}; }
    const mine = S.units.filter(u => u.side === 'red' && u.str > 0), load = {}, put = mk(O, load);
    const first = u => {
      if (u.type === 'air') return mem.plan === 'bridge' ? SITE.gdE : SITE.guanyin;
      if (mem.plan === 'port') return ({ '步兵一營': SITE.port, '步兵二營': SITE.port, '步兵三營': SITE.tkS, '戰車營': SITE.port, '工兵連': SITE.tkS })[u.label] || SITE.tkS;
      return ({ '步兵三營': SITE.port, '步兵二營': SITE.gdE })[u.label] || SITE.tkN;
    };
    const fallback = u => [SITE.port, SITE.tkS, SITE.guanyin].map(k => ({ k, p: k === u.k ? { cost: 0 } : route(S, u, k) })).filter(x => x.p).sort((a, b) => a.p.cost - b.p.cost)[0];
    for (const u of mine) {
      let t = mem.assign[u.id]; if (t === undefined) t = first(u);
      if (!u.off && t && t !== u.k && !route(S, u, t)) { const f = fallback(u); t = f ? f.k : null; }
      // 港口拿下、站滿兩個單位後，多出來的人去堵淡江大橋南端
      if (t === SITE.port && S.control[SITE.port] === 'red' && u.k !== SITE.port && G.unitsAt(S, SITE.port).length >= G.STACK) t = SITE.tkS;
      mem.assign[u.id] = t;
    }
    const order = mine.slice().sort((a, b) => { const f = u => { const t = mem.assign[u.id]; if (u.off || !t) return 99; if (u.k === t) return -1; const p = route(S, u, t); return p ? p.cost : 99; }; return f(a) - f(b); });
    let supported = 0;
    for (const u of order) {
      const t = mem.assign[u.id];
      if (u.off) {
        if (S.turn < 2 || !t) continue;
        const spots = G.options(S, u).land.filter(k => !G.nbrs(k).some(n => enemyAt(S, n, 'red')));
        let best = null, bv = 1e9;
        for (const k of spots) { if (G.dist(k, t) > 4) continue; const p = k === t ? { cost: 0 } : route(S, Object.assign({}, u, { k, off: false }), t); if (p && p.cost < bv) { bv = p.cost; best = k; } }
        if (best) put(u, { type: 'land', target: best });
        continue;
      }
      if (TYPES[u.type].eng) {
        const e = G.options(S, u).eng;
        const clr = e.find(x => x.act === 'clear' && mem.plan === 'bridge');
        const blk = e.find(x => x.act === 'block' && x.link === 'tamkang' && mem.plan === 'port' && S.control[SITE.port] === 'red');
        if (clr) { put(u, { type: 'clear', link: clr.link }); continue; }
        if (blk) { put(u, { type: 'block', link: blk.link }); continue; }
      }
      if (!t || u.k === t) { put(u, null); continue; }
      const path = route(S, u, t, load); if (!path || !path.length) { put(u, null); continue; }
      const st = path[0], e = enemyAt(S, st.k, 'red');
      if (e && TYPES[u.type].eng) { put(u, null); continue; }
      if (e) {
        if (st.via === 'land' && st.link && S.links[st.link].state === 'blocked') { put(u, null); continue; }
        if (supported < 2 && support(S, 'red', O, st.k, true)) supported++;
        put(u, { type: 'attack', target: st.k }); continue;
      }
      if (st.via === 'ford') { const ok = (load[st.k] || 0) < G.STACK; put(u, ok ? { type: 'ford', link: st.link } : null); if (ok) load[st.k] = (load[st.k] || 0) + 1; continue; }
      if (st.link && S.links[st.link].state === 'blocked') { put(u, null); continue; }
      put(u, advance(S, u, path, S.turn >= 5 || nearestEnemy(S, u) > 4, load));
    }
    return O;
  }

  function planBlue(S, level) {
    const O = G.emptyOrders(), mem = S.ai.blue || (S.ai.blue = {});
    const mine = G.alive(S, 'blue'), reds = G.alive(S, 'red'), load = {}, put = mk(O, load);
    const redNear = (k, d) => reds.some(r => G.dist(r.k, k) <= d);
    const southBlue = mine.some(u => u.type !== 'gar' && H[u.k].bank === 'A');
    // 炸橋：關渡大橋在對方逼近橋頭時引爆；淡江大橋是增援台北港的路，只有對方已拿下關渡東端時才炸
    for (const id of ['tamkang', 'guandu']) {
      const L = S.links[id], l = LINKS[id]; if (!L.primed || L.state === 'blown') continue;
      if ([l.a, l.b].some(k => enemyAt(S, k, 'blue'))) continue;
      const threat = redNear(l.a, level === 'easy' ? 1 : (id === 'guandu' ? 3 : 1));
      if (id === 'guandu' ? threat : (threat && S.control[SITE.gdE] === 'red' && !southBlue)) O.detonate.push(id);
    }
    mine.filter(u => u.type === 'gar').forEach(u => put(u, null));
    for (const u of mine) {
      if (u.type === 'gar') continue;
      if (TYPES[u.type].eng) {
        const e = G.options(S, u).eng, pr = e.find(x => x.act === 'prime' && x.link === 'guandu') || (mem.tk ? null : e.find(x => x.act === 'prime' && x.link === 'tamkang'));
        if (pr) { if (pr.link === 'tamkang') mem.tk = 1; put(u, { type: 'prime', link: pr.link }); continue; }
        if (!S.links.guandu.primed && S.links.guandu.state !== 'blown' && u.k !== SITE.gdE) { const p = route(S, u, SITE.gdE, load); if (p && !enemyAt(S, p[0].k, 'blue')) { put(u, advance(S, u, p, !redNear(u.k, 3), load)); continue; } }
        put(u, null); continue;
      }
      const adj = G.options(S, u).attack.map(k => G.unitAt(S, k));
      if (u.type === 'mech') {     // 機步營：開局就南下增援台北港，和守備營一起守
        if (u.k === SITE.port) { put(u, null); continue; }
        const p = S.control[SITE.port] === 'blue' ? route(S, u, SITE.port, load) : null;
        if (p && p.length && !p.some(s => s.link && S.links[s.link].state !== 'open')) {
          const e = enemyAt(S, p[0].k, 'blue');
          if (e) { support(S, 'blue', O, p[0].k, false); put(u, { type: 'attack', target: p[0].k }); } else put(u, advance(S, u, p, true, load));
          continue;
        }
      }
      // 戰車營：預備隊。先到淡江大橋北端待命；台北港告急或失守就過橋逆襲，北岸出現紅軍就回頭打
      const north = reds.filter(r => H[r.k].bank === 'B');
      const portStr = G.unitsAt(S, SITE.port).filter(e => e.side === 'blue').reduce((n, e) => n + e.str, 0);
      const portCrisis = S.control[SITE.port] === 'red' || (portStr <= 3 && redNear(SITE.port, 1));
      let goal = SITE.tkN, strike = null;
      if (north.length) strike = north.slice().sort((a, b) => G.dist(a.k, u.k) - G.dist(b.k, u.k))[0].k;
      else if (portCrisis && S.links.tamkang.state === 'open') strike = SITE.port;
      if (adj.length && (strike || H[u.k].bank === 'A')) {
        const t = adj.slice().sort((a, b) => (b.exposed - a.exposed) || (a.str - b.str))[0];
        support(S, 'blue', O, t.k, false); put(u, { type: 'attack', target: t.k }); continue;
      }
      if (strike) goal = strike;
      if (u.k !== goal) {
        const p = route(S, u, goal, load);
        if (p && p.length && !p.some(s => s.link && S.links[s.link].state !== 'open')) {
          const e = enemyAt(S, p[0].k, 'blue');
          if (e) { support(S, 'blue', O, p[0].k, false); put(u, { type: 'attack', target: p[0].k }); } else put(u, advance(S, u, p, nearestEnemy(S, u) > 3, load));
          continue;
        }
      }
      put(u, null);
    }
    // 剩下的火力打暴露、正在圍攻我方的紅軍
    const left = t => S.sup.blue[t] - O.support.filter(s => s.type === t).length;
    const tg = reds.filter(r => r.exposed && !O.support.some(s => s.target === r.k)).sort((a, b) => TYPES[b.type].atk - TYPES[a.type].atk);
    const useful = r => mine.some(m => G.dist(m.k, r.k) <= 1) || H[r.k].bank === 'B';
    for (const r of tg) {
      if (!useful(r)) continue;
      if (left('fire') > 0 && O.support.filter(s => s.type === 'fire').length < 1) O.support.push({ type: 'fire', target: r.k });
      else if (left('air') > 0 && !G.inAD(S, 'red', r.k) && !O.support.some(s => s.type === 'air')) O.support.push({ type: 'air', target: r.k });
    }
    return O;
  }
  return { plan: (S, side, level) => side === 'red' ? planRed(S, level) : planBlue(S, level), route };
}
root.makeAI = makeAI;
if (typeof module !== 'undefined') module.exports = { makeAI };
})(typeof window !== 'undefined' ? window : globalThis);
