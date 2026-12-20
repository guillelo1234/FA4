try { if (!localStorage.getItem('fa_migrated')) { Object.keys(localStorage).filter(k => k.startsWith('cv_')).forEach(k => { localStorage.setItem('fa_' + k.slice(3), localStorage.getItem(k)); localStorage.removeItem(k); }); localStorage.setItem('fa_migrated', '1'); } } catch (e) {} // keys were renamed cv_ -> fa_ (Casa Verde -> Femboy Adventure)
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T_ = s => (typeof tr === 'function' ? tr(s) : s); // translation hook (i18n.js is only loaded on the player site)
const money = c => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const when = t => t ? new Date(t).toLocaleString(typeof LANG !== 'undefined' ? LANG : undefined) : '-';
let tt; const toast = (m, err) => { const t = $('#toast'); t.textContent = T_(m); t.className = err ? 'err' : ''; t.style.display = 'block'; clearTimeout(tt); tt = setTimeout(() => t.style.display = 'none', 3500); };
async function api(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status }); return j;
}
const form = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v]));
const bind = (sel, fn) => { const f = $(sel); f && f.addEventListener('submit', async e => { e.preventDefault(); try { await fn(form(f), f); } catch (x) { toast(x.message, true); } }); };
const table = (cols, rows) => `<div class="wide"><table><tr>${cols.map(c => `<th>${esc(T_(c[0]))}</th>`).join('')}</tr>${rows.map(r => `<tr>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('') || `<tr><td>${esc(T_('No records'))}</td></tr>`}</table></div>`;
const hx = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
