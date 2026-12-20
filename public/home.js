// ===================== home page: every game in one place, with a hover animation on each card =====================
const HOME = [['Games', ['dice', 'limbo', 'crash', 'plinko', 'keno', 'mines', 'flip', 'wheel', 'hilo', 'diamonds', 'tower'], 'Original'], ['Casino', ['roulette', 'sweet', 'blackjack', 'baccarat'], null], ['Rewards', ['cases', 'boxes'], 'Reward']];
const KIND = { roulette: 'Table', sweet: 'Slot', blackjack: 'Table', baccarat: 'Table' };
const HUE = { dice: ['#5b7cff', '#1a2584'], limbo: ['#ffb02e', '#a1410a'], crash: ['#ff4f7a', '#5a0f55'], plinko: ['#8a5cff', '#2a1170'], keno: ['#2fc4a0', '#0d4a5e'], mines: ['#ff6a3d', '#5c1a12'],
  flip: ['#f2c84a', '#7a4a08'], wheel: ['#e4527a', '#3b1560'], sweet: ['#ff7ac0', '#7a1fa8'], hilo: ['#3d8bff', '#0c2a66'], diamonds: ['#22d3ee', '#12306a'], tower: ['#a3e635', '#14532d'], roulette: ['#d83a4a', '#3a0a14'], blackjack: ['#2e9d6a', '#0c3a2c'], baccarat: ['#3a7bd5', '#102a5c'], cases: ['#7c5cff', '#2a1a6e'], boxes: ['#ff9a3c', '#6a2a0c'] };

async function home() {
  swDefs();
  const card = (k, tag) => `<button type="button" class="gcard tilt g-${k}" data-go="${k}" style="--c1:${HUE[k][0]};--c2:${HUE[k][1]}"><span class="gshine"></span><span class="gstage">${GART[k]()}</span><b>${t(NAME[k])}</b><small>${t(tag)}</small></button>`;
  $('#view').innerHTML = `<section class="home">
    <div class="hero card"><div class="hmsg"><small>${t('Welcome back')}</small><h2>${esc(me.username)}</h2></div>
      <div class="hbtn">${me.wallet.cash === 0 ? `<button type="button" class="go" data-go="boxes">${t('Open welcome boxes')}</button>` : ''}<button type="button" class="alt" id="hchat">${icon('chat', 16)}<span>${t('Open chat')}</span></button></div></div>
    ${HOME.map(([g, ks, tag]) => `<div class="hsec"><h3>${t(g)}</h3><div class="gcards">${ks.filter(k => !isOff(k)).map(k => card(k, tag || KIND[k])).join('')}</div></div>`).join('')}</section>`;
  $('#hchat').onclick = () => chatOpen(true); homeLoop();
}
// counters inside two of the cards (limbo climbs to 1000x, crash multiplier follows the rocket); stops by itself when the home page is gone
let _hl = 0;
function homeLoop() { const id = ++_hl; const L = () => { if (id !== _hl || !document.querySelector('.home')) return; requestAnimationFrame(L);
    const now = performance.now() / 1000, ln = document.querySelector('[data-cnt]'), cx = document.querySelector('[data-crx]');
    if (ln) { const p = (now % 4.6) / 3.4, v = p >= 1 ? 1000 : Math.exp(Math.log(1000) * Math.pow(p, 1.7)); ln.textContent = v.toFixed(2) + '×'; ln.classList.toggle('top', p >= 1); const bar = ln.parentElement.querySelector('.lbar i'); if (bar) bar.style.width = (Math.log(v) / Math.log(1000) * 100) + '%'; }
    if (cx) { const p = (now % 2.6) / 2.6; cx.textContent = Math.exp(2.2 * Math.pow(p, 1.4)).toFixed(2) + '×'; } }; requestAnimationFrame(L); }

// ===================== chat drawer (collapsible; polls every few seconds while the tab is visible) =====================
const CH = { open: false, msgs: [], last: 0, seen: 0, timer: null };
try { CH.open = localStorage.getItem('fa_chat') === '1'; } catch (e) {}
const chatBtn = () => `<button type="button" class="icon chbtn" id="chbtn" aria-label="${esc(t('Chat'))}">${icon('chat', 19)}<i class="dot" id="chdot" hidden></i></button>`;
const chatPanel = () => `<aside id="chat" class="chat${CH.open ? ' open' : ''}" aria-label="${esc(t('Chat'))}"><header><b>${icon('chat', 16)} ${t('Chat')}</b><button type="button" class="icon" id="chx" aria-label="${esc(t('Close'))}">${icon('x', 16)}</button></header>
  <div class="chl" id="chl"></div><form class="chf" id="chf" autocomplete="off"><input name="text" maxlength="200" placeholder="${esc(t('Type a message...'))}"><button class="go" aria-label="${esc(t('Send'))}">${icon('send', 16)}</button></form></aside>`;
function chatOpen(v) { CH.open = v; try { localStorage.setItem('fa_chat', v ? '1' : '0'); } catch (e) {} const c = $('#chat'); if (c) c.classList.toggle('open', v); document.body.classList.toggle('chat-on', v); if (v) { CH.seen = CH.last; chatDot(); const l = $('#chl'); l && (l.scrollTop = l.scrollHeight); const i = $('#chf input'); i && matchMedia('(min-width:900px)').matches && i.focus(); } }
function chatDot() { const d = $('#chdot'); if (d) d.hidden = CH.open || !CH.msgs.some(m => m.id > CH.seen && m.user !== (me && me.username)); }
function chatDraw() { const l = $('#chl'); if (!l) return; const stick = l.scrollTop + l.clientHeight >= l.scrollHeight - 40;
  l.innerHTML = CH.msgs.length ? CH.msgs.map(m => `<div class="cm${me && m.user === me.username ? ' me' : ''}"><span class="av">${esc(m.user[0] || '?').toUpperCase()}</span><div><b>${esc(m.user)}</b><span class="ct">${new Date(m.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><p>${esc(m.text)}</p></div></div>`).join('') : `<p class="sub">${t('No messages yet. Say hi.')}</p>`;
  if (stick || CH.open && CH.seen === CH.last) l.scrollTop = l.scrollHeight; chatDot(); }
async function chatPoll() {
  if (!me || document.hidden || !$('#chat')) return;
  try { const r = await api('/api/chat?after=' + CH.last);
    if (r.last < CH.last) { CH.msgs = []; CH.last = 0; return chatPoll(); } // the server restarted: start over
    if (r.messages.length) { CH.msgs = CH.msgs.concat(r.messages).slice(-80); CH.last = r.last; if (CH.open) CH.seen = CH.last; chatDraw(); } } catch (e) {}
}
function chatBind() {
  document.body.classList.toggle('chat-on', CH.open); chatDraw();
  $('#chbtn').onclick = () => chatOpen(!CH.open); $('#chx').onclick = () => chatOpen(false);
  $('#chf').onsubmit = async e => { e.preventDefault(); const i = e.target.elements.text, text = i.value.trim(); if (!text) return; i.value = '';
    try { await api('/api/chat', 'POST', { text }); await chatPoll(); } catch (x) { toast(x.message, true); i.value = text; } };
  if (!CH.timer) CH.timer = setInterval(chatPoll, 4000); chatPoll();
}
