// render every item twice: a small pass to measure how much of the frame it fills, then the final pass zoomed to fill ~92%
const rq = require('module').createRequire(require('path').join(__dirname, '..', '..', 'x.js')); const chromium = rq('@sparticuz/chromium').default || rq('@sparticuz/chromium'), puppeteer = rq('puppeteer-core'); const { spawn } = require('child_process');
const items = process.argv[2].split(','), size = +process.argv[3] || 4096, outdir = process.argv[4] || '/tmp/final3d';
(async () => { require('fs').mkdirSync(outdir, { recursive: true }); const srv = spawn('node', [require('path').join(__dirname, 'server.js')]); await new Promise(r => setTimeout(r, 600));
  for (const name of items) { const t0 = Date.now(); let b; try {
      b = await puppeteer.launch({ args: [...chromium.args, '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'], executablePath: await chromium.executablePath(), headless: 'shell', protocolTimeout: 200000 });
      const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 200))); await p.setViewport({ width: 480, height: 480, deviceScaleFactor: 1 }); await p.goto('http://127.0.0.1:8099/tools/render3d/stage.html', { waitUntil: 'networkidle0' }); await p.waitForFunction('window.renderItem', { timeout: 20000 });
      await p.evaluate(n => window.renderItem(n, 480, null, {}), name); const [x0, y0, x1, y1] = await p.evaluate(() => window.measure()), fr = Math.max(x1 - x0, y1 - y0) / 480, mul = Math.min(1.25, Math.max(.4, fr / .9));
      await p.setViewport({ width: size, height: size, deviceScaleFactor: 1 }); await p.evaluate((n, s, m) => window.renderItem(n, s, null, { fitMul: m }), name, size, mul); await p.screenshot({ path: `${outdir}/${name}.png`, omitBackground: true });
      console.log('done', name, 'fill', fr.toFixed(2), 'mul', mul.toFixed(2), ((Date.now() - t0) / 1000).toFixed(1) + 's'); } catch (e) { console.log('FAIL', name, e.message.slice(0, 200)); } try { await b.close(); } catch (e) {} }
  srv.kill(); process.exit(0); })().catch(e => { console.error('CRASH', e.message); process.exit(2); });
