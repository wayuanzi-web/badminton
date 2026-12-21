const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict'); const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
function boot(now, state) { const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  return new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = now; if (state) w.localStorage.setItem('badminton-handbook-v1', JSON.stringify(state)); w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: true }); w.scrollTo = () => {}; } }).window; }

const click = (w, sel) => { const e = w.document.querySelector(sel); assert.ok(e, 'missing ' + sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const st = { v: 2, setup: true, set: { level: 1, days: ['lift', 'court', 'rest', 'lift', 'rest', 'court', 'rest'], start: '2026-12-14', sys: 21, sound: false, voice: false, kg: null, eq: 'db' }, logs: [] };
(async () => {
const wait = ms => new Promise(r => setTimeout(r, ms));
let w = boot('2026-12-16', st), d = w.document;
// 返回手勢：開說明面板，按返回會先關掉面板
click(w, '#nav [data-tab="menu"]'); click(w, '[data-act="menuSeg"][data-v="ex"]');
click(w, '[data-act="ex"][data-x="st_squat"]');
assert.equal(d.querySelectorAll('dialog[open]').length, 1);
w.history.back(); await wait(80);
assert.equal(d.querySelectorAll('dialog[open]').length, 0, '返回要關掉面板');
// 用按鈕關掉：歷史也退回，不會多一步
const len0 = w.history.length;
click(w, '[data-act="ex"][data-x="st_squat"]'); click(w, 'dialog[open] [data-act="close"]'); await wait(80);
assert.equal(d.querySelectorAll('dialog[open]').length, 0);
assert.ok(!(w.history.state && w.history.state.bmtSheet), '關掉後回到原本那一步');
// 疊兩層：返回只關上面那層
click(w, '[data-act="ex"][data-x="st_squat"]'); click(w, '#setBtn');
assert.equal(d.querySelectorAll('dialog[open]').length, 2);
w.history.back(); await wait(80);
assert.equal(d.querySelectorAll('dialog[open]').length, 1, '只關最上面一層');
w.history.back(); await wait(80);
assert.equal(d.querySelectorAll('dialog[open]').length, 0);
// 搜尋：名稱有對到的排前面
d.querySelector('#exQ').value = '深蹲'; d.querySelector('#exQ').dispatchEvent(new w.Event('input', { bubbles: true }));
const firstSt = d.querySelector('#exList .grp .list [data-x]'); assert.ok(/深蹲/.test(firstSt.textContent), firstSt.textContent);
// 飲食：沒填體重不假設 70；有練增肌顯示 1.6 g/kg
click(w, '[data-act="menuSeg"][data-v="diet"]');
assert.equal(d.querySelector('#kg').value, ''); assert.ok(/填上體重/.test(d.querySelector('#calcOut').textContent));
d.querySelector('#kg').value = '70'; d.querySelector('#kg').dispatchEvent(new w.Event('input', { bubbles: true }));
assert.ok(/約 112 公克/.test(d.querySelector('#calcOut').textContent), d.querySelector('#calcOut').textContent);
await wait(700); assert.equal(JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).set.kg, 70, '停下來就存');
// 深色模式切換
click(w, '#setBtn'); click(w, '[data-act="setTheme"][data-v="dark"]');
assert.equal(d.documentElement.getAttribute('data-theme'), 'dark');
click(w, '[data-act="setTheme"][data-v="auto"]'); assert.equal(d.documentElement.getAttribute('data-theme'), null);
click(w, 'dialog[open] [data-act="close"]'); await wait(50);
// 備份日期
click(w, '#nav [data-tab="log"]'); assert.ok(/還沒有備份過/.test(d.body.textContent));
w = boot('2026-12-16', Object.assign({}, st, { bak: '2026-10-01' })); d = w.document; click(w, '#nav [data-tab="log"]');
assert.ok(/上次備份：10\/1（76 天前）。超過一個月/.test(d.body.textContent), 'backup age');

// 比賽紀錄：沒選勝負也沒比分要提醒；填了每局比分自動判斷勝負
w = boot('2026-12-16', st); d = w.document;
click(w, '#nav [data-tab="log"]'); click(w, '[data-act="addLog"]');
click(w, 'dialog[open] [data-act="segPick"][data-name="kind"][data-v="match"]');
click(w, 'dialog[open] [data-act="logSave"]');
assert.ok(/勝還是負/.test(d.querySelector('#toast').textContent), 'need result');
const setv = (id, v) => { d.querySelector('#' + id).value = v; };
setv('f-g0a', '21'); setv('f-g0b', '18'); setv('f-g1a', '19'); setv('f-g1b', '21');
click(w, 'dialog[open] [data-act="numStep"][data-for="f-g2a"][data-d="1"]');
assert.equal(d.querySelector('#f-g2a').value, '1');
setv('f-g2a', '21'); setv('f-g2b', '17');
click(w, 'dialog[open] [data-act="logSave"]');
const lg = JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).logs.pop();
assert.equal(lg.result, 'W'); assert.equal(lg.score, '21-18、19-21、21-17');

// 檢測工具：+1 計數、碼錶、倒數
w = boot('2026-12-16', st); d = w.document;
click(w, '#nav [data-tab="log"]'); const tb = d.querySelector('[data-act="tests"]'); assert.ok(tb, 'tests button'); tb.click();
click(w, 'dialog[open] [data-act="tTap"][data-id="serve"][data-d="1"]');
click(w, 'dialog[open] [data-act="tTap"][data-id="serve"][data-d="1"]');
click(w, 'dialog[open] [data-act="tTap"][data-id="serve"][data-d="-1"]');
assert.equal(d.querySelector('#t-serve').value, '1');
click(w, 'dialog[open] [data-act="tSw"][data-id="plank"]'); await wait(350);
assert.ok(/停止/.test(d.querySelector('[data-act="tSw"][data-id="plank"]').textContent));
click(w, 'dialog[open] [data-act="tSw"][data-id="plank"]');
const pv = parseFloat(d.querySelector('#t-plank').value); assert.ok(pv >= 0.2 && pv < 2, 'plank ' + pv);
click(w, 'dialog[open] [data-act="tCd"][data-id="wall"]');
assert.ok(/剩 30 秒/.test(d.querySelector('[data-act="tCd"][data-id="wall"]').textContent));
click(w, 'dialog[open] [data-act="tTap"][data-id="wall"][data-d="1"]');
click(w, 'dialog[open] [data-act="close"]'); await wait(700);
const tv = JSON.parse(w.localStorage.getItem('badminton-handbook-v1')).tests;
const k0 = Object.keys(tv)[0]; assert.equal(tv[k0].serve, 1); assert.equal(tv[k0].wall, 1);

// 第一次使用：闖關卡收起來，設定好之後才出現
w = boot('2026-12-19', null); d = w.document;
assert.ok(!d.querySelector('#view .gcard'), 'no game card on fresh'); assert.ok(!d.querySelector('#view .note-box.hy'), 'no promo on fresh');
w = boot('2026-12-19', st); d = w.document; assert.ok(d.querySelector('#view .gcard'), 'game card after setup');
console.log('p4 ok', errors); process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
