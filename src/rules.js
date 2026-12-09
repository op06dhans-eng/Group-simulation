// 淡水河口紅藍對抗：規則（純資料運算，不碰畫面；瀏覽器與 Node 都能用）
(function (root) {
'use strict';
function makeGame(MAP) {
  const K = (c, r) => c + ',' + r;
  const P = k => k.split(',').map(Number);
  const H = {}; MAP.hexes.forEach(h => { H[K(h.c, h.r)] = h; });
  const land = k => !!H[k] && H[k].t !== 'water' && H[k].t !== 'void';
  const urban = k => H[k].t === 'town' || H[k].t === 'city';
  const cover = k => (urban(k) || H[k].t === 'hill' || H[k].t === 'port');
  function nbrs(k) {
    const [c, r] = P(k);
    const d = (r & 1) ? [[-1, 0], [1, 0], [0, -1], [1, -1], [0, 1], [1, 1]] : [[-1, 0], [1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]];
    return d.map(([dc, dr]) => K(c + dc, r + dr)).filter(x => H[x]);
  }
  function cube(k) { const [c, r] = P(k); return [c - ((r - (r & 1)) >> 1), r]; }
  function dist(a, b) {
    const [x1, z1] = cube(a), [x2, z2] = cube(b); const dx = x2 - x1, dz = z2 - z1;
    return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz));
  }
  const riverCut = new Set();
  MAP.blocked.forEach(([a, b, c, d]) => { riverCut.add(K(a, b) + '|' + K(c, d)); riverCut.add(K(c, d) + '|' + K(a, b)); });
  const LINKS = {}; MAP.links.forEach(l => { LINKS[l.id] = { id: l.id, type: l.type, name: l.name, a: K(l.a[0], l.a[1]), b: K(l.b[0], l.b[1]) }; });
  const linkBetween = (a, b, type) => Object.values(LINKS).find(l => (!type || l.type === type) && ((l.a === a && l.b === b) || (l.a === b && l.b === a)));
  const st = n => K(MAP.sites[n][0], MAP.sites[n][1]);
  const SITE = { port: st('台北港'), tkS: st('淡江大橋南端'), tkN: st('淡江大橋北端'), gdW: st('關渡大橋西端'), gdE: st('關渡大橋東端'),
    tamsui: st('淡水市區'), guanyin: st('觀音山'), beach: st('灘頭'), exit: st('北出口'), exitS: st('南出口') };
  const EXITS = [SITE.exit, SITE.exitS], EXIT_NEED = 2;
  // 關鍵地點。win: 'port' 連續控制即獲勝；win: 'bridge' 兩處同時控制即獲勝
  const OBJ = [
    { k: SITE.port, name: '台北港', win: 'port' }, { k: SITE.tkN, name: '淡江大橋北端', win: 'bridge' }, { k: SITE.gdE, name: '關渡大橋東端', win: 'bridge' },
    { k: SITE.tkS, name: '淡江大橋南端' }, { k: SITE.gdW, name: '關渡大橋西端' }, { k: SITE.tamsui, name: '淡水市區' }, { k: SITE.guanyin, name: '觀音山' }];
  const PORT_TURNS = 3, TURNS = 10, RANGE = 6, ADR = 3, STACK = 2;
  // mp：利用地形時的移動力；road：走大路最多幾格；armor：裝甲單位（攻擊開闊地加成、攻擊市區減半）
  const TYPES = {
    inf:   { name: '步兵營', ch: '步', atk: 3, str: 3, mp: 2, road: 4, ford: true },
    arm:   { name: '戰車營', ch: '戰', atk: 4, str: 3, mp: 3, road: 6, armor: true, townHalf: true },
    air:   { name: '空降營', ch: '降', atk: 2, str: 2, mp: 2, road: 4 },
    eng:   { name: '工兵連', ch: '工', atk: 1, str: 2, mp: 2, road: 4, eng: true },
    heavy: { name: '重裝營', ch: '重', atk: 5, str: 4, mp: 3, road: 6, armor: true, townHalf: true },
    gar:   { name: '守備營', ch: '守', atk: 2, str: 4, mp: 2, road: 4 },
    mech:  { name: '機步營', ch: '機', atk: 3, str: 3, mp: 3, road: 6 },
  };
  const SIDE = { red: '紅軍', blue: '藍軍' };
  const other = s => s === 'red' ? 'blue' : 'red';
  const NAMED = Object.keys(H).filter(k => H[k].name && land(k)).map(k => [k, H[k].name]).concat(OBJ.map(o => [o.k, o.name]), [[SITE.beach, '灘頭']]);
  const hexName = k => {
    const o = OBJ.find(x => x.k === k); if (o) return o.name;
    if (k === SITE.beach) return '灘頭'; if (H[k] && H[k].name) return H[k].name;
    let best = null, bd = 99; for (const [n, nm] of NAMED) { const d = dist(n, k); if (d < bd) { bd = d; best = nm; } }
    return best + '附近';
  };
  const uname = u => SIDE[u.side] + u.label;

  function newState(seed, opt) {
    opt = opt || {};
    const U = [];
    const add = (side, type, k, label, off) => U.push({ id: side[0] + U.length, side, type, k, label: label || TYPES[type].name, str: TYPES[type].str, exposed: false, suppressed: false, off: !!off, why: '' });
    add('red', 'inf', '1,7', '步兵一營'); add('red', 'inf', '2,6', '步兵二營'); add('red', 'inf', '0,7', '步兵三營');
    add('red', 'arm', '0,8', '戰車營'); add('red', 'eng', '1,8', '工兵連'); add('red', 'air', null, '空降營', true);
    add('blue', 'gar', SITE.port, '守備一營'); add('blue', 'gar', SITE.tkS, '守備二營'); add('blue', 'gar', SITE.tamsui, '守備三營');
    add('blue', 'gar', '9,10', '守備四營'); add('blue', 'mech', SITE.tkN, '機步營'); add('blue', 'arm', SITE.gdE, '戰車營'); add('blue', 'eng', SITE.tkN, '工兵連');
    const links = {}; Object.keys(LINKS).forEach(id => { links[id] = { state: 'open', primed: false }; });
    const control = {}; OBJ.forEach(o => { control[o.k] = 'blue'; });
    const sup = opt.sup || { red: { recon: 2, fire: 2, air: 1 }, blue: { recon: 2, fire: 3, air: 1 } };
    return { turn: 1, over: null, exited: 0, rf: opt.rf || 1, portTurns: opt.portTurns || PORT_TURNS, units: U, links, control, sup: JSON.parse(JSON.stringify(sup)), portHeld: 0, reinf: 0, seed: (seed >>> 0) || 1,
      stats: { loss: { red: 0, blue: 0 }, blown: [], objTurn: {}, hist: [], counter: 0, wasted: { red: 0, blue: 0 }, hitExposed: { red: 0, blue: 0 } }, ai: {} };
  }
  function rnd(S) { let t = (S.seed += 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const alive = (S, side) => S.units.filter(u => u.str > 0 && !u.off && !u.out && (!side || u.side === side));
  const unitsAt = (S, k) => S.units.filter(u => u.str > 0 && !u.off && !u.out && u.k === k);
  const unitAt = (S, k) => S.units.find(u => u.str > 0 && !u.off && !u.out && u.k === k);
  // 這一格還容得下 side 的單位嗎（不能有對方，己方最多兩個）
  const room = (S, k, side) => { const a = unitsAt(S, k); return !a.length || (a[0].side === side && a.length < STACK); };
  const score = S => OBJ.filter(o => o.win && S.control[o.k] === 'red').length;
  const anchors = (S, side) => side === 'red' ? [SITE.beach].concat(S.control[SITE.port] === 'red' ? [SITE.port] : []) : [SITE.tamsui, SITE.gdE].filter(k => S.control[k] === 'blue');
  const inAD = (S, side, k) => anchors(S, side).some(a => dist(a, k) <= ADR);        // k 是否在 side 的防空涵蓋內
  const inFireRange = (S, side, k) => side === 'blue' || anchors(S, 'red').some(a => dist(a, k) <= RANGE);
  const farFromBase = (S, k) => anchors(S, 'red').every(a => dist(a, k) > RANGE);

  // 從 k 出發可以走的下一步。mode: 'normal' 利用地形、'road' 走大路
  function steps(S, k, mode, ignoreState) {
    const out = [];
    for (const n of nbrs(k)) {
      if (!land(n) || riverCut.has(k + '|' + n)) continue;
      if (mode === 'road') {
        if (!(H[k].road && H[n].road)) continue;
        const tn = linkBetween(k, n, 'tunnel');
        if (tn && S.links[tn.id].state !== 'open' && !ignoreState) continue;
      }
      out.push({ to: n, link: null });
    }
    for (const l of Object.values(LINKS)) {
      if (l.type !== 'bridge' || (l.a !== k && l.b !== k)) continue;
      const s = S.links[l.id].state;
      if (s === 'blown') continue;
      if (s === 'blocked' && !ignoreState) continue;
      out.push({ to: l.a === k ? l.b : l.a, link: l.id });
    }
    return out;
  }
  // 接敵：這一格緊鄰對方部隊（隔著河不算，橋通著才算）。走進接敵的格子就必須停下
  const contact = (S, k, side) => steps(S, k, 'normal').some(x => { const e = unitAt(S, x.to); return e && e.side !== side; });
  const roadCost = k => H[k].t === 'city' ? 2 : 1;      // 走大路穿過巷弄狹窄的舊市區，一格算兩格
  const enterCost = k => cover(k) && H[k].t !== 'port' ? 2 : 1;
  function canFord(S, u) {
    const out = [];
    for (const l of Object.values(LINKS)) {
      if (l.type !== 'ford' || (l.a !== u.k && l.b !== u.k)) continue;
      const ok = u.side === 'red' ? !!TYPES[u.type].ford : alive(S, 'blue').some(e => e.type === 'eng' && (e.k === l.a || e.k === l.b));
      if (ok) out.push({ link: l.id, to: l.a === u.k ? l.b : l.a });
    }
    return out;
  }
  // 工兵可以作業的橋或隧道：自己在橋頭（隧道口）同一岸的兩格以內
  const engLinks = u => Object.values(LINKS).filter(l => l.type !== "ford" && [l.a, l.b].some(e => H[e].bank === H[u.k].bank && dist(e, u.k) <= 2));
  // 一個棋子這回合能下的命令
  function options(S, u) {
    const o = { normal: {}, road: {}, attack: [], ford: [], eng: [], land: [] };
    if (u.off) {
      if (u.type === 'air' && S.turn >= 2) o.land = Object.keys(H).filter(k => land(k) && !inAD(S, 'blue', k) && room(S, k, 'red'));
      return o;
    }
    const enemyAt = k => { const e = unitAt(S, k); return e && e.side !== u.side; };
    // 利用地形：步兵 2 點、車輛 3 點移動力，進市區或山地要 2 點；走進接敵的格子就停
    const T = TYPES[u.type], best = { [u.k]: 0 }, q = [[u.k, 0, []]];
    while (q.length) {
      const [k, c, p] = q.shift();
      for (const s of steps(S, k, 'normal')) {
        const nc = c + enterCost(s.to);
        if ((nc > T.mp && p.length) || enemyAt(s.to) || (best[s.to] !== undefined && best[s.to] <= nc)) continue;
        best[s.to] = nc; const np = p.concat(s.to); o.normal[s.to] = np; if (nc < T.mp && !contact(S, s.to, u.side)) q.push([s.to, nc, np]);
      }
    }
    // 走大路：沿幹道步兵最多 4 格、車輛最多 6 格；同樣接敵就停
    if (H[u.k].road) {
      const seen = { [u.k]: 0 }, q2 = [[u.k, [], 0]];
      while (q2.length) {
        const [k, p, c] = q2.shift();
        for (const s of steps(S, k, 'road')) {
          const nc = c + roadCost(s.to);
          if (nc > T.road || enemyAt(s.to) || (seen[s.to] !== undefined && seen[s.to] <= nc)) continue;
          seen[s.to] = nc; const np = p.concat(s.to); o.road[s.to] = np; if (!contact(S, s.to, u.side)) q2.push([s.to, np, nc]);
        }
      }
    }
    o.ford = canFord(S, u);
    o.attack = steps(S, u.k, 'normal').map(s => s.to).concat(u.side === 'red' ? o.ford.map(f => f.to) : []).filter(enemyAt);
    if (TYPES[u.type].eng) {
      for (const l of engLinks(u)) {
        const L = S.links[l.id];
        if (L.state === 'open') o.eng.push({ act: 'block', link: l.id });
        if (L.state === 'blocked') o.eng.push({ act: 'clear', link: l.id });
        if (u.side === 'blue' && l.type === 'bridge' && L.state !== 'blown' && !L.primed) o.eng.push({ act: 'prime', link: l.id });
      }
    }
    return o;
  }
  const emptyOrders = () => ({ units: {}, support: [], detonate: [] });

  // 結算一回合。O = { blue: 命令, red: 命令 }；回傳事件清單並直接更新 S
  function resolve(S, O) {
    const ev = [];
    const log = (k, text, hexes, card, fx) => ev.push({ k, text, hexes: hexes || [], card: card || null, fx: fx || null });
    const byId = id => S.units.find(u => u.id === id && u.str > 0);
    const roll = (atk, mod) => { const x = atk * mod / 3, b = Math.floor(x); return b + (rnd(S) < x - b ? 1 : 0); };
    const hurt = (u, d) => { d = Math.min(d, u.str); u.str -= d; S.stats.loss[u.side] += d; return d; };
    const died = u => { if (u.str <= 0) log('dead', uname(u) + '失去戰力，退出戰場。', [u.k]); };
    S.units.forEach(u => { u.nx = ''; u.moved = false; });
    ['blue', 'red'].forEach(s => { O[s] = Object.assign(emptyOrders(), O[s] || {}); });

    // 一、引爆
    for (const id of O.blue.detonate) {
      const L = S.links[id], l = LINKS[id]; if (!L || !L.primed || L.state === 'blown') continue;
      const redEnd = [l.a, l.b].some(k => { const e = unitAt(S, k); return e && e.side === 'red'; });
      if (redEnd) { log('blowfail', '藍軍想引爆' + l.name + '，但紅軍已經占住橋頭，來不及了。', [l.a, l.b], 'blowlate'); continue; }
      L.state = 'blown'; L.primed = false; S.stats.blown.push({ id, turn: S.turn });
      log('blow', '藍軍引爆' + l.name + '。這座橋之後雙方都不能再使用。', [l.a, l.b], 'blow', { t: 'blast', link: id });
    }
    // 二、偵察
    for (const side of ['blue', 'red']) for (const s of O[side].support) {
      if (s.type !== 'recon' || S.sup[side].recon <= 0 || !H[s.target]) continue;
      S.sup[side].recon--;
      const found = alive(S).filter(u => u.side !== side && dist(u.k, s.target) <= 1);
      found.forEach(u => { u.exposed = true; u.why = '被無人機發現'; });
      log('recon', SIDE[side] + '無人機偵察' + hexName(s.target) + '一帶' + (found.length ? '，發現' + found.map(uname).join('、') + '。' : '，沒有發現對方。'), [s.target], found.length ? 'find' : null, { t: 'drone', side, k: s.target });
    }
    // 三、遠程火力與空中支援：只打得到暴露的棋子
    const pend = [];
    for (const side of ['blue', 'red']) for (const s of O[side].support) {
      if (s.type !== 'fire' && s.type !== 'air') continue;
      if (S.sup[side][s.type] <= 0 || !H[s.target]) continue;
      const nm = SIDE[side] + (s.type === 'fire' ? '遠程火力' : '空中支援');
      if (s.type === 'fire' && !inFireRange(S, side, s.target)) { log('miss', nm + '打不到' + hexName(s.target) + '（超出射程）。', [s.target]); continue; }
      S.sup[side][s.type]--;
      const ts = unitsAt(S, s.target).filter(u => u.side !== side);
      if (!ts.length) { S.stats.wasted[side]++; log('miss', nm + '落在' + hexName(s.target) + '，那裡沒有對方部隊。', [s.target], null, { t: s.type, side, k: s.target, miss: 1 }); continue; }
      const hit = ts.filter(u => u.exposed);
      if (!hit.length) { S.stats.wasted[side]++; log('miss', nm + '打向' + hexName(s.target) + '，但' + ts.map(uname).join('、') + '沒有暴露（要先用無人機偵察），火力落空。', [s.target], 'exposed', { t: s.type, side, k: s.target, miss: 1 }); continue; }
      if (s.type === 'air' && inAD(S, other(side), s.target) && rnd(S) < 0.5) { S.stats.wasted[side]++; log('miss', nm + '飛向' + hexName(s.target) + '，被' + SIDE[other(side)] + '防空攔截。', [s.target], 'airdef', { t: 'air', side, k: s.target, shot: 1 }); continue; }
      const t = hit.sort((x, y) => y.str - x.str)[0];     // 一次火力只打得到一個單位
      pend.push({ t, d: roll(s.type === 'fire' ? 3 : 4, cover(t.k) ? 0.5 : 1), nm, side, type: s.type });
    }
    pend.forEach(p => {
      if (p.t.str <= 0) return;
      const d = hurt(p.t, p.d); p.t.suppressed = true; S.stats.hitExposed[p.side]++;
      log('fire', p.nm + '命中暴露的' + uname(p.t) + '：' + (d ? '損失 ' + d + ' 點兵力，' : '') + '這回合被壓制。', [p.t.k], 'suppress', { t: p.type, side: p.side, k: p.t.k }); died(p.t);
    });

    // 四、移動
    const movers = [];
    for (const side of ['blue', 'red']) for (const id of Object.keys(O[side].units)) {
      const o = O[side].units[id], u = byId(id); if (!u || u.side !== side) continue;
      if ((o.type === 'move' || o.type === 'road') && !u.off && Array.isArray(o.path) && o.path.length)
        movers.push({ u, path: o.path.slice(0, o.type === 'road' ? TYPES[u.type].road : 3), i: 0, mode: o.type === 'road' ? 'road' : 'normal', mp: TYPES[u.type].mp, rc: TYPES[u.type].road, done: false });
      if (o.type === 'ford' && !u.off) { const f = canFord(S, u).find(x => x.link === o.link); if (f) movers.push({ u, path: [f.to], i: 0, mode: 'ford', mp: 2, done: false }); }
    }
    movers.sort((a, b) => a.path.length - b.path.length || (a.u.side === 'blue' ? -1 : 1));
    for (let round = 0; round < 6; round++) {
      const moved = new Set(); let prog = true;
      while (prog) {
        prog = false;
        for (const m of movers) {
          if (m.done || moved.has(m)) continue;
          const u = m.u, nx = m.path[m.i];
          if (u.str <= 0 || !nx || (u.suppressed && m.i >= 1)) { m.done = true; continue; }
          if (m.mode === 'ford') {
            if (u.suppressed) { m.done = true; log('stop', uname(u) + '被壓制，無法渡河。', [u.k]); continue; }
          } else {
            const br = linkBetween(u.k, nx, 'bridge');
            if (br && S.links[br.id].state !== 'open') {
              m.done = true; u.nx = '被擋在橋頭';
              log('stop', uname(u) + '被擋在' + br.name + (S.links[br.id].state === 'blown' ? '（橋已炸毀）' : '（橋上有阻絕）') + '，停在橋頭，位置暴露。', [u.k], 'block'); continue;
            }
            const ok = steps(S, u.k, m.mode).some(s => s.to === nx);
            if (!ok) { m.done = true; if (m.mode === 'road' && linkBetween(u.k, nx, 'tunnel')) { u.nx = '被擋在隧道口'; log('stop', uname(u) + '被擋在觀音山隧道口。', [u.k], 'block'); } continue; }
            if (m.mode === 'normal') { const c = enterCost(nx); if (m.i > 0 && c > m.mp) { m.done = true; continue; } m.mp -= c; }
            if (m.mode === 'road') { const c = roadCost(nx); if (c > m.rc) { m.done = true; continue; } m.rc -= c; }
          }
          const occ = unitsAt(S, nx);
          if (occ.length && occ[0].side !== u.side) { m.done = true; log('stop', uname(u) + '前進時遇到' + uname(occ[0]) + '，停在' + hexName(u.k) + '。', [u.k]); continue; }
          if (occ.length >= STACK) { if (m.mode === 'normal') m.mp += enterCost(nx); if (m.mode === 'road') m.rc += roadCost(nx); m.full = nx; continue; }
          u.k = nx; m.i++; u.moved = true; moved.add(m); prog = true;
          if (m.mode === 'road') u.nx = '走大路';
          if (m.mode !== 'ford' && m.i < m.path.length && contact(S, nx, u.side)) { m.done = true; m.met = true; }
          if (m.mode === 'ford') { u.nx = '正在渡河'; log('ford', uname(u) + '渡河到' + hexName(nx) + '，渡河時位置暴露。', [nx], 'ford'); m.done = true; }
        }
      }
    }
    movers.forEach(m => { if (!m.done && m.i < m.path.length && m.full && m.u.str > 0) log('stop', uname(m.u) + '要去的' + hexName(m.full) + '已經站滿（一格最多兩個單位），停在' + hexName(m.u.k) + '。', [m.u.k]); });
    movers.forEach(m => { if (m.met && m.u.str > 0) log('stop', uname(m.u) + '在' + hexName(m.u.k) + '接敵，必須停下。', [m.u.k], 'zoc'); });
    movers.forEach(m => { if (m.mode === 'road' && m.i > 0) log('move', uname(m.u) + '走大路趕到' + hexName(m.u.k) + '，速度快但位置暴露。', [m.u.k], 'exposed'); });
    // 空降
    for (const id of Object.keys(O.red.units)) {
      const o = O.red.units[id], u = byId(id); if (!u || o.type !== 'land' || !u.off || u.type !== 'air') continue;
      if (S.turn < 2 || !land(o.target) || inAD(S, 'blue', o.target) || !room(S, o.target, 'red')) { log('stop', '紅軍空降取消：降落點不能使用。', H[o.target] ? [o.target] : []); continue; }
      u.off = false; u.k = o.target; u.nx = '剛空降'; u.moved = true;
      log('land', uname(u) + '空降在' + hexName(u.k) + '，落地時位置暴露。', [u.k], 'exposed', { t: 'drop', k: u.k, id: u.id });
    }

    // 五、交戰
    const atks = [];
    for (const side of ['blue', 'red']) for (const id of Object.keys(O[side].units)) {
      const o = O[side].units[id], u = byId(id); if (!u || u.side !== side || o.type !== 'attack' || u.off) continue;
      if (u.suppressed) { log('stop', uname(u) + '被壓制，這回合無法攻擊。', [u.k], 'suppress'); continue; }
      const viaFord = !steps(S, u.k, 'normal').some(s => s.to === o.target);
      if (viaFord && !(side === 'red' && canFord(S, u).some(f => f.to === o.target))) continue;
      u.nx = '發起攻擊';
      const ds = unitsAt(S, o.target).filter(e => e.side !== side).sort((x, y) => y.str - x.str);
      if (!ds.length) { log('miss', uname(u) + '攻擊' + hexName(o.target) + '，但對方已經不在那裡。', [o.target]); continue; }
      atks.push({ u, d: ds[0], ds, t: o.target, viaFord });
    }
    const pool = {}, left = {}, back = new Map();
    for (const a of atks) {
      const T = TYPES[a.u.type]; let mod = 1; const why = [];
      if (cover(a.t)) { mod *= 0.5; why.push('目標有地形掩蔽'); }
      if (T.townHalf && urban(a.t)) { mod *= 0.5; why.push('裝甲不利市區'); }
      if (T.armor && H[a.t].t === 'open') { mod *= 1.5; why.push('裝甲衝擊開闊地'); }
      if (a.viaFord) { mod *= 0.5; why.push('隔河強渡'); }
      if (a.d.suppressed) { mod *= 2; why.push('目標被壓制'); }
      const ctr = a.u.side === 'blue' && farFromBase(S, a.t);
      if (ctr) { mod *= 1.5; why.push('逆襲'); S.stats.counter++; }
      if (left[a.t] === undefined) left[a.t] = a.ds.reduce((n, e) => n + e.str, 0);
      const x = Math.min(roll(T.atk, mod), left[a.t]); left[a.t] -= x; pool[a.t] = (pool[a.t] || 0) + x; a.x = x; a.why = why; a.ctr = ctr;
      const rf = a.ds.find(e => !e.suppressed); a.rf = rf;
      if (rf) { a.amb = H[a.t].t === 'city'; a.back = roll(TYPES[rf.type].atk * (S.rf || 1), a.amb ? 1.5 : 1); back.set(a.u, (back.get(a.u) || 0) + a.back); } else a.back = 0;
    }
    for (const a of atks) {
      log('attack', uname(a.u) + '攻擊' + hexName(a.t) + '的' + a.ds.map(uname).join('、') + (a.why.length ? '（' + a.why.join('、') + '）' : '') + '：造成 ' + a.x + ' 點損失'
        + (!a.rf ? '，對方被壓制無法還擊。' : '，自己被' + (a.amb ? '巷戰伏擊' : '還擊') + '損失 ' + Math.min(a.back, a.u.str) + ' 點。'), [a.u.k, a.t], a.ctr ? 'counter' : (a.amb ? 'city' : (a.d.suppressed ? 'assault' : (cover(a.t) ? 'cover' : null))));
    }
    const hitU = new Set();
    Object.keys(pool).forEach(t => { let p = pool[t]; const ds = atks.find(a => a.t === t).ds; for (const e of ds) { if (p <= 0) break; p -= hurt(e, p); hitU.add(e); } });
    back.forEach((x, u) => { hurt(u, x); hitU.add(u); });
    hitU.forEach(u => died(u));
    Object.keys(pool).forEach(t => { if (!unitsAt(S, t).length) log('take', hexName(t) + '的守軍已經被擊潰，這一格空出來了。', [t]); });

    // 六、工兵作業
    for (const side of ['blue', 'red']) for (const id of Object.keys(O[side].units)) {
      const o = O[side].units[id], u = byId(id); if (!u || u.side !== side || !TYPES[u.type].eng || u.off) continue;
      if (!['block', 'clear', 'prime'].includes(o.type)) continue;
      const l = LINKS[o.link], L = S.links[o.link]; if (!l || !engLinks(u).includes(l)) continue;
      if (u.suppressed) { log('stop', uname(u) + '被壓制，作業中斷。', [u.k]); continue; }
      if (o.type === 'block' && L.state === 'open') { L.state = 'blocked'; log('eng', uname(u) + '在' + l.name + '設好阻絕，雙方都暫時無法通過。', [l.a, l.b], 'block'); }
      else if (o.type === 'clear' && L.state === 'blocked') { L.state = 'open'; log('eng', uname(u) + '撤除' + l.name + '的阻絕，恢復通行。', [l.a, l.b]); }
      else if (o.type === 'prime' && side === 'blue' && l.type === 'bridge' && L.state !== 'blown') { L.primed = true; log('eng', uname(u) + '完成' + l.name + '的爆破準備，下回合起可以下令引爆。', [l.a, l.b], 'prime'); }
    }

    // 七、回合結束：暴露、占領、增援、勝負
    const A = alive(S);
    for (const u of A) {
      let why = u.nx;
      if (!why && H[u.k].t === 'open' && A.some(e => e.side !== u.side && H[e.k].t === 'hill' && dist(e.k, u.k) <= 2)) why = '在開闊地被對方從高處看見';
      u.exposed = !!why; u.why = why || ''; u.suppressed = false;
    }
    S.units.forEach(u => { if (u.str <= 0) { u.exposed = false; u.suppressed = false; } });
    for (const o of OBJ) {
      const u = unitAt(S, o.k);
      if (u && S.control[o.k] !== u.side) {
        S.control[o.k] = u.side; if (u.side === 'red' && !S.stats.objTurn[o.k]) S.stats.objTurn[o.k] = S.turn;
        log('control', SIDE[u.side] + (u.side === 'red' ? '占領' : '奪回') + o.name + '。', [o.k], u.side === 'red' && o.k === SITE.port ? 'port' : null);
      }
    }
    for (const u of alive(S, 'red')) {
      if (!EXITS.includes(u.k)) continue;
      u.out = true; S.exited++; log('exit', uname(u) + '從' + hexName(u.k) + '突破，往台北市區前進（已有 ' + S.exited + ' 個單位突破，滿 ' + EXIT_NEED + ' 個紅軍就獲勝）。', [u.k], 'exit');
    }
    if (S.control[SITE.port] === 'red') S.portHeld++; else S.portHeld = 0;
    if (S.portHeld >= 2 && S.portHeld < S.portTurns && S.reinf < 4) {
      const spot = [SITE.port].concat(nbrs(SITE.port)).find(k => land(k) && room(S, k, 'red'));
      if (spot) {
        S.reinf++; S.units.push({ id: 'r' + S.units.length, side: 'red', type: 'heavy', k: spot, label: '重裝' + '一二三四'[S.reinf - 1] + '營', str: TYPES.heavy.str, exposed: true, suppressed: false, off: false, why: '剛下船' });
        log('reinf', '紅軍重裝營從台北港上岸（第 ' + S.reinf + ' 個）。只要港口還在紅軍手上，後續兵力就會一直進來。', [spot], 'port');
      }
    }
    if (S.portHeld > 0 && S.portHeld < S.portTurns) log('port', '紅軍已連續 ' + S.portHeld + ' 回合控制台北港（滿 ' + S.portTurns + ' 回合就獲勝）。', [SITE.port]);
    S.stats.hist.push({ turn: S.turn, port: S.portHeld, keys: score(S), lossR: S.stats.loss.red, lossB: S.stats.loss.blue });
    if (S.exited >= EXIT_NEED) S.over = { winner: 'red', how: 'exit', why: '紅軍有 ' + S.exited + ' 個單位突破防線，往台北市區前進。', turn: S.turn };
    else if (S.portHeld >= S.portTurns) S.over = { winner: 'red', how: 'port', why: '紅軍連續 ' + S.portTurns + ' 回合控制台北港，後續兵力源源不絕上岸，藍軍已經無法逆轉。', turn: S.turn };
    else if (S.control[SITE.tkN] === 'red' && S.control[SITE.gdE] === 'red') S.over = { winner: 'red', how: 'bridge', why: '紅軍同時控制兩座橋的北岸橋頭，淡水一帶的藍軍被前後包圍。', turn: S.turn };
    else if (!S.units.some(u => u.side === 'red' && u.str > 0 && !u.out)) S.over = { winner: 'blue', how: 'wipe', why: '紅軍已無可用兵力。', turn: S.turn };
    else if (S.turn >= TURNS) S.over = { winner: 'blue', how: 'time', why: '藍軍撐過 ' + TURNS + ' 回合，紅軍沒有在時限內達成任何一個目標。', turn: S.turn };
    if (S.over) log('over', (S.over.winner === 'red' ? '紅軍獲勝：' : '藍軍獲勝：') + S.over.why, []);
    else S.turn++;
    return ev;
  }

  return { MAP, H, K, P, LINKS, SITE, OBJ, TYPES, SIDE, EXITS, EXIT_NEED, roadCost, urban, PORT_TURNS, STACK, TURNS, RANGE, ADR, unitsAt, room, other, nbrs, dist, land, cover, steps, options, canFord, enterCost,
    newState, resolve, emptyOrders, alive, unitAt, score, engLinks, contact, anchors, inAD, inFireRange, farFromBase, hexName, uname, linkBetween, rnd };
}
root.makeGame = makeGame;
if (typeof module !== 'undefined') module.exports = { makeGame };
})(typeof window !== 'undefined' ? window : globalThis);
