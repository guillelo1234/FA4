const app = $('#app'); let me, tab = 'dice', MODE = 'cash', ITEMS = {}, authMode = 'login', bnKey = '';
try { MODE = localStorage.getItem('fa_mode') === 'demo' ? 'demo' : 'cash'; tab = localStorage.getItem('fa_tab') || 'home'; } catch (e) {}
const q = new URLSearchParams(location.search);
const GROUPS = [['', ['home']], ['Games', ['dice', 'limbo', 'crash', 'plinko', 'keno', 'mines', 'flip', 'wheel', 'hilo', 'diamonds', 'tower']], ['Casino', ['roulette', 'sweet', 'blackjack', 'baccarat']], ['Rewards', ['boxes', 'cases']]];
const NAME = { home: 'Home', hilo: 'Hi-Lo', diamonds: 'Diamonds', tower: 'Dragon Tower', roulette: 'Roulette', sweet: 'Sweet Cascade', dice: 'Dice', limbo: 'Limbo', crash: 'Crash', plinko: 'Plinko', keno: 'Keno', mines: 'Mines', flip: 'Coin flip', wheel: 'Wheel', blackjack: 'Blackjack', baccarat: 'Baccarat', boxes: 'Welcome box', cases: 'Cases', account: 'Account', history: 'History', fair: 'Provably fair' };
if (!(tab in NAME)) tab = 'home';
const PLAY = new Set([...GROUPS[1][1], ...GROUPS[2][1], 'cases']);

// ---------- dropdown + global click handling (attached once) ----------
document.addEventListener('click', e => {
  const dd = e.target.closest('[data-dd]');
  document.querySelectorAll('.umenu.open').forEach(m => { if (!dd || m !== dd.nextElementSibling) m.classList.remove('open'); });
  if (dd) { dd.nextElementSibling.classList.toggle('open'); return; }
  const g = e.target.closest('[data-lang],[data-mode],[data-go],[data-t],#mb,#scrim,#out,#refill');
  if (!g) return;
  if (g.dataset.lang) return setLang(g.dataset.lang);
  if (g.dataset.mode) return setMode(g.dataset.mode);
  if (g.dataset.go || g.dataset.t) return go(g.dataset.go || g.dataset.t);
  if (g.id === 'mb' || g.id === 'scrim') return $('#side').classList.toggle('open'), $('#scrim').classList.toggle('on');
  if (g.id === 'out') return api('/api/auth/logout', 'POST').then(() => { me = null; CH.msgs = []; CH.last = 0; CH.seen = 0; authView('login'); });
  if (g.id === 'refill') return refill();
});

async function boot() {
  if (q.get('verify')) { try { await api('/api/auth/verify', 'POST', { token: q.get('verify') }); toast('Email verified. You can log in now.'); } catch (e) { toast(e.message, true); } history.replaceState(null, '', '/'); }
  if (q.get('reset')) return resetView(q.get('reset'));
  try { me = await api('/api/me'); await start(); } catch (e) { authView(); }
}
async function start() { try { ITEMS = await api('/api/items'); } catch (e) {} shell(); show(); }
const langMenu = () => `<div class="dd"><button type="button" class="icon lang" data-dd aria-label="${esc(t('Language'))}">${icon('globe', 18)}<span>${LANG.toUpperCase()}</span></button><div class="umenu">${Object.entries(LANGS).map(([k, v]) => `<button type="button" data-lang="${k}" class="${k === LANG ? 'on' : ''}"><span>${v}</span>${k === LANG ? icon('check', 16) : ''}</button>`).join('')}</div></div>`;
function setLang(k) { setLanguage(k); me ? (shell(), show()) : authView(authMode); }
function setMode(m) { MODE = m; try { localStorage.setItem('fa_mode', m); } catch (e) {} bnKey = ''; shell(); show(); }
function go(k) { tab = k; try { localStorage.setItem('fa_tab', k); } catch (e) {} show(); }

// ---------- auth ----------
function authView(mode = 'login') {
  authMode = mode; document.documentElement.lang = LANG; document.body.dataset.theme = 'cash';
  const f = {
    login: `<h2>${t('Log in')}</h2><form id="f"><label>${t('Email or username')}<input name="identifier" required autocomplete="username"></label><label>${t('Password')}<input name="password" type="password" required autocomplete="current-password"></label><label class="chk"><input type="checkbox" name="remember"> ${t('Remember me')}</label><button class="go full">${t('Log in')}</button></form><a class="alt full" href="/api/auth/google">${t('Continue with Google')}</a>`,
    register: `<h2>${t('Create account')}</h2><form id="f"><label>${t('Username')}<input name="username" required minlength="3" maxlength="20" autocomplete="username"></label><label>${t('Email')}<input name="email" type="email" required autocomplete="email"></label><label>${t('Password')}<input name="password" type="password" required minlength="10" autocomplete="new-password"></label><label>${t('Confirm password')}<input name="confirm" type="password" required autocomplete="new-password"></label><label class="chk"><input type="checkbox" name="terms" value="1"> ${t('I accept the terms and conditions')}</label><label class="chk"><input type="checkbox" name="privacy" value="1"> ${t('I accept the privacy policy')}</label><p class="sub">${t('Every new account starts with a demo balance so you can practice for free.')}</p><button class="go full">${t('Create account')}</button></form>`,
    forgot: `<h2>${t('Reset password')}</h2><form id="f"><label>${t('Email')}<input name="email" type="email" required></label><button class="go full">${t('Send reset link')}</button></form>`
  }[mode];
  app.innerHTML = `<div class="auth"><div class="auth-top"><div class="brand">${LOGO}<span>Femboy Adventure</span></div>${langMenu()}</div><div class="card authcard">${f}<div class="authlinks">${[['login', 'Log in'], ['register', 'Register'], ['forgot', 'Forgot password']].filter(([k]) => k !== mode).map(([k, l]) => `<button type="button" class="link" data-m="${k}">${t(l)}</button>`).join('')}</div></div></div>`;
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => authView(b.dataset.m));
  bind('#f', async d => {
    if (mode === 'login') { await api('/api/auth/login', 'POST', { ...d, remember: !!d.remember }); me = await api('/api/me'); start(); }
    else if (mode === 'register') { const r = await api('/api/auth/register', 'POST', { ...d, terms: !!d.terms, privacy: !!d.privacy }); toast(r.message); authView('login'); }
    else { const r = await api('/api/auth/forgot', 'POST', d); toast(r.message); }
  });
}
function resetView(token) {
  app.innerHTML = `<div class="auth"><div class="auth-top"><div class="brand">${LOGO}<span>Femboy Adventure</span></div>${langMenu()}</div><div class="card authcard"><h2>${t('Choose a new password')}</h2><form id="f"><label>${t('New password')}<input name="password" type="password" required></label><label>${t('Confirm password')}<input name="confirm" type="password" required></label><button class="go full">${t('Change password')}</button></form></div></div>`;
  bind('#f', async d => { await api('/api/auth/reset', 'POST', { ...d, token }); history.replaceState(null, '', '/'); toast('Password changed. Log in again.'); authView(); });
}

// ---------- shell: left menu, balance switch, language, user ----------
function shell() {
  document.documentElement.lang = LANG; document.body.dataset.theme = MODE;
  const ini = esc((me.username || '?')[0]).toUpperCase();
  app.innerHTML = `<div class="shell"><aside class="side" id="side"><div class="brand">${LOGO}<span>Femboy Adventure</span></div><nav class="menu">${GROUPS.map(([g, ks]) => `${g ? `<div class="grp">${t(g)}</div>` : ''}${ks.filter(k => !isOff(k)).map(k => `<button type="button" data-t="${k}" class="nv${k === tab ? ' on' : ''}">${icon(k)}<span>${t(NAME[k])}</span></button>`).join('')}`).join('')}</nav></aside>
  <div class="main"><header class="top"><button type="button" class="icon" id="mb" aria-label="Menu">${icon('menu', 20)}</button><h1 id="ptitle"></h1>
    <div class="tools"><div class="seg" role="group" aria-label="${esc(t('Balance'))}">${[['cash', 'Real'], ['demo', 'Demo']].map(([k, l]) => `<button type="button" data-mode="${k}" class="${k === MODE ? 'on' : ''}"><small>${t(l)}</small><b data-bal="${k}">${money(me.wallet[k])}</b></button>`).join('')}</div>
      <button type="button" class="ghost" id="refill" ${MODE === 'demo' ? '' : 'hidden'}>${icon('refresh', 16)}<span>${t('Refill demo')}</span></button>
      ${chatBtn()}${langMenu()}<button type="button" class="icon" id="snd" aria-label="${esc(t('Sound'))}">${icon(MUTE ? 'mute' : 'volume', 18)}</button>
      <div class="dd"><button type="button" class="avatar" data-dd aria-label="${esc(t('Account'))}"><span>${ini}</span></button><div class="umenu"><div class="uhead"><b>${esc(me.username)}</b><small>${esc(me.email)}</small></div>${[['account', 'user'], ['history', 'history'], ['fair', 'shield']].map(([k, i]) => `<button type="button" data-t="${k}">${icon(i, 17)}<span>${t(NAME[k])}</span></button>`).join('')}<button type="button" id="out" class="lo">${icon('logout', 17)}<span>${t('Log out')}</span></button></div></div>
    </div></header><div id="banner"></div><div id="view"></div><div id="livehost"></div></div></div><div id="scrim"></div>${chatPanel()}`;
  $('#snd').onclick = e => { MUTE = !MUTE; try { localStorage.setItem('fa_mute', MUTE ? '1' : '0'); } catch (x) {} e.currentTarget.innerHTML = icon(MUTE ? 'mute' : 'volume', 18); }; chatBind();
}
// games switched off on the server (see DISABLED_GAMES): hidden from the menu and the home page
const isOff = k => !!(me && me.disabled && me.disabled.includes(k));
async function show() {
  if (!$('#view')) return; if (isOff(tab)) { tab = 'home'; try { localStorage.setItem('fa_tab', 'home'); } catch (e) {} }
  $('#ptitle').textContent = t(NAME[tab]); document.title = `${t(NAME[tab])} · Femboy Adventure`;
  app.querySelectorAll('.nv').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); bnKey = ''; banner(); window.scrollTo(0, 0);
  const view = { home, hilo, tower, roulette, sweet, crash, boxes, dice, history: hist, fair, account, mines, blackjack, cases, plinko, keno }[tab] || (() => play(tab));
  try { await view(); } catch (e) { if (e.status === 401) { me = null; authView(); } else toast(e.message, true); }
  liveMount();
}
function banner() {
  const b = $('#banner'); if (!b || !me) return; const key = `${MODE}|${tab}|${me.wallet.cash === 0}|${LANG}`; if (key === bnKey) return; bnKey = key;
  if (MODE === 'demo') b.innerHTML = `<div class="bn demo">${t('Demo mode: you are playing with play money. Nothing here is real and it cannot be withdrawn.')}</div>`;
  else if (PLAY.has(tab) && me.wallet.cash === 0) b.innerHTML = `<div class="bn"><span>${t('Your real balance is $0.00. Open your welcome boxes for free rewards, or switch to demo to practice.')}</span><button type="button" class="alt" data-go="boxes">${t('Welcome box')}</button><button type="button" class="alt" data-mode="demo">${t('Use demo')}</button></div>`;
  else b.innerHTML = '';
}
async function refresh() {
  const old = me && me.wallet; try { me = await api('/api/me'); } catch (e) { return; }
  app.querySelectorAll('[data-bal]').forEach(el => { const k = el.dataset.bal; el.textContent = money(me.wallet[k]); if (old && old[k] !== me.wallet[k]) { const p = el.closest('button'); p.classList.remove('up', 'down'); void p.offsetWidth; p.classList.add(me.wallet[k] > old[k] ? 'up' : 'down'); } });
  banner();
}
async function refill() { try { const r = await api('/api/demo/refill', 'POST'); toast(r.added ? t('Demo balance refilled to {a}', { a: money(r.demo) }) : t('Your demo balance is already full')); refresh(); } catch (e) { toast(e.message, true); } }

// ---------- account, history, provably fair ----------
const CATL = { starter_box: 'Welcome box', game_wager: 'Bets', game_payout: 'Payouts', demo_grant: 'Demo starting balance', demo_refill: 'Demo refill', admin_credit: 'Admin credit', admin_deduction: 'Admin deduction' };
async function hist(page = 0, cat = '') {
  const rows = await api(`/api/transactions?page=${page}&category=${cat}`);
  $('#view').innerHTML = `<section class="game"><div class="ghead"><h2>${t('History')}</h2><label class="inl">${t('Type')}<select id="cat">${['', ...Object.keys(CATL)].map(c => `<option value="${c}" ${c === cat ? 'selected' : ''}>${c ? t(CATL[c]) : t('All')}</option>`).join('')}</select></label></div><div class="card">${table([['ID', r => r.id], ['Date', r => when(r.created)], ['Type', r => esc(t(CATL[r.category] || r.category))], ['Balance', r => r.bucket === 'cash' ? t('Real') : t('Demo')], ['Amount', r => `<span class="${r.amount < 0 ? 'neg' : 'pos'}">${money(r.amount)}</span>`], ['Status', r => esc(t(r.status))]], rows)}<div class="row end"><button class="alt" id="pv" ${page ? '' : 'disabled'}>${t('Previous')}</button><button class="alt" id="nx" ${rows.length < 20 ? 'disabled' : ''}>${t('Next')}</button></div></div></section>`;
  $('#cat').onchange = e => hist(0, e.target.value); $('#pv').onclick = () => hist(page - 1, cat); $('#nx').onclick = () => hist(page + 1, cat);
}
async function fair() {
  const f = await api('/api/fair');
  $('#view').innerHTML = `<section class="game"><div class="ghead"><h2>${t('Provably fair')}</h2></div><div class="card"><p class="sub">${t('Active server seed hash (SHA-256)')}</p><p class="mono">${f.server_seed_hash}</p><p>${t('Client seed')}: <b>${esc(f.client_seed)}</b> · ${t('Next nonce')}: <b>${f.nonce}</b></p>
  <form id="f" class="row"><input name="client_seed" placeholder="${esc(t('New client seed (optional)'))}" style="flex:1"><button class="go">${t('Rotate seeds')}</button></form><p class="note">${t('Rotating reveals your current server seed so you can check every roll made with it. Changing the client seed also rotates the server seed.')}</p></div>
  <div class="card"><h3>${t('Previous seeds')}</h3>${table([['Server seed', r => `<span class="mono">${r.server_seed}</span>`], ['Client seed', r => esc(r.client_seed)], ['Rolls', r => r.nonce]], f.previous)}</div>
  <div class="card"><h3>${t('Verify a roll')}</h3><form id="v" class="vgrid"><label>${t('Server seed')}<input name="s" required></label><label>${t('Client seed')}<input name="c" required></label><label>${t('Nonce')}<input name="n" value="0" required></label><button class="go">${t('Verify')}</button></form><p class="mono" id="vo"></p></div></section>`;
  bind('#f', async d => { await api('/api/fair/rotate', 'POST', d); toast('Seeds rotated'); fair(); });
  bind('#v', async d => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(d.s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); const sig = hx(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${d.c}:${d.n}`)));
    const h = hx(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(d.s))); $('#vo').innerHTML = `${t('Server seed hash')}: ${h}<br>HMAC-SHA256: ${sig}<br>${t('Dice roll')}: ${(Math.floor(parseInt(sig.slice(0, 8), 16) / 4294967296 * 10000) / 100).toFixed(2)}`; });
}
async function account() {
  const s = await api('/api/sessions');
  $('#view').innerHTML = `<section class="game"><div class="ghead"><h2>${t('Account')}</h2></div><div class="card"><div class="stats">${stat('Username', 'au', esc(me.username))}${stat('Email', 'ae', esc(me.email))}${stat('Wallet', 'aw', esc(me.wallet.id))}</div><h3>${t('Active sessions')}</h3>${table([['Started', r => when(r.created)], ['IP', r => esc(r.ip)], ['Device', r => esc((r.ua || '').slice(0, 50))], ['', r => r.current ? t('This device') : `<button class="alt" data-s="${r.id}">${t('End')}</button>`]], s)}</div>
  <div class="card"><h3>${t('Responsible gaming')}</h3><form id="f" class="vgrid"><label>${t('Take a break for (hours)')}<input name="break_hours" type="number" min="1" max="8760" placeholder="24"></label><label>${t('Daily real-money wager limit ($, empty to remove)')}<input name="wager_limit" value="${me.rg.wager_limit ? (me.rg.wager_limit / 100).toFixed(2) : ''}"></label><button class="go">${t('Save')}</button></form><p class="note">${me.rg.break_until > Date.now() ? t('Break active until {d}', { d: when(me.rg.break_until) }) : t('No break active.')} ${t('A break cannot be shortened once set. The wager limit applies to your real balance only.')}</p></div></section>`;
  app.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { await api('/api/sessions/' + b.dataset.s, 'DELETE'); account(); });
  bind('#f', async d => { await api('/api/rg', 'POST', { break_hours: d.break_hours || undefined, wager_limit: d.wager_limit }); toast('Saved'); me = await api('/api/me'); account(); });
}
boot();
