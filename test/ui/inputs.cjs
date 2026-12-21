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


let w = boot('2026-12-14', base);
click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
click(w, '[data-act="woRep"][data-v="11"]');
assert.equal(w.document.querySelector('[data-act="woRep"][data-v="11"]').getAttribute('aria-pressed'), 'true');
click(w, '[data-act="woRep"][data-v="10"]');
assert.equal(w.document.querySelector('[data-act="woRep"][data-v="10"]').getAttribute('aria-pressed'), 'true');
w.document.querySelector('#wo-w').value = '';
click(w, '[data-act="woKg"][data-d="2"]'); click(w, '[data-act="woKg"][data-d="2"]'); click(w, '[data-act="woKg"][data-d="-2"]');
assert.equal(w.document.querySelector('#wo-w').value, '2');
w.document.querySelector('#wo-w').value = '12';
click(w, '[data-act="woRir"][data-v="1"]'); click(w, '[data-act="woSet"]');
let s = st(w); assert.deepEqual(JSON.parse(JSON.stringify(s.lift['2026-12-14'].ex[0].sets[0])), { w: 12, r: 10, rir: 1, ok: true });
// 新增紀錄：常用值、加減、昨天
w = boot('2026-12-14', base);
w.location.hash = '#log'; click(w, '[data-tab="log"]');
click(w, '[data-act="addLog"]');
click(w, 'dialog [data-act="numSet"][data-v="60"]');
click(w, 'dialog [data-act="numStep"][data-d="5"]');
assert.equal(w.document.querySelector('#f-min').value, '65');
assert.equal(w.document.querySelector('dialog [data-act="numSet"][data-v="60"]').getAttribute('aria-pressed'), 'false');
click(w, 'dialog [data-act="dateSet"]:nth-child(2)');
assert.equal(w.document.querySelector('#f-date').value, '2026-12-13');
click(w, 'dialog [data-act="rpe"][data-v="6"]');
click(w, 'dialog [data-act="logSave"]');
s = st(w); assert.equal(s.logs[0].min, 65); assert.equal(s.logs[0].date, '2026-12-13'); assert.equal(s.logs[0].rpe, 6);
console.log('inputs ok, errors:', errors.length ? errors : 'none');
process.exit(0);
