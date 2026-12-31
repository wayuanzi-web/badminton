const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict');
const html = fs.readFileSync(process.argv[2], 'utf8');
const KEY = 'badminton-handbook-v1';
const errors = [];
function boot(now, state, extra) {
  const vc = new VirtualConsole();
  vc.on('error', e => errors.push(String(e && e.message || e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push('jsdom: ' + e.message); });
  const dom = new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__BMT_NOW__ = now; if (extra) extra(w); if (state) w.localStorage.setItem(KEY, JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
      w.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {} }); w.scrollTo = () => {}; } });
  return dom.window;
}
const st = w => JSON.parse(w.localStorage.getItem(KEY));
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const txt = (w, sel) => { const el = w.document.querySelector(sel); return el ? el.textContent : null; };
const base = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] };
const q = (w, s) => w.document.querySelector(s), S2 = (kg, r) => [{ w: kg, r, rir: 2, ok: true }, { w: kg, r, rir: 2, ok: true }], view = w => q(w, '#view').textContent;
const mk = o => Object.assign({}, base, o, { set: Object.assign({}, base.set, o.set || {}) });
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
/* 暖身和收操：一個項目裡的小動作可以一個一個看示範 */
const vm = require('vm'), path = require('path'), ctx = vm.createContext({});
for (const f of ['data-ex.js', 'data-parts.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', f), 'utf8').replace(/^const /gm, 'var '), ctx);
const P = ctx.PARTS; assert.ok(Object.keys(P).length === 8);
const w = boot('2026-12-31', mk({}));
const open = x => { w.location.hash = '#lib'; let b = w.document.querySelector('[data-act="ex"][data-x="' + x + '"]');
  if (!b) { b = w.document.createElement('button'); b.setAttribute('data-act', 'ex'); b.setAttribute('data-x', x); q(w, '#view').appendChild(b); }
  b.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
for (const x of Object.keys(P)) {
  open(x); const bs = () => [...w.document.querySelectorAll('dialog .parts [data-act="exPart"]')];
  assert.equal(bs().map(b => b.textContent).join('|'), P[x].map(p => p.n).join('|'), x);
  P[x].forEach((p, i) => {
    if (i) bs()[i].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    const f = q(w, 'dialog .mo3'); assert.equal(f.getAttribute('data-mo3'), p.id); assert.equal(w.document.querySelectorAll('dialog .mo3').length, 1);
    assert.ok(f.querySelector('video').getAttribute('aria-label').endsWith(p.n), '影片的說明要是這個小動作的名稱');
    assert.equal(bs().filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent).join(), p.n);
    const d = txt(w, 'dialog .part-d'); assert.ok(d.includes(p.n) && d.includes(p.d)); assert.equal(/左右都要做/.test(d), !!p.lr);
  });
  /* 影片載不到：示範收起來，名稱和做法還在 */
  bs()[1].dispatchEvent(new w.MouseEvent('click', { bubbles: true })); q(w, 'dialog .mo3 video').dispatchEvent(new w.Event('error'));
  const f = q(w, 'dialog .mo3'); assert.ok(!f || f.hidden, x + ' 影片壞掉要收起來'); assert.ok(txt(w, 'dialog .part-d').includes(P[x][1].d));
  click(w, 'dialog [data-act="close"]');
}
open('st_split'); assert.equal(q(w, 'dialog .parts'), null, '其他動作沒有這排按鈕'); assert.equal(q(w, 'dialog .mo3').getAttribute('data-mo3'), 'st_split');
console.log('fix19 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
