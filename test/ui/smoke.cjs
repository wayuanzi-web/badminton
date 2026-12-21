const path='/tmp/jtest/flow.cjs';
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs'); const assert = require('assert/strict');
const html = fs.readFileSync(process.argv[2], 'utf8'); const errors = [];
const vc = new VirtualConsole(); vc.on('error', e => errors.push(String(e && e.message || e))); vc.on('jsdomError', e => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
const dom = new JSDOM(html, { url: 'http://localhost:8765/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__BMT_NOW__ = '2026-12-16'; w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); }; w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; } });
const w = dom.window, d = w.document;
const click = sel => { const el = d.querySelector(sel); assert.ok(el, sel); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
for (const t of ['today', 'plan', 'menu', 'learn', 'log']) { click('[data-tab="' + t + '"]'); assert.ok(d.querySelector('#view').textContent.length > 50, t); assert.ok(!/顯示時出了問題/.test(d.querySelector('#view').textContent), t); }
click('[data-tab="learn"]'); click('[data-act="learn"][data-id="hyper"]'); assert.ok(/有效組/.test(d.querySelector('#view').textContent));
click('[data-tab="menu"]'); assert.ok(d.querySelector('[data-sid="m_hyper"]'));
click('[data-act="menuSeg"][data-v="ex"]'); click('[data-act="ex"][data-x="hy_press"]'); assert.ok(/示範影片/.test(d.querySelector('dialog').textContent)); click('dialog [data-act="close"]');
click('#setBtn'); assert.ok(/重訓用的器材/.test(d.querySelector('dialog').textContent));
console.log('smoke ok', errors.length ? errors : '');
if (errors.length) process.exit(1);
