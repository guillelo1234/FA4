// ===================== effects shared by every game =====================
// Sounds are synthesized with WebAudio (no audio files to download), animations are CSS/canvas, so the whole thing stays light on a free host.
const EXT = {}; // games that replace the built-in ones in games.js register here: EXT.flip = () => ({ stage, fields, pre, show })
const noMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let _ac, _out; // everything goes through one gentle compressor and a master volume so no sound can ever be loud (explosions especially)
const AUD = () => { if (!_ac) { _ac = new (window.AudioContext || window.webkitAudioContext)(); const comp = _ac.createDynamicsCompressor(); comp.threshold.value = -26; comp.ratio.value = 6; comp.attack.value = .003; comp.release.value = .2; const g = _ac.createGain(); g.gain.value = .45; comp.connect(g); g.connect(_ac.destination); _out = comp; } if (_ac.state === 'suspended') _ac.resume(); return _ac; };
const OUT = () => { AUD(); return _out; };
const quiet = () => typeof MUTE !== 'undefined' && MUTE;
function tone(f, d = .15, o = {}) { if (quiet()) return; try { const a = AUD(), t0 = a.currentTime + (o.at || 0), os = a.createOscillator(), g = a.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t0);
  if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t0 + d); g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(o.v || .07, t0 + .012); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); os.connect(g); g.connect(OUT()); os.start(t0); os.stop(t0 + d + .03); } catch (e) {} }
function noise(d = .5, o = {}) { if (quiet()) return; try { const a = AUD(), n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.decay || 2);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t0 = a.currentTime + (o.at || 0); s.buffer = buf; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 900, t0); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + d);
  g.gain.value = o.v || .5; s.connect(f); f.connect(g); g.connect(OUT()); s.start(t0); } catch (e) {} }
let _tk = 0; const gate = ms => { const n = performance.now(); if (n - _tk < ms) return false; _tk = n; return true; };
const sfx = {
  boom() { noise(.9, { f: 1100, to: 90, v: .28, decay: 2.2 }); tone(105, .55, { to: 40, type: 'triangle', v: .09 }); tone(62, .7, { to: 28, v: .12, at: .02 }); noise(.18, { type: 'highpass', f: 2400, v: .06, decay: 5 }); },
  tick(i = 0) { if (gate(28)) tone(480 + (i % 12) * 22, .05, { type: 'triangle', v: .05 }); },
  pop(i = 0) { tone(300 + i * 90, .12, { to: 700 + i * 90, v: .06 }); },
  gem() { tone(880, .12, { v: .06 }); tone(1320, .18, { v: .05, at: .07 }); },
  coin() { tone(988, .08, { type: 'square', v: .04 }); tone(1319, .35, { type: 'square', v: .04, at: .07 }); },
  win(big) { [523, 659, 784, big ? 1047 : 880].forEach((f, k) => tone(f, .26, { v: .06, at: k * .09 })); },
  lose() { tone(220, .35, { to: 110, type: 'triangle', v: .06 }); },
  whoosh(d = 1) { noise(d, { type: 'bandpass', f: 500, to: 3200, v: .35, decay: .6 }); },
  thud() { tone(120, .16, { to: 50, v: .14 }); },
  flip() { for (let i = 0; i < 5; i++) tone(700 + i * 120, .05, { type: 'triangle', v: .04, at: i * .09 }); },
  card() { noise(.09, { type: 'highpass', f: 1800, v: .35, decay: 3 }); },
  spin(i = 0) { if (gate(40)) tone(380 + i * 12, .04, { type: 'square', v: .02 }); },
  cascade(i = 0) { tone(440 * Math.pow(1.122, Math.min(i, 10)), .18, { v: .06, type: 'triangle' }); },
  bomb() { tone(160, .5, { to: 640, type: 'sawtooth', v: .08 }); tone(1200, .3, { v: .05, at: .2 }); }
};

// ---- 3D tilt: any element with class "tilt" leans toward the cursor and exposes --mx/--my for a moving highlight ----
document.addEventListener('pointermove', e => { const c = e.target.closest && e.target.closest('.tilt'); if (!c || noMotion() || e.pointerType === 'touch') return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.setProperty('--ry', ((x - .5) * 16).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((.5 - y) * 13).toFixed(2) + 'deg'); c.style.setProperty('--mx', (x * 100).toFixed(0) + '%'); c.style.setProperty('--my', (y * 100).toFixed(0) + '%'); });
document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.tilt'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });

const shake = (el, cls = 'shk') => { if (!el || noMotion()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const rint = n => Math.floor(Math.random() * n);
