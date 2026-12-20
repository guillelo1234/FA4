// ===================== keno, mines, crash and baccarat: manual / auto modes, live rounds, slow dealing =====================
const GEM3 = s => `<svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true"><defs><linearGradient id="gmA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9fff0"/><stop offset="1" stop-color="#4fe3b0"/></linearGradient><linearGradient id="gmB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fe8bb"/><stop offset="1" stop-color="#0f8f6a"/></linearGradient></defs><path d="M12 24 L22 10 H42 L52 24Z" fill="url(#gmA)"/><path d="M12 24 H52 L32 56Z" fill="url(#gmB)"/><path d="M22 10 L26 24 L32 10 L38 24 L42 10M26 24 L32 56 L38 24" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const BOMB3 = s => `<svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true"><defs><radialGradient id="bmA" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#8b93a3"/><stop offset=".5" stop-color="#262b36"/><stop offset="1" stop-color="#07080c"/></radialGradient></defs><circle cx="30" cy="38" r="19" fill="url(#bmA)"/><rect x="24" y="14" width="13" height="8" rx="2.5" fill="#4a4f59"/><path d="M31 14 Q34 6 44 6" stroke="#c9a56a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M46 3 l2 5 5 -2 -3 4 4 3 -5 1 0 5 -4 -4 -4 4 0 -5 -5 -1 4 -3 -3 -4 5 2Z" fill="#ffd85a"/><ellipse cx="23" cy="31" rx="6" ry="3.4" fill="#fff" opacity=".28" transform="rotate(-30 23 31)"/></svg>`;
const pcard = (c, i, cls = '') => `<span class="pcard${cls}${c === 0 ? ' back' : ''}" style="--i:${i}">${c === 0 ? '' : `<b class="${i % 2 ? 'red' : ''}">${RK[c]}</b><i class="${i % 2 ? 'red' : ''}">${SUITS[(c + i) % 4]}</i>`}</span>`;

// ---------------------------------------------------------------- keno (3D balls, risk levels, manual / auto)
async function keno() {
  const gi = await api('/api/game-info'), AUTO = modeOf('keno') === 'auto'; const sel = new Set(); let drawn = [], risk = 'med', running = false, stop = false;
  $('#view').innerHTML = gshell('Keno', { head: speedBar(),
    stage: `<div class="out sm" id="gout">${t('Pick 1 to 10 numbers')}</div><div class="kgrid">${Array.from({ length: 40 }, (_, i) => `<button type="button" class="kn" data-k="${i + 1}">${i + 1}</button>`).join('')}</div>
    <div class="krow"><button type="button" class="alt" id="kr">${t('Random 5')}</button><button type="button" class="alt" id="kc">${t('Clear')}</button><span class="sub" id="kcount">0 / 10</span></div>
    <h3>${t('Multiplier per hit')}</h3><div class="kpay" id="kpay"></div>`,
    panel: `${modeBar('keno')}${segField('risk', 'Risk', [['low', 'Low'], ['med', 'Medium'], ['high', 'Hard']], 'med')}${wagerField()}${AUTO ? autoFields() : ''}<button class="go full" id="kgo" disabled>${t(AUTO ? 'Start autobet' : 'Play')}</button><div class="sub" id="atot"></div><div class="sub" id="msg"></div>`,
    note: t('10 of 40 numbers are drawn. Low risk pays often but small, Hard pays rarely but big; every level returns the same RTP. The multipliers update with every number you pick. Turbo draws the numbers fast; Instant shows the whole draw at once.') });
  bindSpeed();
  const wg = () => cents($('[name=wager]').value);
  function pay(hl) { const n = sel.size, box = $('#kpay'); $('#kcount').textContent = `${n} / 10`; $('#kgo').disabled = n < 1 && !running;
    if (!n) { box.innerHTML = `<span class="sub">${t('Select a number to see what each hit pays.')}</span>`; return; }
    box.innerHTML = gi.keno[risk][n].map((m, h) => `<div class="kc ${m ? '' : 'zero'} ${h === hl ? 'hit' : ''}"><span>${t(h === 1 ? '{n} hit' : '{n} hits', { n: h })}</span><b>${m ? m.toLocaleString('en-US', { minimumFractionDigits: 2 }) + '×' : '0×'}</b><i>${m ? money(Math.floor(wg() * m)) : '-'}</i></div>`).join(''); }
  function paint(reveal) { app.querySelectorAll('.kn').forEach(b => { const k = +b.dataset.k, s = sel.has(k), d = reveal ? reveal.includes(k) : false; b.className = 'kn' + (s ? ' sel' : '') + (d ? (s ? ' hit' : ' miss') : ''); b.innerHTML = d && s ? icon('gem', 18) : k; }); }
  const toggle = k => { if (running) return; if (sel.has(k)) sel.delete(k); else if (sel.size < 10) sel.add(k); else return toast('Maximum 10 numbers', true); drawn = []; const o = $('#gout'); o.style.color = ''; o.textContent = sel.size ? t('{n} selected', { n: sel.size }) : t('Pick 1 to 10 numbers'); paint(); pay(); };
  app.querySelectorAll('.kn').forEach(b => b.onclick = () => toggle(+b.dataset.k));
  $('#kc').onclick = () => { if (running) return; sel.clear(); drawn = []; paint(); pay(); $('#gout').textContent = t('Pick 1 to 10 numbers'); };
  $('#kr').onclick = () => { if (running) return; sel.clear(); while (sel.size < 5) sel.add(1 + Math.floor(Math.random() * 40)); drawn = []; paint(); pay(); $('#gout').textContent = t('{n} selected', { n: 5 }); };
  $('[name=wager]').addEventListener('input', () => pay()); $('#f').addEventListener('input', e => { if (e.target.name === 'risk') { risk = e.target.value; pay(); } }); paint(); pay();
  const T = { n: 0, w: 0, p: 0 };
  async function one(d) { const picks = [...sel].sort((a, b) => a - b).join(','), r = await api('/api/games/keno', 'POST', { wager: $('#f').elements.wager.value, bucket: d.bucket, picks, risk }); drawn = r.detail.drawn;
    if (SPEED === 'instant') paint(drawn); else { const shown = []; for (const k of drawn) { shown.push(k); paint(shown); sel.has(k) ? sfx.gem() : sfx.tick(k); await sleepSp(110); if (!$('#kgo')) return r; } }
    pay(r.detail.hits); const o = $('#gout'); o.textContent = `${t(r.detail.hits === 1 ? '{n} hit' : '{n} hits', { n: r.detail.hits })} · ${r.detail.mult.toFixed(2)}×`; o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0);
    $('#msg').textContent = resultLine(r); r.payout ? sfx.win() : sfx.lose(); if (r.detail.mult >= 5) burst(); refresh(); return r; }
  bind('#f', async d => {
    if (running) { stop = true; return; } if (!sel.size) return toast('Pick at least 1 number', true);
    const n = AUTO ? clamp(d.rounds, 1, 500) : 1, base = cents(d.wager), btn = $('#kgo'); running = true; stop = false; T.n = T.w = T.p = 0; if (AUTO) btn.textContent = t('Stop autobet'); else btn.disabled = true;
    try { for (let i = 0; i < n && !stop; i++) { const r = await one(d); if (!r || !$('#kgo')) return; if (AUTO) { T.n++; T.w += r.wager; T.p += r.payout; autoNext($('#f'), base, r.payout > 0, d); $('#atot').textContent = t('Round {i}/{n} · bet {w} · won {p} · net {x}', { i: T.n, n, w: money(T.w), p: money(T.p), x: money(T.p - T.w) }); if (i < n - 1) await sleepSp(500); } } }
    finally { running = false; const b = $('#kgo'); if (b) { b.textContent = t(AUTO ? 'Start autobet' : 'Play'); b.disabled = sel.size < 1; if (AUTO) $('#f').elements.wager.value = (base / 100).toFixed(2); } }
  });
}

// ---------------------------------------------------------------- mines: 3x3 to 8x8, random pick, live cash-out value, next-tile payout, auto mode
async function mines() {
  const gi = await api('/api/game-info'), RTP = gi.mines_rtp || .98, AUTO = modeOf('mines') === 'auto';
  let g = AUTO ? null : await api('/api/games/mines/current'), end = null, busy = false, last = -1, boom = false, running = false, stop = false, auto = null; const picks = new Set();
  const load = (k, d) => { try { return +localStorage.getItem('fa_' + k) || d; } catch (e) { return d; } };
  let size = g ? g.size : load('msize', 5), nm = g ? g.mines : load('mmines', 3); const N = () => size * size;
  const mm = (k, m, n) => { let x = RTP; for (let i = 0; i < k; i++) x *= (n - i) / (n - m - i); return x; };
  const live = () => !!g && !end;
  $('#view').innerHTML = gshell('Mines', { head: speedBar(),
    stage: `<div class="mboard" id="mb2"></div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="atot"></div>`,
    panel: `${modeBar('mines')}${wagerField()}<div class="two"><div class="fld"><label>${t('Mines')}<span class="inp"><input name="mines" type="number" min="1" max="${N() - 1}" value="${nm}" ${live() ? 'disabled' : ''}></span></label></div><div class="fld"><label>${t('Gems')}<span class="inp"><input id="gems" value="${N() - nm}" readonly></span></label></div></div>
    ${segField('size', 'Board size', [['3', '3×3'], ['4', '4×4'], ['5', '5×5'], ['6', '6×6'], ['7', '7×7'], ['8', '8×8']], String(size))}
    ${AUTO ? autoFields() : ''}<button type="button" class="alt full" id="mrand">${t('Pick random tile')}</button>
    <button class="go full" id="mgo">${t(AUTO ? 'Start autobet' : 'Bet')}</button>
    <div class="minfo"><div><span>${t(AUTO ? 'If every pick is safe' : 'Current profit')}</span><b id="mcur">$0.00</b><i id="mcurx">1.00×</i></div><div class="msep"></div><div><span>${t('Profit on the next tile')}</span><b id="mnext">$0.00</b><i id="mnextx">1.00×</i></div></div><div class="sub" id="msg"></div>`,
    note: t('Reveal gems, avoid the mines. Every gem raises the multiplier; cash out any time. In Auto mode you choose the tiles and the server plays the whole round at once.') });
  bindSpeed();
  const f = $('#f'), bet = () => cents(f.elements.wager.value) || 0;
  const paintBoard = () => { const n = N(), mines_ = end ? end.minePositions || [] : [], open = (end || g || { open: [] }).open || []; const board = $('#mb2'); if (!board) return; board.style.gridTemplateColumns = `repeat(${size},1fr)`; board.className = 'mboard s' + size;
    board.innerHTML = Array.from({ length: n }, (_, i) => { const isO = open.includes(i), isM = mines_.includes(i), ghost = !!end && !isO && !isM, flip = isO || (end && isM) || ghost, cls = (flip ? ' open' : '') + (isO || ghost ? ' gem' : '') + (ghost ? ' ghost' : '') + (isM ? ' bomb' : '') + (i === last && end && isM && !end.payout ? ' boomhit' : '') + (!end && !g && picks.has(i) ? ' pickd' : '') + (AUTO && picks.has(i) ? ' pickd' : '');
      const gs = size > 6 ? 30 : size > 4 ? 40 : 54; return `<button type="button" class="mt3${cls}" data-i="${i}" style="--d:${isM && end ? (i % 7) * 70 : 0}ms" ${(!live() && !AUTO) || busy || isO ? 'disabled' : ''}><span class="mf"><i class="mfr"></i><i class="mbk">${isM && !isO ? BOMB3(gs) : GEM3(gs)}</i></span></button>`; }).join(''); };
  const paintInfo = () => { const b = bet(), L = live();
    let cur, curx, nxt, nxtx; if (AUTO) { const k = picks.size; curx = k ? mm(k, nm, N()) : 1; cur = k ? Math.floor(b * curx) : 0; nxtx = null; nxt = 0; $('#mnext').parentElement.style.visibility = 'hidden'; }
    else { $('#mnext').parentElement.style.visibility = ''; const k = g ? g.open.length : 0; curx = g ? g.mult : 1; cur = L ? Math.floor((g.wager || b) * curx) : 0; nxtx = g ? g.next : mm(1, nm, N()); nxt = nxtx ? Math.floor((g ? g.wager : b) * nxtx) : 0; }
    $('#mcur').textContent = money(AUTO ? cur : Math.max(0, cur)); $('#mcurx').textContent = curx.toFixed(2) + '×'; if (!AUTO) { $('#mnext').textContent = nxtx ? money(nxt) : '-'; $('#mnextx').textContent = nxtx ? nxtx.toFixed(2) + '×' : '-'; } };
  const paintBtns = () => { const go_ = $('#mgo'), L = live(); $('#mrand').disabled = AUTO ? running : (!L || busy);
    if (AUTO) { go_.textContent = t(running ? 'Stop autobet' : 'Start autobet'); go_.disabled = !running && picks.size < 1; go_.className = 'go full'; }
    else if (L) { const k = g.open.length; go_.innerHTML = `${t('Cash out')} ${k ? money(Math.floor(g.wager * g.mult)) : ''}`; go_.disabled = busy || !k; go_.className = 'go full cash'; }
    else { go_.textContent = t('Bet'); go_.disabled = busy; go_.className = 'go full'; }
    f.elements.mines.disabled = L || running; app.querySelectorAll('[data-seg=size] button').forEach(b => b.disabled = L || running); };
  const repaint = () => { paintBoard(); paintInfo(); paintBtns(); };
  const clampMines = () => { nm = Math.max(1, Math.min(N() - 1, +f.elements.mines.value || 1)); f.elements.mines.max = N() - 1; if (+f.elements.mines.value !== nm && f.elements.mines.value !== '') f.elements.mines.value = nm; $('#gems').value = N() - nm; try { localStorage.setItem('fa_mmines', nm); localStorage.setItem('fa_msize', size); } catch (e) {} };
  f.addEventListener('input', e => { if (e.target.name === 'size') { size = +e.target.value; picks.clear(); clampMines(); repaint(); } else if (e.target.name === 'mines') { clampMines(); paintInfo(); } else if (e.target.name === 'wager') paintInfo(); });
  const showEnd = (r, msg, col) => { end = r; const o = $('#gout'); o.textContent = msg; o.style.color = col; flashEl(o, r.payout > 0); };
  const reveal = async i => { if (busy || !live()) return; busy = true; paintBtns();
    try { const r = await api('/api/games/mines/reveal', 'POST', { tile: i }); last = i;
      if (r.done) { if (r.payout) { showEnd(r, t('You won {a}', { a: money(r.payout) }), 'var(--win)'); sfx.win(true); burst(); } else { showEnd(r, t('Boom!'), 'var(--lose)'); sfx.boom(); shake($('.stage')); } refresh(); } else { g = r; sfx.gem(); }
    } catch (e) { toast(e.message, true); } busy = false; repaint(); };
  $('#mb2').addEventListener('click', e => { const b = e.target.closest('.mt3'); if (!b) return; const i = +b.dataset.i; if (AUTO) { if (running) return; if (picks.has(i)) picks.delete(i); else if (picks.size < N() - nm) picks.add(i); else toast(t('Too many tiles for that many mines'), true); repaint(); } else reveal(i); });
  $('#mrand').onclick = () => { if (AUTO) { if (running) return; const free = [...Array(N()).keys()].filter(i => !picks.has(i)); if (!free.length || picks.size >= N() - nm) return; picks.add(free[rint(free.length)]); repaint(); return; }
    if (!live() || busy) return; const free = [...Array(N()).keys()].filter(i => !g.open.includes(i)); if (free.length) reveal(free[rint(free.length)]); };
  const T = { n: 0, w: 0, p: 0 };
  async function autoRound(d) { const r = await api('/api/games/mines/auto', 'POST', { wager: f.elements.wager.value, bucket: d.bucket, mines: nm, size, tiles: [...picks] }); end = r; last = r.hit != null ? r.hit : -1; g = null;
    paintBoard(); const o = $('#gout'); r.payout ? (o.textContent = t('You won {a}', { a: money(r.payout) }), o.style.color = 'var(--win)', sfx.win()) : (o.textContent = t('Boom!'), o.style.color = 'var(--lose)', sfx.boom(), shake($('.stage'))); flashEl(o, r.payout > 0); refresh(); return r; }
  bind('#f', async d => {
    if (AUTO) { if (running) { stop = true; return; } if (!picks.size) return toast(t('Pick at least one tile'), true); clampMines();
      const n = clamp(d.rounds, 1, 500), base = cents(d.wager); running = true; stop = false; T.n = T.w = T.p = 0; end = null; paintBtns();
      try { for (let i = 0; i < n && !stop; i++) { end = null; paintBoard(); const r = await autoRound(d); if (!$('#mgo')) return; T.n++; T.w += d.wager ? cents(f.elements.wager.value) : 0; T.p += r.payout; autoNext(f, base, r.payout > 0, d); paintInfo();
          $('#atot').textContent = t('Round {i}/{n} · bet {w} · won {p} · net {x}', { i: T.n, n, w: money(T.w), p: money(T.p), x: money(T.p - T.w) }); if (i < n - 1) await sleepSp(700); } }
      catch (e) { toast(e.message, true); } finally { running = false; if ($('#mgo')) { f.elements.wager.value = (base / 100).toFixed(2); end = null; paintBoard(); paintInfo(); paintBtns(); } refresh(); return; } }
    if (live()) { if (busy || !g.open.length) return; busy = true; paintBtns(); try { const r = await api('/api/games/mines/cashout', 'POST'); showEnd(r, t('You won {a}', { a: money(r.payout) }), 'var(--win)'); sfx.win(r.mult >= 3); if (r.mult >= 3) burst(); refresh(); } catch (e) { toast(e.message, true); } busy = false; repaint(); return; }
    clampMines(); busy = true; end = null; last = -1; paintBtns();
    try { g = await api('/api/games/mines/start', 'POST', { wager: d.wager, bucket: d.bucket, mines: nm, size }); $('#gout').innerHTML = '&nbsp;'; refresh(); sfx.tick(3); } catch (e) { toast(e.message, true); } busy = false; repaint();
  });
  clampMines(); repaint(); if (end) paintBoard();
}

// ---------------------------------------------------------------- crash: the rocket scene. ONE fixed speed curve for every round: multiplier = e^(k * seconds)
const CRASH_K = .12;
function drawRocket(c, s) {
  c.save(); c.scale(s, s);
  const fin = k => { c.fillStyle = '#c4123a'; c.beginPath(); c.moveTo(k * 13, 16); c.lineTo(k * 31, 42); c.lineTo(k * 12, 34); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(k * 13, 16); c.lineTo(k * 22, 30); c.lineTo(k * 13, 28); c.closePath(); c.fill(); };
  fin(-1); fin(1); c.fillStyle = '#2b2f3a'; c.beginPath(); c.moveTo(-9, 36); c.lineTo(9, 36); c.lineTo(13, 45); c.lineTo(-13, 45); c.closePath(); c.fill();
  const g = c.createLinearGradient(-17, 0, 17, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(.45, '#e1e9f8'); g.addColorStop(1, '#7f90b4');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, -48); c.bezierCurveTo(19, -32, 19, 8, 16, 37); c.lineTo(-16, 37); c.bezierCurveTo(-19, 8, -19, -32, 0, -48); c.closePath(); c.fill();
  c.fillStyle = '#ff3d63'; c.beginPath(); c.moveTo(0, -48); c.bezierCurveTo(10, -40, 15, -30, 16.5, -22); c.lineTo(-16.5, -22); c.bezierCurveTo(-15, -30, -10, -40, 0, -48); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.moveTo(-6, -40); c.bezierCurveTo(-12, -32, -13, -26, -13, -22); c.lineTo(-8, -22); c.bezierCurveTo(-8, -30, -7, -34, -6, -40); c.fill();
  c.fillStyle = '#c4123a'; c.fillRect(-16.5, 22, 33, 6);
  const w = c.createRadialGradient(-3, -9, 1, 0, -6, 11); w.addColorStop(0, '#9fd2ff'); w.addColorStop(1, '#10264d');
  c.fillStyle = '#c9d6ee'; c.beginPath(); c.arc(0, -6, 11, 0, 6.283); c.fill(); c.fillStyle = w; c.beginPath(); c.arc(0, -6, 8.2, 0, 6.283); c.fill();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(-3, -9.5, 2.6, 1.6, -.6, 0, 6.283); c.fill(); c.restore();
}
function rocketScene(cv, cb) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, S = { st: 'idle', t0: 0, k: CRASH_K, end: null, target: 0, cashed: 0, cashX: 0, boom: 0, flash: 0, shake: 0, scale: 1, accel: false, onDone: null, x: 1 };
  const parts = [], stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .25 + Math.random() * .75 }));
  const P0 = [W * .14, H * .84], P1 = [W * .27, H * .3], P2 = [W * .74, H * .27];
  const bz = u => [(1 - u) * (1 - u) * P0[0] + 2 * (1 - u) * u * P1[0] + u * u * P2[0], (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * P1[1] + u * u * P2[1]];
  const tg = u => [2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0]), 2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1])];
  let last = performance.now(), px = P0[0], py = P0[1], ang = -Math.PI / 2, pr = 0;
  function emit(n, speed) { const dx = Math.cos(ang), dy = Math.sin(ang); for (let i = 0; i < n; i++) { const a = (Math.random() - .5) * .5, v = 140 + Math.random() * 180 + speed;
    parts.push({ k: 'fire', x: px - dx * 40 + (Math.random() - .5) * 6, y: py - dy * 40 + (Math.random() - .5) * 6, vx: -dx * v * Math.cos(a) + dy * v * Math.sin(a), vy: -dy * v * Math.cos(a) - dx * v * Math.sin(a), l: 0, m: .35 + Math.random() * .45, r: 3 + Math.random() * 5 }); } }
  function smoke() { const dx = Math.cos(ang), dy = Math.sin(ang); parts.push({ k: 'smoke', x: px - dx * 50, y: py - dy * 50, vx: -dx * 40 + (Math.random() - .5) * 30, vy: -dy * 40 + (Math.random() - .5) * 30, l: 0, m: 1 + Math.random() * .8, r: 5 + Math.random() * 5 }); }
  function explode() { S.boom = performance.now(); S.flash = 1; S.shake = .5; for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, v = 80 + Math.random() * 420; parts.push({ k: 'spark', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 0, m: .8 + Math.random(), r: 1.4 + Math.random() * 2.4 }); }
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, v = 60 + Math.random() * 260; parts.push({ k: 'deb', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, l: 0, m: 1.3 + Math.random(), r: 3 + Math.random() * 5, a: Math.random() * 6, w: (Math.random() - .5) * 14 }); } }
  function frame(now) {
    if (!cv.isConnected) { if (S.onDone) { const f = S.onDone; S.onDone = null; f(); } return; } requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; let spd = 30;
    if (S.st === 'run') { let el = (now - S.t0) * S.scale; if (S.accel && el > 12000) el = 12000 + (el - 12000) * 4; let x = Math.exp(S.k * el / 1000);
      if (S.end != null && x >= S.end) x = S.end; S.x = Math.max(1, x);
      const lx = Math.log(S.x), u0 = Math.min(1, lx / Math.log(15)), u = u0 * (2 - u0); pr = u0; [px, py] = bz(u); const [tx, ty] = tg(Math.min(.98, u)); ang = Math.atan2(ty, tx) + (u >= 1 ? Math.sin(now / 90) * .03 : 0);
      if (u >= 1) { px += Math.sin(now / 70) * 1.5; py += Math.cos(now / 83) * 1.5; } spd = 60 + 380 * Math.min(1, lx / 2.5);
      emit(Math.ceil(120 * dt * (1 + pr)), 120 * pr); if (Math.random() < .5) smoke();
      if (S.target && !S.cashed && S.end != null && S.target <= S.end && S.x >= S.target) { S.cashed = now; S.cashX = S.target; cb && cb('cash', S.target); }
      cb && cb('tick', S.x);
      if (S.end != null && S.x >= S.end) { S.st = 'boom'; explode(); cb && cb('boom', S.end); setTimeout(() => { S.st = 'done'; if (S.onDone) { const f = S.onDone; S.onDone = null; f(); } }, 950); } }
    else if (S.st === 'idle') { px = P0[0]; py = P0[1] - 6 + Math.sin(now / 420) * 2; ang = -Math.PI / 2; if (Math.random() < .3) emit(1, -80); }
    else spd = 0;
    c.save(); if (S.shake > 0) { S.shake -= dt; const m = Math.max(0, S.shake) * 26; c.translate((Math.random() - .5) * m, (Math.random() - .5) * m); }
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#070b1f'); bg.addColorStop(.6, '#1b1646'); bg.addColorStop(1, '#43205c'); c.fillStyle = bg; c.fillRect(-20, -20, W + 40, H + 40);
    const pl = c.createRadialGradient(W * .86, H * .9, 6, W * .86, H * .9, 130); pl.addColorStop(0, '#ff9d6a'); pl.addColorStop(.5, '#a5457a'); pl.addColorStop(1, 'rgba(60,20,90,0)'); c.fillStyle = pl; c.beginPath(); c.arc(W * .86, H * .9, 130, 0, 6.283); c.fill();
    for (const s of stars) { s.y += spd * s.z * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } c.strokeStyle = `rgba(255,255,255,${.35 + s.z * .5})`; c.lineWidth = s.z * 1.8; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - Math.min(40, spd * s.z * .03) - .6); c.stroke(); }
    if (S.st === 'idle') { c.fillStyle = '#2a2f45'; c.fillRect(P0[0] - 34, P0[1] + 40, 68, 8); c.fillStyle = '#3a415e'; c.fillRect(P0[0] - 24, P0[1] + 34, 48, 6); }
    c.globalCompositeOperation = 'lighter';
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l += dt; if (p.l >= p.m) { parts.splice(i, 1); continue; } const f = p.l / p.m; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'fire') { const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.4); g.addColorStop(0, `rgba(255,${Math.round(240 - 130 * f)},${Math.round(160 - 150 * f)},${.9 * (1 - f)})`); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, p.r * 2.4, 0, 6.283); c.fill(); }
      else if (p.k === 'spark') { p.vy += 380 * dt; c.fillStyle = `rgba(255,${Math.round(220 - 120 * f)},80,${1 - f})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill(); } }
    c.globalCompositeOperation = 'source-over';
    for (const p of parts) { const f = p.l / p.m; if (p.k === 'smoke') { c.fillStyle = `rgba(170,170,190,${.22 * (1 - f)})`; c.beginPath(); c.arc(p.x, p.y, p.r + 16 * f, 0, 6.283); c.fill(); } else if (p.k === 'deb') { p.vy += 380 * dt; p.a += p.w * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = `rgba(210,215,230,${1 - f})`; c.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); c.restore(); } }
    if (S.st === 'run' || S.st === 'idle') { const fl = S.st === 'idle' ? .5 : .9 + .25 * Math.sin(now / 40); c.save(); c.translate(px, py); c.rotate(ang + Math.PI / 2); c.globalCompositeOperation = 'lighter'; const L = (S.st === 'idle' ? 22 : 40 + 40 * pr) * fl, fg = c.createLinearGradient(0, 40, 0, 40 + L); fg.addColorStop(0, 'rgba(255,255,255,.95)'); fg.addColorStop(.35, 'rgba(255,200,70,.85)'); fg.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = fg; c.beginPath(); c.moveTo(-9, 40); c.quadraticCurveTo(0, 40 + L * 1.25, 9, 40); c.fill(); c.globalCompositeOperation = 'source-over'; drawRocket(c, 1.05); c.restore(); }
    if (S.boom) { const e = (performance.now() - S.boom) / 1000; if (e < 1.1) { const r = 24 + 120 * (1 - Math.pow(1 - Math.min(1, e / .55), 3)), a = Math.max(0, 1 - e / .95), g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,230,${a})`); g.addColorStop(.35, `rgba(255,190,60,${a * .9})`); g.addColorStop(.75, `rgba(255,70,30,${a * .6})`); g.addColorStop(1, 'rgba(120,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, 6.283); c.fill();
      c.strokeStyle = `rgba(255,255,255,${Math.max(0, .7 - e)})`; c.lineWidth = 4 * (1 - e / 1.1); c.beginPath(); c.arc(px, py, 150 * (1 - Math.pow(1 - Math.min(1, e / .8), 2)), 0, 6.283); c.stroke(); } }
    if (S.cashed && (now - S.cashed) < 1500) { const e = (now - S.cashed) / 1500, y = py - 70 - e * 36; c.globalAlpha = 1 - e * e; c.fillStyle = '#5ccf9f'; c.beginPath(); c.roundRect(px - 56, y - 15, 112, 30, 15); c.fill(); c.fillStyle = '#06261a'; c.font = '800 15px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('✓ ' + S.cashX.toFixed(2) + '×', px, y + 5.5); c.globalAlpha = 1; }
    if (S.flash > 0) { c.fillStyle = `rgba(255,255,255,${S.flash * .55})`; c.fillRect(-20, -20, W + 40, H + 40); S.flash = Math.max(0, S.flash - dt * 4.5); }
    c.restore();
  }
  requestAnimationFrame(frame);
  return { cv,
    go(o) { parts.length = 0; Object.assign(S, { boom: 0, cashed: 0, cashX: 0, end: null, target: 0, scale: 1, accel: false, onDone: null }, o, { st: 'run' }); if (!o.t0) S.t0 = performance.now(); sfx.whoosh(3); },
    setEnd(r) { S.end = r; }, cashed(x) { S.cashed = performance.now(); S.cashX = x; }, state() { return S.st; }, x() { return S.x; },
    skip(end) { parts.length = 0; S.end = end; S.x = end; S.st = 'done'; [px, py] = bz(1); ang = -.6; S.boom = 0; }, reset() { S.st = 'idle'; S.boom = 0; S.cashed = 0; parts.length = 0; S.end = null; S.onDone = null; } };
}

async function crash() {
  const AUTO = modeOf('crash') === 'auto'; let live = AUTO ? null : await api('/api/games/crash/current'); const rec = []; let round = null, poll = null, running = false, stop = false, scene = null;
  $('#view').innerHTML = gshell('Crash', { head: speedBar(),
    stage: `<div class="crashbox"><canvas id="cvs" width="720" height="380" class="crashcv"></canvas><div class="out cmult" id="gout">1.00×</div></div><div class="sub" id="gsub">&nbsp;</div><div class="chips" id="rec"></div><div class="sub" id="atot"></div>`,
    panel: `${modeBar('crash')}${wagerField()}${AUTO ? field('target', 'Auto cash out at', '2.00', 'inputmode="decimal"') + autoFields() : ''}<button class="go full" id="cgo">${t(AUTO ? 'Start autobet' : 'Bet')}</button>${AUTO ? '' : `<div class="minfo one"><div><span>${t('Profit if you cash out now')}</span><b id="cprofit">$0.00</b><i id="cprofx">1.00×</i></div></div>`}<div class="sub" id="msg"></div>`,
    note: t(AUTO ? 'Auto mode: the server draws the crash point and pays your auto cash-out multiplier if the rocket passes it. Every round flies at the same speed.' : 'Press Bet, then Cash out before the rocket explodes. The multiplier grows at the same speed in every round, so its speed tells you nothing about when it will crash.') });
  bindSpeed(); const f = $('#f'), btn = $('#cgo'), cv = $('#cvs'), rc = () => { $('#rec').innerHTML = chips(rec, v => v.toFixed(2) + '×'); }; let lastTxt = '';
  const upd = x => { const o = $('#gout'); if (!o) return; const tx = x.toFixed(2) + '×'; if (tx !== lastTxt) { lastTxt = tx; o.textContent = tx; o.style.color = x < 2 ? '#ffd85a' : x < 5 ? '#ff9a3a' : x < 20 ? '#ff5a4a' : '#ff4fd8'; }
    if (round && !round.done) { const wx = Math.floor(x * 100) / 100, v = Math.floor(round.wager * wx); btn.innerHTML = `${t('Cash out')} <b>${money(v)}</b>`; $('#cprofit').textContent = money(v - round.wager); $('#cprofx').textContent = wx.toFixed(2) + '×'; } };
  scene = rocketScene(cv, (ev, x) => { if (ev === 'tick') upd(x); else if (ev === 'boom') { sfx.boom(); const o = $('#gout'); if (o) { o.textContent = x.toFixed(2) + '×'; o.style.color = 'var(--lose)'; lastTxt = ''; } } else if (ev === 'cash') sfx.win(); });
  const setBet = () => { btn.className = 'go full'; btn.textContent = t('Bet'); btn.disabled = false; const p = $('#cprofit'); if (p) { p.textContent = '$0.00'; $('#cprofx').textContent = '1.00×'; } };
  const endRound = (crashX, won, mult) => { if (!round) return; round.done = true; clearTimeout(poll); rec.unshift({ v: won ? mult : crashX, w: !!won }); rec.length = Math.min(rec.length, 14); rc(); setBet(); refresh(); round = null; };
  function pollLoop() { clearTimeout(poll); poll = setTimeout(async () => { if (!round || round.done || !$('#cgo')) return;
      try { const c = await api('/api/games/crash/current'); if (!round || round.done) return; if (c && c.lost) { scene.setEnd(c.crash); $('#gsub').textContent = t('Crashed at {x}×', { x: c.crash.toFixed(2) }); endRound(c.crash, false); } else pollLoop(); } catch (e) { pollLoop(); } }, 200); }
  function begin(info) { round = { wager: info.wager, done: false }; lastTxt = ''; scene.go({ t0: performance.now() - info.elapsed, k: info.k }); btn.className = 'go full cash'; btn.disabled = false; $('#gsub').innerHTML = '&nbsp;'; pollLoop(); }
  if (live && !live.lost) begin(live); else if (live && live.lost) { scene.skip(live.crash); $('#gout').textContent = live.crash.toFixed(2) + '×'; $('#gout').style.color = 'var(--lose)'; }
  const T = { n: 0, w: 0, p: 0 };
  bind('#f', async d => {
    if (AUTO) { if (running) { stop = true; return; } const n = clamp(d.rounds, 1, 500), base = cents(d.wager), tg = Math.round(parseFloat(d.target) * 100) / 100; if (!(tg >= 1.01 && tg <= 1000)) return toast('Target must be 1.01 to 1000', true);
      running = true; stop = false; T.n = T.w = T.p = 0; btn.textContent = t('Stop autobet');
      try { for (let i = 0; i < n && !stop; i++) { const r = await api('/api/games/crash', 'POST', { wager: f.elements.wager.value, bucket: d.bucket, target: tg }); if (!$('#cvs')) return; const end = r.detail.result; lastTxt = '';
          if (SPEED === 'instant' || noMotion()) { scene.skip(end); const o = $('#gout'); o.textContent = end.toFixed(2) + '×'; } else await new Promise(res => { scene.go({ end, target: tg, scale: SPEED === 'turbo' ? 3 : 1, accel: true, onDone: res }); });
          const o = $('#gout'); o.textContent = end.toFixed(2) + '×'; o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); $('#gsub').textContent = r.payout ? t('Cashed out at {x}×', { x: tg.toFixed(2) }) : t('Crashed at {x}×', { x: end.toFixed(2) });
          rec.unshift({ v: end, w: r.payout > 0 }); rec.length = Math.min(rec.length, 14); rc(); T.n++; T.w += r.wager; T.p += r.payout; autoNext(f, base, r.payout > 0, d); r.payout ? sfx.win() : sfx.lose(); if (r.payout >= r.wager * 5) burst();
          $('#atot').textContent = t('Round {i}/{n} · bet {w} · won {p} · net {x}', { i: T.n, n, w: money(T.w), p: money(T.p), x: money(T.p - T.w) }); refresh(); if (i < n - 1) await sleepSp(500); } }
      finally { running = false; if ($('#cgo')) { btn.textContent = t('Start autobet'); f.elements.wager.value = (base / 100).toFixed(2); } refresh(); } return; }
    // manual: first press = Bet, then the same button is Cash out
    if (round && !round.done) { btn.disabled = true; try { const r = await api('/api/games/crash/cashout', 'POST');
        if (r.lost) { scene.setEnd(r.crash); $('#gsub').textContent = t('Crashed at {x}×', { x: r.crash.toFixed(2) }); endRound(r.crash, false); toast(t('Too late: it had already crashed.'), true); }
        else { scene.cashed(r.mult); scene.setEnd(r.crash); $('#gsub').textContent = t('Cashed out at {x}×', { x: r.mult.toFixed(2) }) + ' · ' + t('crash was {x}×', { x: r.crash.toFixed(2) }); $('#msg').textContent = t('Won {a}', { a: money(r.payout) }); endRound(r.crash, true, r.mult); sfx.win(r.mult >= 3); if (r.mult >= 3) burst(); } } catch (e) { toast(e.message, true); btn.disabled = false; } return; }
    btn.disabled = true; try { const r = await api('/api/games/crash/start', 'POST', { wager: d.wager, bucket: d.bucket }); $('#msg').textContent = ''; refresh(); begin(r); } catch (e) { toast(e.message, true); btn.disabled = false; }
  });
}

// ---------------------------------------------------------------- baccarat: dealt one card at a time
EXT.baccarat = () => { const hv = (cs, total) => `<div class="hand">${cs.map((c, i) => pcard(c, i, '')).join('')}${total != null ? `<em>${total}</em>` : ''}</div>`, tot = cs => cs.reduce((a, c) => a + (c > 9 ? 0 : c), 0) % 10;
  return { stage: `<div class="bacc felt"><div><small>${t('Player')}</small><div id="bp">${hv([], null)}</div></div><div><small>${t('Banker')}</small><div id="bb">${hv([], null)}</div></div></div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div>`,
    fields: segField('side', 'Bet on', [['player', 'Player'], ['banker', 'Banker'], ['tie', 'Tie']], 'player'), note: t('Ties push player and banker bets. Cards are dealt one by one; Turbo or Instant speed it up.'), speed: true,
    async pre(r) { const P = r.detail.player, B = r.detail.banker, sp_ = [], sb = []; $('#gout').innerHTML = '&nbsp;'; $('#bp').innerHTML = hv([], null); $('#bb').innerHTML = hv([], null);
      for (const [w, i] of [['p', 0], ['b', 0], ['p', 1], ['b', 1], ['p', 2], ['b', 2]]) { const src = w === 'p' ? P : B, dst = w === 'p' ? sp_ : sb; if (src[i] == null) continue; dst.push(src[i]); if (SPEED !== 'instant') sfx.card();
        $('#bp').innerHTML = hv(sp_, tot(sp_)); $('#bb').innerHTML = hv(sb, tot(sb)); const k = (w === 'p' ? $('#bp') : $('#bb')).querySelectorAll('.pcard'); k[k.length - 1].classList.add('deal'); await sleepSp(i === 2 ? 1300 : 950); if (!$('#bp')) return; } },
    show(r) { $('#bp').innerHTML = hv(r.detail.player, r.detail.pt); $('#bb').innerHTML = hv(r.detail.banker, r.detail.bt); const o = $('#gout'); o.textContent = t({ player: 'Player wins', banker: 'Banker wins', tie: 'Tie' }[r.detail.outcome]); o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); r.payout ? sfx.win() : sfx.lose(); } }; };
