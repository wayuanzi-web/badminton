const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const OUT = path.join(__dirname, '..', 'out', 'shots');
(async () => {
  const b = await chromium.launch(); const errors = []; let n = 0;
  const ok = (c, m) => { assert.ok(c, m); n++; };
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
    /* 瀏覽統計（legal.html 第二點有寫明）：載入真正的統計程式，但送出的內容在這裡攔下來檢查，不會真的送到統計主機 */
    const rum = [];
    await ctx.route(/^https:\/\/cloudflareinsights\.com\//, r => { const q = r.request(); if (q.postData()) rum.push(q.postData());
      return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': q.headers().origin || '*', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Credentials': 'true' } }); });
    const p = await ctx.newPage();
    /* 離線時統計程式載不到是正常的，只放過這一種訊息 */
    const cfOffline = m => /net::ERR_INTERNET_DISCONNECTED/.test(m.text()) && /^https:\/\/(static\.)?cloudflareinsights\.com\//.test(m.location().url);
    p.on('console', m => { if (m.type() === 'error' && !cfOffline(m)) errors.push('[console] ' + m.text() + ' ' + m.location().url); });
    p.on('pageerror', e => errors.push('[pageerror] ' + e.message));
    const bad = []; p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    await p.goto('http://localhost:8765/');
    ok((await p.title()) === '羽球訓練手冊');
    ok(await p.locator('.hero-title').count() === 1);
    ok(await p.evaluate(() => document.documentElement.lang) === 'zh-Hant-TW');
    const mf = await p.evaluate(async () => { const r = await fetch(document.querySelector('link[rel=manifest]').href); return r.ok ? r.json() : null; });
    ok(mf && mf.name === '羽球訓練手冊' && mf.icons.length === 3 && mf.display === 'standalone');
    for (const ic of mf.icons.map(i => i.src).concat(['apple-touch-icon.png'])) ok((await p.evaluate(async u => (await fetch(u)).status, ic)) === 200, ic);
    // service worker
    const sw = await p.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active));
    ok(sw, 'service worker 啟用');
    await p.reload(); await p.waitForSelector('.hero-title');
    ok(await p.evaluate(() => !!navigator.serviceWorker.controller), '頁面由 service worker 控制');
    await p.waitForTimeout(500);
    await ctx.setOffline(true);
    await p.reload(); await p.waitForSelector('.hero-title');
    ok((await p.locator('.blk').count()) > 3, '離線仍可開啟');
    await p.click('#nav [data-tab="learn"]'); await p.click('[data-act="learn"][data-id="court"]');
    ok(await p.locator('.kb svg').count() === 1, '離線可看知識');
    await p.screenshot({ path: path.join(OUT, '50-site-offline.png') });
    await ctx.setOffline(false);
    // 放一筆認得出來的紀錄，後面確認它沒有跟著統計送出去
    await p.evaluate(() => { const k = 'badminton-handbook-v1', s = JSON.parse(localStorage.getItem(k)); s.setup = true; s.logs = [{ id: 'mk', date: '2026-10-05', kind: 'court', title: 'MARKTITLE', min: 77, rpe: 6, note: 'MARKNOTE' }]; localStorage.setItem(k, JSON.stringify(s)); });
    await p.reload(); await p.waitForSelector('#view > *');
    // 下載備份
    await p.click('#nav [data-tab="log"]'); await p.click('[data-act="backup"]');
    ok(await p.locator('[data-act="bkFile"]').count() === 1, '獨立版有下載備份');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="bkFile"]')]);
    ok(/^badminton-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const fs = require('node:fs'); const f = await dl.path(); const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    ok(j.set && Array.isArray(j.logs));
    ok(bad.length === 0, '沒有失敗的請求：' + bad.join(', '));
    // 外部請求：只允許隱私政策寫明的 Cloudflare 瀏覽統計兩個主機，其他一律不行；訓練資料不能跟著送出去
    const ext = await p.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(u => !u.startsWith(location.origin) && !u.startsWith('data:')));
    const other = ext.filter(u => !['https://static.cloudflareinsights.com', 'https://cloudflareinsights.com'].includes(new URL(u).origin));
    ok(other.length === 0, '沒有統計以外的外部請求：' + other.join(', '));
    const legal = await p.evaluate(() => fetch('legal.html').then(r => r.text()));
    ok(!ext.length || legal.includes('Cloudflare Web Analytics'), '有連到統計主機時，隱私政策要寫明');
    await p.keyboard.press('Escape'); await p.waitForSelector('dialog.sheet', { state: 'detached' });
    for (const t of ['plan', 'today', 'log']) await p.click('#nav [data-tab="' + t + '"]');
    ok(await p.locator('.log', { hasText: 'MARKTITLE' }).count() === 1, '紀錄頁看得到那筆紀錄');
    await p.goto('about:blank'); await new Promise(r => setTimeout(r, 500));          // 離開頁面時統計程式會再送一次
    console.log('  [資訊] 攔到 ' + rum.length + ' 次統計');
    ok(!/MARK(TITLE|NOTE)|"logs"|badminton-handbook-v1/.test(rum.join('\n')), '統計內容不含訓練資料');
    ok((await ctx.cookies()).length === 0, '沒有任何 cookie');
  } catch (e) { errors.push('[assert] ' + String(e.message).split('\n').slice(0, 3).join(' | ')); }
  await b.close();
  console.log(n + ' 項檢查通過'); console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
  process.exit(errors.length ? 1 : 0);
})();
