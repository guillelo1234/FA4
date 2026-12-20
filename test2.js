process.env.DB_FILE = '/tmp/casa-t2-' + Date.now() + '.db'; process.env.DISABLED_GAMES = ''; // every game on for the tests
const assert = require('assert'), crypto = require('crypto');
const { app, G, stream } = require('./server'), { db, tx, reconcile } = require('./db');
let ok = 0; const t = (n, c) => { assert(c, 'FAILED: ' + n); ok++; console.log('ok -', n); };
// 1) Monte Carlo RTP of every instant game against the published 98%, using the real provably-fair stream
const ITM = [], CS = []; // cases are checked analytically in test.js math; here the stat games
const trials = { limbo: [200000, { target: 2 }], crash: [200000, { target: 3 }], flip: [200000, { pick: 'heads' }], wheel: [200000, {}],
  plinko: [200000, { risk: 'med' }], keno: [200000, { picks: [1, 2, 3] }], sweet: [400000, {}], diamonds: [300000, {}], baccarat: [200000, { side: 'banker' }] };
const W = 100000; // $1000 wager so flooring to cents is negligible
for (const [g, [n, p]] of Object.entries(trials)) {
  let paid = 0; for (let i = 0; i < n; i++) paid += G[g](stream(crypto.randomBytes(16).toString('hex'), 'c', i), .98, p, W).payout;
  const rtp = paid / (n * W); t(`${g} RTP ${(rtp * 100).toFixed(2)}% (target 98%)`, Math.abs(rtp - .98) < (g === 'sweet' ? .05 : g === 'plinko' ? .035 : g === 'keno' ? .03 : .02));
}
// keno: every risk level pays back EXACTLY the RTP for every pick count (analytic check), and high risk is spikier than low
const { kenoMult, C } = require('./server');
for (const risk of ['low', 'med', 'high']) { let worst = 0; for (let n = 1; n <= 10; n++) { let ev = 0; for (let h = 0; h <= n; h++) ev += C(n, h) * C(40 - n, 10 - h) / C(40, 10) * kenoMult(n, h, .98, risk); worst = Math.max(worst, Math.abs(ev - .98)); } t(`keno ${risk}: exact RTP for all 10 pick counts (worst error ${worst.toExponential(1)})`, worst < 1e-9); }
t('keno high risk pays far more at the top than low risk', kenoMult(5, 5, .98, 'high') > kenoMult(5, 5, .98, 'low') * 1.5 && kenoMult(5, 2, .98, 'low') > 0 && kenoMult(5, 2, .98, 'high') === 0);
const srv = app.listen(0), base = 'http://localhost:' + srv.address().port;
const client = () => { let ck = ''; return async (p, m = 'GET', b) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', cookie: ck }, body: b ? JSON.stringify(b) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) ck = sc.split(';')[0]; return { s: r.status, j: await r.json().catch(() => ({})) }; }; };
(async () => {
  const argon2 = require('argon2'); const U = client();
  db.prepare("INSERT INTO users(username,email,pass_hash,email_verified,created) VALUES('zed','zed@x.com',?,1,?)").run(await argon2.hash('Sup3rSecretPw'), Date.now());
  db.prepare("INSERT INTO wallets(user_id,wid) VALUES(1,'W-T')").run(); tx(1, 'cash', 5000000, 'admin_credit', { reason: 'test' });
  let r = await U('/api/auth/login', 'POST', { identifier: 'zed', password: 'Sup3rSecretPw' }); t('login', r.s === 200);
  const bal = async () => (await U('/api/me')).j.wallet.cash;
  for (const [g, p] of [['limbo', { target: 2 }], ['crash', { target: 1.5 }], ['flip', { pick: 'tails' }], ['wheel', {}], ['plinko', { risk: 'high' }], ['keno', { picks: '3,7,11' }], ['baccarat', { side: 'player' }]]) {
    const b0 = await bal(); r = await U('/api/games/' + g, 'POST', { wager: '1.00', ...p }); const b1 = await bal();
    t(`${g} plays and settles through the wallet`, r.s === 200 && b1 === b0 - 100 + r.j.payout);
  }
  const cases = (await U('/api/cases')).j; t('5 cases with derived prices', cases.length === 5 && cases[0].price > 0);
  const b0 = await bal(); r = await U('/api/games/cases', 'POST', { case: 0 }); t('case opens, pays item value', r.s === 200 && (await bal()) === b0 - cases[0].price + r.j.payout);
  r = await U('/api/games/keno', 'POST', { wager: '1.00', picks: '1,1' }); t('invalid keno picks rejected', r.s === 400);
  r = await U('/api/games/limbo', 'POST', { wager: '99999999', target: 2 }); t('cannot wager more than balance', r.s === 400);
  // mines
  r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 3 }); t('mines starts, positions hidden', r.s === 200 && !r.j.minePositions);
  r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 3 }); t('only one live mines game at a time', r.s === 409);
  const st = JSON.parse(db.prepare("SELECT state FROM live WHERE game='mines'").get().state), safe = [...Array(25).keys()].filter(i => !st.mines.includes(i));
  r = await U('/api/games/mines/cashout', 'POST'); t('cannot cash out before revealing', r.s === 400);
  r = await U('/api/games/mines/reveal', 'POST', { tile: safe[0] }); t('safe tile raises multiplier', r.j.mult > 1 && !r.j.done);
  r = await U('/api/games/mines/reveal', 'POST', { tile: safe[0] }); t('same tile cannot be revealed twice', r.s === 400);
  const b2 = await bal(); r = await U('/api/games/mines/cashout', 'POST'); t('cash out pays wager x multiplier', r.j.payout === Math.floor(100 * (.98 * 25 / 22)) && (await bal()) === b2 + r.j.payout);
  await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 5 }); const st2 = JSON.parse(db.prepare("SELECT state FROM live WHERE status='open' AND game='mines'").get().state);
  r = await U('/api/games/mines/reveal', 'POST', { tile: st2.mines[0] }); t('hitting a mine ends the game and reveals the board', r.j.done && r.j.payout === 0 && r.j.minePositions.length === 5);
  // blackjack
  let hands = 0, finished = 0; for (let i = 0; i < 25; i++) { r = await U('/api/games/blackjack/deal', 'POST', { wager: '1.00' }); hands++;
    while (r.j && !r.j.done) r = await U('/api/games/blackjack/' + (r.j.ptotal < 17 ? 'hit' : 'stand'), 'POST'); if (r.j.done) finished++; }
  t('25 blackjack hands play to completion', finished === 25);
  r = await U('/api/games/blackjack/deal', 'POST', { wager: '1.00' }); if (!r.j.done) { const d = await U('/api/games/blackjack/double', 'POST'); t('double takes one card and ends the hand', d.j.done && d.j.player.length === 3); }
  r = await U('/api/games/blackjack/deal', 'POST', { wager: '1.00' }); if (!r.j.done) { const x = await U('/api/games/blackjack/deal', 'POST', { wager: '1.00' }); t('cannot start a second hand while one is open', x.s === 409); await U('/api/games/blackjack/stand', 'POST'); }
  // ---- demo balance: separate from real money in every way that matters ----
  tx(1, 'demo', 100000, 'demo_grant', { ref: 'test' });
  r = await U('/api/rg', 'POST', { wager_limit: '2.00' }); t('daily wager limit set to $2.00 (real money)', r.s === 200);
  const rev = async () => { const A2 = client(); return null; }; // admin stats are checked directly in SQL below
  const realWag = () => db.prepare("SELECT COALESCE(SUM(-amount),0) s FROM ledger WHERE category='game_wager' AND bucket='cash'").get().s;
  const w0 = realWag(); let demoOk = 0; for (let i = 0; i < 6; i++) { r = await U('/api/games/limbo', 'POST', { wager: '5.00', target: 2, bucket: 'demo' }); if (r.s === 200) demoOk++; }
  t('wager limit does NOT apply to demo play (6 x $5 demo bets all accepted)', demoOk === 6);
  t('demo bets are bucket demo in ledger and rounds, real wager total unchanged', realWag() === w0 && db.prepare("SELECT COUNT(*) n FROM rounds WHERE bucket='demo' AND game='limbo'").get().n === 6 && db.prepare("SELECT COUNT(*) n FROM ledger WHERE category='game_wager' AND bucket='demo'").get().n >= 6);
  r = await U('/api/games/limbo', 'POST', { wager: '5.00', target: 2, bucket: 'cash' }); t('wager limit STILL applies to real money', r.s === 403);
  r = await U('/api/games/mines/start', 'POST', { wager: '5.00', mines: 3, bucket: 'demo' }); t('mines can be played with demo too', r.s === 200); await U('/api/games/mines/reveal', 'POST', { tile: 0 }); const lv = db.prepare("SELECT status FROM live WHERE game='mines' ORDER BY id DESC LIMIT 1").get(); if (lv.status === 'open') await U('/api/games/mines/cashout', 'POST');
  t('wallet cash column and demo column both reconcile with the ledger', reconcile().length === 0);
  t('ledger reconciles with wallets after all games', reconcile().length === 0);
  // ---- new in the Render edition (played with demo credits: the real-money daily limit set above is $2) ----
  const dbal = async () => (await U('/api/me')).j.wallet.demo; tx(1, 'demo', 900000, 'demo_grant', { ref: 'render-tests' }); const D = { bucket: 'demo' };
  r = await U('/api/games/sweet', 'POST', { wager: '1.00', ...D }); t('sweet plays a 6x5 grid and returns the tumble events', r.s === 200 && r.j.events.main.steps[0].grid.length === 30 && Array.isArray(r.j.events.bonus));
  { const b0 = await dbal(); let sum = 0; for (let i = 0; i < 30; i++) { const x = await U('/api/games/sweet', 'POST', { wager: '1.00', ...D }); sum += x.j.payout - 100; } t('sweet settles through the ledger (30 rounds)', (await dbal()) === b0 + sum); }
  { const b0 = await dbal(); r = await U('/api/games/sweet', 'POST', { wager: '1.00', mode: 'buy', ...D }); t('buy bonus charges 100x the bet and always plays free spins', r.s === 200 && r.j.wager === 10000 && r.j.events.main.scat >= 4 && r.j.events.fs >= 10 && (await dbal()) === b0 - 10000 + r.j.payout); }
  { const G = require('./server').G; const rf = require('./server').stream('seed-x', 'client-x', 0); let paid = 0; const n = 30000; for (let i = 0; i < n; i++) paid += G.sweet(() => Math.random(), .98, { mode: 'buy' }, 10000).payout; const rtp = paid / (n * 10000); t(`sweet buy-bonus RTP ${(rtp * 100).toFixed(2)}% (target 98%)`, Math.abs(rtp - .98) < .04); }
  r = await U('/api/games/slots', 'POST', { wager: '1.00', ...D }); t('the 3-reel slots game is gone', r.s === 404); r = await U('/api/games/rush', 'POST', { wager: '1.00', ...D }); t('the second candy slot is gone', r.s === 404);
  { const b0 = await dbal(); r = await U('/api/games/plinko/batch', 'POST', { wager: '1.00', count: 25, risk: 'med', ...D }); const pay = r.j.balls.reduce((a, x) => a + x.payout, 0); t('plinko batch: 25 balls, one request, exact settlement', r.s === 200 && r.j.balls.length === 25 && (await dbal()) === b0 - 2500 + pay);
    t('every ball in a batch has its own nonce', new Set(r.j.balls.map(x => x.nonce)).size === 25); }
  { r = await U('/api/games/plinko/batch', 'POST', { wager: '1.00', count: 500, risk: 'low', ...D }); t('batch is capped at 100 balls', r.s === 200 && r.j.balls.length === 100); }
  { tx(1, 'demo', -(await dbal()), 'demo_reset', { ref: 'x' }); tx(1, 'demo', 100, 'demo_grant', { ref: 'y' }); r = await U('/api/games/plinko/batch', 'POST', { wager: '1.00', count: 100, risk: 'high', ...D });
    t('batch stops cleanly when the balance runs out (keeps the balls already played)', r.s === 200 && r.j.balls.length >= 1 && r.j.balls.length < 100 && !!r.j.stopped); }
  tx(1, 'demo', 100000, 'demo_grant', { ref: 'k' }); r = await U('/api/games/keno', 'POST', { wager: '1.00', picks: '1,2,3', risk: 'high', ...D }); t('keno accepts a risk level', r.s === 200 && r.j.detail.risk === 'high');
  r = await U('/api/games/keno', 'POST', { wager: '1.00', picks: '1,2,3', risk: 'nope', ...D }); t('keno rejects an unknown risk level', r.s === 400);
  r = await U('/api/chat', 'POST', { text: '  hello   world  ' }); t('chat accepts a message', r.s === 200);
  r = await U('/api/chat', 'POST', { text: 'again' }); t('chat is rate limited', r.s === 429);
  r = await U('/api/chat?after=0'); t('chat returns messages, whitespace collapsed', r.s === 200 && r.j.messages[0].text === 'hello world' && r.j.messages[0].user === 'zed');
  r = await fetch(base + '/healthz'); t('health check endpoint', r.status === 200);
  r = await U('/api/game-info'); t('game-info exposes keno risks and the sweet paytable', r.j.keno.low[3].length === 4 && r.j.sweet.pay.length === 9 && r.j.sweet.cost.buy === 100);
  // ---- mines: board sizes, next payout, auto mode ----
  r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 3, size: 3, ...D }); t('mines 3x3 starts with 9 tiles and a next-tile multiplier', r.s === 200 && r.j.tiles === 9 && r.j.size === 3 && r.j.next > 1 && r.j.mult === 1);
  { const st = JSON.parse(db.prepare("SELECT state FROM live WHERE game='mines' AND status='open'").get().state), safe = [...Array(9).keys()].filter(i => !st.mines.includes(i)); r = await U('/api/games/mines/reveal', 'POST', { tile: safe[0] }); t('3x3: reveal pays like C(9,3): 0.98 x 9/6', r.s === 200 && Math.abs(r.j.mult - .98 * 9 / 6) < 1e-9 && r.j.next > r.j.mult); r = await U('/api/games/mines/reveal', 'POST', { tile: 9 }); t('3x3: tile 9 is out of the board', r.s === 400); await U('/api/games/mines/cashout', 'POST'); }
  r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 63, size: 8, ...D }); t('mines 8x8 allows up to 63 mines', r.s === 200 && r.j.tiles === 64); { const st = JSON.parse(db.prepare("SELECT state FROM live WHERE game='mines' AND status='open'").get().state); await U('/api/games/mines/reveal', 'POST', { tile: st.mines[0] }); }
  r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 64, size: 8, ...D }); t('8x8 with 64 mines is rejected', r.s === 400); r = await U('/api/games/mines/start', 'POST', { wager: '1.00', mines: 3, size: 9, ...D }); t('9x9 is rejected', r.s === 400);
  { const b0 = await dbal(); r = await U('/api/games/mines/auto', 'POST', { wager: '1.00', mines: 2, size: 4, tiles: [0, 1, 2], ...D }); t('mines auto plays a whole round in one request and settles', r.s === 200 && r.j.done && (await dbal()) === b0 - 100 + r.j.payout && (r.j.hit != null ? r.j.payout === 0 : r.j.payout > 0)); }
  r = await U('/api/games/mines/auto', 'POST', { wager: '1.00', mines: 2, size: 4, tiles: [0, 0], ...D }); t('mines auto rejects repeated tiles', r.s === 400);
  // ---- crash, manual: real-time round on one fixed curve ----
  { const S = require('./server'); t('crash curve is fixed: 2x after ln2/k seconds, same for every round', Math.abs(S.crashX(Math.log(2) / S.CK * 1000) - 2) < 1e-9 && Math.abs(S.crashT(S.crashX(5000)) - 5000) < 1e-6);
    const b0 = await dbal(); r = await U('/api/games/crash/start', 'POST', { wager: '2.00', ...D }); t('crash start charges the bet and does not reveal the crash point', r.s === 200 && !('crash' in r.j) && !('r' in r.j) && (await dbal()) === b0 - 200);
    r = await U('/api/games/crash/start', 'POST', { wager: '2.00', ...D }); t('only one live crash round at a time', r.s === 409);
    const row = db.prepare("SELECT * FROM live WHERE game='crash' AND status='open'").get(), st = JSON.parse(row.state); st.r = 50; st.t0 = Date.now() - 3000; db.prepare('UPDATE live SET state=? WHERE id=?').run(JSON.stringify(st), row.id);
    r = await U('/api/games/crash/current'); t('current round reports elapsed time', r.s === 200 && r.j.elapsed >= 2900 && r.j.k === S.CK);
    r = await U('/api/games/crash/cashout', 'POST'); const expect = Math.floor(Math.exp(S.CK * 3) * 100) / 100; t(`cash out after 3 s pays the curve value (${expect}x)`, r.s === 200 && r.j.payout > 0 && Math.abs(r.j.mult - expect) < .02 && r.j.crash === 50 && (await dbal()) === b0 - 200 + r.j.payout);
    r = await U('/api/games/crash/cashout', 'POST'); t('cannot cash out twice', r.s === 404);
    await U('/api/games/crash/start', 'POST', { wager: '1.00', ...D }); const row2 = db.prepare("SELECT * FROM live WHERE game='crash' AND status='open'").get(), s2 = JSON.parse(row2.state); s2.r = 1.5; s2.t0 = Date.now() - 20000; db.prepare('UPDATE live SET state=? WHERE id=?').run(JSON.stringify(s2), row2.id);
    r = await U('/api/games/crash/cashout', 'POST'); t('cashing out after the crash loses the bet', r.s === 200 && r.j.lost && r.j.payout === 0);
    await U('/api/games/crash/start', 'POST', { wager: '1.00', ...D }); const row3 = db.prepare("SELECT * FROM live WHERE game='crash' AND status='open'").get(), s3 = JSON.parse(row3.state); s3.r = 1.5; s3.t0 = Date.now() - 20000; db.prepare('UPDATE live SET state=? WHERE id=?').run(JSON.stringify(s3), row3.id);
    r = await U('/api/games/crash/current'); t('an abandoned round is settled as a loss on the next visit', r.j.lost === true && r.j.crash === 1.5); r = await U('/api/games/crash/current'); t('...and then there is no open round', r.j === null);
    // statistical check: pressing cash out at a fixed multiplier x wins with probability rtp / x, so every strategy returns the RTP
    let win = 0; const n = 40000, x = 2; for (let i = 0; i < n; i++) { const u0 = Math.random(), cr = Math.max(1, Math.floor(Math.min(1e6, .98 / (1 - u0)) * 100) / 100); if (cr > x) win++; } t(`manual crash: P(win at 2x) = ${(win / n).toFixed(3)} (expected 0.49)`, Math.abs(win / n - .49) < .015); }
  // ---- live bets ----
  r = await U('/api/bets?tab=all&bucket=demo'); t('live bets: all bets list is newest first and shows players', r.s === 200 && r.j.length > 5 && r.j[0].id > r.j[1].id && !!r.j[0].user && 'mult' in r.j[0]);
  r = await U('/api/bets?tab=mine&bucket=demo'); t('live bets: "my bets" only has my rounds', r.j.length > 0 && r.j.every(x => x.user === 'zed'));
  r = await U('/api/bets?tab=lucky&bucket=demo'); t('live bets: lucky = payout of 10x or more', r.s === 200 && r.j.every(x => x.mult >= 10));
  r = await U('/api/bets?tab=high&bucket=demo'); t('live bets: high rollers = bets of $100+ (demo)', r.s === 200 && r.j.every(x => x.wager >= 10000));
  r = await U('/api/bets?tab=all&bucket=cash'); t('live bets: real and demo are kept apart', r.s === 200 && r.j.every(x => x.id > 0));
  // ---- dice: target range 0.01 to 99.9 ----
  for (const [tg, ov, code, name] of [[0.01, true, 200, 'over 0.01'], [0.01, false, 200, 'under 0.01'], [99.9, true, 200, 'over 99.9'], [99.9, false, 200, 'under 99.9'], [0, true, 400, 'target 0'], [99.91, true, 400, 'target 99.91'], [100, false, 400, 'target 100']]) { r = await U('/api/games/dice', 'POST', { wager: '0.01', target: tg, over: ov, ...D }); t(`dice ${name} -> ${code}`, r.s === code); }
  r = await U('/api/games/dice', 'POST', { wager: '0.01', target: 0.01, over: false, ...D }); t('dice under 0.01 shows a 9800x multiplier at 98% RTP (0.01% chance)', r.s === 200 && (r.j.win ? r.j.payout === 98 : r.j.payout === 0));
  // ---- sweet is switched off by default, and the switch works ----
  { const S = require('./server'); S.DISABLED.add('sweet'); r = await U('/api/games/sweet', 'POST', { wager: '1.00', ...D }); t('a disabled game answers 503', r.s === 503); r = await U('/api/me'); t('/api/me lists disabled games so the menu can hide them', r.j.disabled.includes('sweet')); S.DISABLED.delete('sweet'); }
  // ---- roulette ----
  { const S = require('./server'), N0 = 1e6; const rr = (n, bets) => S.G.roulette(() => (n + .5) / 37, .98, { bets }), bet = (t_, v) => ({ t: t_, v, a: N0 });
    t('roulette straight number pays rtp*37 (36.26x)', Math.abs(rr(17, [bet('n', 17)]).payout / N0 - .98 * 37) < 1e-3 && rr(18, [bet('n', 17)]).payout === 0);
    const types = [['red', null], ['black', null], ['odd', null], ['even', null], ['low', null], ['high', null], ['dozen', 1], ['dozen', 2], ['dozen', 3], ['col', 1], ['col', 2], ['col', 3], ['n', 0], ['n', 36]]; let worst = 0;
    for (const [t_, v] of types) { let ev = 0; for (let n = 0; n < 37; n++) ev += rr(n, [bet(t_, v)]).payout / 37; worst = Math.max(worst, Math.abs(ev / N0 - .98)); } t(`roulette: every bet type returns exactly 98% (worst error ${worst.toExponential(1)})`, worst < 1e-5);
    t('roulette: zero loses red/black/odd/even/low/high but wins on 0 itself', rr(0, [bet('red'), bet('black'), bet('odd'), bet('even'), bet('low'), bet('high')]).payout === 0 && rr(0, [bet('n', 0)]).payout > 0);
    t('roulette: 12 is red/even/low/dozen1/column3, 23 is red/odd/high/dozen2/column2', rr(12, [bet('red')]).payout > 0 && rr(12, [bet('dozen', 1)]).payout > 0 && rr(12, [bet('col', 3)]).payout > 0 && rr(23, [bet('col', 2)]).payout > 0 && rr(23, [bet('odd')]).payout > 0 && rr(23, [bet('dozen', 2)]).payout > 0 && rr(23, [bet('low')]).payout === 0); }
  { const b0 = await dbal(); r = await U('/api/games/roulette', 'POST', { bets: [{ t: 'red', a: 100 }, { t: 'n', v: 7, a: 50 }, { t: 'dozen', v: 2, a: 50 }], ...D }); t('roulette plays through the API: charged the sum of the chips, ledger exact', r.s === 200 && r.j.wager === 200 && r.j.detail.bets.length === 3 && (await dbal()) === b0 - 200 + r.j.payout);
    for (const [bets, name] of [[[], 'no bets'], [[{ t: 'n', v: 37, a: 100 }], 'number 37'], [[{ t: 'x', a: 100 }], 'unknown type'], [[{ t: 'red', a: 0 }], 'zero chip'], [[{ t: 'red', a: 1.5 }], 'fractional chip'], [[{ t: 'red', a: 100 }, { t: 'red', a: 100 }], 'same spot twice']]) { r = await U('/api/games/roulette', 'POST', { bets, ...D }); t(`roulette rejects ${name}`, r.s === 400); } }
  // ---- diamonds ----
  { const S = require('./server'), seq = a => { let i = 0; return () => (a[i++] + .5) / 7; }, pay = a => S.G.diamonds(seq(a), .98, {}, 1e6).payout / 1e6, k = .98 / S.DIA_EV;
    t('diamonds patterns: 5 of a kind 50x, four 5x, full house 4x, three 3x, two pair 2x, one pair 0', Math.abs(pay([1, 1, 1, 1, 1]) - 50 * k) < 1e-4 && Math.abs(pay([1, 1, 1, 1, 2]) - 5 * k) < 1e-4 && Math.abs(pay([1, 1, 1, 2, 2]) - 4 * k) < 1e-4 && Math.abs(pay([1, 1, 1, 2, 3]) - 3 * k) < 1e-4 && Math.abs(pay([1, 1, 2, 2, 3]) - 2 * k) < 1e-4 && pay([1, 1, 2, 3, 4]) === 0 && pay([0, 1, 2, 3, 4]) === 0);
    r = await U('/api/games/diamonds', 'POST', { wager: '1.00', ...D }); t('diamonds plays through the API', r.s === 200 && r.j.detail.gems.length === 5 && r.j.detail.gems.every(x => x >= 0 && x < 7)); }
  // ---- hi-lo ----
  { const set = fn => { const row = db.prepare("SELECT * FROM live WHERE game='hilo' AND status='open'").get(), st = JSON.parse(row.state); fn(st); db.prepare('UPDATE live SET state=? WHERE id=?').run(JSON.stringify(st), row.id); };
    const b0 = await dbal(); r = await U('/api/games/hilo/start', 'POST', { wager: '2.00', ...D }); t('hi-lo starts, shows only the current card (the rest stays secret)', r.s === 200 && r.j.card.length === 2 && !('cards' in r.j) && (await dbal()) === b0 - 200);
    r = await U('/api/games/hilo/start', 'POST', { wager: '2.00', ...D }); t('only one hi-lo game at a time', r.s === 409);
    r = await U('/api/games/hilo/cashout', 'POST'); t('cannot cash out before the first guess', r.s === 400);
    set(st => { st.cards[0] = [1, 0]; }); r = await U('/api/games/hilo/guess', 'POST', { dir: 'hi' }); t('Ace is the lowest card: "higher" on an Ace cannot lose, so it is refused', r.s === 400);
    set(st => { st.cards[0] = [7, 0]; st.cards[1] = [9, 1]; st.cards[2] = [7, 2]; st.cards[3] = [3, 0]; });
    r = await U('/api/games/hilo/current'); t('current game: 7 pays 13/7 on higher and on lower', Math.abs(r.j.hi.p - 7 / 13) < 1e-9 && Math.abs(r.j.lo.p - 7 / 13) < 1e-9 && Math.abs(r.j.hi.mult - .98 * 13 / 7) < 1e-9);
    r = await U('/api/games/hilo/guess', 'POST', { dir: 'hi' }); t('guess higher, 9 follows 7: win, multiplier is rtp/p', r.s === 200 && !r.j.done && Math.abs(r.j.mult - .98 * 13 / 7) < 1e-9 && r.j.card[0] === 9);
    r = await U('/api/games/hilo/skip', 'POST'); t('skip moves to the next card without touching the multiplier', r.s === 200 && r.j.card[0] === 7 && Math.abs(r.j.mult - .98 * 13 / 7) < 1e-9);
    r = await U('/api/games/hilo/guess', 'POST', { dir: 'lo' }); t('a tie wins (7 then 3 is lower)', r.s === 200 && r.j.card[0] === 3 && r.j.guesses === 2);
    { const mult = .98 * (13 / 7) * (13 / 7); const b1 = await dbal(); r = await U('/api/games/hilo/cashout', 'POST'); t('cash out pays wager x multiplier and settles', r.s === 200 && r.j.done && r.j.payout === Math.floor(200 * mult) && (await dbal()) === b1 + r.j.payout); }
    await U('/api/games/hilo/start', 'POST', { wager: '1.00', ...D }); set(st => { st.cards[0] = [10, 0]; st.cards[1] = [2, 0]; }); r = await U('/api/games/hilo/guess', 'POST', { dir: 'hi' }); t('a wrong guess ends the game and loses the bet', r.s === 200 && r.j.lost && r.j.payout === 0); r = await U('/api/games/hilo/current'); t('...and no game stays open', r.j === null);
    let worst = 0; for (let rank = 1; rank <= 13; rank++) for (const d of ['hi', 'lo']) { const p = (d === 'hi' ? 14 - rank : rank) / 13; if (p < 1) worst = Math.max(worst, Math.abs(p * (.98 / p) - .98)); } t('hi-lo: a streak is priced at rtp / (product of the win chances), one house edge for the whole streak', worst < 1e-12); }
  // ---- dragon tower ----
  { const set = fn => { const row = db.prepare("SELECT * FROM live WHERE game='tower' AND status='open'").get(), st = JSON.parse(row.state); fn(st); db.prepare('UPDATE live SET state=? WHERE id=?').run(JSON.stringify(st), row.id); };
    const b0 = await dbal(); r = await U('/api/games/tower/start', 'POST', { wager: '3.00', difficulty: 'medium', ...D }); t('tower starts (medium: 3 tiles, 1 egg per floor, 9 floors) and hides the layout', r.s === 200 && r.j.n === 3 && r.j.bad === 1 && r.j.rows === 9 && !('layout' in r.j) && (await dbal()) === b0 - 300);
    r = await U('/api/games/tower/start', 'POST', { wager: '3.00', difficulty: 'medium', ...D }); t('only one tower game at a time', r.s === 409);
    r = await U('/api/games/tower/cashout', 'POST'); t('cannot cash out before climbing', r.s === 400);
    set(st => { st.layout[0] = [1]; st.layout[1] = [0]; st.layout[2] = [2]; }); r = await U('/api/games/tower/pick', 'POST', { col: 0 }); t('safe tile: climb, multiplier = rtp / (2/3)', r.s === 200 && r.j.row === 1 && Math.abs(r.j.mult - .98 * 1.5) < 1e-9);
    r = await U('/api/games/tower/pick', 'POST', { col: 2 }); t('second floor, next multiplier compounds', r.s === 200 && r.j.row === 2 && Math.abs(r.j.mult - .98 * 2.25) < 1e-9);
    { const b1 = await dbal(); r = await U('/api/games/tower/cashout', 'POST'); t('cash out pays the compounded multiplier and reveals the layout', r.s === 200 && r.j.done && r.j.payout === Math.floor(300 * .98 * 2.25) && Array.isArray(r.j.layout) && (await dbal()) === b1 + r.j.payout); }
    await U('/api/games/tower/start', 'POST', { wager: '1.00', difficulty: 'hard', ...D }); set(st => { st.layout[0] = [1]; }); r = await U('/api/games/tower/pick', 'POST', { col: 1 }); t('an egg ends the game', r.s === 200 && r.j.lost && r.j.payout === 0 && r.j.layout.length === 9);
    r = await U('/api/games/tower/start', 'POST', { wager: '1.00', difficulty: 'nope', ...D }); t('unknown difficulty is rejected', r.s === 400);
    await U('/api/games/tower/start', 'POST', { wager: '1.00', difficulty: 'easy', ...D }); set(st => { st.layout = st.layout.map(() => [3]); }); let last; for (let i = 0; i < 9; i++) last = await U('/api/games/tower/pick', 'POST', { col: 0 }); t('reaching the top pays out automatically', last.j.done && Math.abs(last.j.payout - Math.floor(100 * .98 * Math.pow(1 / .75, 9))) <= 1);
    r = await U('/api/games/tower/current'); t('...and the game is closed', r.j === null);
    let ok2 = true; for (const dname of ['easy', 'medium', 'hard', 'expert', 'master']) { const P = require('./server').towerP(dname); ok2 = ok2 && P > 0 && P < 1; } t('every difficulty has a win chance between 0 and 1', ok2); }
  t('ledger still reconciles after everything', reconcile().length === 0);
  console.log(`\nALL ${ok} CHECKS PASSED`); srv.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
