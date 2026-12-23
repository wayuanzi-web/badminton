const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state) { const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'https://localhost/badminton/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; } }).window; }
const click = (w, sel) => { const el = w.document.querySelector(sel); assert.ok(el, 'missing ' + sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const base = { v: 2, setup: true, set: { level: 1, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-11-30', sys: 21, sound: false, voice: false, kg: null, eq: 'none' }, day: {}, logs: [], tests: {}, read: { hint: 1 } };
const st = JSON.parse(JSON.stringify(base));
st.logs = [
  { id: 'a', date: '2026-12-15', kind: 'court', title: 'x', min: 90 },
  { id: 'm1', date: '2026-10-10', kind: 'match', title: '比賽', min: 30, result: 'W' },
  { id: 'm2', date: '2026-11-10', kind: 'match', title: '比賽', min: 30, result: 'L' },
  { id: 'm3', date: '2026-12-10', kind: 'match', title: '比賽', min: 30, result: 'W' }
];
st.tests = { w0: { six: 30, line: 20 }, w4: { six: 27, line: 22 } };
// 週二（上場日）：找不到人陪練的兩個替代、本週圓環 1/2（週二 12/15 有紀錄，查 12/15 那週）
let w = boot('2026-12-15', st), d = w.document;
const ring = d.querySelector('.wk-ring');
assert.ok(ring && /本週完成 1／3 堂/.test(ring.textContent.replace(/\s+/g, ' ')), 'ring ' + (ring && ring.textContent));
w = boot('2026-12-22', st); d = w.document;
assert.ok(d.querySelector('[data-act="do"][data-sid="m_solo_court"]'), 'solo option on court day');
assert.ok(d.querySelector('[data-act="do"][data-sid="m_play"]'), 'play option on court day');
assert.ok(/本週完成 0／3 堂/.test(d.querySelector('.wk-ring').textContent));
click(w, '[data-act="do"][data-sid="m_solo_court"]');
assert.ok(/一個人到球場/.test(d.querySelector('.hero-title').textContent), 'swapped to solo');
// 術語：點一下有說明
const t = d.querySelector('.term');
assert.ok(t, 'a term is marked');
click(w, '.term');
const dlg = d.querySelector('dialog[open]');
assert.ok(dlg && dlg.querySelector('h2').textContent === t.getAttribute('data-k'), 'term sheet');
// 每個術語在一個畫面只標一次
const ks = [...d.querySelectorAll('#view .term')].map(x => x.getAttribute('data-k'));
assert.equal(new Set(ks).size, ks.length, 'each term once');
// 紀錄頁：勝率折線、檢測小折線、隱私連結
w = boot('2026-12-22', st); d = w.document;
click(w, '#nav [data-tab="log"]');
const wr = [...d.querySelectorAll('.chart')].find(s => /比賽勝率/.test(s.textContent));
assert.ok(wr, 'win rate chart');
assert.ok(/2 勝 1 負，67%/.test(wr.textContent), wr.textContent);
assert.equal(wr.querySelectorAll('.wr-dot').length, 3);
assert.ok(d.querySelectorAll('.tbl.tests svg.spark').length >= 2, 'sparklines');
assert.ok(d.querySelector('a[href="legal.html#privacy"]'), 'privacy link');
// 比賽少於 3 場不畫勝率
const st2 = JSON.parse(JSON.stringify(st)); st2.logs = st2.logs.slice(0, 2);
w = boot('2026-12-22', st2); d = w.document; click(w, '#nav [data-tab="log"]');
assert.ok(![...d.querySelectorAll('.chart')].some(s => /比賽勝率/.test(s.textContent)), 'no win chart under 3 matches');
// 設定：三份文件連結
click(w, '[data-act="settings"]');
assert.equal(d.querySelectorAll('dialog[open] .legal-links a').length, 4);
assert.deepEqual(errors, []);
console.log('fix3 ok', JSON.stringify(errors));
