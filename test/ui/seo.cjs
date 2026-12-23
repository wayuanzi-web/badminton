/* 知識文章網頁版：每頁有標題、說明、canonical，內部連結都找得到檔案，沒有 App 的程式 */
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.dirname(path.resolve(process.argv[2]));
const dir = path.join(root, 'learn');
const pages = fs.readdirSync(dir).filter(f => f.endsWith('.html'));
assert.ok(pages.length >= 17, 'pages ' + pages.length);
const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
for (const f of pages.concat(['../about.html'])) {
  const html = fs.readFileSync(path.join(dir, f), 'utf8'), d = new JSDOM(html).window.document;
  assert.ok(d.querySelector('h1') && d.title.includes('羽球'), f + ' title');
  const desc = d.querySelector('meta[name="description"]').content;
  assert.ok(desc.length > 20 && desc.length <= 160, f + ' desc ' + desc.length);
  const can = d.querySelector('link[rel="canonical"]').href;
  assert.ok(sm.includes('<loc>' + can + '</loc>'), f + ' in sitemap');
  const scripts = [...d.querySelectorAll('script')];
  assert.ok(scripts.every(s => /cloudflareinsights/.test(s.src)), f + ' only analytics script');
  assert.ok(!/data-act=/.test(html), f + ' no app buttons');
  assert.ok(d.querySelector('a[href="../"]') || d.querySelector('a[href="./"]'), f + ' links back to app');
  for (const a of d.querySelectorAll('a[href]')) {
    const h = a.getAttribute('href');
    if (/^(https?:)?\/\//.test(h) || h.startsWith('#')) continue;
    const base = path.dirname(path.join(dir, f));
    const target = path.resolve(base, h.split('#')[0] || path.basename(f));
    const file = h.endsWith('/') ? path.join(target, 'index.html') : target;
    assert.ok(fs.existsSync(file), f + ' broken link ' + h);
  }
}
const rules = fs.readFileSync(path.join(dir, 'rules.html'), 'utf8');
assert.ok(/21 分制（到 2027\/1\/3）/.test(rules) && /15 分制（2027\/1\/4 起）/.test(rules), 'scoring headers fixed by date');
assert.ok(/<svg class="dg"/.test(fs.readFileSync(path.join(dir, 'court.html'), 'utf8')), 'court diagram');
console.log('seo ok', pages.length, 'pages');
