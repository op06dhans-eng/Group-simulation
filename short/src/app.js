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
  exposed: ['火力對雙方一視同仁', '遠程火力每次固定讓那一格的每個單位各損失 1 點，空中支援 2 點，整格被壓制。不看有沒有掩蔽、是誰的部隊，雙方算法完全一樣。'],
  suppress: ['壓制', '被火力命中的那一格，所有部隊這一回合都抬不起頭：攻擊和防禦的戰力都只剩一半、最多只能移動一格。火力最大的用處不是殺傷，而是讓對方還不了手。擠在同一格的部隊會一起被壓制。', '畢德爾《軍事力量》第三章：壓制火力；薩賓《模擬戰爭》第六章：密集的部隊更怕砲火'],
  assault: ['先壓制，再突擊', '這次攻擊打在被壓制的對手身上，守方戰力只剩一半，戰力比一下子翻倍。火力和突擊在同一回合配合，就是「兵種協同」。', '畢德爾《軍事力量》第三章：兵種協同'],
  odds: ['看戰力比，不是看誰先開槍', '打同一格的部隊會合併計算：攻方攻擊力加起來，除以守方兵力加起來。不到 0.5 比 1，完全打不動，只有攻方損失；0.5 到 1 比 1 是「強攻消耗」，守方損失 1 點、攻方損失 2 點，兵力不夠也能硬磨，但要用二換一的代價；1 比 1 互有損失；2 比 1 以上，守方被逼退；3 比 1 以上攻方不再有損失；4 比 1 以上，守方被擊潰。所以要集中兵力打一點；真的非拿下不可的地方，也可以不惜代價一回合接一回合磨。', '薩賓《模擬戰爭》第六章、第十章：戰力比與戰鬥結果表'],
  meet: ['互相攻擊合併成一場', '雙方同一回合互相下令攻擊對方時，不會各打各的，而是所有參與的部隊合併成一場交戰：攻擊戰力比較高的一方算進攻；另一方原本要出擊的部隊全部改成迎戰，兵力一起算進守方。因為它們正要出擊、離開了陣地，這一回合沒有掩蔽加成。想進攻之前，先看看對方是不是也準備打過來。', ''],
  disengage: ['脫離接觸的代價', '回合開始時已經和對方相鄰（接敵）、又正要被攻擊的部隊，如果選擇這回合撤走，會在撤離途中被追擊：每個撤走的單位損失 1 點兵力，原本那一格也會被攻方占領。還沒接敵的部隊提早撤走則不受追擊，攻方撲空、占領那一格。想走可以，但要早點走，別等對方貼上來。', '薩賓《模擬戰爭》第五、六章：控制區與脫離接觸'],
  retreat: ['被逼退', '戰力比夠高時，守方除了損失兵力還得往後退一格。無路可退的部隊會多損失一點兵力，所以別把自己擠到河邊或被包圍。', '薩賓《模擬戰爭》第六章：後撤是地面戰鬥最常見的結果'],
  advance: ['乘勝前進', '守軍被趕走或被擊潰後，攻擊力最強的攻方單位會直接占領那一格，不用再等一回合。想留在原地（例如守著港口不離開），下令時可以改成「打完留在原地」。', '薩賓《模擬戰爭》第六章：戰鬥後前進'],
  contest: ['占住，不等於能用', '港口要能卸貨，周圍必須安全。只要港口 2 格內還有藍軍，紅軍占著港口也不計入回合數。紅軍得把周邊的藍軍趕走；藍軍則要想辦法留在港口附近牽制，躲在八里市區這類有掩蔽的地方最耐打。'],
  vp: ['戰果分數', '勝負不是看最後一刻誰站在哪裡，而是看整場下來累積了多少。紅軍每回合結束時，手上的據點各自得分：台北港 2 分、淡江大橋南端 1 分、兩座橋的北岸橋頭各 2 分；往台北突破、殲滅對方也有分。光守著港口不動，分數不夠；藍軍什麼都不做或只會炸橋，也擋不住分數累積。', '薩賓《模擬戰爭》第八章：以逐回合累計的勝利分數取代「最後占領某地」的單一條件'],
  drop: ['空降', '空降部隊可以越過河和防線，落在任何沒有對方部隊的陸地格（突破口除外），一回合最多空投 2 個單位，落地當回合不能攻擊。空降營是輕裝步兵，在開闊地打不動裝甲；空降輕裝甲營可以，但兵力薄。空降適合搶沒人守的據點、斷後路；站上突破口不算突破分，突破要靠地面部隊打通。'],
  armor: ['裝甲與步兵', '戰車和重裝營打開闊地的目標，攻擊力是一倍半；打市區只剩一半。反過來，步兵、空降、守備營和工兵在開闊地打裝甲單位，攻擊力只剩一半；但在市區、山地裡，步兵打裝甲不打折。所以裝甲要走開闊地和大路集中突擊，步兵要把裝甲拖進城鎮打。', '畢德爾《軍事力量》第三章：兵種協同；薩賓《模擬戰爭》第十章「地獄之門」：戰車在開闊地戰力加倍'],
  march: ['駐地出動', '66 旅陸戰一營從林口的駐地出動。林口在紅軍灘頭的南邊，中間隔著山地，趕到灘頭要好幾回合。它不一定要趕去決戰：光是出現在紅軍後方，紅軍就得分兵提防。', ''],
  landing: ['逆登陸', '99 旅陸戰一營從別的防區跨區增援，在紅軍灘頭的南邊上岸。攻方把兵力往前推的時候，後方的灘頭和港口就空了；守方從海上繞到後面，逼攻方回頭。兵力不多，但位置要命。', ''],
  heli: ['機降', '特戰營搭直升機，直接落在淡海新市鎮，不用走被堵住的橋和路。空中機動的好處是快、能跳過地面的阻礙；代價是只帶得了輕裝備，碰上裝甲部隊會吃虧。', ''],
  amph: ['兩棲裝甲', '紅軍的兩棲裝甲營在第 3、4 回合各上岸一個。它的火力不強（攻擊力 2、兵力 2），但車子會浮水：不靠橋、也不靠渡河點，淡水河邊任何地方都能直接開過去，而且一道命令就能「先走到河邊、再游到對岸」（渡河算 2 點移動力）。藍軍就算把橋炸了，也擋不住它；整條河岸都得有人看著。', ''],
  arty: ['砲兵', '藍軍的砲兵營在林口市區東側、緊鄰市區的台地樹林裡，開局就在。只要它還在，藍軍每回合除了一次海馬士多管火箭（HIMARS），還可以多一次「砲兵營射擊」，兩種在「支援」裡是分開的按鈕，威力一樣。但砲兵一開火位置就曝光，對方的遠程火力和空中支援都打得到它；它只有 2 點兵力，很容易被打掉。對紅軍來說，先打掉砲兵通常是最划算的事。', ''],
  reservist: ['臨時動員', '後備營是戰事開打後才臨時召集起來的部隊：人剛到齊、裝備和訓練都不足，所以兵力只有 1 點、攻擊力 1。它擋不住正規部隊的進攻，能做的只是占住一個位置、多拖一點時間。動員需要時間，所以它們第 4 回合才出現。', ''],
  reserve: ['增援到了', '藍軍後方的預備隊在第 2 回合抵達關渡大橋東端一帶。守方的任務不是一開始就打贏，而是撐到預備隊趕到，再回頭反擊或牽制。', '畢德爾《軍事力量》第三章：縱深與預備隊'],
  cover: ['地形是守方的朋友', '躲在市區、舊市區或山地的部隊，防禦戰力加倍。硬攻不划算，要先用火力壓制，或集中好幾個營一起打。', '畢德爾《軍事力量》第三章'],
  counter: ['兵力就是攻擊力', '單位的攻擊力跟著剩下的兵力等比例下降：戰車營滿編攻擊力 4，打到剩 2 點兵力就只剩 2。殘破的部隊該留在後面守據點，換完整的部隊上去打。'],
  block: ['阻絕', '工兵在橋上或隧道口設置阻絕，雙方都暫時過不去。阻絕可以再撤除，炸橋則不行。'],
  prime: ['爆破準備', '工兵要先花一回合做好準備，之後才能下令引爆。但只要對方占住橋的任何一端，就來不及炸了。'],
  blow: ['炸橋的兩難', '炸掉橋，對方的裝甲過不來，但自己的預備隊也過不去——台北港丟了就沒辦法反攻，紅軍照樣每回合拿分。而且每炸一座橋，紅軍直接多 ' + G.VP_BLOW + ' 分：這代表守方承認守不住，也自斷了後路。太早炸是自斷手腳，太晚炸橋就落入對方手中。'],
  blowlate: ['太晚了', '對方已經占住橋頭，橋炸不掉了。什麼時候該下決心，是守方最難的判斷。'],
  zoc: ['接敵就停', '部隊在前進途中遭遇敵方部隊（接敵），就必須停下來——不能從對方眼前大搖大擺地穿過去。所以少數部隊守住要點，就能擋住一整段正面；想通過，要先把它打垮或壓制。', '薩賓《模擬戰爭》第五章：控制區'],
  city: ['舊市區的巷戰', '五股、蘆洲、三重是早年發展起來的市區，道路狹窄又錯綜複雜。在這裡走大路一格算兩格，守軍躲在巷弄裡伏擊，攻方只要沒有一舉擊退守軍，就會多損失一點兵力。這就是南線為什麼又慢又痛。'],
  exit: ['兩條進台北的路', '北線：拿下港口，沿台61線過淡江大橋，再走台2線經淡水、竹圍、關渡到北投，沿途城鎮少、路又直。南線：穿過五股、蘆洲、三重的都會區，每一格市區都要花雙倍力氣，守軍又有掩蔽。所以淡江大橋通車後，河口這一段才變得這麼關鍵。'],
  ford: ['渡河', '沒有橋也能過河。步兵營自己就能從渡河點過去；其他單位（包括戰車）要有己方的工兵連站在渡河點的任何一端，替他們架門橋才過得去。隔河強攻只有步兵營做得到，而且攻擊力減半。雙方規則相同。'],
  airdef: ['防空', '空中支援飛進對方防空範圍，有一半機率被攔截，那一次就白白用掉。雙方規則相同：藍軍的防空在淡水市區與關渡大橋東端 3 格內（那個據點被紅軍占領就失效）；紅軍的防空在灘頭 3 格內，占領台北港後港口 3 格內也算。選空中支援目標時，紫色虛線框的格子就是對方防空範圍。'],
  port: ['港口是重心', '紅軍占住台北港，每回合得 2 分；連續控制兩回合後，每回合都有一個重裝營從港口上岸，沒有上限。港口不必一直留人看守，但只要藍軍走進空著的港口就算奪回，上岸的回合數也要重新算。港區是開闊的碼頭，沒有掩蔽：好打，也不好守，藍軍的預備隊隨時可能反攻回來。所以整場戰鬥的重心在港口：紅軍要搶、要守住，藍軍要頂住或趁早奪回。'],
};

const Q = new URLSearchParams(location.search);
const net = { role: Q.get('role'), room: (Q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), be: null, status: '', pub: null, ord: { blue: null, red: null }, secs: 120, ai: '', phase: 'lobby', seq: 0, gid: 0, deadline: 0, sent: false, showQr: true, auto: false, hide: false, planS: null };
const ONLINE = ['ref', 'blue', 'red'].includes(net.role) && !!net.room;
const st = { view: ONLINE ? 'lobby' : 'menu', S: null, ctl: { blue: 'human', red: 'ai' }, side: 'blue', O: null, sel: null, pend: null, events: [], hi: [], seen: {}, newCards: [], lastO: null, help: false, v3d: safeGet('ts_3d') !== '0', fs: +(safeGet('ts_fs') || 18), skin: safeGet('ts_skin') || '' };
// 畫面風格：使用者選過就照選的；沒選過時，老師中控台和戰場重播用深色的戰術圖台，其他用電玩風格
const skinNow = () => st.skin || ((st.view === 'host' && net.phase !== 'lobby') || st.view === 'replay' ? 'tac' : 'game');
const TACCSS = '.hx{stroke:#ffffff;stroke-opacity:.45;stroke-width:1.6}.hx.d3{stroke:#ffffff;stroke-opacity:.6;stroke-width:1.8}.hxc{stroke-opacity:0}.hx.t-hill{fill:none}.hx.t-town{fill:#ffb347;fill-opacity:.3;stroke:#ffc766;stroke-opacity:1;stroke-width:3}.hx.t-city{fill:#ff5aa0;fill-opacity:.3;stroke:#ff9cc6;stroke-opacity:1;stroke-width:3.4}.hx.t-port{fill:#3de0ff;fill-opacity:.32;stroke:#aef2ff;stroke-opacity:1;stroke-width:3.4}.hx.d3.t-void,.hx.t-void{fill:#000;fill-opacity:.4;stroke:none}.lk-case{stroke:#000}.lk-open{stroke:#fff}.fordl{stroke:#7fe0ff;stroke-width:7}.exhx{fill:#ff2a3a;fill-opacity:.3;stroke:#ffd0d4;stroke-width:6}.tun0{stroke:#000}.tun{stroke:#ffd91a}';
const tacCss = () => TACCSS + String(window.MAPCSS).split('\n').filter(l => /^\.hx\.(o-|hi)/.test(l)).join('');
function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 預覽環境可能沒有儲存空間 */ } }

function start(ctl) {
  st.ctl = ctl; st.cutSeen = 0; st.cutLock = 0; st.S = G.newState((Math.random() * 1e9) | 0); st.seen = {}; st.events = []; st.lastO = null; st.hist = []; st.settled = false; st.rec = []; st.rp = null; st.cardUrl = null;
  st.tut = tutOn() && Object.values(ctl).includes('human') ? { n: 0 } : null;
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
st.hist = []; st.settled = false; st.rec = []; st.rp = null; st.tut = null; st.cardUrl = null;
function histUnits(S) { return ['red', 'blue'].map(sd => SIDE[sd] + '：' + S.units.filter(u => u.side === sd && u.str > 0 && !u.out).map(u => u.label + ' 兵力' + u.str + '/' + TYPES[u.type].str + '＠' + (u.off ? '場外' : G.hexName(u.k))).join('；')).join('\n'); }
function histOrders(S, O, sd) {
  const o = O[sd] || { units: {}, support: [], detonate: [] }, L = [];
  for (const u of S.units) { if (u.side !== sd || u.str <= 0 || u.out) continue; const x = (o.units || {})[u.id]; L.push('  ' + u.label + '：' + (x ? orderText(S, u, x) : (u.off ? '場外待命' : '固守 ' + G.hexName(u.k)))); }
  (o.support || []).forEach(p => L.push('  ' + supName(p.type, sd) + ' → ' + G.hexName(p.target) + '（' + (G.unitsAt(S, p.target).filter(e => e.side !== sd).map(e => e.label).join('、') || '沒有對方部隊') + '）'));
  (o.detonate || []).forEach(id => L.push('  引爆 ' + LINKS[id].name));
  return L.join('\n');
}
function histPre(O) { const S = st.S; return { turn: S.turn, units: histUnits(S), red: histOrders(S, O, 'red'), blue: histOrders(S, O, 'blue') }; }
// 勝負公布了沒：最後一回合結算完先不公布，按「遊戲結算」之後才算
const revealed = () => !st.S || !st.S.over || st.settled || st.view === 'over' || (ONLINE && (net.phase === 'over' || (net.pub && net.pub.phase === 'over')));
// 地圖上港口的大標語：紅藍雙方都看得到，跟著局勢變
function portTag() {
  const S = st.S, held = S.portHeld || 0, P = G.SITE.port;
  const near = S.contest > 0 && G.alive(S, 'blue').some(e => G.H[e.k].bank === G.H[P].bank && G.dist(e.k, P) <= S.contest);
  if (S.control[P] !== 'red') return { head: '⚓ 台北港若失守', sub: '紅軍占住 2 回合後，每回合上岸 1 個重裝營', color: '#ffe066', bg: '#8a6100' };
  if (held >= 2) return { head: '⚓ 台北港失守：紅軍持續增援', sub: '每回合上岸 1 個重裝營（已上岸 ' + (S.reinf || 0) + ' 個）', color: '#ffb3ab', bg: '#d0312d' };
  if (near) return { head: '⚓ 藍軍逼近台北港', sub: '紅軍重裝營上岸倒數暫停', color: '#cfe3ff', bg: '#1f5fb4' };
  return { head: '⚓ 台北港失守', sub: (held >= 1 ? '下一回合結束時' : '再 2 回合後') + '開始，每回合上岸 1 個重裝營', color: '#ffb3ab', bg: '#d0312d' };
}
function histPost(pre) {
  const S = st.S; if (st.hist.some(h => h.turn === pre.turn)) return; const last = S.vpHist[S.vpHist.length - 1];
  st.hist.push({ turn: pre.turn, text: '== 第 ' + pre.turn + ' 回合 ==\n【回合開始時的部隊】\n' + pre.units + '\n【紅軍命令】\n' + pre.red + '\n【藍軍命令】\n' + pre.blue
    + '\n【結算過程】\n' + st.events.filter(e => e.k !== 'over').map((e, i) => (i + 1) + '. ' + e.text + (e.calc ? '\n   算式：' + e.calc : '')).join('\n')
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
    + '【火力】遠程火力：雙方每回合各 1 次（藍軍：海馬士多管火箭 HIMARS；紅軍：191 遠程多管火箭；藍軍砲兵營還在時另有 1 次砲兵營射擊），全圖都打得到，目標格每個單位各損失 ' + G.FIRE_DMG + ' 點、整格被壓制。空中支援：紅軍整場 2 次、藍軍 1 次，損失 ' + G.AIR_DMG + ' 點，飛進對方防空範圍有一半機率被攔截。\n'
    + '【得分】紅軍累積 ' + (S ? S.vpGoal : G.VP_GOAL) + ' 分獲勝，' + G.TURNS + ' 回合未達則藍軍獲勝。每回合結束紅軍控制：' + G.VP_SITE.map(v => v[1] + ' +' + v[2]).join('、') + '；每個突破單位 +' + G.VP_EXIT + '；藍軍每炸一座橋 +' + G.VP_BLOW + '；殲滅藍軍單位 +' + G.VP_KILL + '、紅軍單位被殲滅 -' + G.VP_KILL + '。\n\n'
    + (st.hist.length ? st.hist.map(h => revealed() ? h.text : h.text.replace(/\n【勝負】[^\n]*/g, '')).join('\n\n') : '（還沒有結算過任何回合）') + '\n';
}
function histHtml() { return '<div class="box histbox"><div class="sec">遊戲歷程紀錄（每回合的命令、算式與結果）</div><textarea id="histta" readonly>' + esc(histText()) + '</textarea><div class="hbtn">' + btn('histcopy', null, '複製全部') + btn('histsave', null, '下載文字檔') + btn('hist', null, '關閉', 'ghost') + '</div><div class="dim">把這份紀錄貼給 Claude 或同事，就能逐回合檢查規則有沒有照著算。</div></div>'; }
function histCopy() { const t = histText(), done = () => toast('已複製，可以直接貼上。'), fb = () => { const ta = $('#histta'); if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('請手動全選複製。'); } } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb(); }
function histSave() { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([histText()], { type: 'text/plain;charset=utf-8' })); a.download = '淡水河口紅藍對抗_歷程紀錄_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('如果沒有開始下載，請改用「複製全部」。'); } catch (e) { toast('這個環境不能下載，請改用「複製全部」。'); } }
function runTurn() {
  ['blue', 'red'].forEach(s => { if (st.ctl[s] === 'ai') st.O[s] = AI.plan(st.S, s); });
  const pre = histPre(st.O), S0 = JSON.stringify(Object.assign({}, st.S, { ai: {} }));
  st.before = st.S.units.filter(u => u.str > 0 && !u.off).map(u => ({ id: u.id, k: u.k, str: u.str }));
  st.lastO = st.O; st.lastTurn = st.S.turn;
  st.events = G.resolve(st.S, st.O); st.fxQueue = st.events.filter(e => e.fx).map(e => e.fx);
  histPost(pre);
  recPush({ turn: st.lastTurn, S0, O: JSON.parse(JSON.stringify(st.O)), before: st.before, events: st.events, S1: JSON.stringify(Object.assign({}, st.S, { ai: {} })) });
  st.newCards = []; st.events.forEach(e => { if (e.card && !st.seen[e.card]) { st.seen[e.card] = 1; st.newCards.push(e.card); } });
  st.view = 'result'; st.settled = false; st.sel = null; st.pend = null; st.hi = [];       // 最後一回合也先看戰報；按「遊戲結算」才公布勝負
  if (ONLINE) return;
  render();
}

// ---------- 下令 ----------
const myUnits = () => st.S.units.filter(u => u.side === st.side && u.str > 0 && !u.out);
const ord = () => st.O[st.side];
// 側面剪影：單色輪廓（車頭、機頭朝右），顏色由外面給。海馬士、AH-64、轟-6 是從遊戲裡的立體模型投影出來的；191 火箭車和自走砲是自己畫的
const ICON = {
  // 海馬士多管火箭發射車：把立體模型從正側面投影出來的輪廓（車頭朝右，發射箱舉起）
  himars: c => '<svg viewBox="0 0 120 52" class="sico" aria-hidden="true"><g fill="' + c + '" fill-rule="evenodd"><path d="M102.2 47.3 L102.4 47.6 L105.8 47.5 L105.6 47.1 ZM10.9 27.2 L13.7 34.6 L15.3 34.9 L16 36.3 L18.7 36.4 L19.2 36.9 L20.2 37 L21.3 37.6 L30.4 37.8 L29.6 39.6 L26.4 39.7 L25.7 41 L25.8 43.6 L26.4 44 L26.5 44.8 L27.4 45 L27.4 46.1 L28.7 46.1 L29.1 46.9 L30.1 46.9 L30.5 44.1 L31.6 43.8 L32 44.1 L31.9 46.9 L34.1 46.4 L35 47.9 L36.8 49.1 L39.8 49.9 L43.7 49.5 L45.4 48.4 L46.9 46 L48.2 47.9 L50 49.1 L53.4 49.9 L57 49.6 L59 48.3 L60.6 45.7 L70.5 45.6 L70.7 44.1 L71.1 43.8 L71.5 44.1 L71.7 45.9 L80.2 45.9 L80.4 44.1 L80.8 43.8 L85 43.8 L85.6 44.7 L88.5 44.1 L90.5 48 L91.8 49.1 L93.5 49.8 L97.4 49.6 L99.3 48.4 L100.8 45.4 L100.9 43.9 L102 43.9 L102.4 44.4 L105.8 44.1 L107.3 44.8 L109 43.2 L109 40.4 L107.6 40.4 L107.2 41.1 L106.1 40.8 L107.2 39.7 L107.3 38.3 L109 37.1 L108.4 29.9 L103.2 22 L87 22 L86.8 27.4 L86.3 27.6 L85 27.1 L84.8 22.8 L85.5 22.3 L85.4 20.4 L80.5 20.4 L80.5 29.4 L72.2 29.7 L72.2 37.3 L71.8 37.6 L55.9 37.6 L55.5 37.3 L55.8 35.8 L53.7 35.8 L53.1 36.2 L51.1 34.5 L46.2 34.5 L46 35.3 L44.9 35.6 L44.5 36.5 L36.3 36.5 L35.4 35.9 L35.4 35.3 L58.6 21.8 L63.1 18.4 L60.3 10.8 L59.6 10.4 L62 8.8 L62.7 9.3 L64.2 9.2 L65 8 L62 2 L51.7 2.1 L50.9 2.6 L51.5 5 L51.3 5.4 L44 9.6 L42.2 9.4 L37.2 11.8 ZM88.5 36.7 L89.1 35.9 L89.8 35.9 L90.4 36.9 L88.8 37.1 ZM91 34.4 L91.5 34.6 L92.5 36.6 L92.3 37 L90.9 36.8 ZM86.3 30.9 L86.7 30.7 L90 31.7 L90.8 33.4 L88.6 33.7 L88.5 35.2 L87.7 35.4 L87.6 32.5 L86.3 31.9 ZM82 22.4 L82.5 22.8 L82.7 24.5 L82.2 27.3 L81.7 27.5 L81.3 27.3 L81.5 22.9 ZM53.5 4.1 L60.7 3.9 L61.4 5.2 L55.4 8.7 L54.1 7.6 L54.4 6.9 Z"/></g></svg>',
  // 八輪卡車底盤的遠程火箭發射車：平頭駕駛室、後面兩個並排的長發射箱（畫成舉起來的樣子）
  r191: c => '<svg viewBox="0 0 120 52" class="sico" aria-hidden="true"><g fill="' + c + '" fill-rule="evenodd">'
    + '<path d="M21 43 m-6.5 0 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0 Z M21 43 m-2.4 0 a2.4 2.4 0 1 1 4.8 0 a2.4 2.4 0 1 1 -4.8 0 Z"/>'
    + '<path d="M37 43 m-6.5 0 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0 Z M37 43 m-2.4 0 a2.4 2.4 0 1 1 4.8 0 a2.4 2.4 0 1 1 -4.8 0 Z"/>'
    + '<path d="M77 43 m-6.5 0 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0 Z M77 43 m-2.4 0 a2.4 2.4 0 1 1 4.8 0 a2.4 2.4 0 1 1 -4.8 0 Z"/>'
    + '<path d="M93 43 m-6.5 0 a6.5 6.5 0 1 0 13 0 a6.5 6.5 0 1 0 -13 0 Z M93 43 m-2.4 0 a2.4 2.4 0 1 1 4.8 0 a2.4 2.4 0 1 1 -4.8 0 Z"/>'
    + '<path d="M8 31 H112 V37 H104 Q101 33 93 33 Q88 33 85 36 Q82 33 77 33 Q70 33 67 37 H47 Q44 33 37 33 Q32 33 29 36 Q26 33 21 33 Q14 33 11 37 H8 Z"/>'
    + '<path d="M93 31 V13 Q93 11 95 11 H108 L114 18 V31 Z M97 14.5 V21 H110 L106.5 14.5 Z"/>'
    + '<path d="M78 31 V16 H91 V31 Z M81 19 V23 H88 V19 Z"/>'
    + '<g transform="rotate(-12 14 30)"><path d="M10 13 H74 V29 H10 Z M13 16 V17.3 H71 V16 Z M13 20.5 V21.8 H71 V20.5 Z M13 25 V26.3 H71 V25 Z M30 13 V15 H32 V13 Z M52 13 V15 H54 V13 Z"/></g>'
    + '<path d="M20 31 L27 23 H33 L30 31 Z"/></g></svg>',
  // 自走砲：履帶底盤、後面一個大砲塔、一根仰起的長砲管
  spg: c => '<svg viewBox="0 0 120 52" class="sico" aria-hidden="true"><g fill="' + c + '" fill-rule="evenodd">'
    + '<path d="M11 41 Q11 35 18 35 H101 Q108 35 108 41 Q108 49 99 49 H20 Q11 49 11 41 Z M21 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z M35 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z M49 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z M63 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z M77 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z M91 42 m-3.3 0 a3.3 3.3 0 1 0 6.6 0 a3.3 3.3 0 1 0 -6.6 0 Z"/>'
    + '<path d="M14 35 V28 H96 L108 33 V35 Z"/>'
    + '<path d="M18 28 V15 Q18 13 20 13 H58 L66 20 V28 Z"/>'
    + '<g transform="rotate(-19 58 21)"><path d="M56 19.2 H104 V22.8 H56 Z M99 17.6 H108 V24.4 H99 Z"/></g></g></svg>',
  // AH-64 攻擊直升機：把遊戲裡的立體模型從正側面投影出來的輪廓（機頭朝右），主旋翼畫成一條橫槓
  ah64: c => '<svg viewBox="0 0 120 52" class="sico" aria-hidden="true"><g fill="' + c + '" fill-rule="evenodd"><path d="M5.7 35.1 L4.8 35.8 L4.8 37 L5.3 37.6 L6.4 37.9 L7.3 37.3 L7.5 36.2 L7 35.3 ZM66.3 16.2 L66.7 16.9 L68 16.9 L68.4 16.4 L68.1 16 ZM77.2 16 L77 15.5 L76.5 15.4 L75.9 15.7 L73.1 15.7 L72.6 16.3 L72.9 16.6 L76.8 16.5 ZM69.7 14.1 L69.7 14.7 L70.2 15.1 L70 15.5 L69.4 15.7 L69.3 16.4 L70.1 16.8 L71.7 16.6 L71.7 16.1 L70.8 14.8 L71.1 14 L70.5 13.7 ZM70.1 9.6 L69.7 9.8 L69.7 12.5 L70 13.2 L70.5 13.5 L70.8 13.2 L70.5 9.8 ZM2 15.4 L2.1 15.9 L4.2 16.7 L6.4 22.7 L10.3 29.5 L6.3 31.3 L6.3 31.8 L9.5 31.3 L9.5 31.8 L9.9 31.9 L10.3 31.7 L10.2 31.2 L11.5 30.7 L11.8 31.1 L11.4 33.8 L7.9 33.4 L7 32.9 L6 33.5 L5.9 34.7 L6.3 34.9 L8.6 35 L11.4 34.5 L11.9 35.3 L40.1 36.4 L46.2 37.8 L54.5 37.6 L54.6 39.4 L55 39.6 L56.1 39.5 L56.5 37.6 L69.2 37.3 L68.2 37.5 L68.2 38.6 L70.5 39 L71.3 38.8 L77.3 38.9 L76.2 39.8 L75.9 41.2 L76.2 42.2 L76.9 42.9 L78.2 43.3 L79.3 43 L80.1 42.3 L80.2 40.1 L82.2 38.8 L82.3 38.3 L84.2 37 L86.7 37.1 L86.3 37.4 L86.1 39.1 L86.3 39.6 L85.6 39.8 L85.5 40.5 L85.1 40.8 L85.2 41.5 L87.9 41.7 L88.4 41.5 L88.4 40.7 L88.8 41 L90 40.7 L89.6 40.3 L88.4 40.4 L87.9 40.1 L88.1 38.9 L89 38 L88.9 37.3 L88.5 36.9 L92.9 36.8 L101.1 35.6 L101.4 35 L100.1 34.8 L100.1 33.6 L101 32.8 L101 34.2 L102.1 35.1 L103.1 35 L104.1 34.2 L104.1 31.5 L103.1 31.2 L102.9 29.3 L102.3 29.3 L102 30.3 L99.8 30.4 L95.4 29.3 L93 26.9 L85.7 24 L83.3 23.6 L80.5 23.6 L80 22.8 L78.4 22.4 L75.5 22.6 L73.1 22.4 L72.7 22.1 L73.1 21.9 L73.1 20.2 L72.1 20.1 L72 19.6 L71.4 19.5 L72 18.6 L70.6 17.3 L69.4 18.7 L69.4 19.1 L70.1 19.2 L70.2 19.6 L69.6 19.8 L69.5 20.2 L68.5 20.5 L68.7 21.8 L64.7 21.6 L60.2 23 L58.2 23.9 L52.2 24.5 L51.9 24.8 L51.8 26.4 L46.8 28.3 L18.8 29.5 L13 19.6 L13.8 20.2 L19.4 22.1 L19.9 22 L20.3 20.5 L14.3 18.4 L13.3 18.3 L12.8 17 L11.3 16.2 L11.6 14.6 L10.3 8.8 L8.5 9.1 L9.5 14.6 L4.2 14.6 L2.7 14.1 ZM81.3 36.9 L80.8 38.3 L79.6 39.3 L78.2 38.8 L78.1 37.5 L74.3 37.3 ZM71.6 21.4 L72.3 21.3 L72.7 22.2 L71.8 22.3 ZM2.9 15.3 H118 V16.8 H2.9 Z"/></g></svg>',
  // 轟-6 轟炸機：把立體模型從側面略偏下方投影出來的輪廓（機頭朝右），看得到後掠的機翼
  h6: c => '<svg viewBox="0 0 120 52" class="sico" aria-hidden="true"><g fill="' + c + '" fill-rule="evenodd"><path d="M3.1 10.6 L8.1 24.2 L2 24.5 L2.2 24.8 L7.3 26 L6.8 27.9 L2.5 28.8 L2.7 29.2 L6.5 29.2 L5.2 29.7 L4.6 30.2 L4.4 31.4 L4.7 32.1 L6.3 32.9 L30.3 35 L32.9 36.3 L34.5 36.5 L37.3 36.2 L38.3 35.5 L49 36.2 L35 40.9 L35.6 41.4 L43.6 41.7 L48.5 40.6 L56.5 40.6 L56.7 40.2 L56 38.9 L57.7 38.5 L65.7 38.7 L66 38.3 L64.9 36.9 L67.5 36.2 L96.3 36.3 L105.4 36 L113.4 35.3 L116.2 34.5 L117.9 33.3 L117.7 32.5 L116.2 31.6 L110.3 30.4 L107.9 28.7 L104.1 28.3 L63.9 28 L63.2 27.1 L62.1 26.6 L59.7 26.8 L59 27.2 L58.6 28 L35.5 28.1 L34.3 27.2 L27.2 25.5 L24.5 23.9 L9.5 10.5 L4.4 10.3 Z"/></g></svg>'
};
// 支援的名稱：藍軍的遠程火力是海馬士多管火箭（HIMARS），另外還有砲兵營射擊；紅軍的遠程火力是 191 遠程多管火箭
const supName = (t, side) => t === 'air' ? '空中支援' : t === 'arty' ? '砲兵營射擊' : (side === 'red' ? '191 遠程多管火箭' : '海馬士多管火箭（HIMARS）');
const supShort = (t, side) => t === 'air' ? '空中支援' : t === 'arty' ? '砲兵營' : (side === 'red' ? '191 火箭' : '海馬士');
const supIcon = (t, side) => { const c = side === 'red' ? '#ff6a5e' : '#5aa2ff'; return t === 'fire' ? (side === 'red' ? ICON.r191(c) : ICON.himars(c)) : t === 'arty' ? ICON.spg(c) : (side === 'red' ? ICON.h6(c) : ICON.ah64(c)); };
const supLeft = t => (st.S.sup[st.side][t] || 0) - ord().support.filter(s => s.type === t).length;
function supTarget(k) {
  const S = st.S, o = ord(), t = st.pend.type, nm = supName(t, st.side);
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
    if (x && x.type === 'ford') end = G.fordEnd(x.link, u.k);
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
function onHex(k, uid, ex) {
  if (st.view !== 'plan' || !k) { return; }
  const S = st.S, o = ord();
  if (st.pend && st.pend.kind === 'sup') { supTarget(k); return; }
  if (st.pend && st.pend.kind === 'land') {
    const u = S.units.find(x => x.id === st.pend.id);
    if (!G.options(S, u).land.includes(k)) { toast('這裡不能空降：那一格有對方部隊、已經站滿，或是突破口。'); return; }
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
    if (f) { if (fullMsg(k, sel.id)) return; o.units[sel.id] = f.path ? { type: 'ford', link: f.link, path: f.path } : { type: 'ford', link: f.link }; st.sel = null; render(); return; }
  }
  if (mine.length) {
    if (tokenClick) st.sel = uid; else { const i = mine.findIndex(u => u.id === st.sel); st.sel = mine[(i + 1) % mine.length].id; }
    render(); return;
  }
  // 點到對方的部隊：顯示那種部隊的小介紹。點到地名、地標或空的格子：顯示地圖小知識
  const foes = k ? G.unitsAt(S, k).filter(u => u.side !== st.side && !u.off) : [];
  st.uinfo = !sel && !st.pend && foes.length ? ((uid && foes.find(u => u.id === uid)) || foes[0]).id : null;
  st.trivia = !sel && !st.pend && !st.uinfo ? triviaKeys(k, ex) : null;
  st.sel = null; render();
}
// 立體地圖上的點擊：可能同時點到幾個重疊的立牌，優先處理「選取中的棋子可以攻擊的對手」
function pick3(hits, hexK, ex) {
  const S = st.S; if (st.view !== 'plan' || !S || st.cutLock) return;
  const sel = !st.pend && st.sel && S.units.find(x => x.id === st.sel);
  if (sel && !sel.off) {
    const op = G.options(S, sel), t = hits.map(h => h.k).concat(hexK ? [hexK] : []).find(k => op.attack.includes(k));
    if (t) { onHex(t); return; }
    // 點到的地面那一格如果是這個棋子去得了的地方，就以那一格為準（別的棋子的牌子浮在半空，很容易擋到後面的格子）
    if (hexK && hexK !== sel.k && (op.normal[hexK] || op.road[hexK] || op.ford.some(f => f.to === hexK))) { onHex(hexK); return; }
  }
  if (st.pend) { const foe = hits.find(h => { const u = S.units.find(x => x.id === h.id); return u && u.side !== st.side; }); onHex(st.pend.kind === 'sup' ? (foe ? foe.k : (hexK || (hits[0] && hits[0].k))) : (hexK || (hits[0] && hits[0].k))); return; }
  if (!hits.length && !hexK) { const keys = triviaKeys(null, ex); if (keys) { st.trivia = keys; st.uinfo = null; st.sel = null; render(); } return; }       // 點在戰場外：只可能是看地標的小知識
  if (hits.length) onHex(hits[0].k, hits[0].id); else onHex(hexK, null, ex);
}
function act(a, arg) {
  const S = st.S, o = st.O && st.O[st.side];
  if (a === 'menu') { if (ONLINE) { location.href = location.pathname + '?nocover=1'; return; } clearTimeout(rpT); st.rp = null; st.tut = null; st.view = 'menu'; }
  else if (a.startsWith('h_') || a === 'unsend') { netAct(a, arg); return; }
  else if (a === 'start') { stat('start', { m: arg }); start({ pvb: { blue: 'human', red: 'ai' }, pvr: { blue: 'ai', red: 'human' }, hot: { blue: 'human', red: 'human' }, demo: { blue: 'ai', red: 'ai' } }[arg]); return; }
  else if (a === 'submit') { if (st.view === 'plan' && !st.noAsk && safeGet('ts_noask') !== '1' && st.ctl[st.side] === 'human' && (idleUnits().length || supLeft('fire') > 0 || supLeft('arty') > 0)) { st.ask = true; render(); return; } st.ask = false; if (st.view === 'plan' && st.ctl[st.side] === 'human' && detList().length) { st.askDet = true; render(); return; } submit(); return; }
  else if (a === 'submit2') { st.ask = false; if (st.view === 'plan' && st.ctl[st.side] === 'human' && detList().length) { st.askDet = true; render(); return; } submit(); return; }
  else if (a === 'submit3') { st.askDet = false; submit(); return; }
  else if (a === 'detno') { st.askDet = false; o.detonate.length = 0; }
  else if (a === 'enggo') { const [uid, id] = arg.split('|'), u = S.units.find(x => x.id === uid), r = u && engRoute(u, id); if (r) { o.units[uid] = r.order; st.sel = null; st.pend = null; } }
  else if (a === 'hold1') { delete o.units[arg]; }
  else if (a === 'askno') { st.ask = false; st.askDet = false; }
  else if (a === 'suptgt') { supTarget(arg); return; }
  else if (a === 'thr') { st.thr = !st.thr; }
  else if (a === 'sitesT') { st.sitesOpen = st.sitesOpen === false; }
  else if (a === 'hiK') { st.hi = [arg]; drawMap(); return; }
  else if (a === 'term') { showTerm(arg); return; }
  else if (a === 'termx') { const el = $('#termpop'); if (el) el.classList.remove('on'); return; }
  else if (a === 'trivx') { st.trivia = null; st.uinfo = null; }
  else if (a === 'rp_key') { const km = keyMoment(); if (!km) return; rpStart(); st.rp.i = Math.max(0, st.rec.findIndex(r => r.turn === km.turn)); st.rp.step = 0; st.rp.q = km; rpApply(); return; }
  else if (a === 'passok') { st.side = 'red'; st.view = 'plan'; if (st.tut) st.tut = { n: 0 }; }
  else if (a === 'cutskip') { if (V3 && V3.flush) V3.flush(); cutDone(); return; }
  else if (a === 'recut') { if (V3 && V3.cut && !V3.busy()) V3.cut(st.events.filter(e => e.k === 'reinf' && e.fx && e.fx.how).map(e => e.fx)); return; }
  else if (a === 'next') { st.tut = null;
    if (V3 && V3.flush) V3.flush();       // 動畫還沒播完就按下一回合：剩下的直接收掉，不要拖到下令階段
    if (ONLINE) { netAct('h_next'); return; } if (st.S.over) { if (!st.settled) stat('end', { win: st.S.over.winner, turn: st.S.over.turn, m: st.ctl.red === 'human' && st.ctl.blue === 'human' ? 'hot' : st.ctl.red === 'human' ? 'pvr' : st.ctl.blue === 'human' ? 'pvb' : 'demo' }); st.settled = true; st.view = 'over'; } else { beginTurn(); return; } }
  else if (a === 'demo') { runTurn(); return; }
  else if (a === 'sel') { st.sel = arg; st.pend = null; const u = S.units.find(x => x.id === arg); if (u && u.off && st.view === 'plan') st.pend = { kind: 'land', id: arg }; }       // 場外的空降單位：一選就亮出可以空降的格子
  else if (a === 'hold') { delete o.units[st.sel]; if (st.pend && st.pend.kind === 'land') { st.pend = null; st.sel = null; } }
  else if (a === 'cancel') { delete o.units[arg]; if (st.pend && st.pend.kind === 'land' && st.pend.id === arg) { st.pend = null; st.sel = null; } }       // 清單上的「✕」：取消那個單位的命令
  else if (a === 'cancelAll') { o.units = {}; st.pend = null; st.sel = null; }
  else if (a === 'atk') { setAttack(S.units.find(x => x.id === st.sel), arg); st.sel = null; }
  else if (a === 'join') { const u = S.units.find(x => x.id === st.sel), op = G.options(S, u); if (fullMsg(arg, u.id)) return; if (op.normal[arg]) o.units[u.id] = { type: 'move', path: op.normal[arg] }; else if (op.road[arg]) o.units[u.id] = { type: 'road', path: op.road[arg] }; st.sel = null; }
  else if (a === 'adv') { const x = o.units[arg]; if (x && x.type === 'attack') x.hold = !x.hold; }
  else if (a === 'fordgo') { const su = st.S.units.find(x => x.id === st.sel), f = su && G.options(st.S, su).ford.find(x => x.link === arg); o.units[st.sel] = f && f.path ? { type: 'ford', link: arg, path: f.path } : { type: 'ford', link: arg }; st.sel = null; }
  else if (a === 'engx') { const [uid, rest] = arg.split('|'), [t, link] = rest.split(':'); st.sel = uid; st.pend = null; o.units[uid] = { type: t, link }; }
  else if (a === 'eng') { const [t, link] = arg.split(':'); o.units[st.sel] = { type: t, link }; }
  else if (a === 'land') { st.pend = { kind: 'land', id: st.sel }; }
  else if (a === 'sup') { st.pend = (st.pend && st.pend.type === arg) ? null : { kind: 'sup', type: arg }; st.sel = null; }
  else if (a === 'unsup') { o.support.splice(+arg, 1); }
  else if (a === 'det') { const i = o.detonate.indexOf(arg); if (i >= 0) o.detonate.splice(i, 1); else o.detonate.push(arg); }
  else if (a === 'hi') { st.hi = st.events[+arg] ? st.events[+arg].hexes : []; drawMap(); return; }
  else if (a === 'win') { st.winOpen = !st.winOpen; st.help = false; st.histOpen = false; if (st.winOpen) st.pkey = null; }       // 勝利條件：紅藍雙方隨時都能打開看
  else if (a === 'help') { st.help = !st.help; st.histOpen = false; st.winOpen = false; }
  else if (a === 'hist') { st.histOpen = !st.histOpen; st.help = false; st.winOpen = false; }
  else if (a === 'histcopy') { histCopy(); return; }
  else if (a === 'histsave') { histSave(); return; }
  else if (a === 'fs') { st.fs = Math.max(14, Math.min(26, st.fs + (+arg))); safeSet('ts_fs', st.fs); }
  else if (a === 'review') { st.settled = true; st.view = 'over'; }
  else if (a === 'cam') { camAct(arg); return; }
  else if (a === 'rp_start') { rpStart(); return; }
  else if (a === 'rp_end') { rpEnd(); return; }
  else if (a === 'rp_next') { st.rp.auto = false; rpStep(1); return; }
  else if (a === 'rp_prev') { st.rp.auto = false; rpStep(-1); return; }
  else if (a === 'rp_go') { st.rp.auto = false; st.rp.i = +arg; st.rp.step = 0; rpApply(); return; }
  else if (a === 'rp_auto') { st.rp.auto = !st.rp.auto; if (st.rp.auto) rpAuto(); else clearTimeout(rpT); }
  else if (a === 'card') { st.cardUrl = st.cardUrl ? null : makeCard(); }
  else if (a === 'tut_ok') { if (st.tut) { const T = tutSteps(); if (T[st.tut.n].end || st.tut.n >= T.length - 1) st.tut = null; else st.tut.n++; } }
  else if (a === 'tut_off') { st.tut = null; }
  else if (a === 'tut_set') { safeSet('ts_tut', tutOn() ? 'off' : 'on'); }
  render();
}
// 動畫播放時，畫面上方顯示現在播到哪一段，讓人看得出「火力先打、部隊後動、最後才交戰」
let phaseI = null;
// 增援登場的過場動畫：畫面上下壓黑邊，左下角打出這是哪一支部隊、用什麼方式進場
const CUTTXT = { march: ['66 旅出動', '駐守林口的陸戰營離開營區，從紅軍灘頭的南邊投入戰鬥。'], landing: ['逆登陸', '別的防區派來的陸戰營走海路，繞到紅軍灘頭的南邊上岸——這就是「跨區增援」。'], heli: ['機降', '特戰營搭運輸直升機越過戰線，直接降落在淡水這一側，不用走被堵住的橋和路。'] };
// 立體地圖出狀況時的退路：繪圖環境被系統收回就等它恢復，等不到或畫面一直出錯就改用平面地圖，遊戲照常進行
let v3FailT = null;
function v3Fail(why) {
  clearTimeout(v3FailT);
  const toFlat = msg => { if (!st.v3d) return; st.v3d = false; drawMap(); toast(msg); };
  if (why === 'back') { toast('立體地圖恢復了。'); return; }
  if (why === 'lost') { toast('立體地圖暫時中斷，正在恢復……'); v3FailT = setTimeout(() => toFlat('立體地圖沒能恢復，先改用平面地圖繼續。之後可以按「改成立體」再試一次。'), 4000); return; }
  toFlat('立體地圖出了問題，先改用平面地圖繼續。可以按「改成立體」再試一次。');
}
let cutT = 0;
function cutDone() { clearTimeout(cutT); if (!st.cutLock) return; st.cutLock = 0; cutBar(); render(); }       // 過場播完、被略過或逾時：解除鎖定
function cutBar() {       // 過場播放中，地圖上方的提示列（含「略過動畫」）；同時把右邊的命令面板鎖住
  let el = $('#cutbar'); if (!el) { el = document.createElement('div'); el.id = 'cutbar'; $('#mapwrap').appendChild(el); }
  const on = !!st.cutLock && st.view === 'plan'; $('#app').classList.toggle('cutlock', on); el.className = on ? 'on' : '';
  if (on) el.innerHTML = '<b>🎬 第 ' + st.S.turn + ' 回合開始：藍軍增援登場</b><span>動畫播完就可以下令</span>' + btn('cutskip', null, '略過動畫 ▶', 'sm');
}
function showCut(c) {
  let el = $('#cut'); if (!el) { el = document.createElement('div'); el.id = 'cut'; $('#mapwrap').appendChild(el); }
  if (!c || !CUTTXT[c.how]) { el.className = ''; return; }
  el.innerHTML = '<div class="cc"><span class="ck">藍軍增援</span><div class="ct">' + CUTTXT[c.how][0] + '<small>' + esc(c.label || '') + '</small></div><div class="cs">' + CUTTXT[c.how][1] + '</div></div>'; el.className = 'on';
}
function phaseWatch() {
  const el = $('#phase'), txt = ['', '① 火力與空中支援：這時候雙方部隊都還在原地', '② 移動與空降：雙方部隊同時行動', '③ 交戰：雙方互相射擊，打完才後撤或前進', '④ 藍軍增援抵達'];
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
// 部隊番號：守備一營 → 1、戰車二營 → 2；陸戰營用旅的番號（66、99）區分；名稱裡沒有數字的就不標
const unitNo = u => { const b = u.label.match(/^(\d+)\s*旅/); if (b) return b[1]; const m = u.label.match(/[一二三四五六七八九十]/); return m ? String('一二三四五六七八九十'.indexOf(m[0]) + 1) : ''; };
const ushort = u => TYPES[u.type].ch + unitNo(u);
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
    if (o.type === 'ford' && from && G.fordEnd(o.link, from)) { const p = o.path && o.path.length ? o.path : null, bank = p ? p[p.length - 1] : from; a = (p ? arrow([ctr(from)].concat(p.map(ctr)), 'move', col, off) : '') + arrow([ctr(bank), ctr(G.fordEnd(o.link, from))], 'ford', col, off); }
    if (o.type === 'land') { const [x, y] = ctr(o.target); a = arrow([[x - 70, y - 120], [x, y]], 'ford', col) + '<text class="tag" x="' + (x - 70) + '" y="' + (y - 126) + '">空降</text>'; }
    if (['block', 'clear', 'prime'].includes(o.type) && from) { const [x, y] = ctr(from); a = '<text class="tag" x="' + x + '" y="' + (y + 46) + '">' + { block: '設阻絕', clear: '撤阻絕', prime: '備爆破' }[o.type] + '</text>'; }
    if (on) top += '<g class="rt on">' + a + '</g>';       // 選中的單位：路線加粗、畫在最上層
    else s += '<g class="rt" opacity="' + (dim ? 0.22 : 0.6) + '">' + a + '</g>';
  });
  s += top;
  O.support.forEach(p => { const [x, y] = ctr(p.target); const c = { fire: ['火', '#ff7a1a'], arty: ['砲', '#ffb000'], air: ['空', '#b455e0'] }[p.type]; if (!c) return;
    s += '<g class="supm"><circle cx="' + x + '" cy="' + y + '" r="40" fill="none" stroke="' + c[1] + '" stroke-width="5" stroke-dasharray="10 7"/><circle cx="' + (x + 30) + '" cy="' + (y - 30) + '" r="15" fill="' + c[1] + '"/><text x="' + (x + 30) + '" y="' + (y - 24) + '">' + c[0] + '</text></g>'; });
  return s;
}
function hexAt(px, py) {
  let best = null, bd = MAP.hexS * MAP.hexS;
  for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; const k = G.K(h.c, h.r), c = ctr(k), d = (c[0] - px) * (c[0] - px) + (c[1] - py) * (c[1] - py); if (d < bd) { bd = d; best = k; } }
  return best;
}
// 預定位置：照目前的命令，會換位置的己方單位這回合結束時站在哪一格。地圖上在那一格畫一個半透明的「影子棋子」
// 要同時畫出雙方命令的時候（老師中控台的下令階段、重播的「命令」這一步），回傳雙方的命令
function bothOrders() {
  if (st.view === 'replay' && st.rp && st.rp.step === 0 && st.rec[st.rp.i]) { const O = st.rec[st.rp.i].O; return { blue: cleanOrders(O.blue), red: cleanOrders(O.red) }; }
  if (st.view === 'host' && net.phase === 'plan' && !net.hide) return { blue: cleanOrders(net.ord.blue && net.ord.blue.O), red: cleanOrders(net.ord.red && net.ord.red.O) };
  return null;
}
function ghostList() {
  const both = bothOrders(); let src;
  if (both) src = [['blue', both.blue], ['red', both.red]]; else if (st.view === 'plan' && st.O) src = [[st.side, ord()]]; else return [];
  const S = st.S, by = {}, out = [];
  for (const [sd, o] of src) for (const u of S.units) { const x = o.units[u.id]; if (!x || u.side !== sd || u.str <= 0 || u.out) continue;
    let end = null;
    if (['move', 'road', 'attack'].includes(x.type) && x.path && x.path.length) end = x.path[x.path.length - 1];
    else if (x.type === 'ford') end = G.fordEnd(x.link, u.k); else if (x.type === 'land') end = x.target;
    if (end && end !== u.k) (by[end] = by[end] || []).push({ u, atk: x.type === 'attack' }); }
  for (const k of Object.keys(by)) by[k].forEach((g, i) => { const c = ctr(k); out.push({ id: g.u.id, k, side: g.u.side, text: ushort(g.u), color: ucolor(g.u), atk: g.atk, sel: !both && st.sel === g.u.id, slot: i, n: by[k].length, px: c[0], py: c[1] }); });
  return out;
}
function unitSlots() {
  const S = st.S, plan = st.view === 'plan', out = [], by = {};
  const sel = plan && !st.pend && st.sel && S.units.find(x => x.id === st.sel), tg = sel && !sel.off ? G.options(S, sel).attack : [];
  for (const u of S.units) { if (u.str > 0 && !u.off && !u.out) (by[u.k] = by[u.k] || []).push(u); }
  const atkN = {}; if (plan && st.O) Object.values(ord().units).forEach(x => { if (x.type === 'attack') atkN[x.target] = (atkN[x.target] || 0) + 1; });       // 每一格這回合被幾個己方單位攻擊
  // 剛結算完的那一次重畫：附上這回合走過的路，讓立體地圖上的棋子沿路移動過去，而不是瞬間換位置
  const moving = !!st.fxQueue && st.lastO, was = {}, was0 = {}; (st.before || []).forEach(b => { was[b.id] = b.k; if (b.str != null) was0[b.id] = b.str; });
  const via = u => { if (!moving || !was[u.id] || was[u.id] === u.k) return null; const o = (st.lastO[u.side] || { units: {} }).units[u.id], p = o && o.path ? o.path : [], m = (S.mid || {})[u.id] || u.k; const i = p.indexOf(m); return (i >= 0 ? p.slice(0, i) : []).map(ctr); };
  const foe = S.units.filter(e => e.str > 0 && !e.off && !e.out), aim = u => { let b = null, bd = 1e9; for (const e of foe) { if (e.side === u.side) continue; const dd = G.dist(e.k, u.k); if (dd < bd) { bd = dd; b = e; } } return b ? ctr(b.k) : null; };       // 最近的對手在哪：剛出現的部隊朝那裡擺
  const mid = u => moving && S.mid && S.mid[u.id] && S.mid[u.id] !== u.k ? ctr(S.mid[u.id]) : null;       // 開打前站的那一格（和現在不同，表示打完後撤或前進了）
  for (const k of Object.keys(by)) by[k].forEach((u, i) => { const c = ctr(k), T = TYPES[u.type];
    out.push({ via: via(u), mid: mid(u), aim: aim(u), id: u.id, k, side: u.side, type: u.type, ch: T.ch, no: unitNo(u), str: u.str, str0: moving ? was0[u.id] : undefined, max: T.str, exposed: u.exposed, sel: st.sel === u.id, has: !!(plan && u.side === st.side && ord().units[u.id]), slot: i, n: by[k].length, px: c[0], py: c[1], tgt: u.side !== st.side && tg.includes(k), atkN: u.side !== st.side ? (atkN[k] || 0) : 0 }); });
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
  const sup = plan && st.pend && st.pend.kind === 'sup' ? st.pend.type : null, thr = plan && st.thr && !st.pend && !sel ? threatSets() : null;
  let top = '';
  if (!flat) for (const h of MAP.hexes) { if (h.t === 'water' || h.t === 'void') continue; s += '<polygon class="hxc" points="' + hexPts(G.K(h.c, h.r)) + '"/>'; }       // 立體地圖：白色格線底下先墊一道深色，淺色的市區地面上才看得見
  for (const h of MAP.hexes) {
    const k = G.K(h.c, h.r); if (h.t === 'water') continue;
    let cls = flat ? 'hx t-' + h.t : 'hx d3' + (h.t === 'void' ? ' t-void' : ''), on = false;
    if (op && !sel.off && !st.pend) { if (op.attack.includes(k)) cls += ' o-atk'; else if (k !== sel.k && op.normal[k]) cls += ' o-move'; else if (k !== sel.k && op.road[k]) cls += ' o-road'; else if (op.ford.some(f => f.to === k)) cls += ' o-ford'; on = cls.includes(' o-'); }
    if (landing && landing.includes(k)) { cls += ' o-land' + (dropRisk(k) ? ' o-landr' : ''); on = true; }
    if (thr && h.t !== 'void') { if (thr.atk.has(k)) { cls += ' o-thr'; on = true; } else if (thr.reach.has(k)) { cls += ' o-thr2'; on = true; } }
    if (sup && h.t !== 'void') {
      const es = G.unitsAt(S, k).filter(u => u.side !== st.side);
      if (es.length) { cls += ' o-tgt' + (sup === 'air' && G.inAD(S, G.other(st.side), k) ? ' o-ad' : ''); on = true; }
    }
    if (st.hi.includes(k)) { cls += ' hi'; on = true; }
    const p = '<polygon class="' + cls + '" points="' + hexPts(k) + '"/>'; if (on) top += p; else s += p;
  }
  if (flat) for (const r of MAP.roadlines) { const pts = r.pts.map(p => p.join(',')).join(' '); s += r.cls === 'exp' ? '<polyline class="rdc exp" points="' + pts + '"/><polyline class="rd exp" points="' + pts + '"/><polyline class="rdm" points="' + pts + '"/>' : '<polyline class="rdc" points="' + pts + '"/><polyline class="rd" points="' + pts + '"/><polyline class="rdn" points="' + pts + '"/>'; }
  if (flat) { const P = a => a.map(q => ((q[q.length - 2] - MAP.geo.e0) / MAP.geo.mpp).toFixed(1) + ',' + ((MAP.geo.n1 - q[q.length - 1]) / MAP.geo.mpp).toFixed(1)).join(' '); s += '<polyline class="rdc" points="' + P(MAP.tk.t2) + '"/><polyline class="rd" points="' + P(MAP.tk.t2) + '"/><polyline class="lrt0" points="' + P(MAP.tk.path) + '"/><polyline class="lrt" points="' + P(MAP.tk.path) + '"/>'; for (const st2 of MAP.tk.st) { const [x, y] = P([st2]).split(','); s += '<circle class="lrts" cx="' + x + '" cy="' + y + '" r="5"/>'; } }
  if (flat) { const t = MAP.tunnel; s += '<line class="tun0" x1="' + t.a[0] + '" y1="' + t.a[1] + '" x2="' + t.b[0] + '" y2="' + t.b[1] + '"/><line class="tun" x1="' + t.a[0] + '" y1="' + t.a[1] + '" x2="' + t.b[0] + '" y2="' + t.b[1] + '"/>'; }
  s += top;
  for (const l of Object.values(LINKS)) {
    const a = ctr(l.a), b = ctr(l.b), L = S.links[l.id], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (l.type === 'ford') { s += '<line class="fordl" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>' + (flat ? '<text class="lk ford" x="' + mx + '" y="' + (my - 8) + '">渡河點</text>' : ''); continue; }
    if (l.type === 'tunnel') { if (flat) s += '<text class="lk ' + L.state + '" x="' + mx + '" y="' + (my - 14) + '">' + l.name + (L.state === 'blocked' ? '（阻絕）' : '') + '</text>'; continue; }
    if (flat || l.type !== 'bridge') s += '<line class="lk-case" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/><line class="lk-' + L.state + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
    const label = l.name + (L.state === 'blocked' ? '（阻絕）' : L.state === 'blown' ? '（已炸毀）' : (L.primed ? '（已備爆破）' : ''));
    if (flat) s += '<text class="lk ' + L.state + (L.primed ? ' primed' : '') + '" x="' + mx + '" y="' + (my - 14) + '">' + label + '</text>';
  }
  if (flat) { const [x, y] = ctr(SITE.port), t = portTag(); s += '<text class="anchor" x="' + x + '" y="' + (y + 16) + '">⚓</text>' + (st.S.turn > 3 ? '' : '<g class="porttag"><text class="ph" style="fill:' + t.color + '" x="' + (x - 220) + '" y="' + (y - 200) + '">' + esc(t.head) + '</text><text class="ps" style="fill:' + t.color + '" x="' + (x - 220) + '" y="' + (y - 164) + '">' + esc(t.sub) + '</text></g>'); }
  if (flat) for (const o of OBJ) { const vs = G.VP_SITE.find(v => v[0] === o.k); if (!vs) continue; const [x, y] = ctr(o.k), t = '每回合 +' + vs[2];
    s += '<g class="obj c-' + S.control[o.k] + '"><rect x="' + (x - 30) + '" y="' + (y - 53) + '" width="60" height="22" rx="6"/><text x="' + x + '" y="' + (y - 36) + '">' + t + '</text></g>'; }
  if (flat) for (const h of MAP.hexes) { if (!h.name || h.t === 'water') continue; const [x, y] = ctr(G.K(h.c, h.r)); s += '<text class="pn" x="' + x + '" y="' + (y + 49) + '">' + esc(h.name) + '</text>'; }
  for (const e of G.EXITS) { const [x, y] = ctr(e); s += '<polygon class="exhx" points="' + hexPts(e) + '"/><polygon class="exhx2" points="' + hexPts(e) + '"/>' + (flat ? '<text class="pn exit" x="' + x + '" y="' + (y - 34) + '">突破口 ➜ 往台北</text>' : '<text class="exw" x="' + x + '" y="' + (y + 46) + '">突破口</text>'); }       // 突破口：紅軍單位走到這一格就算往台北突破
  if (plan) s += orderMarks(ord(), st.side, S);
  { const both = bothOrders(); if (both) { try { s += orderMarks(both.blue, 'blue', S) + orderMarks(both.red, 'red', S); } catch (e) { /* 命令格式不完整就先不畫 */ } } }
  if ((st.view === 'result' || st.view === 'over' || st.view === 'host' || (st.view === 'replay' && st.rp && st.rp.step === 1)) && st.lastO && !(st.view === 'host' && net.phase === 'plan')) { const fp = {}; (st.before || []).forEach(b => { fp[b.id] = b.k; }); s += '<g class="past">' + orderMarks(st.lastO.blue, 'blue', S, fp) + orderMarks(st.lastO.red, 'red', S, fp) + '</g>'; }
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
let V3 = null, v3tried = false, v3Key = '';
function drawMap() {
  const S = st.S, svg = $('#map'), wrap = $('#mapwrap');
  if (!S) { svg.innerHTML = ''; return; }
  if (st.v3d && !v3tried) { v3tried = true; try { V3 = window.make3D($('#gl'), MAP, { onPick: pick3, hexAt, onCut: showCut, onCutEnd: cutDone, onFail: v3Fail }); } catch (e) { V3 = null; window.__v3err = String(e && e.stack || e); } if (!V3) st.v3d = false; }
  const use3 = st.v3d && !!V3; wrap.classList.toggle('m3d', use3);
  $('#mapctl').innerHTML = (st.view === 'plan' ? btn('thr', null, st.thr ? '隱藏對方威脅' : '對方威脅範圍', 'thrb' + (st.thr ? ' on' : '')) : '') + (V3 ? btn('cam', 'mode', use3 ? '改成平面' : '改成立體') : '') + (use3 ? btn('cam', 'l', '⟲') + btn('cam', 'r', '⟳') + btn('cam', 'up', '俯') + btn('cam', 'down', '仰') + btn('cam', 'in', '＋') + btn('cam', 'out', '－') + btn('cam', 'reset', '回正') + btn('cam', 'skip', '略過動畫') + btn('cam', 'skin', skinNow() === 'tac' ? '改成電玩風格' : '改成戰術圖台') : '');
  $('#maptip').textContent = use3 ? '拖曳：旋轉　滾輪或兩指：縮放　右鍵或兩指拖曳：平移　畫面不對勁就按「回正」' : '';
  $('#maptip').style.display = use3 ? '' : 'none';
  $('#maplegend').innerHTML = (use3 ? '' : '<span><i class="lt"></i>市區</span><span><i class="lc"></i>舊市區</span><span><i class="lp"></i>港區</span>') + '<span><i class="lr"></i>道路</span><span><i class="lu"></i>隧道</span><span><i class="lf"></i>渡河點</span>';
  if (use3) {
    V3.setSkin(skinNow()); wrap.classList.toggle('tac', skinNow() === 'tac');
    V3.setOverlay('<svg xmlns="http://www.w3.org/2000/svg" width="' + MAP.imgW + '" height="' + MAP.imgH + '" viewBox="0 0 ' + MAP.imgW + ' ' + MAP.imgH + '"><style>' + window.MAPCSS + (skinNow() === 'tac' ? tacCss() : '') + '</style>' + mapLayers(false) + '</svg>');
    { const vk = st.view + '|' + (st.S ? st.S.turn : 0) + '|' + st.side; if (vk !== v3Key) { if (v3Key && st.view === 'plan' && !st.fxQueue && V3.flush) V3.flush(); v3Key = vk; } }       // 進入下令階段時，上一回合的動畫一律已經收完（連線對抗由老師換回合時也一樣）
    const ph = st.fxQueue ? V3.play(st.fxQueue) : null;       // 先排動畫（回傳火力階段多長），棋子等火力打完才開始移動
    const moveEnd = V3.setUnits(unitSlots(), !!st.fxQueue, ph ? ph.fireEnd : 0); if (ph) V3.playClash(moveEnd);       // 移動要多久就等多久，全部到位才開打
    V3.setGhosts(ghostList()); V3.setLinks(S.links);
    if (st.view === 'plan' && !st.fxQueue && V3.cut) {       // 新回合一開始：上一回合抵達的增援先播登場過場，播完（或按略過）才能下令
      if (st.cutSeen !== S.turn) { st.cutSeen = S.turn; const cl = (st.events || []).filter(e => e.k === 'reinf' && e.fx && e.fx.how && S.units.some(u => u.id === e.fx.id && u.str > 0)).map(e => e.fx);
        if (cl.length) { st.cutLock = S.turn; V3.cut(cl); clearTimeout(cutT); cutT = setTimeout(cutDone, 8000 + cl.length * 6500); } }
      V3.reveal();
    } else if (st.view !== 'result' && V3.reveal) V3.reveal();
    cutBar();
    if (V3.setTime) V3.setTime(skinNow() === 'tac' ? 0.5 : Math.max(0, Math.min(1, (Math.min(S.turn, G.TURNS) - 1) / (G.TURNS - 1))));
    sayOrders(); sayReinf();
    { let fc = null;       // 選中的單位：把它本身、目的地、攻擊目標交給立體畫面特別標出來
      if (st.sel && st.view === 'plan' && st.O) { const u = S.units.find(x => x.id === st.sel), g = ghostList().find(x => x.id === st.sel), x = ord().units[st.sel];
        if (u) fc = { id: u.off ? null : u.id, to: g ? [g.px / 100, g.py / 100] : null, atk: x && x.type === 'attack' ? ctr(x.target).map(v => v / 100) : null }; }
      V3.setFocus(fc); }
    const seenN = {}, lb = MAP.hexes.filter(h => h.name && h.t !== 'water' && !seenN[h.name] && (seenN[h.name] = 1)).map(h => { const c = ctr(G.K(h.c, h.r)); return { text: h.name, x: c[0], y: c[1], k: G.K(h.c, h.r) }; });
    for (const v of G.VP_SITE) { const own = S.control[v[0]], sub = { text: '每回合 +' + v[2] + ' 分', bg: own === 'red' ? '#d0312d' : '#1f5fb4' }, L = lb.find(x => x.k === v[0]);       // 得分據點：地名下面掛一塊直立的小牌子，顏色是目前控制的一方
      if (L) L.sub = sub; else { const c = ctr(v[0]); lb.push({ text: '', x: c[0], y: c[1], sub }); } }
    if (st.S && st.S.turn <= 3) { const c = ctr(G.SITE.port), t = portTag(); lb.push({ text: t.head, x: c[0] - 10, y: c[1] - 290, big: true, dark: true, color: t.color, up: 0.2, sub: { text: t.sub, bg: t.bg } }); }       // 標在港口北邊的海面上：港口附近擠滿部隊時才不會擋住棋子
    for (const e of G.EXITS) { const c = ctr(e); lb.push({ text: '突破口 ➜ 往台北（每個單位 +' + G.VP_EXIT + ' 分）', x: c[0], y: c[1] - 70, big: true, dark: true, color: '#ffd0d0', up: 0.95 }); }
    { const c = MAP.tk.campus; lb.push({ text: '★ 淡江大學｜你在這裡！', x: (c[0] - MAP.geo.e0) / MAP.geo.mpp, y: (MAP.geo.n1 - c[1]) / MAP.geo.mpp - 30, big: true, dark: true, color: '#ffe066', up: 0.55 }); }
    { const g = q => [(q[1] - MAP.geo.e0) / MAP.geo.mpp, (MAP.geo.n1 - q[2]) / MAP.geo.mpp], a = g(MAP.tk.st[4]), b = g(MAP.tk.st[1]); lb.push({ text: '淡海輕軌', x: a[0] + 60, y: a[1] - 10, color: '#1f7a45', small: true, up: 0.3 }); lb.push({ text: '台2線（淡金路）', x: b[0] + 70, y: b[1], color: '#7a4a00', small: true, up: 0.15 }); }
    lb.push({ text: '台61線', x: MAP.roadlines[0].pts[20][0], y: MAP.roadlines[0].pts[20][1] - 40, color: '#7a4a00' });
    for (const l of Object.values(LINKS)) { const a = ctr(l.a), b = ctr(l.b), L = S.links[l.id];
      if (l.type === 'ford') lb.push({ text: '渡河點', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 40, color: '#0b4f86' });
      else lb.push({ text: l.name + (L.state === 'blocked' ? '（阻絕）' : L.state === 'blown' ? '（已炸毀）' : (L.primed ? '（已備爆破）' : '')), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - 42 - (l.id === 'tamkang' ? 30 : 0), big: true, dark: true, color: L.state === 'blown' ? '#ff8a80' : (L.state === 'blocked' ? '#ffb347' : (L.primed ? '#ffd866' : '#ffffff')), up: l.id === 'tamkang' ? 1.25 : (l.type === 'bridge' ? 0.55 : 0.62) }); }
    // 戰場外的地名（只是讓人認得出方位）
    for (const [t, e, n] of [['台北市區', 303700, 2772600], ['士林', 302954, 2776181], ['天母', 303449, 2778620], ['社子島', 299419, 2777497], ['新莊', 295410, 2769840], ['板橋', 296730, 2767408], ['基隆河', 301100, 2775500], ['淡水河', 300440, 2772060]]) lb.push({ text: t, x: (e - MAP.geo.e0) / MAP.geo.mpp, y: (MAP.geo.n1 - n) / MAP.geo.mpp, color: /河$/.test(t) ? '#0b4f86' : '#3a4650' });
    for (const [t, e, n, up] of [['捷運淡水信義線', 301500, 2778750, 0.5], ['總統府', 301655, 2770306, 1.02], ['中正紀念堂', 302666, 2769711, 0.86], ['龍山寺', 300445, 2769991, 0.48], ['北門', 301591, 2771169, 0.44], ['台北車站', 302166, 2771172, 0.62], ['圓山大飯店', 303081, 2774576, 0.46]]) lb.push({ text: t, x: (e - MAP.geo.e0) / MAP.geo.mpp, y: (MAP.geo.n1 - n) / MAP.geo.mpp, small: true, color: '#5a2a10', up, dz: 0 });       // 名字浮在地標正上方       // 小地標的名字
    if (V3.himars) lb.push({ text: '海馬士發射陣地', x: V3.himars[0], y: V3.himars[1], small: true, color: '#17468c', up: 0.42, dz: 0 });       // 藍軍多管火箭的發射車（造景）
    V3.setLabels(lb); V3.resize();
    st.fxQueue = null; if (ph) phaseWatch();
  } else { svg.innerHTML = mapLayers(true); st.fxQueue = null; }
}
function camAct(a) {
  if (a === 'skin') { st.skin = skinNow() === 'tac' ? 'game' : 'tac'; safeSet('ts_skin', st.skin); drawMap(); return; }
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
    + '<div class="dim">往台北突破每個單位 +' + G.VP_EXIT + '；藍軍每炸一座橋，紅軍 +' + G.VP_BLOW + '；每殲滅對方一個單位 ±' + G.VP_KILL + '。</div>'
    + '<div class="portl">' + portLine() + '</div><div class="dim rf"><b>增援：</b>紅軍占領台北港連續兩回合後，每回合上岸 1 個重裝營（已上岸 ' + (S.reinf || 0) + ' 個）。藍軍增援分三批：第 2 回合機步二營、戰車二營到關渡大橋東端，66 旅陸戰一營從林口出動、99 旅陸戰一營在紅軍灘頭南邊逆登陸、特戰營機降淡海新市鎮' + (S.turn > 2 ? '（已到）' : '') + '；第 3 回合戰車三營到蘆洲' + (S.turn > 3 ? '（已到）' : '') + '；第 4 回合後備營到蘆洲、三重、北投' + (S.turn > 4 ? '（已到）' : '') + '。紅軍另有兩棲裝甲營在第 3、4 回合上岸。</div></div>';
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
  if (o.type === 'ford') return (o.path && o.path.length ? '經' + G.hexName(o.path[o.path.length - 1]) + '渡河到 ' : '強渡到 ') + G.hexName(G.fordEnd(o.link, u.k));
  if (o.type === 'land') return '空降 ' + G.hexName(o.target);
  return ({ block: '設阻絕：', clear: '撤阻絕：', prime: '準備爆破：' })[o.type] + LINKS[o.link].name;
}
function orderText(S, u, o) {
  if (!o) return '原地固守';
  if (o.type === 'move') return '移動到' + G.hexName(o.path[o.path.length - 1]);
  if (o.type === 'road') return '走大路趕到' + G.hexName(o.path[o.path.length - 1]);
  if (o.type === 'attack') return (o.path && o.path.length ? '先推進到' + G.hexName(o.path[o.path.length - 1]) + '，再' : '') + '攻擊' + G.hexName(o.target) + '的' + foes(S, u, o.target) + '（' + (o.hold ? '打完留在原地' : '打贏就前進占領') + '）';
  if (o.type === 'ford') return o.path && o.path.length ? '先走到' + G.hexName(o.path[o.path.length - 1]) + '，再渡河到' + G.hexName(G.fordEnd(o.link, u.k)) : '從' + G.fordName(o.link) + '渡河';
  if (o.type === 'land') return '空降到' + G.hexName(o.target);
  return { block: '設置阻絕：', clear: '撤除阻絕：', prime: '準備爆破：' }[o.type] + LINKS[o.link].name;
}
// 這回合已經排好的攻擊：每一處的戰力比預估，讓玩家知道夠不夠、還缺什麼
function oddsBox() {
  const S = st.S, o = ord(), ts = [...new Set(Object.values(o.units).filter(x => x.type === 'attack').map(x => x.target))]; if (!ts.length) return '';
  let s = '<div class="box odds"><b>這回合的攻擊，打得下來嗎？</b><div class="dim">記一件事就好：<b>我方戰力要有對方的 2 倍</b>，才能把對方趕走、占領那一格。</div>';
  for (const t of ts) { const e = G.estimate(S, o, st.side, t); if (!e) continue; s += oddsCard(t, e); }
  return s + '<div class="dim">這是照目前的命令估的。實際結果還要看對方這回合怎麼動，另外有一點運氣成分。</div></div>';
}
const f1 = x => (Math.round(x * 10) / 10).toString();
const VERD = [['打不下來', 'bad'], ['打不下來，但磨得動（二換一）', 'bad'], ['只能互相消耗，占不到', 'mid'], ['打得下來', 'ok'], ['穩穩拿下', 'ok'], ['一舉擊潰', 'ok']];
const WHY = { '步兵在開闊地打不動裝甲': '我方步兵在開闊地打戰車，戰力減半', '裝甲不利市區': '我方戰車開進市區，戰力減半', '裝甲衝擊開闊地': '我方戰車在開闊地衝鋒，戰力 1.5 倍', '隔河強渡': '我方隔著河打，戰力減半',
  '攻方被壓制': '我方被壓制，戰力減半', '攻方兵力不足': '我方單位已經有損失，戰力跟著變少', '守方被壓制': '對方被火力壓制，戰力減半', '守方有地形掩蔽': '對方躲在市區或山地，戰力加倍' };
const chanceWord = p => p >= 0.99 ? '幾乎確定' : p >= 0.8 ? '很高（6 次裡約 5 次）' : p > 0.1 ? '很低（6 次裡約 1 次）' : '幾乎沒有';
const lossWord = n => n ? '損失 ' + n + ' 點' : '沒有損失';
function oddsCard(t, e) {
  const need = e.D * 2, v = VERD[e.idx], c = G.CRT[e.idx], lack = need - e.A;
  let s = '<div class="od od' + e.idx + '"><div class="ot"><span>打<b>' + G.hexName(t) + '</b></span><span class="ov ' + v[1] + '">' + v[0] + '</span></div>';
  s += '<div class="og"><i class="' + v[1] + '" style="width:' + Math.round(Math.min(1, e.A / need) * 100) + '%"></i></div>';
  s += '<div class="on">我方戰力 <b>' + f1(e.A) + '</b>（' + e.n + ' 個單位合計）　要打下來需要 <b>' + f1(need) + '</b><small>（對方 ' + f1(e.D) + ' 的 2 倍）</small></div>';
  s += '<div class="ol">最可能的結果：我方' + lossWord(c.a) + '、對方' + lossWord(c.d) + '，' + (c.r ? '<b class="g">對方被趕走，我方占領這一格。</b>' : '<b class="r">對方守住這一格。</b>') + '</div>';
  s += '<div class="ol">成功占領的機會：<b>' + chanceWord(e.pWin) + '</b></div>';
  if (e.idx < 3) { s += '<div class="oh"><b>怎樣才打得下來</b><ul><li>多派幾個單位一起打這一格（戰力會相加）：還差 <b>' + f1(lack) + '</b> 點。</li>';
    if (!e.sup) s += '<li>先用「' + supName('fire', st.side) + '」' + (st.side === 'blue' && supLeft('arty') + ord().support.filter(x => x.type === 'arty').length > 0 ? '、「砲兵營射擊」' : '') + '或「空中支援」打這一格：對方戰力減半，門檻降到 ' + f1(e.D) + '，' + (e.A >= e.D ? '<b class="g">照現在的兵力就夠了。</b>' : '還差 ' + f1(e.D - e.A) + ' 點。') + '</li>';
    s += '</ul></div>'; }
  const why = e.why.map(w => WHY[w] || w); if (e.amb && e.pWin < 1) why.push('舊市區巷戰：沒打下來的話，我方多損失 1 點');
  if (why.length) s += '<div class="dim">這次的加減分：' + why.join('；') + '。</div>';
  return s + '<details class="omore"><summary>看各種結果的機率</summary>' + oddsBar(e) + '</details></div>';
}
// ---------- 藍軍專用：炸橋 ----------
// 每座橋一張卡：上面一排三個步驟（工兵到位 → 裝炸藥 → 引爆），亮著的是現在該做的那一步；底下只放一顆「下一步」的按鈕
const BANKN = { A: '左岸（八里、台北港這一側）', B: '右岸（淡水、關渡這一側）' };
const blueEngs = () => st.S.units.filter(u => u.side === 'blue' && u.type === 'eng' && u.str > 0 && !u.off && !u.out);
const inPrimeRange = (k, id) => { const l = LINKS[id]; return [l.a, l.b].some(e => H[e].bank === H[k].bank && G.dist(e, k) <= 2); };
const redOnEnd = id => { const l = LINKS[id]; return [l.a, l.b].some(k => G.unitsAt(st.S, k).some(u => u.side === 'red')); };
// 工兵連這回合往這座橋走：走得到橋頭 2 格內就停在那裡，走不到就盡量靠近
function engRoute(u, id) {
  const S = st.S, op = G.options(S, u), l = LINKS[id], ks = [...new Set(Object.keys(op.normal).concat(Object.keys(op.road)))].filter(k => plannedAt(k, u.id).length < G.STACK);
  const home = [l.a, l.b].some(e => H[e].bank === H[u.k].bank);       // 橋有一端跟工兵在同一岸：就走那一端，不要過河跑到對岸去
  const sc = k => { const same = [l.a, l.b].filter(e => H[e].bank === H[k].bank); return (same.length ? Math.min(...same.map(e => G.dist(e, k))) : 20 + Math.min(G.dist(l.a, k), G.dist(l.b, k))) + (home && H[k].bank !== H[u.k].bank ? 40 : 0); };
  let best = null, bs = sc(u.k);
  for (const k of ks) { const v = sc(k); if (v <= 2 && bs <= 2) { if (v > bs) { bs = v; best = k; } continue; } if (v < bs) { bs = v; best = k; } }       // 已經進到 2 格內就不用再貼近橋頭，留在比較安全的位置
  return best ? { k: best, ok: bs <= 2, order: op.normal[best] ? { type: 'move', path: op.normal[best] } : { type: 'road', path: op.road[best] } } : null;
}
function bridgeBox() {
  const S = st.S, o = ord(), engs = blueEngs();
  let s = '<div class="sec">炸橋</div><div class="box brg">';
  s += '<details class="bhow"' + (st.bhowOff ? '' : ' open') + '><summary>💡 炸橋要怎麼做？（三個步驟）</summary><ol>'
    + '<li><b>工兵到位：</b>工兵連走到橋頭 2 格內（要和橋頭同一岸）。</li>'
    + '<li><b>裝炸藥：</b>選工兵連後，按橘紅色的「💥 準備爆破」，工兵連花一整個回合裝好。</li>'
    + '<li><b>引爆：</b>之後任何一回合都能按「引爆」，那回合一開始橋就斷。</li></ol>'
    + '<div class="bq"><b>工兵離開了還能炸嗎？</b>可以。炸藥裝好就一直有效，工兵連不必守在橋頭。</div>'
    + '<div class="bq"><b>什麼時候炸不了？</b>紅軍站上橋的任何一端，就來不及了。</div></details>';
  for (const id of ['tamkang', 'guandu']) {
    const L = S.links[id], nm = LINKS[id].name, blown = L.state === 'blown', near = engs.find(u => inPrimeRange(u.k, id)), eng = near || engs[0];
    const xo = eng && o.units[eng.id], priming = engs.find(u => o.units[u.id] && o.units[u.id].type === 'prime' && o.units[u.id].link === id), det = o.detonate.includes(id);
    const step = blown ? 4 : L.primed ? 3 : near ? 2 : 1;       // 現在該做第幾步
    const dot = (n, t) => '<span class="bs' + (step > n ? ' done' : step === n ? ' now' : '') + '"><i>' + (step > n ? '✔' : n) + '</i>' + t + '</span>';
    s += '<div class="bri' + (det ? ' det' : '') + '"><div class="brh"><b>' + nm + '</b><span class="bst ' + (blown ? 'x' : L.primed ? 'ok' : '') + '">' + (blown ? '已炸毀' : L.primed ? '炸藥已裝好，隨時可以引爆' : '橋還完好') + '</span></div>';
    s += '<div class="bsteps">' + dot(1, '工兵到位') + '<em></em>' + dot(2, '裝炸藥') + '<em></em>' + dot(3, '引爆') + '</div>';
    if (blown) s += '<div class="dim">這座橋已經斷了，雙方都不能再走。</div>';
    else if (step === 3) {
      if (redOnEnd(id)) s += '<div class="bwarn">紅軍已經占住橋頭，現在炸不了。要先把橋頭的紅軍打退。</div>';
      else if (det) s += '<div class="bnow">✔ 已決定：這回合一開始就引爆。</div>' + btn('det', id, '取消引爆', 'sm');
      else s += '<div class="dim">炸藥已經裝好，工兵連可以離開。想炸的那一回合再按下面的按鈕；不按就一直留著。</div>' + btn('det', id, '按這裡：💥 引爆' + nm + '<small>這回合一開始就炸；紅軍 +' + G.VP_BLOW + ' 分，橋永久不能通行。送出命令前會再跟你確認一次</small>', 'det');
    } else if (!engs.length) s += '<div class="bwarn">工兵連已經失去戰力，沒辦法再裝炸藥。</div>';
    else if (step === 2) {
      if (priming) s += '<div class="bnow">✔ 已下令：' + esc(priming.label) + '這回合裝炸藥。送出命令、這回合結算完，下一回合起就能引爆。</div>' + btn('hold1', priming.id, '取消', 'sm');
      else s += '<div class="dim">' + esc(near.label) + '已經在橋頭附近（' + G.hexName(near.k) + '），可以開始裝炸藥了。</div>' + btn('engx', near.id + '|prime:' + id, '按這裡：叫' + esc(near.label) + '裝炸藥<small>要花一整個回合，這回合工兵不能做別的事；下一回合起才能引爆</small>', 'go');
    } else {
      const r = engRoute(eng, id), going = xo && (xo.type === 'move' || xo.type === 'road') && r && xo.path[xo.path.length - 1] === r.k;
      s += '<div class="dim">工兵連現在在' + G.hexName(eng.k) + '，離這座橋太遠。要走到橋頭 2 格內（而且跟橋頭同一岸）才能裝炸藥。</div>';
      if (going) s += '<div class="bnow">✔ ' + esc(eng.label) + '這回合前往' + G.hexName(r.k) + (r.ok ? '，到了之後下一回合就能裝炸藥。' : '，還要再走一回合才到得了。') + '</div>' + btn('hold1', eng.id, '取消', 'sm');
      else if (r) s += btn('enggo', eng.id + '|' + id, '按這裡：派' + esc(eng.label) + '過去<small>' + (r.ok ? '這回合走得到' + G.hexName(r.k) + '，下一回合就能裝炸藥' : '這回合先走到' + G.hexName(r.k) + '，下一回合再繼續') + '</small>', 'go');
      else s += '<div class="bwarn">工兵連這回合走不過去（路被擋住或被壓制）。</div>';
    }
    s += '</div>'; }
  return s + '<div class="dim">炸橋擋得住紅軍的戰車，但自己人也過不去，而且紅軍會加分。工兵連也可以只「設置阻絕」（暫時封橋，之後能撤除）：先在上面的部隊清單點工兵連。</div></div>';
}
// 送出命令前：這回合決定引爆的橋，逐座說清楚會發生什麼
function detList() { const S = st.S, o = st.O && st.O[st.side]; return st.side === 'blue' && o ? o.detonate.filter(id => S.links[id] && S.links[id].primed && S.links[id].state !== 'blown') : []; }
function detBox() {
  const S = st.S, o = ord(), dets = detList(), live = S.units.filter(u => u.str > 0 && !u.off && !u.out), names = us => us.map(u => esc(u.label)).join('、');
  let s = '<div class="box detbox"><b>⚠ 你這回合下了引爆命令</b><div class="dim">橋一炸就回不去了。送出之前，先看清楚這個決定的利害。</div>';
  for (const id of dets) { const l = LINKS[id], other = id === 'tamkang' ? 'guandu' : 'tamkang', OL = S.links[other], otherGone = OL.state === 'blown' || dets.includes(other);
    const blueA = live.filter(u => u.side === 'blue' && H[u.k].bank === 'A'), blueB = live.filter(u => u.side === 'blue' && H[u.k].bank === 'B');
    const redA = live.filter(u => u.side === 'red' && H[u.k].bank === 'A'), redArmA = redA.filter(u => TYPES[u.type].armor), redB = live.filter(u => u.side === 'red' && H[u.k].bank === 'B');
    const crossing = live.filter(u => { if (u.side !== 'blue') return false; const x = o.units[u.id], p = x && x.path ? [u.k].concat(x.path) : []; for (let i = 1; i < p.length; i++) if ((p[i - 1] === l.a && p[i] === l.b) || (p[i - 1] === l.b && p[i] === l.a)) return true; return false; });
    s += '<div class="dbr"><div class="dbt">💥 引爆' + l.name + '</div>';
    if (redOnEnd(id)) { s += '<div class="dbad"><b>這回合炸不成：</b>紅軍已經占住橋頭。命令會白白落空。</div></div>'; continue; }
    s += '<div class="dsec bad"><b>代價</b><ul>';
    s += '<li>紅軍立刻得 <b>' + G.VP_BLOW + ' 分</b>。</li><li>這座橋<b>永久不能通行</b>，工兵也修不回來。</li>';
    if (crossing.length) s += '<li><b>你自己的命令會被擋住：</b>' + names(crossing) + '這回合要過這座橋，但橋在回合一開始就炸了，他們會停在橋頭過不去。</li>';
    if (blueA.length) s += '<li><b>友軍的退路：</b>' + BANKN.A + '還有 ' + blueA.length + ' 個藍軍單位（' + names(blueA) + '）。' + (otherGone ? '另一座橋' + (dets.includes(other) ? '這回合也要炸' : '也已經斷了') + '，他們<b>會被留在左岸、退不回右岸</b>，右岸的部隊也過不去支援。' : '這座橋一斷，他們只剩' + LINKS[other].name + '可以撤回右岸' + (OL.state === 'blocked' ? '（目前還設著阻絕）' : '') + '。') + '</li>';
    else s += '<li>友軍的退路：' + BANKN.A + '目前沒有藍軍，沒有人會被切斷。</li>';
    if (otherGone) s += '<li>兩座橋都斷了之後，兩岸只能靠渡河點往來：陸戰營、特戰營可以自己過，其他單位要有工兵連在渡河點旁邊才過得去。' + (blueB.length ? '右岸的 ' + blueB.length + ' 個藍軍單位很難再回頭反攻左岸。' : '') + '</li>';
    s += '</ul></div><div class="dsec good"><b>好處</b><ul>';
    s += '<li>紅軍在' + BANKN.A + '有 ' + redA.length + ' 個單位' + (redArmA.length ? '，其中 ' + redArmA.length + ' 個是戰車或重裝營（' + names(redArmA) + '）：它們不能再從這裡過河' + (otherGone ? '，兩座橋都斷了就只剩步兵能從渡河點強渡。' : '，只能繞去' + LINKS[other].name + '。') : '。') + '</li>';
    if (redB.length) s += '<li>提醒：紅軍已經有 ' + redB.length + ' 個單位在' + BANKN.B + '（' + names(redB) + '），炸橋擋不住已經過河的部隊。</li>';
    s += '</ul></div></div>'; }
  return s + btn('submit3', null, '確定引爆，送出命令', 'primary danger') + btn('detno', null, '先不炸：取消引爆，回去改命令', 'ghost') + '</div>';
}
function planPanel() {
  const S = st.S, o = ord(), side = st.side;
  if (st.askDet && !detList().length) st.askDet = false;
  if (st.askDet) return '<div class="who ' + side + '">' + SIDE[side] + '下令</div>' + detBox();
  if (st.ask) return '<div class="who ' + side + '">' + SIDE[side] + '下令</div>' + confirmBox();
  let s = '<div class="who ' + side + '">' + SIDE[side] + '下令' + (st.ctl[other(side)] === 'human' ? '（請不要讓對方看到）' : '') + '</div>' + triviaBox() + scoreBox();
  const sel = st.sel && S.units.find(x => x.id === st.sel);
  if (st.pend) {
    s += '<div class="box hint">' + (st.pend.kind === 'land' ? '請在地圖上點選空降地點（紫色的格子，整張地圖都有）：任何陸地格都可以，只要那一格沒有對方部隊、還站得下；一回合最多空投 ' + G.DROP_MAX + ' 個單位。空降部隊站上突破口不算分。' : '請在地圖上點選「' + supName(st.pend.type, side) + '」的目標格。亮起來的格子都打得到：那一格每個單位各損失 ' + (st.pend.type === 'air' ? G.AIR_DMG : G.FIRE_DMG) + ' 點，整格被壓制。' + (st.pend.type === 'air' ? '紫色虛線框的格子在對方防空範圍內（' + (st.side === 'red' ? '淡水、關渡大橋東端' : '灘頭、紅軍占領的台北港') + ' 3 格內），有一半機率被攔截。' : '')) + '</div>';
    if (st.pend.kind === 'land') s += '<div class="dim"><i class="lgland"></i>紫色：周圍沒有對方部隊　<i class="lgland r"></i>粉紅色：旁邊就有對方部隊，落地就接敵，下回合可能被圍攻</div>' + btn('hold', null, '取消空降，留在場外待命', 'ghost');
    if (st.pend.kind === 'sup') s += '<div class="sec">可以打的目標（點一下直接下令）</div>' + fireTargets(st.pend.type);
  } else if (sel) {
    const T = TYPES[sel.type], op = G.options(S, sel);
    s += '<div class="box unit ' + side + '"><div class="un">' + esc(sel.label) + '</div><div class="ud">攻擊力 ' + (sel.str < T.str ? '<b class="warn">' + (Math.round(T.atk * sel.str / T.str * 10) / 10) + '</b>（滿編 ' + T.atk + '）' : T.atk) + '　兵力 ' + sel.str + ' / ' + T.str + '　移動 ' + G.mpOf(S, sel) + '（大路 ' + G.roadOf(S, sel) + ' 格）' + (sel.exposed ? '　<span class="warn">已暴露：' + esc(sel.why) + '</span>' : '') + '</div>';
    s += '<div class="cur">目前命令：' + orderText(S, sel, o.units[sel.id]) + '</div>';
    if (UNITINFO[sel.type]) s += '<details class="uintro" open><summary>🪖 這是什麼部隊？</summary>' + unitIntro(sel.type, sel) + '</details>';
    if (o.units[sel.id]) s += btn('hold', null, '✕ 取消這個單位的命令', 'cancelb');
    if (!sel.off) {
      { const hx = MAP.hexes.find(h => G.K(h.c, h.r) === sel.k), far = Math.max(0, ...Object.values(op.road).map(p => p.length)), N = [];
        if (T.art) N.push('要它開火，按下面「支援」裡的「砲兵營射擊」。');
        if (T.drop && G.EXITS.includes(sel.k)) N.push('<b>它站在突破口上，但空降部隊不算突破：</b>要地面部隊從灘頭一路打通過來才算分，所以它會留在地圖上、不得分。');
        if (T.amph) { const go = op.ford.filter(f => !op.attack.includes(f.to)), blk = op.ford.length - go.length, here = go.some(f => !f.path);
          const rule = '渡河算 2 點移動力，上岸後這回合不能再走；對岸有藍軍的格子不能上岸；走到河邊時如果已經遭遇藍軍（接敵）就得停下，渡不過去。';
          if (go.length) N.push('<b>兩棲裝甲營：這回合可以渡河。</b>按下面的「渡河 →」，或直接點對岸亮藍色的格子' + (here ? '。' : '——它現在不在河邊也沒關係，一道命令會先走到河邊、再游到對岸。') + '不用靠橋或渡河點。<br>' + rule + (blk ? '<br>對岸有藍軍的那幾格只能隔河攻擊（攻擊力減半）。' : ''));
          else if (sel.suppressed) N.push('<b>兩棲裝甲營：這回合被火力壓制，不能渡河。</b>');
          else if (blk) N.push('<b>兩棲裝甲營：<span class="warn">對岸能上岸的格子現在都有藍軍</span>，不能直接開過去。</b>只能隔河攻擊（攻擊力減半），或沿著河岸換一段再渡。');
          else N.push('<b>兩棲裝甲營：這回合還渡不了河。</b>離河邊太遠，或河邊那一格已經貼著藍軍。先往淡水河邊靠（例如八里、淡江大橋南端、關渡大橋西端），下一回合再渡。面海的格子（台北港、灘頭）不算河邊。<br>' + rule); }
        if (sel.suppressed) N.push('<b class="warn">被火力壓制</b>：這回合最多走一格，攻防減半。');
        if (hx && !hx.road) N.push('它現在不在道路上：要先走到旁邊的道路格「上路」（這一步算兩格），再沿路前進。');
        N.push('走大路這回合最遠 ' + far + ' 格（滿額 ' + G.roadOf(S, sel) + ' 格）。途中遭遇敵方部隊（接敵）就必須停下，所以前面有對方時走不遠；舊市區一格算兩格。');
        s += '<div class="dim why">' + N.join('<br>') + '</div>'; }
      if (op.eng.length) { s += '<div class="engbox"><div class="engh">⚠️ 工兵任務（只有工兵能做）</div>';
        op.eng.forEach(e => { s += btn('eng', e.act + ':' + e.link, ({ block: '⚠️ 設置阻絕：', clear: '⚠️ 撤除阻絕：', prime: '💥 準備爆破：' })[e.act] + LINKS[e.link].name + '<small>' + ({ block: '這回合封住通道，雙方都過不去；之後可以撤除，紅軍不加分', clear: '拆掉阻絕，恢復通行', prime: '花一回合裝好炸藥，之後才能引爆；引爆時紅軍 +' + G.VP_BLOW + ' 分，橋從此不能通行' })[e.act] + '</small>', e.act === 'prime' ? 'engb boom' : 'engb'); });
        s += '</div>'; }
      s += '<div class="legend"><span><i class="lg move"></i>一般移動（慢，哪裡都能走）</span><span><i class="lg road"></i>走大路（快，只能沿道路）</span><span><i class="lg atk"></i>攻擊</span></div>';
      op.attack.forEach(k => { s += btn('atk', k, '攻擊 → ' + G.hexName(k) + '（' + G.unitsAt(S, k).map(e => e.label).join('、') + '）' + (op.atkPath[k].length ? '<small>先靠上去，同一回合就打</small>' : '') + atkPreview(sel, k, op), 'atkb'); });
      // 會合：這回合走得到、已經有一個自己人的格子
      Object.keys(Object.assign({}, op.road, op.normal)).filter(k => k !== sel.k && plannedAt(k, sel.id).length === 1).forEach(k => {
        s += btn('join', k, '會合 → ' + G.hexName(k) + '（和' + plannedAt(k, sel.id).map(e => e.label).join('、') + '同一格）' + (op.normal[k] ? '' : '<small>走大路</small>'), 'joinb'); });
      { const fo = op.ford.filter(f => !op.attack.includes(f.to)), via = fo.filter(f => f.path).sort((a, b) => a.path.length - b.path.length);       // 直接渡河的全部列出；要先走一段的最多列 4 個（其餘直接點地圖上亮藍色的格子）
        fo.filter(f => !f.path).concat(via.slice(0, 4)).forEach(f => { s += btn('fordgo', f.link, (f.path ? '先走到' + G.hexName(f.from) + '，再渡河 → ' : '渡河 → ') + G.hexName(f.to), 'fordb'); });
        if (via.length > 4) s += '<div class="dim">對岸其他亮藍色的格子也可以直接點。</div>'; }
    }
    const cur = o.units[sel.id]; if (cur && cur.type === 'attack') s += '<div class="dim why">攻擊的對象是「那一格」，不是某一支部隊。雙方同時行動、先移動後交戰：對方如果同一回合撤走，這次攻擊會撲空，我軍前進占領那一格，不會追上去。</div>' + btn('adv', sel.id, cur.hold ? '目前：打完留在原地（按一下改成前進占領）' : '目前：打贏就前進占領（按一下改成留在原地）', 'ghost');
    s += '</div>';
  } else s += '<div class="box hint">點自己的棋子，再點地圖上亮起來的格子下命令：紅色的對手可以直接下令攻擊（還沒貼上去的會先靠過去再打）。沒下命令的棋子會原地固守。一格可以站兩個單位。</div>';
  s += oddsBox() + threatBox() + sitesBox();
  // 棋子清單
  s += '<div class="sec ulh"><span>部隊（已下命令的右邊有 ✕ 可以取消）</span>' + (Object.keys(o.units).length ? btn('cancelAll', null, '全部取消', 'x') : '') + '</div><div class="ulist">';
  for (const u of myUnits()) s += '<div class="urow"><button style="box-shadow:inset .4rem 0 0 ' + ucolor(u) + '" class="ui ' + (st.sel === u.id ? 'on' : '') + (o.units[u.id] ? ' has' : '') + '" data-a="sel" data-arg="' + u.id + '"><b>' + TYPES[u.type].ch + '</b><span class="un">' + esc(u.label) + '<small class="' + (o.units[u.id] ? 'ms' : 'ms idle') + '">' + mission(S, u, o.units[u.id]) + '</small></span></button>' + (o.units[u.id] ? btn('cancel', u.id, '✕', 'ux') : '') + '</div>';
  s += '</div>';
  // 支援
  s += '<div class="sec">支援</div><div class="sups">';
  { const artAlive = S.units.some(u => u.side === side && u.type === 'art' && u.str > 0 && !u.off);
    (side === 'blue' ? ['fire', 'arty', 'air'] : ['fire', 'air']).forEach(t => { const n = supLeft(t), note = t === 'air' ? (side === 'blue' ? 'AH-64 攻擊直升機' : '轟-6 轟炸機') + '，整場剩 ' + n + ' 次' : t === 'arty' ? (artAlive ? '這回合還能用 ' + n + ' 次。砲兵營被擊潰、失去戰力後就無法使用' : '砲兵營已被擊潰、失去戰力，無法使用') : '每回合都有，這回合還能用 ' + n + ' 次';
      s += btn('sup', t, supIcon(t, side) + '<span class="stx">' + supName(t, side) + '<small>' + note + '</small></span>', 'supb ' + t + (st.pend && st.pend.type === t ? ' on' : ''), n <= 0); }); }
  s += '</div>';
  o.support.forEach((p, i) => { s += '<div class="chip"><span class="cl">' + supShort(p.type, side) + ' → ' + G.hexName(p.target) + '</span>' + btn('unsup', i, '取消', 'x') + '<small>' + fireEffect(p.target, p.type) + '</small></div>'; });
  if (side === 'blue') s += bridgeBox();
  if (ONLINE && net.deadline) s += '<div class="cd">剩下 <b id="cd">' + fmt(remain()) + '</b></div>';
  s += btn('submit', null, '命令下完了，送出', 'primary ' + side);
  return s;
}
function cardHtml(key) { const c = CARDS[key]; return '<div class="card"><div class="ct">概念卡｜' + c[0] + '</div><div>' + c[1] + '</div>' + (c[2] ? '<div class="src">' + c[2] + '</div>' : '') + '</div>'; }
// 部隊沒走到指定位置時，在那一則紀錄底下補一句原因
const HALT = {
  met: '對方部隊站著的格子不能直接走進去，要下「攻擊」命令把它趕走才過得去。',
  zoc: '規則「接敵就停」——前進途中遭遇敵方部隊（接敵）就必須停下，不能從對方眼前穿過去。想繼續前進，要先把它打退。',
  block: '橋被炸斷、路上有阻絕，或部隊被壓制時就過不去。可以改走別條路，或先派工兵排除。',
  sup: '被遠程火力或空中支援打中的部隊，那一回合會被壓制：最多只能走一格，攻防也減半。',
  full: '一格最多站兩個單位。下令時讓前面的部隊先移開，或改走旁邊的格子。',
  late: '攻擊之前要先走到目標旁邊。路上被擋住或距離太遠，這回合就打不到。' };
function evList() {
  let s = '<div class="evs">';
  const hideOver = !revealed();
  if (!st.events.some(e => e.k !== 'moved' && !(hideOver && e.k === 'over'))) s += '<div class="ev">這回合雙方都沒有接觸。</div>';
  st.events.forEach((e, i) => { if (e.k === 'moved' || (hideOver && e.k === 'over')) return; s += '<div class="ev k-' + e.k + (e.halt ? ' halt' : '') + '" data-a="hi" data-arg="' + i + '">' + (e.halt ? '<b class="hl">⚠ 沒走到指定位置</b>' : '') + esc(e.text) + (e.halt && HALT[e.halt] ? '<small class="calc">為什麼：' + HALT[e.halt] + '</small>' : '') + (e.calc ? '<small class="calc">算式：' + esc(e.calc) + '</small>' : '') + '</div>'; });
  return s + '</div><div class="dim">點一則紀錄，地圖上會標出位置。</div>';
}
// 增援登場的回合：把三支部隊是誰、在哪裡、怎麼來的、能做什麼，集中寫在一張卡上
const RFTXT = {
  march: ['從駐地出動', '林口在紅軍灘頭的南邊，中間隔著山地，趕到灘頭要好幾回合。它不一定要趕去決戰：光是出現在紅軍後方，紅軍就得分兵提防。'],
  landing: ['逆登陸（跨區增援）', '別的防區派來的部隊走海路，繞到紅軍灘頭的南邊上岸。紅軍把兵力往前推的時候，後方的灘頭和港口就空了；從背後上岸，可以逼紅軍回頭。'],
  heli: ['機降', '搭運輸直升機直接飛到淡水這一側落地，不用走被堵住的橋和路。好處是快；代價是只帶得了輕裝備，碰上戰車會吃虧。'] };
function reinfBox() {
  const es = st.events.filter(e => e.k === 'reinf' && e.fx && RFTXT[e.fx.how]); if (!es.length) return '';
  let s = '<div class="box rf"><b>★ 藍軍增援登場</b><div class="dim">下面這幾支部隊在這回合結束時抵達。按「下一回合」後會先播一段登場動畫，播完就可以對它們下令。</div>';
  es.forEach((e, i) => { const T = TYPES[(st.S.units.find(u => u.id === e.fx.id) || {}).type] || {}, x = RFTXT[e.fx.how];
    s += '<div class="rfi" data-a="hi" data-arg="' + st.events.indexOf(e) + '"><span class="rfk">' + (T.ch || '援') + '</span><div><b>' + esc(e.fx.label) + '</b>　' + x[0] + '<div class="rfw">位置：' + G.hexName(e.hexes[0]) + '　戰力 ' + (T.atk || 3) + '、兵力 ' + (T.str || 3) + '</div><div class="dim">' + x[1] + '</div></div></div>'; });
  s += '<div class="dim"><b>怎麼用：</b>這幾個營人不多，正面硬碰重裝營會吃虧。拿來從背後牽制、搶回沒人守的要點，逼紅軍分兵回頭，最划算。</div>';
  return s + '</div>';
}
function resultPanel() {
  const S = st.S; let s = '<div class="who res">第 ' + st.lastTurn + ' 回合結算</div>' + scoreBox();
  const rfb = reinfBox();
  st.newCards.forEach(k => { if (rfb && RFTXT[k]) return; s += cardHtml(k); });
  s += rfb + evList();
  if (S.over) s += '<div class="box hint"><b>推演到這裡結束。</b>先看完上面這一回合的戰報；' + (ONLINE && net.role !== 'ref' ? '勝負由老師按「遊戲結算」公布。' : '準備好了，再按下面的「遊戲結算」公布勝負與戰後檢討。') + '</div>';
  if (ONLINE && net.role !== 'ref') s += '<div class="box hint">' + (S.over ? '等待老師公布遊戲結算。' : '等待老師進入下一回合。') + '</div>';
  else s += btn('next', null, S.over ? '遊戲結算' : '下一回合', 'primary');
  return s;
}
function reviewPanel() {
  const S = st.S, R = S.stats, w = S.over.winner;
  let s = '<div class="who ' + w + '">' + SIDE[w] + (S.over.level || '獲勝') + '</div><div class="box">' + esc(S.over.why) + '</div>';
  { const km = keyMoment(); if (km) s += '<div class="box keym"><b>★ 這一局的關鍵一刻：第 ' + km.turn + ' 回合</b>（紅軍戰果 ' + (km.got >= 0 ? '+' : '') + km.got + ' 分）<div>' + km.q + '</div>' + btn('rp_key', null, '▶ 重播這一回合', 'sm') + '</div>'; }
  s += '<div class="afterb">' + (st.rec.length ? btn('rp_start', null, '▶ 戰場重播<small>從第 ' + st.rec[0].turn + ' 回合起，逐回合看雙方的命令與交戰</small>', 'big') : '') + btn('card', null, (st.cardUrl ? '收起戰報卡' : '★ 戰報卡') + '<small>一張圖總結這一局，可以存下來分享</small>', 'big') + '</div>';
  if (st.cardUrl) s += '<div class="box cardbox"><img class="cardimg" src="' + st.cardUrl + '" alt="戰報卡"><a class="dl" href="' + st.cardUrl + '" download="淡水河口紅藍對抗_戰報卡.jpg">下載圖片</a><div class="dim">手機或平板：長按圖片就能儲存或分享。圖上的地圖是你現在看到的視角，想換角度可以先轉好地圖再重新產生。</div></div>';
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
  return '<div class="menu"><h1>淡水河口：紅藍對抗<span class="edtag">精簡版</span></h1><p class="sub">五回合的兵棋推演體驗｜紅軍已經上岸，藍軍要守住河口</p>'
    + '<div class="mrow">' + btn('start', 'pvb', '<b>一個人玩：我當藍軍</b><small>守方｜電腦當紅軍</small>', 'm blue') + btn('start', 'pvr', '<b>一個人玩：我當紅軍</b><small>攻方｜電腦當藍軍</small>', 'm red') + '</div>'
    + '<div class="mrow">' + btn('start', 'hot', '<b>兩組對抗（同一台裝置輪流）</b><small>藍軍先下令，再換紅軍，同時結算</small>', 'm') + btn('start', 'demo', '<b>看電腦示範一局</b><small>雙方都由電腦下令</small>', 'm') + '</div>'
    + '<div class="mrow">' + (window.FIREBASE_CONFIG || Q.get('be') === 'local' ? btn('h_open', null, '<b>連線對抗：老師開房間</b><small>紅藍兩組各用一台裝置，掃 QR 碼加入</small>', 'm host') : '<div class="dim">連線對抗（兩組各用一台裝置）要從正式網址開啟才能使用。</div>') + '</div>'
    + '<div class="box hint first"><b>第一次玩？</b>直接選上面任何一種開始。第一回合會有引導一步一步帶你下命令，不用先讀規則。' + btn('tut_set', null, '第一回合引導：' + (tutOn() ? '開' : '關'), 'sm') + '</div>'
    + '<details class="rules"><summary>想先看規則（三條規則、怎麼分勝負、為什麼是這裡）</summary><h3>三條規則</h3><ol><li><b>先壓制，再集中兵力突擊。</b>打同一格的部隊合併計算戰力比；被火力壓制的守軍戰力減半，2 比 1 以上就能把守軍逼退並占領。</li><li><b>兵力就是攻擊力。</b>單位損失多少兵力，攻擊力就等比例下降；殘破的部隊留在後面守據點，換完整的上去打。</li><li><b>地形是守方的朋友。</b>市區、舊市區、山地的守軍防禦加倍，裝甲攻進市區攻擊力減半；能繞就繞，不能繞就先壓制再打。</li></ol>'
    + '<h3>怎麼分勝負</h3><p>看<b>紅軍的戰果分數</b>。紅軍在 ' + G.TURNS + ' 回合內累積到 ' + G.VP_GOAL + ' 分就獲勝；沒有達到，藍軍獲勝（分數越低，藍軍贏得越漂亮）。</p><ol><li><b>據點：</b>每回合結束時，紅軍控制台北港得 2 分、淡江大橋南端 1 分、淡江大橋北端 2 分、關渡大橋東端 2 分。</li><li><b>突破：</b>紅軍每有一個單位從「往台北」的出口離開，得 ' + G.VP_EXIT + ' 分。</li><li><b>炸橋的代價：</b>藍軍每炸一座橋，紅軍得 ' + G.VP_BLOW + ' 分。</li><li><b>殲滅：</b>每消滅對方一個單位，對自己有利 ' + G.VP_KILL + ' 分。</li></ol><p>所以紅軍光占著港口不動不會贏，藍軍光靠炸橋或放棄部隊也守不住。</p>'
    + '<h3>為什麼是這裡</h3><p>以前從河口南岸進台北，要穿過五股、新莊、三重的密集市區才到得了橋，一路被城鎮拖住。淡江大橋接通之後，拿下台北港的一方可以沿台61線直接過河，從淡水、關渡這條城鎮少得多的路往台北去。所以港口、台61線和淡江大橋，是這一局雙方都要搶的三樣東西；守方什麼時候設阻絕、什麼時候炸橋，是最難的決定。</p></details>'
    + '<p class="dim">這是為教學設計的假想情境，雙方是不具名的紅軍與藍軍。</p></div>';
}
function render() {
  applyFs();
  const app = $('#app'); app.className = 'v-' + st.view + (st.view === 'host' && net.phase === 'lobby' ? ' v-lobbybig' : '');
  $('#menu').innerHTML = st.view === 'menu' ? menuHtml() : '';
  $('#pass').innerHTML = st.view === 'pass' ? '<div class="passbox"><h2>藍軍已經下完命令</h2><p>請把裝置交給紅軍。</p>' + btn('passok', null, '我是紅軍，開始下令', 'primary red') + '</div>' : '';
  tutCheck();
  let p = '';
  if (st.view === 'plan') p = planPanel();
  else if (st.view === 'result') p = resultPanel();
  else if (st.view === 'over') p = reviewPanel() + (st.events.length ? btn('next', null, '', 'hidden') : '');
  else if (st.view === 'demo') p = '<div class="who res">電腦示範</div>' + scoreBox() + '<div class="box hint">雙方都由電腦下令。按下面的按鈕看下一回合。</div>' + btn('demo', null, '結算這一回合', 'primary');
  if (st.view === 'pass') p = '<div class="who red">等待紅軍</div>';
  if (st.view === 'replay') p = replayPanel();
  if (st.view === 'host') p = hostPanel();
  if (st.view === 'lobby') p = '<div class="who ' + net.role + '">' + SIDE[net.role] + '｜房間 ' + net.room + '</div><div class="box hint">已經加入，等待老師開始。</div>';
  if (st.view === 'wait') p = '<div class="who ' + net.role + '">' + SIDE[net.role] + '命令已送出</div>' + scoreBox() + '<div class="box hint">等待對方下完命令，老師那邊會一起結算。</div>' + (net.deadline ? '<div class="cd">剩下 <b id="cd">' + fmt(remain()) + '</b></div>' : '') + btn('unsend', null, '還想修改命令', 'ghost');
  $('#panel').innerHTML = (st.view === 'menu' ? '' : '<div class="top">' + (ONLINE ? '<span class="room">' + (net.role === 'ref' ? '老師' : SIDE[net.role]) + '｜' + net.room + '</span>' : btn('menu', null, '主選單', 'ghost sm')) + btn('win', null, '勝利條件', 'ghost sm' + (st.winOpen ? ' on' : '')) + btn('help', null, '怎麼玩', 'ghost sm') + btn('hist', null, '歷程紀錄', 'ghost sm') + '<span class="fsb">字 ' + btn('fs', -2, '－', 'ghost sm') + btn('fs', 2, '＋', 'ghost sm') + '</span></div>') + (st.winOpen ? winHtml() : '') + (st.help ? helpHtml() : '') + (st.histOpen ? histHtml() : '') + tutHtml() + p;
  wrapTerms($('#panel'));
  tutMark();
  { const key = st.view + (st.rp ? ':' + st.rp.i + ':' + st.rp.step : ''); if (st.pkey !== key) { st.pkey = key; $('#panel').scrollTop = 0; } }       // 換畫面時，右邊面板捲回最上面
  if (ONLINE && net.role !== 'ref' && st.view === 'plan' && !net.sent) draftSync();
  if (st.view !== 'menu') drawMap();
  drawNews();
}
function winHtml() {       // 勝利條件：雙方怎麼贏、紅軍怎麼得分、現在幾比幾
  const S = st.S; if (!S) return '';
  const goal = S.vpGoal, half = Math.ceil(goal * 0.5), most = Math.ceil(goal * 0.8), T10 = G.TURNS;
  let s = '<div class="box winbox"><div class="wh"><b>勝利條件</b>' + btn('win', null, '關閉 ✕', 'ghost sm') + '</div>';
  s += '<div class="wnow">現在：第 ' + Math.min(S.turn, T10) + ' / ' + T10 + ' 回合，紅軍戰果 <b>' + S.vp + '</b> / ' + goal + ' 分' + (S.over ? '（本局已結束）' : '，還差 ' + Math.max(0, goal - S.vp) + ' 分') + '</div>';
  s += '<div class="wside red"><b>紅軍怎麼贏</b><ul><li>在 ' + T10 + ' 回合內，把戰果累積到 <b>' + goal + ' 分</b>。</li><li>第 ' + (T10 - 1) + ' 回合以前（含）達成算「大勝」，最後一回合才達成算「勝」。</li></ul></div>';
  s += '<div class="wside blue"><b>藍軍怎麼贏</b><ul><li>撐過 ' + T10 + ' 回合，不讓紅軍累積到 ' + goal + ' 分。</li><li>結束時紅軍不到 ' + half + ' 分算「大勝」，不到 ' + most + ' 分算「勝」，其餘算「險勝」。</li><li>把紅軍全部殲滅，直接「大勝」。</li></ul></div>';
  s += '<div class="wsec"><b>紅軍的戰果怎麼算</b>（每回合結束時結算一次）</div><table class="wt">';
  G.VP_SITE.forEach(x => { s += '<tr><td>回合結束時控制' + x[1] + '</td><td>每回合 +' + x[2] + '</td><td>' + (S.control[x[0]] === 'red' ? '<span class="r">紅軍控制中</span>' : '<span class="b">藍軍控制中</span>') + '</td></tr>'; });
  s += '<tr><td>一個紅軍單位從突破口往台北突破</td><td>每個 +' + G.VP_EXIT + '</td><td>已突破 ' + (S.exited || 0) + ' 個</td></tr>';
  s += '<tr><td>藍軍炸掉一座橋</td><td>每座 +' + G.VP_BLOW + '</td><td>已炸 ' + ((S.stats && S.stats.blown) || []).length + ' 座</td></tr>';
  s += '<tr><td>殲滅一個藍軍單位</td><td>每個 +' + G.VP_KILL + '</td><td></td></tr><tr><td>一個紅軍單位被殲滅</td><td>每個 −' + G.VP_KILL + '</td><td></td></tr></table>';
  s += '<div class="dim">藍軍沒有自己的分數：藍軍的目標就是壓低紅軍的戰果，守住據點、奪回據點、殲滅紅軍單位都算。</div>';
  if (S.vpHist && S.vpHist.length) s += '<div class="wsec"><b>每回合得分紀錄</b></div><table class="wt wh2">' + S.vpHist.map(h => '<tr><td>第 ' + h.turn + ' 回合</td><td>' + (h.got >= 0 ? '+' : '') + h.got + '</td><td>累計 ' + h.vp + '</td><td class="dim">' + (h.parts || []).map(p => esc(p[0]) + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join('、') + '</td></tr>').join('') + '</table>';
  return s + '</div>';
}
function helpHtml() {
  return '<div class="box help"><b>怎麼下命令</b><ul>'
    + '<li>點自己的棋子，地圖會亮起可以下令的格子：綠色是一般移動（慢，哪裡都能走），黃色是走大路（快，只能沿道路），紅色是可以攻擊的對手。</li>'
    + '<li><b>攻擊：</b>直接點紅色的對手，或按右邊的「攻擊 →」按鈕。對手不在旁邊也沒關係，部隊會先靠上去，同一回合就打。</li>'
    + '<li><b>集中兵力：</b>好幾個單位打同一格會合併計算。右邊的「這回合的攻擊預估」會告訴你戰力比夠不夠。</li>'
    + '<li><b>損失輪流扣：</b>合攻時攻方該扣的兵力，每次扣在當下兵力最多的那個單位身上，不會全壓在同一個營。</li>'
    + '<li><b>互相攻擊合併成一場：</b>你打對方、對方同一回合也打你，雙方參與的部隊合成一場交戰。攻擊戰力高的一方算進攻；另一方全部改成迎戰，兵力一起算進守方，但因為正要出擊，沒有掩蔽加成。</li>'
    + '<li><b>戰力比：</b>攻方攻擊力總和 ÷ 守方兵力總和。不到 0.5 比 1 完全打不動；0.5 到 1 比 1 是強攻消耗（守方損失 1、攻方損失 2，可以硬磨）；1 比 1 互有損失；2 比 1 以上守方被逼退；3 比 1 以上攻方不再有損失；4 比 1 以上守方被擊潰。守軍被趕走後，攻方會直接前進占領。</li>'
    + '<li><b>會合：</b>一格可以站兩個單位。選了棋子之後，點另一個自己人所在、亮起來的格子，或按右邊的「會合 →」按鈕。兩個單位也可以同一回合走到同一個空格。</li>'
    + '<li><b>火力：</b>遠程火力每回合都能用一次：藍軍是海馬士多管火箭（HIMARS），紅軍是 191 遠程多管火箭。藍軍的砲兵營還在時，另外多一次「砲兵營射擊」（所以紅軍通常要先打掉砲兵營）；空中支援整場次數有限，雙方都打得到全圖。只要那一格有對方部隊：每個單位各損失 ' + G.FIRE_DMG + ' 點（空中支援 ' + G.AIR_DMG + ' 點），那一格的每個單位都受損、都被壓制（攻防減半、最多走一格）。不看掩蔽，雙方算法相同。</li>'
    + '<li><b>攻擊力看兵力：</b>攻擊力＝兵種攻擊力 × 剩餘兵力 ÷ 滿編兵力。戰車營滿編是 4，剩 2 點兵力就只有 2。</li>'
    + '<li><b>工兵連：</b>在橋頭兩格內可以設阻絕、撤阻絕（藍軍還能準備炸橋）；站在渡河點任何一端時，己方的戰車等單位才能從那裡過河。橋被炸了，就靠工兵把戰車送過去。</li>'
    + '<li><b>掩蔽：</b>市區、舊市區、山地的守軍防禦加倍（港區沒有掩蔽）。</li>'
    + '<li><b>裝甲與步兵：</b>戰車、重裝營打開闊地是一倍半，打市區只剩一半。步兵、空降、守備營、工兵在開闊地打裝甲單位只剩一半，在市區和山地不打折。機步營不受這條影響。</li>'
    + '<li><b>一回合的先後順序：</b>雙方同時下令，結算時固定是 ① 火力與空中支援（這時候所有部隊都還在原地，所以火力不會打到空地）→ ② 移動與空降 → ③ 交戰。動畫也照這個順序播，畫面上方會寫現在是哪一段。</li>'
    + '<li><b>想跑要趁早：</b>已經和對方接敵的守軍，被攻擊的那一回合才撤走，會被追擊：每個撤走的單位損失 1 點兵力。還沒接敵就先撤走的不扣，攻方撲空。兩種情況那一格都由攻方占領。</li>'
    + '<li><b>想多知道一點：</b>點地圖上的地名、地標（連戰場外的總統府、台北車站也可以）或空的格子，右邊會出現「地圖小知識」；點任何一個部隊，不管是自己的還是對方的，會出現那種部隊的小介紹。</li><li><b>看得出誰要去哪：</b>右邊清單每個單位底下都寫著它這回合的任務。下了移動命令的單位，地圖上會在目的地多一個半透明的「影子棋子」（寫著「戰1」「步2」這種簡稱，要攻擊的右上角有紅色的「攻」），兩個單位去同一格就並排兩個影子。點清單或棋子，那個單位的路線會加粗、其他變淡。</li>'
    + '<li>車輛（戰車、機步、重裝）走得比步兵快：一般移動 3 點移動力、走大路 6 格；步兵是 2 點、4 格。陸戰營和特戰營機動力最強：一般移動 6 點，走大路陸戰營 12 格、特戰營 8 格，可以長距離調動。進市區或山地要花 2 點。途中遭遇敵方部隊（接敵）就必須停下。</li>'
    + '<li>南邊的五股、蘆洲、三重是「舊市區」：走大路一格算兩格，攻方沒能擊退守軍時會多損失一點兵力。</li>'
    + '<li>炸橋要兩步：藍軍工兵先在橋頭兩格內花一回合「準備爆破」，之後的回合才能下令引爆；對方只要占住任一端橋頭就炸不了。工兵也能設阻絕、撤阻絕。</li>'
    + '<li><b>空降：</b>紅軍有三個空降營和一個空降輕裝甲營。可以落在任何沒有對方部隊的陸地格（突破口除外），一回合最多空投 ' + G.DROP_MAX + ' 個單位；落地當回合不能攻擊。空降部隊可以占據點得分，但站上突破口不算突破分。</li>'
    + '<li>藍軍的增援分三批。第 2 回合：機步二營、戰車二營抵達關渡大橋東端一帶；66 旅陸戰一營從林口的駐地出動；99 旅陸戰一營跨區增援，在紅軍灘頭南邊逆登陸；特戰營搭直升機機降到淡海新市鎮。第 3 回合：戰車三營從後方趕到蘆洲。第 4 回合：三個臨時動員的後備營分別到蘆洲、三重、北投（兵力只有 1 點，只能占位置、拖時間）。另外，紅軍在第 3、4 回合各有一個兩棲裝甲營在灘頭上岸，它可以從河岸任何地方過河。增援在該回合結算結束時出現，下一回合開始可以下命令；預定地點被對方占住就晚一回合到。</li>'
    + '<li><b>陸戰營</b>是兩棲部隊：速度跟機步營一樣，還可以從渡河點過河。<b>特戰營</b>是輕裝精銳：越野跟車輛一樣快（3 點移動力），也能從渡河點過河，但在開闊地打裝甲部隊時攻擊力減半。兩者的戰力都是 3 點。</li>'
    + '<li>棋子牌子下方的圓點是兵力，歸零就退出。</li>'
    + '<li>雙方下完命令後同時結算：引爆 → 火力 → 移動 → 交戰（含後撤與前進）→ 工兵作業。</li></ul></div>'
    + (window.MODEL_CREDITS ? '<div class="box help"><b>立體模型出處</b><div class="dim">' + window.MODEL_CREDITS.map(c => '「' + c[0] + '」，作者 ' + c[1] + '（' + c[2] + '）').join('；') + '。取自 Sketchfab，已縮減並改色。</div></div>' : '');
}
document.addEventListener('toggle', e => { const t = e.target; if (t && t.classList && t.classList.contains('bhow')) st.bhowOff = !t.open; }, true);       // 炸橋說明收合與否：重畫面板時要記得
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) { act(b.dataset.a, b.dataset.arg); return; }
  const u = e.target.closest('.u'); if (u) { onHex(u.dataset.k, u.dataset.u); return; }
  const h = e.target.closest('.hit'); if (h) onHex(h.dataset.k);
});

// ---------- 戰場重播：每回合存下「結算前的局面、雙方命令、結算過程、結算後的局面」，打完可以從頭一回合一回合重看 ----------
function recPush(x) {
  st.rec = st.rec.filter(r => r.turn < x.turn); st.rec.push(x);
  if (ONLINE && net.role === 'ref') safeSet('ts5_rec_' + net.room, JSON.stringify({ gid: net.gid, rec: st.rec }));
}
let rpT = null;
function rpApply(anim) {
  const rp = st.rp, r = st.rec[rp.i]; clearTimeout(rpT); rp.seen = false;
  if (V3) V3.skip();
  st.sel = null; st.pend = null; st.hi = []; st.newCards = [];
  if (rp.step === 0) { st.S = JSON.parse(r.S0); st.events = []; st.fxQueue = null; }
  else { st.S = JSON.parse(r.S1); st.events = r.events; st.before = r.before; st.lastO = r.O; st.lastTurn = r.turn; st.fxQueue = anim ? r.events.filter(e => e.fx).map(e => e.fx) : null; }
  render();
  if (rp.auto) rpAuto();
}
function rpStep(d) {
  const rp = st.rp; if (!rp) return;
  if (d > 0) { if (rp.step === 0) { rp.step = 1; rpApply(true); } else if (rp.i < st.rec.length - 1) { rp.i++; rp.step = 0; rpApply(); } else { rp.auto = false; render(); } }
  else if (rp.step === 1) { rp.step = 0; rpApply(); } else if (rp.i > 0) { rp.i--; rp.step = 0; rpApply(); }
}
// 自動播放：命令停 4 秒；結算等動畫播完再停 2.5 秒，然後往下一步
function rpAuto() {
  clearTimeout(rpT);
  const tick = () => {
    const rp = st.rp; if (!rp || !rp.auto || st.view !== 'replay') return;
    if (rp.step === 1 && V3 && st.v3d && (V3.busy() || V3.phase())) { rpT = setTimeout(tick, 400); return; }
    if (rp.step === 1 && !rp.seen) { rp.seen = true; rpT = setTimeout(tick, 2500); return; }
    if (rp.step === 1 && rp.i >= st.rec.length - 1) { rp.auto = false; render(); return; }
    rpStep(1);
  };
  rpT = setTimeout(tick, st.rp.step === 0 ? 4000 : 900);
}
function rpStart() {
  if (!st.rec.length) { toast('這一局沒有可以重播的紀錄。'); return; }
  st.rp = { i: 0, step: 0, auto: false, keep: { view: st.view, S: st.S, events: st.events, before: st.before, lastO: st.lastO, lastTurn: st.lastTurn } };
  st.view = 'replay'; st.help = false; st.histOpen = false; st.cardUrl = null; rpApply();
}
function rpEnd() {
  if (!st.rp) return; const k = st.rp.keep; clearTimeout(rpT); if (V3) V3.skip();
  st.view = k.view; st.S = k.S; st.events = k.events; st.before = k.before; st.lastO = k.lastO; st.lastTurn = k.lastTurn;
  st.rp = null; st.fxQueue = null; st.hi = []; render();
}
// 某一方這回合的命令，列成清單（重播與老師中控台共用）
function rpOrders(S, o, sd) {
  o = o || G.emptyOrders(); const L = [];
  for (const u of S.units) { if (u.side !== sd || u.str <= 0 || u.out) continue; const x = (o.units || {})[u.id]; if (!x) continue;
    let t = ''; try { t = mission(S, u, x); } catch (e) { t = '（命令不完整）'; } L.push('<li><b>' + esc(u.label) + '</b>' + esc(t) + '</li>'); }
  (o.support || []).forEach(p => L.push('<li class="sp"><b>' + supName(p.type, st.side) + '</b>打 ' + esc(G.hexName(p.target)) + '</li>'));
  (o.detonate || []).forEach(id => { if (LINKS[id]) L.push('<li class="sp"><b>引爆</b>' + LINKS[id].name + '</li>'); });
  return (L.length ? '<ul class="ol">' + L.join('') + '</ul>' : '') + '<div class="dim">' + (L.length ? '其他單位原地固守。' : '還沒有下任何命令（沒下命令的單位會原地固守）。') + '</div>';
}
function replayPanel() {
  const rp = st.rp, r = st.rec[rp.i], S = st.S, lastOne = rp.i >= st.rec.length - 1;
  let s = '<div class="who res">戰場重播｜第 ' + r.turn + ' 回合' + (rp.step ? '：結算' : '：雙方的命令') + '</div>';
  s += '<div class="rpn"><span>跳到第幾回合</span>' + st.rec.map((x, i) => btn('rp_go', i, x.turn, i === rp.i ? 'on' : '')).join('') + '</div>';
  if (rp.q && rp.q.turn === r.turn) s += '<div class="box keym"><b>★ 關鍵一刻</b><div>' + rp.q.q + '</div></div>';
  if (rp.step === 0) {
    s += '<div class="box hint">地圖上的箭頭和半透明棋子，是雙方這一回合下的命令。雙方是同時下令的，當時互相看不到。</div>';
    ['red', 'blue'].forEach(sd => { s += '<div class="box unit ' + sd + '"><div class="un">' + SIDE[sd] + '的命令</div>' + rpOrders(S, r.O[sd], sd) + '</div>'; });
    s += btn('rp_next', null, '看這一回合的結算 ▶', 'primary');
  } else {
    const h = S.vpHist.find(x => x.turn === r.turn);
    s += '<div class="box"><b>第 ' + r.turn + ' 回合結束：紅軍戰果 ' + (h ? h.vp : S.vp) + ' / ' + S.vpGoal + ' 分</b>' + (h ? '<div class="dim">這回合 ' + (h.got >= 0 ? '+' : '') + h.got + ' 分（' + (h.parts.map(p => esc(p[0]) + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join('、') || '沒有得分') + '）</div>' : '') + '</div>';
    s += evList();
    s += lastOne ? (S.over && revealed() ? '<div class="box hint">重播到這裡結束：' + SIDE[S.over.winner] + (S.over.level || '獲勝') + '。</div>' : '') + btn('rp_end', null, '重播結束，回到剛才的畫面', 'primary') : btn('rp_next', null, '下一回合的命令 ▶', 'primary');
  }
  s += '<div class="rpb">' + btn('rp_prev', null, '◀ 上一步', 'ghost', rp.i === 0 && rp.step === 0) + btn('rp_auto', null, rp.auto ? '⏸ 停止自動播放' : '▶ 自動播放整局', rp.auto ? 'on' : 'ghost') + btn('rp_end', null, '結束重播', 'ghost') + '</div>';
  return s;
}

// ---------- 戰報卡：把這一局畫成一張圖 ----------
function badges(S) {
  const R = S.stats, w = S.over.winner, pct = S.vp / S.vpGoal, B = [], pt = R.objTurn[SITE.port];
  if (w === 'red') {
    if (S.over.turn < G.TURNS) B.push(['速戰速決', '第 ' + S.over.turn + ' 回合就達標']);
    if (pt && pt <= 2) B.push(['閃電奪港', '第 ' + pt + ' 回合拿下台北港']);
    if (S.exited >= 1) B.push(['兵臨城下', S.exited + ' 個單位往台北突破']);
    if (R.loss.red * 2 <= R.loss.blue) B.push(['以小搏大', '損失不到對方的一半']);
    if (!B.length) B.push(['步步為營', '靠據點一回合一回合累積']);
  } else {
    if (pct < 0.5) B.push(['銅牆鐵壁', '紅軍連一半的分數都沒拿到']);
    if (!R.blown.length) B.push(['留橋不炸', '兩座橋都保住了']); else B.push(['壯士斷腕', '炸了 ' + R.blown.length + ' 座橋換時間']);
    if (S.control[SITE.port] !== 'red') B.push(['港口還在', '終局時台北港不在紅軍手上']);
    if (pct >= 0.8) B.push(['驚險守住', '紅軍只差 ' + (S.vpGoal - S.vp) + ' 分']);
  }
  return B.slice(0, 3);
}
function makeCard() {
  const S = st.S; if (!S || !S.over) return null;
  const R = S.stats, w = S.over.winner, W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), F = (px, wt) => (wt || 700) + ' ' + px + 'px "Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const col = w === 'red' ? '#ef5350' : '#4d9bff', MH = 500;
  const wrap = (t, x, y, mw, lh, max) => { let line = '', n = 0; for (const ch of t) { if (c.measureText(line + ch).width > mw) { c.fillText(line, x, y); y += lh; line = ch; if (++n >= max) return y; } else line += ch; } if (line) { c.fillText(line, x, y); y += lh; } return y; };
  const rr = (x, y, w2, h2, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w2, y, x + w2, y + h2, r); c.arcTo(x + w2, y + h2, x, y + h2, r); c.arcTo(x, y + h2, x, y, r); c.arcTo(x, y, x + w2, y, r); c.closePath(); };
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f1c27'); g.addColorStop(1, '#17293a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  let mapOK = false;
  try { if (st.v3d && V3 && V3.shot) { const im = V3.shot(); let sw = im.width, sh = im.height, sx = 0, sy = 0; if (sw / sh > W / MH) { sw = sh * W / MH; sx = (im.width - sw) / 2; } else { sh = sw * MH / W; sy = (im.height - sh) / 2; } c.drawImage(im, sx, sy, sw, sh, 0, 0, W, MH); mapOK = true; } } catch (e) { mapOK = false; }
  if (!mapOK) { c.fillStyle = '#1d3345'; c.fillRect(0, 0, W, MH); c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 2; for (let i = -MH; i < W; i += 46) { c.beginPath(); c.moveTo(i, MH); c.lineTo(i + MH, 0); c.stroke(); } }
  const fade = c.createLinearGradient(0, MH - 170, 0, MH); fade.addColorStop(0, 'rgba(15,28,39,0)'); fade.addColorStop(1, 'rgba(15,28,39,1)'); c.fillStyle = fade; c.fillRect(0, MH - 170, W, 172);
  c.fillStyle = 'rgba(8,14,20,.74)'; c.fillRect(0, 0, W, 78); c.textBaseline = 'middle';
  c.fillStyle = '#fff'; c.font = F(36); c.fillText('淡水河口：紅藍對抗', 40, 41);
  c.textAlign = 'right'; c.font = F(26, 500); c.fillStyle = '#c8d6e0'; c.fillText('兵棋推演戰報', W - 40, 41); c.textAlign = 'left';
  let y = MH + 62;
  c.fillStyle = col; c.fillRect(40, y - 50, 14, 100); c.fillStyle = '#fff'; c.font = F(100, 900); c.fillText(SIDE[w] + (S.over.level || '獲勝'), 78, y + 4);
  y += 92; c.font = F(29, 500); c.fillStyle = '#c8d6e0'; y = wrap(S.over.why, 40, y, W - 80, 42, 3);
  y += 20; c.font = F(28); c.fillStyle = '#fff'; c.fillText('紅軍戰果', 40, y); c.textAlign = 'right'; c.fillText(S.vp + ' / ' + S.vpGoal + ' 分', W - 40, y); c.textAlign = 'left';
  y += 30; rr(40, y, W - 80, 26, 13); c.fillStyle = '#0b141c'; c.fill(); const fw = Math.max(26, (W - 80) * Math.max(0, Math.min(1, S.vp / S.vpGoal))); rr(40, y, fw, 26, 13); c.fillStyle = '#ef5350'; c.fill();
  y += 58; const ST = [['回合', S.over.turn + ' / ' + G.TURNS], ['紅軍損失', R.loss.red + ' 點'], ['藍軍損失', R.loss.blue + ' 點'], ['炸橋', R.blown.length + ' 座'], ['突破', (S.exited || 0) + ' 個']], bw = (W - 80 - 4 * 14) / 5;
  ST.forEach((a, i) => { const x = 40 + i * (bw + 14); rr(x, y, bw, 118, 16); c.fillStyle = '#22384b'; c.fill(); c.textAlign = 'center'; c.fillStyle = '#93a8b8'; c.font = F(24, 500); c.fillText(a[0], x + bw / 2, y + 32); c.fillStyle = '#fff'; c.font = F(40, 800); c.fillText(a[1], x + bw / 2, y + 80); c.textAlign = 'left'; });
  y += 150; const B = badges(S), pw = (W - 80 - (B.length - 1) * 16) / Math.max(1, B.length);
  B.forEach((a, i) => { const x = 40 + i * (pw + 16); rr(x, y, pw, 128, 18); c.fillStyle = 'rgba(255,216,102,.10)'; c.fill(); c.strokeStyle = '#ffd866'; c.lineWidth = 3; c.stroke(); c.textAlign = 'center'; c.fillStyle = '#ffd866'; c.font = F(B.length > 2 ? 40 : 46, 900); c.fillText('★ ' + a[0], x + pw / 2, y + 46); c.fillStyle = '#e8eef3'; c.font = F(B.length > 2 ? 22 : 25, 500); c.fillText(a[1], x + pw / 2, y + 96); c.textAlign = 'left'; });
  y += 172; c.font = F(26, 500); c.fillStyle = '#c8d6e0';
  const who = ONLINE ? '連線對抗｜房間 ' + net.room : (st.ctl.red === 'human' && st.ctl.blue === 'human' ? '兩組對抗' : st.ctl.red === 'human' ? '玩家擔任紅軍（攻方），對手是電腦' : st.ctl.blue === 'human' ? '玩家擔任藍軍（守方），對手是電腦' : '電腦示範');
  c.fillText(who, 40, y); c.textAlign = 'right'; c.fillText(new Date().toLocaleDateString('zh-TW'), W - 40, y); c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(40, H - 122, W - 80, 2);
  c.fillStyle = '#fff'; c.font = F(32); c.fillText(window.CARD_FOOTER || '淡江大學國際事務與戰略研究所', 40, H - 78);
  c.fillStyle = '#93a8b8'; c.font = F(22, 500); c.fillText('教學用的假想情境，雙方是不具名的紅軍與藍軍。', 40, H - 36);
  try { return cv.toDataURL('image/jpeg', 0.9); } catch (e) { toast('這個瀏覽器沒辦法產生圖片。'); return null; }
}

// ---------- 第一回合引導：一步一步帶著下第一回合的命令 ----------
const tutOn = () => safeGet('ts_tut') !== 'off';
function tutSteps() {
  const side = st.side, o = () => (st.O && st.O[side]) || G.emptyOrders(), n = () => Object.keys(o().units).length, my = side === 'red' ? '紅色' : '藍色';
  return (side === 'blue' ? [{ t: '<b>藍軍的開局任務。</b>紅軍一上岸就會全力打台北港，港口守不住是預期中的事，不用勉強。前兩回合該做的是：① 讓紅軍多付出代價；② 讓工兵開始準備爆破；③ 把機步一營、戰車一營擺到能反擊的位置，關渡大橋東端的機步三營是後方預備隊，紅軍從關渡方向或渡河突進時拿來堵；④ 砲兵營在林口市區東邊的樹林裡，趁它還在，每回合的海馬士多管火箭和砲兵營射擊都要用掉（紅軍一定會先打它）。<br>第 2 回合結束時主力增援會一起趕到（預備隊、66 旅陸戰營、逆登陸的陸戰營、機降的特戰營），第 3 回合起就是反擊的時機。', done: () => false, skip: '知道了，開始下命令 ▸' }] : []).concat([
    { t: '<b>先選一個單位。</b>點地圖上自己的棋子（' + my + '牌子），或點下面「我的單位」清單裡的任何一列。', done: () => !!st.sel || n() > 0 },
    { t: '<b>替它下命令。</b>地圖上亮起來的格子，就是它這回合能做的事：<span class="tg mv">綠色</span>是走過去，<span class="tg rd">黃色</span>是沿大路快速前進，<span class="tg at">紅色</span>是攻擊那一格的對手。點其中一格就下好了。<small>（沒有亮起來？再點一次棋子。）</small>', done: () => n() > 0 },
    { t: '<b>命令下好了。</b>地圖上多了箭頭和一個半透明的「影子棋子」，那是它這回合要去的地方；清單上也寫著它的任務，下錯了就按那一列右邊的 ✕。<br>現在再替<b>另外兩個單位</b>下命令。好幾個單位攻擊同一格，戰力會加在一起。', done: () => n() >= 3 },
    { t: '<b>用火力。</b>按下面「支援」裡的' + (st.side === 'red' ? '「191 遠程多管火箭」' : '「海馬士多管火箭（HIMARS）」或「砲兵營射擊」') + '，再點一格有對方部隊的格子：那一格的每個單位各損失 1 點，而且整格被壓制（攻擊和防禦都減半）。先壓制、再進攻，是最基本的打法。', done: () => o().support.length > 0, hl: '.supb[data-arg=fire]' },
    side === 'red'
      ? { t: '<b>空降。</b>在清單裡點一個「空降營」，再點任何一個陸地格，它這回合就會落在那裡，可以用來搶沒人守的橋頭。這一步可以先不做。', done: () => Object.values(o().units).some(x => x.type === 'land'), skip: '先不空降，下一步 ▸' }
      : { t: '<b>工兵連。</b>選工兵連之後，右邊會出現「設置阻絕」和「準備爆破」。橋要先花一回合準備，之後才能引爆。炸了橋擋得住對方，但自己的援軍也過不去，紅軍還會加分。這一步可以先不做。', done: () => Object.values(o().units).some(x => x.type === 'block' || x.type === 'prime'), skip: '知道了，下一步 ▸' },
    { t: '<b>送出命令。</b>沒有下命令的單位會原地固守。都安排好了，就按最下面的「命令下完了，送出」，雙方的命令會同時結算。', done: () => false, hl: 'button.primary[data-a=submit]', nobtn: true },
    { t: '<b>看結算。</b>動畫固定照「① 火力 → ② 移動 → ③ 交戰」的順序播。右邊每一則紀錄都可以點，地圖會標出位置；交戰紀錄底下有算式。看完按「下一回合」。<br>引導到這裡結束，右上角的「怎麼玩」隨時可以查規則。', done: () => false, end: true, skip: '知道了' },
  ]);
}
function tutCheck() {
  if (!st.tut) return;
  if (!st.S || ['menu', 'over', 'demo', 'host', 'replay', 'lobby'].includes(st.view) || (st.view === 'plan' && st.S.turn > 1)) { st.tut = null; return; }
  const T = tutSteps(), last = T.length - 1;
  if (st.view === 'result') st.tut.n = last;
  else if (st.view === 'plan') { if (st.tut.n >= last) st.tut.n = last - 1; while (st.tut.n < last - 1 && T[st.tut.n].done()) st.tut.n++; }
}
function tutHtml() {
  if (!st.tut || (st.view !== 'plan' && st.view !== 'result')) return '';
  const T = tutSteps(), x = T[st.tut.n];
  return '<div class="tut"><div class="th"><b>第一回合引導</b><span>' + (st.tut.n + 1) + ' / ' + T.length + '</span></div><div class="tt">' + x.t + '</div><div class="tb">' + (x.nobtn ? '' : btn('tut_ok', null, x.skip || '跳過這一步 ▸', 'sm')) + (x.end ? '' : btn('tut_off', null, '關閉引導', 'ghost sm')) + '</div></div>';
}
function tutMark() {
  if (!st.tut || st.view !== 'plan') return; const x = tutSteps()[st.tut.n];
  if (x && x.hl) document.querySelectorAll('#panel ' + x.hl).forEach(e => e.classList.add('tuthl'));
}

// ---------- 連線時，學生每改一次命令就把草稿傳給老師的中控台 ----------
let draftT = null, draftLast = '';
function draftSync() {
  clearTimeout(draftT);
  draftT = setTimeout(() => {
    if (st.view !== 'plan' || net.sent || !net.pub || !st.S || !net.be) return;
    const j = st.S.turn + JSON.stringify(st.O[net.role]); if (j === draftLast) return; draftLast = j;
    net.be.set('ord/' + net.role, { gid: net.pub.gid, turn: st.S.turn, done: false, O: st.O[net.role] });
  }, 700);
}

// ---------- 勝算：攻擊之前就知道各種結果的機率 ----------
const OCOL = ['#b3261e', '#d9682b', '#c9a227', '#7cb342', '#2e9e5b', '#1b7f4a'];
const winWord = p => p >= 0.8 ? '很高' : p >= 0.5 ? '過半' : p > 0 ? '偏低' : '幾乎沒有';
function oddsBar(e) {
  return '<div class="obar">' + e.dist.map(x => '<i style="flex:' + x.p.toFixed(3) + ';background:' + OCOL[x.idx] + '"></i>').join('') + '</div>'
    + '<div class="olist">' + e.dist.map(x => '<span><i style="background:' + OCOL[x.idx] + '"></i>' + x.name + ' ' + Math.round(x.p * 100) + '%</span>').join('') + '</div>';
}
// 如果這個單位也去打 k，合起來的勝算
function atkPreview(sel, k, op) {
  const o = ord(), O2 = { units: Object.assign({}, o.units, { [sel.id]: { type: 'attack', target: k, path: op.atkPath[k] || [] } }), support: o.support, detonate: o.detonate };
  const e = G.estimate(st.S, O2, st.side, k); if (!e) return '';
  const blk = (op.atkPath[k] || []).some(h => !G.room(st.S, h, st.side));
  const need = e.D * 2, v = VERD[e.idx];
  return '<small>' + (blk ? '<b class="warn">要經過的格子目前站滿了自己人，除非他們先移走，否則可能來不及攻擊。</b>' : '') + '我方戰力 ' + f1(e.A) + (e.n > 1 ? '（連同其他 ' + (e.n - 1) + ' 個單位）' : '') + '，需要 ' + f1(need) + ' → <b class="ov ' + v[1] + '">' + v[0] + '</b></small>';
}

// ---------- 火力效果預告 ----------
function fireEffect(k, type) {
  const S = st.S, dmg = type === 'air' ? G.AIR_DMG : G.FIRE_DMG, es = G.unitsAt(S, k).filter(u => u.side !== st.side); if (!es.length) return '';
  const dead = es.filter(e => e.str <= dmg);
  return es.map(e => e.label + ' ' + e.str + '→' + Math.max(0, e.str - dmg)).join('、') + (dead.length ? '（' + dead.map(e => e.label).join('、') + '會被殲滅）' : '') + '；整格壓制，攻防減半、最多走一格';
}
function fireTargets(type) {
  const S = st.S, ks = [...new Set(S.units.filter(u => u.side !== st.side && u.str > 0 && !u.off && !u.out).map(u => u.k))];
  return ks.map(k => ({ k, n: G.unitsAt(S, k).filter(u => u.side !== st.side).length, s: G.unitsAt(S, k).filter(u => u.side !== st.side).reduce((a, u) => a + u.str, 0) })).sort((a, b) => b.n - a.n || b.s - a.s)
    .map(t => btn('suptgt', t.k, G.hexName(t.k) + (t.n > 1 ? '（' + t.n + ' 個單位擠在一起）' : '') + '<small>' + fireEffect(t.k, type) + (type === 'air' && G.inAD(S, G.other(st.side), t.k) ? '；<b class="warn">在對方防空範圍內，一半機率被攔截</b>' : '') + '</small>', 'tgtb')).join('');
}

// ---------- 港口增援倒數 ----------
function portLine() {
  const S = st.S, held = S.portHeld || 0, c = S.control[G.SITE.port];
  if (c !== 'red') return '<b>台北港</b>還在藍軍手上。紅軍占下之後，要連續控制 ' + 2 + ' 回合（回合結束時港口旁沒有藍軍），才開始每回合上岸一個重裝營。';
  if (held >= 2) return '<b>台北港</b>：紅軍已連續控制 ' + held + ' 回合，<b>每回合結束時上岸一個重裝營</b>（已上岸 ' + (S.reinf || 0) + ' 個）。藍軍要奪回港口才能切斷。';
  return '<b>台北港</b>：紅軍已連續控制 ' + held + ' 回合，<b>再撐 ' + (2 - held) + ' 回合</b>，就開始每回合上岸一個重裝營。藍軍只要部隊貼到港口旁邊，計數就停住。';
}

// ---------- 空降風險 ----------
const dropRisk = k => G.nbrs(k).some(n => G.unitsAt(st.S, n).some(u => u.side !== st.side));

// ---------- 對方威脅範圍 ----------
let thrCache = null;
function threatSets() {
  const S = st.S, key = S.turn + '|' + st.side + '|' + S.units.map(u => u.id + u.k + u.str).join(); if (thrCache && thrCache.key === key) return thrCache;
  const atk = new Set(), reach = new Set(); let off = 0;
  for (const u of S.units) { if (u.side === st.side || u.str <= 0 || u.out) continue; if (u.off) { off++; continue; }
    const op = G.options(S, u); op.attack.forEach(k => atk.add(k)); Object.keys(op.normal).concat(Object.keys(op.road)).forEach(k => reach.add(k)); }
  return (thrCache = { key, atk, reach, off });
}
function threatBox() {
  if (!st.thr || st.view !== 'plan') return '';
  const t = threatSets(), mine = myUnits().filter(u => !u.off && t.atk.has(u.k));
  return '<div class="box thrbox"><b>對方這回合的威脅範圍</b><div class="dim"><i class="lgthr a"></i>紅色斜線：對方這回合打得到的格子　<i class="lgthr r"></i>淡紅：對方走得到的格子</div>'
    + '<div>' + (mine.length ? '你有 <b>' + mine.length + '</b> 個單位站在對方打得到的地方：' + mine.map(u => esc(u.label)).join('、') + '。' : '你的部隊目前都不在對方的直接攻擊範圍內。') + '</div>'
    + '<div class="dim">另外：對方的遠程火力全圖都打得到' + (t.off ? '；對方場外還有 <b>' + t.off + '</b> 個空降單位，可以落在任何沒有部隊的陸地格' : '') + '。</div></div>';
}

// ---------- 炸橋代價 ----------
function bridgeCost(id) {
  const S = st.S, l = LINKS[id], at = k => G.unitsAt(S, k).filter(u => u.side === 'blue').map(u => u.label), A = at(l.a), B = at(l.b);
  return '<div class="box costbox"><b>引爆' + l.name + '：先想清楚代價</b><ul>'
    + '<li>紅軍立刻得 <b>' + G.VP_BLOW + ' 分</b>。</li>'
    + '<li>橋炸了就<b>再也不能通行</b>，雙方都一樣，工兵也修不回來。</li>'
    + '<li>' + G.hexName(l.a) + '那一端：' + (A.length ? A.join('、') : '沒有藍軍') + '；' + G.hexName(l.b) + '那一端：' + (B.length ? B.join('、') : '沒有藍軍') + '。炸了之後，兩岸的部隊不能經由這座橋互相支援或撤退。</li>'
    + '<li>好處：紅軍的戰車、重裝營不能從這裡過河，只能繞遠路，或只靠步兵在渡河點強渡。</li></ul></div>';
}

// ---------- 據點守備一覽 ----------
function sitesBox() {
  const S = st.S; let s = '<details class="box sites"' + (st.sitesOpen === false ? '' : ' open') + '><summary data-a="sitesT"><b>據點一覽</b><span class="dim">（點一下收合）</span></summary><table>';
  for (const [k, name, pts] of G.VP_SITE) {
    const c = S.control[k], guard = G.unitsAt(S, k).filter(u => u.side === c), near = G.nbrs(k).reduce((a, n) => a + G.unitsAt(S, n).filter(u => u.side !== c).length, 0);
    let stt, cls;
    if (c === st.side) { if (!guard.length && near) { stt = '沒有人守，旁邊有對方 ' + near + ' 個單位'; cls = 'bad'; } else if (near) { stt = '旁邊有對方 ' + near + ' 個單位'; cls = 'warn'; } else if (!guard.length) { stt = '目前沒有人守'; cls = 'warn'; } else { stt = '安全'; cls = 'ok'; } }
    else { stt = '對方控制' + (guard.length ? '，守軍 ' + guard.length + ' 個' : '，沒有守軍') + (near ? '；你有 ' + near + ' 個單位在旁邊' : ''); cls = 'foe'; }
    s += '<tr data-a="hiK" data-arg="' + k + '"><td><i class="cdot c-' + c + '"></i>' + name + '</td><td class="dim">+' + pts + '</td><td>' + (guard.length ? guard.map(u => esc(u.label)).join('、') : '—') + '</td><td class="st ' + cls + '">' + stt + '</td></tr>';
  }
  return s + '</table></details>';
}

// ---------- 送出前確認 ----------
function idleUnits() { const o = ord(); return myUnits().filter(u => !o.units[u.id] && !u.off); }
function confirmBox() {
  const idle = idleUnits(), o = ord(), fireLeft = supLeft('fire'), artyLeft = supLeft('arty');
  let s = '<div class="box askbox"><b>送出之前再確認一下</b><ul>';
  if (idle.length) s += '<li>還有 <b>' + idle.length + '</b> 個單位沒下命令：' + idle.map(u => esc(u.label)).join('、') + '。它們會<b>原地固守</b>。</li>';
  if (fireLeft > 0) s += '<li>這回合的' + supName('fire', st.side) + '<b>還沒用</b>（每回合都會補滿，不用白不用）。</li>';
  if (artyLeft > 0) s += '<li>這回合的砲兵營射擊<b>還沒用</b>（砲兵營還在就每回合都有）。</li>';
  return s + '</ul>' + btn('submit2', null, '確定送出', 'primary ' + st.side) + btn('askno', null, '回去再看看', 'ghost') + '</div>';
}

// ---------- 戰情快報 ----------
function newsText() {
  const S = st.S;
  if (S.turn === 1 && st.view === 'plan') return '第 1 回合戰情快報｜紅軍已在下罟海灘登陸，裝甲部隊沿台61線集結｜藍軍據守台北港、淡江大橋與關渡大橋｜雙方指揮官，請下達第一道命令';
  const evs = st.events || []; if (!evs.length) return '';
  const pick = evs.filter(e => /^(control|port|reinf|exit|take|retreat|attack|land|eng|fire)$/.test(e.k)).slice(0, 6).map(e => String(e.text).split(/[。；]/)[0]).filter(Boolean);
  const h = S.vpHist.length ? S.vpHist[S.vpHist.length - 1] : null;
  return '第 ' + (st.lastTurn || S.turn - 1) + ' 回合戰情快報｜紅軍戰果 ' + S.vp + ' 分' + (h ? '（' + (h.got >= 0 ? '+' : '') + h.got + '）' : '') + (pick.length ? '｜' + pick.join('｜') : '｜前線暫時平靜');
}
function drawNews() {
  let el = $('#news'); const wrap = $('#mapwrap'); if (!wrap) return;
  if (!el) { el = document.createElement('div'); el.id = 'news'; wrap.appendChild(el); }
  const t = (st.view === 'plan' || st.view === 'result') && st.S ? newsText() : '';
  if (!t) { el.style.display = 'none'; el.dataset.t = ''; return; }
  el.style.display = '';
  if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = '<b>戰情快報</b><div class="nw"><span style="animation-duration:' + Math.max(14, t.length * 0.32).toFixed(0) + 's">' + esc(t) + '</span></div>'; }
}

// ---------- 關鍵一刻 ----------
function keyMoment() {
  const S = st.S; if (!st.rec.length || !S.vpHist.length) return null;
  let best = null; for (const h of S.vpHist) { const r = st.rec.find(x => x.turn === h.turn); if (!r) continue; const lossN = (r.events || []).filter(e => e.k === 'attack' || e.k === 'fire').length; const v = Math.abs(h.got) * 2 + lossN; if (!best || v > best.v) best = { v, turn: h.turn, h, r }; }
  if (!best) return null;
  const ev = best.r.events || [], has = re => ev.some(e => re.test(e.text || ''));
  let q;
  if (has(/炸毀|引爆/)) q = '藍軍在這一回合炸了橋。如果當時沒有炸，紅軍會從哪裡、多快打過來？炸橋換到的時間，值得紅軍那幾分嗎？';
  else if (has(/台北港/) && has(/占領|控制/)) q = '台北港在這一回合易手。如果藍軍早一回合多派一個單位守港，結果會不會不一樣？紅軍拿下港口之後，藍軍最該做什麼？';
  else if (has(/突破/)) q = '紅軍在這一回合突破往台北。藍軍的防線是哪裡出了縫隙？如果你是藍軍指揮官，會把預備隊放在哪裡？';
  else if (best.h.got < 0) q = '這一回合紅軍的分數不升反降。是攻擊太分散、沒有先用火力壓制，還是被藍軍抓到空檔反擊？';
  else q = '這一回合分數變化最大。雙方各做對了什麼、做錯了什麼？如果重來一次，你會改哪一道命令？';
  return { turn: best.turn, got: best.h.got, q };
}

// ---------- 名詞一點就懂 ----------
const GLOSS = {
  '壓制': '被火力打到抬不起頭：這一回合攻擊和防守都只剩一半，而且最多只能走一格。',
  '接敵': '前進途中遭遇敵方部隊，也就是走到它旁邊的格子。一接敵就必須停下來，不能繼續往前走。',
  '渡河點': '河面較窄、可以涉水或架橋過河的地方。步兵可以自己渡河；其他單位要靠工兵連在渡河點兩端之一協助。',
  '突破口': '往台北方向的出口。紅軍地面部隊走進去就算「突破往台北」，每個單位 +' + 3 + ' 分。',
  '掩蔽': '城鎮、山地這種有房子、有地形可以躲的地方。守在這裡的部隊，防守戰力加倍。',
  '戰力比': '攻方戰力除以守方戰力。大約 2 比 1 才能把守軍逼退，4 比 1 以上可能直接擊潰。',
  '固守': '這一回合不動，留在原地防守。沒有下命令的單位都會固守。',
  '工兵連': '專門處理橋梁、障礙的部隊：可以設置阻絕擋路、準備爆破橋梁，也能幫其他單位在渡河點過河。',
  '阻絕': '在橋上或隧道裡設路障。設好之後誰都不能通過，之後也可以撤除。',
  '爆破': '在橋上裝好炸藥。準備爆破要花一回合，之後藍軍才能下令引爆。',
  '空降': '用運輸機把部隊空投到戰場上。紅軍的空降單位一開始在場外，一回合最多空投 2 個。',
  '遠程火力': '火砲或火箭從遠處打過來。打一整格，那一格每個單位各損失 1 點，整格被壓制。雙方每回合各有一次：藍軍用的是海馬士多管火箭（HIMARS，裝在卡車上的多管火箭，打完可以很快開走），紅軍用的是 191 遠程多管火箭。藍軍的砲兵營還在時，另外多一次「砲兵營射擊」。',
  '空中支援': '飛機來轟炸，威力比遠程火力大（每個單位各損失 2 點），但整場次數有限，飛進對方防空範圍還可能被打下來。',
  '防空': '保護某個區域不被飛機轟炸的武器。空中支援打進對方防空範圍，有一半機率被攔截。',
  '重裝營': '從台北港上岸的重型裝甲部隊，攻擊和防守都最強。',
  '機步營': '坐裝甲車移動的步兵：比步兵快，可以走大路快速機動。',
  '守備營': '專門守據點的部隊：攻擊力不高，但很耐打。',
  '陸戰營': '兩棲部隊：速度跟機步營一樣，而且可以從渡河點過河。',
  '兩棲裝甲營': '紅軍會浮水的裝甲車部隊：火力不強，但河岸任何地方都能直接過河，不用靠橋或渡河點。',
  '砲兵營': '藍軍的火砲部隊：只要它還在，藍軍每回合可以多一次「砲兵營射擊」；本身只有 2 點兵力，很容易被打掉。',
  '後備營': '戰事開打後臨時動員的部隊：訓練和裝備都不足，兵力只有 1 點，只能占位置、拖時間。',
  '特戰營': '輕裝的精銳部隊：越野很快，可以搭直升機機降，但沒有重裝備。',
  '逆登陸': '守方從海上繞到攻方的後面上岸，威脅對方的灘頭和補給。',
  '機降': '部隊搭直升機直接降落到目的地，不用走地面的路。',
  '戰車營': '以戰車為主的部隊：在開闊地衝擊力最強，但在市區巷弄裡施展不開。',
  '步兵營': '徒步作戰的部隊：走得慢，但可以自己渡河，也最適合在市區作戰。',
  '走大路': '沿著道路快速移動，可以走得比平常遠很多，但只能沿著路走。',
  '據點': '雙方爭奪的重要地點（台北港、淡江大橋兩端、關渡大橋東端）。紅軍每回合結束時控制幾個，就得幾分。',
  '戰果': '紅軍累積的分數，代表攻勢的進展。累積到門檻紅軍就贏，撐到最後還沒到則藍軍贏。',
  '追擊': '守軍在被攻擊之前就撤走了，攻方追上去占領那一格，撤走的單位邊退邊損失。',
  '後撤': '守軍打輸了，被迫退到後面一格。',
  '會合': '兩個單位走到同一格。一格最多站兩個單位，攻擊時可以一起出力，但也一起挨火力。',
  '增援': '從後方補上來的新部隊。紅軍靠台北港上岸，藍軍的增援在第 2、3、4 回合分三批抵達。',
  '舊市區': '巷弄狹窄、房子密集的老城區（例如三重、蘆洲、五股）。走大路經過一格算兩格，攻方在這裡比較容易吃虧。',
  '殲滅': '一個單位的兵力被打到 0，從戰場上消失。'
};
const GLOSS_RE = new RegExp(Object.keys(GLOSS).sort((a, b) => b.length - a.length).join('|'), 'g');
function wrapTerms(root) {
  if (!root) return; const used = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('button,.term,.who,.tut,summary,.calc,#termpop,.olist') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) { const t = n.nodeValue; let m, last = 0, frag = null; GLOSS_RE.lastIndex = 0;
    while ((m = GLOSS_RE.exec(t))) { if (used.has(m[0])) continue; used.add(m[0]); frag = frag || document.createDocumentFragment(); frag.append(t.slice(last, m.index)); const sp = document.createElement('span'); sp.className = 'term'; sp.dataset.a = 'term'; sp.dataset.arg = m[0]; sp.textContent = m[0]; frag.append(sp); last = m.index + m[0].length; }
    if (frag) { frag.append(t.slice(last)); n.replaceWith(frag); } }
}
let termT = null;
function showTerm(w) {
  let el = $('#termpop'); if (!el) { el = document.createElement('div'); el.id = 'termpop'; document.body.appendChild(el); }
  el.innerHTML = '<b>' + esc(w) + '</b>' + esc(GLOSS[w] || '') + '<button data-a="termx" class="x">✕</button>'; el.classList.add('on');
  clearTimeout(termT); termT = setTimeout(() => el.classList.remove('on'), 9000);
}

// ---------- 地標小知識 ----------
const TRIVIA = {
  '淡江大橋': ['淡江大橋', '2026 年 5 月 12 日通車，橫跨淡水河口、連接淡水和八里。主跨 450 公尺，是全球跨距最長的單塔不對稱斜張橋，由已故建築師札哈．哈蒂（Zaha Hadid）的事務所設計。通車後淡水到八里的車程從約半小時縮短到 8 分鐘左右。', '在這場推演裡，它是紅軍從八里直取淡水最快的路，也是藍軍最難下決心的炸橋目標。'],
  '關渡大橋': ['關渡大橋', '1983 年 10 月 31 日通車的紅色鋼拱橋，全長 809 公尺，由林同棪設計，連接八里與關渡，是台15線的一段。', '它是淡水河上游、紅軍進入台北盆地北側的另一個門戶。'],
  '台北港': ['台北港', '位在八里的填海造陸港口，第一期工程 1993 年開工、1998 年完工，是台灣最新的國際商港之一，貨櫃碼頭以自動化聞名。', '在推演裡，紅軍控制港口夠久，就能源源不絕地讓重裝營上岸。'],
  '淡江大學': ['淡江大學淡水校園', '校園蓋在淡水的五虎崗上。驚聲紀念大樓 1982 年落成，地上 12 層，是當時全國大學裡最高的大樓；大樓前面是圓形的四層樓，象徵藝術，後面是方形的十二層樓，象徵科學。樓前的書卷廣場有一座四片繞圈的竹卷雕塑，學生都叫它「蛋捲廣場」。', '這兩格只是校園造景，對戰局沒有影響：部隊開到這裡不會得分。'],
  '淡水': ['淡水', '淡水河出海口的老鎮，有淡水老街、紅毛城和有名的淡水夕照。淡水夕照在日治時期就被選為台灣八景之一。', '淡江大學在淡水老街東北的五虎崗上，地圖上那支紅色大頭針就是你現在的位置。校園東邊是台2線（淡金路）和淡海輕軌的淡江大學站。'],
  '紅樹林': ['紅樹林', '捷運紅樹林站旁的淡水河岸，長滿一種叫水筆仔的紅樹林植物，是台灣面積最大的水筆仔純林之一，劃為自然保留區。', '泥灘地車輛很難通行，所以在推演裡，部隊只能沿著河岸的道路走。'],
  '觀音山': ['觀音山', '八里旁的觀音山，最高峰硬漢嶺約 616 公尺，從淡水看過去像一尊仰臥的觀音。', '山地有掩蔽，守方防守戰力加倍；台64線從觀音山隧道穿過。'],
  '八里': ['八里', '淡水河南岸的老聚落，清代曾是北台灣的重要港口，後來因河口淤積才被淡水取代。', '今天的台北港就蓋在八里外海。'],
  '下罟海灘': ['下罟海灘', '八里西邊、台61線旁的沙岸。', '推演一開始，紅軍就是從這一帶登陸的。'],
  '林口': ['林口', '觀音山西南方的台地，地勢比周圍高，往下可以俯瞰台北港和五股。', '台地邊緣坡度陡，道路不多，部隊進出要繞路。遊戲裡，藍軍的 66 旅陸戰一營第 2 回合從這裡出動。'],
  '關渡': ['關渡', '淡水河與基隆河交會的地方，有關渡宮和關渡自然公園。', '它是關渡大橋的東端，也是推演中藍軍守住台北盆地北口的關鍵據點。'],
  '北投': ['北投', '台北盆地北邊、以溫泉聞名的地方。', '在推演裡是往台北的突破口之一：紅軍地面部隊走到這裡，每個單位 +3 分。'],
  '三重': ['三重', '台北橋西側、人口密集的老城區，巷弄狹窄。', '在推演裡是往台北的另一個突破口；走大路經過舊市區一格算兩格。'],
  '五股': ['五股', '淡水河西岸，觀音山東南麓的市區，台64線從這裡通往台北。', '舊市區巷弄多，攻方在這裡容易吃虧。'],
  '蘆洲': ['蘆洲', '淡水河與二重疏洪道之間的老市區。', '舊市區巷弄多，攻方在這裡容易吃虧。'],
  '竹圍': ['竹圍', '淡水和關渡之間、沿著淡水河的住宅區，捷運竹圍站就在這裡。', '這裡有一處渡河點，步兵可以從八里那一側涉水過來。'],
  '沙崙': ['沙崙', '淡水西北邊的海水浴場一帶，淡江大橋的北端就落在附近。', '淡江大橋北端是推演中的據點之一。'],
  '淡海新市鎮': ['淡海新市鎮', '淡水北邊規劃開發的新市鎮，淡海輕軌經過這裡。', ''],
  '關渡平原': ['關渡平原', '關渡、北投之間僅存的大片稻田與濕地。', '開闊地上裝甲衝擊力最強，步兵在這裡打戰車會吃虧。']
};
// 不是格子名稱的地標：只在立體地圖上有名字或模型。點名字、點它附近，或點它所在的格子，都看得到
Object.assign(TRIVIA, {
  '淡海輕軌': ['淡海輕軌', '淡水的輕軌電車。綠山線 2018 年 12 月通車，從捷運紅樹林站沿淡金路到淡海新市鎮的崁頂站，共 11 站，各站的公共藝術都由繪本作家幾米設計；藍海線第一期 2020 年 11 月通車，通到淡水漁人碼頭。', '地圖上那條綠色的軌道就是綠山線，其中一站就叫「淡江大學」。'],
  '台2線（淡金路）': ['台2線（淡金公路）', '省道台2線沿著北海岸和東北角走，從關渡經淡水、三芝、金山、基隆一路到宜蘭蘇澳。淡水到金山這一段叫淡金公路，淡水市區這一段就是大家說的淡金路。', '遊戲裡，它是淡水這一側往北的主要道路；走大路的部隊沿著它跑得最快。'],
  '台61線': ['台61線（西濱快速公路）', '沿著西海岸走的快速公路，北端在八里的台北港旁，南到台南七股，全長約 300 公里，是台灣最長的快速公路。', '推演裡，紅軍上岸後的裝甲部隊就是沿著台61線集結、往港口推進。'],
  '觀音山隧道': ['觀音山隧道', '台64線快速公路（八里到新店）穿過觀音山的隧道，讓八里、台北港和五股、板橋之間不必繞山。', '遊戲裡它是八里往五股的捷徑。隧道口很窄，工兵設了阻絕，對方就得繞路。'],
  '渡河點': ['渡河點', '淡水河在這幾個地方河面比較窄、兩岸好上下，步兵可以搭小艇或涉水過去。', '遊戲裡：步兵、陸戰營、特戰營可以自己過；戰車這類車輛要有工兵連在渡河點旁邊架門橋才過得去。隔著河打，攻方戰力減半。'],
  '突破口': ['突破口', '地圖邊緣通往台北市區的兩個出口：北邊走北投，南邊走三重。', '紅軍的地面部隊每走出去一個單位，就得 ' + G.VP_EXIT + ' 分；藍軍只要有部隊站在上面，紅軍就得先把它打退。'],
  '捷運淡水信義線': ['捷運淡水信義線', '淡水到台北車站這一段 1997 年通車，路線沿用的是 1988 年停駛的台鐵淡水線。過了關渡之後沿著淡水河右岸走，終點就是淡水站。', '地圖上淡水、紅樹林、竹圍三站都在戰場裡。'],
  '總統府': ['總統府', '1919 年落成，原本是日治時期的台灣總督府。紅磚配白色橫帶，中央高塔約 60 公尺，從空中看整棟樓是一個「日」字。', '它在戰場外。紅軍往台北「突破」的終點，指的就是這一帶的政治中樞。'],
  '中正紀念堂': ['中正紀念堂', '1980 年落成啟用，藍色琉璃瓦配白色大理石牆，主建築高約 70 公尺，前面是自由廣場。', ''],
  '龍山寺': ['艋舺龍山寺', '1738 年創建，主祀觀世音菩薩，是台北最有名的老廟之一，也是國定古蹟。', ''],
  '北門': ['北門（承恩門）', '清代台北府城的北門，1884 年建成。台北城原本有五座城門，只有這一座還保持當年的樣子。', ''],
  '台北車站': ['台北車站', '現在的車站大樓 1989 年啟用，台鐵、高鐵、捷運和機場捷運都在這裡交會，是台北最大的交通樞紐。', ''],
  '圓山大飯店': ['圓山大飯店', '蓋在劍潭山上的宮殿式大飯店，1952 年創立，現在紅柱金瓦的主樓 1973 年落成，多年來是接待外國貴賓的地方。', '它在基隆河邊，過了這裡就進台北市中心了。'],
  '台北市區': ['台北市區', '台北盆地的中心，政府機關、車站和商業區都集中在這裡。', '整場推演，藍軍守的就是通往這裡的路。'],
  '士林': ['士林', '基隆河北岸的老市區，士林夜市和故宮博物院都在士林區。', ''],
  '天母': ['天母', '士林北邊、陽明山腳下的住宅區，早年有不少外國僑民住在這裡。', ''],
  '社子島': ['社子島', '基隆河和淡水河交會處的沙洲。因為地勢低、容易淹水，幾十年來一直限制開發，還看得到大片菜園和矮房子。', '遊戲裡這一塊不開放，部隊不能進去。'],
  '新莊': ['新莊', '淡水河西岸的老市街，清代靠河運興起，是北台灣很早就繁榮起來的地方。', ''],
  '板橋': ['板橋', '新北市政府所在地，林本源園邸（林家花園）就在這裡。', ''],
  '基隆河': ['基隆河', '從平溪發源，繞過基隆、汐止、內湖、士林，最後在關渡流進淡水河，全長約 86 公里。', ''],
  '海馬士發射陣地': ['海馬士多管火箭（HIMARS）', '美國製的輪式多管火箭發射車，一輛車背一個發射箱，可以裝 6 枚導引火箭（射程約 70 公里），或 1 枚陸軍戰術飛彈（射程約 300 公里）。打完就能開走，對方不容易反擊。我國向美國採購 29 套，首批 11 套在 2024 年交付陸軍。', '推演裡藍軍每回合一次的「海馬士多管火箭」就是從這裡打出去的。它放在戰場外面的關渡平原，是造景，不是棋子，紅軍打不到它。'],
  '淡水河': ['淡水河', '由大漢溪、新店溪、基隆河匯流而成，全長約 159 公里，是台灣第三長的河。清代到日治初期，船可以從河口一路開到艋舺和大稻埕。', '整場推演就是圍繞這條河打的：誰控制河口的兩座橋，誰就控制進台北的路。']
});
TRIVIA['淡江大學'][2] = '國際事務與戰略研究所（大家說的「淡江戰略所」）1982 年成立，是國內第一個研究和教授戰略的研究所。' + (TRIVIA['淡江大學'][2] || '');
// 這些地標在地圖上的位置（平面地圖的座標）
let POIS = null;
function poiList() {
  if (POIS) return POIS; const g = (e, n) => [(e - MAP.geo.e0) / MAP.geo.mpp, (MAP.geo.n1 - n) / MAP.geo.mpp], L = [], add = (key, xy) => L.push({ key, x: xy[0], y: xy[1], hex: hexAt(xy[0], xy[1]) });
  add('淡江大學', g(MAP.tk.campus[0], MAP.tk.campus[1])); add('淡海輕軌', g(MAP.tk.st[4][1], MAP.tk.st[4][2])); add('台2線（淡金路）', g(MAP.tk.st[1][1], MAP.tk.st[1][2])); add('台61線', MAP.roadlines[0].pts[20]);
  for (const l of Object.values(LINKS)) { const a = ctr(l.a), b = ctr(l.b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (l.type === 'ford') add('渡河點', m); else if (l.type === 'tunnel') add('觀音山隧道', m); }
  for (const e of G.EXITS) add('突破口', ctr(e));
  for (const [t, e, n] of [['台北市區', 303700, 2772600], ['士林', 302954, 2776181], ['天母', 303449, 2778620], ['社子島', 299419, 2777497], ['新莊', 295410, 2769840], ['板橋', 296730, 2767408], ['基隆河', 301100, 2775500], ['淡水河', 300440, 2772060],
    ['捷運淡水信義線', 301500, 2778750], ['總統府', 301655, 2770306], ['中正紀念堂', 302666, 2769711], ['龍山寺', 300445, 2769991], ['北門', 301591, 2771169], ['台北車站', 302166, 2771172], ['圓山大飯店', 303081, 2774576]]) add(t, g(e, n));
  return (POIS = L);
}
function triviaKeyFor(k) {       // 這一格本身的小知識（橋頭算橋的）
  const h = k && MAP.hexes.find(x => G.K(x.c, x.r) === k); if (!h) return null;
  for (const l of Object.values(LINKS)) if (l.type === 'bridge' && (l.a === k || l.b === k) && TRIVIA[l.name]) return l.name;
  return h.name && TRIVIA[h.name] ? h.name : null;
}
function triviaFor(k) { const key = triviaKeyFor(k); return key ? TRIVIA[key] : null; }
function triviaKeyOfLabel(t) {       // 地圖上的名字 → 小知識
  if (!t) return null; if (t.includes('淡江大學')) return '淡江大學'; if (t.startsWith('突破口')) return '突破口'; if (TRIVIA[t]) return t;
  for (const l of Object.values(LINKS)) if (t.startsWith(l.name) && TRIVIA[l.name]) return l.name;
  return null;
}
function triviaKeys(k, ex) {       // 這一下點擊要顯示哪幾則：先看有沒有點到名字，再看點的位置附近有沒有地標，最後是那一格本身和格子裡的地標
  const lk = ex && triviaKeyOfLabel(ex.label); if (lk) return [lk];
  const keys = [], push = key => { if (key && TRIVIA[key] && !keys.includes(key)) keys.push(key); };
  if (ex && ex.x != null) { let best = null, bd = 60; for (const p of poiList()) { const d = Math.hypot(p.x - ex.x, p.y - ex.y); if (d < bd) { bd = d; best = p.key; } } push(best); }
  push(triviaKeyFor(k)); if (k) for (const p of poiList()) if (p.hex === k) push(p.key);
  return keys.length ? keys.slice(0, 3) : null;
}
function triviaBox() {
  if (st.uinfo) { const u = st.S.units.find(x => x.id === st.uinfo); if (u) return '<div class="box trivia uinfo"><div class="th"><b>🪖 部隊小介紹｜' + SIDE[u.side] + esc(u.label) + '</b>' + btn('trivx', null, '✕', 'x') + '</div>' + unitIntro(u.type, u) + '</div>'; }
  if (!st.trivia || !st.trivia.length) return '';
  return st.trivia.map((key, i) => { const t = TRIVIA[key]; return t ? '<div class="box trivia"><div class="th"><b>📍 地圖小知識｜' + t[0] + '</b>' + (i === 0 ? btn('trivx', null, '✕', 'x') : '') + '</div><div>' + t[1] + '</div>' + (t[2] ? '<div class="dim">' + t[2] + '</div>' : '') + '</div>' : ''; }).join('');
}
// ---------- 部隊小介紹：這種部隊在真實世界裡是做什麼的、在這場推演裡怎麼用 ----------
const UNITINFO = {
  gar: ['守備營', '負責固守一個地區的步兵部隊。平常就駐在當地、熟悉地形，任務是守住港口、橋頭、市區這些要點，而不是到處機動打擊。', '防守很硬（兵力 4），攻擊力弱、走得慢。讓它留在市區或橋頭固守最划算。'],
  mech: ['機步營', '「機步」是機械化步兵的簡稱：步兵搭裝甲車行動，跟得上戰車的速度，到了目的地再下車作戰。', '速度和戰車一樣快，在市區不像戰車那樣吃虧，適合拿來補防線的缺口。'],
  arm: ['戰車營', '以戰車為主的部隊，火力和防護都最強，在開闊地一衝起來很難擋。但進到巷弄狹窄的市區，視野和行動都受限，容易被躲在建築物裡的步兵從近距離伏擊。', '在開闊地攻擊時戰力是 1.5 倍；攻進市區戰力減半。'],
  heavy: ['重裝營', '戰車加上重型裝備的後續梯隊。這些裝備又大又重，要靠港口的碼頭和吊具才卸得下來，所以搶到港口之前上不了岸。', '全場最強的單位（攻擊力 5、兵力 5）。紅軍連續控制台北港兩回合後，每回合上岸一個。'],
  inf: ['步兵營', '徒步作戰的部隊。走得慢、火力不如戰車，但在市區和山地最好用，也能搭小艇或涉水過河。', '可以從渡河點自己過河；在開闊地打戰車，攻擊力減半。'],
  eng: ['工兵連', '負責架橋、排除障礙、設置阻絕（用障礙物把路封起來）和爆破的部隊，是幫別的部隊開路或擋路的，不是拿來正面作戰的。', '可以在橋和隧道設阻絕、撤除對方的阻絕；藍軍的工兵還能準備炸橋。有工兵在渡河點旁邊，車輛才過得了河。'],
  air: ['空降營', '搭運輸機、用降落傘跳到對方後方的輕裝步兵。可以繞過前線直接落在橋頭這類要點上，但落地時人會散開、沒有重裝備，要靠地面部隊盡快趕來會合。', '一開始在場外，下令後空降到指定的格子；落在對方防空範圍內有可能被攔截。兵力只有 2 點。'],
  lav: ['空降輕裝甲營', '可以用運輸機空投的輕型裝甲車部隊。比空降步兵火力強、跑得快，但裝甲薄，碰上正規的戰車營會吃虧。', '和空降營一樣從場外空降；落地後是車輛的速度。'],
  amph: ['兩棲裝甲營', '車體能浮在水上的裝甲車部隊，可以直接開進河裡游到對岸，不需要橋。為了能浮水，車身做得輕，火力和裝甲都比一般戰車弱。', '河岸任何地方都能過河，藍軍炸了橋也擋不住它；但攻擊力和兵力都只有 2 點。'],
  mar: ['陸戰營', '海軍陸戰隊的部隊，專長是從海上登陸：搭兩棲突擊車從軍艦下水，自己游上岸，上岸後繼續當裝甲運兵車用。因為能跨海調動，常被拿來增援別的防區，或是繞到對方背後上岸，這就叫「逆登陸」。', '機動力全場最強（一般移動 6 點、走大路 12 格），可以自己過河。遊戲裡有 66 旅和 99 旅各一個營。'],
  sof: ['特戰營', '受過跳傘、機降（搭直升機直接降落）、山地和夜間作戰訓練的輕裝精銳步兵。直升機可以把它直接送到最需要的地方，但人少、裝備輕，打不了長時間的正面硬仗。', '機動力強、可以自己過河；在開闊地打戰車，攻擊力減半。'],
  art: ['砲兵營', '用火砲從很遠的地方支援前線的部隊。打得遠、威力大，但自己幾乎沒有近戰能力；而且一開火，對方就能用雷達和觀測算出它的位置再打回來，這叫「反砲兵」。', '只要它還在，藍軍每回合除了海馬士多管火箭，還可以多一次「砲兵營射擊」，威力和海馬士一樣。兵力只有 2 點，對方的火箭和空中支援都打得到它。'],
  res: ['後備營', '平常是一般民眾的後備軍人，戰事開打後才臨時召集、編成部隊。人剛到齊，裝備和訓練都不足。', '兵力和攻擊力都只有 1 點。別拿它去進攻，占住位置、多拖一點時間就好。']
};
function unitIntro(type, u) {       // u：實際的單位（紅軍有移動力加成，數字要看陣營）
  const T = TYPES[type], x = UNITINFO[type]; if (!T || !x) return '';
  const mp = u && st.S ? G.mpOf(st.S, u) : T.mp, rd = u && st.S ? G.roadOf(st.S, u) : T.road, plus = mp - T.mp;
  return '<div>' + x[1] + '</div><div class="ust">攻擊力 ' + T.atk + '　滿編兵力 ' + T.str + '　一般移動 ' + mp + ' 點　走大路 ' + rd + ' 格' + (plus > 0 ? '<br><span class="dim">紅軍是進攻的一方，握有主動權：所有紅軍單位的移動力都比同型部隊多 ' + plus + '。</span>' : '') + '</div><div class="dim"><b>在這場推演裡：</b>' + x[2] + '</div>';
}

// ---------- 部隊對話框（只有文字，沒有語音） ----------
const pickL = a => a[Math.floor(Math.random() * a.length)];
function orderLine(u, x) {
  const S = st.S, T = TYPES[u.type], arm = !!T.armor, dest = k => G.hexName(k);
  if (!x) return pickL(['好，原地待命。', '收到，我們守在這裡。', '了解，先不動。']);
  const end = x.path && x.path.length ? x.path[x.path.length - 1] : null;
  if (x.type === 'attack') return pickL(arm ? ['戰車前進，目標' + dest(x.target) + '！', '砲塔轉向' + dest(x.target) + '！', '裝甲部隊，衝！'] : ['收到，準備攻擊' + dest(x.target) + '！', '目標' + dest(x.target) + '，跟上！', '上刺刀，出發！']);
  if (x.type === 'road') return pickL(['走大路，油門踩下去！', '沿公路快速前往' + dest(end) + '！', '收到，走大路比較快。']);
  if (x.type === 'move') return pickL(['收到，前往' + dest(end) + '。', '出發！目標' + dest(end) + '。', '了解，馬上動身。']);
  if (x.type === 'land') return pickL(['跳傘準備，目標' + dest(x.target) + '！', '綠燈亮了就跳！', '傘具檢查完畢！']);
  if (x.type === 'ford') return pickL(['捲起褲管，渡河！', '小心腳下，過河了！']);
  if (x.type === 'block' || x.act === 'block') return pickL(['路障馬上設好！', '這條路封起來了。']);
  if (x.type === 'prime' || x.act === 'prime') return pickL(['炸藥安裝中，請勿靠近！', '線路接好了，等命令。']);
  if (x.type === 'clear') return '把路障拆掉！';
  return '收到！';
}
let sayTurn = -1, saySnap = {};
// 增援抵達時，新到的部隊冒一句話（只有文字）
let sayRf = '';
function sayReinf() {
  if (!V3 || !V3.say || st.view !== 'result' || !st.S) return; const key = st.S.turn + '|' + st.events.length; if (sayRf === key) return; sayRf = key;
  const L = { march: '66 旅出動！', landing: '陸戰隊，上岸！', heli: '特戰營機降完成！', reserve: '預備隊趕到！', reservist: '後備部隊報到！', amph: '兩棲裝甲，上岸！' };
  st.events.filter(e => e.k === 'reinf' && L[e.card] && !(e.fx && st.v3d)).forEach((e, i) => G.unitsAt(st.S, e.hexes[0]).filter(u => e.text.includes(u.label)).forEach(u => V3.say(u.id, L[e.card], 4.5 + i * 0.4)));
}
function sayOrders() {
  if (!V3 || !V3.say || st.view !== 'plan' || !st.O || !st.S) return;
  const o = ord(), key = st.S.turn + st.side;
  if (sayTurn !== key) { sayTurn = key; saySnap = {}; for (const id of Object.keys(o.units)) saySnap[id] = JSON.stringify(o.units[id]); return; }
  const ids = new Set(Object.keys(o.units).concat(Object.keys(saySnap)));
  for (const id of ids) { const j = o.units[id] ? JSON.stringify(o.units[id]) : null; if (j === (saySnap[id] || null)) continue; const u = st.S.units.find(x => x.id === id); if (u && !u.off) V3.say(id, orderLine(u, o.units[id])); }
  saySnap = {}; for (const id of Object.keys(o.units)) saySnap[id] = JSON.stringify(o.units[id]);
}

// ---------- 連線對抗 ----------
function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
function remain() { return net.deadline ? (net.deadline - Date.now()) / 1000 : 0; }
function setNet(t) { net.status = t; const e = $('#netst'); if (e) e.textContent = t; }
async function makeBackend() {
  const pre = 'hong/TS5_' + net.room + '/';
  const parse = v => { if (v == null) return null; try { return JSON.parse(v); } catch (e) { return null; } };
  const cfg = Q.get('be') === 'local' ? null : window.FIREBASE_CONFIG;
  if (cfg) {
    try {
      const fb = 'https://www.gstatic.com/firebasejs/10.12.2/';
      const { initializeApp, getApps } = await import(fb + 'firebase-app.js');
      const { getDatabase, ref, onValue, set } = await import(fb + 'firebase-database.js');
      const db = getDatabase(getApps()[0] || initializeApp(cfg));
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
  net.be.set('pub', { ver: window.BUILD || '', seq: net.seq, gid: net.gid, phase: net.phase, secs: net.secs, ai: net.ai, auto: net.auto, remain: plan && net.deadline ? Math.max(0, Math.round(remain())) : 0,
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
  net.phase = 'result'; net.deadline = 0; st.view = 'host'; hostPublish(); render();
}
function hostCheck() {
  if (net.phase !== 'plan' || !net.auto) return;       // 預設由老師按「結算」；選了自動結算才會兩組送出就結算
  const need = ['blue', 'red'].filter(x => x !== net.ai);
  if (need.every(x => net.ord[x] && net.ord[x].done)) hostResolve();
}
function netSubmit(done) {
  net.be.set('ord/' + net.role, { gid: net.pub.gid, turn: st.S.turn, done, O: st.O[net.role] });
  net.sent = done; st.sel = null; st.pend = null; st.view = done ? 'wait' : 'plan'; render();
}
function netAct(a, arg) {
  if (a === 'h_open') { const r = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join(''); stat('room', { room: r }); location.href = location.pathname + '?role=ref&room=' + r + (Q.get('be') === 'local' ? '&be=local' : ''); return; }
  if (a === 'unsend') { netSubmit(false); return; }
  if (net.role !== 'ref') return;
  if (a === 'h_secs') { net.secs = +arg; }
  else if (a === 'h_auto') { net.auto = arg === '1'; }
  else if (a === 'h_hide') { net.hide = !net.hide; }
  else if (a === 'h_ai') { net.ai = arg; }
  else if (a === 'h_start') { st.S = G.newState((Math.random() * 1e9) | 0); net.gid = Date.now(); st.hist = []; st.settled = false; st.rec = []; st.rp = null; st.cardUrl = null; st.events = []; st.lastO = null; st.before = []; st.seen = {}; net.showQr = false; net.hide = false; hostPlan(); return; }
  else if (a === 'h_now') { hostResolve(); return; }
  else if (a === 'h_next') { if (net.phase === 'result') { if (st.S.over) { stat('end', { win: st.S.over.winner, turn: st.S.over.turn, m: 'net', room: net.room }); net.phase = 'over'; st.settled = true; hostPublish(); render(); } else hostPlan(); } return; }
  else if (a === 'h_lobby') { net.phase = 'lobby'; st.S = G.newState(1); st.events = []; st.lastO = null; st.cardUrl = null; hostPublish(); }
  else if (a === 'h_qr') { net.showQr = !net.showQr; }
  render();
}
function qrImg(url) { try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); } catch (e) { return '<div class="dim">（QR 碼元件沒有載入，請用下面的連結）</div>'; } }
function hostPanel() {
  const S = st.S, base = joinBase();
  const link = r => base + '?role=' + r + '&room=' + net.room + (Q.get('be') === 'local' ? '&be=local' : '');
  const qr = () => '<div class="qrs">' + ['blue', 'red'].map(r => '<div class="qr ' + r + '"><b>' + SIDE[r] + '掃這裡</b>' + qrImg(link(r)) + '<a href="' + link(r) + '" target="_blank" rel="noopener">開啟' + SIDE[r] + '頁面</a></div>').join('') + '</div>';
  let s = '<div class="who res">老師主控台｜房間 ' + net.room + '</div><div class="dim" id="netst">' + esc(net.status) + '</div>';
  if (net.phase === 'lobby') {
    s += qr() + '<div class="sec">每回合下令時間</div><div class="opts">' + [[0, '不限時'], [90, '90 秒'], [120, '2 分鐘'], [180, '3 分鐘']].map(([v, n]) => btn('h_secs', v, n, net.secs === v ? 'on' : '')).join('') + '</div>';
    s += '<div class="sec">誰來下令</div><div class="opts">' + [['', '兩組學生對抗'], ['red', '電腦當紅軍'], ['blue', '電腦當藍軍']].map(([v, n]) => btn('h_ai', v, n, net.ai === v ? 'on' : '')).join('') + '</div>';
    s += '<div class="sec">什麼時候結算</div><div class="opts">' + [['0', '老師按「結算」才結算'], ['1', '兩組都送出就自動結算']].map(([v, n]) => btn('h_auto', v, n, (net.auto ? '1' : '0') === v ? 'on' : '')).join('') + '</div>';
    s += '<div class="box hint">開始之後，這一頁會同時顯示紅藍兩軍正在排的命令，只給老師看，請不要投影出去。</div>';
    return s + btn('h_start', null, '兩組都準備好了，開始', 'primary');
  }
  if (net.phase === 'plan') {
    s += (net.deadline ? '<div class="cd big">剩下 <b id="cd">' + fmt(remain()) + '</b></div>' : '');
    const done = r => net.ai === r || !!(net.ord[r] && net.ord[r].done), all = done('blue') && done('red');
    s += '<div class="stat">' + ['blue', 'red'].map(r => '<div class="sd ' + r + '">' + SIDE[r] + '<b>' + (net.ai === r ? '電腦' : (done(r) ? '已送出 ✔' : '下令中…')) + '</b></div>').join('') + '</div>';
    s += btn('h_now', null, all ? '兩組都送出了：結算這一回合' : '不等了，現在就結算這一回合', 'primary' + (all ? ' tuthl' : ''));
    s += '<div class="dim">' + (net.auto ? '兩組都送出後會自動結算；時間到也會結算。' : '學生送出後不會自動結算，由你按上面的按鈕。') + '沒下命令的單位原地固守。</div>';
    if (net.hide) s += '<div class="box hint">雙方的命令已經隱藏，這時候可以投影。</div>';
    else ['red', 'blue'].forEach(r => { s += '<div class="box unit ' + r + '"><div class="un">' + SIDE[r] + '目前的命令' + (net.ai === r ? '' : (done(r) ? '（已送出）' : '（還在改）')) + '</div>' + (net.ai === r ? '<div class="dim">由電腦下令，結算時才決定。</div>' : rpOrders(S, net.ord[r] && net.ord[r].O, r)) + '</div>'; });
    s += btn('h_hide', null, net.hide ? '顯示雙方的命令（只給老師看）' : '隱藏雙方的命令（要投影時用）', 'ghost');
    s += scoreBox();
    s += btn('h_qr', null, net.showQr ? '收起 QR 碼' : '顯示 QR 碼（有人要重新加入）', 'ghost') + (net.showQr ? qr() : '');
    return s;
  }
  if (net.phase === 'over') return s + reviewPanel();
  return s + resultPanel();
}
// QR 碼要放「同學手機打得開」的網址：老師在教室電腦直接開 HTML 檔時（本機檔案），改用網路上的正式網址
function joinBase() {
  const here = location.origin + location.pathname, P = window.PUBLIC_URL;
  if (!P || Q.get('be') === 'local') return here;
  return /^https?:$/.test(location.protocol) && here.startsWith(P.replace(/index\.html$/, '')) ? here : P;
}
function verWarn(hv) {       // 老師的遊戲檔和同學開的版本不同：明白提醒，免得規則不一致
  let el = document.getElementById('verwarn'); const bad = hv && window.BUILD && hv !== window.BUILD;
  if (!bad) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'verwarn'; document.body.appendChild(el); }
  el.textContent = '版本不一致：老師的遊戲是第 ' + hv + ' 版，你這邊是第 ' + window.BUILD + ' 版。請老師改用最新的遊戲檔，或重新整理這一頁。';
}
// 字級：手機（直拿窄螢幕或橫拿矮螢幕）自動縮成八成，玩家自己按「字＋／－」的設定照樣有效
var SMALL = window.matchMedia ? window.matchMedia('(max-width:820px) and (orientation:portrait),(max-height:520px) and (orientation:landscape)') : null;
function applyFs() { document.documentElement.style.fontSize = Math.round(st.fs * (SMALL && SMALL.matches ? 0.78 : 1)) + 'px'; }
if (SMALL && SMALL.addEventListener) SMALL.addEventListener('change', applyFs);
async function netInit() {
  net.be = await makeBackend();
  if (net.role === 'ref') {
    st.S = G.newState(1); st.view = 'host'; let first = true;
    net.be.on('pub', v => {
      if (!first) return; first = false;
      if (v && v.S && v.phase !== 'lobby') {       // 重新整理頁面後，接回進行中的那一局
        st.S = v.S; net.gid = v.gid; net.seq = v.seq; net.phase = v.phase; net.secs = v.secs; net.ai = v.ai || ''; net.auto = !!v.auto;
        try { const r = JSON.parse(safeGet('ts5_rec_' + net.room) || 'null'); if (r && r.gid === net.gid && Array.isArray(r.rec)) st.rec = r.rec; } catch (e) { /* 沒有就算了 */ }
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
      verWarn(v.ver);
      const reveal = net.pub && net.pub.gid === v.gid && net.pub.S.turn === v.S.turn && net.pub.phase === 'result' && v.phase === 'over';       // 老師按了「遊戲結算」：只公布勝負，不重播動畫
      const fresh = (!net.pub || net.pub.gid !== v.gid || net.pub.S.turn !== v.S.turn || net.pub.phase !== v.phase) && !reveal;
      if (st.rp) { clearTimeout(rpT); st.rp = null; }
      if (!net.pub || net.pub.gid !== v.gid) { st.seen = {}; st.rec = []; st.settled = false; st.cardUrl = null; net.planS = null; st.tut = v.phase === 'plan' && v.S.turn === 1 && tutOn() ? { n: 0 } : null; }
      net.pub = v; st.S = v.S; net.secs = v.secs;
      if (v.phase === 'plan') {
        if (fresh) { st.O = { blue: G.emptyOrders(), red: G.emptyOrders() }; st.side = net.role; st.sel = null; st.pend = null; st.hi = []; net.sent = false; st.view = 'plan'; net.deadline = v.secs ? Date.now() + v.remain * 1000 : 0; net.planS = { turn: v.S.turn, s: JSON.stringify(v.S) }; }
      } else {
        st.events = v.events || []; st.lastO = v.lastO; st.before = v.before || []; st.lastTurn = v.lastTurn; if (st.lastO && st.events.length && st.S) { if (st.lastTurn <= 1) st.hist = st.hist.filter(h => h.turn < 1); histPost({ turn: st.lastTurn, units: '（連線端沒有這一段）', red: histOrders(st.S, st.lastO, 'red'), blue: histOrders(st.S, st.lastO, 'blue') }); } st.side = net.role;
        if (fresh && net.planS && net.planS.turn === v.lastTurn && v.lastO) recPush({ turn: v.lastTurn, S0: net.planS.s, O: v.lastO, before: v.before || [], events: v.events || [], S1: JSON.stringify(v.S) });
        if (fresh) { st.newCards = []; st.events.forEach(e => { if (e.card && !st.seen[e.card]) { st.seen[e.card] = 1; st.newCards.push(e.card); } }); st.hi = []; st.fxQueue = st.events.filter(e => e.fx).map(e => e.fx); }
        if (v.phase === 'over') st.settled = true; st.view = v.phase === 'over' ? 'over' : 'result'; net.deadline = 0;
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
      if (net.auto && Date.now() > net.deadline + 2500) hostResolve();
    }
    if (net.role !== 'ref' && st.view === 'plan' && net.deadline && Date.now() > net.deadline) { toast('時間到，命令已自動送出。'); netSubmit(true); }
  }, 1000);
  render();
}

// ---------- 開啟紀錄：不記 IP，只記時間、裝置類型、來源、版本與一組隨機的裝置代號 ----------
const STATP = 'hong/TS5stat';
let statDbP = null;
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } }
function devId() { let d = lsGet('ts_dev'); if (!d) { d = Math.random().toString(36).slice(2, 8).toUpperCase(); lsSet('ts_dev', d); } return d; }
function devKind() { const tp = navigator.maxTouchPoints || 0, w = Math.min(screen.width, screen.height); if (/iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && tp > 1)) return '平板'; if (tp > 0) return w < 600 ? '手機' : '平板'; return '電腦'; }
function statOn() { return !!window.FIREBASE_CONFIG && Q.get('be') !== 'local' && !Q.has('stats') && !Q.has('nostat') && lsGet('ts_nostat') !== '1' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); }
function statDb() {
  if (!statDbP) statDbP = (async () => {
    const fb = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const { initializeApp, getApps } = await import(fb + 'firebase-app.js');
    const d = await import(fb + 'firebase-database.js');
    return { d, db: d.getDatabase(getApps()[0] || initializeApp(window.FIREBASE_CONFIG)) };
  })();
  return statDbP;
}
function stat(k, x) {
  if (!statOn()) return;
  const rec = Object.assign({ k, t: Date.now(), dev: devKind(), id: devId(), src: location.protocol === 'file:' ? '教室檔' : '網址', v: window.BUILD || '' }, x || {});
  statDb().then(({ d, db }) => d.set(d.push(d.ref(db, STATP)), JSON.stringify(rec))).catch(() => { /* 統計失敗不影響遊戲 */ });
}
const MODE = { pvb: '單人當藍軍', pvr: '單人當紅軍', hot: '同機兩組', demo: '看電腦示範', net: '連線對抗' };
const KIND = { open: '打開遊戲', join: '進入連線房間', start: '開始一局', room: '開房間', end: '打完一局' };
function statsPage() {
  const cov = $('#cover'); if (cov) cov.remove();
  document.title = '開啟紀錄｜淡水河口：紅藍對抗（精簡版）';
  const me = devId(), box = $('#menu');
  const d0 = new Date(Date.now() - 6 * 864e5), iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  let from = Q.get('from') || iso(d0), hideMe = false, rows = null, err = '';
  const day = ms => iso(new Date(ms)), hm = ms => { const x = new Date(ms); return (x.getMonth() + 1) + '/' + x.getDate() + ' ' + String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function draw() {
    let h = '<div class="menu stats"><h1>遊戲開啟紀錄（精簡版・老師用）</h1><p class="sub">只記時間、裝置類型（電腦／平板／手機）、從網址還是教室檔打開、版本，以及每台裝置自己產生的隨機代號；不記 IP，也不記姓名。</p>';
    h += '<div class="box"><label>從 <input type="date" id="stFrom" value="' + from + '"></label>　<label><input type="checkbox" id="stHide"' + (hideMe ? ' checked' : '') + '> 不算這台裝置（代號 ' + me + '）</label>　<button class="sm" id="stReload">重新讀取</button></div>';
    h += '<div class="box">這台裝置目前' + (lsGet('ts_nostat') === '1' ? '<b>不會</b>被記錄。<button class="sm" id="stMe">恢復記錄這台</button>' : '<b>會</b>被記錄。<button class="sm" id="stMe">這台以後不要記（自己測試用）</button>') + '</div>';
    if (err) h += '<div class="box hint">' + esc(err) + '</div>';
    if (!rows) { box.innerHTML = h + '<p>讀取中…</p></div>'; bind(); return; }
    const t0 = new Date(from + 'T00:00:00').getTime() || 0;
    const R = rows.filter(r => r.t >= t0 && !(hideMe && r.id === me));
    const days = {}; R.forEach(r => { const k = day(r.t); const o = days[k] = days[k] || { open: 0, join: 0, start: 0, room: 0, end: 0, ids: new Set(), others: new Set() }; o[r.k] = (o[r.k] || 0) + 1; o.ids.add(r.id); if (r.id !== me) o.others.add(r.id); });
    const all = new Set(R.map(r => r.id)), oth = new Set(R.filter(r => r.id !== me).map(r => r.id));
    h += '<div class="box"><b>' + from + ' 起：</b>打開 ' + R.filter(r => r.k === 'open').length + ' 次、開始 ' + R.filter(r => r.k === 'start').length + ' 局、打完 ' + R.filter(r => r.k === 'end').length + ' 局、開房間 ' + R.filter(r => r.k === 'room').length + ' 次；共 ' + all.size + ' 台不同裝置，其中 <b>' + oth.size + ' 台不是這台</b>。</div>';
    h += '<table class="sttab"><tr><th>日期</th><th>打開</th><th>開始一局</th><th>打完</th><th>開房間</th><th>進入連線房間</th><th>不同裝置</th></tr>' + Object.keys(days).sort().reverse().map(k => { const o = days[k]; return '<tr><td>' + k + '</td><td>' + o.open + '</td><td>' + o.start + '</td><td>' + o.end + '</td><td>' + o.room + '</td><td>' + o.join + '</td><td>' + o.ids.size + '</td></tr>'; }).join('') + (R.length ? '' : '<tr><td colspan="7">這段期間沒有紀錄</td></tr>') + '</table>';
    h += '<h3>最近 80 筆</h3><table class="sttab"><tr><th>時間</th><th>事件</th><th>內容</th><th>裝置</th><th>來源</th><th>版本</th></tr>' + R.slice(-80).reverse().map(r => '<tr><td>' + hm(r.t) + '</td><td>' + (KIND[r.k] || esc(r.k)) + '</td><td>' + esc([MODE[r.m] || '', r.room ? '房間 ' + r.room : '', r.role ? ({ ref: '老師端', red: '紅軍', blue: '藍軍' }[r.role] || r.role) : '', r.win ? (r.win === 'red' ? '紅軍勝' : '藍軍勝') + '（第 ' + r.turn + ' 回合）' : ''].filter(Boolean).join('｜')) + '</td><td>' + esc(r.dev) + ' ' + esc(r.id) + (r.id === me ? '（這台）' : '') + '</td><td>' + esc(r.src) + '</td><td>' + esc(r.v) + '</td></tr>').join('') + '</table>';
    h += '<p class="dim"><button class="sm" id="stBack">回到遊戲</button></p></div>';
    box.innerHTML = h; bind();
  }
  function bind() {
    const f = $('#stFrom'); if (f) f.onchange = () => { from = f.value; draw(); };
    const c = $('#stHide'); if (c) c.onchange = () => { hideMe = c.checked; draw(); };
    const r = $('#stReload'); if (r) r.onclick = load;
    const m = $('#stMe'); if (m) m.onclick = () => { lsSet('ts_nostat', lsGet('ts_nostat') === '1' ? null : '1'); draw(); };
    const b = $('#stBack'); if (b) b.onclick = () => { location.href = location.pathname; };
  }
  async function load() {
    rows = null; err = ''; draw();
    if (!window.FIREBASE_CONFIG) { rows = []; err = '這個版本沒有連線設定，請從正式網址或教室連線檔打開這一頁。'; draw(); return; }
    try {
      const { d, db } = await statDb(); const s = await d.get(d.ref(db, STATP)); const v = s.val() || {};
      rows = Object.values(v).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(x => x && x.t).sort((a, b) => a.t - b.t);
    } catch (e) { rows = []; err = '讀不到紀錄：' + e.message; }
    draw();
  }
  $('#app').style.display = 'none'; load();
}
window.TS = { v3: () => V3, st, G, AI, start, act, onHex, net, view: o => V3 && V3.view(o), fx: q => V3 && V3.play(q), fxBusy: () => !!(V3 && V3.busy()), screenOf: k => V3 && V3.screenOf(k), demo: (a, b, c, d) => V3 && V3.demo(a, b, c, d) };
{ const cov = $('#cover'); if (cov) { if (ONLINE || Q.has('nocover')) cov.remove(); else { const go = () => { cov.classList.add('out'); setTimeout(() => cov.remove(), 380); }; $('#coverGo').onclick = go; } } }
if (Q.has('stats')) statsPage(); else { if (ONLINE) netInit(); else render(); setTimeout(() => stat(ONLINE ? 'join' : 'open', ONLINE ? { role: net.role, room: net.room } : null), 1500); }
})();
