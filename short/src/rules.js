// 淡水河口紅藍對抗：規則（純資料運算，不碰畫面；瀏覽器與 Node 都能用）
(function (root) {
'use strict';
function makeGame(MAP) {
  const K = (c, r) => c + ',' + r;
  const P = k => k.split(',').map(Number);
  const H = {}; MAP.hexes.forEach(h => { H[K(h.c, h.r)] = h; });
  const land = k => !!H[k] && H[k].t !== 'water' && H[k].t !== 'void';
  const urban = k => H[k].t === 'town' || H[k].t === 'city';
  const cover = k => (urban(k) || H[k].t === 'hill');       // 有掩蔽的地形：市區、舊市區、山地。港區是開闊的碼頭，沒有掩蔽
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
  const PORT_TURNS = 4, TURNS = 5, RANGE = 6, ADR = 3, STACK = 2;
  const FLEE = 'contact';       // 撤離被攻擊的那一格：contact＝回合開始時已經接敵的才被追擊扣 1 點（現行）；all＝一律扣；none＝不扣
  const ART_AT = '4,11';      // 藍軍砲兵營的開局位置
  const SPREAD = true;        // 合攻時攻方的損失輪流扣（每次扣當下兵力最多的那個，和守方一樣）；false＝舊算法，全扣在攻擊力最高的那個單位
  const MEET = true;          // 互相攻擊只打一場（遭遇戰）；false＝舊算法，雙方各打各的、算兩場
  const RED_FAST = 'all';       // 紅軍移動力加成的對象：all＝所有單位；armor＝只有裝甲單位（戰車、重裝、空降輕裝甲、兩棲裝甲）
  const BLUE_EXTRA = [['mech', '機步三營', '10,7']];       // 藍軍開局多一個機步營，放在關渡大橋東端當後方機動預備隊（2026-12-13 小幅加強藍軍：電腦對打紅軍勝率約 47% → 39%）
  const RED_PLUS = 2, RED_MP = 2, RED_ROAD = 2;       // 紅軍開局多兩組「戰車營＋步兵營」；紅軍所有單位的移動力（一般／走大路）各加 2
  // 戰果分數：每回合結束時，紅軍控制的據點各得幾分；另有突破、炸橋、殲滅的加減分。紅軍累積到 VP_GOAL 分就獲勝
  const VP_GOAL = 20, VP_SITE = [[SITE.port, '台北港', 2], [SITE.tkS, '淡江大橋南端', 1], [SITE.tkN, '淡江大橋北端', 2], [SITE.gdE, '關渡大橋東端', 2]], VP_EXIT = 3, VP_BLOW = 2, VP_KILL = 1;
  // mp：利用地形時的移動力；road：走大路最多幾格；armor：裝甲單位（攻擊開闊地加成、攻擊市區減半）
  const TYPES = {
    // soft：徒步或輕裝的部隊，在開闊地打裝甲單位時攻擊力減半
    inf:   { name: '步兵營', ch: '步', atk: 3, str: 3, mp: 2, road: 4, ford: true, soft: true },
    arm:   { name: '戰車營', ch: '戰', atk: 4, str: 4, mp: 3, road: 6, armor: true, townHalf: true },
    air:   { name: '空降營', ch: '降', atk: 2, str: 2, mp: 2, road: 4, soft: true, drop: true },
    lav:   { name: '空降輕裝甲營', ch: '輕', atk: 3, str: 3, mp: 3, road: 6, armor: true, townHalf: true, drop: true },       // 可以空投的輕型裝甲車
    eng:   { name: '工兵連', ch: '工', atk: 1, str: 2, mp: 2, road: 4, eng: true, soft: true },
    heavy: { name: '重裝營', ch: '重', atk: 5, str: 5, mp: 3, road: 6, armor: true, townHalf: true },
    gar:   { name: '守備營', ch: '守', atk: 2, str: 4, mp: 2, road: 4, soft: true },
    mech:  { name: '機步營', ch: '機', atk: 3, str: 3, mp: 3, road: 6 },
    mar:   { name: '陸戰營', ch: '陸', atk: 3, str: 3, mp: 6, road: 12, ford: true },                   // 兩棲部隊：車輛的速度，而且可以從渡河點過河
    amph:  { name: '兩棲裝甲營', ch: '兩', atk: 2, str: 2, mp: 3, road: 6, armor: true, townHalf: true, amph: true },       // 紅軍：火力薄，但不靠橋也不靠渡河點，河岸任何地方都能過河
    art:   { name: '砲兵營', ch: '砲', atk: 1, str: 2, mp: 2, road: 4, soft: true, art: true },       // 藍軍：只要還在，每回合多一次遠程火力；本身很脆弱
    res:   { name: '後備營', ch: '後', atk: 1, str: 1, mp: 2, road: 4, soft: true },       // 藍軍：臨時動員的後備部隊，只有 1 點兵力
    sof:   { name: '特戰營', ch: '特', atk: 3, str: 3, mp: 6, road: 8, ford: true, soft: true },     // 輕裝精銳：翻山越嶺跟車輛一樣快，但沒有重裝備
  };
  // 精簡版（5 回合）：部隊和完整版一樣，只把抵達時間提前。主力第 2 回合全到，戰車三營第 3 回合，後備營第 4 回合
  const BLUE_REINF = [[2, 'mech', '機步二營'], [2, 'arm', '戰車二營'], [2, 'mar', '66旅陸戰一營', '3,11', 'march'], [2, 'mar', '99旅陸戰一營', '0,8', 'landing'], [2, 'sof', '特戰營', '7,0', 'heli'], [3, 'arm', '戰車三營', '9,10', 'rear'],
    [4, 'res', '後備一營', '10,10', 'mobil'], [4, 'res', '後備二營', '11,12', 'mobil'], [4, 'res', '後備三營', '12,7', 'mobil']];
  const FORD_COST = 2;       // 兩棲裝甲營一道命令「先走到河邊再渡河」：渡河算 2 點移動力
  const ART_FIRE = 1, RED_AMPH = [3, 4];       // 砲兵營還在時，藍軍每回合多幾次遠程火力；紅軍兩棲裝甲營在哪幾回合結束時上岸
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
    const add = (side, type, k, label, off, str) => U.push({ id: side[0] + U.length, side, type, k, label: label || TYPES[type].name, str: str || TYPES[type].str, exposed: false, suppressed: false, off: !!off, why: '' });
    // 紅軍：裝甲集群擺在最前面（靠港口、台61線這一側），步兵和工兵跟在後面
    add('red', 'arm', '2,5', '戰車一營'); add('red', 'arm', '2,5', '戰車二營'); if ((opt.redArm || 3) >= 3) add('red', 'arm', '2,6', '戰車三營');
    add('red', 'inf', (opt.redPlus === undefined ? RED_PLUS : +opt.redPlus) >= 1 ? '2,7' : '2,6', '步兵一營'); add('red', 'inf', '1,7', '步兵二營'); add('red', 'inf', '1,7', '步兵三營'); add('red', 'eng', '0,7', '工兵連');
    { const ex = opt.redPlus === undefined ? RED_PLUS : +opt.redPlus; if (ex >= 1) { add('red', 'arm', '2,6', '戰車四營'); add('red', 'inf', '0,7', '步兵四營'); } if (ex >= 2) { add('red', 'arm', '1,8', '戰車五營'); add('red', 'inf', '1,8', '步兵五營'); } }
    add('red', 'air', null, '空降一營', true); add('red', 'air', null, '空降二營', true); add('red', 'air', null, '空降三營', true); add('red', 'lav', null, '空降輕裝甲營', true);
    add('blue', 'gar', SITE.port, '守備一營', false, opt.portStr || 3); add('blue', 'gar', SITE.tkS, '守備二營'); add('blue', 'gar', SITE.tamsui, '守備三營');
    (opt.blueExtra || BLUE_EXTRA).forEach(x => add('blue', x[0], x[2], x[1]));       // 藍軍開局多出來的單位
    add('blue', 'gar', '9,10', '守備四營'); add('blue', 'mech', SITE.tkN, '機步一營'); add('blue', 'arm', SITE.gdE, '戰車一營'); add('blue', 'eng', SITE.tkN, '工兵連'); if (opt.art !== 0) add('blue', 'art', opt.artAt || ART_AT, '砲兵營');       // 林口市區東側、緊鄰市區的台地樹林（山地格，不在市區裡）
    const links = {}; Object.keys(LINKS).forEach(id => { links[id] = { state: 'open', primed: false }; });
    const control = {}; OBJ.forEach(o => { control[o.k] = 'blue'; });
    const ft = opt.fireTurn || FIRE_TURN, sup = opt.sup || { red: { fire: ft.red, air: 2 }, blue: { fire: ft.blue, air: 1, arty: opt.art !== 0 ? (opt.artFire === undefined ? ART_FIRE : opt.artFire) : 0 } };       // 遠程火力每回合都有，空中支援整場有限
    return { artFire: opt.artFire === undefined ? ART_FIRE : opt.artFire, amph: opt.amph === undefined ? RED_AMPH.slice() : (opt.amph || []), fireTurn: ft, reinfMax: opt.reinfMax || 0, flee: opt.flee || FLEE, fordMove: opt.fordMove !== false, spread: opt.spread === undefined ? SPREAD : !!opt.spread, meet: opt.meet === undefined ? MEET : !!opt.meet, redFast: opt.redFast || RED_FAST, redMp: opt.redMp === undefined ? RED_MP : +opt.redMp, redRoad: opt.redRoad === undefined ? RED_ROAD : +opt.redRoad, vp: 0, turns: opt.turns || TURNS, vpGoal: opt.vpGoal || VP_GOAL, vpHist: [], turn: 1, over: null, exited: 0, rf: opt.rf || 1, portTurns: opt.portTurns || PORT_TURNS, contest: opt.contest === undefined ? 0 : +opt.contest, blueReinf: opt.blueReinf === undefined ? BLUE_REINF.map(x => x.slice()) : (typeof opt.blueReinf === 'number' ? (opt.blueReinf ? [[opt.blueReinf, 'mech', '機步二營'], [opt.blueReinf, 'arm', '戰車二營']] : []) : opt.blueReinf), units: U, links, control, sup: JSON.parse(JSON.stringify(sup)), portHeld: 0, reinf: 0, seed: (seed >>> 0) || 1,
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
  const inFireRange = () => true;       // 雙方的遠程火力都打得到全圖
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
  const redFast = (S, u) => u.side === 'red' && (S.redFast !== 'armor' || !!TYPES[u.type].armor);       // 紅軍的移動力加成給誰：全部單位，或只給裝甲單位
  const mpOf = (S, u) => TYPES[u.type].mp + (redFast(S, u) ? (S.redMp || 0) : 0), roadOf = (S, u) => TYPES[u.type].road + (redFast(S, u) ? (S.redRoad || 0) : 0);       // 移動力（一般／走大路），含陣營加成
  const contact = (S, k, side) => steps(S, k, 'normal').some(x => { const e = unitAt(S, x.to); return e && e.side !== side; });
  const RAMP = 2;       // 不在道路上的單位先走到旁邊的道路格「上路」：這一步算兩格
  const roadCost = k => H[k].t === 'city' ? 2 : 1;      // 走大路穿過巷弄狹窄的舊市區，一格算兩格
  const enterCost = k => cover(k) ? 2 : 1;
  // 兩棲裝甲營可以過河的地方：兩岸隔河相望的任何兩格（緊鄰，或中間只隔一格水面）
  const AMPH = {}, AMPH_NEAR = {}; { const L = Object.keys(H).filter(k => land(k) && (H[k].bank === 'A' || H[k].bank === 'B'));
    for (const a of L) for (const b of L) { if (H[a].bank === H[b].bank) continue; const d = dist(a, b); if (d === 1 || (d === 2 && nbrs(a).some(n => H[n] && H[n].t === 'water' && nbrs(b).includes(n)))) (AMPH[a] = AMPH[a] || []).push(b); }
    // 河口比較寬（中間隔兩格水）的河岸格，照上面的規則找不到對岸：補上「隔兩格水」的對岸，讓河邊每一格都渡得了河。面海的格子（台北港、灘頭）不算河岸
    const far = a => { const seen = new Set(), q = [], out = new Set(); nbrs(a).forEach(n => { if (H[n] && H[n].t === 'water') { seen.add(n); q.push([n, 1]); } });
      while (q.length) { const [w, d] = q.shift(); nbrs(w).forEach(n => { if (!H[n]) return; if (H[n].t === 'water') { if (d < 2 && !seen.has(n)) { seen.add(n); q.push([n, d + 1]); } } else if (land(n) && H[n].bank && H[n].bank !== H[a].bank) out.add(n); }); }
      return [...out]; };
    for (const a of Object.keys(AMPH)) AMPH_NEAR[a] = AMPH[a].slice(); const near = Object.keys(AMPH); for (const a of L) { if (near.includes(a)) continue; for (const b of far(a)) { AMPH[a] = AMPH[a] || []; if (!AMPH[a].includes(b)) AMPH[a].push(b); AMPH[b] = AMPH[b] || []; if (!AMPH[b].includes(a)) AMPH[b].push(a); } } }
  const fordEnd = (link, from) => String(link).startsWith('amph:') ? String(link).slice(5) : (LINKS[link] ? (LINKS[link].a === from ? LINKS[link].b : LINKS[link].a) : null);
  const fordName = link => String(link).startsWith('amph:') ? '河岸' : (LINKS[link] ? LINKS[link].name : '渡河點');
  function canFord(S, u) {
    const out = [];
    if (TYPES[u.type].amph) { (AMPH[u.k] || []).forEach(to => out.push({ link: 'amph:' + to, to })); return out; }
    for (const l of Object.values(LINKS)) {
      if (l.type !== 'ford' || (l.a !== u.k && l.b !== u.k)) continue;
      const ok = !!TYPES[u.type].ford || alive(S, u.side).some(e => e.type === 'eng' && (e.k === l.a || e.k === l.b));       // 步兵營自己就能渡河；其他單位（含戰車）要有己方工兵連在渡河點任一端架門橋
      if (ok) out.push({ link: l.id, to: l.a === u.k ? l.b : l.a });
    }
    return out;
  }
  // 工兵可以作業的橋或隧道：自己在橋頭（隧道口）同一岸的兩格以內
  const engLinks = u => Object.values(LINKS).filter(l => l.type !== "ford" && [l.a, l.b].some(e => H[e].bank === H[u.k].bank && dist(e, u.k) <= 2));
  // 一個棋子這回合能下的命令
  function options(S, u) {
    const o = { normal: {}, road: {}, attack: [], atkPath: {}, atkAll: {}, ford: [], eng: [], land: [] };
    if (u.off) {
      if (TYPES[u.type].drop) o.land = Object.keys(H).filter(k => dropZone(S, k));
      return o;
    }
    const enemyAt = k => { const e = unitAt(S, k); return e && e.side !== u.side; };
    // 利用地形：步兵 2 點、車輛 3 點移動力，進市區或山地要 2 點；走進接敵的格子就停
    const T = { mp: mpOf(S, u), road: roadOf(S, u) }, best = { [u.k]: 0 }, q = [[u.k, 0, []]];
    while (q.length) {
      const [k, c, p] = q.shift();
      for (const s of steps(S, k, 'normal')) {
        const nc = c + enterCost(s.to);
        if ((nc > T.mp && p.length) || enemyAt(s.to) || (best[s.to] !== undefined && best[s.to] <= nc)) continue;
        best[s.to] = nc; const np = p.concat(s.to); o.normal[s.to] = np; if (nc < T.mp && !contact(S, s.to, u.side)) q.push([s.to, nc, np]);
      }
    }
    // 走大路：沿幹道步兵最多 4 格、車輛最多 6 格；同樣接敵就停
    {
      const seen = { [u.k]: 0 }, q2 = [];
      if (H[u.k].road) q2.push([u.k, [], 0]);
      else for (const s of steps(S, u.k, 'normal')) { if (!H[s.to].road || enemyAt(s.to) || RAMP > T.road) continue; seen[s.to] = RAMP; o.road[s.to] = [s.to]; if (!contact(S, s.to, u.side)) q2.push([s.to, [s.to], RAMP]); }
      while (q2.length) {
        const [k, p, c] = q2.shift();
        for (const s of steps(S, k, 'road')) {
          const nc = c + roadCost(s.to);
          if (nc > T.road || enemyAt(s.to) || (seen[s.to] !== undefined && seen[s.to] <= nc)) continue;
          seen[s.to] = nc; const np = p.concat(s.to); o.road[s.to] = np; if (!contact(S, s.to, u.side)) q2.push([s.to, np, nc]);
        }
      }
    }
    o.ford = canFord(S, u); const fordHere = o.ford.map(f => f.to);
    // 攻擊：緊鄰的對手可以直接打；隔一段距離的對手，可以「先利用地形靠上去，到了旁邊就打」，一道命令完成
    steps(S, u.k, 'normal').map(s => s.to).concat(TYPES[u.type].ford || TYPES[u.type].amph ? fordHere : []).filter(enemyAt).forEach(t => { o.atkAll[t] = [[]]; });
    Object.keys(o.normal).sort((a, b) => (room(S, a, u.side) ? 0 : 1) - (room(S, b, u.side) ? 0 : 1) || o.normal[a].length - o.normal[b].length || (cover(b) ? 1 : 0) - (cover(a) ? 1 : 0))
      .forEach(k => steps(S, k, 'normal').forEach(s => { if (enemyAt(s.to)) (o.atkAll[s.to] = o.atkAll[s.to] || []).push(o.normal[k]); }));
    o.attack = Object.keys(o.atkAll); o.attack.forEach(t => { o.atkPath[t] = o.atkAll[t][0]; });
    // （本來就走得到的格子、或繞一圈又回到同一岸的格子，不算渡河目標）
    // 兩棲裝甲營：不在河邊也可以一道命令「先走到河邊，再渡河」。渡河算 FORD_COST 點移動力；走到河邊時如果已經接敵就得停下，不能接著渡；被壓制時不能渡
    if (TYPES[u.type].amph && !u.suppressed && S.fordMove !== false) {
      const via = {};
      for (const k of Object.keys(o.normal)) { if (!AMPH[k] || best[k] + FORD_COST > T.mp || contact(S, k, u.side)) continue;
        for (const to of AMPH[k]) { if (fordHere.includes(to) || enemyAt(to) || o.normal[to] || H[to].bank === H[u.k].bank) continue; const c = best[k] * 10 + dist(k, to); if (!via[to] || c < via[to].c) via[to] = { c, from: k }; } }
      Object.keys(via).forEach(to => o.ford.push({ link: 'amph:' + to, to, from: via[to].from, path: o.normal[via[to].from] }));
    }       // atkAll：所有可以靠上去的走法（最好的排最前面）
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
  // 空降場：要是開闊地、不在藍軍防空涵蓋內、沒有對方部隊、還站得下
  const FIRE_DMG = 1, AIR_DMG = 2;       // 遠程火力、空中支援各造成幾點損失（雙方相同）
  const FIRE_TURN = { red: 1, blue: 1 };       // 每回合可以呼叫幾次遠程火力
  const DROP_MAX = 2, dropZone = (S, k) => land(k) && !EXITS.includes(k) && room(S, k, 'red');       // 空降：任何陸地格都可以，只要那一格沒有對方部隊、還站得下，而且不是突破口
  const emptyOrders = () => ({ units: {}, support: [], detonate: [] });
  // ---- 交戰用的共用計算（結算和下令時的預估都用同一套） ----
  // 戰力比落在哪一欄，以及每一欄的結果：d 守方損失、a 攻方損失、r 守方是否被迫後撤
  const CRT = [
    { name: '攻擊受挫', d: 0, a: 2, r: false, min: 0 }, { name: '強攻消耗', d: 1, a: 2, r: false, min: 0.5 }, { name: '互有損失', d: 1, a: 1, r: false, min: 1 },
    { name: '逼退守軍', d: 1, a: 1, r: true, min: 2 }, { name: '擊退守軍', d: 1, a: 0, r: true, min: 3 }, { name: '擊潰守軍', d: 2, a: 0, r: true, min: 4 }];
  const column = x => { let i = 0; for (let j = 0; j < CRT.length; j++) if (x >= CRT[j].min) i = j; return i; };
  // 實際結算時，結果有 1/6 機率降一級、1/6 機率升一級，其餘照戰力比那一欄：預估就照這個算機率
  const oddsDist = idx => { const m = {}; const add = (i, p) => { i = Math.max(0, Math.min(CRT.length - 1, i)); m[i] = (m[i] || 0) + p; }; add(idx - 1, 1 / 6); add(idx, 4 / 6); add(idx + 1, 1 / 6); return Object.keys(m).map(Number).sort((a, b) => a - b).map(i => Object.assign({ idx: i, p: m[i] }, CRT[i])); };
  const fmt1 = x => (Math.round(x * 10) / 10).toString();
  const ratioText = x => x >= 1 ? '約 ' + fmt1(x) + ' 比 1' : '約 1 比 ' + fmt1(1 / Math.max(x, 0.05));
  // u 能不能打到 t：'land' 陸路相鄰（含通著的橋）、'ford' 紅軍步兵隔河強渡、null 打不到
  const adjVia = (S, u, t, from) => steps(S, from || u.k, 'normal').some(s => s.to === t) ? 'land' : (TYPES[u.type].amph && (AMPH[from || u.k] || []).includes(t)) ? 'ford' : (TYPES[u.type].ford && Object.values(LINKS).some(l => l.type === 'ford' && ((l.a === (from || u.k) && l.b === t) || (l.b === (from || u.k) && l.a === t))) ? 'ford' : null);
  // 攻守戰力：攻方＝各單位攻擊力（依情況加減）相加；守方＝那一格所有守軍的兵力相加，有掩蔽加倍、被壓制減半
  function strength(S, side, t, as, assumeSup, extra) {       // extra：互相攻擊時，對方原本一起出擊、站在別格的單位——它們也算進守方，一起迎戰
    const why = [], parts = [], dparts = []; const add = w => { if (!why.includes(w)) why.push(w); }; let A = 0;
    const armorInOpen = H[t].t === 'open' && unitsAt(S, t).some(e => e.side !== side && TYPES[e.type].armor);
    for (const a of as) {
      const T = TYPES[a.u.type]; let m = 1;
      if (T.soft && armorInOpen) { m *= 0.5; add('步兵在開闊地打不動裝甲'); }
      if (T.townHalf && urban(t)) { m *= 0.5; add('裝甲不利市區'); }
      if (T.armor && H[t].t === 'open') { m *= 1.5; add('裝甲衝擊開闊地'); }
      if (a.via === 'ford') { m *= 0.5; add('隔河強渡'); }
      if (a.u.suppressed) { m *= 0.5; add('攻方被壓制'); }
      const f = a.u.str / T.str; if (f < 1) add('攻方兵力不足');       // 攻擊力跟著剩下的兵力等比例下降：打到剩一半，攻擊力也只剩一半
      A += T.atk * f * m; parts.push(uname(a.u) + ' ' + T.atk + '×' + a.u.str + '/' + T.str + (m !== 1 ? '×' + m : '') + '＝' + fmt1(T.atk * f * m));
    }
    const ds0 = unitsAt(S, t).filter(e => e.side !== side), ds = ds0.concat((extra || []).filter(e => e.str > 0 && !ds0.includes(e))); let D = 0;
    const so = S.sortie, cv = cover(t), note = [];       // 掩蔽只給「站在這一格、而且這回合沒有出擊」的守軍；正要出擊的、從鄰格趕來迎戰的都沒有
    for (const e of ds) { const m = (e.suppressed || assumeSup) ? 0.5 : 1, here = ds0.includes(e), out = !!(so && so.has(e.id)), c2 = cv && here && !out ? 2 : 1; D += e.str * m * c2;
      dparts.push(uname(e) + ' ' + e.str + (m !== 1 ? '×0.5' : '') + (c2 === 2 ? '×2（掩蔽）' : '') + (!here ? '（從鄰格迎戰）' : (out && cv ? '（出擊中，無掩蔽）' : ''))); if (c2 === 2) note.cover = 1; if (out && cv && here) note.out = 1; if (!here) note.far = 1; }
    if (ds.some(e => e.suppressed) || assumeSup) add('守方被壓制');
    if (note.cover) add('守方有地形掩蔽'); if (note.out) add('守方正要出擊的單位沒有掩蔽'); if (note.far) add('對方鄰格的部隊一起迎戰');
    return { A, D: Math.max(D, 0.5), why, calc: '攻方：' + parts.join('；') + '。守方：' + dparts.join('＋') + '＝' + fmt1(Math.max(D, 0.5)) };
  }
  // 下令時的預估：照目前排好的命令，打 t 這一格的戰力比大概多少
  function estimate(S, O, side, t) {
    const as = [];
    for (const id of Object.keys(O.units)) { const o = O.units[id], u = S.units.find(x => x.id === id && x.str > 0); if (!u || u.side !== side || o.type !== 'attack' || o.target !== t) continue;
      const from = o.path && o.path.length ? o.path[o.path.length - 1] : u.k; as.push({ u, via: adjVia(S, u, t, from) || 'land' }); }
    if (!as.length) return null;
    const sup = O.support.some(x => (x.type === 'fire' || x.type === 'air') && x.target === t);
    const st = strength(S, side, t, as, sup), idx = column(st.A / st.D);
    const dist = oddsDist(idx);
    return { A: st.A, D: st.D, ratio: st.A / st.D, text: ratioText(st.A / st.D), idx, name: CRT[idx].name, n: as.length, sup, why: st.why, dist, pWin: dist.filter(x => x.r).reduce((a, x) => a + x.p, 0), amb: H[t].t === 'city' };
  }

  // 結算一回合。O = { blue: 命令, red: 命令 }；回傳事件清單並直接更新 S
  function resolve(S, O) {
    const ev = [];
    const log = (k, text, hexes, card, fx) => ev.push({ k, text, hexes: hexes || [], card: card || null, fx: fx || null });
    // 沒走到指定位置就停下的部隊：另外標記（halt），結算畫面會用亮黃框標出來，並說明原因。why：met 半路遇敵、zoc 接敵、block 被擋、full 站滿、late 來不及
    const halt = (why, text, hexes, card) => { log('stop', text, hexes, card); ev[ev.length - 1].halt = why; };
    const goal = m => m.atk ? '預定的攻擊發起位置' : hexName(m.fordTo || m.path[m.path.length - 1]);
    const byId = id => S.units.find(u => u.id === id && u.str > 0);
    const roll = (atk, mod) => { const x = atk * mod / 3, b = Math.floor(x); return b + (rnd(S) < x - b ? 1 : 0); };
    const hurt = (u, d) => { d = Math.min(d, u.str); u.str -= d; S.stats.loss[u.side] += d; return d; };
    const died = u => { if (u.str <= 0) log('dead', uname(u) + '失去戰力，退出戰場。', [u.k], null, { t: 'dead', id: u.id }); };
    const startK = {}, startC = {}; S.units.forEach(u => { startK[u.id] = u.off ? null : u.k; startC[u.id] = !u.off && u.str > 0 && !u.out && contact(S, u.k, u.side); });       // 每個單位這回合開始時站在哪一格
    S.units.forEach(u => { u.nx = ''; u.moved = false; });
    const dead0 = { red: S.units.filter(u => u.side === 'red' && u.str <= 0).length, blue: S.units.filter(u => u.side === 'blue' && u.str <= 0).length }, blown0 = S.stats.blown.length, exit0 = S.exited;
    // 命令把關：格式不對的單一命令當作原地固守，其他命令照常結算（不會因為一道壞命令讓整回合當掉）
    const okHex = k => typeof k === 'string' && !!H[k];
    ['blue', 'red'].forEach(s => { const o = O[s] && typeof O[s] === 'object' ? O[s] : {}, c = emptyOrders();
      if (o.units && typeof o.units === 'object') for (const id of Object.keys(o.units)) { const x = o.units[id];
        if (!x || typeof x !== 'object' || typeof x.type !== 'string') continue;
        const y = Object.assign({}, x); if (y.path !== undefined && !(Array.isArray(y.path) && y.path.every(okHex))) { if (y.type === 'attack') y.path = []; else continue; }
        if ((y.type === 'attack' || y.type === 'land') && !okHex(y.target)) continue;
        c.units[id] = y; }
      if (Array.isArray(o.support)) c.support = o.support.filter(x => x && typeof x === 'object' && typeof x.type === 'string' && okHex(x.target));
      if (Array.isArray(o.detonate)) c.detonate = o.detonate.filter(x => typeof x === 'string' && !!S.links[x]);
      O[s] = c; });

    // 一、引爆
    const blownNow = [];
    for (const id of O.blue.detonate) {
      const L = S.links[id], l = LINKS[id]; if (!L || !L.primed || L.state === 'blown') continue;
      const redEnd = [l.a, l.b].some(k => { const e = unitAt(S, k); return e && e.side === 'red'; });
      if (redEnd) { log('blowfail', '藍軍想引爆' + l.name + '，但紅軍已經占住橋頭，來不及了。', [l.a, l.b], 'blowlate'); continue; }
      L.state = 'blown'; L.primed = false; S.stats.blown.push({ id, turn: S.turn }); blownNow.push(id);
      log('blow', '藍軍引爆' + l.name + '。這座橋之後雙方都不能再使用。', [l.a, l.b], 'blow', { t: 'blast', link: id });
    }
    // 二、遠程火力與空中支援：打得到任何一格的對方部隊。暴露的會有損失，躲著沒暴露的只會被壓制
    const pend = [], FNAME = { red: '紅軍 191 遠程多管火箭', blue: '藍軍海馬士多管火箭（HIMARS）' };
    for (const side of ['blue', 'red']) for (const s of O[side].support) {
      if (s.type !== 'fire' && s.type !== 'air' && s.type !== 'arty') continue;
      if (!(S.sup[side][s.type] > 0) || !H[s.target]) continue;
      const art = s.type === 'arty' ? alive(S, side).find(u => TYPES[u.type].art && !u.off) : null; if (s.type === 'arty' && !art) continue;       // 砲兵營射擊：砲兵營要還在才打得出去
      const nm = art ? SIDE[side] + '砲兵營' : (s.type === 'fire' ? FNAME[side] : SIDE[side] + '空中支援');
      if (s.type !== 'air' && !inFireRange(S, side, s.target)) { log('miss', nm + '打不到' + hexName(s.target) + '（超出射程）。', [s.target]); continue; }
      S.sup[side][s.type]--;
      const ts = unitsAt(S, s.target).filter(u => u.side !== side);
      if (!ts.length) { S.stats.wasted[side]++; log('miss', nm + '落在' + hexName(s.target) + '，那裡沒有對方部隊。', [s.target], null, { t: art ? 'fire' : s.type, side, k: s.target, miss: 1, from: art ? art.k : undefined, arty: art ? 1 : undefined }); continue; }
      if (s.type === 'air' && inAD(S, other(side), s.target) && rnd(S) < 0.5) { S.stats.wasted[side]++; log('miss', nm + '飛向' + hexName(s.target) + '，被' + SIDE[other(side)] + '防空攔截。', [s.target], 'airdef', { t: 'air', side, k: s.target, shot: 1 }); continue; }
      pend.push({ k: s.target, all: ts, d: s.type === 'air' ? AIR_DMG : FIRE_DMG, nm, side, type: art ? 'fire' : s.type, from: art ? art.k : undefined });
    }
    pend.forEach(p => {       // 雙方的火力同時落地：先全部記好，再一起扣
      const live = p.all.filter(e => e.str > 0); if (!live.length) return;
      // 火力打的是「一格」：那一格裡的每一個單位都受損、都被壓制。不看有沒有掩蔽，雙方算法完全一樣
      const lossF = {}; const parts = live.map(t => { const d = hurt(t, p.d); if (d) lossF[t.id] = d; t.suppressed = true; return uname(t) + ' 損失 ' + d + ' 點（剩 ' + t.str + '）'; });
      log('fire', p.nm + '命中' + hexName(p.k) + '：' + parts.join('、') + '。' + (live.length > 1 ? '這一格的 ' + live.length + ' 個單位這回合都被壓制' : '這個單位這回合被壓制') + '（攻防都減半、最多走一格）。', [p.k], p.from ? 'arty' : 'suppress', { t: p.type, side: p.side, k: p.k, loss: lossF, from: p.from, arty: p.from ? 1 : undefined });
      ev[ev.length - 1].calc = (p.type === 'fire' ? '遠程火力：被打的那一格，每個單位各損失 ' + FIRE_DMG : '空中支援：被打的那一格，每個單位各損失 ' + AIR_DMG) + ' 點，整格被壓制。'; live.forEach(died);
    });

    // 四、移動
    const movers = [];
    for (const side of ['blue', 'red']) for (const id of Object.keys(O[side].units)) {
      const o = O[side].units[id], u = byId(id); if (!u || u.side !== side) continue;
      if ((o.type === 'move' || o.type === 'road') && !u.off && Array.isArray(o.path) && o.path.length)
        movers.push({ u, path: o.path.slice(0, o.type === 'road' ? roadOf(S, u) : mpOf(S, u)), i: 0, mode: o.type === 'road' ? 'road' : 'normal', mp: mpOf(S, u), rc: roadOf(S, u), done: false });
      if (o.type === 'attack' && !u.off && Array.isArray(o.path) && o.path.length) movers.push({ u, path: o.path.slice(0, mpOf(S, u)), i: 0, mode: 'normal', mp: mpOf(S, u), rc: 0, done: false, atk: true });
      if (o.type === 'ford' && !u.off && Array.isArray(o.path) && o.path.length && TYPES[u.type].amph && String(o.link).startsWith('amph:') && S.fordMove !== false)       // 先走到河邊，再渡河
        movers.push({ u, path: o.path.slice(0, mpOf(S, u)), i: 0, mode: 'normal', mp: mpOf(S, u), rc: 0, done: false, fordTo: String(o.link).slice(5), walk: o.path.length });
      else if (o.type === 'ford' && !u.off) { const f = canFord(S, u).find(x => x.link === o.link); if (f) movers.push({ u, path: [f.to], i: 0, mode: 'ford', mp: 2, done: false }); }
    }
    movers.sort((a, b) => a.path.length - b.path.length || (a.u.side === 'blue' ? -1 : 1));
    const ROUNDS = Math.max(6, ...movers.map(m => m.path.length + (m.fordTo ? 1 : 0)));       // 一輪走一格：走得最遠的單位要幾格，就跑幾輪
    for (let round = 0; round < ROUNDS; round++) {
      const moved = new Set(); let prog = true;
      while (prog) {
        prog = false;
        for (const m of movers) {
          if (m.done || moved.has(m)) continue;
          const u = m.u, nx = m.path[m.i];
          if (u.str > 0 && nx && u.suppressed && m.i >= 1) halt('sup', uname(u) + '被火力壓制，這回合最多只能走一格，停在' + hexName(u.k) + '，沒有走到' + goal(m) + '。', [u.k], 'suppress');
          if (u.str <= 0 || !nx || (u.suppressed && m.i >= 1)) { m.done = true; continue; }
          if (m.mode === 'ford') {
            if (u.suppressed) { m.done = true; halt('block', uname(u) + '被壓制，無法渡河。', [u.k]); continue; }
          } else {
            const br = linkBetween(u.k, nx, 'bridge');
            if (br && S.links[br.id].state !== 'open') {
              m.done = true; u.nx = '被擋在橋頭';
              halt('block', uname(u) + '被擋在' + br.name + (S.links[br.id].state === 'blown' ? '（橋已炸毀）' : '（橋上有阻絕）') + '，停在橋頭，沒有走到' + goal(m) + '。', [u.k], 'block'); continue;
            }
            const ramp = m.mode === 'road' && m.i === 0 && !H[u.k].road && H[nx] && H[nx].road && steps(S, u.k, 'normal').some(s => s.to === nx);
            const ok = ramp || steps(S, u.k, m.mode).some(s => s.to === nx);
            if (!ok) { m.done = true; if (m.mode === 'road' && linkBetween(u.k, nx, 'tunnel')) { u.nx = '被擋在隧道口'; halt('block', uname(u) + '被擋在觀音山隧道口，沒有走到' + goal(m) + '。', [u.k], 'block'); } continue; }
            if (m.mode === 'normal') { const c = enterCost(nx); if (m.i > 0 && c > m.mp) { m.done = true; continue; } m.mp -= c; }
            if (m.mode === 'road') { const c = ramp ? RAMP : roadCost(nx); if (c > m.rc) { m.done = true; continue; } m.rc -= c; }
          }
          const occ = unitsAt(S, nx);
          if (occ.length && occ[0].side !== u.side) { m.done = true; halt('met', uname(u) + '原本要前往' + goal(m) + '，半路被' + uname(occ[0]) + '擋住去路，停在' + hexName(u.k) + '。', [u.k], 'zoc'); continue; }
          if (occ.length >= STACK && ((m.i >= m.path.length - 1 && !(m.fordTo && m.mode === 'normal')) || m.mode === 'ford')) { if (m.mode === 'normal') m.mp += enterCost(nx); if (m.mode === 'road') m.rc += roadCost(nx); m.full = nx; continue; }       // 終點站滿就等；只是路過則可以穿過去
          (m.hist = m.hist || [u.k]).push(nx); u.k = nx; m.i++; u.moved = true; moved.add(m); prog = true;
          if (m.mode === 'road') u.nx = '走大路';
          if (m.mode !== 'ford' && m.i < m.path.length && contact(S, nx, u.side)) { m.done = true; m.met = true; }
          if (m.mode === 'ford') { u.nx = '正在渡河'; log('ford', uname(u) + (m.fordTo ? '從' + hexName(m.hist[m.hist.length - 2]) + '下水，' : '') + '渡河到' + hexName(nx) + '。', [nx], 'ford'); m.done = true; }
          else if (m.fordTo && m.i === m.walk && m.i === m.path.length) {       // 走到河邊了：還有移動力、沒接敵、對岸不是敵軍，下一步就下水
            if (contact(S, nx, u.side)) { m.done = true; halt('zoc', uname(u) + '走到' + hexName(nx) + '時遭遇敵方部隊（接敵），必須停下，沒有渡河到' + hexName(m.fordTo) + '。', [nx], 'zoc'); }
            else if (m.mp < FORD_COST || !(AMPH[nx] || []).includes(m.fordTo)) m.done = true;
            else { m.path.push(m.fordTo); m.mode = 'ford'; }
          }
        }
      }
    }
    // 路過時剛好卡在站滿的格子（例如接敵被迫停下）：退回上一格，維持一格最多兩個單位
    const foeAt = (k, side) => unitsAt(S, k).some(e => e.side !== side);
    for (let g = 0; g < 24; g++) { let fixed = false;
      for (const m of movers) { const u = m.u; if (u.str <= 0 || !m.hist || m.hist.length < 2 || m.hist[m.hist.length - 1] !== u.k) continue;
        if (unitsAt(S, u.k).filter(e => e.side === u.side).length > STACK) {       // 往回找：跳過已經站滿、或對方這回合已經走進去的格子
          let j = m.hist.length - 2; while (j >= 0 && !room(S, m.hist[j], u.side)) j--;
          if (j < 0) { j = m.hist.length - 2; while (j >= 0 && foeAt(m.hist[j], u.side)) j--; }       // 來時路都站滿了友軍：照樣退回去，再由後面跟上來的友軍依序往後退，連鎖解開；只是不能退進對方已經走進去的格子
          if (j >= 0) { m.hist = m.hist.slice(0, j + 1); u.k = m.hist[j]; }
          else { const alt = steps(S, u.k, 'normal').map(x => x.to).filter(k => room(S, k, u.side)).sort((x, y) => (contact(S, x, u.side) ? 1 : 0) - (contact(S, y, u.side) ? 1 : 0))[0];       // 來時路都不能站：退到旁邊還有空位、沒有對方的格子
            if (!alt) continue; m.hist.push(alt); u.k = alt; }
          m.met = false; m.back = true; fixed = true; } }
      if (!fixed) break; }
    movers.forEach(m => { if (m.back && m.u.str > 0) halt('full', uname(m.u) + '前面的格子站滿了，停在' + hexName(m.u.k) + '，沒有走到' + goal(m) + '。', [m.u.k]); });
    movers.forEach(m => { if (!m.done && m.i < m.path.length && m.full && m.u.str > 0) halt('full', uname(m.u) + '要去的' + hexName(m.full) + '已經站滿（一格最多兩個單位），停在' + hexName(m.u.k) + '。', [m.u.k]); });
    movers.forEach(m => { if (m.met && m.u.str > 0) halt('zoc', uname(m.u) + '原本要前往' + goal(m) + '，走到' + hexName(m.u.k) + '時遭遇敵方部隊（接敵），必須停下。', [m.u.k], 'zoc'); });
    for (const id of blownNow) { const l = LINKS[id];       // 這回合才趕到橋頭的紅軍：說清楚橋是在回合一開始就炸斷的，不是站上橋之後才炸
      for (const m of movers) { const u = m.u; if (u.side !== 'red' || ![l.a, l.b].includes(u.k) || startK[u.id] === u.k || m.mode === 'ford') continue;
        const ou = O.red.units[u.id]; if (ou && ou.type === 'attack' && [l.a, l.b].includes(ou.target)) continue;       // 要攻擊對岸的，交戰那一段會說明
        if (!ev.some(e => e.text.startsWith(uname(u)) && e.text.includes(l.name))) log('note', uname(u) + '趕到' + hexName(u.k) + '時，' + l.name + '已經在這回合一開始被藍軍炸斷，只能停在岸邊。', [u.k]); } }
    movers.forEach(m => { if (m.i > 0 && m.mode !== 'ford' && m.u.k !== startK[m.u.id]) log('moved', uname(m.u) + (m.mode === 'road' ? '走大路趕到' : '移動到') + hexName(m.u.k) + '。', [m.u.k]); });       // 一般的移動只寫進歷程紀錄，結算畫面不列，免得太長
    // 空降
    let drops = 0;
    for (const id of Object.keys(O.red.units)) {
      const o = O.red.units[id], u = byId(id); if (!u || o.type !== 'land' || !u.off || !TYPES[u.type].drop) continue;
      if (drops >= DROP_MAX) { log('stop', uname(u) + '這回合排不上運輸機（一回合最多空投 ' + DROP_MAX + ' 個單位）。', []); continue; }
      if (!H[o.target] || !dropZone(S, o.target)) { log('stop', '紅軍空降取消：降落點不能使用（要是開闊地、在藍軍防空範圍外、而且站得下）。', H[o.target] ? [o.target] : []); continue; }
      drops++;
      u.off = false; u.k = o.target; u.nx = '剛空降'; u.moved = true;
      log('land', uname(u) + '空降在' + hexName(u.k) + '。', [u.k], 'drop', { t: 'drop', k: u.k, id: u.id });
    }

    // 五、交戰：打同一格的部隊合併計算，比的是「攻方戰力總和 ÷ 守方戰力總和」
    S.mid = {}; S.units.forEach(u => { if (u.str > 0 && !u.off && !u.out) S.mid[u.id] = u.k; });       // 記下開打前每個單位站在哪一格（動畫要先演交戰，再演後撤和前進）
    const groups = {};
    for (const side of ['blue', 'red']) for (const id of Object.keys(O[side].units)) {
      const o = O[side].units[id], u = byId(id); if (!u || u.side !== side || o.type !== 'attack' || u.off) continue;
      const via = adjVia(S, u, o.target);
      if (!via) { const br = Object.values(LINKS).find(l => l.type === 'bridge' && ((l.a === u.k && l.b === o.target) || (l.b === u.k && l.a === o.target)));       // 就在橋頭，只是橋斷了或被擋住
        if (br && S.links[br.id].state !== 'open') halt('late', uname(u) + '到了' + hexName(u.k) + '，但' + br.name + (S.links[br.id].state === 'blown' ? '已經被炸毀' : '上有阻絕') + '，過不了河，這回合打不到' + hexName(o.target) + '。', [u.k]);
        else halt('late', uname(u) + '沒能推進到' + hexName(o.target) + '旁邊，這回合來不及攻擊。', [u.k]); continue; }
      u.nx = '發起攻擊';
      const key = side + '|' + o.target; (groups[key] = groups[key] || { side, t: o.target, as: [] }).as.push({ u, via, hold: !!o.hold });
    }
    // 互相攻擊（遭遇戰）：紅軍打藍軍那一格，那一格裡又有藍軍單位同時打紅軍攻擊部隊所在的格。雙方所有參與的部隊合併成一場——
    // 攻擊戰力高的一方算進攻；另一方原本要出擊的單位全部改成迎戰（站在被攻擊那一格的、和從鄰格一起出擊的，兵力都算進守方），因為正要出擊，沒有掩蔽加成
    S.sortie = new Set();
    for (let guard = 0; S.meet && guard < 40; guard++) {
      let pair = null;
      for (const a of Object.values(groups)) { if (a.side !== 'red' || pair) continue;
        for (const b of Object.values(groups)) { if (b.side !== 'blue') continue; const bIn = b.as.filter(x => x.u.k === a.t), aIn = a.as.filter(x => x.u.k === b.t); if (bIn.length && aIn.length) { pair = { a, b, aIn, bIn }; break; } } }
      if (!pair) break;
      const sa = strength(S, 'red', pair.a.t, pair.a.as).A, sb = strength(S, 'blue', pair.b.t, pair.b.as).A, redWins = sa > sb || (sa === sb && rnd(S) < 0.5);
      const win = redWins ? pair.a : pair.b, lose = redWins ? pair.b : pair.a, out = redWins ? pair.bIn : pair.aIn, rest = lose.as.filter(x => !out.includes(x));
      lose.as.forEach(x => { S.sortie.add(x.u.id); x.u.nx = '互相攻擊，改為迎戰'; }); win.extra = (win.extra || []).concat(rest.map(x => x.u));
      log('meet', win.as.map(a => uname(a.u)).join('、') + '與' + lose.as.map(x => uname(x.u)).join('、') + '互相攻擊，合併成一場交戰：' + SIDE[win.side] + '攻擊戰力較高（' + fmt1(redWins ? sa : sb) + ' 對 ' + fmt1(redWins ? sb : sa) + '），算' + SIDE[win.side] + '進攻；' + lose.as.map(x => uname(x.u)).join('、') + (lose.as.length > 1 ? '全部' : '') + '改為迎戰' + (cover(win.t) ? '（正要出擊，沒有掩蔽加成）' : '') + '。', [win.t, lose.t], 'meet');
      delete groups[lose.side + '|' + lose.t];
    }
    const results = [];
    for (const g of Object.values(groups)) {
      if (!unitsAt(S, g.t).some(e => e.side !== g.side)) { g.empty = true; continue; }       // 目標格已經沒有對手：稍後處理追擊
      const st = strength(S, g.side, g.t, g.as, false, g.extra); let idx = column(st.A / st.D); const base = idx, d = rnd(S); if (d < 1 / 6) idx--; else if (d > 5 / 6) idx++; idx = Math.max(0, Math.min(5, idx)); const luck = idx < base ? '運氣不好，結果降一級' : idx > base ? '運氣好，結果升一級' : '運氣持平';
      const R = CRT[idx], amb = H[g.t].t === 'city' && idx <= 3, ctr = false;
      results.push({ g, st, idx, R, amb, ctr, luck, al: R.a + (amb ? 1 : 0), ds: unitsAt(S, g.t).filter(e => e.side !== g.side).concat((g.extra || []).filter(e => e.str > 0 && e.k !== g.t)) });
    }
    const hitU = new Set(), retreated = new Set();
    for (const r of results) r.g.as.forEach(x => { x.u.str0 = x.u.str; });
    for (const r of results) {
      const g = r.g; let dl = 0, al = 0; const inv = r.ds.concat(g.as.map(a => a.u)), b4 = {}; inv.forEach(u => { b4[u.id] = u.str; });
      for (let i = 0; i < r.R.d; i++) { const e = r.ds.filter(x => x.str > 0).sort((x, y) => y.str - x.str)[0]; if (!e) break; dl += hurt(e, 1); hitU.add(e); }
      const as = g.as.slice().sort((x, y) => TYPES[y.u.type].atk - TYPES[x.u.type].atk);
      for (let i = 0; i < r.al; i++) { const live = as.filter(x => x.u.str > 0), a = S.spread ? live.slice().sort((x, y) => y.u.str - x.u.str)[0] : live[i % Math.max(1, live.length)]; if (!a) break; al += hurt(a.u, 1); hitU.add(a.u); }       // 攻方損失給誰：每次扣當下兵力最多的那個（一樣多就照攻擊力高低），所以會輪流扣，和守方一致
      r.dl = dl; r.alDone = al;
      log('attack', g.as.map(a => uname(a.u)).join('、') + (g.as.length > 1 ? '合力' : '') + '攻擊' + hexName(g.t) + '的' + r.ds.filter(e => e.k === g.t).map(uname).join('、') + (r.ds.some(e => e.k !== g.t) ? '（' + r.ds.filter(e => e.k !== g.t).map(uname).join('、') + '從鄰格一起迎戰）' : '')
        + '：攻方戰力 ' + fmt1(r.st.A) + '，守方戰力 ' + fmt1(r.st.D) + '（' + ratioText(r.st.A / r.st.D) + (r.st.why.length ? '；' + r.st.why.join('、') : '') + '）。結果「' + r.R.name + '」：守方損失 ' + dl + ' 點，攻方' + (r.amb ? '遭巷戰伏擊' : '') + '損失 ' + al + ' 點' + (r.R.r ? '，守方被迫後撤。' : '。'),
        g.as.map(a => a.u.k).concat([g.t]), r.ctr ? 'counter' : (r.amb ? 'city' : (r.ds.some(e => e.suppressed) ? 'assault' : (cover(g.t) ? 'cover' : 'odds'))), { t: 'clash', k: g.t, side: g.side, as: g.as.map(a => a.u.id), ds: r.ds.map(e => e.id), loss: Object.fromEntries(inv.map(u => [u.id, b4[u.id] - u.str]).filter(x => x[1] > 0)), name: r.R.name, r: !!r.R.r });
      ev[ev.length - 1].calc = r.st.calc + '。戰力比 ' + fmt1(r.st.A) + '：' + fmt1(r.st.D) + '，' + r.luck + '，套用「' + r.R.name + '」。'; ev[ev.length - 1].stat = { side: g.side, retreat: !!r.R.r, weak: g.as.every(x => x.u.str0 * 2 <= TYPES[x.u.type].str) };
    }
    hitU.forEach(u => died(u));
    // 守方後撤：往沒有接敵、靠近自己後方的鄰格退；無路可退就再損失一點
    for (const r of results) {
      if (!r.R.r) continue; const foes = r.g.as.map(a => a.u.k);
      for (const e of r.ds) {
        if (e.str <= 0 || e.k !== r.g.t) continue;
        const base = e.side === 'red' ? SITE.beach : SITE.tkN;
        const c = steps(S, e.k, 'normal').map(x => x.to).filter(k => room(S, k, e.side) && !foes.includes(k))
          .map(k => ({ k, v: (contact(S, k, e.side) ? 0 : 3) + (cover(k) ? 1 : 0) + Math.min(...foes.map(f => dist(f, k))) * 0.5 - dist(k, base) * 0.2 })).sort((x, y) => y.v - x.v)[0];
        if (!c) { hurt(e, 1); log('stop', uname(e) + '無路可退，再損失 1 點兵力。', [e.k]); died(e); continue; }
        e.k = c.k; e.nx = '被迫後撤'; retreated.add(e); log('retreat', uname(e) + '被逼退，後撤到' + hexName(c.k) + '。', [c.k], 'retreat');
      }
    }
    // 追擊：被攻擊的那一格，守軍這回合先走了。脫離接觸不是免費的——每個走掉的單位損失 1 點兵力，位置暴露
    for (const g of Object.values(groups)) {
      if (!g.empty) continue;
      const fled0 = S.units.filter(e => e.side !== g.side && e.str > 0 && !e.off && !e.out && startK[e.id] === g.t && e.k !== g.t); S.stats.flee = S.stats.flee || { c: 0, n: 0 }; fled0.forEach(e => { S.stats.flee[startC[e.id] ? 'c' : 'n']++; });       // 統計：撤離時原本有沒有接敵
      const fled = S.flee === 'none' ? [] : S.flee === 'contact' ? fled0.filter(e => startC[e.id]) : fled0;       // 選項 flee：contact（現行：回合開始時已接敵的才被追擊）、all（一律追擊）、none（不追擊）
      if (!fled.length) { log('miss', g.as.map(a => uname(a.u)).join('、') + '攻擊' + hexName(g.t) + '，' + (fled0.length ? '但' + fled0.map(uname).join('、') + '在攻方抵達前已經撤離（原本沒有接敵，所以不受追擊），撲空。' : '但那裡已經沒有對方部隊。'), [g.t]); continue; }
      fled.forEach(e => { hurt(e, 1); e.nx = e.nx || '脫離接觸時被追擊'; });
      log('attack', g.as.map(a => uname(a.u)).join('、') + '攻擊' + hexName(g.t) + '時，' + fled.map(uname).join('、') + '正在撤離：它原本已經和對方接敵，脫離接觸時被追擊，各損失 1 點兵力。', [g.t].concat(fled.map(e => e.k)), 'disengage', { t: 'clash', k: g.t, side: g.side, as: g.as.map(a => a.u.id), ds: fled.map(e => e.id), loss: Object.fromEntries(fled.map(e => [e.id, 1])), name: '追擊', r: false });
      fled.forEach(e => died(e));
    }
    // 攻方前進：守軍被趕走、被擊潰或自己走掉，攻擊力最強的攻方單位直接占領那一格
    for (const r of Object.values(groups).map(g => ({ g }))) {
      if (unitsAt(S, r.g.t).length) continue;
      const a = r.g.as.filter(x => x.u.str > 0 && x.via === 'land' && !x.hold && !retreated.has(x.u) && adjVia(S, x.u, r.g.t) === 'land').sort((x, y) => TYPES[y.u.type].atk - TYPES[x.u.type].atk)[0];
      if (!a) { log('take', hexName(r.g.t) + '的守軍已經離開，這一格空出來了。', [r.g.t]); continue; }
      a.u.k = r.g.t; a.u.nx = '攻占後前進'; a.u.moved = true; log('take', uname(a.u) + '乘勝前進，占領' + hexName(r.g.t) + '。', [r.g.t], 'advance');
    }
    delete S.sortie;       // 只在這回合的交戰結算裡用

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
      u.exposed = false; u.why = ''; u.suppressed = false;       // 「暴露」已經沒有任何作用（火力不再看它），不再標示
    }
    S.units.forEach(u => { if (u.str <= 0) { u.exposed = false; u.suppressed = false; } });
    const takeControl = () => { for (const o of OBJ) {       // 據點歸屬：有人站著就歸那一方；沒人站就維持原狀
      const u = unitAt(S, o.k);
      if (u && S.control[o.k] !== u.side) {
        S.control[o.k] = u.side; if (u.side === 'red' && !S.stats.objTurn[o.k]) S.stats.objTurn[o.k] = S.turn;
        log('control', SIDE[u.side] + (u.side === 'red' ? '占領' : '奪回') + o.name + '。', [o.k], u.side === 'red' && o.k === SITE.port ? 'port' : null);
      } } };
    takeControl();
    for (const u of alive(S, 'red')) {
      if (!EXITS.includes(u.k)) continue;
      if (TYPES[u.type].drop) {       // 空降部隊站上突破口不算突破：突破指的是地面部隊打通一條路。第一次站上去時在戰報說明一次，免得玩家以為是故障
        if (!u.exitNote) { u.exitNote = 1; log('note', uname(u) + '站上' + hexName(u.k) + '的突破口，但空降部隊不算突破：要地面部隊從灘頭一路打通過來才算。它會留在地圖上，不得分。', [u.k]); }
        continue; }
      u.out = true; S.exited++; log('exit', uname(u) + '從' + hexName(u.k) + '突破，往台北市區前進。', [u.k], 'exit');
    }
    // 港口要「能用」才算數：紅軍占著，而且緊鄰港口的格子沒有藍軍（對方貼在旁邊，船就卸不了貨）
    const contested = S.contest > 0 && alive(S, 'blue').some(e => H[e.k].bank === H[SITE.port].bank && dist(e.k, SITE.port) <= S.contest);
    if (S.control[SITE.port] !== 'red') S.portHeld = 0; else if (!contested) S.portHeld++;
    else log('port', '紅軍占著台北港，但港口 ' + S.contest + ' 格內還有藍軍，船卸不了貨，這回合不計入回合數。', [SITE.port], 'contest');
    // 藍軍增援：後方的預備隊依時程抵達關渡大橋東端一帶
    const due = (S.blueReinf || []).filter(x => x[0] === S.turn);
    if (due.length) {
      const spots = [SITE.gdE].concat(nbrs(SITE.gdE)).filter(k => land(k) && H[k].bank === H[SITE.gdE].bank), got = [];
      const HOW = { march: ['從林口的駐地出動', 'march'], landing: ['跨區增援，從紅軍灘頭南邊逆登陸', 'landing'], heli: ['搭直升機機降', 'heli'], rear: ['從後方趕到', 'reserve'], mobil: ['臨時動員完成，前來報到', 'reservist'] };
      due.forEach(x => { const [, type, label, at, how] = x, sp = at ? [at].concat(nbrs(at).filter(k => land(k) && H[k].bank === H[at].bank)) : spots, k = sp.find(q => room(S, q, 'blue'));
        if (!k) { x[0] = S.turn + 1; return; }       // 預定的地點被對方占住：晚一回合再來
        const nid = 'b' + S.units.length; S.units.push({ id: nid, side: 'blue', type, k, label, str: TYPES[type].str, exposed: false, suppressed: false, off: false, why: '' });
        if (at) log('reinf', '藍軍' + label + HOW[how][0] + '，抵達' + hexName(k) + '。', [k], HOW[how][1], ['march', 'landing', 'heli'].includes(how) ? { t: 'reinf', how, k, id: nid, label } : null); else got.push(label); });
      if (got.length) log('reinf', '藍軍增援抵達：' + got.join('、') + '從後方趕到關渡大橋東端一帶。', [SITE.gdE], 'reserve');
    }
    if (S.control[SITE.port] === 'red' && !contested && S.portHeld >= 2 && S.reinf < (S.reinfMax || 99)) {
      const spot = [SITE.port].concat(nbrs(SITE.port)).find(k => land(k) && room(S, k, 'red'));
      if (spot) {
        S.reinf++; S.units.push({ id: 'r' + S.units.length, side: 'red', type: 'heavy', k: spot, label: '重裝' + ('一二三四五六七八九十'[S.reinf - 1] || S.reinf) + '營', str: TYPES.heavy.str, exposed: true, suppressed: false, off: false, why: '剛下船' });
        log('reinf', '紅軍重裝營從台北港上岸（第 ' + S.reinf + ' 個）。只要港口還在紅軍手上，後續兵力就會一直進來。', [spot], 'port');
      }
    }
    // 紅軍兩棲裝甲營：第 3、4 回合結束時各有一個在灘頭上岸
    { const i = (S.amph || []).indexOf(S.turn); if (i >= 0) { const spot = [SITE.beach].concat(nbrs(SITE.beach)).find(k => land(k) && H[k].bank === H[SITE.beach].bank && room(S, k, 'red'));
        if (spot) { const label = '兩棲裝甲' + ('一二三四'[i] || (i + 1)) + '營'; S.units.push({ id: 'r' + S.units.length, side: 'red', type: 'amph', k: spot, label, str: TYPES.amph.str, exposed: true, suppressed: false, off: false, why: '剛上岸' });
          log('reinf', '紅軍' + label + '在' + hexName(spot) + '上岸。它不靠橋、也不靠渡河點，河岸任何地方都能過河。', [spot], 'amph'); } } }
    takeControl();       // 增援剛好抵達據點（例如藍軍增援抵達關渡大橋東端）：據點歸屬要在算分之前更新
    for (const sd of ['red', 'blue']) S.sup[sd].fire = (S.fireTurn || FIRE_TURN)[sd];
    S.sup.blue.arty = alive(S, 'blue').some(u => TYPES[u.type].art) ? (S.artFire === undefined ? ART_FIRE : S.artFire) : 0;       // 砲兵營還在，每回合可以射擊一次；和多管火箭分開算       // 遠程火力每回合補滿
    // 戰果結算：據點（每回合）、突破、藍軍炸橋的代價、雙方被殲滅的單位
    const parts = [];
    for (const [k, nm, v] of VP_SITE) if (S.control[k] === 'red') parts.push([nm, v]);
    if (S.exited > exit0) parts.push(['突破 ' + (S.exited - exit0) + ' 個單位', (S.exited - exit0) * VP_EXIT]);
    if (S.stats.blown.length > blown0) parts.push(['藍軍炸橋', (S.stats.blown.length - blown0) * VP_BLOW]);
    const kb = S.units.filter(u => u.side === 'blue' && u.str <= 0).length - dead0.blue, kr = S.units.filter(u => u.side === 'red' && u.str <= 0).length - dead0.red;
    if (kb) parts.push(['殲滅藍軍 ' + kb + ' 個單位', kb * VP_KILL]); if (kr) parts.push(['紅軍被殲滅 ' + kr + ' 個單位', -kr * VP_KILL]);
    const got = parts.reduce((n, p) => n + p[1], 0); S.vp += got; S.vpHist.push({ turn: S.turn, got, vp: S.vp, parts });
    log('vp', '本回合紅軍戰果 ' + (got >= 0 ? '+' : '') + got + ' 分' + (parts.length ? '（' + parts.map(p => p[0] + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join('、') + '）' : '') + '，累計 ' + S.vp + ' / ' + S.vpGoal + ' 分。', [], 'vp');
    S.stats.hist.push({ turn: S.turn, port: S.portHeld, keys: score(S), vp: S.vp, lossR: S.stats.loss.red, lossB: S.stats.loss.blue });
    const pct = S.vp / S.vpGoal;
    if (S.vp >= S.vpGoal) S.over = { winner: 'red', how: 'vp', level: S.turn < (S.turns || TURNS) ? '大勝' : '勝', why: '紅軍在第 ' + S.turn + ' 回合累積到 ' + S.vp + ' 分戰果，達到這一局設定的獲勝門檻（' + S.vpGoal + ' 分）。', turn: S.turn };
    else if (!S.units.some(u => u.side === 'red' && u.str > 0 && !u.out)) S.over = { winner: 'blue', how: 'wipe', level: '大勝', why: '紅軍已無可用兵力。', turn: S.turn };
    else if (S.turn >= (S.turns || TURNS)) S.over = { winner: 'blue', how: 'time', level: pct < 0.5 ? '大勝' : (pct < 0.8 ? '勝' : '險勝'), why: '藍軍撐過 ' + (S.turns || TURNS) + ' 回合，紅軍只累積到 ' + S.vp + ' / ' + S.vpGoal + ' 分戰果。', turn: S.turn };
    if (S.over) log('over', (S.over.winner === 'red' ? '紅軍' : '藍軍') + (S.over.level || '') + (S.over.level && S.over.level.endsWith('勝') ? '：' : '獲勝：') + S.over.why, []);
    else S.turn++;
    return ev;
  }

  return { mpOf, roadOf, FLEE, ART_FIRE, RED_AMPH, AMPH, AMPH_NEAR, FORD_COST, fordEnd, fordName, BLUE_REINF, oddsDist, CRT, FIRE_TURN, FIRE_DMG, AIR_DMG, VP_GOAL, VP_SITE, VP_EXIT, VP_BLOW, VP_KILL, DROP_MAX, dropZone, MAP, H, K, P, LINKS, SITE, OBJ, TYPES, SIDE, EXITS, EXIT_NEED, roadCost, urban, PORT_TURNS, STACK, TURNS, RANGE, ADR, unitsAt, room, other, nbrs, dist, land, cover, steps, options, canFord, enterCost,
    newState, resolve, emptyOrders, estimate, strength, adjVia, CRT, alive, unitAt, score, engLinks, contact, anchors, inAD, inFireRange, farFromBase, hexName, uname, linkBetween, rnd };
}
root.makeGame = makeGame;
if (typeof module !== 'undefined') module.exports = { makeGame };
})(typeof window !== 'undefined' ? window : globalThis);
