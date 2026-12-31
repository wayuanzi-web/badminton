/* 語音帶練的畫面：真的瀏覽器裡，主要按鈕不用捲就按得到、小螢幕加特大字不會撐寬；順便存幾張截圖（out/shots/coach-*.png） */
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'out', 'shots'), KEY = 'badminton-handbook-v1';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + srv.address().port + '/', browser = await chromium.launch(), errors = []; let n = 0;
  const ok = (c, m) => { assert.ok(c, m); n++; };
  try {
    for (const [name, vp, set] of [['phone', { width: 430, height: 860 }, {}], ['small', { width: 320, height: 568 }, { fs: 1.3 }], ['dark', { width: 390, height: 760 }, { theme: 'dark' }]]) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, locale: 'zh-TW', serviceWorkers: 'block' }), p = await ctx.newPage();
      p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
      const state = { v: 2, setup: true, set: Object.assign({ level: 1, days: ['off', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-12-14', sound: false, voice: false }, set), over: { '2026-12-31': 'm_home_str' }, day: { '2026-12-28': { m_home_str: { ck: {}, pn: { st_rdl: 1 } } } }, logs: [] };
      await p.route('**://*.cloudflareinsights.com/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: '' })); await p.route('**://cloudflareinsights.com/**', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: '' }));       // 流量統計不送
      await p.addInitScript(() => { window.__BMT_NOW__ = '2026-12-31'; }); await p.goto(url); await p.evaluate(a => localStorage.setItem(a[0], a[1]), [KEY, JSON.stringify(state)]); await p.reload(); await p.waitForSelector('#view > *');
      const shot = async k => { await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, 'coach-' + name + '-' + k + '.png') });
        if (process.env.COACH_LOG) console.log('SHOT ' + name + '-' + k + ' ' + (await p.screenshot({ type: 'jpeg', quality: 45 })).toString('base64')); };
      const fits = async k => ok(await p.evaluate(() => { const b = document.querySelector('dialog[open] .sheet-b'); return b.scrollWidth <= b.clientWidth + 1; }), name + ' ' + k + ' 被撐寬');
      const seen = async (sel, k, top) => { if (top) ok(await p.evaluate(() => document.querySelector('dialog[open] .sheet-b').scrollTop) === 0, name + ' ' + k + ' 一開始要在最上面'); const b = await p.locator('dialog ' + sel).first().boundingBox(); ok(b && b.y >= 0 && b.y + b.height <= vp.height + 1, name + ' ' + k + '：' + sel + ' 要捲才看得到 ' + JSON.stringify(b)); };
      await p.locator('[data-act="gdOpen"]').scrollIntoViewIfNeeded(); await shot('today');
      await p.click('[data-act="gdOpen"]'); ok((await p.locator('dialog .gd').innerText()).includes('上次會痛')); await fits('開始前'); await shot('intro');
      await p.click('[data-act="gdRun"]'); await fits('計時'); await shot('time'); await seen('#gdPauseBtn', '計時', true); await seen('#gdNextBtn', '計時');
      /* 跳到深蹲：先走位，再數次數，再休息 */
      for (let i = 0; i < 4; i++) await p.click('dialog [data-act="gdSkip"]');
      await fits('走位'); await shot('ready'); await p.click('#gdNextBtn'); await p.waitForFunction(() => +document.querySelector('#gdT').textContent >= 1, null, { timeout: 15000 });
      await fits('數次數'); await shot('count'); await seen('#gdPauseBtn', '數次數'); await seen('#gdNextBtn', '數次數'); await seen('[data-act="gdSpeed"]', '數次數');
      await p.click('#gdNextBtn'); await fits('休息'); await shot('rest'); await p.click('dialog [data-act="gdPain"]'); await fits('會痛'); await shot('pain'); await seen('[data-act="gdPainOk"]', '會痛');
      await p.click('dialog [data-act="gdPainOk"]'); while (await p.locator('dialog [data-act="gdSkip"]').count()) await p.click('dialog [data-act="gdSkip"]');
      await p.waitForSelector('dialog [data-act="gdLog"]', { timeout: 20000 }); await fits('結束'); await shot('end'); await p.click('dialog [data-act="gdLog"]'); await p.waitForSelector('#f-min');
      await ctx.close();
    }
  } catch (e) { errors.push(e.stack || e.message); }
  await browser.close(); srv.close();
  if (errors.length) { console.log('錯誤：\n' + errors.join('\n')); process.exit(1); }
  console.log(n + ' 項檢查通過');
})();
