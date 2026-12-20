// ===================== cases: list -> case page with a spinning reel (1 to 4 at once), Fast, Demo spin and the full contents with odds =====================
const tierOf = v => v >= 100000 ? 'god' : v >= 30000 ? 'leg' : v >= 10000 ? 'epic' : v >= 3000 ? 'rare' : v >= 1000 ? 'unc' : 'com';
const CW = 150, REEL_N = 62, REEL_WIN = 52; // cell width, cells per strip, index of the winning cell
const cell = (x, win) => `<div class="rc2 tr-${tierOf(x.v)}${win ? ' wincell' : ''}" style="width:${CW}px"><span class="ring"></span>${item(x.k, 88)}</div>`;

// click any item to inspect its 4K render: it leans toward the cursor, the wheel zooms, click toggles a 2x zoom
function inspectItem(k, name, value) { const m = document.createElement('div'); m.className = 'modal insp', src = `/items/4k/${k}.webp`;
  m.innerHTML = `<div class="mbox ibox"><button type="button" class="icon mx" aria-label="${esc(t('Close'))}">${icon('x', 18)}</button><div class="istage" id="ist"><img id="iimg" src="${src}" alt="${esc(name)}" draggable="false"></div><div class="icap"><b>${esc(name)}</b>${value ? `<span class="vp">${value}</span>` : ''}<small>${t('Move the mouse to rotate · scroll or click to zoom · 4K render')}</small></div></div>`;
  document.body.appendChild(m); const st = m.querySelector('#ist'), im = m.querySelector('#iimg'); let z = 1, rx = 0, ry = 0; im.onerror = () => { im.onerror = null; im.src = itemUrl(k); };
  const apply = () => { im.style.transform = `perspective(1400px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${z})`; };
  st.addEventListener('pointermove', e => { const r = st.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; ry = x * 26; rx = -y * 20; if (z > 1) im.style.transformOrigin = `${(x + .5) * 100}% ${(y + .5) * 100}%`; apply(); });
  st.addEventListener('pointerleave', () => { rx = ry = 0; apply(); }); st.addEventListener('wheel', e => { e.preventDefault(); z = Math.min(3, Math.max(1, z - e.deltaY * .002)); apply(); }, { passive: false }); st.addEventListener('click', () => { z = z > 1 ? 1 : 2; apply(); });
  const close = () => { m.remove(); document.removeEventListener('keydown', onk); }, onk = e => e.key === 'Escape' && close(); document.addEventListener('keydown', onk); m.querySelector('.mx').onclick = close; m.onclick = e => { if (e.target === m) close(); }; }
async function cases() {
  const list = await api('/api/cases'); let busy = false, fast = false, count = 1, view = 'list';
  const top = c => c.items.reduce((a, b) => b.v > a.v ? b : a);
  const listView = () => { view = 'list'; $('#view').innerHTML = `<section class="game"><div class="cgrid">${list.map(c => { const t0 = top(c); return `<button type="button" class="ccard card tilt" data-c="${c.i}"><div class="cfeat tr-${tierOf(t0.v)}"><span class="ring big"></span>${item(t0.k, 120)}</div><h3>${esc(c.name)}</h3><small>${t('Official cases')}</small><span class="vp">${money(c.price)}</span></button>`; }).join('')}</div>
    <p class="note">${t('Case price = (sum of item value × odds) ÷ 0.98, so every case returns 98%. Item values are approximate retail or market prices.')}</p></section>`;
    app.querySelectorAll('[data-c]').forEach(b => b.onclick = () => caseView(+b.dataset.c)); };

  function caseView(ci) { view = 'case'; const c = list.find(x => x.i === ci), sorted = c.items.slice().sort((a, b) => b.v - a.v);
    $('#view').innerHTML = `<section class="cpage"><div class="ctop"><button type="button" class="alt" id="cback">${icon('back', 16)} ${t('Go back')}</button><div class="ctitle"><b>${esc(c.name)}</b><small>${t('Official cases')}</small></div><div class="cright"><button type="button" class="alt" id="csnd">${icon(MUTE ? 'mute' : 'volume', 16)} <span>${t(MUTE ? 'Sound off' : 'Sound on')}</span></button><button type="button" class="alt" id="cfair">${icon('shield', 16)} ${t('Fairness')}</button></div></div>
      <div class="reels" id="reels"></div>
      <div class="cctl"><div class="cnt" id="cnt">${[1, 2, 3, 4].map(n => `<button type="button" data-n="${n}" class="${n === count ? 'on' : ''}">${n}</button>`).join('')}</div><button type="button" class="alt ${fast ? 'on' : ''}" id="cfast">${icon('bolt', 16)} ${t('Fast')}</button>
        <button type="button" class="go big" id="copen"></button><button type="button" class="alt" id="cdemo">${icon('refresh', 16)} ${t('Demo spin')}</button></div>
      <div id="cres"></div><h3 class="center">${t('Case contains')}</h3>
      <div class="ccont">${sorted.map(x => `<div class="cc tr-${tierOf(x.v)}"><span class="pct">${(x.p * 100).toFixed(x.p < .01 ? 2 : 1)}%</span><div class="cci"><span class="ring"></span>${item(x.k, 96)}</div><b>${esc(x.n)}</b><span class="vp">${money(x.v)}</span></div>`).join('')}</div></section>`;
    app.querySelectorAll('.cc').forEach((el, i) => { el.style.cursor = 'zoom-in'; el.onclick = () => inspectItem(sorted[i].k, sorted[i].n, money(sorted[i].v)); });
    const pool = []; c.items.forEach(i => { const w = Math.max(1, Math.round(Math.sqrt(i.p * 400))); for (let k = 0; k < w; k++) pool.push(i); });
    const rnd = () => pool[rint(pool.length)], cells = () => Array.from({ length: REEL_N }, () => rnd());
    const idle = () => { $('#reels').innerHTML = Array.from({ length: count }, () => `<div class="reelview"><div class="rmark"></div><div class="rstrip" style="transform:translateX(${-(REEL_WIN * CW + CW / 2 - ($('#reels').offsetWidth || 900) / 2)}px)">${cells().map((x, i) => cell(x, false)).join('')}</div></div>`).join(''); };
    const label = () => { const b = $('#copen'); if (b) { b.innerHTML = busy ? t('Opening...') : t('Open for {a}', { a: money(c.price * count) }); b.disabled = busy; } $('#cdemo').disabled = busy; app.querySelectorAll('#cnt button').forEach(x => x.disabled = busy); };
    idle(); label();
    $('#cback').onclick = () => { if (!busy) listView(); }; $('#cfair').onclick = () => go('fair'); $('#csnd').onclick = () => { $('#snd') && $('#snd').click(); $('#csnd').innerHTML = `${icon(MUTE ? 'mute' : 'volume', 16)} <span>${t(MUTE ? 'Sound off' : 'Sound on')}</span>`; };
    $('#cfast').onclick = e => { fast = !fast; e.currentTarget.classList.toggle('on', fast); };
    app.querySelectorAll('#cnt button').forEach(b => b.onclick = () => { if (busy) return; count = +b.dataset.n; app.querySelectorAll('#cnt button').forEach(x => x.classList.toggle('on', x === b)); idle(); label(); $('#cres').innerHTML = ''; });
    const demoPick = () => { let r = Math.random(), s = 0; for (const x of c.items) { s += x.p; if (r < s) return { demo: true, wager: c.price, payout: x.v, detail: { key: x.k, item: x.n, value: x.v } }; } const x = c.items[0]; return { demo: true, wager: c.price, payout: x.v, detail: { key: x.k, item: x.n, value: x.v } }; };
    async function run(demo) {
      if (busy) return; busy = true; label(); $('#cres').innerHTML = ''; const results = [];
      try { if (demo) for (let i = 0; i < count; i++) results.push(demoPick()); else for (let i = 0; i < count; i++) { try { results.push(await api('/api/games/cases', 'POST', { case: ci, bucket: MODE })); } catch (e) { if (!results.length) throw e; toast(e.message, true); break; } }
        const reels = $('#reels'), vw = reels.offsetWidth || 900; reels.innerHTML = results.map((r, k) => { const strip = cells(); strip[REEL_WIN] = c.items.find(x => x.k === r.detail.key); return `<div class="reelview" data-k="${k}"><div class="rmark"></div><div class="rstrip" data-strip>${strip.map((x, i) => cell(x, i === REEL_WIN)).join('')}</div></div>`; }).join('');
        const dur = fast ? 1900 : 6200, strips = [...reels.querySelectorAll('[data-strip]')]; strips.forEach(s => { s.style.transform = 'translateX(0)'; }); void reels.offsetWidth; sfx.whoosh(fast ? .8 : 1.6);
        strips.forEach(s => { const jitter = (Math.random() - .5) * CW * .6, endX = -(REEL_WIN * CW + CW / 2 - vw / 2 + jitter); s.style.transition = `transform ${dur + rint(500)}ms cubic-bezier(.08,.55,.1,1)`; s.style.transform = `translateX(${endX}px)`; });
        let lastI = -1; const t0 = performance.now(), tick = () => { if (!strips[0].isConnected) return; try { const mx = new DOMMatrix(getComputedStyle(strips[0]).transform).m41, i = Math.floor((-mx + vw / 2) / CW); if (i !== lastI) { lastI = i; sfx.tick(i); } } catch (e) {} if (performance.now() - t0 < dur + 700) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
        await new Promise(res => setTimeout(res, dur + 650)); if (!$('#reels')) return; strips.forEach(s => s.querySelector('.wincell').classList.add('hit'));
        const won = results.reduce((a, r) => a + r.payout, 0), spent = results.reduce((a, r) => a + r.wager, 0), net = won - spent;
        $('#cres').innerHTML = `<div class="cwin"><div class="cwl">${results.map(r => `<div class="cw tr-${tierOf(r.detail.value)}" data-k="${r.detail.key}" data-n="${esc(r.detail.item)}" data-v="${money(r.payout)}" style="cursor:zoom-in"><div class="cwi spin3d"><span class="ring"></span>${item(r.detail.key, 84)}</div><b>${esc(r.detail.item)}</b><span class="vp">${money(r.payout)}</span></div>`).join('')}</div>
          <div class="cwt"><div>${demo ? `<span class="demo">${t('Demo spin: nothing was charged or paid')}</span>` : ''}<span class="sub" style="text-align:left">${t('You got')}</span><b class="rval" style="color:${net >= 0 ? 'var(--win)' : 'var(--lose)'}">${money(won)}</b><span class="sub" style="text-align:left">${t('bet {a}', { a: money(spent) })} · ${t('net')} ${money(net)}</span></div></div></div>`;
        app.querySelectorAll('.cw').forEach(el => el.onclick = () => inspectItem(el.dataset.k, el.dataset.n, el.dataset.v));
        if (!demo) { won >= spent ? (sfx.win(won >= spent * 5), won >= spent * 3 && burst(won >= spent * 10 ? 24 : 14)) : sfx.lose(); refresh(); }
      } catch (e) { toast(e.message, true); } busy = false; label(); }
    $('#copen').onclick = () => run(false); $('#cdemo').onclick = () => run(true);
  }
  listView();
}
