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
      if (TYPES[u.type].amph) for (const to of (G.AMPH[k] || [])) cand.push({ to, link: 'amph:' + to, via: 'ford' });       // 兩棲裝甲營：河岸任何地方都能過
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
    for (let i = 0; i < keys.length && i < G.TYPES[u.type].road; i++) { const p = keys.slice(0, i + 1); if (opt.road[keys[i]] && opt.road[keys[i]].join('|') === p.join('|')) road = p; else break; }
    for (let i = 0; i < keys.length && i < G.TYPES[u.type].mp; i++) { if (opt.normal[keys[i]]) norm = opt.normal[keys[i]]; else break; }
    const free = p => { while (p.length && load && (load[p[p.length - 1]] || 0) >= G.STACK) p = p.slice(0, -1); return p; };
    road = free(road); norm = free(norm);
    if (allowRoad && road.length > norm.length) return { type: 'road', path: road };
    if (norm.length) return { type: 'move', path: norm };
    if (road.length && allowRoad) return { type: 'road', path: road };
    return { type: 'hold' };
  }
  // 對目標格安排火力；回傳是否排到了
  function support(S, side, O, target, wantAssault) {
    const sup = S.sup[side], left = t => sup[t] - O.support.filter(s => s.type === t).length;
    const es = G.unitsAt(S, target).filter(e => e.side !== side); if (!es.length) return false;
    if (O.support.some(s => (s.type === 'fire' || s.type === 'air') && s.target === target)) return true;
    const canFire = left('fire') > 0 && G.inFireRange(S, side, target), canAir = left('air') > 0 && (wantAssault || !G.inAD(S, G.other(side), target));
    if (!canFire && !canAir) return false;
    O.support.push({ type: canFire ? 'fire' : 'air', target }); return true;
  }
  const mk = (O, load) => (u, o) => {
    if (o && o.type !== 'hold') O.units[u.id] = o;
    const k = o && (o.type === 'move' || o.type === 'road' || (o.type === 'attack' && o.path && o.path.length)) ? o.path[o.path.length - 1] : (o && o.type === 'land' ? o.target : u.k);
    if (k) load[k] = (load[k] || 0) + 1;
  };

  // 下令攻擊：路上最近的對手如果這回合打得到（緊鄰，或靠上去就能打），回傳攻擊命令
  const pickPath = (opt, t, load) => { const all = opt.atkAll[t]; return all ? (all.find(p => !p.length || !load || (load[p[p.length - 1]] || 0) < G.STACK) || null) : null; };
  function hitOrder(S, u, path, opt, load) {
    const side = u.side, i = path.findIndex(p => enemyAt(S, p.k, side)); if (i < 0) return null;
    const t = path[i].k, ap = pickPath(opt, t, load); if (!ap) return null;
    if (path.slice(0, i + 1).some(p => p.via === 'land' && p.link && S.links[p.link].state !== 'open')) return null;
    return { type: 'attack', target: t, path: ap };
  }
  // 排完命令後檢查每一處攻擊的戰力比：太低就先加火力；還是不夠，就改成只靠上去、等人到齊再打
  function prune(S, side, O, min) {
    const ts = [...new Set(Object.values(O.units).filter(o => o.type === 'attack').map(o => o.target))];
    for (const t of ts) {
      let e = G.estimate(S, O, side, t); if (!e) continue;
      if (e.ratio < 2 && !e.sup) { support(S, side, O, t, true); e = G.estimate(S, O, side, t); }
      if (e.ratio >= min) continue;
      for (const id of Object.keys(O.units)) { const o = O.units[id]; if (o.type !== 'attack' || o.target !== t) continue; if (o.path && o.path.length) O.units[id] = { type: 'move', path: o.path }; else delete O.units[id]; }
      O.support = O.support.filter(x => !((x.type === 'fire' || x.type === 'air') && x.target === t));
    }
  }

  function planRed(S) {
    const O = G.emptyOrders(), mem = S.ai.red || (S.ai.red = {});
    if (!mem.plan) { mem.plan = G.rnd(S) < 0.65 ? 'port' : 'bridge'; mem.assign = {}; }
    const mine = S.units.filter(u => u.side === 'red' && u.str > 0), load = {}, put = mk(O, load);
    // 反砲兵：藍軍砲兵營還在，每回合就多挨兩次火力，所以最優先打掉它。遠程火力一定打；兵力還有 2 點時再加一次空中支援（在防空範圍內有一半機率被攔截，值得賭）
    { const art = G.alive(S, 'blue').find(e => TYPES[e.type].art && !e.off);
      if (art) { if (S.sup.red.fire > 0) O.support.push({ type: 'fire', target: art.k }); if (art.str > 1 && S.sup.red.air > 0) O.support.push({ type: 'air', target: art.k }); } }
    const first = u => {
      if (TYPES[u.type].drop) return ({ '空降一營': mem.plan === 'bridge' ? SITE.gdE : SITE.tkS, '空降二營': SITE.tkS, '空降三營': SITE.tkN, '空降輕裝甲營': mem.plan === 'bridge' ? SITE.gdE : SITE.tkN })[u.label] || SITE.tkS;
      if (TYPES[u.type].amph) return u.label === '兩棲裝甲一營' ? SITE.tkN : SITE.gdE;       // 兩棲裝甲營直接過河，去搶北岸的橋頭
      if (mem.plan === 'port') return ({ '步兵一營': SITE.port, '步兵二營': SITE.port, '步兵三營': SITE.tkS, '戰車一營': SITE.port, '戰車二營': SITE.port, '戰車三營': SITE.tkS, '工兵連': SITE.tkS })[u.label] || SITE.tkS;
      return ({ '步兵一營': SITE.port, '步兵三營': SITE.port, '戰車一營': SITE.port, '步兵二營': SITE.gdE })[u.label] || SITE.tkN;       // 戰車二、三營走台61線過淡江大橋
    };
    const fallback = u => [SITE.port, SITE.tkS, SITE.guanyin].map(k => ({ k, p: k === u.k ? { cost: 0 } : route(S, u, k) })).filter(x => x.p).sort((a, b) => a.p.cost - b.p.cost)[0];
    for (const u of mine) {
      let t = mem.assign[u.id]; if (t === undefined) t = first(u);
      if (!u.off && t && t !== u.k && !route(S, u, t)) { const f = fallback(u); t = f ? f.k : null; }
      // 港口拿下、站滿兩個單位後，多出來的人去堵淡江大橋南端
      if (t === SITE.port && S.control[SITE.port] === 'red' && u.k !== SITE.port && G.unitsAt(S, SITE.port).length >= G.STACK) t = SITE.tkS;
      // 據點到手後繼續往前推：淡江大橋南端 → 北端 → 關渡大橋東端；每個據點留一個單位看守
      const next = { [SITE.tkS]: SITE.tkN, [SITE.tkN]: SITE.gdE }[t];
      if (next && u.k === t && S.control[t] === 'red' && !TYPES[u.type].eng && G.unitsAt(S, t).filter(e => e.side === 'red').length >= 2 && route(S, u, next)) t = next;
      mem.assign[u.id] = t;
    }
    const order = mine.slice().sort((a, b) => { const f = u => { const t = mem.assign[u.id]; if (u.off || !t) return 99; if (u.k === t) return -1; const p = route(S, u, t); return p ? p.cost : 99; }; return f(a) - f(b); });
    let supported = 0;
    // 港口拿下後，貼在港口旁邊的藍軍會讓港口無法使用：能打到的單位優先把它們趕走（守在港口裡的單位打完不離開）
    const near = S.control[SITE.port] === 'red' ? [...new Set(G.alive(S, 'blue').filter(e => H[e.k].bank === H[SITE.port].bank && G.dist(e.k, SITE.port) <= (S.contest || 0)).map(e => e.k))].sort((a, b) => G.unitsAt(S, a).reduce((n, e) => n + e.str, 0) - G.unitsAt(S, b).reduce((n, e) => n + e.str, 0)) : [];
    const busy = new Set();
    if (near.length) for (const u of order) {
      if (u.off || TYPES[u.type].eng) continue; const opt = G.options(S, u), tg = near.find(k => pickPath(opt, k, load)); if (!tg) continue;
      if (supported < 3 && support(S, 'red', O, tg, true)) supported++;
      put(u, { type: 'attack', target: tg, path: pickPath(opt, tg, load), hold: u.k === SITE.port }); busy.add(u.id);
    }
    for (const u of order) {
      if (busy.has(u.id)) continue;
      const t = mem.assign[u.id];
      if (u.off) {
        if (!t || Object.values(O.units).filter(x => x.type === 'land').length >= G.DROP_MAX) continue;
        const spots = G.options(S, u).land.filter(k => (load[k] || 0) < G.STACK && !G.nbrs(k).some(n => enemyAt(S, n, 'red')));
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
      const hit = TYPES[u.type].eng ? null : hitOrder(S, u, path, G.options(S, u), load);
      if (hit) { if (supported < 3 && support(S, 'red', O, hit.target, true)) supported++; put(u, hit); continue; }
      if (e) { put(u, null); continue; }
      if (st.via === 'ford') { const ok = (load[st.k] || 0) < G.STACK; put(u, ok ? { type: 'ford', link: st.link } : null); if (ok) load[st.k] = (load[st.k] || 0) + 1; continue; }
      if (st.link && S.links[st.link].state === 'blocked') { put(u, null); continue; }
      put(u, advance(S, u, path, S.turn >= 5 || nearestEnemy(S, u) > 4, load));
    }
    prune(S, 'red', O, S.turn >= 8 ? 0.75 : 1);
    // 還沒用掉的遠程火力：打這回合要攻擊的目標，其次打貼著我方、兵力最多的藍軍（火力每回合都有，不用白不用）
    { const fl = () => S.sup.red.fire - O.support.filter(s => s.type === 'fire').length, mine = G.alive(S, 'red').filter(u => !u.off);
      const atkT = Object.values(O.units).filter(x => x.type === 'attack').map(x => x.target);
      const cand = G.alive(S, 'blue').filter(e => !O.support.some(s => s.type === 'fire' && s.target === e.k))
        .map(e => ({ k: e.k, v: (atkT.includes(e.k) ? 30 : 0) + (TYPES[e.type].art ? 60 : 0) + (mine.some(m => G.dist(m.k, e.k) <= 1) ? 10 : 0) + G.unitsAt(S, e.k).length * 4 + e.str })).sort((x, y) => y.v - x.v);
      for (const c of cand) { if (fl() <= 0) break; if (!O.support.some(s => s.type === 'fire' && s.target === c.k)) O.support.push({ type: 'fire', target: c.k }); } }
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
    // 港口被占之後：貼到港口旁邊去，讓港口無法使用；戰力比夠才反攻（不夠的話 prune 會把攻擊取消，留在原地牽制）
    const ring = Object.keys(H).filter(k => G.land(k) && k !== SITE.port && H[k].bank === H[SITE.port].bank && G.dist(k, SITE.port) <= (S.contest || 1));
    const contest = (u, opt) => {
      if (S.control[SITE.port] !== 'red') return null;
      if (opt.atkAll[SITE.port]) return { type: 'attack', target: SITE.port, path: pickPath(opt, SITE.port, load) || opt.atkPath[SITE.port] };       // 打得到港口就反攻（戰力比不夠時 prune 會改成只靠上去）
      if (ring.includes(u.k)) return { type: 'hold' };
      const c = ring.filter(k => (load[k] || 0) < G.STACK && !enemyAt(S, k, 'blue')).map(k => ({ k, p: route(S, u, k, load) })).filter(x => x.p && x.p.length && !x.p.some(q => q.link && S.links[q.link].state !== 'open')).sort((a, b) => (a.p.cost - (G.cover(a.k) ? 1.5 : 0)) - (b.p.cost - (G.cover(b.k) ? 1.5 : 0)))[0];
      if (!c) return null;
      return hitOrder(S, u, c.p, opt, load) || (enemyAt(S, c.p[0].k, 'blue') ? null : advance(S, u, c.p, nearestEnemy(S, u) > 2, load));
    };
    // 守備營：守住自己的據點；被逼退的話，據點空著就回去，被占了、打得到就打回去
    mem.home = mem.home || {};
    mine.filter(u => u.type === 'gar').forEach(u => {
      const home = mem.home[u.id] || (mem.home[u.id] = u.k); if (u.k === home) { put(u, null); return; }
      const opt = G.options(S, u);
      if (enemyAt(S, home, 'blue')) { const c = home === SITE.port ? contest(u, opt) : null; if (c) put(u, c); else if (opt.atkPath[home] !== undefined) put(u, { type: 'attack', target: home, path: opt.atkPath[home] }); else put(u, null); return; }
      if (opt.normal[home] && (load[home] || 0) < G.STACK) put(u, { type: 'move', path: opt.normal[home] }); else put(u, null);
    });
    for (const u of mine) {
      if (u.type === 'gar') continue;
      if (TYPES[u.type].art || u.type === 'res') { put(u, null); continue; }       // 砲兵營、後備營：留在原地
      if (TYPES[u.type].eng) {
        const e = G.options(S, u).eng, pr = e.find(x => x.act === 'prime' && x.link === 'guandu') || (mem.tk ? null : e.find(x => x.act === 'prime' && x.link === 'tamkang'));
        if (pr) { if (pr.link === 'tamkang') mem.tk = 1; put(u, { type: 'prime', link: pr.link }); continue; }
        if (!S.links.guandu.primed && S.links.guandu.state !== 'blown' && u.k !== SITE.gdE) { const p = route(S, u, SITE.gdE, load); if (p && !enemyAt(S, p[0].k, 'blue')) { put(u, advance(S, u, p, !redNear(u.k, 3), load)); continue; } }
        put(u, null); continue;
      }
      const opt = G.options(S, u), adj = opt.attack.map(k => G.unitAt(S, k));
      if (u.type === 'mech') {     // 機步營：開局就南下增援台北港，和守備營一起守
        if (u.k === SITE.port) { put(u, null); continue; }
        const p = S.control[SITE.port] === 'blue' ? route(S, u, SITE.port, load) : null;
        if (p && p.length && !p.some(s => s.link && S.links[s.link].state !== 'open')) {
          const hit = hitOrder(S, u, p, opt, load);
          if (hit) { support(S, 'blue', O, hit.target, false); put(u, hit); } else if (enemyAt(S, p[0].k, 'blue')) put(u, null); else put(u, advance(S, u, p, true, load));
          continue;
        }
      }
      // 戰車營：預備隊。先到淡江大橋北端待命；台北港告急或失守就過橋逆襲，北岸出現紅軍就回頭打
      const north = reds.filter(r => H[r.k].bank === 'B');
      if (!north.length) { const c = contest(u, opt); if (c) { if (c.type === 'attack') support(S, 'blue', O, c.target, false); put(u, c); continue; } }
      const portStr = G.unitsAt(S, SITE.port).filter(e => e.side === 'blue').reduce((n, e) => n + e.str, 0);
      const portCrisis = S.control[SITE.port] === 'red' || (portStr <= 3 && redNear(SITE.port, 1));
      let goal = SITE.tkN, strike = null;
      if (north.length) strike = north.slice().sort((a, b) => G.dist(a.k, u.k) - G.dist(b.k, u.k))[0].k;
      else if (portCrisis && S.links.tamkang.state === 'open') strike = SITE.port;
      if (adj.length && (strike || H[u.k].bank === 'A')) {
        const t = adj.slice().sort((a, b) => (b.exposed - a.exposed) || (a.str - b.str))[0];
        support(S, 'blue', O, t.k, false); put(u, { type: 'attack', target: t.k, path: pickPath(opt, t.k, load) || opt.atkPath[t.k] }); continue;
      }
      if (strike) goal = strike;
      if (u.k !== goal) {
        const p = route(S, u, goal, load);
        if (p && p.length && !p.some(s => s.link && S.links[s.link].state !== 'open')) {
          const hit = hitOrder(S, u, p, opt, load);
          if (hit) { support(S, 'blue', O, hit.target, false); put(u, hit); } else if (enemyAt(S, p[0].k, 'blue')) put(u, null); else put(u, advance(S, u, p, nearestEnemy(S, u) > 3, load));
          continue;
        }
      }
      put(u, null);
    }
    // 剩下的火力：優先打貼著我方或已經過河的紅軍，其次打擠在同一格的；火力每回合都有，不用白不用
    const left = t => S.sup.blue[t] - O.support.filter(s => s.type === t).length;
    const useful = r => mine.some(m => G.dist(m.k, r.k) <= 1) || H[r.k].bank === 'B';
    const worth = r => (useful(r) ? 20 : 0) + reds.filter(x => x.k === r.k).length * 6 + TYPES[r.type].atk * r.str / TYPES[r.type].str;
    const tg = reds.filter(r => !r.off && !O.support.some(s => s.target === r.k)).sort((a, b) => worth(b) - worth(a));
    if (tg.length && left('fire') > 0 && O.support.filter(s => s.type === 'fire').length < 1) O.support.push({ type: 'fire', target: tg[0].k });
    for (const r of tg) { if (!(left('arty') > 0)) break; if (!O.support.some(s => s.target === r.k)) O.support.push({ type: 'arty', target: r.k }); }       // 砲兵營射擊：打多管火箭沒打的、價值最高的那一格
    for (const r of tg) {
      if (!useful(r)) continue;
      if (left('fire') > 0 && O.support.filter(s => s.type === 'fire').length < 1) O.support.push({ type: 'fire', target: r.k });
      else if (left('air') > 0 && !G.inAD(S, 'red', r.k) && !O.support.some(s => s.type === 'air')) O.support.push({ type: 'air', target: r.k });
    }
    prune(S, 'blue', O, 0.9);
    return O;
  }
  return { plan: (S, side, level) => side === 'red' ? planRed(S, level) : planBlue(S, level), route };
}
root.makeAI = makeAI;
if (typeof module !== 'undefined') module.exports = { makeAI };
})(typeof window !== 'undefined' ? window : globalThis);
