const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: true }); w.scrollTo = () => {}; } }).window; }
// 使用者截圖的狀況：預設設定、週六場上日
let w = boot('2026-12-19', null); let d = w.document;
const boxes = [...d.querySelectorAll('#view .note-box')].map(b => b.textContent.slice(0, 12));
assert.ok(/排一份你/.test(boxes[0]), boxes); assert.ok(!d.querySelector('.note-box.hy'), 'no promo for brand-new users');
// 練過 3 次、沒排重訓日：才出現增肌介紹，可以按「不用了」收起
const lg = ds => ({ id: 'l' + ds, date: ds, kind: 'court', title: 'x', min: 60 });
const st3 = { v: 2, setup: true, set: { level: 0, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-12-07', sys: 21, sound: false, voice: false, kg: null, eq: 'none' }, logs: [lg('2026-12-08'), lg('2026-12-10'), lg('2026-12-12')] };
w = boot('2026-12-19', st3); d = w.document;
assert.ok(d.querySelector('.note-box.hy [data-act="hyOff"]'), 'promo with dismiss after 3 logs');
d.querySelector('.note-box.hy [data-act="hyOff"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
assert.ok(!d.querySelector('.note-box.hy'), 'promo dismissed');
assert.equal(JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).read.hyOff, true);
w = boot('2026-12-19', st3); d = w.document;
d.querySelector('.note-box.hy [data-act="do"]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
assert.equal(d.querySelector('.hero-title').textContent, '增肌全身');
assert.ok(d.querySelector('[data-act="woStart"]'));
// 排了重訓日：週條有重訓圖例
const st = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'none' }, logs: [] };
w = boot('2026-12-16', st); d = w.document;
assert.ok(/重訓/.test(d.querySelector('.legend').textContent)); assert.equal(d.querySelectorAll('.wk[data-kind="lift"]').length, 2);
assert.ok(/下一次重訓是週四/.test(d.querySelector('.note-box.hy').textContent));
d.querySelector('#setBtn').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
assert.ok(/版本 20\d\d-\d\d-/.test(d.querySelector('dialog').textContent));
console.log('promo ok', errors);
if (errors.length) process.exit(1);
