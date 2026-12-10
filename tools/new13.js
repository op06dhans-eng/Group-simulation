// ---------- 戰場重播：每回合存下「結算前的局面、雙方命令、結算過程、結算後的局面」，打完可以從頭一回合一回合重看 ----------
function recPush(x) {
  st.rec = st.rec.filter(r => r.turn < x.turn); st.rec.push(x);
  if (ONLINE && net.role === 'ref') safeSet('ts_rec_' + net.room, JSON.stringify({ gid: net.gid, rec: st.rec }));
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
  (o.support || []).forEach(p => L.push('<li class="sp"><b>' + ({ fire: '遠程火力', air: '空中支援' }[p.type] || '火力') + '</b>打 ' + esc(G.hexName(p.target)) + '</li>'));
  (o.detonate || []).forEach(id => { if (LINKS[id]) L.push('<li class="sp"><b>引爆</b>' + LINKS[id].name + '</li>'); });
  return (L.length ? '<ul class="ol">' + L.join('') + '</ul>' : '') + '<div class="dim">' + (L.length ? '其他單位原地固守。' : '還沒有下任何命令（沒下命令的單位會原地固守）。') + '</div>';
}
function replayPanel() {
  const rp = st.rp, r = st.rec[rp.i], S = st.S, lastOne = rp.i >= st.rec.length - 1;
  let s = '<div class="who res">戰場重播｜第 ' + r.turn + ' 回合' + (rp.step ? '：結算' : '：雙方的命令') + '</div>';
  s += '<div class="rpn"><span>跳到第幾回合</span>' + st.rec.map((x, i) => btn('rp_go', i, x.turn, i === rp.i ? 'on' : '')).join('') + '</div>';
  if (rp.step === 0) {
    s += '<div class="box hint">地圖上的箭頭和半透明棋子，是雙方這一回合下的命令。雙方是同時下令的，當時互相看不到。</div>';
    ['red', 'blue'].forEach(sd => { s += '<div class="box unit ' + sd + '"><div class="un">' + SIDE[sd] + '的命令</div>' + rpOrders(S, r.O[sd], sd) + '</div>'; });
    s += btn('rp_next', null, '看這一回合的結算 ▶', 'primary');
  } else {
    const h = S.vpHist.find(x => x.turn === r.turn);
    s += '<div class="box"><b>第 ' + r.turn + ' 回合結束：紅軍戰果 ' + (h ? h.vp : S.vp) + ' / ' + S.vpGoal + ' 分</b>' + (h ? '<div class="dim">這回合 ' + (h.got >= 0 ? '+' : '') + h.got + ' 分（' + (h.parts.map(p => esc(p[0]) + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join('、') || '沒有得分') + '）</div>' : '') + '</div>';
    s += evList();
    s += lastOne ? (S.over ? '<div class="box hint">重播到這裡結束：' + SIDE[S.over.winner] + (S.over.level || '獲勝') + '。</div>' : '') + btn('rp_end', null, '重播結束，回到剛才的畫面', 'primary') : btn('rp_next', null, '下一回合的命令 ▶', 'primary');
  }
  s += '<div class="rpb">' + btn('rp_prev', null, '◀ 上一步', 'ghost', rp.i === 0 && rp.step === 0) + btn('rp_auto', null, rp.auto ? '⏸ 停止自動播放' : '▶ 自動播放整局', rp.auto ? 'on' : 'ghost') + btn('rp_end', null, '結束重播', 'ghost') + '</div>';
  return s;
}

// ---------- 戰報卡：把這一局畫成一張圖 ----------
function badges(S) {
  const R = S.stats, w = S.over.winner, pct = S.vp / S.vpGoal, B = [], pt = R.objTurn[SITE.port];
  if (w === 'red') {
    if (S.over.turn <= 7) B.push(['速戰速決', '第 ' + S.over.turn + ' 回合就達標']);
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
  return [
    { t: '<b>先選一個單位。</b>點地圖上自己的棋子（' + my + '牌子），或點下面「我的單位」清單裡的任何一列。', done: () => !!st.sel || n() > 0 },
    { t: '<b>替它下命令。</b>地圖上亮起來的格子，就是它這回合能做的事：<span class="tg mv">綠色</span>是走過去，<span class="tg rd">黃色</span>是沿大路快速前進，<span class="tg at">紅色</span>是攻擊那一格的對手。點其中一格就下好了。<small>（沒有亮起來？再點一次棋子。）</small>', done: () => n() > 0 },
    { t: '<b>命令下好了。</b>地圖上多了箭頭和一個半透明的「影子棋子」，那是它這回合要去的地方；清單上也寫著它的任務，下錯了就按那一列右邊的 ✕。<br>現在再替<b>另外兩個單位</b>下命令。好幾個單位攻擊同一格，戰力會加在一起。', done: () => n() >= 3 },
    { t: '<b>用火力。</b>按下面的「遠程火力」，再點一格有對方部隊的格子：那一格兵力最高的單位損失 1 點，而且整格被壓制（攻擊和防禦都減半）。先壓制、再進攻，是最基本的打法。', done: () => o().support.length > 0, hl: '.supb' },
    side === 'red'
      ? { t: '<b>空降。</b>在清單裡點一個「空降營」，再點任何一個陸地格，它這回合就會落在那裡，可以用來搶沒人守的橋頭。這一步可以先不做。', done: () => Object.values(o().units).some(x => x.type === 'land'), skip: '先不空降，下一步 ▸' }
      : { t: '<b>工兵連。</b>選工兵連之後，右邊會出現「設置阻絕」和「準備爆破」。橋要先花一回合準備，之後才能引爆。炸了橋擋得住對方，但自己的援軍也過不去，紅軍還會加分。這一步可以先不做。', done: () => Object.values(o().units).some(x => x.type === 'block' || x.type === 'prime'), skip: '知道了，下一步 ▸' },
    { t: '<b>送出命令。</b>沒有下命令的單位會原地固守。都安排好了，就按最下面的「命令下完了，送出」，雙方的命令會同時結算。', done: () => false, hl: 'button.primary[data-a=submit]', nobtn: true },
    { t: '<b>看結算。</b>動畫固定照「① 火力 → ② 移動 → ③ 交戰」的順序播。右邊每一則紀錄都可以點，地圖會標出位置；交戰紀錄底下有算式。看完按「下一回合」。<br>引導到這裡結束，右上角的「怎麼玩」隨時可以查規則。', done: () => false, end: true, skip: '知道了' },
  ];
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
