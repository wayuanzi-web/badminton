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


const q = (w, s) => w.document.querySelector(s);
let w = boot('2026-12-14', base);
click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴高腳杯深蹲');
{ const m = w.document.querySelector('.wo-map'); assert.ok(m && m.querySelector('canvas.an3d[data-p~="quad"][data-y]'), '訓練模式有肌肉圖');
  assert.ok(/^\d×\d+–\d+$/.test(m.querySelector('.wo-big b').textContent), m.querySelector('.wo-big b').textContent);
  assert.ok(/股四頭肌/.test(m.textContent)); }
// 1 餘力沒選不能完成
q(w, '#wo-w').value = '16';
click(w, '[data-act="woSet"]');
{ const L = (st(w).lift || {})['2026-12-14']; assert.ok(!L || !L.ex[0].sets.length, '沒選餘力不能存'); }
assert.ok(/還能做幾下/.test(txt(w, '#toast')));
assert.ok(q(w, '[data-act="woRir"][data-target]'), '目標餘力有標出來');
// 2 跳過＋復原，打的重量回來
click(w, '[data-act="woSkip"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴羅馬尼亞硬舉');
assert.ok(st(w).lift['2026-12-14'].ex[0].skip, '跳過要存');
assert.ok(q(w, '#toast [data-act="woUndo"]'), '有復原按鈕');
click(w, '#toast [data-act="woUndo"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴高腳杯深蹲');
assert.equal(q(w, '#wo-w').value, '16', '跳過前打的重量要留著');
assert.ok(!st(w).lift['2026-12-14'].ex[0].skip);
// 3 做一組，休息時改這組
click(w, '[data-act="woRep"][data-v="10"]'); click(w, '[data-act="woRir"][data-v="2"]'); click(w, '[data-act="woSet"]');
assert.ok(q(w, '.stage[data-ph="rest"]'));
assert.ok(/16 公斤 × 10 下/.test(txt(w, '.wo-got')));
assert.equal(w.document.activeElement && w.document.activeElement.getAttribute('data-act'), 'woGo', '休息時焦點在休息結束');
click(w, '[data-act="woFix"]');
assert.ok(/更新第 1 組/.test(txt(w, '[data-act="woSet"]')));
click(w, '[data-act="woRep"][data-v="9"]'); click(w, '[data-act="woSet"]');
let sets = st(w).lift['2026-12-14'].ex[0].sets;
assert.equal(sets.length, 1); assert.equal(sets[0].r, 9);
assert.ok(/完成第 2 組/.test(txt(w, '[data-act="woSet"]')));
// 點已完成的組也能改
click(w, '[data-act="woEdit"][data-n="0"]');
assert.ok(/更新第 1 組/.test(txt(w, '[data-act="woSet"]')));
click(w, '[data-act="woEditOff"]');
assert.ok(/完成第 2 組/.test(txt(w, '[data-act="woSet"]')));
// 4 跳過、關掉、再開：接著做下一個沒跳過的
click(w, '[data-act="woSkip"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴羅馬尼亞硬舉');
click(w, 'dialog [data-act="close"]');
click(w, '[data-act="woStart"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴羅馬尼亞硬舉', '重開接著做，不回到跳過的');
// 進度不算跳過的組：深蹲做了 1 組就跳過，總數 = 1 + 其他 5 個動作各 2 組
assert.ok(/1 \/ 13 組/.test(txt(w, '.wo-top')), txt(w, '.wo-top'));
// 5 其餘都跳過：結束畫面列出跳過的，可以回去補做
for (let i = 0; i < 7 && q(w, '[data-act="woSkip"]'); i++) click(w, '[data-act="woSkip"]');
assert.ok(q(w, '[data-act="woSave"]'), '到結束畫面');
assert.ok(/跳過了 7 個動作/.test(w.document.querySelector('dialog').textContent));
click(w, '[data-act="woBack"][data-i="2"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴地板臥推');
// 6 會痛：先問，取消就回來
click(w, '[data-act="woPainAsk"]');
assert.ok(q(w, '[data-act="woPainPart"]'));
click(w, '[data-act="woPainOff"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴地板臥推');
console.log('wo2 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
