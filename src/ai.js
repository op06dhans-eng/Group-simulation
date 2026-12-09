// 電腦對手：紅軍（攻方）與藍軍（守方）都能代打
(function (root) {
'use strict';
function makeAI(G) {
  const { H, LINKS, SITE, OBJ, TYPES } = G;
  // 找路：回傳從棋子所在格到目標格的路徑（不含起點）；每一步附帶走法
  function route(S, u, goal, avoid) {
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
        const e = G.unitAt(S, s.to); if (e && e.side !== u.side) c += 1.5;
        if (avoid && avoid.has(s.to) && s.to !== goal) c += 2;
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
  function advance(S, u, path, allowRoad, taken) {
    const opt = G.options(S, u), keys = path.map(p => p.k);
    let road = [], norm = [];
    for (let i = 0; i < keys.length && i < 4; i++) { const p = keys.slice(0, i + 1); if (opt.road[keys[i]] && opt.road[keys[i]].join('|') === p.join('|')) road = p; else break; }
    for (let i = 0; i < keys.length && i < 2; i++) { if (opt.normal[keys[i]]) norm = opt.normal[keys[i]]; else break; }
    const free = p => { while (p.length && (taken && taken.has(p[p.length - 1]))) p = p.slice(0, -1); return p; };
    road = free(road); norm = free(norm);
    if (allowRoad && road.length > norm.length) return { type: 'road', path: road };
    if (norm.length) return { type: 'move', path: norm };
    if (road.length && allowRoad) return { type: 'road', path: road };
    return { type: 'hold' };
  }
  function support(S, side, O, target, wantAssault) {
    const sup = S.sup[side], left = t => sup[t] - O.support.filter(s => s.type === t).length;
    const e = G.unitAt(S, target); if (!e) return false;
    let exposed = e.exposed || O.support.some(s => s.type === 'recon' && G.dist(s.target, target) <= 1);
    if (O.support.some(s => (s.type === 'fire' || s.type === 'air') && s.target === target)) return true;
    if (!exposed && left('recon') > 0 && (left('fire') > 0 || left('air') > 0)) { O.support.push({ type: 'recon', target }); exposed = true; }
    if (!exposed) return false;
    if (left('fire') > 0 && G.inFireRange(S, side, target)) { O.support.push({ type: 'fire', target }); return true; }
    if (left('air') > 0 && (wantAssault || !G.inAD(S, e.side, target))) { O.support.push({ type: 'air', target }); return true; }
    return false;
  }

  function planRed(S) {
    const O = G.emptyOrders(), mem = S.ai.red || (S.ai.red = {});
    if (!mem.plan) { const x = G.rnd(S); mem.plan = x < 0.5 ? 'tamkang' : (x < 0.75 ? 'guandu' : 'port'); mem.assign = {}; }
    const mine = S.units.filter(u => u.side === 'red' && u.str > 0), sc = G.score(S);
    const mainObj = mem.plan === 'guandu' ? SITE.gdE : (mem.plan === 'tamkang' ? SITE.tkN : SITE.port);
    const pick = u => {
      let best = null, bv = 1e9;
      for (const o of OBJ) {
        if (S.control[o.k] === 'red') continue;
        const p = u.off ? { cost: 3 } : route(S, u, o.k); if (!p) continue;
        const crowd = mine.filter(m => m !== u && mem.assign[m.id] === o.k).length;
        const v = (p.cost + crowd * 1.2) / o.pts; if (v < bv) { bv = v; best = o.k; }
      }
      return best;
    };
    mine.forEach((u, i) => {
      let t = mem.assign[u.id];
      if (t === undefined) t = (u.type === 'air') ? SITE.guanyin : (u.label === '步兵三營' && mem.plan !== 'port' ? SITE.port : (u.type === 'heavy' ? null : mainObj));
      if (!t || S.control[t] === 'red' || (!u.off && !route(S, u, t))) t = pick(u);
      mem.assign[u.id] = t;
    });
    let supported = 0; const taken = new Set();
    const order = mine.slice().sort((a, b) => { const f = u => { const t = mem.assign[u.id]; if (u.off || !t) return 99; const p = route(S, u, t); return p ? p.cost : 99; }; return f(a) - f(b); });
    const put = (u, o) => { if (o && o.type !== 'hold') O.units[u.id] = o; taken.add(o && (o.type === 'move' || o.type === 'road') ? o.path[o.path.length - 1] : (o && o.type === 'land' ? o.target : u.k)); };
    for (const u of order) {
      const t = mem.assign[u.id];
      if (u.off) {
        if (S.turn < 2 || !t) continue;
        const spots = G.options(S, u).land.filter(k => !G.nbrs(k).some(n => { const e = G.unitAt(S, n); return e && e.side === 'blue'; }));
        let best = null, bv = 1e9;
        for (const k of spots) { if (G.dist(k, t) > 4) continue; const p = k === t ? { cost: 0 } : route(S, Object.assign({}, u, { k, off: false }), t); if (p && p.cost < bv) { bv = p.cost; best = k; } }
        if (best) put(u, { type: 'land', target: best });
        continue;
      }
      if (!t || u.k === t) { put(u, null); continue; }
      const path = route(S, u, t, taken); if (!path || !path.length) { put(u, null); continue; }
      const first = path[0], e = G.unitAt(S, first.k);
      if (TYPES[u.type].eng) {
        const blk = G.options(S, u).eng.find(x => x.act === 'clear');
        if (blk) { put(u, { type: 'clear', link: blk.link }); continue; }
        if (e && e.side === 'blue') { put(u, null); continue; }
      }
      if (e && e.side === 'blue' && first.via === 'land') {
        if (first.link && S.links[first.link].state === 'blocked') { put(u, null); continue; }
        if (supported < 2 && support(S, 'red', O, first.k, true)) supported++;
        put(u, { type: 'attack', target: first.k }); continue;
      }
      if (first.via === 'ford') {
        if (e && e.side === 'blue') { if (supported < 2 && support(S, 'red', O, first.k, true)) supported++; put(u, { type: 'attack', target: first.k }); continue; }
        put(u, e || taken.has(first.k) ? null : { type: 'ford', link: first.link }); if (!e) taken.add(first.k); continue;
      }
      if (first.link && S.links[first.link].state === 'blocked') { put(u, null); continue; }
      const hurry = S.turn >= 6 && sc < G.need(S);
      put(u, advance(S, u, path, hurry || nearestEnemy(S, u) > 4, taken));
    }
    return O;
  }

  function planBlue(S, level) {
    const O = G.emptyOrders(), mem = S.ai.blue || (S.ai.blue = {});
    const mine = G.alive(S, 'blue'), reds = G.alive(S, 'red');
    const redNear = (k, d) => reds.some(r => G.dist(r.k, k) <= d);
    // 炸橋：守不住橋頭、對方又逼近時才引爆
    for (const id of ['tamkang', 'guandu']) {
      const L = S.links[id], l = LINKS[id]; if (!L.primed || L.state === 'blown') continue;
      const near = l.a, holder = G.unitAt(S, near);
      const nAdj = reds.filter(r => G.dist(r.k, near) <= 1).length;
      const weak = !holder || holder.side !== 'blue' || holder.str <= 1 || nAdj >= (level === 'easy' ? 9 : 1);
      if (weak && (redNear(near, 1) || redNear(l.b, 1)) && ![l.a, l.b].some(k => { const e = G.unitAt(S, k); return e && e.side === 'red'; })) O.detonate.push(id);
    }
    const taken = new Set(mine.filter(u => u.type === 'gar').map(u => u.k));
    for (const u of mine) {
      if (TYPES[u.type].eng) {
        const opt = G.options(S, u);
        const here = Object.values(LINKS).find(l => l.type === 'bridge' && (l.a === u.k || l.b === u.k));
        if (here && S.links[here.id].state !== 'blown') {
          if (here.id === 'tamkang' && S.links.tamkang.state === 'open' && !mem.blocked) { mem.blocked = 1; O.units[u.id] = { type: 'block', link: 'tamkang' }; continue; }
          if (!S.links[here.id].primed) { O.units[u.id] = { type: 'prime', link: here.id }; continue; }
        }
        const next = ['guandu', 'tamkang'].find(id => S.links[id].state !== 'blown' && !S.links[id].primed);
        if (next) { const goal = next === 'guandu' ? SITE.gdE : SITE.tkN; if (u.k !== goal) { const p = route(S, u, goal, taken); if (p && !G.unitAt(S, p[0].k)) { const o = advance(S, u, p, !redNear(u.k, 3), taken); if (o.type !== 'hold') { O.units[u.id] = o; taken.add(o.path[o.path.length - 1]); } } } }
        void opt; continue;
      }
      const adj = G.options(S, u).attack.map(k => G.unitAt(S, k));
      if (u.type === 'gar') {       // 守備部隊原則上固守；對方被壓制或只剩殘部時才出擊
        const t = adj.find(e => e.str <= 1 && u.str >= 2 && G.cover(e.k) === false);
        if (t) O.units[u.id] = { type: 'attack', target: t.k };
        continue;
      }
      // 預備隊：對過河或逼近要點的紅軍逆襲
      if (adj.length) {
        const t = adj.slice().sort((a, b) => (b.exposed - a.exposed) || (a.str - b.str))[0];
        support(S, 'blue', O, t.k, false);
        O.units[u.id] = { type: 'attack', target: t.k }; continue;
      }
      const threats = reds.filter(r => H[r.k].bank === 'B' || OBJ.some(o => S.control[o.k] === 'blue' && G.dist(o.k, r.k) <= 2 && H[o.k].bank === 'B'));
      let best = null, bv = 1e9;
      for (const r of threats) { const p = route(S, u, r.k, taken); if (p && p.cost < bv && !p.some(s => s.link && S.links[s.link].state === 'blocked')) { bv = p.cost; best = p; } }
      if (best && best.length > 1) { const o = advance(S, u, best.slice(0, -1), bv > 3, taken); if (o.type !== 'hold') { O.units[u.id] = o; taken.add(o.path[o.path.length - 1]); } else taken.add(u.k); } else taken.add(u.k);
    }
    // 剩下的火力打暴露的紅軍
    const left = t => S.sup.blue[t] - O.support.filter(s => s.type === t).length;
    const tg = reds.filter(r => r.exposed && !O.support.some(s => s.target === r.k)).sort((a, b) => TYPES[b.type].atk - TYPES[a.type].atk);
    const useful = r => mine.some(m => G.dist(m.k, r.k) <= 2) || H[r.k].bank === 'B' || S.turn >= 5;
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
