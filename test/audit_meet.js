// 互相攻擊（遭遇戰）與多場交戰交錯：用白話規則另算，逐場比對
globalThis.window = globalThis; require('../src/mapdata.js');
const G = require('../src/rules.js').makeGame(window.MAPDATA);
const T = G.TYPES, CRT = G.CRT, H = G.H, N = +(process.argv[2] || 600);
let fails = 0, checks = 0; const fail = (sc, m) => { fails++; if (fails <= 40) console.log('  ✗ [' + sc + '] ' + m); };
const S0 = G.newState(1); S0.units = []; const nb = k => G.steps(S0, k, 'normal').map(s => s.to);
const urbanT = t => t === 'town' || t === 'city', coverT = t => urbanT(t) || t === 'hill';
const colOf = x => { let c = 0; CRT.forEach((r, j) => { if (x >= r.min) c = j; }); return c; };
function atkStr(us, t, defs) { const tt = H[t].t, aio = tt === 'open' && defs.some(d => T[d.type].armor); let A = 0;
  us.forEach(a => { const X = T[a.type]; let m = 1; if (X.soft && aio) m *= .5; if (X.townHalf && urbanT(tt)) m *= .5; if (X.armor && tt === 'open') m *= 1.5; A += X.atk * a.str / X.str * m; }); return A; }
// 找兩格相鄰的格子 X、Y，各自地形指定
function pair(tx, ty) { for (const x of Object.keys(H)) { if (H[x].t !== tx || !G.land(x) || G.EXITS.includes(x)) continue; for (const y of nb(x)) if (H[y].t === ty && !G.EXITS.includes(y)) { const z = nb(y).filter(k => k !== x && !G.EXITS.includes(k)); if (z.length) return { x, y, z: z[0] }; } } return null; }
// 紅軍 reds 站在 X（和 Z）打 Y；藍軍 blues 站在 Y 打 X。另可有 blueOut：站在 W 的藍軍也去打 X
function meet(name, p, reds, blues, blueY, opt) {
  opt = opt || {}; const cnt = {};
  for (let i = 1; i <= N; i++) {
    const S = G.newState(i * 104729 + 7, { blueReinf: [], amph: [] }), O = { red: G.emptyOrders(), blue: G.emptyOrders() }; S.units = [];
    const mk = (side, x, k, j) => { const u = { id: side[0] + j, side, type: x.type, k, label: T[x.type].name + (j + 1), str: x.str || T[x.type].str, exposed: false, suppressed: false, off: false, why: '' }; S.units.push(u); return u; };
    const R = reds.map((r, j) => mk('red', r, r.at === 'z' ? p.z : p.x, j)), B = blues.map((b, j) => mk('blue', b, p.y, 20 + j)), BY = (blueY || []).map((b, j) => mk('blue', b, p.y, 40 + j));
    R.forEach(u => { O.red.units[u.id] = { type: 'attack', target: p.y, path: [], hold: true }; });
    B.forEach(u => { O.blue.units[u.id] = { type: 'attack', target: p.x, path: [], hold: true }; });
    const b4 = {}; S.units.forEach(u => { b4[u.id] = u.str; });
    const redsAtX = R.filter(u => u.k === p.x);
    const sa = atkStr(R, p.y, B.concat(BY)), sb = atkStr(B, p.x, redsAtX);
    let ev; try { ev = G.resolve(S, O); } catch (e) { fail(name, '當掉：' + e.message); return; }
    const mt = ev.find(e => e.k === 'meet'), cl = ev.filter(e => e.k === 'attack' && e.fx && e.fx.t === 'clash');
    if (!mt) { fail(name, '沒有合併成一場'); continue; } if (cl.length !== 1) { fail(name, '應該只有一場交戰，實際 ' + cl.length + ' 場'); continue; }
    checks++;
    const redWon = cl[0].fx.side === 'red';
    if (sa !== sb && redWon !== (sa > sb)) fail(name, '攻擊戰力 ' + sa + ' 對 ' + sb + '，算錯進攻方');
    // 期望守方戰力：輸的一方的所有攻擊單位都算守方、都沒有掩蔽；贏方目標格裡「沒有出擊」的單位才有掩蔽
    let D;
    if (redWon) { const cv = coverT(H[p.y].t); D = B.reduce((s, u) => s + b4[u.id], 0) + BY.reduce((s, u) => s + b4[u.id] * (cv ? 2 : 1), 0); }
    else { const cv = coverT(H[p.x].t); D = R.reduce((s, u) => s + b4[u.id], 0); void cv; }
    const A = redWon ? sa : sb, col = colOf(A / Math.max(D, .5));
    const m = /攻方戰力 ([\d.]+)，守方戰力 ([\d.]+)/.exec(cl[0].text);
    if (!m || Math.abs(+m[1] - Math.round(A * 10) / 10) > .051 || Math.abs(+m[2] - Math.round(D * 10) / 10) > .051) fail(name, '戰報 ' + (m && m[1] + ':' + m[2]) + '，自己算 ' + A.toFixed(2) + ':' + D.toFixed(2) + (redWon ? '（紅攻）' : '（藍攻）'));
    const idx = CRT.findIndex(c => c.name === cl[0].fx.name); if (Math.abs(idx - col) > 1) fail(name, '欄位差超過一級');
    cnt[(redWon ? '紅攻 ' : '藍攻 ') + CRT[idx].name] = (cnt[(redWon ? '紅攻 ' : '藍攻 ') + CRT[idx].name] || 0) + 1;
    // 總損失要和結果表一致
    const atkU = redWon ? R : B, defU = redWon ? B.concat(BY) : R, Rr = CRT[idx], amb = H[redWon ? p.y : p.x].t === 'city' && idx <= 3;
    const dl = defU.reduce((s, u) => s + b4[u.id] - u.str, 0), al = atkU.reduce((s, u) => s + b4[u.id] - u.str, 0);
    const noWay = ev.filter(e => e.k === 'stop' && /無路可退/.test(e.text)).length;
    if (dl !== Math.min(Rr.d, defU.reduce((s, u) => s + b4[u.id], 0)) + noWay) fail(name, '守方共損失 ' + dl + '，結果表是 ' + Rr.d + (noWay ? '+' + noWay : ''));
    if (al !== Math.min(Rr.a + (amb ? 1 : 0), atkU.reduce((s, u) => s + b4[u.id], 0))) fail(name, '攻方共損失 ' + al + '，結果表是 ' + Rr.a);
    // 輸的一方站在別格的攻擊單位，不能因為「後撤」被移動
    defU.filter(u => b4[u.id] > 0 && u.str > 0 && (redWon ? u.k !== p.y && b4[u.id] : false)).forEach(u => { if (redWon && !BY.includes(u) && !B.includes(u)) fail(name, '多出來的單位'); });
  }
  console.log('■ ' + name + '｜' + Object.entries(cnt).map(([k, v]) => k + ' ' + (v / N * 100).toFixed(0) + '%').join('、'));
}
const oo = pair('open', 'open'), ot = pair('open', 'town'), to = pair('town', 'open');
console.log('格子：開闊對開闊 ' + JSON.stringify(oo) + '、開闊打市區 ' + JSON.stringify(ot) + '、市區打開闊 ' + JSON.stringify(to));
meet('2 步兵（開闊）打 機步，機步反打其中一格', oo, [{ type: 'inf' }, { type: 'inf' }], [{ type: 'mech' }]);
meet('2 步兵 打 戰車，戰車反打（戰車攻擊力較高，算藍攻）', oo, [{ type: 'inf' }, { type: 'inf' }], [{ type: 'arm' }]);
meet('1 步兵 打 1 步兵 互打（戰力相同，擲硬幣決定）', oo, [{ type: 'inf' }], [{ type: 'inf' }]);
meet('紅軍打市區：市區裡 1 個藍軍出擊（沒掩蔽）、1 個沒動（有掩蔽）', ot, [{ type: 'inf' }, { type: 'inf' }, { type: 'arm', at: 'z' }], [{ type: 'mech' }], [{ type: 'gar' }]);
meet('紅軍站在市區打開闊地的藍軍，藍軍同時反打市區', to, [{ type: 'arm' }, { type: 'arm' }], [{ type: 'arm' }, { type: 'mech' }]);
meet('藍軍兩個戰車營從市區出擊打開闊地的紅軍步兵，步兵同時打市區（藍攻，步兵正要出擊、沒有掩蔽）', ot, [{ type: 'inf' }], [{ type: 'arm' }, { type: 'arm' }]);
meet('殘兵互打：紅 1 點步兵 vs 藍 1 點守備', oo, [{ type: 'inf', str: 1 }], [{ type: 'gar', str: 1 }]);
console.log('\n比對 ' + checks + ' 場，不符 ' + fails + ' 處。');
process.exit(fails ? 1 : 0);
