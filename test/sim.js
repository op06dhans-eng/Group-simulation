globalThis.window = globalThis;
require('../src/mapdata.js');
const { makeGame } = require('../src/rules.js'); const { makeAI } = require('../src/ai.js');
const G = makeGame(window.MAPDATA), AI = makeAI(G);
const N = +process.argv[2] || 200, verbose = process.argv[3] === 'v';
let win = { red: 0, blue: 0 }, turns = 0, plans = {}, lossR = 0, lossB = 0, blown = 0, sc = 0;
for (let i = 1; i <= N; i++) {
  const S = G.newState(i * 7919);
  while (!S.over) {
    const O = { blue: AI.plan(S, 'blue'), red: AI.plan(S, 'red') };
    const t = S.turn; const ev = G.resolve(S, O);
    if (verbose) { console.log('--- 回合', t, '分數', G.score(S)); ev.forEach(e => console.log('  ' + e.text)); }
    if (t > 12) throw new Error('loop');
  }
  win[S.over.winner]++; turns += S.over.turn; const p = S.ai.red.plan; plans[p] = plans[p] || [0, 0]; plans[p][S.over.winner === 'red' ? 0 : 1]++;
  lossR += S.stats.loss.red; lossB += S.stats.loss.blue; blown += S.stats.blown.length; sc += G.score(S);
}
console.log({ win, avgTurn: turns / N, plans, lossR: lossR / N, lossB: lossB / N, blown: blown / N, avgScore: sc / N });
