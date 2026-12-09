// 操作畫面：選單、下令、結算、戰後檢討
(function () {
'use strict';
const MAP = window.MAPDATA, G = window.makeGame(MAP), AI = window.makeAI(G);
const { H, LINKS, SITE, OBJ, TYPES, SIDE } = G;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ctr = k => { const [c, r] = G.P(k); return [(c + 0.5 + 0.5 * (r & 1)) * MAP.hexW, MAP.hexS + r * 1.5 * MAP.hexS]; };
const hexPts = k => { const [x, y] = ctr(k); return [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return (x + MAP.hexS * Math.cos(a)).toFixed(1) + ',' + (y + MAP.hexS * Math.sin(a)).toFixed(1); }).join(' '); };
const other = s => s === 'red' ? 'blue' : 'red';

const CARDS = {
  exposed: ['暴露，就會被打', '走大路、發起攻擊、渡河、機降，都會讓部隊「暴露」。遠程火力和空中支援只打得到暴露的部隊。想少挨打，就要利用市區和山地，寧可慢一點。', '畢德爾《軍事力量》第三章：掩蔽與隱蔽'],
  find: ['先找到，才打得到', '躲在市區或山地裡的部隊不會自己暴露。無人機先偵察，同一回合的遠程火力才打得到它。'],
  suppress: ['壓制', '被火力命中的部隊這一回合抬不起頭：不能攻擊、最多只能移動一格，被突擊時損失加倍。火力最大的用處不是殺傷，而是讓對方無法還手。', '畢德爾《軍事力量》第三章：壓制火力'],
  assault: ['先壓制，再突擊', '這次攻擊打在被壓制的對手身上，所以損失加倍、對方無法還擊。偵察、火力、突擊在同一回合配合，就是「兵種協同」。', '畢德爾《軍事力量》第三章：兵種協同'],
  cover: ['地形是守方的朋友', '攻擊躲在市區、山地或港區的部隊，效果只剩一半，而且攻擊的一方自己會暴露。硬攻不划算，要先壓制，或集中好幾個營一起打。', '畢德爾《軍事力量》第三章'],
  counter: ['預備隊與逆襲', '攻方離開灘頭和港口越遠，後面的火力與補給越跟不上。守方把機動部隊留在後方，等攻方深入後再打回去，效果是平常的一倍半。', '畢德爾《軍事力量》第三章：縱深、預備隊與逆襲'],
  block: ['阻絕', '工兵在橋上或隧道口設置阻絕，雙方都暫時過不去。被擋在橋頭的部隊會暴露。阻絕可以再撤除，炸橋則不行。'],
  prime: ['爆破準備', '工兵要先花一回合做好準備，之後才能下令引爆。但只要對方占住橋的任何一端，就來不及炸了。'],
  blow: ['炸橋的兩難', '炸掉橋，對方過不來，自己的逆襲部隊也過不去；而且每炸一座橋，紅軍的獲勝門檻就少 1 分。太早炸是自斷手腳，太晚炸橋就落入對方手中。'],
  blowlate: ['太晚了', '對方已經占住橋頭，橋炸不掉了。什麼時候該下決心，是守方最難的判斷。'],
  ford: ['渡河', '沒有橋也能過河，但只有步兵營可以強渡，而且渡河時完全暴露。藍軍則要靠工兵在渡河點協助。'],
  airdef: ['防空', '空中支援飛進對方防空涵蓋的範圍，有一半機會被攔截。藍軍的防空在淡水與關渡，紅軍的防空跟著灘頭與港口。'],
  port: ['港口的價值', '紅軍占住台北港兩回合後，重裝營就能從港口上岸。重裝部隊不能渡河，只能過橋——所以橋和港口是連在一起的問題。'],
};

const st = { view: 'menu', S: null, ctl: { blue: 'human', red: 'ai' }, side: 'blue', O: null, sel: null, pend: null, events: [], hi: [], seen: {}, newCards: [], lastO: null, help: false, fs: +(safeGet('ts_fs') || 18) };
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 預覽環境可能沒有儲存空間 */ } }

function start(ctl) {
  st.ctl = ctl; st.S = G.newState((Math.random() * 1e9) | 0); st.seen = {}; st.events = []; st.lastO = null;
  beginTurn();
}
function beginTurn() {
  st.O = { blue: G.emptyOrders(), red: G.emptyOrders() }; st.sel = null; st.pend = null; st.hi = []; st.newCards = [];
  const humans = ['blue', 'red'].filter(s => st.ctl[s] === 'human');
  if (!humans.length) { st.view = 'demo'; } else { st.side = humans[0]; st.view = 'plan'; }
  render();
}
function submit() {
  if (st.side === 'blue' && st.ctl.red === 'human' && st.view === 'plan') { st.view = 'pass'; st.sel = null; st.pend = null; render(); return; }
  runTurn();
}
function runTurn() {
  ['blue', 'red'].forEach(s => { if (st.ctl[s] === 'ai') st.O[s] = AI.plan(st.S, s); });
  st.before = st.S.units.filter(u => u.str > 0 && !u.off).map(u => ({ id: u.id, k: u.k }));
  st.lastO = st.O; st.lastTurn = st.S.turn;
  st.events = G.resolve(st.S, st.O);
  st.newCards = []; st.events.forEach(e => { if (e.card && !st.seen[e.card]) { st.seen[e.card] = 1; st.newCards.push(e.card); } });
  st.view = st.S.over ? 'over' : 'result'; st.sel = null; st.pend = null; st.hi = [];
  render();
}

// ---------- 下令 ----------
const myUnits = () => st.S.units.filter(u => u.side === st.side && u.str > 0);
const ord = () => st.O[st.side];
const supLeft = t => st.S.sup[st.side][t] - ord().support.filter(s => s.type === t).length;
function onHex(k) {
  if (st.view !== 'plan') { return; }
  const S = st.S, o = ord();
  if (st.pend && st.pend.kind === 'sup') {
    if (st.pend.type === 'fire' && !G.inFireRange(S, st.side, k)) { toast('超出遠程火力的射程（離灘頭或已占領的港口 6 格內）'); return; }
    o.support.push({ type: st.pend.type, target: k }); st.pend = null; render(); return;
  }
  if (st.pend && st.pend.kind === 'land') {
    const u = S.units.find(x => x.id === st.pend.id);
    if (!G.options(S, u).land.includes(k)) { toast('這裡不能機降（水面、有部隊，或在藍軍防空範圍內）'); return; }
    o.units[u.id] = { type: 'land', target: k }; st.pend = null; render(); return;
  }
  const here = G.unitAt(S, k), sel = st.sel && S.units.find(x => x.id === st.sel);
  if (sel && !sel.off) {
    const op = G.options(S, sel);
    if (op.attack.includes(k)) { o.units[sel.id] = { type: 'attack', target: k }; st.sel = null; render(); return; }
    if (!(here && here.side === st.side)) {
      const f = op.ford.find(x => x.to === k);
      if (op.normal[k]) { o.units[sel.id] = { type: 'move', path: op.normal[k] }; st.sel = null; render(); return; }
      if (op.road[k]) { o.units[sel.id] = { type: 'road', path: op.road[k] }; st.sel = null; render(); return; }
      if (f) { o.units[sel.id] = { type: 'ford', link: f.link }; st.sel = null; render(); return; }
    }
  }
  if (here && here.side === st.side) { st.sel = here.id; render(); return; }
  st.sel = null; render();
}
function act(a, arg) {
  const S = st.S, o = st.O && st.O[st.side];
  if (a === 'menu') { st.view = 'menu'; }
  else if (a === 'start') { start({ pvb: { blue: 'human', red: 'ai' }, pvr: { blue: 'ai', red: 'human' }, hot: { blue: 'human', red: 'human' }, demo: { blue: 'ai', red: 'ai' } }[arg]); return; }
  else if (a === 'submit') { submit(); return; }
  else if (a === 'passok') { st.side = 'red'; st.view = 'plan'; }
  else if (a === 'next') { if (st.S.over) st.view = 'over'; else { beginTurn(); return; } }
  else if (a === 'demo') { runTurn(); return; }
  else if (a === 'sel') { st.sel = arg; st.pend = null; }
  else if (a === 'hold') { delete o.units[st.sel]; }
  else if (a === 'eng') { const [t, link] = arg.split(':'); o.units[st.sel] = { type: t, link }; }
  else if (a === 'land') { st.pend = { kind: 'land', id: st.sel }; }
  else if (a === 'sup') { st.pend = (st.pend && st.pend.type === arg) ? null : { kind: 'sup', type: arg }; st.sel = null; }
  else if (a === 'unsup') { o.support.splice(+arg, 1); }
  else if (a === 'det') { const i = o.detonate.indexOf(arg); if (i >= 0) o.detonate.splice(i, 1); else o.detonate.push(arg); }
  else if (a === 'hi') { st.hi = st.events[+arg] ? st.events[+arg].hexes : []; drawMap(); return; }
  else if (a === 'help') { st.help = !st.help; }
  else if (a === 'fs') { st.fs = Math.max(14, Math.min(26, st.fs + (+arg))); safeSet('ts_fs', st.fs); }
  else if (a === 'review') { st.view = 'over'; }
  render();
}
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 2600); }

// ---------- 地圖 ----------
function arrow(pts, cls) { return '<polyline class="arr ' + cls + '" points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" marker-end="url(#ah-' + cls + ')"/>'; }
function orderMarks(O, side, S, fromPos) {
  let s = '';
  const pos = u => fromPos && fromPos[u.id] ? fromPos[u.id] : u.k;
  for (const id of Object.keys(O.units)) {
    const o = O.units[id], u = S.units.find(x => x.id === id); if (!u) continue;
    const from = pos(u);
    if ((o.type === 'move' || o.type === 'road') && from) s += arrow([ctr(from)].concat(o.path.map(ctr)), o.type === 'road' ? 'road' : 'move');
    if (o.type === 'attack' && from) s += arrow([ctr(from), ctr(o.target)], 'atk');
    if (o.type === 'ford' && from) { const l = LINKS[o.link]; s += arrow([ctr(from), ctr(l.a === from ? l.b : l.a)], 'ford'); }
    if (o.type === 'land') { const [x, y] = ctr(o.target); s += arrow([[x - 70, y - 120], [x, y]], 'ford') + '<text class="tag" x="' + (x - 70) + '" y="' + (y - 126) + '">機降</text>'; }
    if (['block', 'clear', 'prime'].includes(o.type) && from) { const [x, y] = ctr(from); s += '<text class="tag" x="' + x + '" y="' + (y + 46) + '">' + { block: '設阻絕', clear: '撤阻絕', prime: '備爆破' }[o.type] + '</text>'; }
  }
  O.support.forEach(p => { const [x, y] = ctr(p.target); const c = { recon: ['偵', '#f2c230'], fire: ['火', '#ff7a1a'], air: ['空', '#b455e0'] }[p.type];
    s += '<g class="supm"><circle cx="' + x + '" cy="' + y + '" r="40" fill="none" stroke="' + c[1] + '" stroke-width="5" stroke-dasharray="10 7"/><circle cx="' + (x + 30) + '" cy="' + (y - 30) + '" r="15" fill="' + c[1] + '"/><text x="' + (x + 30) + '" y="' + (y - 24) + '">' + c[0] + '</text></g>'; });
  return s;
}
function drawMap() {
  const S = st.S, svg = $('#map'); if (!S) { svg.innerHTML = ''; return; }
  let s = '<defs>' + ['move:#19c37d', 'road:#f2c230', 'atk:#ff3b30', 'ford:#39b6ff'].map(x => { const [n, c] = x.split(':'); return '<marker id="ah-' + n + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + c + '"/></marker>'; }).join('') + '</defs>';
  s += '<image href="' + MAP.img + '" x="0" y="0" width="' + MAP.imgW + '" height="' + MAP.imgH + '"/>';
  // 幹道
  for (const n of Object.keys(MAP.roads)) s += '<polyline class="rd" points="' + MAP.roads[n].map(p => ctr(G.K(p[0], p[1])).map(v => v.toFixed(1)).join(',')).join(' ') + '"/>';
  // 格子
  const plan = st.view === 'plan', sel = plan && st.sel && S.units.find(x => x.id === st.sel);
  const op = sel ? G.options(S, sel) : null;
  for (const h of MAP.hexes) {
    const k = G.K(h.c, h.r); if (h.t === 'water') continue;
    let cls = 'hx t-' + h.t;
    if (op && !sel.off) { if (op.attack.includes(k)) cls += ' o-atk'; else if (op.normal[k]) cls += ' o-move'; else if (op.road[k]) cls += ' o-road'; else if (op.ford.some(f => f.to === k)) cls += ' o-ford'; }
    if (plan && st.pend && st.pend.kind === 'land' && sel && G.options(S, sel).land.includes(k)) cls += ' o-ford';
    if (plan && st.pend && st.pend.kind === 'sup' && st.pend.type === 'fire' && h.t !== 'void' && G.inFireRange(S, st.side, k)) cls += ' o-rng';
    if (st.hi.includes(k)) cls += ' hi';
    s += '<polygon class="' + cls + '" points="' + hexPts(k) + '"/>';
  }
  // 橋、隧道、渡河點
  for (const l of Object.values(LINKS)) {
    const a = ctr(l.a), b = ctr(l.b), L = S.links[l.id], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (l.type === 'ford') { s += '<line class="fordl" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/><text class="lk ford" x="' + mx + '" y="' + (my - 8) + '">渡河點</text>'; continue; }
    s += '<line class="lk-case" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/><line class="lk-' + L.state + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
    const label = l.name + (L.state === 'blocked' ? '（阻絕）' : L.state === 'blown' ? '（已炸毀）' : (L.primed ? '（已備爆破）' : ''));
    s += '<text class="lk ' + L.state + (L.primed ? ' primed' : '') + '" x="' + mx + '" y="' + (my - 12) + '">' + label + '</text>';
  }
  // 目標與地名
  for (const o of OBJ) { const [x, y] = ctr(o.k); s += '<g class="obj c-' + S.control[o.k] + '"><circle cx="' + (x - 34) + '" cy="' + (y - 34) + '" r="15"/><text x="' + (x - 34) + '" y="' + (y - 28) + '">' + o.pts + '</text></g>'; }
  for (const h of MAP.hexes) { if (!h.name || h.t === 'water') continue; const [x, y] = ctr(G.K(h.c, h.r)); s += '<text class="pn" x="' + x + '" y="' + (y + 47) + '">' + esc(h.name) + '</text>'; }
  { const [x, y] = ctr(SITE.exit); s += '<text class="pn exit" x="' + (x + 6) + '" y="' + (y - 34) + '">往台北 ➜</text>'; }
  // 命令箭頭
  if (plan) s += orderMarks(ord(), st.side, S);
  if ((st.view === 'result' || st.view === 'over') && st.lastO) { const fp = {}; (st.before || []).forEach(b => { fp[b.id] = b.k; }); s += '<g class="past">' + orderMarks(st.lastO.blue, 'blue', S, fp) + orderMarks(st.lastO.red, 'red', S, fp) + '</g>'; }
  // 棋子
  for (const u of S.units) {
    if (u.str <= 0 || u.off) continue;
    const [x, y] = ctr(u.k), T = TYPES[u.type], has = plan && u.side === st.side && ord().units[u.id];
    s += '<g class="u ' + u.side + (st.sel === u.id ? ' sel' : '') + (u.suppressed ? ' sup' : '') + (has ? ' has' : '') + '" transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')">';
    if (u.exposed) s += '<circle class="exp" r="37"/>';
    s += '<rect x="-27" y="-27" width="54" height="54" rx="9"/><text class="ch" y="5">' + T.ch + '</text>';
    for (let i = 0; i < T.str; i++) s += '<circle class="pip' + (i < u.str ? '' : ' off') + '" cx="' + (-((T.str - 1) * 6) + i * 12) + '" cy="19" r="4.2"/>';
    if (u.exposed) s += '<g class="etag"><rect x="-22" y="-44" width="44" height="18" rx="5"/><text y="-30">暴露</text></g>';
    s += '</g>';
  }
  // 點擊區
  for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; const k = G.K(h.c, h.r); s += '<polygon class="hit" data-k="' + k + '" points="' + hexPts(k) + '"/>'; }
  svg.innerHTML = s;
}

// ---------- 右側面板 ----------
const btn = (a, arg, label, cls, dis) => '<button class="' + (cls || '') + '" data-a="' + a + '"' + (arg !== undefined && arg !== null ? ' data-arg="' + esc(arg) + '"' : '') + (dis ? ' disabled' : '') + '>' + label + '</button>';
function scoreBox() {
  const S = st.S, sc = G.score(S), need = G.need(S);
  let s = '<div class="score"><div class="row"><b>第 ' + Math.min(S.turn, G.TURNS) + ' / ' + G.TURNS + ' 回合</b><span>紅軍 <b class="big">' + sc + '</b> / ' + need + ' 分</span></div><div class="objs">';
  for (const o of OBJ) s += '<span class="ob c-' + S.control[o.k] + '">' + o.name + ' ' + o.pts + '</span>';
  return s + '</div></div>';
}
function orderText(S, u, o) {
  if (!o) return '原地固守';
  if (o.type === 'move') return '利用地形前進到' + G.hexName(o.path[o.path.length - 1]);
  if (o.type === 'road') return '走大路趕到' + G.hexName(o.path[o.path.length - 1]) + '（會暴露）';
  if (o.type === 'attack') return '攻擊' + G.hexName(o.target) + '（會暴露）';
  if (o.type === 'ford') return '從' + LINKS[o.link].name + '渡河（會暴露）';
  if (o.type === 'land') return '機降到' + G.hexName(o.target) + '（會暴露）';
  return { block: '設置阻絕：', clear: '撤除阻絕：', prime: '準備爆破：' }[o.type] + LINKS[o.link].name;
}
function planPanel() {
  const S = st.S, o = ord(), side = st.side;
  let s = '<div class="who ' + side + '">' + SIDE[side] + '下令' + (st.ctl[other(side)] === 'human' ? '（請不要讓對方看到）' : '') + '</div>' + scoreBox();
  const sel = st.sel && S.units.find(x => x.id === st.sel);
  if (st.pend) {
    s += '<div class="box hint">' + (st.pend.kind === 'land' ? '請在地圖上點選機降地點（藍色的格子）。' : '請在地圖上點選「' + { recon: '無人機偵察', fire: '遠程火力', air: '空中支援' }[st.pend.type] + '」的目標格。' + (st.pend.type === 'recon' ? '偵察範圍是那一格和周圍一圈。' : '只打得到已經暴露的部隊；想打躲起來的部隊，要先對同一格下偵察。')) + '</div>';
  } else if (sel) {
    const T = TYPES[sel.type], op = G.options(S, sel);
    s += '<div class="box unit ' + side + '"><div class="un">' + esc(sel.label) + '</div><div class="ud">攻擊力 ' + T.atk + '　兵力 ' + sel.str + ' / ' + T.str + (sel.exposed ? '　<span class="warn">已暴露：' + esc(sel.why) + '</span>' : '') + '</div>';
    s += '<div class="cur">目前命令：' + orderText(S, sel, o.units[sel.id]) + '</div>';
    if (sel.off) s += S.turn >= 2 ? btn('land', null, '選擇機降地點') : '<div class="dim">第 2 回合起才能機降。</div>';
    else {
      s += '<div class="legend"><span><i class="lg move"></i>利用地形（慢、不暴露）</span><span><i class="lg road"></i>走大路（快、會暴露）</span><span><i class="lg atk"></i>攻擊</span></div>';
      op.eng.forEach(e => { s += btn('eng', e.act + ':' + e.link, { block: '設置阻絕', clear: '撤除阻絕', prime: '準備爆破' }[e.act] + '：' + LINKS[e.link].name); });
      if (op.ford.length) s += '<div class="dim">可以從渡河點過河：點對岸亮起的藍色格子。</div>';
    }
    s += btn('hold', null, '改回原地固守', 'ghost') + '</div>';
  } else s += '<div class="box hint">點自己的棋子，再點地圖上亮起來的格子下命令。沒下命令的棋子會原地固守。</div>';
  // 棋子清單
  s += '<div class="ulist">';
  for (const u of myUnits()) s += '<button class="ui ' + (st.sel === u.id ? 'on' : '') + (o.units[u.id] ? ' has' : '') + '" data-a="sel" data-arg="' + u.id + '"><b>' + TYPES[u.type].ch + '</b>' + esc(u.label) + (u.off ? '（場外待命）' : '') + '<i>' + (o.units[u.id] ? '✔' : '') + '</i></button>';
  s += '</div>';
  // 支援
  s += '<div class="sec">支援（這回合可以用好幾個）</div><div class="sups">';
  [['recon', '無人機偵察'], ['fire', '遠程火力'], ['air', '空中支援']].forEach(([t, n]) => { s += btn('sup', t, n + '<small>剩 ' + supLeft(t) + '</small>', 'supb ' + t + (st.pend && st.pend.type === t ? ' on' : ''), supLeft(t) <= 0); });
  s += '</div>';
  o.support.forEach((p, i) => { s += '<div class="chip">' + { recon: '偵察', fire: '火力', air: '空中支援' }[p.type] + ' → ' + G.hexName(p.target) + btn('unsup', i, '取消', 'x') + '</div>'; });
  if (side === 'blue') for (const id of ['tamkang', 'guandu']) { const L = S.links[id]; if (L.primed && L.state !== 'blown') s += btn('det', id, (o.detonate.includes(id) ? '✔ 這回合引爆' : '引爆') + LINKS[id].name, 'det' + (o.detonate.includes(id) ? ' on' : '')); }
  s += btn('submit', null, '命令下完了，送出', 'primary ' + side);
  return s;
}
function cardHtml(key) { const c = CARDS[key]; return '<div class="card"><div class="ct">概念卡｜' + c[0] + '</div><div>' + c[1] + '</div>' + (c[2] ? '<div class="src">' + c[2] + '</div>' : '') + '</div>'; }
function resultPanel() {
  const S = st.S; let s = '<div class="who res">第 ' + st.lastTurn + ' 回合結算</div>' + scoreBox();
  st.newCards.forEach(k => { s += cardHtml(k); });
  s += '<div class="evs">';
  if (!st.events.length) s += '<div class="ev">這回合雙方都沒有接觸。</div>';
  st.events.forEach((e, i) => { s += '<div class="ev k-' + e.k + '" data-a="hi" data-arg="' + i + '">' + esc(e.text) + '</div>'; });
  s += '</div><div class="dim">點一則紀錄，地圖上會標出位置。</div>';
  s += btn('next', null, S.over ? '看戰後檢討' : '下一回合', 'primary');
  return s;
}
function reviewPanel() {
  const S = st.S, R = S.stats, sc = G.score(S), w = S.over.winner;
  let s = '<div class="who ' + w + '">' + SIDE[w] + '獲勝</div><div class="box">' + esc(S.over.why) + '</div>';
  s += '<div class="sec">戰後檢討：四個面向</div>';
  const held = OBJ.filter(o => S.control[o.k] === 'red');
  s += '<div class="rv"><b>土地</b>紅軍最後控制 ' + sc + ' 分' + (held.length ? '：' + held.map(o => o.name).join('、') : '') + '。</div>';
  const tl = OBJ.filter(o => R.objTurn[o.k]).sort((a, b) => R.objTurn[a.k] - R.objTurn[b.k]).map(o => '第 ' + R.objTurn[o.k] + ' 回合 ' + o.name).join('、');
  s += '<div class="rv"><b>時間</b>這一局打了 ' + S.over.turn + ' 回合。' + (tl ? '紅軍占領順序：' + tl + '。' : '紅軍沒有占領任何要點。') + '</div>';
  s += '<div class="rv"><b>損失</b>紅軍損失 ' + R.loss.red + ' 點兵力，藍軍損失 ' + R.loss.blue + ' 點兵力。</div>';
  const bl = R.blown.map(b => '第 ' + b.turn + ' 回合炸毀' + LINKS[b.id].name).join('、');
  s += '<div class="rv"><b>代價</b>' + (bl ? '藍軍' + bl + '，擋住了對方，也斷了自己逆襲的路。' : '兩座橋都沒有炸。') + '藍軍逆襲 ' + R.counter + ' 次；落空的火力：紅軍 ' + R.wasted.red + ' 次、藍軍 ' + R.wasted.blue + ' 次。</div>';
  s += '<div class="chart">' + R.hist.map(h => '<div class="bar"><i style="height:' + (h.score / 8 * 100) + '%"></i><span>' + h.turn + '</span></div>').join('') + '</div><div class="dim">每回合結束時紅軍的分數</div>';
  s += '<div class="sec">想一想</div><ol class="qs"><li>藍軍把部隊擺在最前面死守，和留在後方等對方深入再逆襲，哪一種損失比較小？讓出去的土地，政治上承受得起嗎？</li><li>橋應該什麼時候炸？太早和太晚，各自的代價是什麼？</li><li>紅軍走大路搶時間，和利用地形慢慢推進，這一局哪一種比較划算？為什麼？</li></ol>';
  s += '<div class="dim">這是為教學設計的假想情境，雙方是不具名的紅軍與藍軍；海上、空中、後勤與民間的因素都沒有模擬。</div>';
  s += btn('menu', null, '回到主選單', 'primary');
  return s;
}
function menuHtml() {
  return '<div class="menu"><h1>淡水河口：紅藍對抗</h1><p class="sub">十回合的兵棋推演體驗｜紅軍已經上岸，藍軍要守住河口</p>'
    + '<div class="mrow">' + btn('start', 'pvb', '<b>一個人玩：我當藍軍</b><small>守方｜電腦當紅軍</small>', 'm blue') + btn('start', 'pvr', '<b>一個人玩：我當紅軍</b><small>攻方｜電腦當藍軍</small>', 'm red') + '</div>'
    + '<div class="mrow">' + btn('start', 'hot', '<b>兩組對抗（同一台裝置輪流）</b><small>藍軍先下令，再換紅軍，同時結算</small>', 'm') + btn('start', 'demo', '<b>看電腦示範一局</b><small>雙方都由電腦下令</small>', 'm') + '</div>'
    + '<div class="rules"><h3>三條規則</h3><ol><li><b>暴露就會被打。</b>走大路快，但會暴露；遠程火力只打得到暴露的部隊。</li><li><b>先壓制，再突擊。</b>被火力壓制的部隊不能還手，這時候攻擊效果加倍。</li><li><b>留預備隊，等對方深入再逆襲。</b>紅軍離灘頭和港口越遠，藍軍的反擊越有力。</li></ol>'
    + '<h3>怎麼分勝負</h3><p>紅軍在 10 回合內拿到 6 分（地圖上圓圈裡的數字），或有部隊走到最右邊的「往台北」出口，就獲勝；否則藍軍獲勝。藍軍每炸毀一座橋，紅軍需要的分數少 1 分。</p></div>'
    + '<p class="dim">這是為教學設計的假想情境，雙方是不具名的紅軍與藍軍。</p></div>';
}
function render() {
  document.documentElement.style.fontSize = st.fs + 'px';
  const app = $('#app'); app.className = 'v-' + st.view;
  $('#menu').innerHTML = st.view === 'menu' ? menuHtml() : '';
  $('#pass').innerHTML = st.view === 'pass' ? '<div class="passbox"><h2>藍軍已經下完命令</h2><p>請把裝置交給紅軍。</p>' + btn('passok', null, '我是紅軍，開始下令', 'primary red') + '</div>' : '';
  let p = '';
  if (st.view === 'plan') p = planPanel();
  else if (st.view === 'result') p = resultPanel();
  else if (st.view === 'over') p = reviewPanel() + (st.events.length ? btn('next', null, '', 'hidden') : '');
  else if (st.view === 'demo') p = '<div class="who res">電腦示範</div>' + scoreBox() + '<div class="box hint">雙方都由電腦下令。按下面的按鈕看下一回合。</div>' + btn('demo', null, '結算這一回合', 'primary');
  if (st.view === 'pass') p = '<div class="who red">等待紅軍</div>';
  $('#panel').innerHTML = (st.view === 'menu' ? '' : '<div class="top">' + btn('menu', null, '主選單', 'ghost sm') + btn('help', null, '怎麼玩', 'ghost sm') + '<span class="fsb">字 ' + btn('fs', -2, '－', 'ghost sm') + btn('fs', 2, '＋', 'ghost sm') + '</span></div>') + (st.help ? helpHtml() : '') + p;
  if (st.view !== 'menu') drawMap();
}
function helpHtml() {
  return '<div class="box help"><b>怎麼下命令</b><ul><li>點自己的棋子，地圖會亮起可以去的格子：綠色是利用地形（一回合 1 到 2 格，不暴露），黃色是走大路（沿黃線最多 4 格，會暴露），紅色是可以攻擊的對手。</li><li>棋子下方的圓點是兵力，歸零就退出。黃色虛線圈表示暴露。</li><li>無人機偵察、遠程火力、空中支援在右邊按鈕，按了再點目標格。</li><li>工兵可以在橋頭兩格內設阻絕、撤阻絕；藍軍工兵還能準備爆破。</li><li>雙方下完命令後同時結算：引爆 → 偵察 → 火力 → 移動 → 交戰 → 工兵作業。</li></ul></div>';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { act(b.dataset.a, b.dataset.arg); return; }
  const h = e.target.closest('.hit'); if (h) onHex(h.dataset.k);
});
window.TS = { st, G, AI, start, act, onHex };
render();
})();
