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
const q = (w, s) => w.document.querySelector(s), S2 = (kg, r, rir) => [{ w: kg, r, rir, ok: true }, { w: kg, r, rir, ok: true }];
const X6 = ['hy_squat', 'hy_rdl', 'hy_press', 'hy_row', 'hy_curl', 'hy_tri'], rec = (eq, sets) => ({ eq, ex: X6.map(x => ({ x, sets })) });
const mk = o => Object.assign({}, base, o, { set: Object.assign({}, base.set, o.set || {}) });
const oneSet = (w, kg, r) => { const i = q(w, '#wo-w'); if (i && kg !== null) i.value = kg; click(w, '[data-act="woRep"][data-v="' + (r || 10) + '"]'); click(w, '[data-act="woRir"][data-v="2"]'); click(w, '[data-act="woSet"]'); };
const go = w => { if (q(w, '[data-act="woGo"]')) click(w, '[data-act="woGo"]'); };

// 停練回來那天：不校準（校準日剛好碰到停練）
const lift = {}; for (let i = 0; i < 8; i++) lift[new Date(Date.UTC(2026, 10, 1) + i * 3 * 864e5).toISOString().slice(0, 10)] = rec('db', S2(20, 10, 2));
let w = boot('2026-12-14', mk({ lift, logs: Object.keys(lift).map((d, i) => ({ id: 'a' + i, date: d, kind: 'lift', title: '增肌全身', min: 50, sid: 'm_hyper' })) }));
assert.ok(/先減 1 成/.test(txt(w, '.note-box.hy')) && !/校準/.test(txt(w, '.note-box.hy')), txt(w, '.note-box.hy'));

// 加做提踵、用背包：今日清單、卡片、訓練模式是同一份動作；做完一個動作就自動打勾
w = boot('2026-12-14', mk({ set: { eq: 'pack', calf: true } }));
assert.ok(/今天 8 個動作/.test(txt(w, '.note-box.hy')));
const names = [...w.document.querySelectorAll('.row-main')].map(b => b.querySelector('.row-n').textContent);
assert.ok(names.includes('背包負重伏地挺身') && names.includes('背包提踵') && !names.includes('啞鈴臥推'), names.join());
click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.ok(q(w, '.wo-how[open]'), '第一次做：示範先打開'); assert.ok(/8–12 下/.test(txt(w, '.wo-tgt')));
assert.ok(q(w, '.wo-tgt').compareDocumentPosition(q(w, '.wo-how')) & 4, '重量和次數在示範上面');
oneSet(w, '12', 10);
assert.ok(/12 公斤 × 10 下/.test(txt(w, '.stage-n')), '休息時看得到下一組：' + txt(w, '.stage-n'));
go(w); assert.ok(!(st(w).day['2026-12-14'] || {}).m_hyper || !st(w).day['2026-12-14'].m_hyper.ck['1-0'], '還沒做完不打勾');
oneSet(w, '12', 10); assert.ok(/下一個動作：背包羅馬尼亞硬舉/.test(txt(w, '.stage-s')), txt(w, '.stage-s')); go(w);
assert.equal(st(w).day['2026-12-14'].m_hyper.ck['1-0'], 1, '做完兩組自動打勾');
for (let i = 0; i < 5; i++) click(w, '[data-act="woSkip"]');
// 趴姿 Y-T-W：有器材也可以不填重量
assert.ok(/Y-T-W/.test(txt(w, '.wo-ex h3'))); assert.ok(/徒手就留空/.test(txt(w, 'label[for="wo-w"]')));
oneSet(w, null, 12); assert.ok(q(w, '.stage[data-ph="rest"]'), '不填重量也能完成'); go(w); oneSet(w, null, 12); go(w);
assert.equal(st(w).lift['2026-12-14'].ex[6].sets[0].w, 0);
assert.equal(txt(w, '.wo-ex h3'), '背包提踵');
click(w, 'dialog [data-act="close"]');
assert.ok(q(w, '[data-ck="1-0"]').checked && q(w, '[data-ck="1-6"]').checked && !q(w, '[data-ck="1-1"]').checked, '今日清單跟著打勾，跳過的不打勾');
assert.ok(/^2 \//.test(txt(w, '#progTxt')), txt(w, '#progTxt'));

// 沒按「完成訓練」就離開：下次打開問要不要補記；補記後本週次數有算到
const half = st(w);
w = boot('2026-12-15', half);
assert.ok(/12\/14 週一的重訓還沒寫進紀錄/.test(w.document.querySelector('#view').textContent));
click(w, '[data-act="hyMiss"]');
let s = st(w); assert.equal(s.logs.length, 1); assert.equal(s.logs[0].date, '2026-12-14'); assert.equal(s.logs[0].sid, 'm_hyper'); assert.ok(s.logs[0].min >= 5);
assert.ok(q(w, 'dialog[open] #f-min'), '補記後打開紀錄，可以改時間'); assert.ok(!q(w, '[data-act="hyMiss"]'));
w = boot('2026-12-15', half); click(w, '[data-act="hyMissOff"]'); assert.equal(st(w).logs.length, 0); assert.ok(!q(w, '[data-act="hyMiss"]'));
w = boot('2026-12-16', st(w)); assert.ok(!q(w, '[data-act="hyMiss"]'), '說不用補就不再問');

// 徒手做到 12 下：指出下一個做法，可以換回來，做法有存；下次照那個做法比
const l12 = {}; ['2026-12-03', '2026-12-07', '2026-12-10'].forEach(d => { l12[d] = rec('none', S2(0, 12, 2)); });
w = boot('2026-12-14', mk({ set: { eq: 'none' }, lift: l12, logs: Object.keys(l12).map((d, i) => ({ id: 'b' + i, date: d, kind: 'lift', title: '增肌全身', min: 50, sid: 'm_hyper' })) }));
assert.ok([...w.document.querySelectorAll('.row-n')].some(e => e.textContent === '腳墊高伏地挺身'), '今日清單寫的是今天要做的做法');
click(w, '[data-act="woStart"]'); click(w, '[data-act="woWarmSkip"]');
assert.equal(txt(w, '.wo-ex h3'), '後腳抬高分腿蹲，下放 3 秒'); assert.ok(!/沒有進步/.test(txt(w, 'dialog')), '不會又說沒進步'); assert.ok(!q(w, '.wo-how[open]'), '做過的動作示範收起來');
click(w, '[data-act="woVr"][data-v="0"]'); assert.equal(txt(w, '.wo-ex h3'), '後腳抬高分腿蹲');
click(w, '[data-act="woVr"][data-v="1"]'); oneSet(w, null, 8);
assert.equal(st(w).lift['2026-12-14'].ex[0].vr, 1);

// 一週只排 1 天重訓：提醒一次，可以說一天就好
w = boot('2026-12-14', mk({ set: { days: ['lift', 'rest', 'rest', 'rest', 'rest', 'court', 'rest'] } }));
assert.ok(/只排 1 天重訓/.test(txt(w, '.note-box.hy'))); click(w, '[data-act="hy1Off"]'); assert.ok(!/只排 1 天重訓/.test(txt(w, '.note-box.hy'))); assert.equal(st(w).read.hy1, true);
console.log('fix14 ok, errors:', errors.length ? errors : 'none'); process.exit(errors.length ? 1 : 0);
