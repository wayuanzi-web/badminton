const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict');
const html = fs.readFileSync(process.argv[2], 'utf8');
const KEY = 'badminton-handbook-v1';
const errors = [];
function boot(now, state) {
  const vc = new VirtualConsole();
  vc.on('error', e => errors.push(String(e && e.message || e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push('jsdom: ' + e.message); });
  const dom = new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem(KEY, JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
      w.matchMedia = () => ({ matches: true, addListener() {}, removeListener() {} }); w.scrollTo = () => {}; } });
  return dom.window;
}
const st = w => JSON.parse(w.localStorage.getItem(KEY));
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const txt = (w, sel) => { const el = w.document.querySelector(sel); return el ? el.textContent : null; };
const base = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] };


(async () => {
let w = boot('2026-12-14', base);
w.location.hash = '#menu'; click(w, '[data-tab="menu"]'); click(w, '[data-act="menuSeg"][data-v="ex"]');
const ids = Object.keys(w.eval('0') === 0 ? {} : {});
for (const x of ['hy_squat', 'st_pushup', 'hy_row', 'st_bridge', 'pw_split_jump', 'hy_press']) {
  const b = w.document.querySelector('[data-act="ex"][data-x="' + x + '"]');
  assert.ok(b, 'no button ' + x); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  let dl = [...w.document.querySelectorAll('dialog[open]')], dg = dl[dl.length - 1];
  const f3 = dg.querySelector('.mo3'); if (f3) { const ss = f3.querySelectorAll('source'); ss[ss.length - 1].dispatchEvent(new w.Event('error')); }   // 3D 影片載不到時的平面動畫
  const f = dg && dg.querySelector('.mo'); assert.ok(f, 'no motion ' + x);
  await new Promise(r => setTimeout(r, 120));
  const p = f.querySelector('path[data-k="n_th"]'); assert.ok(p && /^M/.test(p.getAttribute('d') || ''), 'no path ' + x);
  assert.equal(f.getAttribute('data-play'), '0', 'reduced motion starts paused');
  f.querySelector('[data-act="moToggle"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); assert.equal(f.getAttribute('data-play'), '1');
  const all = () => [...f.querySelectorAll('path[data-k]')].map(x => x.getAttribute('d')).join('|'); const d1 = all(); await new Promise(r => setTimeout(r, 2300));
  if (d1 === all()) console.log('DBG', errors, x, dl.length, f.getAttribute('data-mo'), f.getAttribute('data-play'), w.document.getElementsByClassName('mo').length);
  assert.notEqual(d1, all(), 'not animating ' + x);
  f.querySelector('[data-act="moToggle"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true })); assert.equal(f.getAttribute('data-play'), '0');
  const d2 = all(); await new Promise(r => setTimeout(r, 300)); assert.equal(d2, all(), 'paused ' + x);
  dg.querySelector('button[aria-label="關閉"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}
// workout mode shows it too
const flat = w => { const f3 = w.document.querySelector('dialog .mo3'); if (f3) { const ss = f3.querySelectorAll('source'); ss[ss.length - 1].dispatchEvent(new w.Event('error')); } };
w = boot('2026-12-14', base); click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]'); flat(w);
assert.ok(w.document.querySelector('dialog .wo-ex + .mo, dialog .mo.sm'), 'workout motion');
const nb = Object.assign({}, base, { set: Object.assign({}, base.set, { eq: 'none' }) });
w = boot('2026-12-14', nb); click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]'); flat(w);
assert.equal(w.document.querySelector('dialog .mo').getAttribute('data-mo'), 'st_split');
assert.ok(!w.document.querySelector('dialog .mo [data-k="n_db"]'), 'no dumbbell without equipment');
console.log('motion ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
