// 圍攻全面驗算：用「白話規則」自己另外算一次（不呼叫規則程式的戰力函式），和實際結算逐場比對
// 檢查項目：攻守戰力、落在哪一欄、運氣升降機率、每個單位各扣幾點（輪流扣）、守方後撤去哪、無路可退、攻方前進、陣亡退場
globalThis.window = globalThis; require('../src/mapdata.js');
const G = require('../src/rules.js').makeGame(window.MAPDATA);
const T = G.TYPES, CRT = G.CRT, H = G.H;
const N = +(process.argv[2] || 1200);
let fails = 0, checks = 0;
const fail = (sc, msg) => { fails++; if (fails <= 40) console.log('  ✗ [' + sc + '] ' + msg); };

// ---- 白話規則 ----
const urbanT = t => t === 'town' || t === 'city', coverT = t => urbanT(t) || t === 'hill';
function oracleA(atk, t, defAtT) {       // atk：[{type,str,sup,ford}]
  const tt = H[t].t, armorInOpen = tt === 'open' && defAtT.some(d => T[d.type].armor);
  let A = 0;
  for (const a of atk) { let m = 1; const X = T[a.type];
    if (X.soft && armorInOpen) m *= 0.5; if (X.townHalf && urbanT(tt)) m *= 0.5; if (X.armor && tt === 'open') m *= 1.5; if (a.ford) m *= 0.5; if (a.sup) m *= 0.5;
    A += X.atk * (a.str / X.str) * m; }
  return A;
}
function oracleD(defAtT, extra, t, sortie) {
  const cv = coverT(H[t].t); let D = 0;
  defAtT.forEach(d => { D += d.str * (d.sup ? 0.5 : 1) * (cv && !(sortie && sortie.has(d.id)) ? 2 : 1); });
  (extra || []).forEach(d => { D += d.str * (d.sup ? 0.5 : 1); });
  return Math.max(D, 0.5);
}
const colOf = x => { let c = 0; CRT.forEach((r, j) => { if (x >= r.min) c = j; }); return c; };
function spreadLoss(units, n, tieAtk) {       // 每次扣當下兵力最多的；一樣多時攻方照攻擊力高低、再照原本順序
  const cur = units.map(u => ({ u, s: u.str })); const order = tieAtk ? cur.slice().sort((x, y) => T[y.u.type].atk - T[x.u.type].atk) : cur.slice();
  for (let i = 0; i < n; i++) { let best = null; for (const c of order) if (c.s > 0 && (!best || c.s > best.s)) best = c; if (!best) break; best.s--; }
  const out = {}; cur.forEach(c => { out[c.u.id] = c.u.str - c.s; }); return out;
}

// ---- 找地形：一格目標 t，周圍有 n 格可以站人（陸路相鄰） ----
const S0 = G.newState(1); S0.units = [];
const nb = k => G.steps(S0, k, 'normal').map(s => s.to);
function spots(tt, need) { return Object.keys(H).filter(k => H[k].t === tt && G.land(k) && !G.EXITS.includes(k) && nb(k).filter(n => !G.EXITS.includes(n)).length >= need); }

// sc：{ name, t, atk:[{type,str,at,sup}], def:[{type,str,sup}], hold, blueAtk }
function scenario(sc) {
  const cnt = {}; let n = 0;
  for (let i = 1; i <= N; i++) {
    const S = G.newState(i * 7919 + 13, { blueReinf: [], amph: [] }), O = { red: G.emptyOrders(), blue: G.emptyOrders() }; S.units = [];
    const mk = (side, x, k, j) => { const u = { id: side[0] + j, side, type: x.type, k, label: T[x.type].name + (j + 1), str: x.str, exposed: false, suppressed: !!x.sup, off: false, why: '' }; S.units.push(u); return u; };
    const Ds = sc.def.map((d, j) => mk('blue', d, sc.t, 50 + j)), As = sc.atk.map((a, j) => mk('red', a, a.at, j));
    (sc.others || []).forEach((x, j) => mk(x.side, x, x.at, 80 + j));
    As.forEach(u => { O.red.units[u.id] = { type: 'attack', target: sc.t, path: [], hold: !!sc.hold }; });
    // 期望值
    const via = As.map(u => G.adjVia(S, u, sc.t));
    if (via.some(v => !v)) { fail(sc.name, '測試設定錯誤：有攻擊單位不在目標旁邊'); return; }
    const A = oracleA(sc.atk.map((a, j) => ({ type: a.type, str: a.str, sup: a.sup, ford: via[j] === 'ford' })), sc.t, sc.def), D = oracleD(Ds.map((d, j) => ({ id: d.id, str: d.str, sup: sc.def[j].sup })), [], sc.t);
    const col = colOf(A / D);
    const b4 = {}; S.units.forEach(u => { b4[u.id] = { k: u.k, str: u.str }; });
    let ev; try { ev = G.resolve(S, O); } catch (e) { fail(sc.name, '結算當掉：' + e.stack.split('\n').slice(0, 3).join(' | ')); return; }
    const cl = ev.find(e => e.k === 'attack' && e.fx && e.fx.t === 'clash' && e.fx.side === 'red');
    if (!cl) { fail(sc.name, '沒有產生交戰紀錄'); continue; }
    checks++; n++;
    const R = CRT.find(c => c.name === cl.fx.name), idx = CRT.indexOf(R); cnt[idx] = (cnt[idx] || 0) + 1;
    if (Math.abs(idx - col) > 1) fail(sc.name, '結果「' + R.name + '」和自己算的欄位「' + CRT[col].name + '」差超過一級（A=' + A + ' D=' + D + '）');
    const m = /攻方戰力 ([\d.]+)，守方戰力 ([\d.]+)/.exec(cl.text); if (!m || Math.abs(+m[1] - Math.round(A * 10) / 10) > 0.051 || Math.abs(+m[2] - Math.round(D * 10) / 10) > 0.051) fail(sc.name, '戰報戰力 ' + (m && m[1] + ':' + m[2]) + ' 和自己算的 ' + A.toFixed(2) + ':' + D.toFixed(2) + ' 不同');
    // 損失：守方輪流扣、攻方輪流扣
    const amb = H[sc.t].t === 'city' && idx <= 3;
    const expD = spreadLoss(Ds.map(u => ({ id: u.id, type: u.type, str: b4[u.id].str })), R.d, false);
    const expA = spreadLoss(As.map(u => ({ id: u.id, type: u.type, str: b4[u.id].str })), R.a + (amb ? 1 : 0), true);
    for (const u of Ds) { let got = b4[u.id].str - u.str; if (R.r && got > expD[u.id]) got = expD[u.id] + 0; const extraNoRetreat = ev.some(e => e.k === 'stop' && e.text.startsWith(G.uname(u) + '無路可退')) ? 1 : 0;
      if (b4[u.id].str - u.str !== expD[u.id] + extraNoRetreat) fail(sc.name, G.uname(u) + ' 實際損失 ' + (b4[u.id].str - u.str) + '，應為 ' + expD[u.id] + (extraNoRetreat ? '+1（無路可退）' : '') + '（結果「' + R.name + '」）'); }
    for (const u of As) if (b4[u.id].str - u.str !== expA[u.id]) fail(sc.name, G.uname(u) + ' 實際損失 ' + (b4[u.id].str - u.str) + '，應為 ' + expA[u.id] + '（結果「' + R.name + '」' + (amb ? '＋巷戰' : '') + '）');
    // 陣亡：兵力歸零的一定要有退場紀錄，而且不能再出現在格子上
    for (const u of S.units) { if (u.str < 0) fail(sc.name, G.uname(u) + ' 兵力變成負數 ' + u.str);
      if (b4[u.id].str > 0 && u.str <= 0 && !ev.some(e => e.k === 'dead' && e.fx && e.fx.id === u.id)) fail(sc.name, G.uname(u) + ' 兵力歸零但沒有退場紀錄');
      if (u.str <= 0 && G.unitsAt(S, u.k).includes(u)) fail(sc.name, G.uname(u) + ' 已陣亡還站在格子上'); }
    // 後撤：要離開目標格、到相鄰的格子、不能進攻方站的格子、不能和對方同格、不能超過兩個
    for (const u of Ds) { if (u.str <= 0) continue;
      if (R.r) { const noWay = ev.some(e => e.k === 'stop' && e.text.startsWith(G.uname(u) + '無路可退'));
        if (!noWay) { if (u.k === sc.t) fail(sc.name, G.uname(u) + ' 應該後撤卻還在原地'); else if (!nb(sc.t).includes(u.k)) fail(sc.name, G.uname(u) + ' 後撤到不相鄰的格子 ' + u.k); else if (As.some(a => b4[a.id].k === u.k)) fail(sc.name, G.uname(u) + ' 退進攻方站的格子'); } }
      else if (u.k !== sc.t) fail(sc.name, G.uname(u) + ' 沒被逼退卻離開了原地'); }
    // 前進：目標格空出來、沒有下「打完留在原地」，攻擊力最高、還活著、陸路相鄰的攻方單位前進
    const empty = !Ds.some(u => u.str > 0 && u.k === sc.t);
    const cand = As.filter(u => u.str > 0 && G.adjVia(Object.assign({}, S), Object.assign({}, u, { k: b4[u.id].k }), sc.t) === 'land').sort((x, y) => T[y.type].atk - T[x.type].atk);
    const moved = As.filter(u => u.k !== b4[u.id].k);
    if (empty && !sc.hold && cand.length) { if (moved.length !== 1 || moved[0].k !== sc.t) fail(sc.name, '守方離開後應由一個攻方單位前進占領，實際：' + moved.map(u => G.uname(u) + '→' + u.k).join('、'));
      else if (T[moved[0].type].atk !== T[cand[0].type].atk) fail(sc.name, '前進的不是攻擊力最高的單位'); }
    else if (moved.length) fail(sc.name, '不該前進卻有攻方單位移動：' + moved.map(u => G.uname(u) + '→' + u.k).join('、'));
    // 雙方不同格、一格最多兩個
    const occ = {}; G.alive(S).forEach(u => { (occ[u.k] = occ[u.k] || []).push(u); });
    for (const k of Object.keys(occ)) { const sides = new Set(occ[k].map(u => u.side)); if (sides.size > 1) fail(sc.name, k + ' 同時有紅藍雙方'); if (occ[k].length > G.STACK) fail(sc.name, k + ' 站了 ' + occ[k].length + ' 個單位'); }
  }
  // 運氣：照戰力比那一欄 4/6，上下各 1/6（到頂或到底時併入）
  const A = oracleA(sc.atk.map(a => ({ type: a.type, str: a.str, sup: a.sup, ford: false })), sc.t, sc.def), D = oracleD(sc.def.map((d, j) => ({ id: 'x' + j, str: d.str, sup: d.sup })), [], sc.t);
  const exp = G.oddsDist(colOf(A / D)), line = [];
  for (const x of exp) { const got = (cnt[x.idx] || 0) / n; line.push(x.name + ' ' + (got * 100).toFixed(1) + '%（應 ' + (x.p * 100).toFixed(1) + '%）'); if (!sc.ford && Math.abs(got - x.p) > 0.05) fail(sc.name, '結果「' + x.name + '」出現機率 ' + (got * 100).toFixed(1) + '%，應為 ' + (x.p * 100).toFixed(1) + '%'); }
  const extra = Object.keys(cnt).filter(i => !exp.some(x => x.idx === +i)); if (extra.length && !sc.ford) fail(sc.name, '出現不該出現的結果欄：' + extra.map(i => CRT[i].name).join('、'));
  console.log('■ ' + sc.name + '｜戰力 ' + A.toFixed(1) + '：' + D.toFixed(1) + '（' + (A / D).toFixed(2) + '）｜' + line.join('、'));
}

// ---- 情境 ----
const pickRing = (t, n) => { const r = nb(t).filter(k => !G.EXITS.includes(k)); const out = []; for (let i = 0; i < n; i++) out.push(r[Math.floor(i / 2) % r.length]); return out; };       // 每格最多放兩個
const open6 = spots('open', 6)[0], open3 = spots('open', 3)[0], town3 = spots('town', 3)[0], city2 = spots('city', 2)[0], hill3 = spots('hill', 3)[0];
console.log('測試格：開闊地(六面) ' + open6 + '、開闊地 ' + open3 + '、市區 ' + town3 + '、舊市區 ' + city2 + '、山地 ' + hill3 + '；每情境 ' + N + ' 次\n');
const A = (type, str, at, sup) => ({ type, str: str || T[type].str, at, sup });
const Dd = (type, str, sup) => ({ type, str: str || T[type].str, sup });
const ring = (t, list) => { const r = pickRing(t, list.length); return list.map((x, i) => Object.assign({}, x, { at: r[i] })); };

// 一對一、二打一、三打一……一直到十二打一（六面包圍，每面兩個）
for (const n of [1, 2, 3, 4, 6, 8, 12]) scenario({ name: n + ' 個步兵營 圍攻 開闊地的守備營', t: open6, atk: ring(open6, Array(n).fill(A('inf'))), def: [Dd('gar')] });
for (const n of [2, 4, 6]) scenario({ name: n + ' 個步兵營 圍攻 開闊地的 2 個守備營（同一格疊兩個）', t: open6, atk: ring(open6, Array(n).fill(A('inf'))), def: [Dd('gar'), Dd('gar')] });
scenario({ name: '6 個戰車營 包圍 開闊地的戰車營（四面八方，無路可退）', t: open6, atk: ring(open6, Array(12).fill(A('arm'))), def: [Dd('arm')] });
scenario({ name: '2 個殘破步兵營（各剩 1 點）打 滿編守備營', t: open3, atk: ring(open3, [A('inf', 1), A('inf', 1)]), def: [Dd('gar')] });
scenario({ name: '3 個步兵營（3、2、1 點）打 剩 1 點的守備營', t: open3, atk: ring(open3, [A('inf', 3), A('inf', 2), A('inf', 1)]), def: [Dd('gar', 1)] });
scenario({ name: '混合：戰車＋步兵＋工兵 打 開闊地戰車營（步兵打裝甲減半）', t: open3, atk: ring(open3, [A('arm'), A('inf'), A('eng')]), def: [Dd('arm')] });
scenario({ name: '混合：戰車＋步兵 打 市區守備營（戰車進市區減半）', t: town3, atk: ring(town3, [A('arm'), A('inf')]), def: [Dd('gar')] });
scenario({ name: '4 個步兵營 打 市區的守備營＋機步營', t: town3, atk: ring(town3, Array(4).fill(A('inf'))), def: [Dd('gar'), Dd('mech')] });
scenario({ name: '3 個戰車營 打 山地的守備營', t: hill3, atk: ring(hill3, Array(3).fill(A('arm'))), def: [Dd('gar')] });
if (city2) scenario({ name: '4 個步兵營 打 舊市區守備營（巷戰攻方多扣）', t: city2, atk: ring(city2, Array(4).fill(A('inf'))), def: [Dd('gar')] });
scenario({ name: '被壓制的守備營（守方減半）被 2 個步兵營打', t: open3, atk: ring(open3, [A('inf'), A('inf')]), def: [Dd('gar', 4, true)] });
scenario({ name: '被壓制的步兵營（攻方減半）＋正常步兵營 打 守備營', t: open3, atk: ring(open3, [A('inf', 3, null, true), A('inf')]), def: [Dd('gar')] });
scenario({ name: '戰車營 打 開闊地守備營，打完留在原地', t: open3, atk: ring(open3, [A('arm')]), def: [Dd('gar', 1)], hold: true });
scenario({ name: '重裝營＋空降輕裝甲營＋兩棲裝甲營 打 開闊地機步營', t: open3, atk: ring(open3, [A('heavy'), A('lav'), A('amph')]), def: [Dd('mech')] });
// 隔河強渡（步兵營從渡河點）
{ const fl = Object.values(G.LINKS).find(l => l.type === 'ford'); scenario({ name: '步兵營 從渡河點隔河 打 對岸守備營（減半、打完不能前進）', t: fl.b, atk: [A('inf', 3, fl.a)], def: [Dd('gar', 2)], ford: true }); }

console.log('\n比對 ' + checks + ' 場，不符 ' + fails + ' 處。');
process.exit(fails ? 1 : 0);
