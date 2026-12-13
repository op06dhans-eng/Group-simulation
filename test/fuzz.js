// 壓力測試：大量對打，每回合結算後檢查規則有沒有被破壞、程式有沒有當掉
// 用法：node test/fuzz.js 局數 模式（ai＝電腦對電腦、rand＝雙方亂下合法命令、mix＝一方電腦一方亂下、junk＝夾雜格式錯誤的命令）
globalThis.window = globalThis; require('../src/mapdata.js');
const G = require('../src/rules.js').makeGame(window.MAPDATA), AI = require('../src/ai.js').makeAI(G);
const T = G.TYPES, H = G.H;
const N = +(process.argv[2] || 200), MODE = process.argv[3] || 'all';
const bad = {}; let turnsRun = 0, games = 0, battles = 0, multi = 0, maxAtk = 0, meets = 0, deaths = 0, retreats = 0, noway = 0, pursuits = 0, exits = 0, fords = 0, drops = 0, blows = 0;
const note = (kind, msg) => { bad[kind] = bad[kind] || { n: 0, ex: [] }; bad[kind].n++; if (bad[kind].ex.length < 3) bad[kind].ex.push(msg); };

let seed = 12345; const R = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = a => a[Math.floor(R() * a.length)];
const allHex = Object.keys(H);

function randOrders(S, side, junk) {
  const O = G.emptyOrders();
  for (const u of S.units) {
    if (u.side !== side || u.str <= 0 || u.out) continue;
    if (junk && R() < 0.08) { O.units[u.id] = pick([{ type: 'move', path: ['99,99'] }, { type: 'attack', target: '0,0', path: null }, { type: 'attack', target: u.k, path: [] }, { type: 'ford', link: 'amph:12,12', path: ['1,1', '2,2'] }, { type: 'road', path: [] }, { type: 'land', target: 'x' }, { type: 'block', link: 'nope' }, { type: '???' }, null, { type: 'move', path: pick(allHex).split() }]); continue; }
    if (u.off) { if (R() < 0.5) O.units[u.id] = { type: 'land', target: R() < 0.8 ? pick(G.options(S, u).land.concat([pick(allHex)])) : pick(allHex) }; continue; }
    const op = G.options(S, u), r = R(), ks = o => Object.keys(o);
    if (op.attack.length && r < 0.45) { const t = pick(op.attack), ps = op.atkAll[t]; O.units[u.id] = { type: 'attack', target: t, path: pick(ps), hold: R() < 0.3 }; }
    else if (op.ford.length && r < 0.55) { const f = pick(op.ford); O.units[u.id] = f.path ? { type: 'ford', link: f.link, path: f.path } : { type: 'ford', link: f.link }; }
    else if (op.eng.length && r < 0.65) { const e = pick(op.eng); O.units[u.id] = { type: e.act, link: e.link }; }
    else if (r < 0.8 && ks(op.normal).length) O.units[u.id] = { type: 'move', path: op.normal[pick(ks(op.normal))] };
    else if (r < 0.93 && ks(op.road).length) O.units[u.id] = { type: 'road', path: op.road[pick(ks(op.road))] };
  }
  for (const t of ['fire', 'air', 'arty']) { const n = (S.sup[side] || {})[t] || 0; for (let i = 0; i < n; i++) if (R() < 0.7) { const foes = G.alive(S, G.other(side)); O.support.push({ type: t, target: R() < 0.75 && foes.length ? pick(foes).k : pick(allHex) }); } }
  if (side === 'blue') Object.keys(S.links).forEach(id => { if (S.links[id].primed && R() < 0.4) O.detonate.push(id); });
  if (junk && R() < 0.2) { O.support.push({ type: 'fire', target: 'zz' }); O.detonate.push('nope'); }
  return O;
}

function check(S, pre, O, ev, ctx) {
  const A = G.alive(S), occ = {};
  for (const u of S.units) {
    const full = T[u.type].str;
    if (!Number.isInteger(u.str) || u.str < 0 || u.str > full) note('兵力超出範圍', ctx + ' ' + G.uname(u) + ' str=' + u.str);
    if (u.str > 0 && !u.off && !u.out && (!H[u.k] || !G.land(u.k))) note('站在水上或地圖外', ctx + ' ' + G.uname(u) + ' 在 ' + u.k);
    if (u.off && u.k) note('場外單位有座標', ctx + ' ' + G.uname(u));
    if (u.suppressed) note('回合結束仍被壓制', ctx + ' ' + G.uname(u));
    if (u.out && !G.EXITS.includes(u.k)) note('突破單位不在突破口', ctx + ' ' + G.uname(u));
    if (u.out && T[u.type].drop) note('空降部隊算突破', ctx + ' ' + G.uname(u));
    const p = pre[u.id];
    if (p && p.str > 0 && u.str <= 0 && !ev.some(e => e.k === 'dead' && e.fx && e.fx.id === u.id)) note('陣亡沒有紀錄', ctx + ' ' + G.uname(u));
    if (p && p.str <= 0 && u.str > 0) note('陣亡單位復活', ctx + ' ' + G.uname(u));
    if (p && p.out && (!u.out || u.k !== p.k)) note('突破單位又回到地圖', ctx + ' ' + G.uname(u));
    if (p && p.str <= 0 && u.k !== p.k) note('陣亡單位還在移動', ctx + ' ' + G.uname(u));
    // 移動距離：一般／大路＋後撤或前進 1 格＋兩棲渡河最多 3 格
    if (p && !p.off && p.str > 0 && u.str > 0 && !u.off) { const d = G.dist(p.k, u.k), lim = Math.max(G.mpOf(S, u), G.roadOf(S, u)) + 1 + (T[u.type].amph ? 3 : 0) + 1;
      if (d > lim) note('一回合走太遠', ctx + ' ' + G.uname(u) + ' ' + p.k + '→' + u.k + ' 距離 ' + d + ' 上限 ' + lim);
      // 過河：沒有通著的橋、沒有渡河命令、不是兩棲，卻換了岸
      if (H[p.k].bank && H[u.k].bank && H[p.k].bank !== H[u.k].bank) { const o = (O[u.side].units || {})[u.id];
        const lim2 = Math.max(G.mpOf(S, u), G.roadOf(S, u)) + 2;       // 走得到、而且整回合都通著的橋（開打前沒被炸、沒被擋）
        const bridgeOpen = Object.values(G.LINKS).some(l => l.type === 'bridge' && pre.links[l.id] === 'open' && S.links[l.id].state !== 'blown' && [[l.a, l.b], [l.b, l.a]].some(([x, y]) => G.dist(p.k, x) + G.dist(x, y) + G.dist(y, u.k) <= lim2));
        const blownNow = Object.values(G.LINKS).some(l => l.type === 'bridge' && S.links[l.id].state === 'blown' && pre.links[l.id] !== 'blown' && [[l.a, l.b], [l.b, l.a]].some(([x, y]) => p.k === x && u.k === y));
        if (blownNow && !(o && o.type === 'ford')) note('炸橋同一回合還從橋上過河', ctx + ' ' + G.uname(u) + ' ' + p.k + '→' + u.k);
        const fordOK = o && o.type === 'ford';
        const viaFordLink = Object.values(G.LINKS).some(l => l.type === 'ford' && ((l.a === p.k && l.b === u.k) || (l.b === p.k && l.a === u.k)));
        if (!bridgeOpen && !fordOK && !viaFordLink) note('沒有橋也沒有渡河卻換了岸', ctx + ' ' + G.uname(u) + ' ' + p.k + '→' + u.k); } }
    if (p && p.off && !u.off) { drops++; const le = ev.find(e => e.k === 'land' && e.fx && e.fx.id === u.id); if (!le || !G.land(le.fx.k) || G.EXITS.includes(le.fx.k)) note('空降到不能降的格子', ctx + ' ' + G.uname(u) + ' 落在 ' + (le && le.fx.k)); }       // 看落地那一刻；落地後被打退到別格是正常的
  }
  for (const u of A) (occ[u.k] = occ[u.k] || []).push(u);
  for (const k of Object.keys(occ)) { const L = occ[k];
    if (new Set(L.map(u => u.side)).size > 1) note('紅藍同格', ctx + ' ' + k + '：' + L.map(G.uname).join('、'));
    if (L.length > G.STACK) note('一格超過兩個單位', ctx + ' ' + k + '：' + L.map(G.uname).join('、')); }
  // 分數
  if (!Number.isFinite(S.vp) || !Number.isInteger(S.vp)) note('分數異常', ctx + ' vp=' + S.vp);
  const sum = S.vpHist.reduce((n, h) => n + h.got, 0); if (sum !== S.vp) note('分數加總不符', ctx + ' ' + sum + ' vs ' + S.vp);
  const last = S.vpHist[S.vpHist.length - 1]; if (last) { const sites = G.VP_SITE.filter(v => S.control[v[0]] === 'red').reduce((n, v) => n + v[2], 0), ex = (S.exited - pre.exited) * G.VP_EXIT,
      kb = S.units.filter(u => u.side === 'blue' && u.str <= 0).length - pre.deadB, kr = S.units.filter(u => u.side === 'red' && u.str <= 0).length - pre.deadR, bl = (S.stats.blown.length - pre.blown) * G.VP_BLOW;
    if (last.got !== sites + ex + kb - kr + bl) note('本回合得分算錯', ctx + ' 記 ' + last.got + '，應 ' + (sites + ex + kb - kr + bl)); }
  for (const s of ['red', 'blue']) for (const k of Object.keys(S.sup[s])) if (!(S.sup[s][k] >= 0)) note('支援次數變負數', ctx + ' ' + s + '.' + k + '=' + S.sup[s][k]);
  // 損失統計要等於實際扣掉的兵力
  for (const s of ['red', 'blue']) { const lost = S.units.filter(u => u.side === s).reduce((n, u) => n + (u.base - u.str), 0); if (lost !== S.stats.loss[s]) note('損失統計不符', ctx + ' ' + s + ' 統計 ' + S.stats.loss[s] + ' 實際 ' + lost); }
  // 據點控制：有人站就歸那一方
  for (const o of G.OBJ) { const u = G.unitAt(S, o.k); if (u && S.control[o.k] !== u.side) note('據點控制錯', ctx + ' ' + o.name); }
  // 炸掉的橋不能復原
  for (const id of Object.keys(S.links)) if (pre.links[id] === 'blown' && S.links[id].state !== 'blown') note('炸掉的橋復原', ctx + ' ' + id);
  // 交戰事件統計
  for (const e of ev) { if (e.k === 'attack' && e.fx && e.fx.name !== '追擊') { battles++; const n = e.fx.as.length; if (n > 1) multi++; maxAtk = Math.max(maxAtk, n);
      const lossSum = Object.values(e.fx.loss || {}).reduce((a, b) => a + b, 0); const R0 = G.CRT.find(c => c.name === e.fx.name); if (R0 && lossSum > R0.a + 1 + R0.d) note('一場交戰損失超過結果表', ctx + ' ' + e.text.slice(0, 80)); }
    if (e.k === 'attack' && e.fx && e.fx.name === '追擊') pursuits++; if (e.k === 'meet') meets++; if (e.k === 'dead') deaths++; if (e.k === 'retreat') retreats++; if (e.k === 'stop' && /無路可退/.test(e.text)) noway++; if (e.k === 'exit') exits++; if (e.k === 'ford') fords++; if (e.k === 'blow') blows++;
    if (/undefined|NaN|null|\[object/.test(e.text)) note('戰報出現程式字樣', ctx + ' ' + e.text.slice(0, 100)); }
}

function game(i, red, blue) {
  seed = (i * 7919 + red.length * 131 + blue.charCodeAt(0) * 17 + red.charCodeAt(0) * 3) & 0x7fffffff;       // 每局固定的亂數起點，單獨重跑某一局也能得到同樣的局面
  const S = G.newState(i * 2654435761 >>> 0); games++;
  S.units.forEach(u => { u.base = u.str; });
  for (let t = 0; t < 15 && !S.over; t++) {
    const ctx = '第' + i + '局第' + S.turn + '回合(' + red + '/' + blue + ')';
    let O; try { O = { red: red === 'ai' ? AI.plan(S, 'red') : randOrders(S, 'red', red === 'junk'), blue: blue === 'ai' ? AI.plan(S, 'blue') : randOrders(S, 'blue', blue === 'junk') }; }
    catch (e) { note('電腦下令當掉', ctx + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); return; }
    const pre = { links: {}, exited: S.exited, blown: S.stats.blown.length, deadB: S.units.filter(u => u.side === 'blue' && u.str <= 0).length, deadR: S.units.filter(u => u.side === 'red' && u.str <= 0).length };
    S.units.forEach(u => { pre[u.id] = { k: u.k, str: u.str, off: u.off, out: u.out }; }); Object.keys(S.links).forEach(id => { pre.links[id] = S.links[id].state; });
    const O2 = JSON.parse(JSON.stringify(O));
    if (process.env.SAVE && ctx.startsWith(process.env.SAVE)) require('fs').writeFileSync('/tmp/case.json', JSON.stringify({ S, O }));
    let ev; try { ev = G.resolve(S, O); } catch (e) { note('結算當掉', ctx + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); return; }
    S.units.forEach(u => { if (u.base === undefined) u.base = u.str; });
    // 新增援的單位基準兵力：剛出現時的兵力（不算損失）
    turnsRun++;
    if (process.env.DUMP && ctx.startsWith(process.env.DUMP)) { console.log('=== ' + ctx); console.log('命令', JSON.stringify(O2).slice(0, 3000)); console.log('開始位置', JSON.stringify(Object.fromEntries(Object.entries(pre).filter(([k, v]) => v && v.k !== undefined).map(([k, v]) => [k, v.k + '/' + v.str])))); ev.forEach(e => console.log('  ' + e.k + ' ' + e.text)); console.log('結束位置', JSON.stringify(Object.fromEntries(G.alive(S).map(u => [u.id + G.uname(u), u.k])))); }
    try { check(S, pre, O2, ev, ctx); } catch (e) { note('檢查程式本身出錯', ctx + ' ' + e.stack.split('\n').slice(0, 2).join(' | ')); }
    try { JSON.parse(JSON.stringify(S)); } catch (e) { note('遊戲狀態無法存檔', ctx); }
  }
  if (!S.over) note('十回合後沒有結束', '第' + i + '局 turn=' + S.turn);
}
const modes = MODE === 'all' ? [['ai', 'ai'], ['rand', 'rand'], ['ai', 'rand'], ['rand', 'ai'], ['junk', 'junk'], ['junk', 'ai']] : [[MODE.split('/')[0], MODE.split('/')[1] || MODE.split('/')[0]]];
const t0 = Date.now();
const FROM = +(process.env.FROM || 1);
for (const [r, b] of modes) for (let i = FROM; i <= N; i++) game(i, r, b);
console.log('跑了 ' + games + ' 局、' + turnsRun + ' 個回合（' + ((Date.now() - t0) / 1000).toFixed(0) + ' 秒）');
console.log('交戰 ' + battles + ' 場（多個單位合攻 ' + multi + ' 場，最多 ' + maxAtk + ' 個單位打同一格）、遭遇戰 ' + meets + '、陣亡 ' + deaths + '、被逼退 ' + retreats + '、無路可退 ' + noway + '、追擊 ' + pursuits + '、突破 ' + exits + '、渡河 ' + fords + '、空降落地 ' + drops + '、炸橋 ' + blows);
const ks = Object.keys(bad); if (!ks.length) console.log('沒有發現任何違規。');
ks.forEach(k => { console.log('✗ ' + k + '：' + bad[k].n + ' 次'); bad[k].ex.forEach(x => console.log('    ' + x)); });
process.exit(ks.length ? 1 : 0);
