// ===================== games rebuilt for the Render edition: coin flip, crash rocket, plinko (spam), cases reel, blackjack, welcome boxes =====================

// ---------------------------------------------------------------- coin flip: a real 3D coin that is tossed and lands on the result
EXT.flip = () => {
  const face = k => `<svg viewBox="0 0 100 100" width="76" height="76" aria-hidden="true">${k === 'h'
    ? '<path d="M50 14 l9.5 20.5 22.5 2.6 -16.6 15.4 4.5 22.2 -19.9 -11.1 -19.9 11.1 4.5 -22.2 -16.6 -15.4 22.5 -2.6Z" fill="#fff3b0" stroke="#a97410" stroke-width="2.4" stroke-linejoin="round"/>'
    : '<circle cx="50" cy="50" r="32" fill="none" stroke="#fff3b0" stroke-width="5"/><path d="M50 26 C34 40 34 60 50 74 C66 60 66 40 50 26Z M50 26 V76" fill="#fff3b0" stroke="#a97410" stroke-width="2.4" stroke-linejoin="round"/>'}</svg>`;
  return { speed: true, auto: true, rot: 0,
    stage: `<div class="coin3wrap"><div class="tossbox" id="tbox"><div class="coin3" id="coin">${Array.from({ length: 9 }, (_, i) => `<i class="ed" style="transform:translateZ(${i - 4}px)"></i>`).join('')}<div class="cf front">${face('h')}</div><div class="cf back">${face('t')}</div></div></div><div class="coinshadow" id="cshadow"></div></div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div><div class="sub" id="atot"></div>`,
    fields: segField('pick', 'Your pick', [['heads', 'Heads'], ['tails', 'Tails']], 'heads'), note: t('Pays 1.96× at 98% RTP.'),
    pre(r, c) { return new Promise(res => { const el = $('#coin'), box = $('#tbox'), face = r.detail.outcome === 'heads' ? 0 : 180;
      if (SPEED === 'instant' || noMotion()) { c.rot = Math.floor(c.rot / 360) * 360 + face; el.style.transition = 'none'; el.style.transform = `rotateX(${c.rot}deg)`; return res(); }
      const ms = sp(1500), turns = SPEED === 'turbo' ? 3 : 6; c.rot = (Math.floor(c.rot / 360) + turns) * 360 + face;
      el.style.transition = `transform ${ms}ms cubic-bezier(.22,.6,.25,1)`; el.style.transform = `rotateX(${c.rot}deg)`;
      box.style.setProperty('--tms', ms + 'ms'); box.classList.remove('toss'); void box.offsetWidth; box.classList.add('toss'); $('#cshadow').style.setProperty('--tms', ms + 'ms'); $('#cshadow').classList.remove('toss'); void $('#cshadow').offsetWidth; $('#cshadow').classList.add('toss');
      sfx.flip(); setTimeout(() => { sfx.thud(); res(); }, ms); }); },
    show(r, c) { const o = $('#gout'); if (!o) return; o.textContent = t(r.detail.outcome === 'heads' ? 'Heads' : 'Tails'); o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); r.payout ? sfx.win() : sfx.lose(); } };
};

// ---------------------------------------------------------------- plinko: spam as many balls as you like (up to 100 per click, hold the button to keep dropping)
async function plinko() {
  const gi = await api('/api/game-info'), AUTO = modeOf('plinko') === 'auto'; const ROWS = 12, W = 760, H = 480, DX = 44, DY = 31, CX = W / 2, TOP = 36;
  let risk = 'med', pending = 0, pumping = false, auto = false, err = false, slot = 0, hold = null, lastRef = 0, tot = { req: 0, land: 0, w: 0, p: 0, best: 0 }; const balls = [], flash = {};
  $('#view').innerHTML = gshell('Plinko', { head: speedBar(),
    stage: `<canvas id="pc" width="${W}" height="${H}" class="pcanvas"></canvas><div class="stats five">${stat('Balls', 'tb', '0 / 0')}${stat('Wagered', 'tw', '$0.00')}${stat('Won', 'tp', '$0.00')}${stat('Net', 'tn2', '$0.00')}${stat('Best hit', 'tx', '-')}</div>`,
    panel: `${modeBar('plinko')}${wagerField('Bet per ball')}${segField('risk', 'Risk', [['low', 'Low'], ['med', 'Medium'], ['high', 'High']], 'med')}
    ${field('balls', 'Balls per click (1 to 100)', '10', 'type="number" min="1" max="100"')}<div class="qb six">${[1, 5, 10, 25, 50, 100].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="sub" id="cost"></div>${AUTO ? autoFields() : ''}<button type="button" class="go full" id="drop">${t(AUTO ? 'Start autobet' : 'Drop balls')}</button>${AUTO ? '<div class="sub" id="atot"></div>' : `<div class="sub">${t('Hold the button or click as fast as you like: balls queue up.')}</div>`}`,
    note: t('12 rows. Every ball is its own provably fair round. One click sends up to 100 balls in a single request, and you can keep clicking while the earlier balls are still falling. Turbo drops them faster; Instant settles every ball immediately.') });
  bindSpeed();
  const f = $('#f'), cv = $('#pc'), cx = cv.getContext('2d');
  const colorOf = m => m >= 20 ? '#ff5470' : m >= 4 ? '#ff9a4a' : m >= 1.2 ? '#f2c84a' : m >= 1 ? '#9ad870' : '#5f8fd6';
  const px = (i, g) => CX + (g - i / 2) * DX, py = i => TOP + i * DY;
  const pts = path => { const a = [[CX, 6]]; let g = 0; for (let i = 0; i < ROWS; i++) { a.push([px(i, g), py(i)]); g += path[i]; } a.push([px(ROWS, g), py(ROWS) + 12]); return a; };
  const pegG = cx.createRadialGradient ? null : null;
  function draw(now) {
    if (!cv.isConnected) return; requestAnimationFrame(draw); cx.clearRect(0, 0, W, H);
    for (let i = 0; i < ROWS; i++) for (let k = 0; k <= i; k++) { const x = px(i, k), y = py(i), g = cx.createRadialGradient(x - 1, y - 1.5, .5, x, y, 4.6); g.addColorStop(0, '#fff'); g.addColorStop(1, '#6f82ad'); cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.arc(x + 1, y + 2.2, 3.8, 0, 6.283); cx.fill(); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 3.8, 0, 6.283); cx.fill(); }
    gi.plinko[risk].forEach((v, g) => { const x = px(ROWS, g) - DX / 2 + 2, y = py(ROWS) + 4, fl = flash[g] && now - flash[g] < 450 ? Math.min(1, 1 - (now - flash[g]) / 450) : 0, col = colorOf(v), by = y + 4 * fl;
      cx.fillStyle = 'rgba(0,0,0,.4)'; cx.beginPath(); cx.roundRect(x, by + 4, DX - 4, 32, 7); cx.fill(); const bg = cx.createLinearGradient(0, by, 0, by + 32); bg.addColorStop(0, col); bg.addColorStop(1, 'rgba(0,0,0,.55)');
      cx.fillStyle = col; cx.beginPath(); cx.roundRect(x, by, DX - 4, 32, 7); cx.fill(); cx.fillStyle = bg; cx.globalAlpha = .55; cx.beginPath(); cx.roundRect(x, by, DX - 4, 32, 7); cx.fill(); cx.globalAlpha = 1;
      cx.fillStyle = 'rgba(255,255,255,.35)'; cx.beginPath(); cx.roundRect(x + 2, by + 2, DX - 8, 6, 3); cx.fill();
      if (fl) { cx.globalAlpha = fl * .5; cx.fillStyle = '#fff'; cx.beginPath(); cx.roundRect(x, by, DX - 4, 32, 7); cx.fill(); cx.globalAlpha = 1; }
      cx.fillStyle = '#0b0f14'; cx.font = '800 11.5px system-ui'; cx.textAlign = 'center'; cx.fillText(v >= 100 ? Math.round(v) : v, x + (DX - 4) / 2, by + 21); });
    for (let k = balls.length - 1; k >= 0; k--) { const b = balls[k]; if (now < b.t0) continue; const tt = (now - b.t0) / b.rt, i = Math.floor(tt);
      if (i >= b.pts.length - 1) { balls.splice(k, 1); land(b, now); continue; }
      const fr = tt - i, A = b.pts[i], B = b.pts[i + 1], x = A[0] + (B[0] - A[0]) * fr, y = A[1] + (B[1] - A[1]) * (fr * fr * .6 + fr * .4) - Math.sin(Math.PI * fr) * 5;
      cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(x + 2, y + 5.5, 5.5, 2.6, 0, 0, 6.283); cx.fill();
      const g = cx.createRadialGradient(x - 2.2, y - 2.6, 1, x, y, 7.2); g.addColorStop(0, '#fff'); g.addColorStop(.35, b.c); g.addColorStop(1, 'rgba(0,0,0,.6)'); cx.fillStyle = b.c; cx.beginPath(); cx.arc(x, y, 6.4, 0, 6.283); cx.fill(); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, 6.4, 0, 6.283); cx.fill(); }
  }
  const showTot = () => { if (!$('#tb')) return; $('#tb').textContent = `${tot.land} / ${tot.req}`; $('#tw').textContent = money(tot.w); $('#tp').textContent = money(tot.p); const n = tot.p - tot.w; $('#tn2').textContent = money(n); $('#tn2').style.color = n >= 0 ? 'var(--win)' : 'var(--lose)'; $('#tx').textContent = tot.best ? tot.best.toFixed(2) + '×' : '-'; };
  function land(b, now) { flash[b.r.detail.bucket] = now; tot.land++; tot.w += b.r.wager; tot.p += b.r.payout; tot.best = Math.max(tot.best, b.r.detail.mult); sfx.tick(Math.round(b.r.detail.mult * 4)); if (b.r.detail.mult >= 10) { burst(); sfx.win(); } showTot(); if (now - lastRef > 500 || tot.land === tot.req) { lastRef = now; refresh(); } }
  const spawn = r => { const c = colorOf(r.detail.mult), now = performance.now(); if (SPEED === 'instant' || balls.length > 260) return land({ r, c }, now); slot = Math.max(slot, now); balls.push({ r, pts: pts(r.detail.path), t0: slot, rt: Math.max(30, sp(120)), c }); slot += Math.max(12, sp(95)); };
  async function pump() { if (pumping) return; pumping = true; const d = form(f);
    try { while (pending > 0 && !err) { pending--; const n = clamp(f.elements.balls.value, 1, 100); tot.req += n; showTot();
      let r; try { r = await api('/api/games/plinko/batch', 'POST', { wager: f.elements.wager.value, bucket: f.elements.bucket ? f.elements.bucket.value : MODE, risk, count: n }); } catch (e) { err = true; tot.req -= n; showTot(); toast(e.message, true); break; }
      tot.req -= n - r.balls.length; showTot(); r.balls.forEach(spawn); if (r.stopped) { err = true; toast(r.stopped, true); } }
    } finally { pumping = false; err = false; } }
  const cost = () => { const n = clamp(f.elements.balls.value, 1, 100); $('#cost').textContent = t('Total for one click ({n} balls): {a}', { n, a: money(n * cents(f.elements.wager.value)) }); };
  const queue = () => { pending = Math.min(pending + 1, 12); pump(); };
  app.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { f.elements.balls.value = b.dataset.n; cost(); });
  f.addEventListener('input', e => { if (e.target.name === 'risk') risk = e.target.value; cost(); }); cost();
  f.addEventListener('submit', e => e.preventDefault());
  const dr = $('#drop'); if (!AUTO) dr.onpointerdown = e => { if (e.button) return; queue(); clearInterval(hold); hold = setInterval(() => { if (!dr.isConnected) return clearInterval(hold); if (!pumping || pending < 2) queue(); }, 220); };
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => dr.addEventListener(ev, () => clearInterval(hold)));
  dr.onclick = e => { if (AUTO) return autoRun(); if (e.detail === 0) queue(); }; // keyboard (Enter / Space)
  let autoRunning = false, stopAuto = false; const T2 = { n: 0, w: 0, p: 0 };
  async function autoRun() { if (autoRunning) { stopAuto = true; return; } autoRunning = true; stopAuto = false; const d = form(f), n = clamp(d.rounds, 1, 500), base = cents(d.wager); dr.textContent = t('Stop autobet'); T2.n = T2.w = T2.p = 0;
    try { for (let i = 0; i < n && !stopAuto; i++) { const cnt = clamp(f.elements.balls.value, 1, 100); tot.req += cnt; showTot();
        const r = await api('/api/games/plinko/batch', 'POST', { wager: f.elements.wager.value, bucket: f.elements.bucket ? f.elements.bucket.value : MODE, risk, count: cnt }); if (!$('#drop')) return; tot.req -= cnt - r.balls.length; showTot(); r.balls.forEach(spawn);
        const sw = r.balls.reduce((a, x) => a + x.wager, 0), sp_ = r.balls.reduce((a, x) => a + x.payout, 0); T2.n++; T2.w += sw; T2.p += sp_; autoNext(f, base, sp_ >= sw, d);
        $('#atot').textContent = t('Round {i}/{n} · bet {w} · won {p} · net {x}', { i: T2.n, n, w: money(T2.w), p: money(T2.p), x: money(T2.p - T2.w) }); if (r.stopped) { toast(r.stopped, true); break; } await sleepSp(Math.max(300, cnt * 60)); } }
    catch (e) { toast(e.message, true); } finally { autoRunning = false; const b = $('#drop'); if (b) { b.textContent = t('Start autobet'); f.elements.wager.value = (base / 100).toFixed(2); cost(); } } }
  requestAnimationFrame(draw);
}

// ---------------------------------------------------------------- blackjack: dealt slowly, one card at a time, with the dealer's hidden card turned over on its own beat
const cardVal = c => c === 1 ? 11 : c >= 10 ? 10 : c;
const cardsTotal = cs => { let s = cs.reduce((a, c) => a + cardVal(c), 0), a = cs.filter(c => c === 1).length; while (s > 21 && a-- > 0) s -= 10; return s; };
const SUITS = ['♠', '♥', '♦', '♣'];
async function blackjack() {
  let h = await api('/api/games/blackjack/current'), busy = false; const BJ = ms => SPEED === 'instant' ? Promise.resolve() : wait(ms * (SPEED === 'turbo' ? .35 : 1));
  const pc = (c, i, cls = '') => `<span class="pcard${cls}${c === 0 ? ' back' : ''}" style="--i:${i}">${c === 0 ? '' : `<b class="${i % 2 ? 'red' : ''}">${RK[c]}</b><i class="${i % 2 ? 'red' : ''}">${SUITS[(c + i) % 4]}</i>`}</span>`;
  const handHtml = (cs, total, hidden, fresh = -1) => `<div class="hand">${cs.map((c, i) => pc(c, i, i === fresh ? ' deal' : '')).join('')}${hidden ? pc(0, cs.length) : ''}${total != null ? `<em>${total}</em>` : ''}</div>`;
  const paint = (P, D, hiddenD, msg = '', col = 'inherit', fresh = null) => { const s = $('.bj'); if (!s) return;
    s.innerHTML = `<small>${t('Dealer')}</small>${handHtml(D, D.length ? cardsTotal(D) : null, hiddenD, fresh && fresh.d)}<small>${t('You')}</small>${handHtml(P, P.length ? cardsTotal(P) : null, false, fresh && fresh.p)}`;
    const o = $('#bjmsg'); if (o) { o.innerHTML = msg || '&nbsp;'; o.style.color = col; } };
  const verdict = x => x.payout > x.bet ? [t('You win {a}', { a: money(x.payout - x.bet) }), 'var(--win)'] : x.payout === x.bet ? [t('Push'), 'var(--tx)'] : [t('You lose {a}', { a: money(x.bet) }), 'var(--lose)'];
  async function reveal(prev, x) { // dealer turns the hidden card, then draws, each on its own beat
    const D = prev.dealer.slice(); paint(x.player, D, true); await BJ(800); D.push(x.dealer[D.length]); sfx.card(); paint(x.player, D, false, '', 'inherit', { d: D.length - 1 }); await BJ(900);
    while (D.length < x.dealer.length) { D.push(x.dealer[D.length]); sfx.card(); paint(x.player, D, false, '', 'inherit', { d: D.length - 1 }); await BJ(1000); } }
  async function dealAnim(x) { const P = [], D = [], live = !x.done; busy = true; draw(true);
    for (const [who, i] of [['p', 0], ['d', 0], ['p', 1], ['d', 1]]) { if (who === 'p') P.push(x.player[i]); else if (i === 0 || !live) D.push(x.dealer[i]); sfx.card(); paint(P, D, live && who === 'd' && i === 1 || live && D.length >= 1 && P.length === 2 && who === 'd', '', 'inherit', who === 'p' ? { p: P.length - 1 } : { d: D.length - 1 }); await BJ(750); }
    busy = false; if (x.done) { const [m, c] = verdict(x); paint(x.player, x.dealer, false, m, c); sfx[x.payout > x.bet ? 'win' : 'lose'](); refresh(); } draw(); }
  const act = async a => { if (busy) return; busy = true; draw(true); const prev = h;
    try { const x = await api('/api/games/blackjack/' + a, 'POST'); const P = prev.player.slice(); const newP = x.player.slice(P.length);
      for (const c of newP) { P.push(c); sfx.card(); paint(P, prev.dealer, true, '', 'inherit', { p: P.length - 1 }); await BJ(800); }
      if (x.done) { if (x.dealer.length >= 1 && cardsTotal(x.player) <= 21) await reveal(prev, x); const [m, c] = verdict(x); h = x; paint(x.player, x.dealer, false, m, c); sfx[x.payout > x.bet ? 'win' : 'lose'](); if (x.payout > x.bet * 1.4) burst(); refresh(); } else h = x;
    } catch (e) { toast(e.message, true); } busy = false; draw(); };
  function draw(keep) {
    const live = h && !h.done;
    if (!keep || !$('#f')) {
      const [m, c] = h && h.done ? verdict(h) : ['', 'inherit'];
      const stage = `<div class="bj felt"></div><div class="out sm" id="bjmsg" style="color:${c}">${m || (h ? '&nbsp;' : t('Place your bet and deal'))}</div>`;
      const panel = live ? `<button type="button" class="go full" data-a="hit" ${busy ? 'disabled' : ''}>${t('Hit')}</button><button type="button" class="alt full" data-a="stand" ${busy ? 'disabled' : ''}>${t('Stand')}</button>${h.player.length === 2 ? `<button type="button" class="alt full" data-a="double" ${busy ? 'disabled' : ''}>${t('Double')}</button>` : ''}` : `${wagerField()}<button class="go full" ${busy ? 'disabled' : ''}>${t('Deal')}</button>`;
      $('#view').innerHTML = gshell('Blackjack', { head: speedBar(), stage, panel, note: t('6 decks, dealer stands on 17, blackjack pays 6:5, double on two cards. Split, insurance and side bets are not available yet. Cards are dealt slowly on purpose; use Turbo or Instant to speed up.') }); bindSpeed();
      if (h) paint(h.player, h.dealer, live, m, c); }
    else { app.querySelectorAll('[data-a]').forEach(b => b.disabled = busy); }
    if (!$('#f').dataset.b) { $('#f').dataset.b = 1; bind('#f', async d => { if (busy) return; const x = await api('/api/games/blackjack/deal', 'POST', d); h = x; refresh(); await dealAnim(x); }); }
    app.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a)); }
  draw();
}

// ---------------------------------------------------------------- welcome boxes: the crate shakes, bursts open with rays, and the 3D reward spins out of it
async function boxes() {
  const list = await api('/api/boxes'), left = list.filter(b => b.opened == null).length, rk = r => r >= 400 ? 'gem-400' : r >= 20 ? 'coins-20' : 'coin-1', tier = r => r >= 400 ? 3 : r >= 20 ? 2 : 1;
  $('#view').innerHTML = `<section class="game"><div class="ghead">${speedBar()}</div><p class="lead">${t('Open your three free welcome boxes. Rewards are added straight to your real balance.')}</p>
  <div class="bxs">${list.map(b => `<div class="bxc card tilt${b.opened ? ' t' + tier(b.reward) : ''}" data-id="${b.id}"><small>${t('Box {n}', { n: b.slot })}</small><div class="bimg"><div class="rays"></div>${b.opened ? `<div class="prize">${item(rk(b.reward), 112)}</div>` : `<div class="crate">${item('box-closed', 112)}</div>`}</div><b class="rw">${b.opened ? money(b.reward) : t('Unopened')}</b><button class="go full" ${b.opened ? 'disabled' : ''}>${b.opened ? t('Opened') : t('Open')}</button></div>`).join('')}</div>
  <p class="note"><span id="left">${left}</span> ${t('unopened')} · ${t('Odds per box: $4.00 1%, $0.20 45%, $0.01 54%. Expected value $0.1354 per box. The server decides the result before the animation starts.')}</p></section>`; bindSpeed();
  app.querySelectorAll('.bxc button:not(:disabled)').forEach(btn => btn.onclick = async () => {
    const card = btn.closest('.bxc'); btn.disabled = true;
    try {
      const res = await api(`/api/boxes/${card.dataset.id}/open`, 'POST'), T = tier(res.reward), fast = SPEED === 'instant' || noMotion(), img = card.querySelector('.bimg');
      const reveal = () => { card.classList.add('t' + T); img.innerHTML = `<div class="rays on"></div><div class="prize pop3d">${item(rk(res.reward), 112)}</div>`; card.querySelector('.rw').textContent = money(res.reward); btn.textContent = t('Opened');
        res.reward >= 400 ? (sfx.win(true), burst(26)) : res.reward >= 20 ? (sfx.coin(), burst(12)) : sfx.coin(); toast(t('You won {a}', { a: money(res.reward) })); $('#left').textContent = Math.max(0, +$('#left').textContent - 1); refresh(); };
      if (fast) return reveal();
      const crate = card.querySelector('.crate'); crate.classList.add('wobble'); card.classList.add('charging'); sfx.thud(); setTimeout(sfx.thud, sp(300)); setTimeout(sfx.thud, sp(600));
      setTimeout(() => { card.classList.remove('charging'); crate.classList.remove('wobble'); crate.classList.add('blast'); sfx.boom && sfx.pop(2); }, sp(900)); setTimeout(reveal, sp(1150));
    } catch (e) { toast(e.message, true); btn.disabled = false; }
  });
}
