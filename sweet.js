'use strict';
// Sweet Cascade: a 6x5 pay-anywhere tumble slot that follows the rules of the well-known candy slot it is inspired by.
//   * 6 columns x 5 rows. 8 or more of the same symbol ANYWHERE pay (tiers 8-9, 10-11, 12+), as a multiple of the base bet.
//   * Tumble: winning symbols vanish, the rest drop, new ones fall in, until nothing wins. The spin pays once, at the end.
//   * 4+ lollipop scatters (on the first grid) pay 3x / 5x / 100x (4 / 5 / 6+) and start 10 FREE SPINS. 3+ scatters during free spins add 5 more.
//   * Multiplier bombs (2x to 100x) fall ONLY in free spins. They stay on the grid until the tumbling ends; then their values are ADDED UP and multiply that spin's total win.
//   * Two ways to play: base (cost 1x) or buy bonus (cost 100x: 4, 5 or 6 scatters are guaranteed on the first grid, so the free spins start right away).
//   * Max win 21,100x the base bet.
// All randomness comes from the provably-fair stream `rf`. RAW[mode] is the unscaled average return of the paytable (measured by `node sweet.js`);
// the server scales payouts by rtp / RAW[mode] so the admin RTP setting works like in every other game.
const COLS = 6, ROWS = 5, N = 30, CAP = 21100, BUY = 100;
const COST = { base: 1, buy: BUY };
const PAY = [[.25, .75, 2], [.4, .9, 4], [.5, 1, 5], [.8, 1.2, 8], [1, 1.5, 10], [1.5, 2, 12], [2, 5, 15], [2.5, 10, 25], [10, 25, 50]]; // banana grapes watermelon plum apple blue green purple heart
const SCP = [0, 0, 0, 0, 3, 5, 100]; // scatter pay by number of lollipops (6+ pays 100)
const W = [20.9, 13.1, 28.6, 10.8, 13.6, 11.4, 9, 8.8, 4.9], SCW = 2.77, BW = 17.16; // symbol weights, scatter weight, bomb weight (free spins only)
const BX = .44; // tilts the bomb values towards the big ones (tuned together with the weights above)
const BOMBS = [[2, 36], [3, 24], [4, 16], [5, 11], [6, 7], [8, 5], [10, 4], [12, 3], [15, 2], [20, 1.4], [25, .8], [50, .25], [100, .06]].map(([v, w]) => [v, w * Math.pow(v / 8, BX)]);
const BTW = BOMBS.reduce((a, b) => a + b[1], 0), WT = W.reduce((a, b) => a + b, 0);
const RAW = { base: .991, buy: 92.25 }; // measured by `node sweet.js 8000000` (+-0.003 and +-0.06). Re-run it after touching any weight or paytable value
const tier = c => c >= 12 ? 2 : c >= 10 ? 1 : 0;

const drawBomb = rf => { let r = rf() * BTW, s = 0; for (const [v, w] of BOMBS) { s += w; if (r < s) return 100 + v; } return 102; };
function draw(rf, fs, ante, noScatter) {
  const sc = noScatter ? 0 : SCW * (ante ? 2 : 1), bw = fs ? BW : 0; let r = rf() * (WT + sc + bw), s = 0;
  for (let i = 0; i < 9; i++) { s += W[i]; if (r < s) return i; }
  s += sc; if (r < s) return 9; return drawBomb(rf);
}
// One spin. `forceScat` (buy bonus) places that many scatters at random and removes them from every other cell.
function spin(rf, fs, ante, forceScat) {
  let grid;
  if (forceScat) { grid = Array.from({ length: N }, () => draw(rf, fs, ante, true)); const idx = [...Array(N).keys()]; for (let i = 0; i < forceScat; i++) { const j = i + Math.floor(rf() * (N - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; grid[idx[i]] = 9; } }
  else grid = Array.from({ length: N }, () => draw(rf, fs, ante, false));
  const scat = grid.filter(c => c === 9).length, steps = []; let base = 0;
  for (let it = 0; it < 40; it++) {
    const cnt = new Array(9).fill(0); grid.forEach(c => { if (c < 9) cnt[c]++; });
    const wins = []; for (let s = 0; s < 9; s++) if (cnt[s] >= 8) wins.push({ sym: s, count: cnt[s], pay: PAY[s][tier(cnt[s])] });
    steps.push({ grid: grid.slice(), wins }); if (!wins.length) break;
    base += wins.reduce((a, x) => a + x.pay, 0);
    const gone = new Set(wins.map(x => x.sym)), next = new Array(N), fresh = [];
    for (let c = 0; c < COLS; c++) { const keep = []; for (let r = 0; r < ROWS; r++) { const v = grid[r * COLS + c]; if (!(v < 9 && gone.has(v))) keep.push(v); }
      const miss = ROWS - keep.length; for (let r = 0; r < ROWS; r++) { next[r * COLS + c] = r < miss ? draw(rf, fs, ante, false) : keep[r - miss]; if (r < miss) fresh.push(r * COLS + c); }
      for (let r = miss; r < ROWS && miss; r++) if (next[r * COLS + c] !== grid[r * COLS + c]) fresh.push(r * COLS + c); }
    steps[steps.length - 1].fresh = fresh; grid = next;
  }
  const bsum = grid.reduce((a, c) => a + (c >= 100 ? c - 100 : 0), 0), scatPay = SCP[Math.min(6, scat)] || 0;
  const win = (base > 0 ? base * (bsum || 1) : 0) + scatPay;
  return { win, base, bsum, scat, scatPay, steps };
}
function play(rf, mode) {
  const ante = false; let forced = 0;
  if (mode === 'buy') { const r = rf(); forced = r < .86 ? 4 : r < .97 ? 5 : 6; }
  const main = spin(rf, false, ante, forced); let total = main.win, left = main.scat >= 4 ? 10 : 0, count = 0; const bonus = [];
  while (left > 0 && count < 60 && total < CAP) { left--; count++; const r = spin(rf, true, ante, 0); total += r.win; if (r.scat >= 3) left += 5; bonus.push(r); }
  total = Math.min(total, CAP);
  return { mult: total, main, bonus, fsCount: count, capped: total >= CAP };
}
const info = (rtp) => ({ pay: PAY.map(r => r.map(v => +(v * rtp / RAW.base).toFixed(2))), scp: SCP.slice(4).map(v => +(v * rtp / RAW.base).toFixed(2)), cost: COST, cap: CAP, bombs: BOMBS.map(b => b[0]), fsStart: 10, retrig: 5 });
module.exports = { play, info, RAW, COST, CAP, BUY, PAY };

if (require.main === module) { // node sweet.js [spins]: measures the raw return, hit rate and free-spin frequency of each mode
  const n = +process.argv[2] || 600000; const out = {};
  for (const mode of ['base', 'buy']) {
    const rounds = mode === 'buy' ? Math.max(20000, Math.floor(n / 4)) : n; let paid = 0, sq = 0, hit = 0, fs = 0, max = 0, capd = 0, fsSum = 0; const t0 = Date.now(), rf = Math.random;
    for (let i = 0; i < rounds; i++) { const r = play(rf, mode); paid += r.mult; sq += r.mult * r.mult; if (r.mult > 0) hit++; if (r.fsCount) { fs++; fsSum += r.mult; } if (r.mult > max) max = r.mult; if (r.capped) capd++; }
    const mean = paid / rounds, sd = Math.sqrt(sq / rounds - mean * mean); out[mode] = mean;
    console.log(`${mode}: raw=${mean.toFixed(4)} (+-${(sd / Math.sqrt(rounds)).toFixed(4)}) cost=${COST[mode]} -> RTP before scaling ${(mean / COST[mode] * 100).toFixed(2)}%  hit=${(hit / rounds * 100).toFixed(1)}%  bonus=1/${fs ? Math.round(rounds / fs) : '-'}  avg bonus round=${fs ? (fsSum / fs).toFixed(1) : '-'}x  sd=${sd.toFixed(1)} max=${max.toFixed(0)}x capped=${capd}  ${((Date.now() - t0) / rounds * 1000).toFixed(1)}us/round`);
  }
  console.log('RAW =', JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, +v.toFixed(4)]))));
}
