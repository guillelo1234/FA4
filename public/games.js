// ===================== shared helpers =====================
let MUTE = false, AC, lastSnd = 0; try { MUTE = localStorage.getItem('fa_mute') === '1'; } catch (e) {}
function snd(f, d) { if (MUTE) return; const n = performance.now(); if (n - lastSnd < 35) return; lastSnd = n; try { AC = AC || new AudioContext(); const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; g.gain.value = .05; o.connect(g); g.connect(AC.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + d); o.stop(AC.currentTime + d); } catch (e) {} }
const SPEEDS = { normal: 1, turbo: .3, instant: 0 };
let SPEED = 'normal'; try { SPEED = localStorage.getItem('fa_speed') || 'normal'; } catch (e) {} if (!(SPEED in SPEEDS)) SPEED = 'normal';
const sp = ms => ms * SPEEDS[SPEED];
const sleepSp = ms => SPEED === 'instant' ? Promise.resolve() : new Promise(r => setTimeout(r, sp(ms)));
const speedBar = () => `<div class="speed" role="group" aria-label="${esc(t('Speed'))}">${[['normal', 'Normal'], ['turbo', 'Turbo'], ['instant', 'Instant']].map(([k, l]) => `<button type="button" class="${k === SPEED ? 'on' : ''}" data-sp="${k}">${t(l)}</button>`).join('')}</div>`;
function bindSpeed() { app.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { SPEED = b.dataset.sp; try { localStorage.setItem('fa_speed', SPEED); } catch (e) {} app.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); }); }
const cents = v => { const n = Math.round(parseFloat(v) * 100); return Number.isFinite(n) ? n : 0; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || a));
const qbRow = () => `<div class="qb">${[['min', 'Min'], ['half', '½'], ['dbl', '2×'], ['max', 'Max']].map(([k, l]) => `<button type="button" data-q="${k}">${t(l)}</button>`).join('')}</div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-q]'); if (b) { const f = b.closest('form'), inp = f && f.querySelector('[name=wager]'); if (!inp) return;
    const cur = cents(inp.value) || 100, bk = (f.querySelector('[name=bucket]') || {}).value || 'cash', bal = me ? me.wallet[bk] : 0;
    let v = { min: 1, half: Math.floor(cur / 2), dbl: cur * 2, max: bal }[b.dataset.q]; v = Math.max(1, Math.min(v, Math.max(bal, 1)));
    inp.value = (v / 100).toFixed(2); inp.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const s = e.target.closest('.segc button'); if (s) { const box = s.parentElement, inp = box.parentElement.querySelector(`input[name="${box.dataset.seg}"]`); box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === s)); if (inp) { inp.value = s.dataset.v; inp.dispatchEvent(new Event('input', { bubbles: true })); } }
});
const wagerField = (label = 'Bet amount', val = '1.00') => `<div class="fld"><label>${t(label)}<span class="inp"><i>$</i><input name="wager" value="${val}" inputmode="decimal" autocomplete="off" required></span></label>${qbRow()}</div><input type="hidden" name="bucket" value="${MODE}">`;
const field = (name, label, val, attrs = '') => `<div class="fld"><label>${t(label)}<span class="inp"><input name="${name}" value="${val}" autocomplete="off" ${attrs}></span></label></div>`;
const segField = (name, label, opts, val) => `<div class="fld"><label>${t(label)}</label><div class="segc" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === val ? 'on' : ''}">${t(l)}</button>`).join('')}</div><input type="hidden" name="${name}" value="${val}"></div>`;
const stat = (l, id, v = '') => `<div class="stat"><span>${t(l)}</span><b id="${id}">${v}</b></div>`;
const gshell = (title, { stage, panel, note = '', head = '' }) => `<section class="game"><div class="ghead"><h2>${t(title)}</h2>${head}</div><div class="gbody"><div class="stage card">${stage}</div><form class="panel card" id="f" autocomplete="off">${panel}</form></div>${note ? `<p class="note">${note}</p>` : ''}</section>`;
// ===== Manual / Auto: auto bets live in their own mode and only exist in games where they make sense =====
const AM = {}; try { Object.assign(AM, JSON.parse(localStorage.getItem('fa_modes') || '{}')); } catch (e) {}
const modeOf = g => AM[g] === 'auto' ? 'auto' : 'manual';
const modeBar = g => `<div class="mbar" data-modebar="${g}" role="tablist">${['manual', 'auto'].map(m => `<button type="button" role="tab" aria-selected="${modeOf(g) === m}" class="${modeOf(g) === m ? 'on' : ''}" data-m="${m}">${t(m === 'manual' ? 'Manual' : 'Auto')}</button>`).join('')}</div>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-modebar] button'); if (!b) return; const g = b.closest('[data-modebar]').dataset.modebar; if (modeOf(g) === b.dataset.m) return;
  AM[g] = b.dataset.m; try { localStorage.setItem('fa_modes', JSON.stringify(AM)); } catch (x) {} go(tab); });
const autoFields = (def = 10) => `${field('rounds', 'Number of bets (1 to 500)', def, 'type="number" min="1" max="500"')}<div class="two">${field('onwin', 'On win: raise bet by %', '0', 'inputmode="numeric"')}${field('onloss', 'On loss: raise bet by %', '0', 'inputmode="numeric"')}</div>`;
function autoNext(f, base, win, d) { const pct = +(win ? d.onwin : d.onloss) || 0, cur = cents(f.elements.wager.value) || base; let v = pct > 0 ? Math.max(1, Math.round(cur * (1 + pct / 100))) : base; // 0% = back to the starting bet
  const bal = me ? me.wallet[f.elements.bucket.value] : v; v = Math.min(v, Math.max(bal, 1)); f.elements.wager.value = (v / 100).toFixed(2); f.elements.wager.dispatchEvent(new Event('input', { bubbles: true })); }
const itemUrl = k => ITEMS[k] || `/items/${k}.svg`;
const item = (k, s = 56) => `<img class="item" src="${itemUrl(k)}" width="${s}" height="${s}" alt="" loading="lazy">`;
function burst(n = 14) { if (SPEED === 'instant' || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const host = document.createElement('div'), cols = ['#5ccf9f', '#d9b55f', '#6d8fb3', '#e4707b']; host.className = 'burst';
  for (let i = 0; i < n; i++) { const p = document.createElement('span'), a = Math.random() * 6.283, d = 90 + Math.random() * 170; p.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 60}px;background:${cols[i % cols.length]}`; host.appendChild(p); }
  document.body.appendChild(host); setTimeout(() => host.remove(), 1300); }
const flashEl = (el, win) => { if (!el) return; el.classList.remove('fw', 'fl'); void el.offsetWidth; el.classList.add(win ? 'fw' : 'fl'); };
const chips = (arr, f) => arr.map(x => `<span class="chip ${x.w ? 'w' : 'l'}">${f(x.v)}</span>`).join('');
const resultLine = r => `${r.payout ? t('Won {a}', { a: money(r.payout) }) : t('No win')} · ${t('bet {a}', { a: money(r.wager) })} · ${t('nonce')} ${r.nonce}`;

// ===================== simple games: limbo, crash, flip, wheel, slots, baccarat =====================
const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const WCOL = v => v === 0 ? '#202932' : v >= 5 ? '#e4707b' : v >= 3 ? '#d9b55f' : v >= 2 ? '#9cc97a' : v >= 1.6 ? '#7aa6a0' : '#6d8fb3';
const hand = (cards, total) => `<div class="hand">${cards.map(c => `<span class="pcard">${RK[c]}</span>`).join('')}${total != null ? `<em>${total}</em>` : ''}</div>`;
async function play(g) {
  const gi = g === 'wheel' || g === 'diamonds' ? await api('/api/game-info') : null; window.GI = gi;
  const lim = crash => ({ speed: true, auto: true,
    stage: `<div class="out" id="gout">1.00×</div><div class="sub" id="gsub">&nbsp;</div><div class="chips" id="rec"></div><div class="sub" id="atot"></div>`,
    fields: field('target', crash ? 'Auto cash out at' : 'Target multiplier', '2.00', 'inputmode="decimal"'),
    note: t(crash ? 'The server draws the crash point and you win if it passes your cash-out multiplier.' : 'You win if the result reaches your target.'),
    rec: [],
    pre: r => new Promise(res => { if (SPEED === 'instant') return res(); const o = $('#gout'), turbo = SPEED === 'turbo', end = r.detail.result; let x = 1; const iv = setInterval(() => { if (!o) { clearInterval(iv); return res(); } x = Math.min(end, turbo ? x * 1.4 + .3 : x * 1.08 + .02); o.textContent = x.toFixed(2) + '×'; if (x >= end) { clearInterval(iv); res(); } }, turbo ? 16 : 30); }),
    show(r, c) { const o = $('#gout'); o.textContent = r.detail.result.toFixed(2) + '×'; o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); $('#gsub').textContent = t(crash ? 'Cash out target {x}×' : 'Target {x}×', { x: r.detail.target });
      c.rec.unshift({ v: r.detail.result, w: r.payout > 0 }); c.rec.length = Math.min(c.rec.length, 14); $('#rec').innerHTML = chips(c.rec, v => v.toFixed(2) + '×'); } });
  const CFG = {
    limbo: () => lim(false),
    wheel: () => { const R = 98, seg = gi.wheel.map((v, i) => { const a0 = (i * 18 - 90) * Math.PI / 180, a1 = ((i + 1) * 18 - 90) * Math.PI / 180, am = (i * 18 + 9 - 90) * Math.PI / 180;
        return `<path d="M0 0 L${(R * Math.cos(a0)).toFixed(2)} ${(R * Math.sin(a0)).toFixed(2)} A${R} ${R} 0 0 1 ${(R * Math.cos(a1)).toFixed(2)} ${(R * Math.sin(a1)).toFixed(2)}Z" fill="${WCOL(v)}" stroke="#12171d" stroke-width="1.5"/><text x="${(78 * Math.cos(am)).toFixed(1)}" y="${(78 * Math.sin(am)).toFixed(1)}" transform="rotate(${i * 18 + 9} ${(78 * Math.cos(am)).toFixed(1)} ${(78 * Math.sin(am)).toFixed(1)})" text-anchor="middle" dominant-baseline="middle" font-size="8.5" font-weight="700" fill="${v ? '#0c1116' : '#5f6d7b'}">${v ? v + '×' : '0'}</text>`; }).join('');
      return { speed: true, auto: true, rot: 0, stage: `<div class="wheelwrap"><svg viewBox="-104 -112 208 216" class="wheelsvg"><g id="wh">${seg}</g><circle r="14" fill="#12171d" stroke="#2f3b47" stroke-width="2"/><path d="M-8 -108 L8 -108 L0 -94Z" fill="var(--accent)"/></svg></div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div>`, fields: '', note: t('20 equal segments.'),
        pre(r, c) { return new Promise(res => { const el = $('#wh'), s = r.detail.segment; const target = c.rot - (c.rot % 360) + (SPEED === 'instant' ? 0 : 1440) + (360 - (s * 18 + 9)); c.rot = target; el.style.transition = SPEED === 'instant' ? 'none' : `transform ${sp(2200)}ms cubic-bezier(.15,.7,.2,1)`; el.style.transform = `rotate(${target}deg)`; setTimeout(res, sp(2200)); }); },
        show(r) { const o = $('#gout'); o.textContent = r.detail.mult.toFixed(2) + '×'; o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); } }; },
    baccarat: () => ({ stage: `<div class="bacc"><div><small>${t('Player')}</small><div id="bp" class="hand"></div></div><div><small>${t('Banker')}</small><div id="bb" class="hand"></div></div></div><div class="out sm" id="gout">&nbsp;</div><div class="sub" id="gsub">&nbsp;</div>`,
      fields: segField('side', 'Bet on', [['player', 'Player'], ['banker', 'Banker'], ['tie', 'Tie']], 'player'), note: t('Ties push player and banker bets.'),
      show(r) { $('#bp').outerHTML = `<div id="bp">${hand(r.detail.player, r.detail.pt)}</div>`; $('#bb').outerHTML = `<div id="bb">${hand(r.detail.banker, r.detail.bt)}</div>`; const o = $('#gout'); o.textContent = t({ player: 'Player wins', banker: 'Banker wins', tie: 'Tie' }[r.detail.outcome]); o.style.color = r.payout ? 'var(--win)' : 'var(--lose)'; flashEl(o, r.payout > 0); } })
  };
  const c = (EXT[g] || CFG[g])(), title = NAME[g], isAuto = !!c.auto && modeOf(g) === 'auto';
  $('#view').innerHTML = gshell(title, { stage: c.stage, panel: `${c.auto ? modeBar(g) : ''}${wagerField()}${c.fields}${isAuto ? autoFields() : ''}<button class="go full" id="pgo">${t(isAuto ? 'Start autobet' : 'Play')}</button><div class="sub" id="msg"></div>${isAuto ? '<div class="sub" id="atot"></div>' : ''}`, note: c.note, head: c.speed ? speedBar() : '' });
  if (c.speed) bindSpeed();
  let running = false, stop = false, T;
  bind('#f', async d => {
    if (running) { stop = true; return; }
    const { rounds, onwin, onloss, ...body } = d, n = isAuto ? clamp(rounds, 1, 500) : 1, base = cents(d.wager); running = true; stop = false; T = { n: 0, w: 0, p: 0 }; const btn = $('#pgo'); if (isAuto) btn.textContent = t('Stop autobet');
    try {
      for (let i = 0; i < n && !stop; i++) {
        const r = await api('/api/games/' + g, 'POST', { ...body, wager: $('#f').elements.wager.value }); if (!$('#pgo')) return;
        if (c.pre) await c.pre(r, c); if (!$('#pgo')) return; c.show(r, c);
        $('#msg').textContent = resultLine(r); snd(r.payout ? 660 : 200, .2);
        if (isAuto) { T.n++; T.w += r.wager; T.p += r.payout; autoNext($('#f'), base, r.payout > 0, d); $('#atot').textContent = t('Round {i}/{n} · bet {w} · won {p} · net {x}', { i: T.n, n, w: money(T.w), p: money(T.p), x: money(T.p - T.w) }); }
        if (r.payout && r.payout >= r.wager * 5) burst();
        if (i < n - 1) await sleepSp(400);
      }
    } finally { running = false; const b = $('#pgo'); if (b) { b.textContent = t(isAuto ? 'Start autobet' : 'Play'); const wf = $('#f'); if (isAuto && wf) { wf.elements.wager.value = (base / 100).toFixed(2); } } refresh(); }
  });
}

// ===================== dice =====================
async function dice() {
  const gi = await api('/api/game-info'), RB = gi.dice_rtp_bp, AUTO = modeOf('dice') === 'auto'; let betC = 0, running = false, stop = false, T = { n: 0, w: 0, p: 0 }; const recent = [];
  $('#view').innerHTML = gshell('Dice', { head: speedBar(),
    stage: `<div class="out" id="roll" style="color:var(--dim)">0.00</div>
    <div class="dbar"><div class="dtrack"><div class="dfill"><div class="dlose" id="dl"></div><div class="dwin" id="dw"></div></div><div class="dmark" id="dm"><span id="dmv"></span></div></div>
    <input type="range" id="tg" class="dslider" min="0.01" max="99.9" step="0.01" value="50" aria-label="${esc(t('Target'))}">
    <div class="dscale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div></div>
    <div class="chips" id="rec"></div>
    <div class="stats">${stat('Multiplier', 'sm')}${stat('Win chance', 'sc')}${stat('Payout on win', 'sp')}</div>
    <div class="stats">${stat('Rolls', 'tr', '0')}${stat('Wagered', 'tw', '$0.00')}${stat('Net', 'tnn', '$0.00')}</div>`,
    panel: `${modeBar('dice')}${segField('dir', 'Direction', [['over', 'Roll over'], ['under', 'Roll under']], 'over')}${wagerField('Bet amount', '0.10')}${field('target', 'Target (0.01 to 99.9)', '50', 'type="number" min="0.01" max="99.9" step="0.01"')}${AUTO ? autoFields() : ''}<button class="go full" id="rollbtn">${t(AUTO ? 'Start autobet' : 'Roll')}</button><div class="sub" id="res"></div>`,
    note: t('RTP is set by the server (currently {r}%). Each roll uses your server seed hash, client seed and a nonce.', { r: (RB / 100).toFixed(2) }) });
  bindSpeed();
  const f = $('#f'), tg = $('#tg'), tn = f.elements.target, dir = () => f.elements.dir.value === 'over';
  const upd = () => { const over = dir(), t0 = +tg.value, o = over ? 9999 - Math.round(t0 * 100) : Math.round(t0 * 100), w = cents(f.elements.wager.value);
    $('#sm').textContent = (RB / o).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + '×'; $('#sc').textContent = (o / 100).toFixed(2) + '%'; $('#sp').textContent = money(Math.floor(w * RB / o));
    const lose = $('#dl'), win = $('#dw'); if (over) { lose.style.cssText = `left:0;width:${t0}%`; win.style.cssText = `left:${t0}%;width:${100 - t0}%`; } else { win.style.cssText = `left:0;width:${t0}%`; lose.style.cssText = `left:${t0}%;width:${100 - t0}%`; } };
  tg.addEventListener('input', () => { tn.value = tg.value; upd(); });
  f.addEventListener('input', e => { if (e.target === tn) { const v = Math.min(99.9, Math.max(.01, +tn.value || 50)); tg.value = v; } upd(); });
  upd();
  const spin = () => new Promise(res => { if (SPEED === 'instant') return res(); const el = $('#roll'), t0 = performance.now(), dur = sp(480); el.style.color = ''; const iv = setInterval(() => { if (!el.isConnected || performance.now() - t0 >= dur) { clearInterval(iv); res(); } else el.textContent = (Math.random() * 100).toFixed(2); }, 40); });
  const showTot = () => { $('#tr').textContent = T.n; $('#tw').textContent = money(T.w); const n = T.p - T.w; $('#tnn').textContent = money(n); $('#tnn').style.color = n >= 0 ? 'var(--win)' : 'var(--lose)'; };
  bind('#f', async d => {
    if (running) { stop = true; return; }
    const n = AUTO ? clamp(d.rounds, 1, 500) : 1, btn = $('#rollbtn'), base = cents(d.wager); running = true; stop = false; T = { n: 0, w: 0, p: 0 }; if (AUTO) btn.textContent = t('Stop autobet');
    try {
      for (let i = 0; i < n && !stop; i++) {
        const r = await (betC = cents($('#f').elements.wager.value), api('/api/games/dice', 'POST', { wager: $('#f').elements.wager.value, target: d.target, over: d.dir === 'over', bucket: d.bucket })); if (!$('#roll')) return;
        await spin(); if (!$('#roll')) return;
        const mk = $('#dm'); mk.style.transition = SPEED === 'instant' ? 'none' : SPEED === 'turbo' ? 'left .15s,opacity .1s' : ''; mk.style.left = r.roll + '%'; mk.className = 'dmark show ' + (r.win ? 'w' : 'l'); $('#dmv').textContent = r.roll.toFixed(2);
        const rl = $('#roll'); rl.textContent = r.roll.toFixed(2); rl.style.color = r.win ? 'var(--win)' : 'var(--lose)'; flashEl(rl, r.win);
        recent.unshift({ v: r.roll, w: r.win }); recent.length = Math.min(recent.length, 14); $('#rec').innerHTML = chips(recent, v => v.toFixed(2));
        $('#res').textContent = `${r.win ? t('Won {a}', { a: money(r.payout) }) : t('No win')} · ${t('nonce')} ${r.nonce}`;
        T.n++; T.w += (r.wager != null ? r.wager : betC); T.p += r.payout; showTot(); if (AUTO) autoNext($('#f'), base, r.win, d); snd(r.win ? 660 : 200, .2); if (r.win && r.payout >= cents(d.wager) * 5) burst();
        if (i < n - 1) await sleepSp(450);
      }
    } finally { running = false; const b = $('#rollbtn'); if (b) { b.textContent = t(AUTO ? 'Start autobet' : 'Roll'); if (AUTO) $('#f').elements.wager.value = (base / 100).toFixed(2); } refresh(); }
  });
}

