const express = require('express'), crypto = require('crypto'), argon2 = require('argon2'), path = require('path');
const { db, tx, audit } = require('./db');
const PROD = process.env.NODE_ENV === 'production', BASE = process.env.BASE_URL || 'http://localhost:3000';
const app = express(); app.set('trust proxy', 1); app.use(require('compression')()); app.use(express.json({ limit: '20kb' }));
app.get('/healthz', (req, res) => res.type('text').send('ok')); // for Render health checks / an uptime pinger that keeps the free instance awake
app.locals.outbox = [];
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const E = (status, message) => Object.assign(new Error(message), { status });
const h = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const q = (sql, ...a) => db.prepare(sql).get(...a), all = (sql, ...a) => db.prepare(sql).all(...a), run = (sql, ...a) => db.prepare(sql).run(...a);
const cents = v => { if (!/^\d+(\.\d{1,2})?$/.test(String(v))) throw E(400, 'Invalid amount'); return Math.round(parseFloat(v) * 100); };

app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" }); next(); });

// ---- email (set SMTP_URL to send for real; otherwise links are logged and kept in app.locals.outbox) ----
async function mail(to, subject, text) {
  app.locals.outbox.push({ to, subject, text });
  if (process.env.SMTP_URL) { try { await require('nodemailer').createTransport(process.env.SMTP_URL).sendMail({ from: process.env.MAIL_FROM || 'no-reply@femboyadventure.local', to, subject, text }); } catch (e) { console.error('mail failed', e.message); } }
  else console.log(`[mail to ${to}] ${subject}\n${text}`);
}

// ---- rate limit ----
const hits = new Map();
const rl = (key, max, win) => { const n = Date.now(), a = (hits.get(key) || []).filter(t => n - t < win); if (a.length >= max) throw E(429, 'Too many attempts. Try again later.'); a.push(n); hits.set(key, a); };

// ---- tokens, sessions ----
const issue = (uid, kind, ttl) => { const t = crypto.randomBytes(32).toString('hex'); run('INSERT INTO tokens VALUES(?,?,?,?,0)', sha(t), uid, kind, Date.now() + ttl); return t; };
const consume = (t, kind) => { const r = q('SELECT * FROM tokens WHERE hash=? AND kind=? AND used=0 AND expires>?', sha(String(t)), kind, Date.now()); if (!r) throw E(400, 'Invalid or expired link'); run('UPDATE tokens SET used=1 WHERE hash=?', r.hash); return r.user_id; };
function mkSession(req, res, u, { remember, mfa }) {
  const t = crypto.randomBytes(32).toString('hex'), ttl = mfa ? 2 * 36e5 : remember ? 7 * 864e5 : 864e5;
  run('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)', sha(t), u.id, Date.now(), Date.now() + ttl, req.ip, String(req.headers['user-agent'] || '').slice(0, 200), mfa ? 1 : 0);
  res.append('Set-Cookie', `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ttl / 1000 | 0}${PROD ? '; Secure' : ''}`);
  run('UPDATE users SET last_login=? WHERE id=?', Date.now(), u.id);
}
app.use((req, res, next) => { // server-side session validation on every request
  const c = (req.headers.cookie || '').split(/;\s*/).map(x => x.split('=')).find(x => x[0] === 'sid');
  if (c) { const s = q('SELECT * FROM sessions WHERE hash=? AND expires>?', sha(c[1]), Date.now()); if (s) { req.sess = s; req.user = q('SELECT * FROM users WHERE id=?', s.user_id); } }
  next();
});
function active(u) { // blocks suspended/banned accounts and clears expired temporary bans
  if (u.status === 'active') return;
  if (u.ban_until && u.ban_until < Date.now()) { run("UPDATE users SET status='active',ban_until=NULL,ban_reason=NULL WHERE id=?", u.id); u.status = 'active'; return; }
  throw E(403, `Account ${u.status}${u.ban_until ? ' until ' + new Date(u.ban_until).toISOString() : ''}${u.ban_reason ? ': ' + u.ban_reason : ''}`);
}
const needUser = req => { if (!req.user || req.user.role === 'admin' && !req.sess.mfa) throw E(401, 'Please log in'); active(req.user); if (!req.user.email_verified) throw E(403, 'Verify your email first'); return req.user; };
const adm = [(req, res, next) => { try { if (!req.user || req.user.role !== 'admin' || !req.sess.mfa) throw E(403, 'Admin access required'); active(req.user); next(); } catch (e) { next(e); } }];

// ---- password + TOTP (admin MFA) ----
const A2 = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const strong = p => typeof p === 'string' && p.length >= 10 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32 = buf => { let bits = '', o = ''; for (const b of buf) bits += b.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) o += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return o; };
const unb32 = s => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const a = []; for (let i = 0; i + 8 <= bits.length; i += 8) a.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(a); };
const totp = (secret, t = Date.now()) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const d = crypto.createHmac('sha1', unb32(secret)).update(c).digest(), o = d[19] & 15;
  return String((((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) % 1e6).padStart(6, '0'); };
const totpOk = (secret, code) => [-1, 0, 1].some(w => totp(secret, Date.now() + w * 30000) === String(code));

// ---- registration, email verification, login ----
const demoAmt = () => { const v = +((q("SELECT value FROM settings WHERE key='demo_amount'") || {}).value); return Number.isInteger(v) && v > 0 ? v : 100000; };
const grantBoxes = db.transaction(uid => { for (let s = 1; s <= 3; s++) run('INSERT OR IGNORE INTO boxes(user_id,slot,created) VALUES(?,?,?)', uid, s, Date.now()); });
const createUser = db.transaction((un, em, hash, extra = {}) => {
  const r = run('INSERT INTO users(username,email,pass_hash,provider,google_id,email_verified,created) VALUES(?,?,?,?,?,?,?)', un, em, hash, extra.provider || 'password', extra.gid || null, extra.verified ? 1 : 0, Date.now());
  run('INSERT INTO wallets(user_id,wid) VALUES(?,?)', r.lastInsertRowid, 'W-' + crypto.randomBytes(6).toString('hex').toUpperCase()); // real balance starts at $0.00
  tx(Number(r.lastInsertRowid), 'demo', demoAmt(), 'demo_grant', { ref: 'signup', idem: 'demo_grant:' + r.lastInsertRowid }); // every new account starts with a demo balance
  if (extra.verified) grantBoxes(r.lastInsertRowid);
  return Number(r.lastInsertRowid);
});
app.post('/api/auth/register', h(async (req, res) => {
  rl('reg' + req.ip, 10, 36e5);
  const { username, email, password, confirm, terms, privacy } = req.body;
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username || '')) throw E(400, 'Username must be 3-20 letters, numbers or _');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '') || email.length > 120) throw E(400, 'Invalid email');
  if (!strong(password)) throw E(400, 'Password needs 10+ characters with upper case, lower case and a number');
  if (password !== confirm) throw E(400, 'Passwords do not match');
  if (!terms || !privacy) throw E(400, 'You must accept the terms and the privacy policy');
  if (q('SELECT 1 FROM users WHERE email=?', email)) throw E(409, 'Email already registered');
  if (q('SELECT 1 FROM users WHERE username=?', username)) throw E(409, 'Username not available');
  const id = createUser(username, email, await argon2.hash(password, A2));
  await mail(email, 'Verify your email', `${BASE}/?verify=${issue(id, 'verify', 864e5)}`);
  res.json({ ok: true, message: 'Account created. Check your email to verify it.' });
}));
app.post('/api/auth/verify', h(async (req, res) => {
  const id = consume(req.body.token, 'verify');
  run('UPDATE users SET email_verified=1 WHERE id=?', id); grantBoxes(id); // exactly 3 boxes, enforced by UNIQUE(user_id,promo,slot)
  res.json({ ok: true });
}));
app.post('/api/auth/login', h(async (req, res) => {
  const { identifier = '', password = '', remember } = req.body; rl('login' + req.ip + identifier, 10, 9e5);
  const u = q('SELECT * FROM users WHERE (email=? OR username=?) AND role!=\'admin\'', identifier, identifier);
  if (!u || !u.pass_hash || !await argon2.verify(u.pass_hash, password)) throw E(401, 'Incorrect credentials');
  if (!u.email_verified) throw E(403, 'Email not verified');
  active(u);
  mkSession(req, res, u, { remember }); res.json({ ok: true });
}));
app.post('/api/auth/logout', (req, res) => { if (req.sess) run('DELETE FROM sessions WHERE hash=?', req.sess.hash); res.append('Set-Cookie', 'sid=; Max-Age=0; Path=/'); res.json({ ok: true }); });
app.post('/api/auth/forgot', h(async (req, res) => {
  rl('forgot' + req.ip, 5, 36e5);
  const u = q('SELECT * FROM users WHERE email=? AND pass_hash IS NOT NULL AND role!=\'admin\'', req.body.email || '');
  if (u) await mail(u.email, 'Reset your password', `${BASE}/?reset=${issue(u.id, 'reset', 36e5)}`);
  res.json({ ok: true, message: 'If that email is registered, a reset link has been sent.' }); // never reveals whether the email exists
}));
app.post('/api/auth/reset', h(async (req, res) => {
  const { token, password, confirm } = req.body;
  if (!strong(password)) throw E(400, 'Password needs 10+ characters with upper case, lower case and a number');
  if (password !== confirm) throw E(400, 'Passwords do not match');
  const id = consume(token, 'reset');
  run('UPDATE users SET pass_hash=? WHERE id=?', await argon2.hash(password, A2), id);
  run('DELETE FROM sessions WHERE user_id=?', id); // password change ends every session
  res.json({ ok: true });
}));

// ---- Google OAuth 2.0 (needs GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET; untested without real credentials) ----
const G = () => { if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) throw E(503, 'Google login is not configured'); return { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET, cb: BASE + '/api/auth/google/callback' }; };
app.get('/api/auth/google', h((req, res) => { const g = G(), st = crypto.randomBytes(16).toString('hex');
  res.append('Set-Cookie', `gst=${st}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`);
  res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: g.id, redirect_uri: g.cb, response_type: 'code', scope: 'openid email profile', state: st })); }));
app.get('/api/auth/google/callback', h(async (req, res) => {
  const g = G(), c = (req.headers.cookie || '').match(/gst=([a-f0-9]+)/); if (!c || c[1] !== req.query.state) throw E(400, 'Invalid state');
  const tok = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code: req.query.code, client_id: g.id, client_secret: g.secret, redirect_uri: g.cb, grant_type: 'authorization_code' }) })).json();
  const p = await (await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok.id_token || ''))).json(); // Google validates the signature
  if (p.aud !== g.id || p.email_verified !== 'true') throw E(400, 'Google account could not be verified');
  let u = q('SELECT * FROM users WHERE google_id=?', p.sub);
  if (!u) { const ex = q('SELECT * FROM users WHERE email=? AND role!=\'admin\'', p.email);
    if (ex) { if (!ex.email_verified) run('UPDATE users SET pass_hash=NULL WHERE id=?', ex.id); // drop a never-verified password so a squatter cannot keep access
      run("UPDATE users SET google_id=?,email_verified=1,provider='google' WHERE id=?", p.sub, ex.id); grantBoxes(ex.id); u = q('SELECT * FROM users WHERE id=?', ex.id); }
    else { let un = (p.email.split('@')[0].replace(/\W/g, '').slice(0, 14) || 'player'); while (q('SELECT 1 FROM users WHERE username=?', un)) un += crypto.randomInt(10); u = q('SELECT * FROM users WHERE id=?', createUser(un, p.email, null, { provider: 'google', gid: p.sub, verified: true })); } }
  active(u); mkSession(req, res, u, { remember: true }); res.redirect('/');
}));

// ---- account ----
app.get('/api/me', h((req, res) => { const u = needUser(req), w = q('SELECT * FROM wallets WHERE user_id=?', u.id);
  res.json({ disabled: [...DISABLED], id: u.id, username: u.username, email: u.email, provider: u.provider, wallet: { id: w.wid, cash: w.cash, demo: w.demo }, demo_amount: demoAmt(), rg: { break_until: u.break_until, wager_limit: u.wager_limit } }); }));
app.get('/api/transactions', h((req, res) => { const u = needUser(req), pg = Math.max(0, +req.query.page || 0), cat = req.query.category;
  res.json(all(`SELECT id,category,bucket,amount,bal_after,status,ref,reason,created FROM ledger WHERE user_id=? ${cat ? 'AND category=?' : ''} ORDER BY id DESC LIMIT 20 OFFSET ?`, ...[u.id, ...(cat ? [cat] : []), pg * 20])); }));
app.get('/api/sessions', h((req, res) => { const u = needUser(req);
  res.json(all('SELECT substr(hash,1,12) id,created,expires,ip,ua FROM sessions WHERE user_id=? AND expires>? ORDER BY created DESC', u.id, Date.now()).map(s => ({ ...s, current: req.sess.hash.startsWith(s.id) }))); }));
app.delete('/api/sessions/:id', h((req, res) => { const u = needUser(req); run("DELETE FROM sessions WHERE user_id=? AND substr(hash,1,12)=?", u.id, req.params.id); res.json({ ok: true }); }));
app.post('/api/rg', h((req, res) => { const u = needUser(req), { break_hours, wager_limit } = req.body;
  if (break_hours) { const hrs = Math.min(+break_hours || 0, 24 * 365); run('UPDATE users SET break_until=? WHERE id=?', Date.now() + hrs * 36e5, u.id); }
  if (wager_limit !== undefined) run('UPDATE users SET wager_limit=? WHERE id=?', wager_limit === null || wager_limit === '' ? null : cents(wager_limit), u.id);
  res.json({ ok: true }); }));

// ---- starter boxes: result is generated and committed on the server before the client animates anything ----
app.get('/api/boxes', h((req, res) => { const u = needUser(req); res.json(all('SELECT id,slot,opened,reward FROM boxes WHERE user_id=? ORDER BY slot', u.id)); }));
const openBox = db.transaction((uid, bid) => {
  const b = q('SELECT * FROM boxes WHERE id=? AND user_id=?', bid, uid); if (!b) throw E(404, 'Box not found');
  const r = crypto.randomInt(0, 10000), reward = r < 100 ? 400 : r < 4600 ? 20 : 1; // 1% $4.00, 45% $0.20, 54% $0.01 (unbiased)
  if (run('UPDATE boxes SET opened=?,reward=? WHERE id=? AND opened IS NULL', Date.now(), reward, bid).changes !== 1) throw E(409, 'Box already opened');
  const bucket = 'cash'; // welcome box rewards always go straight to the real balance
  const t = tx(uid, bucket, reward, 'starter_box', { ref: 'box:' + bid, idem: 'box:' + bid });
  run('UPDATE boxes SET tx_id=? WHERE id=?', t.id, bid);
  return { reward, bucket, roll: r };
});
app.post('/api/boxes/:id/open', h((req, res) => { const u = needUser(req); res.json(openBox(u.id, +req.params.id)); }));

// ---- demo balance: play money, refillable whenever the player wants (tops up to the demo amount) ----
const demoTopUp = db.transaction(uid => { const w = q('SELECT demo FROM wallets WHERE user_id=?', uid), amt = demoAmt();
  if (w.demo >= amt) return { added: 0, demo: w.demo };
  tx(uid, 'demo', amt - w.demo, 'demo_refill', { ref: 'refill' }); return { added: amt - w.demo, demo: amt }; });
app.post('/api/demo/refill', h((req, res) => { const u = needUser(req); rl('demo' + u.id, 30, 6e4); res.json(demoTopUp(u.id)); }));
// ---- item artwork manifest: the first file found wins (webp > png > jpg > svg), so you can drop your own images into public/items/ ----
app.get('/api/items', h((req, res) => { const fs = require('fs'), dir = path.join(__dirname, 'public', 'items'), rank = ['webp', 'png', 'jpg', 'jpeg', 'svg'], out = {};
  let files = []; try { files = fs.readdirSync(dir); } catch (e) {}
  for (const f of files) { const m = /^([a-z0-9-]+)\.(webp|png|jpe?g|svg)$/i.exec(f); if (!m) continue; const k = m[1].toLowerCase(), r = rank.indexOf(m[2].toLowerCase()); if (!(k in out) || r < out[k].r) out[k] = { r, f }; }
  res.set('Cache-Control', 'no-cache'); res.json(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, '/items/' + v.f]))); }));

// ---- provably fair seeds + the dice game (the real server-side game) ----
const newSeed = (uid, client) => { const s = crypto.randomBytes(32).toString('hex'); run('UPDATE seeds SET active=0 WHERE user_id=?', uid); run('INSERT INTO seeds(user_id,server_seed,hash,client_seed,created) VALUES(?,?,?,?,?)', uid, s, sha(s), client || crypto.randomBytes(8).toString('hex'), Date.now()); };
const seed = uid => { let s = q('SELECT * FROM seeds WHERE user_id=? AND active=1', uid); if (!s) { newSeed(uid); s = q('SELECT * FROM seeds WHERE user_id=? AND active=1', uid); } return s; };
app.get('/api/fair', h((req, res) => { const u = needUser(req), s = seed(u.id);
  res.json({ server_seed_hash: s.hash, client_seed: s.client_seed, nonce: s.nonce, previous: all('SELECT server_seed,hash,client_seed,nonce FROM seeds WHERE user_id=? AND active=0 ORDER BY id DESC LIMIT 10', u.id) }); }));
app.post('/api/fair/rotate', h((req, res) => { const u = needUser(req); seed(u.id); const cs = String(req.body.client_seed || '').slice(0, 64) || null; newSeed(u.id, cs); res.json({ ok: true }); }));
const roll = (serverSeed, clientSeed, nonce) => Math.floor(parseInt(crypto.createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}`).digest('hex').slice(0, 8), 16) / 4294967296 * 10000); // 0..9999
const playDice = db.transaction((u, wager, target, over, bucket) => {
  gate(u, wager, bucket);
  const s = seed(u.id), nonce = s.nonce, rtp = q("SELECT rtp_bp FROM games WHERE game='dice'").rtp_bp;
  if (target < 1 || target > 9990) throw E(400, 'Target must be between 0.01 and 99.90'); const outcomes = over ? 9999 - target : target; if (outcomes < 1) throw E(400, 'Win chance is too small');
  const r = roll(s.server_seed, s.client_seed, nonce), win = over ? r > target : r < target, payout = win ? Math.floor(wager * rtp / outcomes) : 0;
  run('UPDATE seeds SET nonce=nonce+1 WHERE id=?', s.id);
  tx(u.id, bucket, -wager, 'game_wager', { ref: `dice:${s.id}:${nonce}` });
  if (payout) tx(u.id, bucket, payout, 'game_payout', { ref: `dice:${s.id}:${nonce}`, idem: `payout:${s.id}:${nonce}` });
  run('INSERT INTO rounds(user_id,game,bucket,wager,payout,seed_id,nonce,roll,detail,created) VALUES(?,?,?,?,?,?,?,?,?,?)', u.id, 'dice', bucket, wager, payout, s.id, nonce, r, JSON.stringify({ target, over }), Date.now());
  return { roll: r / 100, win, payout, nonce, server_seed_hash: s.hash, client_seed: s.client_seed };
});
app.post('/api/games/dice', h((req, res) => { const u = needUser(req), { wager, target, over, bucket } = req.body;
  const w = cents(wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); const t = Math.round(+target * 100);
  if (!Number.isInteger(t)) throw E(400, 'Invalid target'); res.json(playDice(u, w, t, !!over, bucketOf(req.body))); }));

// ---- admin ----
app.post('/api/admin/login', h(async (req, res) => {
  const { email = '', password = '', code = '' } = req.body; rl('adm' + req.ip, 5, 9e5);
  const u = q("SELECT * FROM users WHERE email=? AND role='admin'", email);
  if (!u || !await argon2.verify(u.pass_hash, password) || !totpOk(u.totp_secret, code)) { audit(u && u.id, 'admin_login_failed', u && u.id, { ip: req.ip }); throw E(401, 'Incorrect credentials'); }
  mkSession(req, res, u, { mfa: true }); audit(u.id, 'admin_login', u.id, { ip: req.ip }); res.json({ ok: true });
}));
app.get('/api/admin/stats', ...adm, h((req, res) => { const d = Date.now() - (+req.query.days || 30) * 864e5;
  const sum = c => q("SELECT COALESCE(SUM(amount),0) s FROM ledger WHERE category=? AND bucket='cash' AND created>?", c, d).s; // demo play money is excluded from every financial figure
  const wag = -sum('game_wager'), pay = sum('game_payout');
  res.json({ users: q('SELECT COUNT(*) n FROM users WHERE role=\'user\'').n, verified: q('SELECT COUNT(*) n FROM users WHERE role=\'user\' AND email_verified=1').n, restricted: q("SELECT COUNT(*) n FROM users WHERE status!='active'").n,
    new_users: q('SELECT COUNT(*) n FROM users WHERE created>?', d).n, admin_credits: sum('admin_credit'), admin_deductions: -sum('admin_deduction'), starter_rewards: sum('starter_box'), wagers: wag, payouts: pay,
    game_revenue: wag - pay, wallet_liabilities: q('SELECT COALESCE(SUM(cash),0) s FROM wallets').s, recent: all('SELECT id,user_id,category,amount,created FROM ledger ORDER BY id DESC LIMIT 10') }); }));
app.get('/api/admin/users', ...adm, h((req, res) => { const { q: s = '', status = '' } = req.query, pg = Math.max(0, +req.query.page || 0), like = `%${s}%`;
  res.json(all(`SELECT u.id,username,email,status,email_verified,created,last_login,w.cash,w.demo FROM users u JOIN wallets w ON w.user_id=u.id WHERE role='user' AND (username LIKE ? OR email LIKE ? OR u.id=?) ${status ? 'AND status=?' : ''} ORDER BY u.id DESC LIMIT 20 OFFSET ?`, ...[like, like, +s || -1, ...(status ? [status] : []), pg * 20])); }));
app.get('/api/admin/users/:id', ...adm, h((req, res) => { const id = +req.params.id, u = q('SELECT id,username,email,provider,created,last_login,email_verified,status,ban_until,ban_reason FROM users WHERE id=?', id); if (!u) throw E(404, 'No such user');
  const t = c => q("SELECT COALESCE(SUM(amount),0) s FROM ledger WHERE user_id=? AND category=? AND bucket='cash'", id, c).s;
  res.json({ user: u, wallet: q('SELECT * FROM wallets WHERE user_id=?', id), totals: { admin_credits: t('admin_credit'), admin_deductions: -t('admin_deduction'), starter: t('starter_box'), wagers: -t('game_wager'), payouts: t('game_payout') },
    ledger: all('SELECT * FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 30', id), boxes: all('SELECT * FROM boxes WHERE user_id=?', id), notes: all('SELECT * FROM notes WHERE user_id=? ORDER BY id DESC', id),
    moderation: all("SELECT * FROM audit WHERE target_user=? AND action IN ('ban','unban') ORDER BY id DESC", id), logins: all('SELECT created,ip FROM sessions WHERE user_id=? ORDER BY created DESC LIMIT 10', id) }); }));
app.post('/api/admin/wallet', ...adm, h((req, res) => {
  const { userId, type, bucket, category, reason, amount, confirm, idem } = req.body, c = cents(amount);
  if (!['credit', 'deduct'].includes(type) || !['cash', 'demo'].includes(bucket)) throw E(400, 'Bad type or bucket');
  if (!['manual_credit', 'promotional', 'compensation', 'reward', 'correction'].includes(category)) throw E(400, 'Bad category');
  if (!reason || reason.length < 3 || !c) throw E(400, 'Amount and reason are required');
  const w = q('SELECT w.*,u.username FROM wallets w JOIN users u ON u.id=w.user_id WHERE user_id=? AND role=\'user\'', +userId); if (!w) throw E(404, 'No such user');
  const delta = type === 'credit' ? c : -c, after = w[bucket] + delta;
  if (after < 0) throw E(400, 'This deduction would make the balance negative');
  if (!confirm) return res.json({ preview: { user: w.username, bucket, current: w[bucket], change: delta, after, reason } }); // confirmation summary
  const t = db.transaction(() => { const x = tx(w.user_id, bucket, delta, type === 'credit' ? 'admin_credit' : 'admin_deduction', { adminId: req.user.id, reason, ref: category, idem: idem || undefined });
    if (!x.duplicate) audit(req.user.id, 'wallet_' + type, w.user_id, { bucket, amount: delta, reason, category, tx: x.id }); return x; })();
  res.json({ ok: true, tx: t });
}));
app.post('/api/admin/ban', ...adm, h((req, res) => { const { userId, duration, reason } = req.body, map = { '24h': 864e5, '7d': 7 * 864e5, '30d': 30 * 864e5, '90d': 90 * 864e5, permanent: null };
  if (!(duration in map) || !reason) throw E(400, 'Duration and reason are required'); const u = q("SELECT * FROM users WHERE id=? AND role='user'", +userId); if (!u) throw E(404, 'No such user');
  run('UPDATE users SET status=?,ban_until=?,ban_reason=? WHERE id=?', duration === 'permanent' ? 'banned' : 'suspended', map[duration] ? Date.now() + map[duration] : null, reason, u.id);
  run('DELETE FROM sessions WHERE user_id=?', u.id); audit(req.user.id, 'ban', u.id, { duration, reason }); res.json({ ok: true }); }));
app.post('/api/admin/unban', ...adm, h((req, res) => { const u = q("SELECT * FROM users WHERE id=? AND role='user'", +req.body.userId); if (!u) throw E(404, 'No such user');
  run("UPDATE users SET status='active',ban_until=NULL,ban_reason=NULL WHERE id=?", u.id); audit(req.user.id, 'unban', u.id, { reason: req.body.reason || '' }); res.json({ ok: true }); }));
app.post('/api/admin/note', ...adm, h((req, res) => { if (!req.body.note) throw E(400, 'Empty note'); run('INSERT INTO notes(user_id,admin_id,note,created) VALUES(?,?,?,?)', +req.body.userId, req.user.id, String(req.body.note).slice(0, 1000), Date.now()); audit(req.user.id, 'note', +req.body.userId, {}); res.json({ ok: true }); }));
app.get('/api/admin/audit', ...adm, h((req, res) => res.json(all('SELECT * FROM audit ORDER BY id DESC LIMIT 30 OFFSET ?', Math.max(0, +req.query.page || 0) * 30))));
app.get('/api/admin/starter', ...adm, h((req, res) => res.json({ distributed: q('SELECT COUNT(*) n FROM boxes').n, opened: q('SELECT COUNT(*) n FROM boxes WHERE opened IS NOT NULL').n, users: q('SELECT COUNT(DISTINCT user_id) n FROM boxes').n,
  total_rewards: q('SELECT COALESCE(SUM(reward),0) s FROM boxes').s, by_reward: all('SELECT reward,COUNT(*) n FROM boxes WHERE opened IS NOT NULL GROUP BY reward'),
  expected_per_box_cents: 13.54, history: all('SELECT b.*,u.username FROM boxes b JOIN users u ON u.id=b.user_id ORDER BY b.id DESC LIMIT 30') })));
app.get('/api/admin/games', ...adm, h((req, res) => res.json(all("SELECT g.game,g.rtp_bp,COUNT(r.id) rounds,COALESCE(SUM(r.wager),0) wagered,COALESCE(SUM(r.payout),0) paid FROM games g LEFT JOIN rounds r ON r.game=g.game AND r.bucket='cash' GROUP BY g.game"))));
app.post('/api/admin/rtp', ...adm, h((req, res) => { const bp = +req.body.rtp_bp; if (!Number.isInteger(bp) || bp < 5000 || bp > 9990 || !req.body.reason) throw E(400, 'RTP must be 50.00% to 99.90% with a reason');
  run('UPDATE games SET rtp_bp=? WHERE game=?', bp, req.body.game); audit(req.user.id, 'rtp_change', null, req.body); res.json({ ok: true }); })); // applies to future rounds only


// ================= ALL GAMES, SERVER-SIDE =================
// Every outcome comes from HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${block}`): 8 floats in [0,1) per block, read in order.
const stream = (ss, cs, nonce) => { let blk = 0, buf = [], i = 0; return () => { if (i >= buf.length) { const d = crypto.createHmac('sha256', ss).update(`${cs}:${nonce}:${blk++}`).digest(); buf = []; for (let k = 0; k < 32; k += 4) buf.push(d.readUInt32BE(k) / 4294967296); i = 0; } return buf[i++]; }; };
const rtpOf = g => q('SELECT rtp_bp FROM games WHERE game=?', g).rtp_bp / 10000;
const C = (n, r) => { let x = 1; for (let i = 0; i < r; i++) x = x * (n - i) / (i + 1); return x; };
const bucketOf = b => b && b.bucket === 'demo' ? 'demo' : 'cash';
function gate(u, wager, bucket = 'cash') {
  if (u.break_until && u.break_until > Date.now()) throw E(403, 'You are on a break');
  // the daily wager limit protects REAL money, so it only counts and applies to the cash balance
  if (u.wager_limit && bucket === 'cash') { const d = q("SELECT COALESCE(SUM(-amount),0) s FROM ledger WHERE user_id=? AND category='game_wager' AND bucket='cash' AND created>?", u.id, Date.now() - 864e5).s; if (d + wager > u.wager_limit) throw E(403, 'Daily wager limit reached'); }
}
const WR = [0, 1.5, 0, 1.7, 0, 2, 0, 1.5, 0, 1.7, 0, 3, 0, 1.5, 0, 2, 0, 1.7, 0, 5], WAVG = WR.reduce((a, b) => a + b, 0) / 20;
const PR = { low: [6, 2.5, 1.4, 1.1, .9, .6, .4, .6, .9, 1.1, 1.4, 2.5, 6], med: [20, 5, 2, 1.2, .6, .4, .3, .4, .6, 1.2, 2, 5, 20], high: [100, 15, 4, 1.5, .4, .2, .1, .2, .4, 1.5, 4, 15, 100] };
const plinkoMults = (risk, rtp) => { const R = PR[risk]; const k = rtp / R.reduce((a, v, i) => a + v * C(12, i) / 4096, 0); return R.map(v => v * k); };
// keno risk levels: every risk pays the same total (RTP) but spreads it differently. A hit count h pays in proportion to P(h)^-a,
// starting from h0 hits: low = frequent small wins, med = balanced, high = only the top hits pay, and they pay a lot.
const KR = { low: { a: .55, f: .3 }, med: { a: .8, f: .45 }, high: { a: 1, f: .8 } };
const kenoP = (n, h) => C(n, h) * C(40 - n, 10 - h) / C(40, 10);
const kenoMult = (n, h, rtp, risk = 'med') => { const R = KR[risk]; if (!R) throw E(400, 'Risk must be low, med or high');
  const h0 = Math.max(1, Math.ceil(n * R.f)), wt = x => Math.pow(kenoP(n, x), -R.a); if (h < h0) return 0;
  let s = 0; for (let x = h0; x <= n; x++) s += kenoP(n, x) * wt(x); return rtp * wt(h) / s; };
const ITM = { pack: ['Pokémon Booster Pack', 5], steam: ['Steam Gift Card', 20], cup: ['Stanley Quencher', 45], aj1: ['Air Jordan 1 Retro High', 180], app: ['AirPods Pro 3', 249], w11: ['Apple Watch Series 11', 399], sw2: ['Nintendo Switch 2', 499], i17: ['iPhone 17', 799], i17p: ['iPhone 17 Pro', 1099], i17m: ['iPhone 17 Pro Max', 1199], gold: ['Gold Bar 1 oz', 4440], sub: ['Rolex Submariner', 10050], subd: ['Rolex Submariner Date', 11350], subg: ['Rolex Submariner Gold', 50900] }; // item key = artwork file name in public/items/
const CS = [{ n: 'Rookie', it: [['pack', .5], ['steam', .3], ['cup', .12], ['aj1', .06], ['app', .019], ['i17', .001]] }, { n: 'Tech', it: [['steam', .35], ['app', .3], ['w11', .2], ['sw2', .1], ['i17p', .04], ['i17m', .01]] },
  { n: 'Apple', it: [['app', .45], ['w11', .3], ['i17', .15], ['i17p', .06], ['i17m', .03], ['sub', .01]] }, { n: 'Time', it: [['aj1', .55], ['sw2', .25], ['i17p', .14], ['gold', .04], ['sub', .015], ['subd', .005]] },
  { n: 'Gold Rush', it: [['cup', .55], ['aj1', .3], ['app', .1], ['gold', .035], ['subd', .01], ['subg', .005]] }];
CS.forEach(c => { c.it = c.it.map(([k, p]) => ({ k, n: ITM[k][0], v: ITM[k][1] * 100, p })).sort((a, b) => a.v - b.v); c.ev = c.it.reduce((a, x) => a + x.p * x.v, 0); });
const SWEET = require('./sweet');
// Games switched off for now (set DISABLED_GAMES=a,b to change, or DISABLED_GAMES= to enable everything). The code stays; the menu, home and routes hide them.
const DISABLED = new Set(String(process.env.DISABLED_GAMES == null ? 'sweet' : process.env.DISABLED_GAMES).split(',').map(x => x.trim()).filter(Boolean));
const lim = (rf, rtp, p, w) => { const t = Math.round(+p.target * 100) / 100; if (!(t >= 1.01 && t <= 1000)) throw E(400, 'Target must be 1.01 to 1000');
  const r = Math.max(1, Math.floor(Math.min(1e6, rtp / (1 - rf())) * 100) / 100); return { payout: r >= t ? Math.floor(w * t) : 0, detail: { result: r, target: t } }; };
// Sweet Cascade (6x5 candy slot, see sweet.js). `w` is what was charged (1x the bet, or 100x for the bonus buy); every amount below is scaled so the admin RTP holds in each mode.
const sweetGame = (rf, rtp, p, w) => { const mode = p.mode === 'buy' ? 'buy' : 'base', r = SWEET.play(rf, mode), f = w * rtp / SWEET.RAW[mode], m = x => Math.floor(f * x);
  const sp = s => ({ steps: s.steps.map(t => ({ grid: t.grid, fresh: t.fresh, wins: t.wins.map(x => ({ sym: x.sym, count: x.count, pay: m(x.pay) })) })), base: m(s.base), scatPay: m(s.scatPay), bsum: s.bsum, win: m(s.win), scat: s.scat });
  return { payout: m(r.mult), detail: { mode, fs: r.fsCount, mult: +r.mult.toFixed(2), scat: r.main.scat, capped: r.capped }, events: { main: sp(r.main), bonus: r.bonus.map(sp), fs: r.fsCount, capped: r.capped, mode } }; };
const GAMES = {
  limbo: lim, crash: lim, // crash here auto-cashes out at your target; the crash point is drawn the same provably-fair way
  flip: (rf, rtp, p, w) => { if (!['heads', 'tails'].includes(p.pick)) throw E(400, 'Pick heads or tails'); const o = rf() < .5 ? 'heads' : 'tails'; return { payout: o === p.pick ? Math.floor(w * 2 * rtp) : 0, detail: { outcome: o } }; },
  wheel: (rf, rtp, p, w) => { const i = Math.floor(rf() * 20), m = WR[i] * rtp / WAVG; return { payout: Math.floor(w * m), detail: { segment: i, mult: m } }; },
  plinko: (rf, rtp, p, w) => { const R = PR[p.risk]; if (!R) throw E(400, 'Risk must be low, med or high'); let g = 0; const path = []; for (let i = 0; i < 12; i++) { const b = rf() < .5 ? 0 : 1; g += b; path.push(b); }
    const m = plinkoMults(p.risk, rtp)[g]; return { payout: Math.floor(w * m), detail: { path, bucket: g, mult: m } }; },
  keno: (rf, rtp, p, w) => { const raw = Array.isArray(p.picks) ? p.picks.map(Number) : String(p.picks || '').split(',').map(Number), pk = [...new Set(raw)];
    if (pk.length < 1 || pk.length > 10 || pk.length !== raw.length || pk.some(x => !Number.isInteger(x) || x < 1 || x > 40)) throw E(400, 'Pick 1 to 10 different numbers from 1 to 40');
    const a = Array.from({ length: 40 }, (_, i) => i + 1); for (let i = 0; i < 10; i++) { const j = i + Math.floor(rf() * (40 - i)); [a[i], a[j]] = [a[j], a[i]]; }
    const d = a.slice(0, 10), h = pk.filter(x => d.includes(x)).length, n = pk.length, m = kenoMult(n, h, rtp, p.risk || 'med');
    return { payout: Math.floor(w * m), detail: { picks: pk, drawn: d, hits: h, mult: m, risk: p.risk || 'med' } }; },
  sweet: sweetGame,
  baccarat: (rf, rtp, p, w) => { if (!['player', 'banker', 'tie'].includes(p.side)) throw E(400, 'Bet on player, banker or tie');
    const card = () => 1 + Math.floor(rf() * 13), v = c => c > 9 ? 0 : c, tt = h => h.reduce((a, c) => a + v(c), 0) % 10, P = [card(), card()], B = [card(), card()], p0 = tt(P), b0 = tt(B);
    if (p0 < 8 && b0 < 8) { if (p0 <= 5) { const x = v(P[2] = card()); if (b0 <= 2 || (b0 === 3 && x !== 8) || (b0 === 4 && x > 1 && x < 8) || (b0 === 5 && x > 3 && x < 8) || (b0 === 6 && x > 5 && x < 8)) B.push(card()); } else if (b0 <= 5) B.push(card()); }
    const pt = tt(P), bt = tt(B), o = pt > bt ? 'player' : bt > pt ? 'banker' : 'tie', PW = .4462, BW = .4586, TW = .0952, ret = p.side === 'tie' ? rtp / TW : (rtp - TW) / (p.side === 'player' ? PW : BW);
    return { payout: o === p.side ? Math.floor(w * ret) : (o === 'tie' ? w : 0), detail: { player: P, banker: B, pt, bt, outcome: o } }; },
  cases: (rf, rtp, p) => { const r = rf(); let s = 0, it = p.c.it[0]; for (const x of p.c.it) { s += x.p; if (r < s) { it = x; break; } } return { payout: it.v, detail: { item: it.n, key: it.k, value: it.v } }; },
};
const instant = (game, fn) => db.transaction((u, wager, bucket, p) => {
  gate(u, wager, bucket); const s = seed(u.id), nonce = s.nonce, rtp = rtpOf(game), o = fn(stream(s.server_seed, s.client_seed, nonce), rtp, p, wager), ref = `${game}:${s.id}:${nonce}`;
  run('UPDATE seeds SET nonce=nonce+1 WHERE id=?', s.id); tx(u.id, bucket, -wager, 'game_wager', { ref });
  if (o.payout) tx(u.id, bucket, o.payout, 'game_payout', { ref, idem: 'payout:' + ref });
  run('INSERT INTO rounds(user_id,game,bucket,wager,payout,seed_id,nonce,roll,detail,created) VALUES(?,?,?,?,?,?,?,?,?,?)', u.id, game, bucket, wager, o.payout, s.id, nonce, null, JSON.stringify(o.detail), Date.now());
  return { ...o, wager, nonce, server_seed_hash: s.hash, client_seed: s.client_seed };
});
const INST = Object.fromEntries(Object.keys(GAMES).map(k => [k, instant(k, GAMES[k])]));
app.get('/api/cases', h((req, res) => { needUser(req); const rtp = rtpOf('cases'); res.json(CS.map((c, i) => ({ i, name: c.n, price: Math.round(c.ev / rtp), items: c.it }))); }));
app.get('/api/game-info', h((req, res) => { needUser(req);
  const keno = {}; for (const k of Object.keys(KR)) { keno[k] = {}; for (let n = 1; n <= 10; n++) keno[k][n] = Array.from({ length: n + 1 }, (_, hits) => +kenoMult(n, hits, rtpOf('keno'), k).toFixed(2)); }
  const plinko = {}; for (const r of Object.keys(PR)) plinko[r] = plinkoMults(r, rtpOf('plinko')).map(v => +v.toFixed(2));
  const wheel = WR.map(v => +(v * rtpOf('wheel') / WAVG).toFixed(2));
  res.json({ rtp: { roulette: rtpOf('roulette'), hilo: rtpOf('hilo'), tower: rtpOf('tower'), diamonds: rtpOf('diamonds') }, diamonds: DIA.map(x => +(x * rtpOf('diamonds') / DIA_EV).toFixed(2)), mines_rtp: rtpOf('mines'), dice_rtp_bp: q("SELECT rtp_bp FROM games WHERE game='dice'").rtp_bp, keno, plinko, wheel, sweet: SWEET.info(rtpOf('sweet')) }); }));
// plinko in bulk: up to 100 balls in ONE request/transaction (kind to a free-tier CPU). Each ball is still its own round with its own nonce.
const plinkoBatch = db.transaction((u, w, bucket, p, n) => { const balls = []; let stopped = null;
  for (let i = 0; i < n; i++) { try { balls.push(INST.plinko(u, w, bucket, p)); } catch (e) { if (!balls.length) throw e; stopped = e.message; break; } }
  return { balls, stopped }; });
app.post('/api/games/plinko/batch', h((req, res) => { const u = needUser(req), b = req.body, w = cents(b.wager), n = Math.max(1, Math.min(100, Math.floor(+b.count || 1)));
  if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(plinkoBatch(u, w, bucketOf(b), b, n)); }));
app.post('/api/games/:name', h((req, res) => { const u = needUser(req), n = req.params.name, b = req.body;
  if (n === 'cases') { const c = CS[+b.case]; if (!c) throw E(404, 'No such case'); return res.json(INST.cases(u, Math.round(c.ev / rtpOf('cases')), bucketOf(b), { c })); }
  if (!INST[n]) throw E(404, 'No such game'); if (DISABLED.has(n)) throw E(503, 'This game is temporarily unavailable'); if (n === 'roulette') { const bets = rouletteBets(b.bets); return res.json(INST.roulette(u, bets.reduce((a, x) => a + x.a, 0), bucketOf(b), { bets })); } const w = cents(b.wager); if (n === 'sweet') { const mode = b.mode === 'buy' ? 'buy' : 'base'; if (w < 1) throw E(400, 'Minimum wager is $0.01'); return res.json(INST.sweet(u, w * SWEET.COST[mode], bucketOf(b), { mode })); } if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(INST[n](u, w, bucketOf(b), b)); }));

// ---- live (multi-step) games ----
const liveGet = (uid, game) => q("SELECT * FROM live WHERE user_id=? AND game=? AND status='open'", uid, game);
function endLive(L, st, payout, detail, bet) {
  if (payout) tx(L.user_id, L.bucket, payout, 'game_payout', { ref: `${L.game}:live${L.id}`, idem: `payout:live${L.id}` });
  run('UPDATE live SET status=?,state=? WHERE id=?', payout > 0 ? 'won' : 'lost', JSON.stringify(st), L.id);
  run('INSERT INTO rounds(user_id,game,bucket,wager,payout,seed_id,nonce,roll,detail,created) VALUES(?,?,?,?,?,?,?,?,?,?)', L.user_id, L.game, L.bucket, bet, payout, L.seed_id, L.nonce, null, JSON.stringify(detail), Date.now());
}
const startLive = (u, game, w, bucket, build) => { if (liveGet(u.id, game)) throw E(409, 'Finish your current game first'); gate(u, w, bucket);
  const s = seed(u.id), nonce = s.nonce, st = build(stream(s.server_seed, s.client_seed, nonce), rtpOf(game));
  run('UPDATE seeds SET nonce=nonce+1 WHERE id=?', s.id); tx(u.id, bucket, -w, 'game_wager', { ref: `${game}:${s.id}:${nonce}` });
  const id = Number(run('INSERT INTO live(user_id,game,bucket,wager,state,seed_id,nonce,created) VALUES(?,?,?,?,?,?,?,?)', u.id, game, bucket, w, JSON.stringify(st), s.id, nonce, Date.now()).lastInsertRowid);
  return { L: { id, user_id: u.id, game, bucket, wager: w, seed_id: s.id, nonce }, st, hash: s.hash }; };
// Mines (5x5). Mine positions are fixed and stored server-side the moment the game starts.
const mmult = (k, m, rtp, N = 25) => { let x = rtp; for (let i = 0; i < k; i++) x *= (N - i) / (N - m - i); return x; };
const mview = (L, st, done) => { const N = st.N || 25, k = st.open.length; return { id: L.id, mines: st.m, size: Math.round(Math.sqrt(N)), tiles: N, open: st.open, wager: L.wager, mult: k ? mmult(k, st.m, st.rtp, N) : 1,
  next: k < N - st.m ? mmult(k + 1, st.m, st.rtp, N) : null, ...(done ? { minePositions: st.mines } : {}), done: !!done }; };
const minesStart = db.transaction((u, w, bucket, m, size = 5) => { if (!Number.isInteger(size) || size < 3 || size > 8) throw E(400, 'Board size must be 3x3 to 8x8'); const N = size * size;
  if (!Number.isInteger(m) || m < 1 || m > N - 1) throw E(400, `Mines must be 1 to ${N - 1}`);
  const { L, st, hash } = startLive(u, 'mines', w, bucket, (rf, rtp) => { const a = [...Array(N).keys()]; for (let i = 0; i < m; i++) { const j = i + Math.floor(rf() * (N - i)); [a[i], a[j]] = [a[j], a[i]]; } return { mines: a.slice(0, m), open: [], m, rtp, N }; });
  return { ...mview(L, st), server_seed_hash: hash }; });
const minesAct = db.transaction((u, act, tile) => { const L = liveGet(u.id, 'mines'); if (!L) throw E(404, 'No active game'); const st = JSON.parse(L.state), N = st.N || 25;
  if (act === 'reveal') { if (!Number.isInteger(tile) || tile < 0 || tile >= N || st.open.includes(tile)) throw E(400, 'Bad tile');
    if (st.mines.includes(tile)) { endLive(L, st, 0, { mines: st.mines, open: st.open, hit: tile, size: Math.round(Math.sqrt(N)) }, L.wager); return { ...mview(L, st, true), hit: tile, payout: 0 }; }
    st.open.push(tile); if (st.open.length < N - st.m) { run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return mview(L, st); } }
  if (!st.open.length) throw E(400, 'Reveal at least one tile first');
  const payout = Math.floor(L.wager * mmult(st.open.length, st.m, st.rtp, N)); endLive(L, st, payout, { mines: st.mines, open: st.open, size: Math.round(Math.sqrt(N)) }, L.wager); return { ...mview(L, st, true), payout }; });
// Auto mode: one request plays a whole round (start, reveal your tiles in order, cash out if they were all safe). Same stream, same rules, same ledger.
const minesAuto = db.transaction((u, w, bucket, m, size, tiles) => { if (!Array.isArray(tiles) || !tiles.length || new Set(tiles).size !== tiles.length) throw E(400, 'Pick at least one tile');
  const N = size * size; if (!Number.isInteger(size) || size < 3 || size > 8 || tiles.some(t => !Number.isInteger(t) || t < 0 || t >= N)) throw E(400, 'Bad tiles'); if (tiles.length > N - m) throw E(400, 'Too many tiles for that many mines');
  minesStart(u, w, bucket, m, size); let r; for (const t of tiles) { r = minesAct(u, 'reveal', t); if (r.done) return { ...r, picks: tiles }; } r = minesAct(u, 'cashout'); return { ...r, picks: tiles }; });
app.post('/api/games/mines/start', h((req, res) => { const u = needUser(req), w = cents(req.body.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(minesStart(u, w, bucketOf(req.body), +req.body.mines, req.body.size == null ? 5 : +req.body.size)); }));
app.post('/api/games/mines/auto', h((req, res) => { const u = needUser(req), b = req.body, w = cents(b.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(minesAuto(u, w, bucketOf(b), +b.mines, b.size == null ? 5 : +b.size, (Array.isArray(b.tiles) ? b.tiles : []).map(Number))); }));
app.post('/api/games/mines/reveal', h((req, res) => res.json(minesAct(needUser(req), 'reveal', +req.body.tile))));
app.post('/api/games/mines/cashout', h((req, res) => res.json(minesAct(needUser(req), 'cashout'))));
app.get('/api/games/mines/current', h((req, res) => { const u = needUser(req), L = liveGet(u.id, 'mines'); res.json(L ? mview(L, JSON.parse(L.state)) : null); }));
// Crash, manual mode: a real-time round. The server draws the crash point when the bet is placed and the multiplier follows ONE fixed curve for every round
// (e^(CK*seconds)), so the speed never hints at how high it will go. You press Cash out; the server compares the clock with the crash time.
const CK = .12, GRACE = 350; // GRACE = milliseconds of network lag forgiven if you press right at the crash
const crashT = r => Math.log(r) / CK * 1000, crashX = ms => Math.exp(CK * ms / 1000);
function crashSweep(uid) { const L = liveGet(uid, 'crash'); if (!L) return null; const st = JSON.parse(L.state); // a round nobody cashed out is lost once its crash time (+ grace) has passed
  if (Date.now() - st.t0 > crashT(st.r) + GRACE) { endLive(L, st, 0, { crash: st.r, lost: true }, L.wager); return { lost: true, crash: st.r, wager: L.wager }; } return L; }
const crashStart = db.transaction((u, w, bucket) => { crashSweep(u.id);
  const { L, st, hash } = startLive(u, 'crash', w, bucket, (rf, rtp) => ({ r: Math.max(1, Math.floor(Math.min(1e6, rtp / (1 - rf())) * 100) / 100), t0: Date.now(), rtp }));
  return { id: L.id, wager: w, k: CK, elapsed: 0, serverNow: Date.now(), server_seed_hash: hash }; });
const crashCash = db.transaction(u => { const L = liveGet(u.id, 'crash'); if (!L) throw E(404, 'No active round'); const st = JSON.parse(L.state), el = Date.now() - st.t0, tc = crashT(st.r);
  const x = el >= tc ? Math.floor((st.r - .01) * 100) / 100 : Math.floor(crashX(el) * 100) / 100, mult = Math.max(1, x);
  if (el > tc + GRACE || mult >= st.r) { endLive(L, st, 0, { crash: st.r, lost: true }, L.wager); return { done: true, payout: 0, crash: st.r, wager: L.wager, lost: true }; }
  const payout = Math.floor(L.wager * mult); endLive(L, st, payout, { crash: st.r, cashed: mult }, L.wager); return { done: true, payout, mult, crash: st.r, wager: L.wager }; });
app.post('/api/games/crash/start', h((req, res) => { const u = needUser(req), w = cents(req.body.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(crashStart(u, w, bucketOf(req.body))); }));
app.post('/api/games/crash/cashout', h((req, res) => res.json(crashCash(needUser(req)))));
app.get('/api/games/crash/current', h((req, res) => { const u = needUser(req), L = crashSweep(u.id); if (!L) return res.json(null); if (L.lost) return res.json(L); const st = JSON.parse(L.state); res.json({ id: L.id, wager: L.wager, k: CK, elapsed: Date.now() - st.t0, serverNow: Date.now() }); }));
// ---- live bets: everyone's recent rounds (real balance and demo kept apart), plus the big ones, the lucky ones, and yours ----
app.get('/api/bets', h((req, res) => { const u = needUser(req), tab = String(req.query.tab || 'all'), bucket = req.query.bucket === 'demo' ? 'demo' : 'cash'; let where = 'r.bucket=?'; const args = [bucket];
  if (tab === 'mine') { where += ' AND r.user_id=?'; args.push(u.id); } else if (tab === 'high') { where += ' AND r.wager>=?'; args.push(bucket === 'demo' ? 10000 : 1000); } else if (tab === 'lucky') where += ' AND r.wager>0 AND r.payout>=r.wager*10';
  const rows = db.prepare(`SELECT r.id,u.username,r.game,r.wager,r.payout,r.created FROM rounds r JOIN users u ON u.id=r.user_id WHERE ${where} ORDER BY r.id DESC LIMIT 30`).all(...args);
  res.json(rows.map(x => ({ id: x.id, user: x.username, game: x.game, wager: x.wager, payout: x.payout, mult: x.wager ? x.payout / x.wager : 0, t: x.created }))); }));
// ======== Stake-style originals: Roulette, Hi-Lo, Diamonds, Dragon Tower. Same stream, same ledger, same admin RTP setting. ========
const MAXMULT = 100000; // no live game pays more than this multiple of the bet
// ---- Roulette (European, one zero). A bet covering n numbers pays rtp * 37 / n times the chip, so the configured RTP holds for EVERY bet type.
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]), rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const RSET = { n: v => Number.isInteger(v) && v >= 0 && v <= 36 ? [v] : null, red: () => [...RED], black: () => rng(1, 36).filter(x => !RED.has(x)), odd: () => rng(1, 36).filter(x => x % 2), even: () => rng(1, 36).filter(x => !(x % 2)),
  low: () => rng(1, 18), high: () => rng(19, 36), dozen: v => v >= 1 && v <= 3 ? rng(12 * (v - 1) + 1, 12 * v) : null, col: v => v >= 1 && v <= 3 ? rng(1, 36).filter(x => x % 3 === v % 3) : null };
function rouletteBets(raw) { if (!Array.isArray(raw) || !raw.length || raw.length > 60) throw E(400, 'Place between 1 and 60 bets'); const seen = new Set();
  return raw.map(x => { const t = String(x.t), v = x.v == null ? null : +x.v, a = x.a; if (!RSET[t] || !Number.isInteger(a) || a < 1 || a > 1e9) throw E(400, 'Invalid bet'); const nums = RSET[t](v); if (!nums) throw E(400, 'Invalid bet'); const k = t + ':' + v; if (seen.has(k)) throw E(400, 'Each spot can only be used once'); seen.add(k); return { t, v, a }; }); }
GAMES.roulette = (rf, rtp, p) => { const r = Math.floor(rf() * 37); let payout = 0; const res = p.bets.map(b => { const nums = RSET[b.t](b.v), win = nums.includes(r), pay = win ? Math.floor(b.a * rtp * 37 / nums.length) : 0; payout += pay; return { ...b, win, pay }; });
  return { payout, detail: { number: r, color: r === 0 ? 'green' : RED.has(r) ? 'red' : 'black', bets: res } }; };
// ---- Diamonds: five gems in seven colours; the pattern decides the prize (scaled so the whole table returns the RTP)
const DIA = [50, 5, 4, 3, 2], diaClass = g => { const c = {}; g.forEach(x => c[x] = (c[x] || 0) + 1); const s = Object.values(c).sort((a, b) => b - a).join(''); return { 5: 0, 41: 1, 32: 2, 311: 3, 221: 4 }[s] ?? -1; };
const DIA_EV = (() => { let ev = 0; for (let i = 0; i < 16807; i++) { const g = []; let x = i; for (let k = 0; k < 5; k++) { g.push(x % 7); x = Math.floor(x / 7); } const k = diaClass(g); if (k >= 0) ev += DIA[k]; } return ev / 16807; })();
GAMES.diamonds = (rf, rtp, p, w) => { const gems = Array.from({ length: 5 }, () => Math.floor(rf() * 7)), k = diaClass(gems), mult = k < 0 ? 0 : DIA[k] * rtp / DIA_EV; return { payout: Math.floor(w * mult), detail: { gems, combo: k, mult } }; };
INST.roulette = instant('roulette', GAMES.roulette); INST.diamonds = instant('diamonds', GAMES.diamonds);
// ---- Hi-Lo: guess if the next card is higher or lower (a tie counts as a win either way). Ace is low, King is high. Fair price: rtp / probability.
const HL_N = 120, hiloP = (rank, dir) => (dir === 'hi' ? 14 - rank : rank) / 13;
const hiloView = (L, st, done) => { const cur = st.cards[st.i], opt = d => { const p = hiloP(cur[0], d); return p >= 1 ? null : { p, mult: st.rtp / (st.prob * p) }; };
  return { id: L.id, wager: L.wager, card: cur, mult: st.mult, guesses: st.g, hist: st.hist.slice(-9), hi: opt('hi'), lo: opt('lo'), done: !!done, canSkip: st.i < HL_N - 3 }; };
const hiloStart = db.transaction((u, w, bucket) => { const { L, st, hash } = startLive(u, 'hilo', w, bucket, (rf, rtp) => ({ cards: Array.from({ length: HL_N }, () => [1 + Math.floor(rf() * 13), Math.floor(rf() * 4)]), i: 0, mult: 1, prob: 1, g: 0, rtp, hist: [] })); return { ...hiloView(L, st), server_seed_hash: hash }; });
const hiloAct = db.transaction((u, act, dir) => { const L = liveGet(u.id, 'hilo'); if (!L) throw E(404, 'No active game'); const st = JSON.parse(L.state), cur = st.cards[st.i];
  if (act === 'skip') { if (st.i >= HL_N - 3) throw E(400, 'No more cards to skip'); st.hist.push(cur); st.i++; run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return hiloView(L, st); }
  if (act === 'guess') { if (dir !== 'hi' && dir !== 'lo') throw E(400, 'Guess hi or lo'); const p = hiloP(cur[0], dir); if (p >= 1) throw E(400, 'That guess cannot lose: pick the other one'); const nxt = st.cards[st.i + 1], win = dir === 'hi' ? nxt[0] >= cur[0] : nxt[0] <= cur[0];
    st.hist.push(cur); st.i++; if (!win) { endLive(L, st, 0, { guesses: st.g, last: nxt, cards: st.cards.slice(0, st.i + 1).map(c => c[0]) }, L.wager); return { ...hiloView(L, st, true), lost: true, payout: 0 }; }
    st.prob *= p; st.mult = st.rtp / st.prob; st.g++; if (st.mult >= MAXMULT || st.i >= HL_N - 2) { const payout = Math.floor(L.wager * Math.min(st.mult, MAXMULT)); endLive(L, st, payout, { guesses: st.g }, L.wager); return { ...hiloView(L, st, true), payout }; }
    run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return hiloView(L, st); }
  if (!st.g) throw E(400, 'Make at least one guess first'); const payout = Math.floor(L.wager * Math.min(st.mult, MAXMULT)); endLive(L, st, payout, { guesses: st.g, mult: st.mult }, L.wager); return { ...hiloView(L, st, true), payout }; });
app.post('/api/games/hilo/start', h((req, res) => { const u = needUser(req); if (DISABLED.has('hilo')) throw E(503, 'This game is temporarily unavailable'); const w = cents(req.body.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(hiloStart(u, w, bucketOf(req.body))); }));
app.post('/api/games/hilo/:act', h((req, res) => { const act = req.params.act; if (!['guess', 'skip', 'cashout'].includes(act)) throw E(404, 'No such action'); res.json(hiloAct(needUser(req), act, req.body.dir)); }));
app.get('/api/games/hilo/current', h((req, res) => { const u = needUser(req), L = liveGet(u.id, 'hilo'); res.json(L ? hiloView(L, JSON.parse(L.state)) : null); }));
// ---- Dragon Tower: climb 9 floors, pick one tile per floor; some tiles hide an egg that ends the game. Fair price per floor: rtp / (safe tiles / tiles).
const TW = { easy: { n: 4, bad: 1 }, medium: { n: 3, bad: 1 }, hard: { n: 2, bad: 1 }, expert: { n: 3, bad: 2 }, master: { n: 4, bad: 3 } }, TW_ROWS = 9, twP = d => (TW[d].n - TW[d].bad) / TW[d].n;
const towerView = (L, st, done) => ({ id: L.id, wager: L.wager, diff: st.d, n: TW[st.d].n, bad: TW[st.d].bad, rows: TW_ROWS, row: st.row, picks: st.picks, mult: st.mult, next: st.row < TW_ROWS ? st.rtp / Math.pow(twP(st.d), st.row + 1) : null, done: !!done, ...(done ? { layout: st.layout } : {}) });
const towerStart = db.transaction((u, w, bucket, d) => { if (!TW[d]) throw E(400, 'Difficulty must be easy, medium, hard, expert or master'); const { n, bad } = TW[d];
  const { L, st, hash } = startLive(u, 'tower', w, bucket, (rf, rtp) => ({ d, rtp, row: 0, mult: 1, picks: [], layout: Array.from({ length: TW_ROWS }, () => { const a = [...Array(n).keys()]; for (let i = 0; i < bad; i++) { const j = i + Math.floor(rf() * (n - i)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, bad).sort(); }) })); return { ...towerView(L, st), server_seed_hash: hash }; });
const towerAct = db.transaction((u, act, col) => { const L = liveGet(u.id, 'tower'); if (!L) throw E(404, 'No active game'); const st = JSON.parse(L.state);
  if (act === 'pick') { if (!Number.isInteger(col) || col < 0 || col >= TW[st.d].n) throw E(400, 'Bad tile');
    if (st.layout[st.row].includes(col)) { st.picks.push(col); endLive(L, st, 0, { diff: st.d, rows: st.row, hit: col }, L.wager); return { ...towerView(L, st, true), lost: true, hit: col, payout: 0 }; }
    st.picks.push(col); st.row++; st.mult = st.rtp / Math.pow(twP(st.d), st.row); if (st.row < TW_ROWS && st.mult < MAXMULT) { run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return towerView(L, st); } }
  if (!st.row) throw E(400, 'Climb at least one floor first'); const payout = Math.floor(L.wager * Math.min(st.mult, MAXMULT)); endLive(L, st, payout, { diff: st.d, rows: st.row, mult: st.mult }, L.wager); return { ...towerView(L, st, true), payout }; });
app.post('/api/games/tower/start', h((req, res) => { const u = needUser(req); if (DISABLED.has('tower')) throw E(503, 'This game is temporarily unavailable'); const w = cents(req.body.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(towerStart(u, w, bucketOf(req.body), String(req.body.difficulty || 'medium'))); }));
app.post('/api/games/tower/pick', h((req, res) => res.json(towerAct(needUser(req), 'pick', +req.body.col))));
app.post('/api/games/tower/cashout', h((req, res) => res.json(towerAct(needUser(req), 'cashout'))));
app.get('/api/games/tower/current', h((req, res) => { const u = needUser(req), L = liveGet(u.id, 'tower'); res.json(L ? towerView(L, JSON.parse(L.state)) : null); }));
// Blackjack: 6 decks shuffled from the provably-fair stream, dealer stands on 17, blackjack pays 6:5, double on two cards. (Split, insurance and side bets are not built yet.)
const bcv = c => c === 1 ? 11 : Math.min(c, 10), btot = h => { let t = 0, a = 0; for (const c of h) { t += bcv(c); if (c === 1) a++; } while (t > 21 && a) { t -= 10; a--; } return t; };
const bview = (L, st, done, payout) => ({ id: L.id, player: st.P, dealer: done ? st.D : [st.D[0]], ptotal: btot(st.P), dtotal: done ? btot(st.D) : bcv(st.D[0]), bet: L.wager * (st.dbl ? 2 : 1), done: !!done, ...(done ? { payout } : {}) });
const bjDeal = db.transaction((u, w, bucket) => { const { L, st, hash } = startLive(u, 'blackjack', w, bucket, rf => { const sh = []; for (let d = 0; d < 6; d++) for (let k = 0; k < 4; k++) for (let r = 1; r < 14; r++) sh.push(r);
    for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(rf() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; } return { sh, i: 4, P: [sh[0], sh[2]], D: [sh[1], sh[3]], dbl: false }; });
  const p = btot(st.P), d = btot(st.D), up = bcv(st.D[0]);
  if (p === 21 || (up >= 10 && d === 21)) { const pay = d === 21 ? (p === 21 ? w : 0) : Math.floor(w * 2.2); endLive(L, st, pay, { P: st.P, D: st.D }, w); return { ...bview(L, st, true, pay), server_seed_hash: hash }; }
  run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return { ...bview(L, st, false), server_seed_hash: hash }; });
const bjAct = db.transaction((u, act) => { const L = liveGet(u.id, 'blackjack'); if (!L) throw E(404, 'No active hand'); const st = JSON.parse(L.state);
  if (act === 'double') { if (st.P.length !== 2) throw E(400, 'You can only double on two cards'); tx(u.id, L.bucket, -L.wager, 'game_wager', { ref: `blackjack:live${L.id}:double` }); st.dbl = true; st.P.push(st.sh[st.i++]); }
  else if (act === 'hit') { st.P.push(st.sh[st.i++]); if (btot(st.P) < 21) { run('UPDATE live SET state=? WHERE id=?', JSON.stringify(st), L.id); return bview(L, st, false); } }
  const bet = L.wager * (st.dbl ? 2 : 1), p = btot(st.P); let pay = 0;
  if (p <= 21) { while (btot(st.D) < 17) st.D.push(st.sh[st.i++]); const d = btot(st.D); pay = d > 21 || p > d ? bet * 2 : p === d ? bet : 0; }
  endLive(L, st, pay, { P: st.P, D: st.D }, bet); return bview(L, st, true, pay); });
app.post('/api/games/blackjack/deal', h((req, res) => { const u = needUser(req), w = cents(req.body.wager); if (w < 1) throw E(400, 'Minimum wager is $0.01'); res.json(bjDeal(u, w, bucketOf(req.body))); }));
for (const a of ['hit', 'stand', 'double']) app.post('/api/games/blackjack/' + a, h((req, res) => res.json(bjAct(needUser(req), a))));
app.get('/api/games/blackjack/current', h((req, res) => { const u = needUser(req), L = liveGet(u.id, 'blackjack'); res.json(L ? bview(L, JSON.parse(L.state), false) : null); }));

// ---- chat (in memory on purpose: nothing to persist, nothing to moderate in the database; it resets when the instance restarts) ----
const CHAT = [], CHATT = new Map(); let chatId = 0;
app.get('/api/chat', h((req, res) => { needUser(req); const a = +req.query.after || 0; res.json({ messages: CHAT.filter(m => m.id > a), last: chatId }); }));
app.post('/api/chat', h((req, res) => { const u = needUser(req), text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 200), now = Date.now();
  if (!text) throw E(400, 'Message is empty'); if (now - (CHATT.get(u.id) || 0) < 1500) throw E(429, 'Slow down a little');
  CHATT.set(u.id, now); CHAT.push({ id: ++chatId, user: u.username, text, t: now }); while (CHAT.length > 80) CHAT.shift(); res.json({ ok: true }); }));
// ---- admin: download a consistent copy of the database (Render's free disk is wiped on every deploy/restart, so keep backups) ----
app.get('/api/admin/backup', ...adm, h((req, res) => { const f = path.join(require('os').tmpdir(), 'fa-backup-' + crypto.randomBytes(6).toString('hex') + '.db');
  db.exec(`VACUUM INTO '${f}'`); audit(req.user.id, 'db_backup', null, {}); res.download(f, 'femboy-adventure-' + new Date().toISOString().slice(0, 10) + '.db', () => require('fs').unlink(f, () => {})); }));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res, p) => { if (/[\\/]items[\\/]/.test(p)) res.setHeader('Cache-Control', 'public, max-age=604800'); } }));
app.use((err, req, res, next) => { if (!err.status) console.error(err); res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' }); });
module.exports = { DISABLED, DIA_EV, towerP: twP, app, totp, b32, G: GAMES, stream, mmult, kenoMult, C, crashT, crashX, CK };
if (require.main === module) app.listen(process.env.PORT || 3000, () => console.log('Femboy Adventure on ' + BASE));
