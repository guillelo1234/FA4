// Generates the 2.5D item artwork in public/items/*.svg  ->  node tools/make-items.js
// Everything is vector (gradients, soft shadows, specular highlights) so it stays tiny on Render's free tier.
// To use real images instead, drop <key>.webp / .png next to these files; they take priority automatically.
const fs = require('fs'), path = require('path'), out = path.join(__dirname, '..', 'public', 'items');
const lin = (id, a, b, c, d, st) => `<linearGradient id="${id}" x1="${a}" y1="${b}" x2="${c}" y2="${d}">${st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rad = (id, cx, cy, r, st) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
const SH = '<filter id="bl" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="3.2"/></filter>';
const shadow = (rx = 38, cy = 117) => `<ellipse cx="64" cy="${cy}" rx="${rx}" ry="6.5" fill="#000" opacity=".32" filter="url(#bl)"/>`;
const gloss = (d, o = .5) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img"><defs>${SH}${defs}</defs>${body}</svg>\n`;
const I = {};

I.pack = svg(lin('b', 0, 0, 1, 1, [[0, '#a66bff'], [.5, '#5b6dff'], [1, '#2a2f9e']]) + lin('s', 0, 0, 1, 0, [[0, '#fff'], [.5, '#c8cde0'], [1, '#8a90ad']]) + rad('e', .5, .4, .5, [[0, '#ffe38a'], [1, '#e0a020']]),
  shadow(30) + `<path d="M32 14 l4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 V20 H32Z" fill="url(#s)"/><rect x="32" y="18" width="64" height="88" rx="3" fill="url(#b)"/>
<path d="M32 106 h64 v4 l-4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4Z" fill="url(#s)"/>
<rect x="32" y="18" width="12" height="88" fill="#fff" opacity=".12"/><rect x="88" y="18" width="8" height="88" fill="#000" opacity=".2"/>
<circle cx="64" cy="58" r="22" fill="url(#e)"/><circle cx="64" cy="58" r="22" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><path d="M64 44 l4.4 9 9.8 1.4 -7.1 6.9 1.7 9.7 -8.8 -4.6 -8.8 4.6 1.7 -9.7 -7.1 -6.9 9.8 -1.4Z" fill="#fff" opacity=".92"/>
<rect x="42" y="88" width="44" height="6" rx="3" fill="#fff" opacity=".85"/>` + gloss('M36 20 h14 l-12 86 h-6Z', .22));

I.steam = svg(lin('c', 0, 0, 1, 1, [[0, '#2b4a78'], [.55, '#162b4b'], [1, '#0a1626']]) + lin('ed', 0, 0, 0, 1, [[0, '#0b1a30'], [1, '#050c18']]) + rad('lg', .4, .35, .65, [[0, '#7fc0ff'], [1, '#2467b5']]),
  shadow(42, 108) + `<g transform="rotate(-9 64 66)"><rect x="14" y="40" width="100" height="62" rx="8" fill="url(#ed)" transform="translate(2.5 5)"/><rect x="14" y="40" width="100" height="62" rx="8" fill="url(#c)"/><rect x="14.5" y="40.5" width="99" height="61" rx="7.5" fill="none" stroke="#9cc8ff" stroke-opacity=".35"/>
<circle cx="42" cy="70" r="17" fill="url(#lg)"/><circle cx="46" cy="66" r="6" fill="#0d2441"/><circle cx="37" cy="76" r="3.4" fill="#0d2441"/><path d="M40 70 l6 -4" stroke="#0d2441" stroke-width="3"/>
<rect x="66" y="58" width="38" height="5" rx="2.5" fill="#9cc8ff" opacity=".8"/><rect x="66" y="69" width="28" height="4" rx="2" fill="#9cc8ff" opacity=".45"/><rect x="20" y="90" width="50" height="4" rx="2" fill="#9cc8ff" opacity=".35"/>${gloss('M14 48 q0 -8 8 -8 H70 L42 102 H22 q-8 0 -8 -8Z', .09)}</g>`);

I.cup = svg(lin('b', 0, 0, 1, 0, [[0, '#7fd9c9'], [.35, '#37b39d'], [.8, '#1c7f6e'], [1, '#0f4f45']]) + lin('l', 0, 0, 1, 0, [[0, '#f4f7f8'], [.5, '#dfe5e8'], [1, '#aab4ba']]) + lin('h', 0, 0, 1, 0, [[0, '#26665b'], [1, '#12423a']]),
  shadow(30) + `<path d="M92 44 q22 -2 22 20 q0 22 -22 20" fill="none" stroke="url(#h)" stroke-width="7" stroke-linecap="round"/><path d="M30 38 H90 L82 108 Q81 115 74 115 H46 Q39 115 38 108Z" fill="url(#b)"/>
<ellipse cx="60" cy="38" rx="31" ry="6" fill="url(#l)"/><rect x="28" y="28" width="64" height="11" rx="5" fill="url(#l)"/><ellipse cx="60" cy="28.5" rx="32" ry="5.5" fill="#fff" opacity=".7"/>
<path d="M76 28 L84 8 q1 -3 4 -2" stroke="#e8eef0" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="44" y="62" width="32" height="14" rx="3" fill="#fff" opacity=".85"/>` + gloss('M36 44 h7 l-3 64 h-4Z', .35));

I.aj1 = svg(lin('so', 0, 0, 0, 1, [[0, '#ffffff'], [1, '#c9d1d8']]) + lin('up', 0, 0, 0, 1, [[0, '#ef3a4a'], [.6, '#b3162a'], [1, '#6e0c19']]) + lin('tb', 0, 0, 0, 1, [[0, '#fff'], [1, '#d7dde3']]) + lin('bk', 0, 0, 1, 1, [[0, '#33363c'], [1, '#101216']]),
  shadow(46, 112) + `<path d="M12 96 H116 Q118 96 118 99 V102 Q118 110 108 110 H22 Q12 110 12 101Z" fill="url(#so)"/><path d="M12 101 q0 9 10 9 H108 q10 0 10 -8 q-3 5 -12 5 H24 q-10 0 -12 -6Z" fill="#9aa4ac" opacity=".7"/>
<path d="M16 96 V72 Q16 63 26 60 L38 56 L46 34 V20 Q46 15 51 15 H70 Q76 15 77 21 L80 42 Q84 52 100 58 Q116 66 117 88 V96Z" fill="url(#up)"/>
<path d="M16 96 V80 Q30 84 40 78 L44 96Z" fill="url(#tb)"/><path d="M80 42 Q84 52 100 58 Q116 66 117 88 V96 H84 Q92 70 80 42Z" fill="url(#tb)"/>
<path d="M50 62 Q70 56 88 78 Q70 72 52 76Z" fill="url(#bk)"/><path d="M46 34 L54 52 M52 44 L66 56" stroke="#7a0c1a" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M48 22 h22 q5 0 5 6 H46Z" fill="#fff" opacity=".9"/>` + gloss('M52 18 h14 q4 0 5 4 H50Z', .5) + gloss('M20 74 Q22 66 30 63 L36 60 Q26 66 24 80Z', .3));

I.app = svg(lin('c', 0, 0, 1, 1, [[0, '#ffffff'], [.6, '#e3e7ec'], [1, '#aeb6c0']]) + lin('d', 0, 0, 0, 1, [[0, '#cfd5dc'], [1, '#8f98a3']]) + lin('bud', 0, 0, 1, 0, [[0, '#fff'], [1, '#c4cad2']]),
  shadow(32) + `<rect x="41" y="20" width="10" height="34" rx="5" fill="url(#bud)" transform="rotate(-10 46 40)"/><rect x="77" y="20" width="10" height="34" rx="5" fill="url(#bud)" transform="rotate(10 82 40)"/><ellipse cx="42" cy="20" rx="9" ry="10" fill="#fff" transform="rotate(-10 42 20)"/><ellipse cx="86" cy="20" rx="9" ry="10" fill="#fff" transform="rotate(10 86 20)"/>
<rect x="30" y="46" width="68" height="64" rx="24" fill="url(#d)" transform="translate(0 4)"/><rect x="30" y="46" width="68" height="64" rx="24" fill="url(#c)"/><path d="M30 76 H98" stroke="#aeb6c0" stroke-width="1.6" opacity=".8"/><circle cx="64" cy="94" r="4" fill="#42d392"/><circle cx="64" cy="94" r="8" fill="#42d392" opacity=".2"/>` + gloss('M40 56 q12 -8 30 -8 q-16 4 -26 20Z', .8));

I.w11 = svg(lin('s', 0, 0, 1, 0, [[0, '#3b3f48'], [.5, '#1b1d23'], [1, '#2c3038']]) + lin('c', 0, 0, 1, 1, [[0, '#4a4f59'], [1, '#0e0f13']]) + rad('f', .5, .4, .7, [[0, '#0a2540'], [1, '#02060c']]),
  shadow(30) + `<path d="M42 4 H86 L82 40 H46Z" fill="url(#s)"/><path d="M46 88 H82 L86 124 H42Z" fill="url(#s)"/><rect x="26" y="30" width="76" height="68" rx="20" fill="url(#c)"/><rect x="31" y="35" width="66" height="58" rx="16" fill="url(#f)"/>
<rect x="100" y="52" width="6" height="14" rx="3" fill="#b8bdc7"/><circle cx="64" cy="64" r="20" fill="none" stroke="#ff4b6b" stroke-width="4.5" stroke-dasharray="86 40" stroke-linecap="round" transform="rotate(-90 64 64)"/><circle cx="64" cy="64" r="12" fill="none" stroke="#9cf45a" stroke-width="4.5" stroke-dasharray="48 28" stroke-linecap="round" transform="rotate(-90 64 64)"/><circle cx="64" cy="64" r="5" fill="none" stroke="#4fd1ff" stroke-width="4" stroke-dasharray="18 14" stroke-linecap="round" transform="rotate(-90 64 64)"/>` + gloss('M34 40 q10 -3 26 -3 L40 92 q-6 -2 -6 -8Z', .13));

I.sw2 = svg(lin('r', 0, 0, 1, 0, [[0, '#ff7585'], [1, '#d6203a']]) + lin('l', 0, 0, 1, 0, [[0, '#59d6f2'], [1, '#1e8fd0']]) + lin('m', 0, 0, 0, 1, [[0, '#2d3138'], [1, '#14161a']]) + lin('sc', 0, 0, 1, 1, [[0, '#3b82f6'], [.5, '#8b5cf6'], [1, '#f472b6']]),
  shadow(48, 108) + `<rect x="6" y="28" width="22" height="74" rx="11" fill="url(#l)"/><rect x="100" y="28" width="22" height="74" rx="11" fill="url(#r)"/><rect x="24" y="30" width="80" height="70" rx="5" fill="url(#m)"/>
<rect x="29" y="35" width="70" height="60" rx="3" fill="#06080c"/><rect x="31" y="37" width="66" height="56" rx="2" fill="url(#sc)"/><path d="M31 76 q22 -16 66 -2 V93 H31Z" fill="#0b1020" opacity=".35"/>
<circle cx="17" cy="48" r="5.5" fill="#0d4f73"/><circle cx="17" cy="48" r="3.4" fill="#2a2e36"/><circle cx="111" cy="78" r="5.5" fill="#7a0e20"/><circle cx="111" cy="78" r="3.4" fill="#2a2e36"/><circle cx="111" cy="52" r="3" fill="#fff" opacity=".7"/>` + gloss('M8 34 q4 -4 10 -4 L12 96 q-6 -2 -6 -8Z', .35) + gloss('M31 37 H70 L50 93 H31Z', .12));

const phone = (body, dark, lens, cam3, name) => svg(lin('b', 0, 0, 1, 1, body) + lin('side', 0, 0, 1, 0, [[0, dark], [1, '#000']]) + lin('pl', 0, 0, 1, 1, [[0, lens[0]], [1, lens[1]]]) + rad('ln', .4, .35, .7, [[0, '#4a5a78'], [.4, '#10141e'], [1, '#000']]),
  shadow(30) + `<rect x="34" y="8" width="62" height="112" rx="13" fill="url(#side)" transform="translate(3 2)"/><rect x="32" y="6" width="62" height="112" rx="13" fill="url(#b)"/><rect x="32" y="6" width="62" height="112" rx="13" fill="none" stroke="#fff" stroke-opacity=".35"/>
<rect x="38" y="12" width="${cam3 ? 31 : 28}" height="${cam3 ? 33 : 28}" rx="8" fill="url(#pl)" stroke="#000" stroke-opacity=".25"/>
${cam3 ? `<circle cx="47" cy="21" r="5.6" fill="url(#ln)"/><circle cx="47" cy="37" r="5.6" fill="url(#ln)"/><circle cx="61" cy="29" r="5.6" fill="url(#ln)"/><circle cx="62" cy="15.5" r="2" fill="#f5f0c8"/>` : `<circle cx="47" cy="21" r="5.6" fill="url(#ln)"/><circle cx="60" cy="33" r="5.6" fill="url(#ln)"/><circle cx="59" cy="19" r="1.8" fill="#f5f0c8"/>`}
<path d="M64 86 c-5 -6 -12 -3 -9 3 c2 5 9 9 9 9 s7 -4 9 -9 c3 -6 -4 -9 -9 -3Z" fill="#fff" opacity=".78"/>` + gloss('M36 14 q0 -6 8 -6 H52 L40 114 q-6 -2 -6 -10Z', .2));
I.i17 = phone([[0, '#cfe6ff'], [.6, '#86b5e8'], [1, '#4d7fb8']], '#3a5f8e', ['#b9d6f5', '#7ea9d8'], false);
I.i17p = phone([[0, '#6d7a92'], [.5, '#3a4560'], [1, '#1a2133']], '#0e1420', ['#59647c', '#252d41'], true);
I.i17m = phone([[0, '#ffb27a'], [.5, '#f0722a'], [1, '#9c3a0c']], '#6b2608', ['#ffcfa3', '#d9742f'], true);

I.gold = svg(lin('t', 0, 0, 1, 1, [[0, '#fff3b0'], [1, '#f6c93a']]) + lin('f', 0, 0, 0, 1, [[0, '#f3c42c'], [.5, '#d9a017'], [1, '#a8740b']]) + lin('s', 0, 0, 1, 0, [[0, '#b8800f'], [1, '#7a4d05']]),
  shadow(44, 108) + `<path d="M14 78 L30 54 H100 L114 78Z" fill="url(#t)"/><path d="M14 78 H114 V98 Q114 104 108 104 H20 Q14 104 14 98Z" fill="url(#f)"/><path d="M114 78 L100 54 V74 L114 98Z" fill="url(#s)" opacity=".55"/>
<path d="M30 54 H100 L98 60 H34Z" fill="#fff" opacity=".35"/><rect x="40" y="84" width="48" height="12" rx="2" fill="#a8740b" opacity=".35"/><text x="64" y="94" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="10" fill="#fff3b0" opacity=".9">1 OZ · 999.9</text>` + gloss('M18 80 H60 L56 90 H18Z', .3));

const watch = (bez, dial, hand, strap, crown, lume, gem) => svg(lin('bz', 0, 0, 1, 1, bez) + lin('st', 0, 0, 1, 0, strap) + rad('d', .4, .35, .75, dial) + lin('cr', 0, 0, 1, 0, crown),
  shadow(28) + `<path d="M44 4 H84 L80 34 H48Z" fill="url(#st)"/><path d="M48 94 H80 L84 124 H44Z" fill="url(#st)"/><rect x="90" y="56" width="8" height="16" rx="3" fill="url(#cr)"/>
<circle cx="64" cy="64" r="36" fill="url(#bz)"/><circle cx="64" cy="64" r="36" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.4"/><circle cx="64" cy="64" r="28" fill="url(#d)"/>
${[...Array(12)].map((_, i) => { const a = i * Math.PI / 6, r1 = 22, r2 = i % 3 ? 25.5 : 24.5; return `<circle cx="${(64 + r1 * Math.sin(a)).toFixed(1)}" cy="${(64 - r1 * Math.cos(a)).toFixed(1)}" r="${i % 3 ? 1.8 : 2.6}" fill="${lume}"/>`; }).join('')}
<path d="M64 64 L64 46" stroke="${hand}" stroke-width="3.4" stroke-linecap="round"/><path d="M64 64 L78 70" stroke="${hand}" stroke-width="2.8" stroke-linecap="round"/><circle cx="64" cy="64" r="3" fill="${hand}"/>${gem ? '<rect x="73" y="59" width="9" height="9" rx="1.5" fill="#fff" opacity=".85"/>' : ''}` + gloss('M42 50 q4 -16 24 -18 q-18 6 -22 24Z', .35));
I.sub = watch([[0, '#3a3f46'], [.5, '#15171b'], [1, '#2b2f36']], [[0, '#2a2d33', 1], [1, '#08090b', 1]], '#e9edf2', [[0, '#d7dde3'], [1, '#8c96a0']], [[0, '#e3e7ec'], [1, '#8c96a0']], '#d5f5ff', false);
I.subd = watch([[0, '#1f6fe0'], [.5, '#0b2f73'], [1, '#164da6']], [[0, '#1f4fa0', 1], [1, '#06142e', 1]], '#f2f5f8', [[0, '#d7dde3'], [1, '#8c96a0']], [[0, '#e3e7ec'], [1, '#8c96a0']], '#f4fbff', true);
I.subg = watch([[0, '#ffe58a'], [.5, '#c9971a'], [1, '#f0c44c']], [[0, '#2d2a1a', 1], [1, '#0c0b05', 1]], '#ffe9a0', [[0, '#ffe58a'], [1, '#b8860b']], [[0, '#ffe58a'], [1, '#b8860b']], '#fff2b8', true);

I['coin-1'] = svg(lin('r', 0, 0, 1, 1, [[0, '#fff0a8'], [.5, '#e8b730'], [1, '#a97410']]) + lin('f', 0, 0, 1, 1, [[0, '#f7cf55'], [1, '#c58f17']]) + lin('e', 0, 0, 0, 1, [[0, '#b8860b'], [1, '#6e4a05']]),
  shadow(30, 112) + `<ellipse cx="64" cy="70" rx="38" ry="38" fill="url(#e)" transform="translate(0 8)"/><circle cx="64" cy="62" r="38" fill="url(#r)"/><circle cx="64" cy="62" r="30" fill="url(#f)" stroke="#b8860b" stroke-width="1.5"/><text x="64" y="76" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="42" fill="#fff3b0" stroke="#a97410" stroke-width="1.2">1</text>` + gloss('M34 48 q10 -20 34 -22 q-24 8 -30 30Z', .6));
const coin = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="8" rx="30" ry="9" fill="#8a5a08"/><rect x="-30" y="0" width="60" height="8" fill="url(#e)"/><ellipse cx="0" cy="0" rx="30" ry="9" fill="url(#r)"/><ellipse cx="0" cy="0" rx="22" ry="6" fill="url(#f)" stroke="#b8860b"/></g>`;
I['coins-20'] = svg(lin('r', 0, 0, 1, 1, [[0, '#fff0a8'], [.5, '#e8b730'], [1, '#a97410']]) + lin('f', 0, 0, 1, 1, [[0, '#f7cf55'], [1, '#c58f17']]) + lin('e', 0, 0, 0, 1, [[0, '#d19a1c'], [1, '#7a5206']]),
  shadow(44, 114) + [[64, 98], [64, 90], [64, 82], [64, 74]].map(([x, y]) => coin(x - 22, y + 8, .9)).join('') + coin(86, 100, .9) + coin(86, 92, .9) + coin(64, 64, 1) + coin(64, 56, 1) + coin(64, 48, 1) + `<text x="64" y="52" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="12" fill="#fff3b0">$</text>`);

I['gem-400'] = svg(lin('a', 0, 0, 1, 1, [[0, '#d6fbff'], [1, '#6fd3ee']]) + lin('b', 0, 0, 1, 1, [[0, '#9ce8fa'], [1, '#2aa9d6']]) + lin('c', 0, 0, 1, 1, [[0, '#4cc6ea'], [1, '#146fa6']]) + lin('d', 0, 0, 1, 1, [[0, '#2aa0d0'], [1, '#0a4f80']]),
  shadow(32, 118) + `<path d="M28 44 L44 20 H84 L100 44Z" fill="url(#a)"/><path d="M28 44 H100 L64 112Z" fill="url(#c)"/><path d="M44 20 L52 44 L64 20Z" fill="url(#b)"/><path d="M84 20 L76 44 L64 20Z" fill="url(#b)"/><path d="M28 44 L52 44 L64 112Z" fill="url(#b)"/><path d="M100 44 L76 44 L64 112Z" fill="url(#d)"/><path d="M52 44 H76 L64 112Z" fill="url(#c)"/>
<path d="M28 44 L44 20 H84 L100 44 L64 112Z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-linejoin="round"/><path d="M50 26 L56 40" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
<path d="M104 18 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z M20 78 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6Z" fill="#fff"/>`);

I['box-closed'] = svg(lin('t', 0, 0, 1, 1, [[0, '#c9a3ff'], [1, '#8b5cf6']]) + lin('l', 0, 0, 1, 1, [[0, '#8b5cf6'], [1, '#5b32c2']]) + lin('r', 0, 0, 1, 1, [[0, '#6d3fe0'], [1, '#3b1d92']]) + lin('rb', 0, 0, 1, 0, [[0, '#ffe58a'], [1, '#e0a020']]),
  shadow(42, 116) + `<path d="M64 30 L108 50 L64 70 L20 50Z" fill="url(#t)"/><path d="M20 50 L64 70 V114 L20 92Z" fill="url(#l)"/><path d="M108 50 L64 70 V114 L108 92Z" fill="url(#r)"/>
<path d="M50 44 L94 64 L78 72 L34 52Z" fill="url(#rb)" opacity=".95"/><path d="M64 70 V114 L78 107 V65Z" fill="url(#rb)"/>
<path d="M64 40 C46 12 22 28 44 40 Z M64 40 C82 12 106 28 84 40 Z" fill="url(#rb)" stroke="#b8860b" stroke-width="1.2"/><circle cx="64" cy="40" r="7" fill="#f6c93a" stroke="#b8860b" stroke-width="1.2"/>` + gloss('M24 53 L40 60 V104 L24 96Z', .16));

fs.mkdirSync(out, { recursive: true });
for (const [k, v] of Object.entries(I)) fs.writeFileSync(path.join(out, k + '.svg'), v);
console.log('wrote', Object.keys(I).length, 'items');
