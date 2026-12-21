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
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const base = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] };
const vm = require('vm'); const dctx = {}; vm.createContext(dctx);
for (const f of ['data-motion.js', 'data-mo3d.js']) vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', '..', 'src', f), 'utf8').replace(/^const /gm, 'var '), dctx);
const top = w => { const dl = [...w.document.querySelectorAll('dialog[open]')]; return dl[dl.length - 1]; };
(async () => {
let w = boot('2026-12-14', base);
click(w, '[data-tab="menu"]'); click(w, '[data-act="menuSeg"][data-v="ex"]');
const ids = Object.keys(dctx.MO3D); assert.ok(ids.length >= 80, 'videos ' + ids.length);
for (const x of ['hy_squat', 'tc_clear', 'fw_front', 'cl_back', 'st_pushup']) {
  const b = w.document.querySelector('[data-act="ex"][data-x="' + x + '"]'); assert.ok(b, 'no button ' + x); b.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const dg = top(w), f = dg && dg.querySelector('.mo3'); assert.ok(f, 'no 3d ' + x);
  const vd = f.querySelector('video'), src = [...vd.querySelectorAll('source')].map(s => s.getAttribute('src'));
  assert.deepEqual(src, ['mo3d/' + x + '.mp4', 'mo3d/' + x + '.webm']); assert.equal(vd.getAttribute('poster'), 'mo3d/' + x + '.jpg');
  assert.ok(vd.muted || vd.hasAttribute('muted')); assert.ok(vd.hasAttribute('playsinline')); assert.ok(!vd.hasAttribute('autoplay'), 'reduced motion: no autoplay');
  assert.equal(f.getAttribute('data-play'), '0'); assert.ok(/BodyParts3D/.test(f.textContent), 'credit');
  // 提示字跟著時間
  const M = dctx.MO3D[x], last = M.q.filter(q => q[1]).pop();
  Object.defineProperty(vd, 'currentTime', { value: last[0] + 0.05, configurable: true }); vd.dispatchEvent(new w.Event('timeupdate'));
  assert.equal(f.querySelector('.mo-cue').textContent, last[1], 'cue ' + x);
  click(w, 'dialog[open] [data-act="mo3Toggle"]'); assert.equal(f.getAttribute('data-play'), '1');
  // 載不到影片：有平面動畫的換平面，沒有的收起來
  const srcs = vd.querySelectorAll('source'); srcs[srcs.length - 1].dispatchEvent(new w.Event('error'));
  const has2d = !!dctx.MOTION[x];
  if (has2d) assert.ok(dg.querySelector('.mo svg'), 'fallback 2d ' + x); else assert.ok(!dg.querySelector('.mo3:not([hidden])') && !dg.querySelector('.mo'), 'hidden ' + x);
  dg.querySelector('button[aria-label="關閉"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
}
w = boot('2026-12-14', base); click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.equal(w.document.querySelector('dialog .mo3.sm').getAttribute('data-mo3'), 'hy_squat');
const nb = Object.assign({}, base, { set: Object.assign({}, base.set, { eq: 'none' }) });
w = boot('2026-12-14', nb); click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.equal(w.document.querySelector('dialog .mo3').getAttribute('data-mo3'), 'st_split');
const vv = w.document.querySelector('dialog .mo3 video'); const ss = vv.querySelectorAll('source'); ss[1].dispatchEvent(new w.Event('error'));
assert.equal(w.document.querySelector('dialog .mo').getAttribute('data-mo'), 'st_split', 'fallback keeps equipment variant');
console.log('motion3 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
