// ===================== Stake-style originals: Hi-Lo, Dragon Tower, Roulette, Diamonds =====================
const loadN = (k, d) => { try { return localStorage.getItem('fa_' + k) || d; } catch (e) { return d; } };
const saveN = (k, v) => { try { localStorage.setItem('fa_' + k, v); } catch (e) {} };
const isRed = s => s === 1 || s === 2;

// ---------------------------------------------------------------- Hi-Lo
async function hilo() {
  let g = await api('/api/games/hilo/current'), busy = false, last = null, wv = '1.00';
  const big = (c, cls = '') => `<div class="bigcard ${isRed(c[1]) ? 'red' : ''} ${cls}"><b>${RK[c[0]]}</b><i>${SUITS[c[1]]}</i><em>${SUITS[c[1]]}</em></div>`;
  const mini = c => `<div class="mini ${isRed(c[1]) ? 'red' : ''}"><b>${RK[c[0]]}</b><i>${SUITS[c[1]]}</i></div>`;
  function paint() {
    const live = !!g, cur = g ? g.card : last && last.card, hist = g ? g.hist : last ? last.hist : [], mult = g ? g.mult : 1;
    const opt = (d, label) => { const o = g && g[d]; return `<button type="button" class="hlb ${d}" data-d="${d}" ${!o || busy ? 'disabled' : ''}><span>${t(label)}</span>${o ? `<b>${(o.p * 100).toFixed(1)}%</b><i>${o.mult.toFixed(2)}×</i>` : `<b>-</b>`}</button>`; };
    $('#view').innerHTML = gshell('Hi-Lo', { stage: `<div class="felt hlbox"><div class="hltrail">${hist.map(mini).join('')}</div><div class="hlmain">${cur ? big(cur, 'flip3d') : '<div class="bigcard back"></div>'}</div><div class="hlstat"><span>${t('Multiplier')}</span><b>${mult.toFixed(2)}×</b></div></div><div class="out sm" id="gout" style="color:${last ? last.col : ''}">${last ? last.msg : '&nbsp;'}</div>`,
      panel: live ? `<div class="hlbtns">${opt('hi', 'Higher or same')}${opt('lo', 'Lower or same')}</div><button type="button" class="alt full" id="hskip" ${busy || !g.canSkip ? 'disabled' : ''}>${t('Skip card')}</button>
        <button type="button" class="go full cash" id="hcash" ${busy || !g.guesses ? 'disabled' : ''}>${t('Cash out')} <b>${g.guesses ? money(Math.floor(g.wager * g.mult)) : ''}</b></button>
        <div class="minfo one"><div><span>${t('Profit if you cash out now')}</span><b>${money(g.guesses ? Math.floor(g.wager * g.mult) - g.wager : 0)}</b><i>${g.mult.toFixed(2)}×</i></div></div>` : `${wagerField('Bet amount', wv)}<button class="go full" id="hgo">${t('Bet')}</button>`,
      note: t('Guess if the next card is higher or lower. A tie counts as a win. Ace is low, King is high. Every correct guess multiplies your prize; cash out any time. Skipping a card is free.') });
    if (!live) bind('#f', async d => { wv = d.wager; g = await api('/api/games/hilo/start', 'POST', { wager: d.wager, bucket: d.bucket }); last = null; refresh(); sfx.card(); paint(); });
    else { app.querySelectorAll('.hlb').forEach(b => b.onclick = () => act('guess', { dir: b.dataset.d })); $('#hskip').onclick = () => act('skip'); $('#hcash').onclick = () => act('cashout'); }
  }
  async function act(a, body) { if (busy) return; busy = true; paint();
    try { const r = await api('/api/games/hilo/' + a, 'POST', body || {});
      if (r.done) { const w = r.wager; last = { card: r.card, hist: r.hist }; g = null; if (r.lost) { last.msg = t('Wrong! The card was {c}.', { c: RK[r.card[0]] + SUITS[r.card[1]] }); last.col = 'var(--lose)'; sfx.lose(); } else { last.msg = t('You won {a}', { a: money(r.payout) }); last.col = 'var(--win)'; sfx.win(r.mult >= 3); if (r.payout >= w * 3) burst(); } refresh(); }
      else { g = r; a === 'guess' ? sfx.gem() : sfx.card(); } } catch (e) { toast(e.message, true); }
    busy = false; paint(); }
  paint();
}

// ---------------------------------------------------------------- Dragon Tower
const EGG3 = s => `<svg viewBox="0 0 64 64" width="${s}" height="${s}" aria-hidden="true"><defs><radialGradient id="egA" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#fff2d6"/><stop offset=".55" stop-color="#e8c28a"/><stop offset="1" stop-color="#8a5a2a"/></radialGradient></defs><path d="M32 6 C46 6 55 28 55 40 C55 52 45 59 32 59 C19 59 9 52 9 40 C9 28 18 6 32 6Z" fill="url(#egA)"/><path d="M16 36 L24 30 L28 38 L36 28 L42 36 L49 30" stroke="#5a3418" stroke-width="2.6" fill="none" stroke-linejoin="round"/><path d="M26 40 l4 10 4 -10" fill="#ff6a30" opacity=".9"/><ellipse cx="24" cy="22" rx="5" ry="8" fill="#fff" opacity=".35" transform="rotate(-18 24 22)"/></svg>`;
async function tower() {
  const gi = await api('/api/game-info'), RTP = gi.rtp.tower, TWD = { easy: [4, 1], medium: [3, 1], hard: [2, 1], expert: [3, 2], master: [4, 3] }, ROWS = 9;
  let g = await api('/api/games/tower/current'), end = null, busy = false, diff = g ? g.diff : loadN('tdiff', 'medium'), wv = '1.00';
  const mult = (d, k) => RTP / Math.pow((TWD[d][0] - TWD[d][1]) / TWD[d][0], k), live = () => !!g && !end;
  function paint() {
    const d = end ? end.diff : g ? g.diff : diff, [n] = TWD[d], cur = end ? end.row : g ? g.row : 0, picks = (end || g || { picks: [] }).picks, lay = end ? end.layout : null, can = live() && !busy;
    const rows = []; for (let r = ROWS - 1; r >= 0; r--) { const tiles = Array.from({ length: n }, (_, c) => { const picked = r < picks.length && picks[r] === c, bad = lay && lay[r].includes(c), isCur = r === cur && live(), open = picked || (lay && (r <= cur || bad)); const cls = `${picked ? ' picked' : ''}${bad ? ' bad' : ' gem'}${open || lay ? ' open' : ''}${isCur ? ' cur' : ''}${r > cur && !lay ? ' far' : ''}${end && end.lost && r === cur && picked ? ' boomhit' : ''}`;
        return `<button type="button" class="tt${cls}" data-c="${c}" ${isCur && can ? '' : 'disabled'}><span class="mf"><i class="mfr"></i><i class="mbk">${bad ? EGG3(34) : GEM3(34)}</i></span></button>`; });
      rows.push(`<div class="trow${r === cur && live() ? ' now' : ''}${r < cur ? ' done' : ''}" style="--n:${n}"><span class="tm">${mult(d, r + 1).toFixed(2)}×</span><div class="tiles">${tiles.join('')}</div></div>`); }
    const k = end ? end.row : g ? g.row : 0, curM = k ? mult(d, k) : 1, nxt = k < ROWS ? mult(d, k + 1) : null, w = g ? g.wager : cents(wv) || 100;
    $('#view').innerHTML = gshell('Dragon Tower', { stage: `<div class="tower3d">${rows.join('')}</div><div class="out sm" id="gout" style="color:${end ? (end.payout ? 'var(--win)' : 'var(--lose)') : ''}">${end ? (end.payout ? t('You won {a}', { a: money(end.payout) }) : t('Dragon egg! You lost.')) : '&nbsp;'}</div>`,
      panel: `${segField('difficulty', 'Difficulty', Object.keys(TWD).map(x => [x, x[0].toUpperCase() + x.slice(1)]), diff)}${wagerField('Bet amount', wv)}${live() ? `<button type="button" class="go full cash" id="tcash" ${busy || !k ? 'disabled' : ''}>${t('Cash out')} <b>${k ? money(Math.floor(w * curM)) : ''}</b></button>` : `<button class="go full" id="tgo" ${busy ? 'disabled' : ''}>${t('Bet')}</button>`}
        <div class="minfo"><div><span>${t('Current profit')}</span><b>${money(live() && k ? Math.floor(w * curM) - w : 0)}</b><i>${curM.toFixed(2)}×</i></div><div class="msep"></div><div><span>${t('Profit on the next tile')}</span><b>${nxt ? money(Math.floor(w * nxt) - w) : '-'}</b><i>${nxt ? nxt.toFixed(2) + '×' : '-'}</i></div></div>`,
      note: t('Climb 9 floors. Pick one tile per floor: gems are safe, dragon eggs end the game. Harder levels hide more eggs and pay much more. Cash out any time.') });
    const f = $('#f'); f.elements.wager.value = wv; f.elements.wager.disabled = live(); app.querySelectorAll('[data-seg=difficulty] button').forEach(b => b.disabled = live());
    f.addEventListener('input', e => { if (e.target.name === 'difficulty') { diff = e.target.value; saveN('tdiff', diff); wv = f.elements.wager.value; paint(); } else if (e.target.name === 'wager') { wv = e.target.value; } });
    if (!live()) bind('#f', async d => { wv = d.wager; busy = true; end = null; try { g = await api('/api/games/tower/start', 'POST', { wager: d.wager, bucket: d.bucket, difficulty: diff }); refresh(); sfx.tick(2); } catch (e) { toast(e.message, true); } busy = false; paint(); });
    else { app.querySelectorAll('.tt.cur').forEach(b => b.onclick = () => pick(+b.dataset.c)); const c = $('#tcash'); c && (c.onclick = cash); }
  }
  async function pick(c) { if (busy || !live()) return; busy = true; paint();
    try { const r = await api('/api/games/tower/pick', 'POST', { col: c });
      if (r.done) { end = r; g = null; r.lost ? (sfx.boom(), shake($('.stage'))) : (sfx.win(true), burst()); refresh(); } else { g = r; sfx.gem(); } } catch (e) { toast(e.message, true); }
    busy = false; paint(); }
  async function cash() { if (busy) return; busy = true; paint(); try { const r = await api('/api/games/tower/cashout', 'POST'); end = r; g = null; sfx.win(r.mult >= 3); if (r.mult >= 3) burst(); refresh(); } catch (e) { toast(e.message, true); } busy = false; paint(); }
  paint();
}

// ---------------------------------------------------------------- Roulette (European, one zero)
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RRED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]), rcol = n => n === 0 ? 'green' : RRED.has(n) ? 'red' : 'black';
const RSETS = { red: n => RRED.has(n), black: n => n > 0 && !RRED.has(n), odd: n => n > 0 && n % 2 === 1, even: n => n > 0 && n % 2 === 0, low: n => n >= 1 && n <= 18, high: n => n >= 19, dozen: (n, v) => n > 0 && Math.ceil(n / 12) === v, col: (n, v) => n > 0 && n % 3 === v % 3, n: (n, v) => n === v };
const RCOUNT = { n: 1, red: 18, black: 18, odd: 18, even: 18, low: 18, high: 18, dozen: 12, col: 12 };
function wheelSvg() { const step = 360 / 37, P = (r, a) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)];
  const seg = WHEEL_ORDER.map((n, i) => { const a0 = i * step, a1 = (i + 1) * step, [x0, y0] = P(92, a0), [x1, y1] = P(92, a1), [x2, y2] = P(66, a1), [x3, y3] = P(66, a0), [tx, ty] = P(79, a0 + step / 2);
    return `<path d="M${x0.toFixed(2)} ${y0.toFixed(2)} A92 92 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} A66 66 0 0 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z" fill="${{ red: '#c8283a', black: '#181c24', green: '#1f9d55' }[rcol(n)]}" stroke="#d9b55f" stroke-width=".6"/><text x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" fill="#fff" font-size="7" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate(${(a0 + step / 2).toFixed(2)} ${tx.toFixed(2)} ${ty.toFixed(2)})" font-family="system-ui,sans-serif">${n}</text>`; }).join('');
  return `<svg viewBox="0 0 200 200" class="rwheel" aria-hidden="true"><defs><radialGradient id="rwHub" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#e8d9a8"/><stop offset="1" stop-color="#6a5320"/></radialGradient></defs><circle cx="100" cy="100" r="99" fill="#3a2410"/><circle cx="100" cy="100" r="96" fill="#5a3a1c" stroke="#d9b55f" stroke-width="1"/><g id="rwg" style="transform-origin:100px 100px">${seg}<circle cx="100" cy="100" r="62" fill="#1d1710" stroke="#d9b55f" stroke-width="1"/><circle cx="100" cy="100" r="22" fill="url(#rwHub)"/><path d="M100 78 V122 M78 100 H122" stroke="#8a6a24" stroke-width="3"/></g><g id="rball" style="transform-origin:100px 100px"><circle cx="100" cy="11" r="4.2" fill="#fff" stroke="#bbb" stroke-width=".6"/></g><path d="M96 0 H104 L100 8Z" fill="#ff5470"/></svg>`; }
async function roulette() {
  const gi = await api('/api/game-info'), RTP = gi.rtp.roulette, CHIPS = [10, 100, 500, 2500, 10000]; let chip = +loadN('rchip', 100), bets = new Map(), stackH = [], busy = false, rot = 0, spinsLog = [];
  const key = (t_, v) => t_ + ':' + (v == null ? '' : v), total = () => [...bets.values()].reduce((a, b) => a + b.a, 0);
  const cell = (cls, t_, v, label) => `<button type="button" class="rc ${cls}" data-bt="${t_}" data-bv="${v == null ? '' : v}" title="${(RTP * 37 / RCOUNT[t_]).toFixed(2)}×">${label}<i class="chipb" hidden></i></button>`;
  const nums = [3, 2, 1].flatMap(r => Array.from({ length: 12 }, (_, c) => { const n = c * 3 + r; return cell('rn ' + rcol(n), 'n', n, n); })).join('');
  $('#view').innerHTML = gshell('Roulette', { head: speedBar(),
    stage: `<div class="rtop"><div class="rwrap">${wheelSvg()}</div><div class="rres"><div class="out" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div><div class="rlog" id="rlog"></div></div></div>
      <div class="rtable"><button type="button" class="rc rn green rz" data-bt="n" data-bv="0" title="${(RTP * 37).toFixed(2)}×">0<i class="chipb" hidden></i></button><div class="rnums">${nums}</div>
        <div class="rcols">${[3, 2, 1].map(c => cell('rx', 'col', c, '2:1')).join('')}</div><div class="rdoz">${[1, 2, 3].map(d => cell('rx', 'dozen', d, t(['1st 12', '2nd 12', '3rd 12'][d - 1]))).join('')}</div>
        <div class="rout">${cell('rx', 'low', null, '1-18')}${cell('rx', 'even', null, t('Even'))}${cell('rx rd', 'red', null, t('Red'))}${cell('rx bk', 'black', null, t('Black'))}${cell('rx', 'odd', null, t('Odd'))}${cell('rx', 'high', null, '19-36')}</div></div>`,
    panel: `<div class="fld"><label class="chiplbl">${t('Chip value')}</label><div class="chipsel">${CHIPS.map(c => `<button type="button" data-chip="${c}" class="ch c${c} ${c === chip ? 'on' : ''}">${c < 100 ? '0.' + c : c / 100}</button>`).join('')}</div></div>
      <div class="two"><button type="button" class="alt" id="rundo">${t('Undo')}</button><button type="button" class="alt" id="rclear">${t('Clear')}</button></div><button type="button" class="alt full" id="rdouble">${t('Double all bets')}</button>
      <div class="minfo one"><div><span>${t('Total bet')}</span><b id="rtot">$0.00</b></div></div><input type="hidden" name="bucket" value="${MODE}"><button class="go full" id="rspin" disabled>${t('Spin')}</button><div class="sub" id="msg"></div>`,
    note: t('European roulette (one zero). Click the table to place chips; click again to add more. Every bet pays {r}% on average: a number pays {n}× and red/black/odd/even/low/high pay {o}×.', { r: (RTP * 100).toFixed(0), n: (RTP * 37).toFixed(2), o: (RTP * 37 / 18).toFixed(2) }) });
  bindSpeed();
  const draw = () => { app.querySelectorAll('.rc').forEach(b => { const k = key(b.dataset.bt, b.dataset.bv === '' ? null : +b.dataset.bv), x = bets.get(k), c = b.querySelector('.chipb'); b.classList.toggle('has', !!x); if (x) { c.hidden = false; c.textContent = x.a >= 100 ? (x.a / 100).toString().replace(/\.0+$/, '') : '.' + x.a; } else c.hidden = true; });
    $('#rtot').textContent = money(total()); $('#rspin').disabled = busy || !bets.size; $('#rundo').disabled = busy || !stackH.length; $('#rclear').disabled = busy || !bets.size; $('#rdouble').disabled = busy || !bets.size; };
  const add = (t_, v, a) => { const k = key(t_, v), x = bets.get(k); bets.set(k, { t: t_, v, a: (x ? x.a : 0) + a }); stackH.push([k, a]); };
  app.querySelectorAll('.rc').forEach(b => { b.onclick = () => { if (busy) return; add(b.dataset.bt, b.dataset.bv === '' ? null : +b.dataset.bv, chip); sfx.tick(5); draw(); }; b.oncontextmenu = e => { e.preventDefault(); if (busy) return; const k = key(b.dataset.bt, b.dataset.bv === '' ? null : +b.dataset.bv); bets.delete(k); stackH = stackH.filter(s => s[0] !== k); draw(); }; });
  app.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { chip = +b.dataset.chip; saveN('rchip', chip); app.querySelectorAll('[data-chip]').forEach(x => x.classList.toggle('on', x === b)); });
  $('#rundo').onclick = () => { const s = stackH.pop(); if (!s) return; const x = bets.get(s[0]); x.a -= s[1]; if (x.a <= 0) bets.delete(s[0]); draw(); };
  $('#rclear').onclick = () => { bets.clear(); stackH = []; draw(); }; $('#rdouble').onclick = () => { [...bets.values()].forEach(x => { stackH.push([key(x.t, x.v), x.a]); x.a *= 2; }); draw(); };
  const logDraw = () => { $('#rlog').innerHTML = spinsLog.slice(0, 12).map(n => `<span class="rb ${rcol(n)}">${n}</span>`).join(''); };
  async function spin() { if (busy || !bets.size) return; busy = true; draw();
    try { const list = [...bets.values()].map(x => ({ t: x.t, v: x.v, a: x.a })), r = await api('/api/games/roulette', 'POST', { bets: list, bucket: MODE }), n = r.detail.number, idx = WHEEL_ORDER.indexOf(n), step = 360 / 37;
      const wg = $('#rwg'), ball = $('#rball'), ms = SPEED === 'instant' || noMotion() ? 0 : sp(4800); rot = (Math.floor(rot / 360) + (ms ? 5 : 0)) * 360 - (idx * step + step / 2) + 360; rot = Math.round(rot * 100) / 100;
      if (ms) { sfx.whoosh(2.5); wg.style.transition = `transform ${ms}ms cubic-bezier(.12,.6,.12,1)`; wg.style.transform = `rotate(${rot}deg)`; ball.style.transition = 'none'; ball.style.transform = 'rotate(0deg)'; void ball.getBoundingClientRect(); ball.style.transition = `transform ${ms * .9}ms cubic-bezier(.2,.6,.2,1)`; ball.style.transform = `rotate(${-1800 - 40}deg)`;
        let t0 = performance.now(), last = -1; const tk = () => { const el = performance.now() - t0; if (!wg.isConnected || el > ms) return; const k = Math.floor(el / 140); if (k !== last) { last = k; sfx.tick(k); } requestAnimationFrame(tk); }; tk(); await new Promise(res => setTimeout(res, ms + 150)); }
      else { wg.style.transition = 'none'; wg.style.transform = `rotate(${rot}deg)`; }
      if (!$('#rwg')) return; app.querySelectorAll('.rc.win').forEach(b => b.classList.remove('win')); spinsLog.unshift(n); logDraw();
      app.querySelectorAll('.rc').forEach(b => { const tt = b.dataset.bt, v = b.dataset.bv === '' ? null : +b.dataset.bv; if (RSETS[tt](n, v) && (tt !== 'n' || v === n)) b.classList.add('win'); });
      const o = $('#gout'); o.innerHTML = `<span class="rb big ${rcol(n)}">${n}</span>`; $('#gsub').textContent = r.payout ? t('You won {a}', { a: money(r.payout) }) + ' · ' + t('bet {a}', { a: money(r.wager) }) : t('No win') + ' · ' + t('bet {a}', { a: money(r.wager) });
      $('#gsub').style.color = r.payout >= r.wager ? 'var(--win)' : 'var(--lose)'; r.payout ? sfx.win(r.payout >= r.wager * 5) : sfx.lose(); if (r.payout >= r.wager * 10) burst(); refresh();
    } catch (e) { toast(e.message, true); } busy = false; draw(); }
  $('#rspin').onclick = spin; $('#f').addEventListener('submit', e => { e.preventDefault(); spin(); }); draw();
}

// ---------------------------------------------------------------- Diamonds: five gems, seven colours, the pattern is the prize (works with the generic play() runner, so Manual / Auto come for free)
const GEMCOL = [['#ff9aa0', '#e11d48', '#7a0a26'], ['#9bffb4', '#22c55e', '#0b6a30'], ['#a8d4ff', '#3b82f6', '#1a3f94'], ['#e3b8ff', '#a855f7', '#4c1a8c'], ['#fff3a0', '#facc15', '#9a6f00'], ['#a8fbff', '#22d3ee', '#0b6a82'], ['#ffffff', '#cbd5e1', '#5f6b7e']];
const gem5 = (c, s = 74) => `<svg viewBox="0 0 64 64" width="${s}" height="${s}" style="--g1:${GEMCOL[c][0]};--g2:${GEMCOL[c][1]};--g3:${GEMCOL[c][2]}" aria-hidden="true"><path d="M12 24 L22 10 H42 L52 24Z" fill="var(--g1)"/><path d="M12 24 H52 L32 56Z" fill="var(--g2)"/><path d="M12 24 L22 24 L32 56Z" fill="var(--g1)" opacity=".7"/><path d="M52 24 L42 24 L32 56Z" fill="var(--g3)" opacity=".85"/><path d="M22 10 L26 24 L32 10 L38 24 L42 10 M26 24 L32 56 L38 24" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.3" stroke-linejoin="round"/><path d="M24 14 L28 22" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/></svg>`;
const DIA_NAMES = ['Five of a kind', 'Four of a kind', 'Full house', 'Three of a kind', 'Two pairs'];
EXT.diamonds = () => { const gi = window.GI, pay = gi ? gi.diamonds : [50, 5, 4, 3, 2];
  return { speed: true, auto: true,
    stage: `<div class="dgems" id="dg">${Array.from({ length: 5 }, () => '<div class="dslot"></div>').join('')}</div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div><div class="sub" id="atot"></div>
      <div class="dpay">${pay.map((m, i) => `<div class="dp" data-k="${i}"><span>${t(DIA_NAMES[i])}</span><b>${m}×</b></div>`).join('')}<div class="dp zero"><span>${t('One pair or nothing')}</span><b>0×</b></div></div>`,
    fields: '', note: t('Five gems, seven colours. Matching colours win: the more of a kind, the more it pays. One pair does not pay.'),
    async pre(r) { const slots = app.querySelectorAll('.dslot'); app.querySelectorAll('.dp').forEach(x => x.classList.remove('hit')); slots.forEach(s => s.innerHTML = ''); const gems = r.detail.gems;
      for (let i = 0; i < 5; i++) { slots[i].innerHTML = gem5(gems[i]); if (SPEED !== 'instant') { slots[i].classList.remove('pop'); void slots[i].offsetWidth; slots[i].classList.add('pop'); sfx.tick(i); await sleepSp(260); } if (!$('#dg')) return; } },
    show(r) { const k = r.detail.combo; if (k >= 0) { const e = app.querySelector(`.dp[data-k="${k}"]`); e && e.classList.add('hit'); const cnt = {}; r.detail.gems.forEach(x => cnt[x] = (cnt[x] || 0) + 1); app.querySelectorAll('.dslot').forEach((s, i) => s.classList.toggle('match', cnt[r.detail.gems[i]] > 1)); }
      const o = $('#gout'); o.textContent = k >= 0 ? `${t(DIA_NAMES[k])} · ${r.detail.mult.toFixed(2)}×` : t('No win'); o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); r.payout ? sfx.win(r.detail.mult >= 5) : sfx.lose(); if (r.detail.mult >= 10) burst(); } }; };
