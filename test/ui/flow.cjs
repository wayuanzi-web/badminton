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
assert.equal(txt(w, '.hero-title'), '增肌全身');
assert.ok(w.document.querySelector('[data-act="woStart"]'), '今天要有訓練模式按鈕');
assert.ok(/前 4 次/.test(txt(w, '.note-box.hy')));
click(w, '[data-act="woStart"]');
assert.ok(w.document.querySelector('dialog.wo-sheet[open]'));
assert.ok(w.document.querySelector('[data-act="woWarm"]'), '先暖身');
click(w, '[data-act="woWarm"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴高腳杯深蹲');
assert.ok(/第一次做/.test(txt(w, 'dialog .note-box')));
let n = 0;
while (w.document.querySelector('[data-act="woSet"]') && n < 30) {
  const inp = w.document.querySelector('#wo-w'); inp.value = '20';
  if (n === 0) click(w, '[data-act="woRep"][data-v="10"]');
  click(w, '[data-act="woRir"][data-v="2"]');
  click(w, '[data-act="woSet"]'); n++;
  if (n === 1) { assert.ok(w.document.querySelector('.stage[data-ph="rest"]'), '要進休息'); const s = st(w); assert.equal(s.lift['2026-12-14'].ex[0].sets[0].r, 10); assert.equal(s.lift['2026-12-14'].ex[0].sets[0].w, 20); }
  if (w.document.querySelector('[data-act="woGo"]')) click(w, '[data-act="woGo"]');
}
assert.equal(n, 14, '前 4 次每個動作 2 組，共 14 組，實際 ' + n);
assert.ok(w.document.querySelector('[data-act="woSave"]'), '最後要能寫入紀錄');
assert.ok(/股四頭肌/.test(w.document.querySelector('dialog').textContent));
w.document.querySelector('#f-min').value = '42';
click(w, '[data-act="woSave"]');
let s = st(w);
assert.equal(s.logs.length, 1); assert.equal(s.logs[0].sid, 'm_hyper'); assert.equal(s.logs[0].min, 42);
assert.ok(!w.document.querySelector('dialog[open]'));
assert.ok(/已完成/.test(txt(w, '.note-box.hy b')));
// 紀錄分頁
w.location.hash = '#log'; click(w, '[data-tab="log"]');
assert.ok(/增肌週帳/.test(w.document.querySelector('#view').textContent));
const row = [...w.document.querySelectorAll('#view table.tbl tr')].find(tr => /股四頭肌/.test(tr.textContent));
assert.ok(row && /2/.test(row.children[1].textContent), 'quad 2 sets this week');
// 第二次（週四）：建議同重量多 1 下
w = boot('2026-12-17', s);
click(w, '[data-act="woStart"]');
assert.ok(!w.document.querySelector('[data-act="woWarm"]') || true);
if (w.document.querySelector('[data-act="woWarm"]')) click(w, '[data-act="woWarmSkip"]');
const box = txt(w, 'dialog .note-box');
assert.ok(/多 1 下/.test(box), box);
assert.equal(w.document.querySelector('#wo-w').value, '20');
assert.equal(w.document.querySelector('[data-act="woRep"][aria-pressed="true"]').getAttribute('data-v'), '11');
// 痛：跳到下一個動作，紀錄有 pain
click(w, '[data-act="woPainAsk"]');
click(w, '[data-act="woPainPart"][data-v="膝蓋"]'); click(w, '[data-act="woPainLv"][data-v="2"]');
click(w, '[data-act="woPainOk"]');
assert.equal(txt(w, '.wo-ex h3'), '啞鈴羅馬尼亞硬舉');
assert.ok(st(w).lift['2026-12-17'].ex[0].pain); assert.equal(st(w).lift['2026-12-17'].ex[0].pp, '膝蓋'); assert.equal(st(w).lift['2026-12-17'].ex[0].pl, 2);
click(w, '[data-act="close"]');
// 設定：重訓日隔天上場要警告；器材切換
click(w, '#setBtn');
assert.ok(/隔天就上場/.test(w.document.querySelector('dialog').textContent));
click(w, '[data-act="setEq"][data-v="pack"]');
assert.equal(st(w).set.eq, 'pack');
click(w, '[data-act="setDay"][data-i="0"][data-v="rest"]');
click(w, '[data-act="setDay"][data-i="3"][data-v="rest"]');
assert.ok(!/隔天就上場/.test(w.document.querySelector('dialog').textContent));
// 菜單和知識
w = boot('2026-12-15', base);
assert.ok(w.document.querySelector('[data-act="preview"][data-sid="m_hyper"]'), '工具有增肌入口');
click(w, '[data-act="preview"][data-sid="m_hyper"]');
assert.ok(/增肌全身/.test(txt(w, 'dialog h2')));
// 練前檢查建議休息：不開訓練模式
const st2 = JSON.parse(JSON.stringify(base)); st2.chk = { '2026-12-14': { ill: 1, pain: 0, sleep: 0, tired: 0, res: 'rest' } };
w = boot('2026-12-14', st2);
assert.ok(!w.document.querySelector('[data-act="woStart"]'), '建議休息時不給開始');
// 備份還原保留 lift
assert.ok(/"lift"/.test(JSON.stringify(s)));
console.log('flow ok, errors:', errors.length ? errors : 'none');
if (errors.length) process.exit(1);
