// node shot.js in.html out.png [scale] -> screenshot 1080x1920
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
(async () => {
  const [inp, out, scale = '1'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: +scale });
  pg.on('pageerror', e => console.error('[page error]', e.message));
  pg.on('console', m => m.type() === 'error' && console.error('[console]', m.text()));
  await pg.goto(pathToFileURL(require('path').resolve(inp)).href);
  await pg.waitForSelector("body[data-ready='1']", { timeout: 15000 });
  await pg.waitForTimeout(300);
  const jpg = /\.jpe?g$/i.test(out);
  await pg.screenshot({ path: out, type: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 95 } : {}) });
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
