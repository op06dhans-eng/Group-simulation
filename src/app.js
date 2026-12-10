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
  exposed: ['火力對雙方一視同仁', '遠程火力每次固定讓那一格兵力最高的單位損失 1 點，空中支援 2 點，整格被壓制。不看有沒有掩蔽、是誰的部隊，雙方算法完全一樣。'],
  suppress: ['壓制', '被火力命中的那一格，所有部隊這一回合都抬不起頭：攻擊和防禦的戰力都只剩一半、最多只能移動一格。火力最大的用處不是殺傷，而是讓對方還不了手。擠在同一格的部隊會一起被壓制。', '畢德爾《軍事力量》第三章：壓制火力；薩賓《模擬戰爭》第六章：密集的部隊更怕砲火'],
  assault: ['先壓制，再突擊', '這次攻擊打在被壓制的對手身上，守方戰力只剩一半，戰力比一下子翻倍。火力和突擊在同一回合配合，就是「兵種協同」。', '畢德爾《軍事力量》第三章：兵種協同'],
  odds: ['看戰力比，不是看誰先開槍', '打同一格的部隊會合併計算：攻方攻擊力加起來，除以守方兵力加起來。不到 1 比 1，攻方吃虧；1 比 1 互有損失；2 比 1 以上，守方被逼退；3 比 1 以上攻方不再有損失；4 比 1 以上，守方被擊潰。所以要集中兵力打一點，不要一個營一個營輪流上。', '薩賓《模擬戰爭》第六章、第十章：戰力比與戰鬥結果表'],
  disengage: ['脫離接觸的代價', '已經被對方貼上、又正要被攻擊的部隊，如果選擇這回合撤走，會在撤離途中被追擊：每個撤走的單位損失 1 點兵力，原本那一格也會被攻方占領。想走可以，但不是免費的；要撤就早點撤，別等對方打上門。', '薩賓《模擬戰爭》第五章：控制區與脫離接觸'],
  retreat: ['被逼退', '戰力比夠高時，守方除了損失兵力還得往後退一格。無路可退的部隊會多損失一點兵力，所以別把自己擠到河邊或被包圍。', '薩賓《模擬戰爭》第六章：後撤是地面戰鬥最常見的結果'],
  advance: ['乘勝前進', '守軍被趕走或被擊潰後，攻擊力最強的攻方單位會直接占領那一格，不用再等一回合。想留在原地（例如守著港口不離開），下令時可以改成「打完留在原地」。', '薩賓《模擬戰爭》第六章：戰鬥後前進'],
  contest: ['占住，不等於能用', '港口要能卸貨，周圍必須安全。只要港口 2 格內還有藍軍，紅軍占著港口也不計入回合數。紅軍得把周邊的藍軍趕走；藍軍則要想辦法留在港口附近牽制，躲在八里市區這類有掩蔽的地方最耐打。'],
  vp: ['戰果分數', '勝負不是看最後一刻誰站在哪裡，而是看整場下來累積了多少。紅軍每回合結束時，手上的據點各自得分：台北港 2 分、淡江大橋南端 1 分、兩座橋的北岸橋頭各 2 分；往台北突破、殲滅對方也有分。光守著港口不動，分數不夠；藍軍什麼都不做或只會炸橋，也擋不住分數累積。', '薩賓《模擬戰爭》第八章：以逐回合累計的勝利分數取代「最後占領某地」的單一條件'],
  drop: ['空降', '空降部隊可以越過河和防線，直接落在對方後方，但限制很多：只能落在開闊地、不能進對方的防空範圍、一回合最多空投 2 個單位，落地當回合不能攻擊。空降營是輕裝步兵，在開闊地打不動裝甲；空降輕裝甲營可以，但兵力薄。空降是用來搶時間、斷後路的，不是用來硬碰硬的。'],
  armor: ['裝甲與步兵', '戰車和重裝營打開闊地的目標，攻擊力是一倍半；打市區只剩一半。反過來，步兵、空降、守備營和工兵在開闊地打裝甲單位，攻擊力只剩一半；但在市區、山地裡，步兵打裝甲不打折。所以裝甲要走開闊地和大路集中突擊，步兵要把裝甲拖進城鎮打。', '畢德爾《軍事力量》第三章：兵種協同；薩賓《模擬戰爭》第十章「地獄之門」：戰車在開闊地戰力加倍'],
  reserve: ['增援到了', '藍軍後方的預備隊在第 2 回合抵達關渡大橋東端一帶。守方的任務不是一開始就打贏，而是撐到預備隊趕到，再回頭反擊或牽制。', '畢德爾《軍事力量》第三章：縱深與預備隊'],
  cover: ['地形是守方的朋友', '躲在市區、舊市區或山地的部隊，防禦戰力加倍。硬攻不划算，要先用火力壓制，或集中好幾個營一起打。', '畢德爾《軍事力量》第三章'],
  counter: ['兵力就是攻擊力', '單位的攻擊力跟著剩下的兵力等比例下降：戰車營滿編攻擊力 4，打到剩 2 點兵力就只剩 2。殘破的部隊該留在後面守據點，換完整的部隊上去打。'],
  block: ['阻絕', '工兵在橋上或隧道口設置阻絕，雙方都暫時過不去。阻絕可以再撤除，炸橋則不行。'],
  prime: ['爆破準備', '工兵要先花一回合做好準備，之後才能下令引爆。但只要對方占住橋的任何一端，就來不及炸了。'],
  blow: ['炸橋的兩難', '炸掉橋，對方的裝甲過不來，但自己的預備隊也過不去——台北港丟了就沒辦法反攻，紅軍照樣每回合拿分。而且每炸一座橋，紅軍直接多 ' + G.VP_BLOW + ' 分：這代表守方承認守不住，也自斷了後路。太早炸是自斷手腳，太晚炸橋就落入對方手中。'],
  blowlate: ['太晚了', '對方已經占住橋頭，橋炸不掉了。什麼時候該下決心，是守方最難的判斷。'],
  zoc: ['接敵就停', '部隊走進緊鄰對方的格子，就必須停下來——不能從對方眼前大搖大擺地穿過去。所以少數部隊守住要點，就能擋住一整段正面；想通過，要先把它打垮或壓制。', '薩賓《模擬戰爭》第五章：控制區'],
  city: ['舊市區的巷戰', '五股、蘆洲、三重是早年發展起來的市區，道路狹窄又錯綜複雜。在這裡走大路一格算兩格，守軍躲在巷弄裡伏擊，攻方只要沒有一舉擊退守軍，就會多損失一點兵力。這就是南線為什麼又慢又痛。'],
  exit: ['兩條進台北的路', '北線：拿下港口，沿台61線過淡江大橋，再走台2線經淡水、竹圍、關渡到北投，沿途城鎮少、路又直。南線：穿過五股、蘆洲、三重的都會區，每一格市區都要花雙倍力氣，守軍又有掩蔽。所以淡江大橋通車後，河口這一段才變得這麼關鍵。'],
  ford: ['渡河', '沒有橋也能過河。步兵營自己就能從渡河點過去；其他單位（包括戰車）要有己方的工兵連站在渡河點的任何一端，替他們架門橋才過得去。隔河強攻只有步兵營做得到，而且攻擊力減半。雙方規則相同。'],
  airdef: ['防空', '空中支援飛進對方防空範圍，有一半機率被攔截，那一次就白白用掉。雙方規則相同：藍軍的防空在淡水市區與關渡大橋東端 3 格內（那個據點被紅軍占領就失效）；紅軍的防空在灘頭 3 格內，占領台北港後港口 3 格內也算。選空中支援目標時，紫色虛線框的格子就是對方防空範圍。'],
  port: ['港口是重心', '紅軍占住台北港，每回合得 2 分；連續控制兩回合後，每回合都有一個重裝營從港口上岸，沒有上限。港口不必一直留人看守，但只要藍軍走進空著的港口就算奪回，上岸的回合數也要重新算。港區是開闊的碼頭，沒有掩蔽：好打，也不好守，藍軍的預備隊隨時可能反攻回來。所以整場戰鬥的重心在港口：紅軍要搶、要守住，藍軍要頂住或趁早奪回。'],
};

const Q = new URLSearchParams(location.search);
const net = { role: Q.get('role'), room: (Q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), be: null, status: '', pub: null, ord: { blue: null, red: null }, secs: 120, ai: '', phase: 'lobby', seq: 0, gid: 0, deadline: 0, sent: false, showQr: true };
const ONLINE = ['ref', 'blue', 'red'].includes(net.role) && !!net.room;
const st = { view: ONLINE ? 'lobby' : 'menu', S: null, ctl: { blue: 'human', red: 'ai' }, side: 'blue', O: null, sel: null, pend: null, events: [], hi: [], seen: {}, newCards: [], lastO: null, help: false, v3d: safeGet('ts_3d') !== '0', fs: +(safeGet('ts_fs') || 18) };
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 預覽環境可能沒有儲存空間 */ } }

function start(ctl) {
  st.ctl = ctl; st.S = G.newState((Math.random() * 1e9) | 0); st.seen = {}; st.events = []; st.lastO = null; st.hist = [];
  beginTurn();
}
function beginTurn() {
  st.O = { blue: G.emptyOrders(), red: G.emptyOrders() }; st.sel = null; st.pend = null; st.hi = []; st.newCards = [];
  const humans = ['blue', 'red'].filter(s => st.ctl[s] === 'human');
  if (!humans.length) { st.view = 'demo'; } else { st.side = humans[0]; st.view = 'plan'; }
  render();
}
function submit() {
  if (ONLINE) { netSubmit(true); return; }
  if (st.side === 'blue' && st.ctl.red === 'human' && st.view === 'plan') { st.view = 'pass'; st.sel = null; st.pend = null; render(); return; }
  runTurn();
}
// ---------- 遊戲歷程紀錄：每回合記下開始時的部隊、雙方命令、結算過程（含算式）和得分，可以複製或下載 ----------
st.hist = [];
function histUnits(S) { return ['red', 'blue'].map(sd => SIDE[sd] + '：' + S.units.filter(u => u.side === sd && u.str > 0 && !u.out).map(u => u.label + ' 兵力' + u.str + '/' + TYPES[u.type].str + '＠' + (u.off ? '場外' : G.hexName(u.k))).join('；')).join('\n'); }
function histOrders(S, O, sd) {
  const o = O[sd] || { units: {}, support: [], detonate: [] }, L = [];
  for (const u of S.units) { if (u.side !== sd || u.str <= 0 || u.out) continue; const x = (o.units || {})[u.id]; L.push('  ' + u.label + '：' + (x ? orderText(S, u, x) : (u.off ? '場外待命' : '固守 ' + G.hexName(u.k)))); }
  (o.support || []).forEach(p => L.push('  ' + { fire: '遠程火力', air: '空中支援' }[p.type] + ' → ' + G.hexName(p.target) + '（' + (G.unitsAt(S, p.target).filter(e => e.side !== sd).map(e => e.label).join('、') || '沒有對方部隊') + '）'));
  (o.detonate || []).forEach(id => L.push('  引爆 ' + LINKS[id].name));
  return L.join('\n');
}
function histPre(O) { const S = st.S; return { turn: S.turn, units: histUnits(S), red: histOrders(S, O, 'red'), blue: histOrders(S, O, 'blue') }; }
function histPost(pre) {
  const S = st.S; if (st.hist.some(h => h.turn === pre.turn)) return; const last = S.vpHist[S.vpHist.length - 1];
  st.hist.push({ turn: pre.turn, text: '== 第 ' + pre.turn + ' 回合 ==\n【回合開始時的部隊】\n' + pre.units + '\n【紅軍命令】\n' + pre.red + '\n【藍軍命令】\n' + pre.blue
    + '\n【結算過程】\n' + st.events.map((e, i) => (i + 1) + '. ' + e.text + (e.calc ? '\n   算式：' + e.calc : '')).join('\n')
    + '\n【回合結束】紅軍這回合 ' + (last && last.turn === pre.turn ? (last.got >= 0 ? '+' : '') + last.got + ' 分（' + (last.parts.map(p => p[0] + ' ' + (p[1] >= 0 ? '+' : '') + p[1]).join('、') || '沒有得分') + '）' : '') + '，累計 ' + S.vp + ' / ' + S.vpGoal + ' 分。'
    + '\n【回合結束時的部隊】\n' + histUnits(S) + (S.over ? '\n【勝負】' + SIDE[S.over.winner] + (S.over.level || '勝') + '：' + S.over.why : '') });
}
function histText() {
  const S = st.S, who = sd => SIDE[sd] + (ONLINE ? '（連線）' : st.ctl[sd] === 'ai' ? '（電腦）' : '（玩家）');
  const T = Object.keys(TYPES).map(k => { const t = TYPES[k]; return '  ' + t.name + '：攻擊力 ' + t.atk + '、滿編兵力 ' + t.str + '、移動力 ' + (t.mp || 0) + (t.road ? '（大路 ' + t.road + ' 格）' : '') + (t.armor ? '、裝甲' : '') + (t.soft ? '、輕裝' : '') + (t.ford ? '、可自行渡河' : '') + (t.drop ? '、可空降' : ''); }).join('\n');
  return '淡水河口：紅藍對抗｜遊戲歷程紀錄\n匯出時間：' + new Date().toLocaleString('zh-TW') + '\n' + who('red') + ' 對 ' + who('blue') + '\n\n== 這一局使用的規則數值 ==\n'
    + '【兵種】\n' + T + '\n'
    + '【交戰】攻方戰力＝各單位（攻擊力 × 剩餘兵力 ÷ 滿編兵力 × 修正）相加；守方戰力＝該格守軍兵力相加，有掩蔽（市區、舊市區、山地）×2。\n'
    + '  攻方修正：裝甲打開闊地 ×1.5、裝甲打市區 ×0.5、輕裝單位在開闊地打含裝甲的守軍 ×0.5、隔河強渡 ×0.5、被壓制 ×0.5。守方被壓制 ×0.5。雙方修正相同。\n'
    + '  戰果表（依戰力比）：' + G.CRT.map(c => '≥' + c.min + ' ' + c.name + '（守方 -' + c.d + '、攻方 -' + c.a + (c.r ? '、守方後撤' : '') + '）').join('；') + '。六分之一機率升一級、六分之一機率降一級。舊市區在「逼退守軍」以下攻方多損失 1 點。\n'
    + '【火力】遠程火力：雙方每回合各 1 次，全圖都打得到，目標格兵力最高的單位損失 ' + G.FIRE_DMG + ' 點、整格被壓制。空中支援：紅軍整場 2 次、藍軍 1 次，損失 ' + G.AIR_DMG + ' 點，飛進對方防空範圍有一半機率被攔截。\n'
    + '【得分】紅軍累積 ' + (S ? S.vpGoal : G.VP_GOAL) + ' 分獲勝，' + G.TURNS + ' 回合未達則藍軍獲勝。每回合結束紅軍控制：' + G.VP_SITE.map(v => v[1] + ' +' + v[2]).join('、') + '；每個突破單位 +' + G.VP_EXIT + '；藍軍每炸一座橋 +' + G.VP_BLOW + '；殲滅藍軍單位 +' + G.VP_KILL + '、紅軍單位被殲滅 -' + G.VP_KILL + '。\n\n'
    + (st.hist.length ? st.hist.map(h => h.text).join('\n\n') : '（還沒有結算過任何回合）') + '\n';
}
function histHtml() { return '<div class="box histbox"><div class="sec">遊戲歷程紀錄（每回合的命令、算式與結果）</div><textarea id="histta" readonly>' + esc(histText()) + '</textarea><div class="hbtn">' + btn('histcopy', null, '複製全部') + btn('histsave', null, '下載文字檔') + btn('hist', null, '關閉', 'ghost') + '</div><div class="dim">把這份紀錄貼給 Claude 或同事，就能逐回合檢查規則有沒有照著算。</div></div>'; }
function histCopy() { const t = histText(), done = () => toast('已複製，可以直接貼上。'), fb = () => { const ta = $('#histta'); if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('請手動全選複製。'); } } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb(); }
function histSave() { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([histText()], { type: 'text/plain;charset=utf-8' })); a.download = '淡水河口紅藍對抗_歷程紀錄_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('如果沒有開始下載，請改用「複製全部」。'); } catch (e) { toast('這個環境不能下載，請改用「複製全部」。'); } }
function runTurn() {
  ['blue', 'red'].forEach(s => { if (st.ctl[s] === 'ai') st.O[s] = AI.plan(st.S, s); });
  const pre = histPre(st.O);
  st.before = st.S.units.filter(u => u.str > 0 && !u.off).map(u => ({ id: u.id, k: u.k }));
  st.lastO = st.O; st.lastTurn = st.S.turn;
  st.events = G.resolve(st.S, st.O); st.fxQueue = st.events.filter(e => e.fx).map(e => e.fx);
  histPost(pre);
  st.newCards = []; st.events.forEach(e => { if (e.card && !st.seen[e.card]) { st.seen[e.card] = 1; st.newCards.push(e.card); } });
  st.view = st.S.over ? 'over' : 'result'; st.sel = null; st.pend = null; st.hi = [];
  if (ONLINE) return;
  render();
}

// ---------- 下令 ----------
const myUnits = () => st.S.units.filter(u => u.side === st.side && u.str > 0 && !u.out);
const ord = () => st.O[st.side];
const supLeft = t => st.S.sup[st.side][t] - ord().support.filter(s => s.type === t).length;
function supTarget(k) {
  const S = st.S, o = ord(), t = st.pend.type, nm = { fire: '遠程火力', air: '空中支援' }[t];
  const es = G.unitsAt(S, k).filter(u => u.side !== st.side);
  if (!es.length) { toast('那一格沒有對方部隊，' + nm + '不會有效果。'); return; }
  if (t === 'air' && G.inAD(S, G.other(st.side), k)) toast('這一格在' + SIDE[G.other(st.side)] + '的防空範圍內：空中支援有一半機率被攔截、白白用掉一次。');
  o.support.push({ type: t, target: k }); st.pend = null; render();
}
// 照目前排好的命令，這回合結束時會站在 k 這一格的己方單位（不含 exceptId）
function plannedAt(k, exceptId) {
  const S = st.S, o = ord();
  return S.units.filter(u => u.side === st.side && u.str > 0 && !u.out && u.id !== exceptId).filter(u => {
    const x = o.units[u.id]; let end = u.off ? null : u.k;
    if (x && (x.type === 'move' || x.type === 'road' || x.type === 'attack') && x.path && x.path.length) end = x.path[x.path.length - 1];
    if (x && x.type === 'ford') { const l = LINKS[x.link]; end = l.a === u.k ? l.b : l.a; }
    if (x && x.type === 'land') end = x.target;
    return end === k; });
}
function fullMsg(k, id) { const p = plannedAt(k, id); if (p.length < G.STACK) return false; toast(G.hexName(k) + '這回合已經排了 ' + p.length + ' 個單位（' + p.map(u => u.label).join('、') + '），一格最多站 ' + G.STACK + ' 個。'); return true; }
// 下攻擊命令：打不到緊鄰的對手時，會先利用地形靠上去再打。站在關鍵地點上的單位，預設打完留在原地
function setAttack(u, k, op) {
  const all = (op || G.options(st.S, u)).atkAll[k] || [[]], path = all.find(p => !p.length || plannedAt(p[p.length - 1], u.id).length < G.STACK) || all[0], from = path.length ? path[path.length - 1] : u.k;       // 挑一個這回合還有空位的格子靠上去
  if (path.length && plannedAt(from, u.id).length >= G.STACK) toast('提醒：' + G.hexName(k) + '旁邊走得到的格子這回合都排滿了，' + u.label + '可能擠不進去、打不到。');
  ord().units[u.id] = { type: 'attack', target: k, path, hold: G.OBJ.some(x => x.k === from) && !G.OBJ.some(x => x.k === k) };
}
function onHex(k, uid) {
  if (st.view !== 'plan' || !k) { return; }
  const S = st.S, o = ord();
  if (st.pend && st.pend.kind === 'sup') { supTarget(k); return; }
  if (st.pend && st.pend.kind === 'land') {
    const u = S.units.find(x => x.id === st.pend.id);
    if (!G.options(S, u).land.includes(k)) { toast('這裡不能空降：要是開闊地、在藍軍防空範圍外，而且沒有對方部隊、還站得下。'); return; }
    if (Object.keys(o.units).filter(id => id !== u.id && o.units[id].type === 'land').length >= G.DROP_MAX) { toast('一回合最多空投 ' + G.DROP_MAX + ' 個單位，這回合的運輸機已經排滿了。'); return; }
    if (fullMsg(k, u.id)) return;
    o.units[u.id] = { type: 'land', target: k }; st.pend = null; st.sel = null; render(); return;
  }
  const mine = G.unitsAt(S, k).filter(u => u.side === st.side), sel = st.sel && S.units.find(x => x.id === st.sel);
  const tokenClick = uid && mine.some(u => u.id === uid);
  if (sel && !sel.off && k !== sel.k && !(tokenClick && plannedAt(k, sel.id).length >= G.STACK)) {
    const op = G.options(S, sel), f = op.ford.find(x => x.to === k);
    if (op.attack.includes(k)) { setAttack(sel, k, op); st.sel = null; render(); return; }
    if ((op.normal[k] || op.road[k]) && fullMsg(k, sel.id)) return;
    { const pa = plannedAt(k, sel.id); if ((op.normal[k] || op.road[k]) && pa.length) toast(sel.label + '會前往' + G.hexName(k) + '，和' + pa.map(u => u.label).join('、') + '會合。'); }
    if (op.normal[k]) { o.units[sel.id] = { type: 'move', path: op.normal[k] }; st.sel = null; render(); return; }
    if (op.road[k]) { o.units[sel.id] = { type: 'road', path: op.road[k] }; st.sel = null; render(); return; }
    if (f) { o.units[sel.id] = { type: 'ford', link: f.link }; st.sel = null; render(); return; }
  }
  if (mine.length) {
    if (tokenClick) st.sel = uid; else { const i = mine.findIndex(u => u.id === st.sel); st.sel = mine[(i + 1) % mine.length].id; }
    render(); return;
  }
  st.sel = null; render();
}
// 立體地圖上的點擊：可能同時點到幾個重疊的立牌，優先處理「選取中的棋子可以攻擊的對手」
function pick3(hits, hexK) {
  const S = st.S; if (st.view !== 'plan' || !S) return;
  const sel = !st.pend && st.sel && S.units.find(x => x.id === st.sel);
  if (sel && !sel.off) {
    const op = G.options(S, sel), t = hits.map(h => h.k).concat(hexK ? [hexK] : []).find(k => op.attack.includes(k));
    if (t) { onHex(t); return; }
    // 點到的地面那一格如果是這個棋子去得了的地方，就以那一格為準（別的棋子的牌子浮在半空，很容易擋到後面的格子）
    if (hexK && hexK !== sel.k && (op.normal[hexK] || op.road[hexK] || op.ford.some(f => f.to === hexK))) { onHex(hexK); return; }
  }
  if (st.pend) { const foe = hits.find(h => { const u = S.units.find(x => x.id === h.id); return u && u.side !== st.side; }); onHex(st.pend.kind === 'sup' ? (foe ? foe.k : (hexK || (hits[0] && hits[0].k))) : (hexK || (hits[0] && hits[0].k))); return; }
  if (hits.length) onHex(hits[0].k, hits[0].id); else onHex(hexK);
}
function act(a, arg) {
  const S = st.S, o = st.O && st.O[st.side];
  if (a === 'menu') { if (ONLINE) { location.href = location.pathname; return; } st.view = 'menu'; }
  else if (a.startsWith('h_') || a === 'unsend') { netAct(a, arg); return; }
  else if (a === 'start') { start({ pvb: { blue: 'human', red: 'ai' }, pvr: { blue: 'ai', red: 'human' }, hot: { blue: 'human', red: 'human' }, demo: { blue: 'ai', red: 'ai' } }[arg]); return; }
  else if (a === 'submit') { submit(); return; }
  else if (a === 'passok') { st.side = 'red'; st.view = 'plan'; }
  else if (a === 'next') { if (ONLINE) { netAct('h_next'); return; } if (st.S.over) st.view = 'over'; else { beginTurn(); return; } }
  else if (a === 'demo') { runTurn(); return; }
  else if (a === 'sel') { st.sel = arg; st.pend = null; const u = S.units.find(x => x.id === arg); if (u && u.off && st.view === 'plan') st.pend = { kind: 'land', id: arg }; }       // 場外的空降單位：一選就亮出可以空降的格子
  else if (a === 'hold') { delete o.units[st.sel]; if (st.pend && st.pend.kind === 'land') { st.pend = null; st.sel = null; } }
  else if (a === 'cancel') { delete o.units[arg]; if (st.pend && st.pend.kind === 'land' && st.pend.id === arg) { st.pend = null; st.sel = null; } }       // 清單上的「✕」：取消那個單位的命令
  else if (a === 'cancelAll') { o.units = {}; st.pend = null; st.sel = null; }
  else if (a === 'atk') { setAttack(S.units.find(x => x.id === st.sel), arg); st.sel = null; }
  else if (a === 'join') { const u = S.units.find(x => x.id === st.sel), op = G.options(S, u); if (fullMsg(arg, u.id)) return; if (op.normal[arg]) o.units[u.id] = { type: 'move', path: op.normal[arg] }; else if (op.road[arg]) o.units[u.id] = { type: 'road', path: op.road[arg] }; st.sel = null; }
  else if (a === 'adv') { const x = o.units[arg]; if (x && x.type === 'attack') x.hold = !x.hold; }
  else if (a === 'fordgo') { o.units[st.sel] = { type: 'ford', link: arg }; st.sel = null; }
  else if (a === 'eng') { const [t, link] = arg.split(':'); o.units[st.sel] = { type: t, link }; }
  else if (a === 'land') { st.pend = { kind: 'land', id: st.sel }; }
  else if (a === 'sup') { st.pend = (st.pend && st.pend.type === arg) ? null : { kind: 'sup', type: arg }; st.sel = null; }
  else if (a === 'unsup') { o.support.splice(+arg, 1); }
  else if (a === 'det') { const i = o.detonate.indexOf(arg); if (i >= 0) o.detonate.splice(i, 1); else o.detonate.push(arg); }
  else if (a === 'hi') { st.hi = st.events[+arg] ? st.events[+arg].hexes : []; drawMap(); return; }
  else if (a === 'mini') { st.miniOff = !st.miniOff; drawMap(); return; }
  else if (a === 'help') { st.help = !st.help; st.histOpen = false; }
  else if (a === 'hist') { st.histOpen = !st.histOpen; st.help = false; }
  else if (a === 'histcopy') { histCopy(); return; }
  else if (a === 'histsave') { histSave(); return; }
  else if (a === 'fs') { st.fs = Math.max(14, Math.min(26, st.fs + (+arg))); safeSet('ts_fs', st.fs); }
  else if (a === 'review') { st.view = 'over'; }
  else if (a === 'cam') { camAct(arg); return; }
  render();
}
// 動畫播放時，畫面上方顯示現在播到哪一段，讓人看得出「火力先打、部隊後動、最後才交戰」
let phaseI = null;
function phaseWatch() {
  const el = $('#phase'), txt = ['', '① 火力與空中支援：這時候雙方部隊都還在原地', '② 移動與空降：雙方部隊同時行動', '③ 交戰：靠上去的部隊開打'];
  clearInterval(phaseI);
  const tick = () => { const p = V3 ? V3.phase() : 0; el.textContent = txt[p]; el.className = p ? 'on p' + p : ''; if (!p) clearInterval(phaseI); };
  tick(); phaseI = setInterval(tick, 120);
}
let toastT = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 2600); }

// ---------- 地圖 ----------
// 每個單位有自己的代表色：命令的箭頭、終點的小牌子、右邊清單的色塊都用同一個顏色，才分得出誰要去哪裡
const UCOL = ['#ffb000', '#19d3ff', '#ff6ad5', '#ffffff', '#b594ff', '#ff8a3d', '#3df2c0', '#f5e663', '#c9d1d9', '#ff9ec4', '#8fd0ff', '#ffd9a0'];
const ucolor = u => UCOL[st.S.units.filter(x => x.side === u.side).findIndex(x => x.id === u.id) % UCOL.length];
const ushort = u => TYPES[u.type].ch + (u.label.match(/[一二三四五六]/) ? '一二三四五六'.indexOf(u.label.match(/[一二三四五六]/)[0]) + 1 : '');
// 沿路徑往側邊平移 off（同一條路上有好幾條箭頭時錯開），末端自己畫箭頭
function arrow(pts, cls, color, off) {
  off = off || 0; color = color || { move: '#00b86b', road: '#e0b000', atk: '#ff2a1f', ford: '#0d8fe0' }[cls];
  const P = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1; return [p[0] - dy / L * off, p[1] + dx / L * off]; });
  const n = P.length, e = P[n - 1], q = P[n - 2] || e, dx = e[0] - q[0], dy = e[1] - q[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hs = cls === 'atk' ? 26 : 20;
  const tip = [e[0], e[1]], base = [e[0] - ux * hs, e[1] - uy * hs]; P[n - 1] = [e[0] - ux * hs * 0.7, e[1] - uy * hs * 0.7];
  const line = P.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  return '<polyline class="arr cs" points="' + line + '" stroke="#0b1620" stroke-width="13" opacity=".55"/><polyline class="arr" points="' + line + '" stroke="' + color + '" stroke-width="' + (cls === 'atk' ? 9 : 7) + '"' + (cls === 'road' ? ' stroke-dasharray="14 8"' : cls === 'ford' ? ' stroke-dasharray="6 8"' : '') + '/>'
    + '<polygon points="' + [tip, [base[0] - uy * hs * 0.55, base[1] + ux * hs * 0.55], [base[0] + uy * hs * 0.55, base[1] - ux * hs * 0.55]].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + color + '" stroke="' + (cls === 'atk' ? '#ff2a1f' : '#0b1620') + '" stroke-width="' + (cls === 'atk' ? 5 : 2.5) + '"/>';
}
// 小牌子：寫著單位簡稱（步1、戰2），放在它這回合的終點
function chip(x, y, u, color, mark) { const t = ushort(u) + (mark || ''), w = 22 + t.length * 21; return '<g class="chipm"><rect x="' + (x - w / 2) + '" y="' + (y - 15) + '" width="' + w + '" height="30" rx="8" fill="#0b1620" stroke="' + color + '" stroke-width="4"/><text x="' + x + '" y="' + (y + 8) + '" fill="' + color + '">' + t + '</text></g>'; }
function orderMarks(O, side, S, fromPos) {
  let s = '', top = '';
  const pos = u => fromPos && fromPos[u.id] ? fromPos[u.id] : u.k, focus = !fromPos && st.sel ? st.sel : null;
  const ids = Object.keys(O.units).filter(id => S.units.some(x => x.id === id));
  ids.forEach((id, n) => {
    const o = O.units[id], u = S.units.find(x => x.id === id), from = pos(u), col = ucolor(u), off = ((n % 3) - 1) * 9, on = focus === id, dim = focus && !on;
    let a = '';
    if ((o.type === 'move' || o.type === 'road') && from) a = arrow([ctr(from)].concat(o.path.map(ctr)), o.type === 'road' ? 'road' : 'move', col, off);
    if (o.type === 'attack' && from) { const p = (o.path || []).map(ctr), end = o.path && o.path.length ? o.path[o.path.length - 1] : from; if (p.length) a += arrow([ctr(from)].concat(p), 'move', col, off); a += arrow([ctr(end), ctr(o.target)], 'atk', col, off); }
    if (o.type === 'ford' && from) { const l = LINKS[o.link]; a = arrow([ctr(from), ctr(l.a === from ? l.b : l.a)], 'ford', col, off); }
    if (o.type === 'land') { const [x, y] = ctr(o.target); a = arrow([[x - 70, y - 120], [x, y]], 'ford', col) + '<text class="tag" x="' + (x - 70) + '" y="' + (y - 126) + '">空降</text>'; }
    if (['block', 'clear', 'prime'].includes(o.type) && from) { const [x, y] = ctr(from); a = '<text class="tag" x="' + x + '" y="' + (y + 46) + '">' + { block: '設阻絕', clear: '撤阻絕', prime: '備爆破' }[o.type] + '</text>'; }
    if (on) top += '<g class="rt on">' + a + '</g>';       // 選中的單位：路線加粗、畫在最上層
    else s += '<g class="rt" opacity="' + (dim ? 0.22 : 0.6) + '">' + a + '</g>';
  });
  s += top;
  O.support.forEach(p => { const [x, y] = ctr(p.target); const c = { fire: ['火', '#ff7a1a'], air: ['空', '#b455e0'] }[p.type]; if (!c) return;
    s += '<g class="supm"><circle cx="' + x + '" cy="' + y + '" r="40" fill="none" stroke="' + c[1] + '" stroke-width="5" stroke-dasharray="10 7"/><circle cx="' + (x + 30) + '" cy="' + (y - 30) + '" r="15" fill="' + c[1] + '"/><text x="' + (x + 30) + '" y="' + (y - 24) + '">' + c[0] + '</text></g>'; });
  return s;
}
function hexAt(px, py) {
  let best = null, bd = MAP.hexS * MAP.hexS;
  for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; const k = G.K(h.c, h.r), c = ctr(k), d = (c[0] - px) * (c[0] - px) + (c[1] - py) * (c[1] - py); if (d < bd) { bd = d; best = k; } }
  return best;
}
// 預定位置：照目前的命令，會換位置的己方單位這回合結束時站在哪一格。地圖上在那一格畫一個半透明的「影子棋子」
function ghostList() {
  if (st.view !== 'plan' || !st.O) return [];
  const S = st.S, o = ord(), by = {}, out = [];
  for (const u of S.units) { const x = o.units[u.id]; if (!x || u.side !== st.side || u.str <= 0 || u.out) continue;
    let end = null;
    if (['move', 'road', 'attack'].includes(x.type) && x.path && x.path.length) end = x.path[x.path.length - 1];
    else if (x.type === 'ford') { const l = LINKS[x.link]; end = l.a === u.k ? l.b : l.a; } else if (x.type === 'land') end = x.target;
    if (end && end !== u.k) (by[end] = by[end] || []).push({ u, atk: x.type === 'attack' }); }
  for (const k of Object.keys(by)) by[k].forEach((g, i) => { const c = ctr(k); out.push({ id: g.u.id, k, side: g.u.side, text: ushort(g.u), color: ucolor(g.u), atk: g.atk, sel: st.sel === g.u.id, slot: i, n: by[k].length, px: c[0], py: c[1] }); });
  return out;
}
function unitSlots() {
  const S = st.S, plan = st.view === 'plan', out = [], by = {};
  const sel = plan && !st.pend && st.sel && S.units.find(x => x.id === st.sel), tg = sel && !sel.off ? G.options(S, sel).attack : [];
  for (const u of S.units) { if (u.str > 0 && !u.off && !u.out) (by[u.k] = by[u.k] || []).push(u); }
  const atkN = {}; if (plan && st.O) Object.values(ord().units).forEach(x => { if (x.type === 'attack') atkN[x.target] = (atkN[x.target] || 0) + 1; });       // 每一格這回合被幾個己方單位攻擊
  // 剛結算完的那一次重畫：附上這回合走過的路，讓立體地圖上的棋子沿路移動過去，而不是瞬間換位置
  const moving = !!st.fxQueue && st.lastO, was = {}; (st.before || []).forEach(b => { was[b.id] = b.k; });
  const via = u => { if (!moving || !was[u.id] || was[u.id] === u.k) return null; const o = (st.lastO[u.side] || { units: {} }).units[u.id], p = o && o.path ? o.path : []; const i = p.indexOf(u.k); return (i >= 0 ? p.slice(0, i) : []).map(ctr); };
  for (const k of Object.keys(by)) by[k].forEach((u, i) => { const c = ctr(k), T = TYPES[u.type];
    out.push({ via: via(u), id: u.id, k, side: u.side, type: u.type, ch: T.ch, str: u.str, max: T.str, exposed: u.exposed, sel: st.sel === u.id, has: !!(plan && u.side === st.side && ord().units[u.id]), slot: i, n: by[k].length, px: c[0], py: c[1], tgt: u.side !== st.side && tg.includes(k), atkN: u.side !== st.side ? (atkN[k] || 0) : 0 }); });
  return out;
}
// 地圖各圖層。平面模式全部畫；立體模式只拿格子、道路、箭頭這些貼到地形上
function mapLayers(flat) {
  const S = st.S;
  let s = '<defs>' + ['move:#00b86b', 'road:#e0b000', 'atk:#ff2a1f', 'ford:#0d8fe0'].map(x => { const [n, c] = x.split(':'); return '<marker id="ah-' + n + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + c + '"/></marker>'; }).join('')
    + '<pattern id="pt-town" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#e4dfd6"/><rect x="2" y="2" width="9" height="9" fill="#6b6661"/><rect x="13" y="2" width="9" height="6" fill="#8d8781"/><rect x="2" y="13" width="6" height="9" fill="#8d8781"/><rect x="10" y="13" width="12" height="9" fill="#57534f"/></pattern>'
    + '<pattern id="pt-city" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#cfc6b8"/><rect x="1" y="1" width="6" height="6" fill="#4f4a45"/><rect x="9" y="1" width="6" height="6" fill="#6a625b"/><rect x="1" y="9" width="6" height="6" fill="#6a625b"/><rect x="9" y="9" width="6" height="6" fill="#3f3b37"/></pattern>'
    + '<pattern id="pt-port" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#cfe0f2"/><rect width="6" height="14" fill="#5d8fc9"/></pattern><pattern id="pt-exit" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="#ff2a1f" fill-opacity=".16"/><rect width="7" height="18" fill="#ff2a1f" fill-opacity=".5"/></pattern></defs>';
  if (flat) s += '<image href="' + MAP.img + '" x="0" y="0" width="' + MAP.imgW + '" height="' + MAP.imgH + '"/>';
  const plan = st.view === 'plan', sel = plan && st.sel && S.units.find(x => x.id === st.sel);
  const op = sel ? G.options(S, sel) : null, landing = plan && st.pend && st.pend.kind === 'land' && sel ? G.options(S, sel).land : null;
  const sup = plan && st.pend && st.pend.kind === 'sup' ? st.pend.type : null;
  let top = '';
  if (!flat) for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; s += '<polygon class="hxc" points="' + hexPts(G.K(h.c, h.r)) + '"/>'; }       // 立體地圖：白色格線底下先墊一道深色，淺色的市區地面上才看得見
  for (const h of MAP.hexes) {
    const k = G.K(h.c, h.r); if (h.t === 'water') continue;
    let cls = flat ? 'hx t-' + h.t : 'hx d3' + (h.t === 'void' ? ' t-void' : ''), on = false;
    if (op && !sel.off && !st.pend) { if (op.attack.includes(k)) cls += ' o-atk'; else if (k !== sel.k && op.normal[k]) cls += ' o-move'; else if (k !== sel.k && op.road[k]) cls += ' o-road'; else if (op.ford.some(f => f.to === k)) cls += ' o-ford'; on = cls.includes(' o-'); }
    if (landing && landing.includes(k)) { cls += ' o-ford'; on = true; }
    if (sup && h.t !== 'void') {
      const es = G.unitsAt(S, k).filter(u => u.side !== st.side);
      if (es.length) { cls += ' o-tgt' + (sup === 'air' && G.inAD(S, G.other(st.side), k) ? ' o-ad' : ''); on = true; }
    }
    if (st.hi.includes(k)) { cls += ' hi'; on = true; }
    const p = '<polygon class="' + cls + '" points="' + hexPts(k) + '"/>'; if (on) top += p; else s += p;
  }
  for (const r of MAP.roadlines) { const pts = r.pts.map(p => p.join(',')).join(' '); s += r.cls === 'exp' ? '<polyline class="rdc exp" points="' + pts + '"/><polyline class="rd exp" points="' + pts + '"/><polyline class="rdm" points="' + pts + '"/>' : '<polyline class="rdc" points="' + pts + '"/><polyline class="rd" points="' + pts + '"/>'; }
  { const t = MAP.tunnel; s += '<line class="tun0" x1="' + t.a[0] + '" y1="' + t.a[1] + '" x2="' + t.b[0] + '" y2="' + t.b[1] + '"/><line class="tun" x1="' + t.a[0] + '" y1="' + t.a[1] + '" x2="' + t.b[0] + '" y2="' + t.b[1] + '"/>'; }
  s += top;
  for (const l of Object.values(LINKS)) {
    const a = ctr(l.a), b = ctr(l.b), L = S.links[l.id], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (l.type === 'ford') { s += '<line class="fordl" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>' + (flat ? '<text class="lk ford" x="' + mx + '" y="' + (my - 8) + '">渡河點</text>' : ''); continue; }
    if (l.type === 'tunnel') { if (flat) s += '<text class="lk ' + L.state + '" x="' + mx + '" y="' + (my - 14) + '">' + l.name + (L.state === 'blocked' ? '（阻絕）' : '') + '</text>'; continue; }
    if (flat || l.type !== 'bridge') s += '<line class="lk-case" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/><line class="lk-' + L.state + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
    const label = l.name + (L.state === 'blocked' ? '（阻絕）' : L.state === 'blown' ? '（已炸毀）' : (L.primed ? '（已備爆破）' : ''));
    if (flat) s += '<text class="lk ' + L.state + (L.primed ? ' primed' : '') + '" x="' + mx + '" y="' + (my - 14) + '">' + label + '</text>';
  }
  if (flat) { const [x, y] = ctr(SITE.port); s += '<text class="anchor" x="' + x + '" y="' + (y + 16) + '">⚓</text>'; }
  for (const o of OBJ) { const vs = G.VP_SITE.find(v => v[0] === o.k); if (!vs) continue; const [x, y] = ctr(o.k), t = '每回合 +' + vs[2];
    s += '<g class="obj c-' + S.control[o.k] + '"><rect x="' + (x - 30) + '" y="' + (y - 53) + '" width="60" height="22" rx="6"/><text x="' + x + '" y="' + (y - 36) + '">' + t + '</text></g>'; }
  if (flat) for (const h of MAP.hexes) { if (!h.name || h.t === 'water') continue; const [x, y] = ctr(G.K(h.c, h.r)); s += '<text class="pn" x="' + x + '" y="' + (y + 49) + '">' + esc(h.name) + '</text>'; }
  for (const e of G.EXITS) { const [x, y] = ctr(e); s += '<polygon class="exhx" points="' + hexPts(e) + '"/><polygon class="exhx2" points="' + hexPts(e) + '"/>' + (flat ? '<text class="pn exit" x="' + x + '" y="' + (y - 34) + '">突破口 ➜ 往台北</text>' : '<text class="exw" x="' + x + '" y="' + (y + 46) + '">突破口</text>'); }       // 突破口：紅軍單位走到這一格就算往台北突破
  if (plan) s += orderMarks(ord(), st.side, S);
  if ((st.view === 'result' || st.view === 'over' || st.view === 'host') && st.lastO && !(st.view === 'host' && net.phase === 'plan')) { const fp = {}; (st.before || []).forEach(b => { fp[b.id] = b.k; }); s += '<g class="past">' + orderMarks(st.lastO.blue, 'blue', S, fp) + orderMarks(st.lastO.red, 'red', S, fp) + '</g>'; }
  if (!flat) return s;
  for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; const k = G.K(h.c, h.r); s += '<polygon class="hit" data-k="' + k + '" points="' + hexPts(k) + '"/>'; }
  for (const u of unitSlots()) {
    const x = u.px + (u.slot - (u.n - 1) / 2) * 46, sc = u.n > 1 ? 0.8 : 1;
    if (u.sel) s += '<circle class="selhalo" cx="' + x.toFixed(1) + '" cy="' + u.py.toFixed(1) + '" r="50"/>';
    s += '<g class="u ' + u.side + (u.sel ? ' sel' : '') + (u.has ? ' has' : '') + (u.tgt ? ' tgt' : '') + '" data-u="' + u.id + '" data-k="' + u.k + '" transform="translate(' + x.toFixed(1) + ',' + u.py.toFixed(1) + ') scale(' + sc + ')">';
    if (u.exposed) s += '<circle class="exp" r="37"/>';
    s += '<rect x="-27" y="-27" width="54" height="54" rx="9"/><text class="ch" y="5">' + u.ch + '</text>';
    for (let i = 0; i < u.max; i++) s += '<circle class="pip' + (i < u.str ? '' : ' off') + '" cx="' + (-((u.max - 1) * 6) + i * 12) + '" cy="19" r="4.2"/>';
    if (u.exposed) s += '<g class="etag"><rect x="-22" y="-44" width="44" height="18" rx="5"/><text y="-30">暴露</text></g>';
    if (u.atkN) s += '<g class="atkn"><rect x="8" y="-40" width="44" height="24" rx="12"/><text x="30" y="-22">攻×' + u.atkN + '</text></g>';
    s += '</g>';
  }
  for (const g of ghostList()) { const x = g.px + (g.slot - (g.n - 1) / 2) * 50;
    if (g.sel) s += '<polygon class="selhex" points="' + hexPts(g.k) + '"/>';
    s += '<g class="ghostu ' + g.side + (g.sel ? ' sel' : '') + '" transform="translate(' + x.toFixed(1) + ',' + (g.py + 30).toFixed(1) + ')"><rect x="-23" y="-17" width="46" height="34" rx="8" stroke="' + g.color + '"/><text y="8">' + g.text + '</text>' + (g.atk ? '<circle class="ga" cx="23" cy="-17" r="10"/><text class="gat" x="23" y="-12">攻</text>' : '') + '</g>'; }
  return s;
}
// 小地圖（立體地圖右上角）：整個戰場的俯視簡圖。紅藍圓點是部隊，空心圓是己方這回合的目的地，紅叉是攻擊目標；點小地圖可以把鏡頭移過去
function miniMap(use3) {
  const el = $('#minimap'), S = st.S; if (!use3 || !S) { el.style.display = 'none'; return; }
  el.style.display = ''; el.classList.toggle('off', !!st.miniOff);
  let s = '<image href="' + MAP.img + '" x="0" y="0" width="' + MAP.imgW + '" height="' + MAP.imgH + '" opacity=".92"/>';
  for (const e of G.EXITS) s += '<polygon points="' + hexPts(e) + '" fill="#ff2a1f" fill-opacity=".45" stroke="#fff" stroke-width="8"/>';
  for (const v of G.VP_SITE) { const [x, y] = ctr(v[0]), c = S.control[v[0]]; s += '<rect x="' + (x - 30) + '" y="' + (y - 30) + '" width="60" height="60" transform="rotate(45 ' + x + ' ' + y + ')" fill="' + (c === 'red' ? '#e23a33' : c === 'blue' ? '#2f78d6' : '#cfd6dc') + '" stroke="#fff" stroke-width="8"/>'; }
  const plan = st.view === 'plan' && st.O, o = plan ? ord() : null, pos = {};
  for (const u of unitSlots()) pos[u.id] = [u.px + (u.slot - (u.n - 1) / 2) * 46, u.py, u];
  if (o) for (const g of ghostList()) { const p = pos[g.id], x = g.px + (g.slot - (g.n - 1) / 2) * 46, from = p || [x - 90, g.py - 150];
    s += '<line x1="' + from[0] + '" y1="' + from[1] + '" x2="' + x + '" y2="' + g.py + '" stroke="#fff" stroke-width="' + (g.sel ? 13 : 7) + '" stroke-dasharray="20 12" opacity="' + (g.sel ? 1 : 0.8) + '"/><circle cx="' + x + '" cy="' + g.py + '" r="26" fill="none" stroke="' + (g.side === 'red' ? '#ff5a50' : '#5aa2ff') + '" stroke-width="11"/><circle cx="' + x + '" cy="' + g.py + '" r="31" fill="none" stroke="#fff" stroke-width="4"/>'; }
  if (o) { const seen = {}; for (const id of Object.keys(o.units)) { const x = o.units[id]; if (x.type !== 'attack' || seen[x.target]) continue; seen[x.target] = 1; const [cx, cy] = ctr(x.target); s += '<path d="M' + (cx - 44) + ' ' + (cy - 44) + 'L' + (cx + 44) + ' ' + (cy + 44) + 'M' + (cx + 44) + ' ' + (cy - 44) + 'L' + (cx - 44) + ' ' + (cy + 44) + '" stroke="#fff" stroke-width="22" stroke-linecap="round"/><path d="M' + (cx - 44) + ' ' + (cy - 44) + 'L' + (cx + 44) + ' ' + (cy + 44) + 'M' + (cx + 44) + ' ' + (cy - 44) + 'L' + (cx - 44) + ' ' + (cy + 44) + '" stroke="#ff2a1f" stroke-width="12" stroke-linecap="round"/>'; }
    for (const p of o.support) { const [cx, cy] = ctr(p.target); s += '<circle cx="' + cx + '" cy="' + cy + '" r="50" fill="none" stroke="' + (p.type === 'fire' ? '#ff9a1f' : '#c06cf0') + '" stroke-width="12" stroke-dasharray="16 10"/>'; } }
  for (const id of Object.keys(pos)) { const [x, y, u] = pos[id]; s += '<circle cx="' + x + '" cy="' + y + '" r="' + (u.sel ? 34 : 27) + '" fill="' + (u.side === 'red' ? '#e23a33' : '#2f78d6') + '" stroke="' + (u.sel ? '#ffe14d' : '#fff') + '" stroke-width="' + (u.sel ? 13 : 7) + '"/>'; }
  s += '<g id="minicam"><circle r="70" fill="none" stroke="#ffe14d" stroke-width="9"/><path d="M-100 0H-40M40 0H100M0 -100V-40M0 40V100" stroke="#ffe14d" stroke-width="9"/></g>';
  $('#minisvg').innerHTML = s; miniCam();
}
function miniCam() { const m = $('#minicam'); if (!m || !V3 || !V3.getView) return; const c = V3.getView(); m.setAttribute('transform', 'translate(' + (c.tx * 100).toFixed(0) + ',' + (c.tz * 100).toFixed(0) + ')'); m.style.display = c.tx < -0.5 || c.tz < -0.5 || c.tx * 100 > MAP.imgW + 50 || c.tz * 100 > MAP.imgH + 50 ? 'none' : ''; }
let V3 = null, v3tried = false;
function drawMap() {
  const S = st.S, svg = $('#map'), wrap = $('#mapwrap');
  if (!S) { svg.innerHTML = ''; $('#minimap').style.display = 'none'; return; }
  if (st.v3d && !v3tried) { v3tried = true; try { V3 = window.make3D($('#gl'), MAP, { onPick: pick3, hexAt, onCam: miniCam }); } catch (e) { V3 = null; } if (!V3) st.v3d = false; }
  const use3 = st.v3d && !!V3; wrap.classList.toggle('m3d', use3); miniMap(use3);
  $('#mapctl').innerHTML = (V3 ? btn('cam', 'mode', use3 ? '改成平面' : '改成立體') : '') + (use3 ? btn('cam', 'l', '⟲') + btn('cam', 'r', '⟳') + btn('cam', 'up', '俯') + btn('cam', 'down', '仰') + btn('cam', 'in', '＋') + btn('cam', 'out', '－') + btn('cam', 'reset', '回正') + btn('cam', 'skip', '略過動畫') : '');
  $('#maptip').textContent = use3 ? '拖曳：旋轉　滾輪或兩指：縮放　右鍵或兩指拖曳：平移' : '';
  $('#maptip').style.display = use3 ? '' : 'none';
  $('#maplegend').innerHTML = (use3 ? '' : '<span><i class="lt"></i>市區</span><span><i class="lc"></i>舊市區</span><span><i class="lp"></i>港區</span>') + '<span><i class="lr"></i>道路</span><span><i class="lu"></i>隧道</span><span><i class="lf"></i>渡河點</span>';
  if (use3) {
    V3.setOverlay('<svg xmlns="http://www.w3.org/2000/svg" width="' + MAP.imgW + '" height="' + MAP.imgH + '" viewBox="0 0 ' + MAP.imgW + ' ' + MAP.imgH + '"><style>' + window.MAPCSS + '</style>' + mapLayers(false) + '</svg>');
    const ph = st.fxQueue ? V3.play(st.fxQueue) : null;       // 先排動畫（回傳火力階段多長），棋子等火力打完才開始移動
    V3.setUnits(unitSlots(), !!st.fxQueue, ph ? ph.fireEnd : 0); V3.setGhosts(ghostList()); V3.setLinks(S.links);
    { let fc = null;       // 選中的單位：把它本身、目的地、攻擊目標交給立體畫面特別標出來
      if (st.sel && st.view === 'plan' && st.O) { const u = S.units.find(x => x.id === st.sel), g = ghostList().find(x => x.id === st.sel), x = ord().units[st.sel];
        if (u) fc = { id: u.off ? null : u.id, to: g ? [g.px / 100, g.py / 100] : null, atk: x && x.type === 'attack' ? ctr(x.target).map(v => v / 100) : null }; }
      V3.setFocus(fc); }
    const seenN = {}, lb = MAP.hexes.filter(h => h.name && h.t !== 'water' && !seenN[h.name] && (seenN[h.name] = 1)).map(h => { const c = ctr(G.K(h.c, h.r)); return { text: h.name, x: c[0], y: c[1] }; });
    for (const e of G.EXITS) { const c = ctr(e); lb.push({ text: '突破口 ➜ 往台北（每個單位 +' + G.VP_EXIT + ' 分）', x: c[0], y: c[1] - 70, big: true, dark: true, color: '#ffd0d0', up: 0.95 }); }
    lb.push({ text: '台61線', x: MAP.roadlines[0].pts[20][0], y: MAP.roadlines[0].pts[20][1] - 40, color: '#7a4a00' });
    for (const l of Object.values(LINKS)) { const a = ctr(l.a), b = ctr(l.b), L = S.links[l.id];
      if (l.type === 'ford') lb.push({ text: '渡河點', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 40, color: '#0b4f86' });
      else lb.push({ text: l.name + (L.state === 'blocked' ? '（阻絕）' : L.state === 'blown' ? '（已炸毀）' : (L.primed ? '（已備爆破）' : '')), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 42 - (l.id === 'tamkang' ? 30 : 0), big: true, dark: true, color: L.state === 'blown' ? '#ff8a80' : (L.state === 'blocked' ? '#ffb347' : (L.primed ? '#ffd866' : '#ffffff')), up: l.id === 'tamkang' ? 1.25 : (l.type === 'bridge' ? 0.55 : 0.3) }); }
    // 戰場外的地名（只是讓人認得出方位）
    for (const [t, e, n] of [['台北市區', 303700, 2772600], ['士林', 302954, 2776181], ['天母', 303449, 2778620], ['社子島', 299419, 2777497], ['新莊', 295410, 2769840], ['板橋', 296730, 2767408], ['基隆河', 301100, 2775500], ['淡水河', 299900, 2773600]]) lb.push({ text: t, x: (e - MAP.geo.e0) / MAP.geo.mpp, y: (MAP.geo.n1 - n) / MAP.geo.mpp, color: /河$/.test(t) ? '#0b4f86' : '#3a4650' });
    for (const [t, e, n, up] of [['總統府', 301655, 2770306, 1.02], ['中正紀念堂', 302666, 2769711, 0.86], ['龍山寺', 300445, 2769991, 0.48], ['北門', 301591, 2771169, 0.44], ['台北車站', 302166, 2771172, 0.62], ['圓山大飯店', 303081, 2774576, 0.46], ['國父紀念館', 305050, 2770400, 0.52], ['台北101', 305500, 2769600, 1.5]]) lb.push({ text: t, x: (e - MAP.geo.e0) / MAP.geo.mpp, y: (MAP.geo.n1 - n) / MAP.geo.mpp, small: true, color: '#5a2a10', up, dz: 0 });       // 名字浮在地標正上方       // 小地標的名字
    V3.setLabels(lb); V3.resize();
    st.fxQueue = null; if (ph) phaseWatch();
  } else { svg.innerHTML = mapLayers(true); st.fxQueue = null; }
}
function camAct(a) {
  if (a === 'mode') { st.v3d = !st.v3d; safeSet('ts_3d', st.v3d ? '1' : '0'); drawMap(); return; }
  if (!V3) return;
  if (a === 'l') V3.turn(-Math.PI / 6); else if (a === 'r') V3.turn(Math.PI / 6); else if (a === 'in') V3.zoom(0.8); else if (a === 'out') V3.zoom(1.25);
  else if (a === 'up') V3.tilt(-0.15); else if (a === 'down') V3.tilt(0.15); else if (a === 'reset') V3.reset(); else if (a === 'skip') V3.skip();
}

// ---------- 右側面板 ----------
const btn = (a, arg, label, cls, dis) => '<button class="' + (cls || '') + '" data-a="' + a + '"' + (arg !== undefined && arg !== null ? ' data-arg="' + esc(arg) + '"' : '') + (dis ? ' disabled' : '') + '>' + label + '</button>';
function scoreBox() {
  const S = st.S, dot = k => '<i class="cdot c-' + S.control[k] + '"></i>', pct = Math.max(0, Math.min(100, S.vp / S.vpGoal * 100));
  const last = S.vpHist.length ? S.vpHist[S.vpHist.length - 1] : null;
  return '<div class="score"><div class="row"><b>第 ' + Math.min(S.turn, G.TURNS) + ' / ' + G.TURNS + ' 回合</b><span class="dim">紅軍戰果 <b class="vpn">' + S.vp + '</b> / ' + S.vpGoal + ' 分</span></div>'
    + '<div class="vpbar"><i style="width:' + pct.toFixed(1) + '%"></i></div>'
    + '<div class="dim">紅軍累積到 ' + S.vpGoal + ' 分就獲勝；撐過 ' + G.TURNS + ' 回合還沒到，藍軍獲勝。' + (last ? '上回合 ' + (last.got >= 0 ? '+' : '') + last.got + ' 分。' : '') + '</div>'
    + '<div class="goal">每回合結束，紅軍控制的據點得分：</div>'
    + '<div class="vps">' + G.VP_SITE.map(v => '<span>' + dot(v[0]) + v[1] + ' <b>+' + v[2] + '</b></span>').join('') + '</div>'
    + '<div class="dim">往台北突破每個單位 +' + G.VP_EXIT + '；藍軍每炸一座橋，紅軍 +' + G.VP_BLOW + '；每殲滅對方一個單位 ±' + G.VP_KILL + '。</div></div>';
}
// 某一格上的對方部隊名稱（例如「藍軍機步營」）
const foes = (S, u, k) => { const es = G.unitsAt(S, k).filter(e => e.side !== u.side); return es.length ? SIDE[es[0].side] + es.map(e => e.label).join('、') : '對方部隊'; };
// 右邊清單用的任務短句
function mission(S, u, o) {
  if (!o) return u.off ? '場外待命' : '固守 ' + G.hexName(u.k);
  const end = o.path && o.path.length ? o.path[o.path.length - 1] : null;
  if (o.type === 'attack') return '攻擊 ' + G.hexName(o.target) + '的' + foes(S, u, o.target) + (o.hold ? '（打完不前進）' : '');
  if (o.type === 'move') return '前往 ' + G.hexName(end);
  if (o.type === 'road') return '前往 ' + G.hexName(end) + '（走大路）';
  if (o.type === 'ford') { const l = LINKS[o.link]; return '強渡到 ' + G.hexName(l.a === u.k ? l.b : l.a); }
  if (o.type === 'land') return '空降 ' + G.hexName(o.target);
  return ({ block: '設阻絕：', clear: '撤阻絕：', prime: '準備爆破：' })[o.type] + LINKS[o.link].name;
}
function orderText(S, u, o) {
  if (!o) return '原地固守';
  if (o.type === 'move') return '移動到' + G.hexName(o.path[o.path.length - 1]);
  if (o.type === 'road') return '走大路趕到' + G.hexName(o.path[o.path.length - 1]);
  if (o.type === 'attack') return (o.path && o.path.length ? '先推進到' + G.hexName(o.path[o.path.length - 1]) + '，再' : '') + '攻擊' + G.hexName(o.target) + '的' + foes(S, u, o.target) + '（' + (o.hold ? '打完留在原地' : '打贏就前進占領') + '）';
  if (o.type === 'ford') return '從' + LINKS[o.link].name + '渡河';
  if (o.type === 'land') return '空降到' + G.hexName(o.target);
  return { block: '設置阻絕：', clear: '撤除阻絕：', prime: '準備爆破：' }[o.type] + LINKS[o.link].name;
}
// 這回合已經排好的攻擊：每一處的戰力比預估，讓玩家知道夠不夠、還缺什麼
function oddsBox() {
  const S = st.S, o = ord(), ts = [...new Set(Object.values(o.units).filter(x => x.type === 'attack').map(x => x.target))]; if (!ts.length) return '';
  let s = '<div class="box odds"><b>這回合的攻擊預估</b>';
  for (const t of ts) { const e = G.estimate(S, o, st.side, t); if (!e) continue;
    const tip = e.ratio >= 4 ? '可望一舉擊潰守軍。' : e.ratio >= 2 ? '可望逼退守軍並占領。' : e.ratio >= 1 ? '只能互有損失，要 2 比 1 才能逼退：再加一個單位' + (e.sup ? '。' : '，或先用火力壓制（守方戰力會減半）。') : '戰力不足，硬打會吃虧：多集中幾個單位' + (e.sup ? '。' : '，並先用火力壓制。');
    s += '<div class="od od' + e.idx + '"><div>打<b>' + G.hexName(t) + '</b>：' + e.n + ' 個單位，攻方戰力 ' + (Math.round(e.A * 10) / 10) + '、守方戰力 ' + (Math.round(e.D * 10) / 10) + '（' + e.text + '）</div><div class="dim">預估「' + e.name + '」。' + tip + (e.why.length ? '（' + e.why.join('、') + '）' : '') + '</div></div>'; }
  return s + '<div class="dim">實際結果還要看對方這回合的移動與火力，並有小幅運氣成分。</div></div>';
}
function planPanel() {
  const S = st.S, o = ord(), side = st.side;
  let s = '<div class="who ' + side + '">' + SIDE[side] + '下令' + (st.ctl[other(side)] === 'human' ? '（請不要讓對方看到）' : '') + '</div>' + scoreBox();
  const sel = st.sel && S.units.find(x => x.id === st.sel);
  if (st.pend) {
    s += '<div class="box hint">' + (st.pend.kind === 'land' ? '請在地圖上點選空降地點（藍色的格子）：只能落在開闊地、藍軍防空範圍外，一回合最多空投 ' + G.DROP_MAX + ' 個單位。' : '請在地圖上點選「' + { fire: '遠程火力', air: '空中支援' }[st.pend.type] + '」的目標格。亮起來的格子都打得到：那一格兵力最高的單位損失 ' + (st.pend.type === 'fire' ? G.FIRE_DMG : G.AIR_DMG) + ' 點，整格被壓制。' + (st.pend.type === 'air' ? '紫色虛線框的格子在對方防空範圍內（' + (st.side === 'red' ? '淡水、關渡大橋東端' : '灘頭、紅軍占領的台北港') + ' 3 格內），有一半機率被攔截。' : '')) + '</div>';
    if (st.pend.kind === 'land') s += btn('hold', null, '取消空降，留在場外待命', 'ghost');
  } else if (sel) {
    const T = TYPES[sel.type], op = G.options(S, sel);
    s += '<div class="box unit ' + side + '"><div class="un">' + esc(sel.label) + '</div><div class="ud">攻擊力 ' + (sel.str < T.str ? '<b class="warn">' + (Math.round(T.atk * sel.str / T.str * 10) / 10) + '</b>（滿編 ' + T.atk + '）' : T.atk) + '　兵力 ' + sel.str + ' / ' + T.str + '　移動 ' + T.mp + '（大路 ' + T.road + ' 格）' + (sel.exposed ? '　<span class="warn">已暴露：' + esc(sel.why) + '</span>' : '') + '</div>';
    s += '<div class="cur">目前命令：' + orderText(S, sel, o.units[sel.id]) + '</div>';
    if (o.units[sel.id]) s += btn('hold', null, '✕ 取消這個單位的命令', 'cancelb');
    if (!sel.off) {
      s += '<div class="legend"><span><i class="lg move"></i>一般移動（慢，哪裡都能走）</span><span><i class="lg road"></i>走大路（快，只能沿道路）</span><span><i class="lg atk"></i>攻擊</span></div>';
      op.eng.forEach(e => { s += btn('eng', e.act + ':' + e.link, { block: '設置阻絕', clear: '撤除阻絕', prime: '準備爆破' }[e.act] + '：' + LINKS[e.link].name); });
      op.attack.forEach(k => { s += btn('atk', k, '攻擊 → ' + G.hexName(k) + '（' + G.unitsAt(S, k).map(e => e.label).join('、') + '）' + (op.atkPath[k].length ? '<small>先靠上去，同一回合就打</small>' : ''), 'atkb'); });
      // 會合：這回合走得到、已經有一個自己人的格子
      Object.keys(Object.assign({}, op.road, op.normal)).filter(k => k !== sel.k && plannedAt(k, sel.id).length === 1).forEach(k => {
        s += btn('join', k, '會合 → ' + G.hexName(k) + '（和' + plannedAt(k, sel.id).map(e => e.label).join('、') + '同一格）' + (op.normal[k] ? '' : '<small>走大路</small>'), 'joinb'); });
      op.ford.forEach(f => { if (!op.attack.includes(f.to)) s += btn('fordgo', f.link, '渡河 → ' + G.hexName(f.to), 'fordb'); });
    }
    const cur = o.units[sel.id]; if (cur && cur.type === 'attack') s += btn('adv', sel.id, cur.hold ? '目前：打完留在原地（按一下改成前進占領）' : '目前：打贏就前進占領（按一下改成留在原地）', 'ghost');
    s += '</div>';
  } else s += '<div class="box hint">點自己的棋子，再點地圖上亮起來的格子下命令：紅色的對手可以直接下令攻擊（還沒貼上去的會先靠過去再打）。沒下命令的棋子會原地固守。一格可以站兩個單位。</div>';
  s += oddsBox();
  // 棋子清單
  s += '<div class="sec ulh"><span>部隊（已下命令的右邊有 ✕ 可以取消）</span>' + (Object.keys(o.units).length ? btn('cancelAll', null, '全部取消', 'x') : '') + '</div><div class="ulist">';
  for (const u of myUnits()) s += '<div class="urow"><button style="box-shadow:inset .4rem 0 0 ' + ucolor(u) + '" class="ui ' + (st.sel === u.id ? 'on' : '') + (o.units[u.id] ? ' has' : '') + '" data-a="sel" data-arg="' + u.id + '"><b>' + TYPES[u.type].ch + '</b><span class="un">' + esc(u.label) + '<small class="' + (o.units[u.id] ? 'ms' : 'ms idle') + '">' + mission(S, u, o.units[u.id]) + '</small></span></button>' + (o.units[u.id] ? btn('cancel', u.id, '✕', 'ux') : '') + '</div>';
  s += '</div>';
  // 支援
  s += '<div class="sec">支援</div><div class="sups">';
  [['fire', '遠程火力'], ['air', '空中支援']].forEach(([t, n]) => { s += btn('sup', t, n + '<small>' + (t === 'fire' ? '每回合都有，這回合還能用 ' : '整場剩 ') + supLeft(t) + ' 次</small>', 'supb ' + t + (st.pend && st.pend.type === t ? ' on' : ''), supLeft(t) <= 0); });
  s += '</div>';
  o.support.forEach((p, i) => { s += '<div class="chip">' + { fire: '火力', air: '空中支援' }[p.type] + ' → ' + G.hexName(p.target) + btn('unsup', i, '取消', 'x') + '</div>'; });
  if (side === 'blue') for (const id of ['tamkang', 'guandu']) { const L = S.links[id]; if (L.primed && L.state !== 'blown') s += btn('det', id, (o.detonate.includes(id) ? '✔ 這回合引爆' : '引爆') + LINKS[id].name, 'det' + (o.detonate.includes(id) ? ' on' : '')); }
  if (ONLINE && net.deadline) s += '<div class="cd">剩下 <b id="cd">' + fmt(remain()) + '</b></div>';
  s += btn('submit', null, '命令下完了，送出', 'primary ' + side);
  return s;
}
function cardHtml(key) { const c = CARDS[key]; return '<div class="card"><div class="ct">概念卡｜' + c[0] + '</div><div>' + c[1] + '</div>' + (c[2] ? '<div class="src">' + c[2] + '</div>' : '') + '</div>'; }
function resultPanel() {
  const S = st.S; let s = '<div class="who res">第 ' + st.lastTurn + ' 回合結算</div>' + scoreBox();
  st.newCards.forEach(k => { s += cardHtml(k); });
  s += '<div class="evs">';
  if (!st.events.length) s += '<div class="ev">這回合雙方都沒有接觸。</div>';
  st.events.forEach((e, i) => { if (e.k === 'moved') return; s += '<div class="ev k-' + e.k + '" data-a="hi" data-arg="' + i + '">' + esc(e.text) + (e.calc ? '<small class="calc">算式：' + esc(e.calc) + '</small>' : '') + '</div>'; });
  s += '</div><div class="dim">點一則紀錄，地圖上會標出位置。</div>';
  if (ONLINE && net.role !== 'ref') s += '<div class="box hint">等待老師進入下一回合。</div>';
  else s += btn('next', null, S.over ? '看戰後檢討' : '下一回合', 'primary');
  return s;
}
function reviewPanel() {
  const S = st.S, R = S.stats, w = S.over.winner;
  let s = '<div class="who ' + w + '">' + SIDE[w] + (S.over.level || '獲勝') + '</div><div class="box">' + esc(S.over.why) + '</div>';
  s += '<div class="sec">戰果是怎麼累積的</div><table class="vpt"><tr><th>回合</th><th>這回合</th><th>累計</th><th>來源</th></tr>' + S.vpHist.map(h => '<tr><td>' + h.turn + '</td><td>' + (h.got >= 0 ? '+' : '') + h.got + '</td><td>' + h.vp + '</td><td>' + h.parts.map(p => esc(p[0]) + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join('、') + '</td></tr>').join('') + '</table>';
  s += '<div class="sec">戰後檢討：四個面向</div>';
  const held = OBJ.filter(o => S.control[o.k] === 'red');
  s += '<div class="rv"><b>土地</b>' + (held.length ? '紅軍最後控制：' + held.map(o => o.name).join('、') + '。' : '紅軍沒有控制任何關鍵地點。') + '</div>';
  const tl = OBJ.filter(o => R.objTurn[o.k]).sort((a, b) => R.objTurn[a.k] - R.objTurn[b.k]).map(o => '第 ' + R.objTurn[o.k] + ' 回合 ' + o.name).join('、');
  s += '<div class="rv"><b>時間</b>這一局打了 ' + S.over.turn + ' 回合。' + (tl ? '紅軍占領順序：' + tl + '。' : '') + '</div>';
  s += '<div class="rv"><b>損失</b>紅軍損失 ' + R.loss.red + ' 點兵力，藍軍損失 ' + R.loss.blue + ' 點兵力。</div>';
  const bl = R.blown.map(b => '第 ' + b.turn + ' 回合炸毀' + LINKS[b.id].name).join('、');
  s += '<div class="rv"><b>代價</b>' + (bl ? '藍軍' + bl + '，擋住了對方，也斷了自己增援的路，每座橋還讓紅軍多了 ' + G.VP_BLOW + ' 分。' : '兩座橋都沒有炸。') + '</div>';
  s += '<div class="sec">想一想</div><ol class="qs"><li>藍軍把預備隊壓在台北港死守，和留在後方等對方深入再逆襲，哪一種比較划算？先讓出去的土地，政治上承受得起嗎？</li><li>橋應該什麼時候炸？太早和太晚，各自的代價是什麼？</li><li>紅軍走大路搶時間，和利用地形慢慢推進，這一局哪一種比較划算？為什麼？</li></ol>';
  s += '<div class="dim">這是為教學設計的假想情境，雙方是不具名的紅軍與藍軍；海上、空中、後勤與民間的因素都沒有模擬。</div>';
  if (!ONLINE) s += btn('menu', null, '回到主選單', 'primary');
  else if (net.role === 'ref') s += btn('h_lobby', null, '再開一局', 'primary');
  return s;
}
function menuHtml() {
  return '<div class="menu"><h1>淡水河口：紅藍對抗</h1><p class="sub">十回合的兵棋推演體驗｜紅軍已經上岸，藍軍要守住河口</p>'
    + '<div class="mrow">' + btn('start', 'pvb', '<b>一個人玩：我當藍軍</b><small>守方｜電腦當紅軍</small>', 'm blue') + btn('start', 'pvr', '<b>一個人玩：我當紅軍</b><small>攻方｜電腦當藍軍</small>', 'm red') + '</div>'
    + '<div class="mrow">' + btn('start', 'hot', '<b>兩組對抗（同一台裝置輪流）</b><small>藍軍先下令，再換紅軍，同時結算</small>', 'm') + btn('start', 'demo', '<b>看電腦示範一局</b><small>雙方都由電腦下令</small>', 'm') + '</div>'
    + '<div class="mrow">' + (window.FIREBASE_CONFIG || Q.get('be') === 'local' ? btn('h_open', null, '<b>連線對抗：老師開房間</b><small>紅藍兩組各用一台裝置，掃 QR 碼加入</small>', 'm host') : '<div class="dim">連線對抗（兩組各用一台裝置）要從正式網址開啟才能使用。</div>') + '</div>'
    + '<div class="rules"><h3>三條規則</h3><ol><li><b>先壓制，再集中兵力突擊。</b>打同一格的部隊合併計算戰力比；被火力壓制的守軍戰力減半，2 比 1 以上就能把守軍逼退並占領。</li><li><b>兵力就是攻擊力。</b>單位損失多少兵力，攻擊力就等比例下降；殘破的部隊留在後面守據點，換完整的上去打。</li><li><b>地形是守方的朋友。</b>市區、舊市區、山地的守軍防禦加倍，裝甲攻進市區攻擊力減半；能繞就繞，不能繞就先壓制再打。</li></ol>'
    + '<h3>怎麼分勝負</h3><p>看<b>紅軍的戰果分數</b>。紅軍在 10 回合內累積到 ' + G.VP_GOAL + ' 分就獲勝；沒有達到，藍軍獲勝（分數越低，藍軍贏得越漂亮）。</p><ol><li><b>據點：</b>每回合結束時，紅軍控制台北港得 2 分、淡江大橋南端 1 分、淡江大橋北端 2 分、關渡大橋東端 2 分。</li><li><b>突破：</b>紅軍每有一個單位從「往台北」的出口離開，得 ' + G.VP_EXIT + ' 分。</li><li><b>炸橋的代價：</b>藍軍每炸一座橋，紅軍得 ' + G.VP_BLOW + ' 分。</li><li><b>殲滅：</b>每消滅對方一個單位，對自己有利 ' + G.VP_KILL + ' 分。</li></ol><p>所以紅軍光占著港口不動不會贏，藍軍光靠炸橋或放棄部隊也守不住。</p>'
    + '<h3>為什麼是這裡</h3><p>以前從河口南岸進台北，要穿過五股、新莊、三重的密集市區才到得了橋，一路被城鎮拖住。淡江大橋接通之後，拿下台北港的一方可以沿台61線直接過河，從淡水、關渡這條城鎮少得多的路往台北去。所以港口、台61線和淡江大橋，是這一局雙方都要搶的三樣東西；守方什麼時候設阻絕、什麼時候炸橋，是最難的決定。</p></div>'
    + '<p class="dim">這是為教學設計的假想情境，雙方是不具名的紅軍與藍軍。</p></div>';
}
function render() {
  document.documentElement.style.fontSize = st.fs + 'px';
  const app = $('#app'); app.className = 'v-' + st.view + (st.view === 'host' && net.phase === 'lobby' ? ' v-lobbybig' : '');
  $('#menu').innerHTML = st.view === 'menu' ? menuHtml() : '';
  $('#pass').innerHTML = st.view === 'pass' ? '<div class="passbox"><h2>藍軍已經下完命令</h2><p>請把裝置交給紅軍。</p>' + btn('passok', null, '我是紅軍，開始下令', 'primary red') + '</div>' : '';
  let p = '';
  if (st.view === 'plan') p = planPanel();
  else if (st.view === 'result') p = resultPanel();
  else if (st.view === 'over') p = reviewPanel() + (st.events.length ? btn('next', null, '', 'hidden') : '');
  else if (st.view === 'demo') p = '<div class="who res">電腦示範</div>' + scoreBox() + '<div class="box hint">雙方都由電腦下令。按下面的按鈕看下一回合。</div>' + btn('demo', null, '結算這一回合', 'primary');
  if (st.view === 'pass') p = '<div class="who red">等待紅軍</div>';
  if (st.view === 'host') p = hostPanel();
  if (st.view === 'lobby') p = '<div class="who ' + net.role + '">' + SIDE[net.role] + '｜房間 ' + net.room + '</div><div class="box hint">已經加入，等待老師開始。</div>';
  if (st.view === 'wait') p = '<div class="who ' + net.role + '">' + SIDE[net.role] + '命令已送出</div>' + scoreBox() + '<div class="box hint">等待對方下完命令，老師那邊會一起結算。</div>' + (net.deadline ? '<div class="cd">剩下 <b id="cd">' + fmt(remain()) + '</b></div>' : '') + btn('unsend', null, '還想修改命令', 'ghost');
  $('#panel').innerHTML = (st.view === 'menu' ? '' : '<div class="top">' + (ONLINE ? '<span class="room">' + (net.role === 'ref' ? '老師' : SIDE[net.role]) + '｜' + net.room + '</span>' : btn('menu', null, '主選單', 'ghost sm')) + btn('help', null, '怎麼玩', 'ghost sm') + btn('hist', null, '歷程紀錄', 'ghost sm') + '<span class="fsb">字 ' + btn('fs', -2, '－', 'ghost sm') + btn('fs', 2, '＋', 'ghost sm') + '</span></div>') + (st.help ? helpHtml() : '') + (st.histOpen ? histHtml() : '') + p;
  if (st.view !== 'menu') drawMap();
}
function helpHtml() {
  return '<div class="box help"><b>怎麼下命令</b><ul>'
    + '<li>點自己的棋子，地圖會亮起可以下令的格子：綠色是一般移動（慢，哪裡都能走），黃色是走大路（快，只能沿道路），紅色是可以攻擊的對手。</li>'
    + '<li><b>攻擊：</b>直接點紅色的對手，或按右邊的「攻擊 →」按鈕。對手不在旁邊也沒關係，部隊會先靠上去，同一回合就打。</li>'
    + '<li><b>集中兵力：</b>好幾個單位打同一格會合併計算。右邊的「這回合的攻擊預估」會告訴你戰力比夠不夠。</li>'
    + '<li><b>戰力比：</b>攻方攻擊力總和 ÷ 守方兵力總和。不到 1 比 1 攻方吃虧；1 比 1 互有損失；2 比 1 以上守方被逼退；3 比 1 以上攻方不再有損失；4 比 1 以上守方被擊潰。守軍被趕走後，攻方會直接前進占領。</li>'
    + '<li><b>會合：</b>一格可以站兩個單位。選了棋子之後，點另一個自己人所在、亮起來的格子，或按右邊的「會合 →」按鈕。兩個單位也可以同一回合走到同一個空格。</li>'
    + '<li><b>火力：</b>遠程火力每回合都能用一次，空中支援整場次數有限，雙方都打得到全圖。只要那一格有對方部隊：兵力最高的單位損失 ' + G.FIRE_DMG + ' 點（空中支援 ' + G.AIR_DMG + ' 點），整格被壓制（攻防減半、最多走一格）。不看掩蔽，雙方算法相同。</li>'
    + '<li><b>攻擊力看兵力：</b>攻擊力＝兵種攻擊力 × 剩餘兵力 ÷ 滿編兵力。戰車營滿編是 4，剩 2 點兵力就只有 2。</li>'
    + '<li><b>工兵連：</b>在橋頭兩格內可以設阻絕、撤阻絕（藍軍還能準備炸橋）；站在渡河點任何一端時，己方的戰車等單位才能從那裡過河。橋被炸了，就靠工兵把戰車送過去。</li>'
    + '<li><b>掩蔽：</b>市區、舊市區、山地的守軍防禦加倍（港區沒有掩蔽）。</li>'
    + '<li><b>裝甲與步兵：</b>戰車、重裝營打開闊地是一倍半，打市區只剩一半。步兵、空降、守備營、工兵在開闊地打裝甲單位只剩一半，在市區和山地不打折。機步營不受這條影響。</li>'
    + '<li><b>一回合的先後順序：</b>雙方同時下令，結算時固定是 ① 火力與空中支援（這時候所有部隊都還在原地，所以火力不會打到空地）→ ② 移動與空降 → ③ 交戰。動畫也照這個順序播，畫面上方會寫現在是哪一段。</li>'
    + '<li><b>想跑不是免費的：</b>被攻擊的那一格，如果守軍這回合撤走，會被追擊：每個撤走的單位損失 1 點兵力，那一格由攻方占領。</li>'
    + '<li><b>看得出誰要去哪：</b>右邊清單每個單位底下都寫著它這回合的任務。下了移動命令的單位，地圖上會在目的地多一個半透明的「影子棋子」（寫著「戰1」「步2」這種簡稱，要攻擊的右上角有紅色的「攻」），兩個單位去同一格就並排兩個影子。點清單或棋子，那個單位的路線會加粗、其他變淡。</li>'
    + '<li>車輛（戰車、機步、重裝）走得比步兵快：一般移動 3 點移動力、走大路 6 格；步兵是 2 點、4 格。進市區或山地要花 2 點。走進緊鄰對方的格子就必須停下。</li>'
    + '<li>南邊的五股、蘆洲、三重是「舊市區」：走大路一格算兩格，攻方沒能擊退守軍時會多損失一點兵力。</li>'
    + '<li>炸橋要兩步：藍軍工兵先在橋頭兩格內花一回合「準備爆破」，之後的回合才能下令引爆；對方只要占住任一端橋頭就炸不了。工兵也能設阻絕、撤阻絕。</li>'
    + '<li><b>空降：</b>紅軍有三個空降營和一個空降輕裝甲營。只能落在開闊地、藍軍防空範圍（淡水與關渡東端 3 格內）之外，一回合最多空投 ' + G.DROP_MAX + ' 個單位；落地當回合會暴露、不能攻擊。</li>'
    + '<li>藍軍的預備隊（機步二營、戰車二營）在第 2 回合抵達關渡大橋東端一帶。</li>'
    + '<li>棋子牌子下方的圓點是兵力，歸零就退出。</li>'
    + '<li>雙方下完命令後同時結算：引爆 → 火力 → 移動 → 交戰（含後撤與前進）→ 工兵作業。</li></ul></div>'
    + (window.MODEL_CREDITS ? '<div class="box help"><b>立體模型出處</b><div class="dim">' + window.MODEL_CREDITS.map(c => '「' + c[0] + '」，作者 ' + c[1] + '（' + c[2] + '）').join('；') + '。取自 Sketchfab，已縮減並改色。</div></div>' : '');
}
st.miniOff = window.innerWidth < 760;       // 小螢幕預設先收起小地圖
document.getElementById('minisvg').addEventListener('click', e => { if (!V3) return; const r = e.currentTarget.getBoundingClientRect(); V3.view({ tx: (e.clientX - r.left) / r.width * MAP.imgW / 100, tz: (e.clientY - r.top) / r.height * MAP.imgH / 100 }); e.stopPropagation(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { act(b.dataset.a, b.dataset.arg); return; }
  const u = e.target.closest('.u'); if (u) { onHex(u.dataset.k, u.dataset.u); return; }
  const h = e.target.closest('.hit'); if (h) onHex(h.dataset.k);
});

// ---------- 連線對抗 ----------
function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
function remain() { return net.deadline ? (net.deadline - Date.now()) / 1000 : 0; }
function setNet(t) { net.status = t; const e = $('#netst'); if (e) e.textContent = t; }
async function makeBackend() {
  const pre = 'hong/TS1_' + net.room + '/';
  const parse = v => { if (v == null) return null; try { return JSON.parse(v); } catch (e) { return null; } };
  const cfg = Q.get('be') === 'local' ? null : window.FIREBASE_CONFIG;
  if (cfg) {
    try {
      const fb = 'https://www.gstatic.com/firebasejs/10.12.2/';
      const { initializeApp } = await import(fb + 'firebase-app.js');
      const { getDatabase, ref, onValue, set } = await import(fb + 'firebase-database.js');
      const db = getDatabase(initializeApp(cfg));
      onValue(ref(db, '.info/connected'), x => setNet(x.val() ? '已連線' : '連線中，請稍候…'));
      const R = q => ref(db, pre + q);
      return { set: (q, v) => set(R(q), v == null ? null : JSON.stringify(v)).catch(e => setNet('連線錯誤：' + e.message)),
        on: (q, cb) => onValue(R(q), x => cb(parse(x.val())), e => setNet('連線錯誤：' + e.message)) };
    } catch (e) { setNet('無法載入連線程式，改用本機測試模式'); }
  } else setNet('本機測試模式（只有同一台電腦的分頁能互通）');
  const subs = {};
  window.addEventListener('storage', e => { if (e.key && e.key.startsWith(pre)) (subs[e.key.slice(pre.length)] || []).forEach(cb => cb(parse(e.newValue))); });
  return {
    set: (q, v) => { try { if (v == null) localStorage.removeItem(pre + q); else localStorage.setItem(pre + q, JSON.stringify(v)); } catch (e) { /* 忽略 */ } const c = v == null ? null : JSON.parse(JSON.stringify(v)); (subs[q] || []).forEach(cb => cb(c)); },
    on: (q, cb) => { (subs[q] = subs[q] || []).push(cb); let v = null; try { v = parse(localStorage.getItem(pre + q)); } catch (e) { /* 忽略 */ } setTimeout(() => cb(v), 0); } };
}
function cleanOrders(o) {
  const O = G.emptyOrders(); if (!o || typeof o !== 'object') return O;
  if (o.units && typeof o.units === 'object') O.units = o.units;
  if (Array.isArray(o.support)) O.support = o.support.filter(x => x && typeof x.target === 'string');
  if (Array.isArray(o.detonate)) O.detonate = o.detonate.filter(x => typeof x === 'string');
  return O;
}
function hostPublish() {
  net.seq++;
  const plan = net.phase === 'plan';
  net.be.set('pub', { seq: net.seq, gid: net.gid, phase: net.phase, secs: net.secs, ai: net.ai, remain: plan && net.deadline ? Math.max(0, Math.round(remain())) : 0,
    S: net.phase === 'lobby' ? null : Object.assign({}, st.S, { ai: {} }), events: plan ? [] : st.events, lastO: plan ? null : st.lastO, before: st.before || [], lastTurn: st.lastTurn || 0 });
}
function hostPlan() {
  net.phase = 'plan'; net.ord = { blue: null, red: null }; net.be.set('ord/blue', null); net.be.set('ord/red', null);
  net.deadline = net.secs ? Date.now() + net.secs * 1000 : 0; st.hi = []; st.newCards = [];
  hostPublish(); st.view = 'host'; render();
}
function hostResolve() {
  if (net.phase !== 'plan') return;
  st.ctl = { blue: net.ai === 'blue' ? 'ai' : 'human', red: net.ai === 'red' ? 'ai' : 'human' };
  st.O = { blue: cleanOrders(net.ord.blue && net.ord.blue.O), red: cleanOrders(net.ord.red && net.ord.red.O) };
  try { runTurn(); } catch (e) { st.O = { blue: G.emptyOrders(), red: G.emptyOrders() }; toast('有一份命令格式錯誤，已略過。'); runTurn(); }
  net.phase = st.S.over ? 'over' : 'result'; net.deadline = 0; st.view = 'host'; hostPublish(); render();
}
function hostCheck() {
  if (net.phase !== 'plan') return;
  const need = ['blue', 'red'].filter(x => x !== net.ai);
  if (need.every(x => net.ord[x] && net.ord[x].done)) hostResolve();
}
function netSubmit(done) {
  net.be.set('ord/' + net.role, { gid: net.pub.gid, turn: st.S.turn, done, O: st.O[net.role] });
  net.sent = done; st.sel = null; st.pend = null; st.view = done ? 'wait' : 'plan'; render();
}
function netAct(a, arg) {
  if (a === 'h_open') { const r = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); location.href = location.pathname + '?role=ref&room=' + r + (Q.get('be') === 'local' ? '&be=local' : ''); return; }
  if (a === 'unsend') { netSubmit(false); return; }
  if (net.role !== 'ref') return;
  if (a === 'h_secs') { net.secs = +arg; }
  else if (a === 'h_ai') { net.ai = arg; }
  else if (a === 'h_start') { st.S = G.newState((Math.random() * 1e9) | 0); net.gid = Date.now(); st.hist = []; st.events = []; st.lastO = null; st.before = []; st.seen = {}; net.showQr = false; hostPlan(); return; }
  else if (a === 'h_now') { hostResolve(); return; }
  else if (a === 'h_next') { if (net.phase === 'result') hostPlan(); return; }
  else if (a === 'h_lobby') { net.phase = 'lobby'; st.S = G.newState(1); st.events = []; st.lastO = null; hostPublish(); }
  else if (a === 'h_qr') { net.showQr = !net.showQr; }
  render();
}
function qrImg(url) { try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); } catch (e) { return '<div class="dim">（QR 碼元件沒有載入，請用下面的連結）</div>'; } }
function hostPanel() {
  const S = st.S, base = location.origin + location.pathname;
  const link = r => base + '?role=' + r + '&room=' + net.room + (Q.get('be') === 'local' ? '&be=local' : '');
  const qr = () => '<div class="qrs">' + ['blue', 'red'].map(r => '<div class="qr ' + r + '"><b>' + SIDE[r] + '掃這裡</b>' + qrImg(link(r)) + '<a href="' + link(r) + '" target="_blank" rel="noopener">開啟' + SIDE[r] + '頁面</a></div>').join('') + '</div>';
  let s = '<div class="who res">老師主控台｜房間 ' + net.room + '</div><div class="dim" id="netst">' + esc(net.status) + '</div>';
  if (net.phase === 'lobby') {
    s += qr() + '<div class="sec">每回合下令時間</div><div class="opts">' + [[0, '不限時'], [90, '90 秒'], [120, '2 分鐘'], [180, '3 分鐘']].map(([v, n]) => btn('h_secs', v, n, net.secs === v ? 'on' : '')).join('') + '</div>';
    s += '<div class="sec">誰來下令</div><div class="opts">' + [['', '兩組學生對抗'], ['red', '電腦當紅軍'], ['blue', '電腦當藍軍']].map(([v, n]) => btn('h_ai', v, n, net.ai === v ? 'on' : '')).join('') + '</div>';
    return s + btn('h_start', null, '兩組都準備好了，開始', 'primary');
  }
  if (net.phase === 'plan') {
    s += scoreBox() + (net.deadline ? '<div class="cd big">剩下 <b id="cd">' + fmt(remain()) + '</b></div>' : '');
    s += '<div class="stat">' + ['blue', 'red'].map(r => '<div class="sd ' + r + '">' + SIDE[r] + '<b>' + (net.ai === r ? '電腦' : (net.ord[r] && net.ord[r].done ? '已送出 ✔' : '下令中…')) + '</b></div>').join('') + '</div>';
    s += '<div class="box hint">兩組都送出後會自動結算；時間到也會結算（沒下命令的棋子原地固守）。</div>' + btn('h_now', null, '不等了，現在結算', 'primary');
    s += btn('h_qr', null, net.showQr ? '收起 QR 碼' : '顯示 QR 碼（有人要重新加入）', 'ghost') + (net.showQr ? qr() : '');
    return s;
  }
  if (net.phase === 'over') return s + reviewPanel();
  return s + resultPanel();
}
async function netInit() {
  net.be = await makeBackend();
  if (net.role === 'ref') {
    st.S = G.newState(1); st.view = 'host'; let first = true;
    net.be.on('pub', v => {
      if (!first) return; first = false;
      if (v && v.S && v.phase !== 'lobby') {       // 重新整理頁面後，接回進行中的那一局
        st.S = v.S; net.gid = v.gid; net.seq = v.seq; net.phase = v.phase; net.secs = v.secs; net.ai = v.ai || '';
        st.events = v.events || []; st.lastO = v.lastO; st.before = v.before || []; st.lastTurn = v.lastTurn; if (st.lastO && st.events.length && st.S) { if (st.lastTurn <= 1) st.hist = st.hist.filter(h => h.turn < 1); histPost({ turn: st.lastTurn, units: '（連線端沒有這一段）', red: histOrders(st.S, st.lastO, 'red'), blue: histOrders(st.S, st.lastO, 'blue') }); } net.showQr = false;
        net.deadline = v.phase === 'plan' && v.secs ? Date.now() + Math.max(15, v.remain) * 1000 : 0;
      }
      render();
    });
    ['blue', 'red'].forEach(r => net.be.on('ord/' + r, v => { net.ord[r] = v && v.gid === net.gid && st.S && v.turn === st.S.turn ? v : null; hostCheck(); if (net.phase === 'plan') render(); }));
  } else {
    st.view = 'lobby';
    net.be.on('pub', v => {
      if (!v || !v.S) { net.pub = null; st.S = null; st.view = 'lobby'; render(); return; }
      const fresh = !net.pub || net.pub.gid !== v.gid || net.pub.S.turn !== v.S.turn || net.pub.phase !== v.phase;
      if (!net.pub || net.pub.gid !== v.gid) st.seen = {};
      net.pub = v; st.S = v.S; net.secs = v.secs;
      if (v.phase === 'plan') {
        if (fresh) { st.O = { blue: G.emptyOrders(), red: G.emptyOrders() }; st.side = net.role; st.sel = null; st.pend = null; st.hi = []; net.sent = false; st.view = 'plan'; net.deadline = v.secs ? Date.now() + v.remain * 1000 : 0; }
      } else {
        st.events = v.events || []; st.lastO = v.lastO; st.before = v.before || []; st.lastTurn = v.lastTurn; if (st.lastO && st.events.length && st.S) { if (st.lastTurn <= 1) st.hist = st.hist.filter(h => h.turn < 1); histPost({ turn: st.lastTurn, units: '（連線端沒有這一段）', red: histOrders(st.S, st.lastO, 'red'), blue: histOrders(st.S, st.lastO, 'blue') }); } st.side = net.role;
        if (fresh) { st.newCards = []; st.events.forEach(e => { if (e.card && !st.seen[e.card]) { st.seen[e.card] = 1; st.newCards.push(e.card); } }); st.hi = []; st.fxQueue = st.events.filter(e => e.fx).map(e => e.fx); }
        st.view = v.phase === 'over' ? 'over' : 'result'; net.deadline = 0;
      }
      render();
    });
    net.be.on('clock', c => { if (c && net.pub && c.seq === net.pub.seq && net.secs && st.view !== 'result') net.deadline = Date.now() + c.remain * 1000; });
  }
  let n = 0;
  setInterval(() => {
    n++; const e = $('#cd'); if (e) { const r = remain(); e.textContent = fmt(r); e.parentNode.classList.toggle('low', r < 20); }
    if (net.role === 'ref' && net.phase === 'plan' && net.deadline) {
      if (n % 5 === 0) net.be.set('clock', { seq: net.seq, remain: Math.max(0, Math.round(remain())) });
      if (Date.now() > net.deadline + 2500) hostResolve();
    }
    if (net.role !== 'ref' && st.view === 'plan' && net.deadline && Date.now() > net.deadline) { toast('時間到，命令已自動送出。'); netSubmit(true); }
  }, 1000);
  render();
}
window.TS = { st, G, AI, start, act, onHex, net, view: o => V3 && V3.view(o), fx: q => V3 && V3.play(q), fxBusy: () => !!(V3 && V3.busy()), screenOf: k => V3 && V3.screenOf(k), demo: (a, b, c, d) => V3 && V3.demo(a, b, c, d) };
if (ONLINE) netInit(); else render();
})();
