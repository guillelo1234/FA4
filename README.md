# Femboy Adventure (Render free edition)

Play-money / admin-credit casino. Node 20+, Express 5, SQLite (better-sqlite3), Argon2id. No framework on the front end, no WebGL, no audio files: all the 2.5D art is CSS/SVG/canvas and every sound is synthesized, so the whole site stays tiny on a free host.

## Run locally
    npm install
    node scripts/create-admin.js you@example.com 'A-long-password-12+'   # prints the TOTP secret for your authenticator app
    npm start                                                             # http://localhost:3000
    npm test                                                              # test.js (48 checks) + test2.js (128 checks, 200k-300k-round RTP simulations)
    npm run sim                                                           # re-measures the raw RTP of Sweet Cascade (see below)

Player site `/`, admin `/admin.html` (password + authenticator code).

## Deploy on Render FREE
1. Push the folder to a GitHub repo. Render > New > **Blueprint** (uses `render.yaml`) or New > Web Service: build `npm install`, start `npm start`, health check `/healthz`, plan Free.
2. Environment: `NODE_ENV=production`, `BASE_URL=https://<your-service>.onrender.com`, optionally `SMTP_URL` and `MAIL_FROM` (without SMTP the verification/reset links are printed in the Render log).
3. Create the admin once from the Render **Shell** tab (not available on free) or locally: `node scripts/create-admin.js ...` against the same database. On free, run it locally, then see "Persistence" below.

### What the free plan changes (read this)
- **The disk is wiped on every deploy, restart and after the instance spins down and comes back.** All users, balances and history would be lost. This build mitigates it, it cannot fix it:
  - Admin > **Backup DB** downloads a consistent copy of the database at any time (`GET /api/admin/backup`).
  - For real persistence use a paid Render disk (set `DB_FILE=/var/data/femboy-adventure.db`) or move the database to an external service.
- **The instance sleeps after ~15 min without traffic** and takes ~30-60 s to wake. `/healthz` is there for an external pinger (UptimeRobot / cron-job.org every 5 min keeps it awake; one always-on free service fits in the monthly free hours).
- **Very little CPU (0.1 vCPU) and 512 MB RAM**, so: gzip is on, artwork is vector, Plinko sends up to 100 balls in ONE request/transaction (`POST /api/games/plinko/batch`) instead of 100 requests, the chat is in memory (nothing to write to disk, resets on restart), and Sweet Cascade is calculated by a ~4 microsecond-per-spin engine on the server.
- Rate limits live in memory (reset on restart; fine for one instance).

## What exists
- Register (Argon2id), email verification, login, logout, password reset, Google OAuth route, server-side sessions (HttpOnly, SameSite=Strict, rotated per login), session list and revoke
- Wallet + append-only ledger in integer cents; the ONLY ways to add withdrawable cash are admin credits (and crypto later). Registration gives $0.00
- Caja de Inicio: 3 boxes per verified account, server-side CSPRNG, odds 1% / 45% / 54%, atomic and single-open
- Admin: MFA login, dashboard, user search + profile + notes, wallet credit/deduct with confirmation + idempotency, bans (24h/7d/30d/90d/permanent), starter box stats and rule, RTP config, audit log
- Games, all server-side and settled through the same wallet/ledger: Sweet Cascade, blackjack, baccarat, dice, limbo, mines, crash (live cash-out or auto), plinko, keno, flip, wheel, cases. Outcomes come from HMAC-SHA256(serverSeed, clientSeed:nonce:block); mines and blackjack hold their state on the server
- Provably fair: committed server-seed hash, client seed, nonce, seed rotation with reveal, verifier. Dice is the server-side game
- Responsible gaming: breaks and daily wager limit

## Balances: real and demo (the promo balance no longer exists)
- **Real balance** (`cash`): starts at $0.00. Welcome box rewards go **straight to the real balance**.
- **Demo balance** (`demo`): play money. Every new account gets one at registration (default $1,000.00, setting `demo_amount` in the `settings` table, in cents). The player can **refill it whenever they want** (`POST /api/demo/refill` tops it up to the demo amount; nothing is added when it is already full). Demo play never counts as revenue, liability or toward the daily wager limit (which only protects real money). Admin statistics and `wallet_liabilities` are cash only.
- The player picks the balance with the Real / Demo switch in the top bar; the accent colour changes (green real, violet demo) so it is always clear which money is in play. Every game uses the selected balance.
- **Migration**: on first start with an older database, the old `promo` wallet column is renamed to `demo` (old restricted promo money becomes play money, real cash is untouched). The ledger is append-only, so old rows keep `bucket='promo'` and `reconcile()` counts them as demo.
- The admin "starter bucket" rule was removed (rewards are always cash).

## Interface
- Games list on the **left** (Games, Casino, Rewards); top bar with the Real / Demo switch, refill, language, sound and the user menu (Account, History, Provably fair, Log out). On phones the list becomes a slide-in drawer.
- Minimal, calm palette (one accent, thin borders, no glow). No emojis in the UI: line icons and item artwork instead.
- **Languages**: English, Spanish and Portuguese (`public/i18n.js`; the text in the code is the key, add a language by adding an entry to `LANGS` and `DICT`). The language is detected from the browser and can be changed from the globe button, also before logging in. Server error messages are translated too.
- **Speed**: Normal / Turbo / Instant on Dice, Limbo, Crash, Plinko, Keno, Mines, Coin flip, Wheel and Slots; auto rounds on Dice, Limbo and Crash; 1 to 100 balls in Plinko; Quick play in Mines. Every round is still a normal server round (own nonce, own ledger entries).
- Keno shows the multiplier and payout for every possible hit count and updates it with each number picked.
- Item artwork lives in `public/items/` (see the README there): the welcome box rewards and every Cases item. Drop your own `<key>.webp` / `.png` to replace any of them, no code change needed (`GET /api/items` builds the list).

## What this edition has
- **Home** (`public/home.js`, `art.js`): every game is a card with its own always-moving CSS-3D scene (rolling dice cubes, limbo counting up to 1000x, a rocket shooting off, balls dropping through pegs, keno balls lighting up, mines tiles flipping to a gem or a bomb, a coin turning in the air, a spinning wheel, bouncing candies, flipping cards, crates opening). Hover makes them livelier. Collapsible **chat** drawer (top-bar button).
- **Live bets** under every game and on the home page (`public/live.js`, `GET /api/bets`): All bets, High rollers ($10+ real / $100+ demo), Lucky bets (10x or more) and My bets, refreshed every 3.5 s. Real and demo balances are never mixed.
- **Manual / Auto** (`modeBar` in `games.js`): auto bets live in their own mode and only exist where they make sense (dice, limbo, crash, plinko, keno, mines, coin flip, wheel, Sweet Cascade). Auto has number of bets, "on win / on loss raise bet by %" (0 = back to the starting bet) and a Stop button. Blackjack, baccarat and cases have no auto mode.
- **Crash**: Manual is a real-time round: Bet, then press **Cash out** with the live amount on the button. The multiplier follows ONE curve for every round (`e^(0.12 * seconds)`), so its speed never hints at the crash point. The server draws the crash point at bet time, keeps it secret, and settles by the clock when you press (350 ms of lag forgiven). Auto mode (own tab) has the auto cash-out target.
- **Mines**: boards 3x3 to 8x8, mines 1 to N-1, "Pick random tile", live Cash out value, "Profit on the next tile", 3D flipping tiles, explosion sound. Auto mode: pick the tiles on the board, set the number of bets, and `POST /api/games/mines/auto` plays each whole round in one request.
- **Keno** Low / Medium / Hard (same RTP, checked analytically). **Plinko**: spam it (up to 100 balls per request). **Blackjack** and **baccarat** deal slowly, card by card.
- **Cases**: a case page like the reference: spinning reel with rarity rings, 1 to 4 cases at once, Fast, Demo spin (free, client side), Fairness, Sound, and "Case contains" with the odds of every item. The reel always animates (it ignores the global Instant speed).
- **Sweet Cascade** (the only slot; the 3-reel slots and the second candy slot were removed): see below.

## Latest changes
- **Sweet Cascade is switched off for now** (menu, home and routes). The code is intact: set `DISABLED_GAMES=` (empty) in the environment to turn it back on, or `DISABLED_GAMES=sweet,tower` to switch off any list of games. The server answers 503 and `/api/me` tells the browser what to hide.
- **Dice**: the target goes from **0.01 to 99.9** (win chance can be as small as 0.01%, paying up to 9,800x at 98% RTP). The RTP stays exact.
- **Four new Stake-style originals**, all provably fair, all with their own RTP row in the admin:
  - **Hi-Lo**: guess higher or lower than the current card (a tie wins, Ace low, King high), skip cards for free, cash out any time. One house edge for the whole streak: multiplier = rtp / (product of the win chances).
  - **Dragon Tower**: climb 9 floors, one tile per floor, five difficulties (easy 3/4 safe ... master 1/4 safe).
  - **Roulette** (European, one zero): numbers, red/black, odd/even, low/high, dozens and columns; every bet type returns exactly the configured RTP (a bet covering n numbers pays rtp x 37 / n).
  - **Diamonds**: five gems in seven colours, the pattern pays (five of a kind to two pairs), manual and auto.
- **Sounds** go through one compressor and a master volume (explosions were far too loud).
- **Case items** are now real 3D renders (see `tools/render3d/`): 768 px for the reels, 2048 px and **4096 px (4K)** versions, and a 4K viewer when you click an item.
- Fixes found while testing: Dice stats showed NaN, the roulette table cells triggered the menu navigation (they shared a data attribute), Mines now shows the gems you did not open when a round ends.

## Sweet Cascade (`sweet.js`)
Follows the public rules of the candy slot it is inspired by: 6 columns x 5 rows, 8+ matching symbols anywhere pay (8-9, 10-11, 12+) with the usual paytable, tumbling wins, 4+ lollipop scatters pay 3x/5x/100x and start 10 free spins (3+ scatters in free spins add 5), multiplier bombs 2x-100x only in free spins (their values are added and multiply that spin's win), max win 21,100x. **Buy bonus** costs 100x the bet and guarantees 4, 5 or 6 scatters on the first grid.
- RTP is configured like every other game (default 98%). The raw return of the paytable was measured by simulation (8M base rounds: 99.1%, hit rate 51%, bonus about 1 in 233 spins, average bonus round about 90x; 2M buy rounds: 92.25 per 100x) and payouts are scaled by `rtp / raw` per mode, so both the normal spin and the bonus buy return the configured RTP (tests check 400k spins and 30k buys within 4%). Run `npm run sim` and update `RAW` in `sweet.js` after changing any weight or paytable value. These are simulated values: expect +-0.3% around the target.
- The name is original; there is no affiliation with any commercial slot. The "ante bet / double chance" option of the original is not included.

## Files
`public/app.js` shell, login, account, history, provably fair; `public/home.js` home + chat; `public/art.js` home artwork; `public/fx.js` sounds/tilt helpers; `public/games.js` helpers, manual/auto, dice, limbo, wheel; `public/games2.js` flip, plinko, blackjack, boxes; `public/games3.js` keno, mines, crash (rocket), baccarat; `public/cases.js` the case page; `public/slots5.js` Sweet Cascade; `public/live.js` live bets; `public/fx.css` the 2.5D layer; `sweet.js` slot engine; `tools/make-items.js` item artwork generator; `public/i18n.js` + `i18n2.js` translations; `public/icons.js` icons; `public/style.css` design; `public/items/` artwork.

## Not built yet
Crypto deposits/withdrawals and price feeds (waiting for your addresses and provider), case battles, blackjack split/insurance/side bets, live multi-player crash (the rocket animation is cosmetic: the server still draws the crash point at bet time), email-change flow, IP allowlist and login alerts for admins, promotion versioning UI, charts.
