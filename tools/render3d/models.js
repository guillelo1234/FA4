import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// ---------- shared helpers ----------
export const tex = (T, w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new T.CanvasTexture(c); t.anisotropy = 16; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
export const M = T => ({
  gold: (r = .22) => new T.MeshPhysicalMaterial({ color: 0xd8a526, metalness: 1, roughness: r, clearcoat: .15, clearcoatRoughness: .3 }),
  steel: (r = .28) => new T.MeshPhysicalMaterial({ color: 0xbfc5cc, metalness: 1, roughness: r }),
  alu: (c, r = .32) => new T.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r }),
  plastic: (c, r = .35, cc = .3) => new T.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: cc, clearcoatRoughness: .2 }),
  glass: () => new T.MeshPhysicalMaterial({ color: 0x0a0a0c, metalness: 0, roughness: .04, clearcoat: 1, clearcoatRoughness: .03 }),
  rubber: (c, r = .75) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }),
  matte: (c, r = .6) => new T.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, sheen: .4, sheenRoughness: .6, sheenColor: new T.Color(0xffffff) }),
  leather: (c) => new T.MeshPhysicalMaterial({ color: c, roughness: .55, clearcoat: .45, clearcoatRoughness: .35 })
});
export const rbox = (T, w, h, d, r, seg = 6) => new RoundedBoxGeometry(w, h, d, seg, r);
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new g.constructor === Object ? null : null; return null; };
export function add(T, parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], shadow = true) { const m = new T.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = shadow; m.receiveShadow = shadow; parent.add(m); return m; }
// sweep a rectangular section along a curve (watch straps, bracelets, ribbons)
export function sweep(T, curve, width, thick, n = 120, upv = new T.Vector3(0, 0, 1)) { const pos = [], idx = []; const frames = curve.computeFrenetFrames(n, false);
  for (let i = 0; i <= n; i++) { const p = curve.getPoint(i / n), t = curve.getTangent(i / n), side = new T.Vector3().crossVectors(t, upv).normalize(), nrm = new T.Vector3().crossVectors(side, t).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(p.x + side.x * a * width / 2 + nrm.x * b * thick / 2, p.y + side.y * a * width / 2 + nrm.y * b * thick / 2, p.z + side.z * a * width / 2 + nrm.z * b * thick / 2); }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = (i + 1) * 4 + k, d = (i + 1) * 4 + (k + 1) % 4; idx.push(a, c, b, b, c, d); }
  idx.push(0, 1, 2, 0, 2, 3); const e = n * 4; idx.push(e, e + 2, e + 1, e, e + 3, e + 2); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

const B = {};
export function buildItem(name, T) { if (!B[name]) throw new Error('no model ' + name); const group = new T.Group(), out = B[name](T, group, M(T)) || {}; return { group, ...out }; }

// ---------- 1 oz gold bar ----------
B.gold = (T, g, m) => { const sh = new T.Shape(); const w = 1.0, wt = .78, h = .2; sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(wt / 2, h); sh.lineTo(-wt / 2, h); sh.closePath();
  const geo = new T.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 6, curveSegments: 12 }); geo.translate(0, 0, -.85);
  const bump = tex(T, 2048, 900, (x, W, H) => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 230px Georgia'; x.fillText('1 oz', W / 2, 330); x.font = 'bold 110px Georgia'; x.fillText('FINE GOLD  999.9', W / 2, 520); x.font = 'bold 70px monospace'; x.fillText('No. 0417 8821', W / 2, 690); x.strokeStyle = '#fff'; x.lineWidth = 14; x.strokeRect(50, 50, W - 100, H - 100); }, false);
  const mat = m.gold(.2); add(T, g, geo, mat);
  const top = new T.Mesh(new T.PlaneGeometry(1.55, wt * .88), new T.MeshPhysicalMaterial({ color: 0xd8a526, metalness: 1, roughness: .2, bumpMap: bump, bumpScale: 4, transparent: false })); top.rotation.set(-Math.PI / 2, 0, Math.PI / 2); top.position.set(0, .2 + .026, 0); g.add(top); top.material.polygonOffset = true; top.material.polygonOffsetFactor = -2;
  g.rotation.y = -.45; return { view: { az: 20, el: 26 }, fit: 1.0 }; };

// ---------- coins ----------
const coinTex = (T, label) => tex(T, 1024, 1024, (x, W, H) => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2); x.fillStyle = '#fff'; for (let i = 0; i < 64; i++) { x.beginPath(); const a = i / 64 * Math.PI * 2; x.arc(Math.cos(a) * 440, Math.sin(a) * 440, 14, 0, 7); x.fill(); }
  x.lineWidth = 16; x.strokeStyle = '#fff'; x.beginPath(); x.arc(0, 0, 395, 0, 7); x.stroke(); x.font = 'bold 520px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#000'; x.shadowBlur = 24; x.fillText(label, 0, 30); x.shadowBlur = 0; x.font = 'bold 66px Georgia'; x.fillText('★ ★ ★', 0, 330); x.fillText('FORTUNE', 0, -330); }, false);
function coin(T, m, label = '1') { const g = new T.Group(), pts = [[0, -.036], [.455, -.036], [.495, -.03], [.505, -.018], [.505, .018], [.495, .03], [.455, .036], [.44, .036], [.43, .027], [0, .027]].map(([r, y]) => new T.Vector2(r, y));
  const body = new T.Mesh(new T.LatheGeometry(pts, 128), m.gold(.2)); body.castShadow = body.receiveShadow = true; g.add(body);
  const ridge = new T.Mesh(new T.CylinderGeometry(.5056, .5056, .026, 160, 1, true), new T.MeshPhysicalMaterial({ color: 0xd8a526, metalness: 1, roughness: .35, bumpMap: tex(T, 2048, 16, (x, W, H) => { x.fillStyle = '#808080'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; for (let i = 0; i < 200; i++) x.fillRect(i * W / 200, 0, W / 400, H); }, false), bumpScale: 3 })); g.add(ridge);
  const cm = coinTex(T, label), face = new T.Mesh(new T.CircleGeometry(.43, 128), new T.MeshPhysicalMaterial({ color: 0xffffff, map: tex(T, 1024, 1024, (x, W, H) => { x.drawImage(cm.image, 0, 0); const d = x.getImageData(0, 0, W, H), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = p[i] / 255, a = v < .52 ? .6 + v * .5 : .9 + (v - .5) * .2; p[i] = 236 * a; p[i + 1] = 168 * a; p[i + 2] = 38 * a; } x.putImageData(d, 0, 0); }), metalness: 1, roughness: .26, bumpMap: cm, bumpScale: 12 })); face.rotation.x = -Math.PI / 2; face.position.y = .0275; g.add(face); return g; }
B['coin-1'] = (T, g, m) => { const c = coin(T, m, '1'); c.rotation.set(1.05, -.35, .1); g.add(c); return { view: { az: 14, el: 20 }, fit: 1.0 }; };
B['coins-20'] = (T, g, m) => { for (let i = 0; i < 9; i++) { const c = coin(T, m, '20'); c.position.set(Math.sin(i * 2.4) * .02, i * .075, Math.cos(i * 1.7) * .02); c.rotation.y = i * .7; g.add(c); }
  const s2 = new T.Group(); for (let i = 0; i < 5; i++) { const c = coin(T, m, '20'); c.position.set(0, i * .075, 0); c.rotation.y = i * 1.1; s2.add(c); } s2.position.set(1.05, 0, .25); g.add(s2);
  const lean = coin(T, m, '20'); lean.rotation.set(1.25, -.5, .2); lean.position.set(-.1, .22, .95); g.add(lean); const l2 = coin(T, m, '20'); l2.rotation.set(.15, -.3, -1.35); l2.position.set(-.98, .43, .35); g.add(l2); return { view: { az: 22, el: 24 }, fit: 1.0 }; };
// ---------- gem (brilliant cut, flat facets via convex hull) ----------
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
B['gem-400'] = (T, g, m) => { const P = [], ring = (n, r, y, off = 0) => { for (let i = 0; i < n; i++) { const a = (i / n + off) * Math.PI * 2; P.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } };
  ring(8, .56, .42, .0625); ring(8, .84, .26, 0); ring(16, 1, .0, 0); ring(8, .55, -.38, 0); ring(8, .22, -.72, .0625); P.push(new T.Vector3(0, -1.02, 0));
  const geo = new ConvexGeometry(P).toNonIndexed(); geo.computeVertexNormals();
  const mat = new T.MeshPhysicalMaterial({ color: 0x1c8cff, metalness: 0, roughness: 0, transmission: .55, ior: 2.35, thickness: 2.6, attenuationColor: new T.Color(0x0a7ee0), attenuationDistance: 1.1, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0, iridescence: .6, iridescenceIOR: 1.8, envMapIntensity: 2.6, flatShading: true, dispersion: 4 });
  const gem = new T.Mesh(geo, mat); gem.castShadow = true; gem.rotation.set(.18, .4, .1); g.add(gem); gem.position.y = .02;
  const back = new T.Mesh(geo, new T.MeshPhysicalMaterial({ color: 0x1b7fc0, metalness: .2, roughness: .06, envMapIntensity: 2.2, flatShading: true, side: T.BackSide })); back.scale.setScalar(.985); back.rotation.copy(gem.rotation); back.position.copy(gem.position); g.add(back); return { view: { az: 10, el: 14 }, fit: 1.0 }; };
// ---------- gift box ----------
B['box-closed'] = (T, g, m) => { const base = add(T, g, rbox(T, 1.5, 1.05, 1.5, .06), m.plastic(0x6a2ad6, .28, .9), [0, .525, 0]), lid = add(T, g, rbox(T, 1.62, .28, 1.62, .05), m.plastic(0x7b3ee8, .25, .9), [0, 1.19, 0]);
  const rib = new T.MeshPhysicalMaterial({ color: 0xd9a21b, metalness: .85, roughness: .3, sheen: 1, sheenColor: new T.Color(0xffe9a0), clearcoat: .3 }); add(T, g, rbox(T, .26, 1.07, 1.52, .02), rib, [0, .535, 0]); add(T, g, rbox(T, 1.52, 1.07, .26, .02), rib, [0, .535, 0]);
  add(T, g, rbox(T, .28, .3, 1.64, .02), rib, [0, 1.19, 0]); add(T, g, rbox(T, 1.64, .3, .28, .02), rib, [0, 1.19, 0]);
  for (const s of [-1, 1]) { const loop = new T.Mesh(new T.TorusGeometry(.3, .085, 24, 64), rib); loop.scale.set(1, 1.35, .6); loop.rotation.set(0, s * .5, s * 1.05); loop.position.set(s * .32, 1.55, 0); loop.castShadow = true; g.add(loop); const tail = add(T, g, rbox(T, .16, .5, .035, .015), rib, [s * .3, 1.2, .45], [-.5, 0, s * .45]); }
  add(T, g, new T.SphereGeometry(.15, 32, 24), rib, [0, 1.42, 0]); g.rotation.y = .5; return { view: { az: 18, el: 22 }, fit: 1.0 }; };
// ---------- gift card (generic "gaming platform" card, no real logos) ----------
B.steam = (T, g, m) => { const art = tex(T, 1024, 640, (x, W, H) => { const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#2a4d86'); gr.addColorStop(.55, '#142a52'); gr.addColorStop(1, '#09152c'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    const rg = x.createRadialGradient(W * .78, H * .3, 10, W * .78, H * .3, 420); rg.addColorStop(0, 'rgba(120,190,255,.45)'); rg.addColorStop(1, 'rgba(120,190,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
    x.translate(190, 210); x.fillStyle = '#e8f1ff'; x.beginPath(); x.arc(0, 0, 105, 0, 7); x.fill(); x.fillStyle = '#16305c'; x.beginPath(); x.arc(46, -34, 30, 0, 7); x.fill(); x.beginPath(); x.arc(-48, 44, 17, 0, 7); x.fill(); x.lineWidth = 26; x.strokeStyle = '#16305c'; x.lineCap = 'round'; x.beginPath(); x.moveTo(-40, 40); x.lineTo(40, -26); x.stroke(); x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = '#fff'; x.font = '700 78px system-ui,sans-serif'; x.fillText('GAME STORE', 340, 190); x.font = '500 44px system-ui,sans-serif'; x.fillStyle = '#a9c4f0'; x.fillText('Digital Gift Card', 344, 250); x.font = '800 150px system-ui,sans-serif'; x.fillStyle = '#fff'; x.fillText('$20', 60, 520); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(60, 560, 904, 6); });
  const card = (y, rz, dx, dz) => { const c = new T.Group(); add(T, c, rbox(T, 1.7, .012, 1.07, .035, 4), m.plastic(0x0e1d3a, .3, .8)); const f = new T.Mesh(new T.PlaneGeometry(1.66, 1.03), new T.MeshPhysicalMaterial({ map: art, emissiveMap: art, emissive: 0xffffff, emissiveIntensity: .5, roughness: .6, clearcoat: 0, specularIntensity: .25, envMapIntensity: .4 })); f.rotation.x = -Math.PI / 2; f.position.y = .0066; c.add(f); c.position.set(dx, y, dz); c.rotation.y = rz; g.add(c); };
  card(.006, .06, 0, 0); card(.018, -.2, .35, -.15); card(.03, .32, -.3, .1); g.rotation.y = .1; return { view: { az: 8, el: 40 }, fit: 1.0 }; };
// ---------- foil trading-card pack ----------
B.pack = (T, g, m) => { const W = 1, H = 1.7, art = tex(T, 800, 1360, (x, w, h) => { const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7a3cff'); gr.addColorStop(.5, '#2f6bff'); gr.addColorStop(1, '#14c2d6'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w / 2, h * .46); for (let i = 0; i < 28; i++) { x.rotate(Math.PI * 2 / 28); x.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.04)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-60, -820); x.lineTo(60, -820); x.fill(); } x.restore();
    const rg = x.createRadialGradient(w / 2, h * .46, 10, w / 2, h * .46, 300); rg.addColorStop(0, '#fff7c2'); rg.addColorStop(.5, '#ffc83a'); rg.addColorStop(1, '#e08a10'); x.fillStyle = rg; x.beginPath(); x.arc(w / 2, h * .46, 250, 0, 7); x.fill(); x.lineWidth = 14; x.strokeStyle = 'rgba(255,255,255,.8)'; x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 80 : 190; x.lineTo(w / 2 + Math.cos(a) * r, h * .46 + Math.sin(a) * r); } x.closePath(); x.fill();
    x.fillStyle = '#fff'; x.font = '900 120px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText('BOOSTER', w / 2, 1130); x.font = '700 50px system-ui,sans-serif'; x.fillText('TRADING CARDS · 10 CARDS', w / 2, 1215); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(80, 1250, w - 160, 6); });
  const foil = (map, flip) => new T.MeshPhysicalMaterial({ map, color: 0xffffff, metalness: .85, roughness: .24, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [150, 600], clearcoat: .6, clearcoatRoughness: .15, side: T.FrontSide });
  const mk = (sign, map) => { const geo = new T.PlaneGeometry(W, H, 80, 140), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), u = (x / W) + .5, v = (y / H) + .5; const edge = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))), .55), puff = Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, v)))), .45) * edge, crimp = (v > .93 || v < .07) ? 1 : 0;
      p.setZ(i, sign * (.1 * puff * (crimp ? .35 : 1) + (crimp ? .012 * Math.sin(x * 90) * (1 - Math.abs(2 * (v > .5 ? v : 1 - v) - 1.86)) : 0) + .006 * Math.sin(y * 18) * puff)); } geo.computeVertexNormals(); if (sign < 0) { geo.scale(1, 1, 1); } const me = new T.Mesh(geo, foil(map)); me.castShadow = true; me.receiveShadow = true; if (sign < 0) { me.rotation.y = Math.PI; me.position.z = 0; } return me; };
  const back = tex(T, 16, 16, (x, w, h) => { x.fillStyle = '#c9ced8'; x.fillRect(0, 0, w, h); }); const front = mk(1, art), rear = mk(-1, back); g.add(front, rear); g.rotation.set(-.06, -.5, .05); g.position.y = 0; return { view: { az: 8, el: 12 }, fit: 1.0 }; };

// ---------- tumbler ----------
B.cup = (T, g, m) => { const col = 0x2f9a86, body = new T.MeshPhysicalMaterial({ color: col, roughness: .52, metalness: .05, clearcoat: .08 });
  const prof = [[0, 0], [.285, 0], [.30, .03], [.307, .12], [.405, 1.38], [.412, 1.42], [.402, 1.445], [0, 1.445]].map(([r, y]) => new T.Vector2(r, y)); add(T, g, new T.LatheGeometry(prof, 96), body);
  add(T, g, new T.TorusGeometry(.29, .022, 16, 96), m.rubber(0x1c2224, .6), [0, .028, 0], [Math.PI / 2, 0, 0]);
  add(T, g, new T.CylinderGeometry(.418, .418, .1, 96), m.plastic(0xf2f4f3, .35, .5), [0, 1.49, 0]); add(T, g, new T.TorusGeometry(.416, .02, 16, 96), m.plastic(0xf2f4f3, .35, .5), [0, 1.54, 0], [Math.PI / 2, 0, 0]);
  add(T, g, rbox(T, .3, .06, .22, .03), m.plastic(0xdfe4e2, .3, .7), [-.12, 1.56, 0]); add(T, g, new T.CylinderGeometry(.075, .075, .07, 32), m.plastic(0x2b3436, .4), [.14, 1.56, 0]);
  const straw = new T.CatmullRomCurve3([new T.Vector3(.14, 1.5, 0), new T.Vector3(.15, 1.95, 0), new T.Vector3(.2, 2.35, 0)]); add(T, g, new T.TubeGeometry(straw, 24, .03, 16), m.plastic(0xe9eeee, .15, 1));
  const h = new T.CatmullRomCurve3([new T.Vector3(.385, 1.27, 0), new T.Vector3(.58, 1.3, 0), new T.Vector3(.72, 1.12, 0), new T.Vector3(.73, .8, 0), new T.Vector3(.64, .54, 0), new T.Vector3(.345, .5, 0)]); const hg = new T.TubeGeometry(h, 64, .042, 20); hg.scale(1, 1, 1.9); add(T, g, hg, body);
  g.rotation.y = -.55; return { view: { az: 14, el: 12 }, fit: 1.0 }; };
// ---------- wireless earbuds + charging case ----------
function bud(T, m) { const b = new T.Group(), white = m.plastic(0xf7f8fa, .2, 1);
  const head = add(T, b, new T.SphereGeometry(.15, 48, 32), white, [0, .26, 0]); head.scale.set(1, .92, 1.15); add(T, b, new T.CapsuleGeometry(.046, .32, 12, 24), white, [.005, 0, -.07], [.14, 0, .02]);
  const tip = add(T, b, new T.CapsuleGeometry(.075, .07, 10, 20), m.rubber(0xeef0f2, .45), [0, .33, .19], [Math.PI / 2 + .35, 0, 0]); add(T, b, new T.CylinderGeometry(.052, .052, .006, 28), m.rubber(0x3a3e44, .6), [0, .31, .265], [Math.PI / 2 + .35, 0, 0]);
  add(T, b, new T.SphereGeometry(.02, 12, 8), m.rubber(0x2a2c30, .4), [.0, .27, -.1]); return b; }
B.app = (T, g, m) => { const case_ = new T.Group(); add(T, case_, rbox(T, 1.04, .62, .44, .2, 10), m.plastic(0xf4f5f7, .24, 1), [0, .31, 0]); add(T, case_, rbox(T, 1.046, .01, .446, .004, 2), m.rubber(0x6a6f76, .4), [0, .36, 0]);
  add(T, case_, new T.CylinderGeometry(.014, .014, .012, 16), new T.MeshStandardMaterial({ color: 0x60ff9a, emissive: 0x30ff80, emissiveIntensity: 1.6 }), [0, .22, .222], [Math.PI / 2, 0, 0]); case_.rotation.y = .12; g.add(case_);
  const a = bud(T, m); a.position.set(-.85, 0, .62); a.rotation.set(0, .5, 0); a.scale.setScalar(1.05); g.add(a); const b = bud(T, m); b.position.set(-.5, 0, .88); b.rotation.set(0, -.2, 0); b.scale.setScalar(1.05); g.add(b); return { view: { az: 12, el: 18 }, fit: 1.0 }; };
// ---------- smart watch ----------
B.w11 = (T, g, m) => { const face = tex(T, 768, 912, (x, W, H) => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const cx = W / 2, cy = H / 2 + 20;
    [[290, '#ff2d55', .78], [230, '#9cf21a', .66], [170, '#27d9f2', .55]].forEach(([r, c, f]) => { x.lineWidth = 52; x.lineCap = 'round'; x.strokeStyle = c + '44'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.strokeStyle = c; x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); x.stroke(); });
    x.fillStyle = '#fff'; x.font = '800 170px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText('10:09', cx, cy + 40); x.font = '600 54px system-ui,sans-serif'; x.fillStyle = '#9aa'; x.fillText('MON 14', cx, cy + 110); x.font = '700 50px system-ui,sans-serif'; x.fillStyle = '#ff2d55'; x.fillText('♥ 72', 140, 110); });
  const alu = m.alu(0x2a2e36, .36); add(T, g, rbox(T, .78, .94, .2, .2, 10), alu, [0, 0, 0]); add(T, g, rbox(T, .7, .86, .02, .17, 8), m.glass(), [0, 0, .104]);
  const scr = new T.Mesh(new T.PlaneGeometry(.64, .78, 1, 1), new T.MeshBasicMaterial({ map: face, toneMapped: false })); scr.position.z = .1155; g.add(scr);
  const crown = add(T, g, new T.CylinderGeometry(.065, .065, .07, 40), m.alu(0xb9c0c8, .3), [.43, .14, 0], [0, 0, Math.PI / 2]); add(T, g, rbox(T, .035, .22, .07, .012), alu, [.405, -.12, 0]);
  const L = new T.Vector3(0, 1, 0), strap = (sgn) => { const c = new T.CatmullRomCurve3([new T.Vector3(0, sgn * .44, -.01), new T.Vector3(0, sgn * .7, -.04), new T.Vector3(0, sgn * .98, -.16), new T.Vector3(0, sgn * 1.13, -.4), new T.Vector3(0, sgn * 1.14, -.7)]); const geo = sweep(T, c, .66, .075, 100, new T.Vector3(0, 0, 1)); return add(T, g, geo, m.rubber(0x3b4046, .55)); };
  strap(1); strap(-1); for (const sgn of [1, -1]) add(T, g, rbox(T, .72, .09, .12, .03), alu, [0, sgn * .45, -.02]);
  g.rotation.y = -.5; g.rotation.x = -.04; return { view: { az: 14, el: 5 }, fit: .98 }; };
// ---------- handheld console with two detachable controllers ----------
B.sw2 = (T, g, m) => { const scr = tex(T, 1280, 720, (x, W, H) => { const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#3d7bff'); gr.addColorStop(.5, '#7a4dff'); gr.addColorStop(1, '#ff5ea8'); x.fillStyle = gr; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(160 + i * 130, 520 - Math.sin(i) * 120, 90 + (i % 3) * 25, 0, 7); x.fill(); } x.fillStyle = '#ffe24a'; x.beginPath(); x.arc(900, 220, 110, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, H - 150, W, 150); x.fillStyle = '#fff'; x.font = '800 90px system-ui,sans-serif'; x.fillText('PLAY', 70, 640); });
  const dark = m.plastic(0x141519, .3, .6); add(T, g, rbox(T, 2.2, 1.25, .13, .05, 6), dark, [0, 0, 0]); add(T, g, rbox(T, 2.02, 1.07, .02, .03, 4), m.glass(), [0, 0, .072]); const sc = new T.Mesh(new T.PlaneGeometry(1.92, 1.08 * .93), new T.MeshBasicMaterial({ map: scr, toneMapped: false })); sc.position.z = .0835; g.add(sc);
  const jc = (x, col, left) => { const j = new T.Group(); add(T, j, rbox(T, .46, 1.3, .17, .1, 8), m.plastic(col, .3, .25), [0, 0, 0]); add(T, j, rbox(T, .4, 1.1, .01, .02), m.rubber(0x0a0a0c, .5), [x < 0 ? .12 : -.12, 0, .09]);
    const sy = left ? .28 : -.22; add(T, j, new T.CylinderGeometry(.075, .075, .035, 32), m.rubber(0x1a1b1f, .5), [0, sy, .105], [Math.PI / 2, 0, 0]); add(T, j, new T.CylinderGeometry(.05, .05, .03, 24), m.rubber(0x34363c, .5), [0, sy, .125], [Math.PI / 2, 0, 0]);
    for (const [dx, dy] of [[0, .09], [0, -.09], [.09, 0], [-.09, 0]]) add(T, j, new T.CylinderGeometry(.036, .036, .03, 20), m.rubber(0x1c1d20, .45), [dx, left ? -.2 + dy : .3 + dy, .105], [Math.PI / 2, 0, 0]); j.position.x = x; return j; };
  g.add(jc(-1.33, 0x00b8f0, true), jc(1.33, 0xff2a42, false)); g.rotation.set(-.22, -.42, .03); g.position.y = 0; return { view: { az: 8, el: 14 }, fit: 1.0 }; };
// ---------- smartphones (front + back shown together) ----------
function phone(T, m, o) { const g = new T.Group(), w = o.w || .76, h = o.h || 1.58, d = o.d || .085, r = o.r || .12;
  add(T, g, rbox(T, w, h, d, r, 10), m.alu(o.frame, .26));
  add(T, g, rbox(T, w - .014, h - .014, .014, r - .006, 8), new T.MeshPhysicalMaterial({ color: o.back, roughness: o.backRough || .32, metalness: .1, clearcoat: .5, clearcoatRoughness: .25 }), [0, 0, -d / 2 + .003]);
  add(T, g, rbox(T, w - .014, h - .014, .014, r - .006, 8), m.glass(), [0, 0, d / 2 - .003]);
  const sw = w - .05, sh = h - .05, px = 900, tx = tex(T, Math.round(px * sw / sh * 1.0 * 2), 2 * px, (x, W, H) => { const k = W / sw; x.clearRect(0, 0, W, H); x.save(); x.beginPath(); x.roundRect(0, 0, W, H, (r - .025) * k); x.clip(); const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, o.wall[0]); gr.addColorStop(.55, o.wall[1]); gr.addColorStop(1, o.wall[2]); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    const rg = x.createRadialGradient(W * .7, H * .75, 20, W * .7, H * .75, W * .9); rg.addColorStop(0, 'rgba(255,255,255,.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 ${W * .09}px system-ui,sans-serif`; x.fillText('Monday 14', W / 2, H * .14); x.font = `700 ${W * .3}px system-ui,sans-serif`; x.fillText('9:41', W / 2, H * .3);
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(W / 2 - W * .13, H * .018, W * .26, W * .075, W * .04); x.fill(); x.restore(); });
  const scr = new T.Mesh(new T.PlaneGeometry(sw, sh), new T.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); scr.position.z = d / 2 + .0042; g.add(scr);
  const lens = (x, y, rr = .1) => { add(T, g, new T.CylinderGeometry(rr, rr, .04, 48), m.steel(.18), [x, y, -d / 2 - .0 - .035], [Math.PI / 2, 0, 0]); add(T, g, new T.CylinderGeometry(rr * .8, rr * .8, .043, 48), m.glass(), [x, y, -d / 2 - .036], [Math.PI / 2, 0, 0]); add(T, g, new T.CylinderGeometry(rr * .45, rr * .45, .046, 32), new T.MeshPhysicalMaterial({ color: 0x1a1230, metalness: .4, roughness: .05, clearcoat: 1 }), [x, y, -d / 2 - .038], [Math.PI / 2, 0, 0]); add(T, g, new T.CylinderGeometry(rr * .15, rr * .15, .048, 16), new T.MeshStandardMaterial({ color: 0x3b6fff, emissive: 0x1030a0, emissiveIntensity: .8 }), [x - rr * .12, y + rr * .12, -d / 2 - .04], [Math.PI / 2, 0, 0]); };
  const topY = h / 2;
  if (o.cams === 3) { add(T, g, rbox(T, w - .1, .54, .03, .1, 8), m.alu(o.plateau || o.frame, .3), [0, topY - .075 - .27, -d / 2 - .012]); lens(-.2, topY - .22, .11); lens(-.2, topY - .48, .11); lens(.045, topY - .35, .11); add(T, g, new T.CylinderGeometry(.045, .045, .03, 32), new T.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0x806030, emissiveIntensity: .4, roughness: .3 }), [.26, topY - .2, -d / 2 - .028], [Math.PI / 2, 0, 0]); add(T, g, new T.CylinderGeometry(.04, .04, .03, 32), m.glass(), [.26, topY - .38, -d / 2 - .028], [Math.PI / 2, 0, 0]); }
  else { add(T, g, rbox(T, .4, .4, .03, .1, 8), m.alu(o.plateau || o.frame, .3), [-w / 2 + .27, topY - .27, -d / 2 - .012]); lens(-w / 2 + .2, topY - .2, .09); lens(-w / 2 + .2 + .0, topY - .34, .09); add(T, g, new T.CylinderGeometry(.03, .03, .03, 24), new T.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0x806030, emissiveIntensity: .4 }), [-w / 2 + .35, topY - .2, -d / 2 - .028], [Math.PI / 2, 0, 0]); }
  add(T, g, rbox(T, .012, .1, .02, .005), m.alu(o.frame, .3), [w / 2 + .002, .28, 0]); add(T, g, rbox(T, .012, .16, .02, .005), m.alu(o.frame, .3), [-w / 2 - .002, .38, 0]); return g; }
const phonePair = (T, g, m, o) => { const a = phone(T, m, o); a.position.set(-.48, .79, .1); a.rotation.set(-.06, .42, 0); g.add(a); const b = phone(T, m, o); b.position.set(.5, .79, -.12); b.rotation.set(-.06, Math.PI - .48, 0); g.add(b); return { view: { az: 0, el: 9 }, fit: .98 }; };
B.i17 = (T, g, m) => phonePair(T, g, m, { frame: 0x9ec0e8, back: 0xb7d2f2, cams: 2, wall: ['#8fc2ff', '#4d7dff', '#b48cff'] });
B.i17p = (T, g, m) => phonePair(T, g, m, { frame: 0x34507f, back: 0x3a5f98, plateau: 0x3d5f94, cams: 3, backRough: .38, wall: ['#2b3b78', '#6a4bd6', '#e06ab8'] });
B.i17m = (T, g, m) => phonePair(T, g, m, { frame: 0xe8661d, back: 0xf0702a, plateau: 0xe5601a, cams: 3, w: .82, h: 1.7, backRough: .4, wall: ['#ff9f43', '#ff5e62', '#7a4dff'] });
// ---------- dive watches ----------
function diveWatch(T, g, m, o) { const metal = o.gold ? m.gold(.2) : m.steel(.25), brushed = o.gold ? m.gold(.42) : m.steel(.42);
  const cyl = (r, h, mat, z = 0) => add(T, g, new T.CylinderGeometry(r, r, h, 128), mat, [0, 0, z], [Math.PI / 2, 0, 0]);
  cyl(.56, .2, metal, 0); cyl(.5, .24, metal, 0);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(T, g, rbox(T, .12, .2, .09, .03), metal, [sx * .3, sy * .6, -.01], [0, 0, sx * sy * -.1]);
  const bezelTex = tex(T, 2048, 2048, (x, W, H) => { x.fillStyle = o.bezel; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2); x.fillStyle = '#f4f1e6'; x.strokeStyle = '#f4f1e6'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); if (i % 5 === 0 && i) { x.font = 'bold 120px system-ui,sans-serif'; x.fillText(String(i), 0, -870); } else if (i) { x.beginPath(); x.arc(0, -870, 14, 0, 7); x.fill(); } x.restore(); }
      x.fillStyle = '#e8ffe8'; x.beginPath(); x.moveTo(-70, -800); x.lineTo(70, -800); x.lineTo(0, -935); x.fill(); x.fillStyle = o.bezel; x.beginPath(); x.moveTo(-30, -832); x.lineTo(30, -832); x.lineTo(0, -895); x.fill(); });
  const bez = new T.Mesh(new T.RingGeometry(.405, .56, 160), new T.MeshPhysicalMaterial({ map: bezelTex, roughness: .12, clearcoat: 1, clearcoatRoughness: .04, metalness: .05 })); bez.position.z = .126; g.add(bez);
  const ring = new T.Mesh(new T.TorusGeometry(.4, .012, 12, 128), metal); ring.position.z = .124; g.add(ring);
  const dial = tex(T, 2048, 2048, (x, W, H) => { const rg = x.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W / 2); rg.addColorStop(0, o.dial[0]); rg.addColorStop(1, o.dial[1]); x.fillStyle = rg; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2);
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 5; for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); x.beginPath(); x.moveTo(0, -960); x.lineTo(0, -(i % 5 ? 925 : 900)); x.stroke(); x.restore(); }
      const lume = (draw) => { x.fillStyle = '#f2f0d8'; x.strokeStyle = o.gold ? '#e0b64a' : '#cfd6dc'; x.lineWidth = 14; draw(); };
      for (let i = 1; i < 12; i++) { x.save(); x.rotate(i * Math.PI / 6); if (i % 3 === 0) lume(() => { x.beginPath(); x.rect(-46, -760, 92, 210); x.fill(); x.stroke(); }); else lume(() => { x.beginPath(); x.arc(0, -655, 70, 0, 7); x.fill(); x.stroke(); }); x.restore(); }
      lume(() => { x.beginPath(); x.moveTo(-90, -560); x.lineTo(90, -560); x.lineTo(0, -775); x.closePath(); x.fill(); x.stroke(); }); x.fillStyle = '#e9ecef'; x.font = '600 80px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText('DIVER', 0, -260); x.font = '500 62px system-ui,sans-serif'; x.fillText('300m = 1000ft', 0, 330);
      if (o.date) { x.fillStyle = '#f6f6f2'; x.fillRect(560, -80, 220, 170); x.fillStyle = '#111'; x.font = '700 120px system-ui,sans-serif'; x.fillText('14', 670, 50); } });
  const face = new T.Mesh(new T.CircleGeometry(.405, 128), new T.MeshPhysicalMaterial({ map: dial, roughness: .55, metalness: 0, clearcoat: 0, specularIntensity: .35 })); face.position.z = .1235; g.add(face);
  if (o.date) { add(T, g, rbox(T, .115, .085, .035, .012), new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: .95, roughness: 0, ior: 1.5, thickness: .08, clearcoat: 1 }), [.274, -.015, .13]); }
  const hand = (len, wd, ang, col, z) => { const hg = new T.Group(); add(T, hg, rbox(T, wd, len, .012, wd * .3), col, [0, len / 2 - .03, 0]); hg.rotation.z = -ang; hg.position.z = z; g.add(hg); return hg; };
  const hh = hand(.22, .06, Math.PI * (10 / 6), m.steel(.2), .135); add(T, hh, new T.TorusGeometry(.04, .012, 12, 32), m.steel(.2), [0, .15, 0]); hand(.34, .042, Math.PI * (10 / 30) * 1.0 + Math.PI * .02, m.steel(.2), .145); hand(.36, .012, Math.PI * (28 / 30), new T.MeshPhysicalMaterial({ color: 0xe6e8ea, metalness: 1, roughness: .2 }), .152);
  add(T, g, new T.CylinderGeometry(.03, .03, .03, 32), metal, [0, 0, .158], [Math.PI / 2, 0, 0]);
  const gl = new T.Mesh(new T.CircleGeometry(.405, 96), new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .025, roughness: 0, clearcoat: 0 })); gl.position.z = .17; g.add(gl);
  add(T, g, new T.CylinderGeometry(.075, .075, .1, 48), metal, [.6, 0, 0], [0, 0, Math.PI / 2]); add(T, g, new T.CylinderGeometry(.085, .085, .02, 48), brushed, [.66, 0, 0], [0, 0, Math.PI / 2]); add(T, g, rbox(T, .16, .24, .12, .03), metal, [.51, .17, 0]); add(T, g, rbox(T, .16, .24, .12, .03), metal, [.51, -.17, 0]);
  const link = (curve, n, first) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = curve.getPoint(u), t = curve.getTangent(u), L = new T.Group(); const len = curve.getLength() / n * .9, ang = Math.atan2(t.z, t.y);
      add(T, L, rbox(T, .13, len, .06, .018, 3), metal, [0, 0, 0]); for (const sx of [-1, 1]) add(T, L, rbox(T, .105, len, .05, .016, 3), brushed, [sx * .125, 0, -.005]); L.position.copy(p); L.rotation.set(Math.atan2(t.z, t.y), 0, 0); g.add(L); } };
  const strap = sgn => new T.CatmullRomCurve3([new T.Vector3(0, sgn * .6, -.04), new T.Vector3(0, sgn * .82, -.07), new T.Vector3(0, sgn * 1.12, -.2), new T.Vector3(0, sgn * 1.34, -.48), new T.Vector3(0, sgn * 1.36, -.88)]);
  link(strap(1), 13); link(strap(-1), 13); g.rotation.y = -.38; return { view: { az: 12, el: 6 }, fit: .98 }; }
B.sub = (T, g, m) => diveWatch(T, g, m, { bezel: '#0b0c0e', dial: ['#17181b', '#050506'], date: false });
B.subd = (T, g, m) => diveWatch(T, g, m, { bezel: '#0d2a6e', dial: ['#1f4fc2', '#0a1f5a'], date: true });
B.subg = (T, g, m) => diveWatch(T, g, m, { bezel: '#0b0c0e', dial: ['#25241d', '#080806'], date: true, gold: true });
// ---------- high-top basketball sneaker (white / red / black) ----------
B.aj1 = (T, g, m) => { const ex = (pts, depth, bevel, mat, z = 0) => { const sh = new T.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath(); const geo = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 20 }); geo.translate(0, 0, -depth / 2 + z); return add(T, g, geo, mat); };
  const smooth = (pts, tension = .2) => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), true, 'catmullrom', tension); return c.getPoints(pts.length * 16).map(p => [p.x, p.y]); };
  const white = m.leather(0xf5f3ee), red = m.leather(0xcf1230), black = m.leather(0x15151a), outsole = m.rubber(0xc8102e, .85), midsole = new T.MeshPhysicalMaterial({ color: 0xf2efe6, roughness: .6, clearcoat: .1 });
  ex(smooth([[-1.5, -.02], [-.7, -.06], [.5, -.06], [1.25, -.02], [1.52, .1], [1.5, .2], [-1.5, .2]], .1), .62, .025, outsole);                      // outsole
  ex(smooth([[-1.5, .14], [-.3, .1], [.8, .12], [1.45, .2], [1.54, .32], [1.42, .46], [.4, .48], [-.5, .54], [-1.42, .62], [-1.56, .44]], .2), .64, .05, midsole); // midsole
  const upper = smooth([[-1.4, .52], [-1.46, .9], [-1.42, 1.38], [-1.3, 1.74], [-1.0, 1.76], [-.64, 1.67], [-.4, 1.5], [-.3, 1.28], [-.2, 1.1], [.2, .95], [.6, .78], [.9, .7], [1.2, .66], [1.4, .58], [1.46, .46], [.4, .46], [-.5, .5]], .15);
  ex(upper, .34, .14, white, 0);
  ex(smooth([[.52, .45], [.58, .78], [.95, .73], [1.28, .66], [1.43, .56], [1.45, .45]], .15), .56, .06, red, 0);                                   // toe cap
  ex(smooth([[-1.44, .5], [-1.5, .95], [-1.44, 1.4], [-1.32, 1.75], [-1.12, 1.7], [-1.0, 1.2], [-.95, .8], [-.8, .52]], .15), .56, .06, red, 0);        // heel
  ex(smooth([[-.78, .86], [-.45, .64], [.1, .62], [.55, .7], [.32, .8], [-.1, .76], [-.46, .9], [-.72, 1.04]], .2), .6, .04, black, 0);               // swoosh
  ex(smooth([[-.3, 1.32], [-.18, 1.1], [.22, .97], [.56, .82], [.5, .72], [.18, .84], [-.1, .96], [-.26, 1.1], [-.4, 1.4]], .15), .56, .06, red, 0);     // eyestay
  // collar: a padded ring so the ankle opening shows
  const ringShape = new T.Shape(); ringShape.absellipse(0, 0, .6, .34, 0, Math.PI * 2, false); const hole = new T.Path(); hole.absellipse(0, 0, .44, .2, 0, Math.PI * 2, true); ringShape.holes.push(hole);
  const rg = new T.ExtrudeGeometry(ringShape, { depth: .13, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 6, curveSegments: 40 }); rg.rotateX(-Math.PI / 2); const collar = add(T, g, rg, red, [-.82, 1.67, 0], [0, 0, .12]);
  const tongue = add(T, g, rbox(T, .4, .8, .09, .045, 5), new T.MeshPhysicalMaterial({ color: 0xf6f4ee, roughness: .85, sheen: .6 }), [-.2, 1.52, 0], [0, 0, -.32]);
  for (let i = 0; i < 6; i++) { const t = i / 5, x = -.18 + t * .62, y = 1.12 - t * .3; add(T, g, new T.CylinderGeometry(.02, .02, .5, 12), m.rubber(0xfafaf6, .9), [x, y, 0], [Math.PI / 2, 0, -.5]); for (const sz of [-1, 1]) add(T, g, new T.TorusGeometry(.032, .011, 8, 20), m.steel(.2), [x - .03, y + .02, sz * .27], [0, 0, 0]); }
  add(T, g, new T.TorusGeometry(.09, .017, 10, 24), m.rubber(0xfafaf6, .9), [.04, 1.18, .12], [.2, .5, 0]); add(T, g, new T.TorusGeometry(.09, .017, 10, 24), m.rubber(0xfafaf6, .9), [.0, 1.2, -.1], [.2, -.6, 0]);
  add(T, g, new T.CylinderGeometry(.11, .11, .02, 40), m.gold(.2), [-1.0, 1.22, .3], [Math.PI / 2, 0, 0]); add(T, g, rbox(T, .26, .22, .5, .03), black, [-1.42, 1.5, 0]);
  g.rotation.y = -.72; return { view: { az: 6, el: 18 }, fit: 1.0 }; };
