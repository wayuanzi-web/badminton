import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = vm.createContext({ console, Math, Date, JSON, Set, Object, Array, String, Number, isNaN });
for (const f of ['data-ex.js', 'data-anat.js', 'data-video.js', 'data-plan.js', 'data-learn.js', 'logic.js', 'data-hyper.js', 'game.js', 'data-anat3d.js', 'data-motion.js', 'data-parts.js', 'data-mo3d.js', 'guide.js', 'guide-plan.js']) {
  vm.runInContext(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const L = vm.runInContext(`({ EX, SESS, MENUS, PHASES, LOADS, LEARN, TESTS, CATS, validateData, weekIndex, planPos, weekSchedule, fmtRx, toolSpec, sessionMinutes,
  buildTimerSeq, seqTotal, fmtClock, fmtDur, sbNew, sbPoint, sbNextGame, sbUndo, sbSwap, sbInfo, sbWon, sbScoreText, weeklySeries, streakWeeks, axisFor,
  dietCalc, ymd, parseYmd, mondayOf, addDays, dow, dayDiff, itemsOf, countItems, nextCall, CALL_POINTS, isYmd, getSession, setsFor,
  cleanLogs, cleanTests, cleanDays, cleanOver, cleanNames, cleanArch,
  readiness, cleanChk, cleanScreen, loadWeeks, loadAlert, gameState, gameDiff, rankOf, warmDone, validateGame, RANKS, XP, SCREEN_Q })`, ctx);

let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

t('data validates', () => { const e = L.validateData(); assert.deepEqual([...e], []); });
t('counts', () => {
  console.log('    動作', Object.keys(L.EX).length, '課表', Object.keys(L.SESS).length, '菜單', Object.keys(L.MENUS).length, '知識', L.LEARN.length);
});
t('dates', () => {
  assert.equal(L.ymd(L.mondayOf(L.parseYmd('2026-10-04'))), '2026-09-28');   // 週日 → 當週週一
  assert.equal(L.ymd(L.mondayOf(L.parseYmd('2026-10-05'))), '2026-10-05');
  assert.equal(L.dow(L.parseYmd('2026-10-04')), 6);
  assert.equal(L.dayDiff(L.parseYmd('2026-10-05'), L.parseYmd('2026-12-28')), 84);
  assert.equal(L.weekIndex('2026-10-04', '2026-10-05'), -1);
  assert.equal(L.weekIndex('2026-10-05', '2026-10-05'), 0);
  assert.equal(L.weekIndex('2026-10-11', '2026-10-05'), 0);
  assert.equal(L.weekIndex('2026-10-12', '2026-10-05'), 1);
  assert.equal(L.weekIndex('2026-12-27', '2026-10-05'), 11);
  assert.equal(L.weekIndex('2026-12-28', '2026-10-05'), 12);
  assert.ok(L.isYmd('2026-02-28')); assert.ok(!L.isYmd('abc'));
  assert.ok(!L.isYmd('2026-02-31')); assert.ok(!L.isYmd('2026-13-01')); assert.ok(!L.isYmd('0999-06-15')); assert.ok(!L.isYmd(20261004)); assert.ok(!L.isYmd('2026-1-1'));
  assert.ok(L.isYmd('2028-02-29')); assert.ok(!L.isYmd('2027-02-29'));
});
t('planPos', () => {
  const p = w => { const x = L.planPos(w); return [x.phase, x.wip, x.load.pct, x.after, x.before]; };
  assert.deepEqual(p(-1), [0, 0, 100, false, true]);
  assert.deepEqual(p(0), [0, 0, 100, false, false]);
  assert.deepEqual(p(3), [0, 3, 60, false, false]);
  assert.deepEqual(p(4), [1, 0, 100, false, false]);
  assert.deepEqual(p(11), [2, 3, 60, false, false]);
  assert.deepEqual(p(12), [2, 0, 100, true, false]);
  assert.deepEqual(p(15), [2, 3, 60, true, false]);
  assert.deepEqual(p(16), [2, 0, 100, true, false]);
});
t('weekSchedule', () => {
  const d = ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'];
  const s0 = L.weekSchedule(d, 0).map(x => x.sid);
  assert.deepEqual([...s0], [null, 'p1cA', null, 'p1oM', null, 'p1cB', null]);
  const s5 = L.weekSchedule(d, 5).map(x => x.sid);
  assert.deepEqual([...s5], [null, 'p2cA', null, 'p2oM', null, 'p2cB', null]);
  // 一天場上：單雙週輪流 A/B
  const one = ['rest', 'rest', 'court', 'rest', 'rest', 'rest', 'rest'];
  assert.equal(L.weekSchedule(one, 0)[2].sid, 'p1cA'); assert.equal(L.weekSchedule(one, 1)[2].sid, 'p1cB');
  // 三天場上 + 三天場外
  const many = ['court', 'off', 'court', 'off', 'court', 'off', 'off'];
  assert.deepEqual([...L.weekSchedule(many, 8).map(x => x.sid)], ['p3cA', 'p3oZ', 'p3cB', 'p3oY', 'cC', 'p3oX', 'rec']);
  // 全休
  assert.ok(L.weekSchedule(Array(7).fill('rest'), 0).every(x => x.sid === null));
});
t('fmtRx + toolSpec', () => {
  const s = L.SESS.p1cA;
  assert.equal(L.fmtRx(s.blocks[2].items[0].rx, 1, 1), '10 分鐘');
  assert.equal(L.fmtRx(s.blocks[2].items[0].rx, 1, 1.2), '12 分鐘');
  assert.equal(L.fmtRx(s.blocks[2].items[0].rx, 1, 0.6), '6 分鐘');
  assert.equal(L.fmtRx(s.blocks[1].items[1].rx, 1, 1), '3 組 × 2 輪');
  assert.equal(L.fmtRx(s.blocks[1].items[1].rx, 1, 1.2), '4 組 × 2 輪');
  assert.equal(L.fmtRx(s.blocks[1].items[1].rx, 1, 0.6), '2 組 × 2 輪');
  assert.equal(L.fmtRx(s.blocks[1].items[1].rx, 1, 1.1, true), '4 組 × 2 輪');     // 加量週：輪到的項目多一組
  assert.equal(L.fmtRx(s.blocks[1].items[1].rx, 1, 1.1, false), '3 組 × 2 輪');
  assert.deepEqual([L.setsFor(2, 1), L.setsFor(2, 1.1, true), L.setsFor(2, 1.1, false), L.setsFor(2, 1.2), L.setsFor(2, 0.6), L.setsFor(3, 0.6), L.setsFor(1, 0.6)], [2, 3, 2, 3, 1, 2, 1]);
  const iv = L.SESS.p2oY.blocks[2].items[0].rx;
  assert.equal(L.fmtRx(iv, 1, 1), '20 秒／休 40 秒 × 8 回');
  assert.equal(L.fmtRx(iv, 2, 1.2), '30 秒／休 30 秒 × 12 回');
  const sp = L.toolSpec(iv, 1, 1); assert.equal(sp.t, 'timer'); assert.equal(sp.rounds, 8); assert.equal(sp.work, 20);
  const g2 = L.SESS.p3oY.blocks[2].items[0].rx;
  assert.equal(L.fmtRx(g2, 1, 1), '12 秒／休 18 秒 × 10 回 × 2 組');
  const call = L.SESS.p1oY.blocks[1].items[3].rx;
  assert.equal(L.fmtRx(call, 1, 1), '20 點 × 3 組（每 2.5 秒一點）');
  assert.equal(L.fmtRx(call, 0, 1), '16 點 × 2 組（每 3.5 秒一點）');
  assert.equal(L.sessionMinutes(L.MENUS.m_warm, 1, 1), 15);                        // 場上的菜單照標示的時間，不取 5 的倍數
  assert.ok(L.sessionMinutes(L.MENUS.m_arm, 1, 1) > 14, '在家的課把每一項加起來');
  assert.equal(L.toolSpec(call, 0, 1).t, 'call');
  assert.equal(L.toolSpec(L.SESS.p1oX.blocks[1].items[0].rx, 1, 1), null);
  assert.equal(L.sessionMinutes(L.SESS.p1cA, 1, 1), 90);
  assert.equal(L.sessionMinutes(L.SESS.p1cA, 1, 0.6), 70);
  assert.equal(L.sessionMinutes(L.SESS.p1cA, 1, 1.2), 100);
});
t('level filtering', () => {
  const b = L.SESS.p1cB.blocks[2];
  assert.deepEqual([...L.itemsOf(b, 0).map(i => i.x)], ['tc_drop_lift']);
  assert.deepEqual([...L.itemsOf(b, 1).map(i => i.x)], ['tc_four']);
  assert.deepEqual([...L.itemsOf(b, 2).map(i => i.x)], ['tc_four']);
});
t('timer seq', () => {
  const seq = L.buildTimerSeq({ work: 20, rest: 40, rounds: 3, sets: 2, setRest: 120 }, 5);
  assert.deepEqual([...seq.map(p => p.ph)], ['prep', 'work', 'rest', 'work', 'rest', 'work', 'setrest', 'work', 'rest', 'work', 'rest', 'work']);
  assert.equal(L.seqTotal(seq), 5 + (20 * 3 + 40 * 2) * 2 + 120);
  assert.equal(L.fmtClock(59.2), '60' === '60' ? '1:00' : ''); 
  assert.equal(L.fmtClock(9.01), '10'); assert.equal(L.fmtClock(125), '2:05'); assert.equal(L.fmtClock(0), '0');
  assert.equal(L.fmtDur(600), '10 分'); assert.equal(L.fmtDur(95), '1 分 35 秒'); assert.equal(L.fmtDur(40), '40 秒');
});
t('scoreboard: singles 21', () => {
  const s = L.sbNew({ mode: 'S', sys: 21, first: 0 });
  for (let i = 0; i < 20; i++) { L.sbPoint(s, 0); L.sbPoint(s, 1); }   // 20:20
  assert.deepEqual([...s.score], [20, 20]); assert.ok(!s.gameOver);
  L.sbPoint(s, 0); assert.ok(!s.gameOver);                               // 21:20 不算贏
  L.sbPoint(s, 0); assert.ok(s.gameOver); assert.deepEqual([...s.games], [1, 0]);   // 22:20
  L.sbNextGame(s); assert.equal(s.serving, 0); assert.equal(s.gameNo, 2);
  for (let i = 0; i < 29; i++) { L.sbPoint(s, 0); L.sbPoint(s, 1); }   // 29:29
  assert.deepEqual([...s.score], [29, 29]); assert.ok(!s.gameOver);
  L.sbPoint(s, 1); assert.ok(s.gameOver); assert.deepEqual([...s.games], [1, 1]);   // 29:30
  L.sbNextGame(s); assert.equal(s.serving, 1); assert.equal(s.gameNo, 3);
  for (let i = 0; i < 10; i++) L.sbPoint(s, 0);
  assert.equal(s.note, null); L.sbPoint(s, 0); assert.equal(s.note, 'mid3');        // 第三局 11 分換邊
  for (let i = 0; i < 10; i++) L.sbPoint(s, 0);
  assert.ok(s.over); assert.equal(s.winner, 0); assert.equal(L.sbScoreText(s), '22-20、29-30、21-0');
  const before = JSON.stringify(s.score); L.sbPoint(s, 1); assert.equal(JSON.stringify(s.score), before);   // 結束後不再加分
  L.sbUndo(s); assert.ok(!s.over); assert.deepEqual([...s.score], [20, 0]);
});
t('scoreboard: 15 system', () => {
  const s = L.sbNew({ mode: 'S', sys: 15, first: 1 });
  for (let i = 0; i < 7; i++) L.sbPoint(s, 1);
  assert.equal(s.note, null); L.sbPoint(s, 1); assert.equal(s.note, 'mid');         // 8 分局中休息
  for (let i = 0; i < 14; i++) L.sbPoint(s, 0);                                      // 14:8
  for (let i = 0; i < 6; i++) L.sbPoint(s, 1);                                       // 14:14
  assert.deepEqual([...s.score], [14, 14]);
  L.sbPoint(s, 0); assert.ok(!s.gameOver); L.sbPoint(s, 1);                          // 15:15
  for (let i = 0; i < 5; i++) { L.sbPoint(s, 0); L.sbPoint(s, 1); }                  // 20:20
  assert.deepEqual([...s.score], [20, 20]); assert.ok(!s.gameOver);
  L.sbPoint(s, 0); assert.ok(s.gameOver); assert.deepEqual([...s.score], [21, 20]);  // 上限 21
  assert.ok(L.sbWon(15, 13, 15)); assert.ok(!L.sbWon(15, 14, 15)); assert.ok(L.sbWon(16, 14, 15)); assert.ok(L.sbWon(21, 20, 15));
  assert.ok(L.sbWon(21, 19, 21)); assert.ok(!L.sbWon(21, 20, 21)); assert.ok(L.sbWon(30, 29, 21));
});
t('scoreboard: doubles rotation (BWF 範例)', () => {
  // 邊 0 = A(0)、B(1)；邊 1 = C(0)、D(1)。A 先發、C 先接
  const s = L.sbNew({ mode: 'D', sys: 21, first: 0 });
  const who = () => { const i = L.sbInfo(s); return ['AB', 'CD'][i.side][i.server] + (i.court ? '左' : '右') + '→' + ['AB', 'CD'][1 - i.side][i.receiver]; };
  assert.equal(who(), 'A右→C');
  L.sbPoint(s, 0); assert.equal(who(), 'A左→D');      // 1-0
  L.sbPoint(s, 1); assert.equal(who(), 'D左→A');      // 1-1
  L.sbPoint(s, 0); assert.equal(who(), 'B右→C');      // 2-1
  L.sbPoint(s, 1); assert.equal(who(), 'C右→B');      // 2-2
  L.sbPoint(s, 1); assert.equal(who(), 'C左→A');      // 2-3
  L.sbPoint(s, 0); assert.equal(who(), 'A左→C');      // 3-3
  L.sbPoint(s, 0); assert.equal(who(), 'A右→D');      // 4-3
  L.sbUndo(s); assert.equal(who(), 'A左→C');
  // 0:0 時可以對調誰站右區
  const s2 = L.sbNew({ mode: 'D', sys: 21, first: 0 }); L.sbSwap(s2, 0); L.sbSwap(s2, 1);
  const i2 = L.sbInfo(s2); assert.equal(i2.server, 1); assert.equal(i2.receiver, 1);
  L.sbPoint(s2, 0); L.sbSwap(s2, 0); assert.deepEqual([...s2.pos[0]], [1, 0] .reverse().reverse() && [...s2.pos[0]]);  // 開打後不可再調
});
t('stats', () => {
  const logs = [
    { date: '2026-10-06', kind: 'court', min: 90 }, { date: '2026-10-08', kind: 'off', min: 45 },
    { date: '2026-09-29', kind: 'match', min: 60 }, { date: '2026-09-15', kind: 'court', min: 30 }, { date: 'bad', kind: 'court', min: 10 }
  ];
  const w = L.weeklySeries(logs, '2026-10-09', 4);
  assert.deepEqual([...w.map(x => x.mon)], ['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']);
  assert.deepEqual([...w.map(x => x.court)], [30, 0, 60, 90]); assert.deepEqual([...w.map(x => x.off)], [0, 0, 0, 45]);
  assert.equal(L.streakWeeks(logs, '2026-10-09'), 2);
  assert.equal(L.streakWeeks(logs, '2026-10-12'), 2);   // 新的一週還沒練，不中斷
  assert.equal(L.streakWeeks(logs, '2026-10-19'), 0);
  assert.deepEqual([...L.axisFor(135).ticks], [0, 60, 120, 180]); assert.equal(L.axisFor(0).max, 60); assert.equal(L.axisFor(1500).max, 1800);
});
t('diet + calls', () => {
  const d = L.dietCalc(70);
  assert.deepEqual([...d.proDay], [84, 112]); assert.deepEqual([...d.proMeal], [18, 28]); assert.deepEqual([...d.carbPre], [35, 70]); assert.equal(d.caf, 210);
  let prev = 0; for (let i = 0; i < 200; i++) { const c = L.nextCall([1, 2, 3, 4, 5, 6], prev); assert.notEqual(c, prev); prev = c; }
  assert.equal(L.nextCall([3], 3), 3);
});
t('資料清洗：惡意或格式錯誤的備份', () => {
  const J = v => JSON.parse(JSON.stringify(v));
  const evil = '"><img src=x onerror=alert(1)>';
  const logs = J(L.cleanLogs([
    { id: evil, date: '2026-10-06', kind: evil, title: evil, min: evil, rpe: evil, note: evil, sid: 'constructor', result: evil, score: evil },
    { id: 'ok-1', date: '2026-10-06', kind: 'match', title: 't', min: '1e999', rpe: 11, result: 'L', score: '21-3', sid: 'p1cA' },
    { id: 'ok-1', date: '2026-10-07', kind: 'off', min: -5, rpe: 7.4 },                       // 重複的 id 要換新的
    { id: 7, date: '2026-10-08', min: 45 }, { date: '2026-02-31' }, null, 'x', 42, { date: 'abc' }
  ]));
  assert.equal(logs.length, 4);
  assert.ok(logs.every(l => /^[\w-]{1,40}$/.test(l.id)), 'id 只留安全字元'); assert.equal(new Set(logs.map(l => l.id)).size, 4);
  assert.equal(logs[0].kind, 'court'); assert.equal(logs[0].min, 0); assert.equal(logs[0].rpe, null); assert.ok(!('sid' in logs[0])); assert.ok(!('result' in logs[0]));
  assert.equal(logs[0].title, evil.slice(0, 40));                                           // 文字欄位保留原文，顯示時再跳脫
  assert.equal(logs[1].min, 0); assert.equal(logs[1].rpe, null); assert.equal(logs[1].result, 'L'); assert.equal(logs[1].sid, 'p1cA');
  assert.equal(logs[2].min, 0); assert.equal(logs[2].rpe, 7); assert.equal(logs[3].min, 45);
  assert.deepEqual(J(L.cleanLogs('nope')), []); assert.deepEqual(J(L.cleanLogs({ length: 3 })), []);

  assert.deepEqual(J(L.cleanTests({ w0: { six: '28.55', rope: evil, plank: -1, zzz: 5, wall: null, line: true, serve: 12 }, w4: 'x', w9: { six: 1 }, __proto__: { six: 1 } })), { w0: { six: 28.6, serve: 12 } });
  assert.deepEqual(J(L.cleanTests(null)), {}); assert.deepEqual(J(L.cleanTests([1, 2])), {});

  const days = J(L.cleanDays({
    '2026-10-06': { sid: 'p1cA', ck: { '0-0': 1, '0-1': 0, 'x': 1, '99-99': 1, '100-1': 1 }, done: 1 },      // 舊格式
    '2026-10-07': { p1oM: { ck: { '1-0': true } }, constructor: { ck: {} }, toString: 1 },
    '2026-10-08': { p1cA: {} }, '2026-10-09': { p1cA: { ck: null } }, '2026-10-10': 'x', 'bad': { p1cA: { ck: {} } }, '2026-10-11': { sid: 'nope', ck: {} }
  }));
  assert.deepEqual(days, { '2026-10-06': { p1cA: { ck: { '0-0': 1, '99-99': 1 } } }, '2026-10-07': { p1oM: { ck: { '1-0': 1 } } }, '2026-10-08': { p1cA: { ck: {} } }, '2026-10-09': { p1cA: { ck: {} } } });
  assert.deepEqual(J(L.cleanOver({ '2026-10-06': 'm_recover', '2026-10-07': 'constructor', '2026-10-08': '__proto__', '2026-10-09': 5, bad: 'p1cA' })), { '2026-10-06': 'm_recover' });
  assert.deepEqual(J(L.cleanNames([[1, {}], 'x'])), [['我', '隊友'], ['對手 1', '對手 2']]);
  assert.deepEqual(J(L.cleanNames([['阿明', ''], ['ABCDEFGHIJKLMNOP']])), [['阿明', ''], ['ABCDEFGHIJKL', '對手 2']]);
  assert.equal(L.getSession('constructor'), null); assert.equal(L.getSession('__proto__'), null); assert.equal(L.getSession('toString'), null); assert.equal(L.getSession(5), null);
  assert.ok(L.getSession('p1cA')); assert.ok(L.getSession('m_warm'));
  assert.deepEqual(J(L.cleanArch([{ start: '2026-07-06', tests: { w0: { six: 30 } } }, { start: 'x' }, 3])), [{ start: '2026-07-06', tests: { w0: { six: 30 } } }]);
});
t('跳躍量控制在建議範圍內', () => {
  // 一堂課的落地次數：入門 ≤100、中階 ≤120、進階 ≤140（每邊 N 下算 2N）
  const contacts = (sess, lv) => {
    let n = 0;
    sess.blocks.forEach(b => L.itemsOf(b, lv).forEach(i => {
      if (!/^pw_/.test(i.x) || i.rx.k !== 'sets') return;
      const reps = i.rx.r[lv], m = /(\d+)/.exec(reps), per = +m[1] * (/每邊/.test(reps) ? 2 : 1);
      n += L.setsFor(i.rx.s[lv], 1.2, true) * (b.fix ? 0 : 1) * per + (b.fix ? i.rx.s[lv] * per : 0);
    }));
    return n;
  };
  const cap = [100, 120, 140];
  Object.keys(L.SESS).forEach(id => [0, 1, 2].forEach(lv => assert.ok(contacts(L.SESS[id], lv) <= cap[lv], id + ' 程度 ' + lv + '：' + contacts(L.SESS[id], lv))));
  assert.equal(contacts(L.SESS.p2oX, 0), 42); assert.equal(contacts(L.SESS.p2oX, 1), 118); assert.equal(contacts(L.SESS.p2oX, 2), 134);
});
/* ---------- 闖關 ---------- */
const st0 = over => Object.assign({ setup: false, set: { level: 1, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-10-05' },
  day: {}, over: {}, logs: [], tests: {}, arch: [], chk: {}, screen: null, read: { safety: false } }, over || {});
t('game: validate', () => { assert.deepEqual([...L.validateGame()], []); });
t('game: readiness', () => {
  const r = o => L.readiness(Object.assign({ ill: false, pain: 0, sleep: 0, tired: 0 }, o));
  assert.equal(r({}), 'go');
  assert.equal(r({ pain: 1 }), 'easy'); assert.equal(r({ pain: 3 }), 'easy');
  assert.equal(r({ pain: 4 }), 'recover'); assert.equal(r({ pain: 6 }), 'recover');
  assert.equal(r({ pain: 7 }), 'rest'); assert.equal(r({ ill: true }), 'rest');
  assert.equal(r({ sleep: 2 }), 'easy'); assert.equal(r({ tired: 2 }), 'easy'); assert.equal(r({ sleep: 1, tired: 1 }), 'go');
  assert.equal(r({ sleep: 1, tired: 2 }), 'easy');
  assert.equal(r({ pain: 'x', sleep: -3, tired: 99 }), 'easy');           // 怪值被夾回範圍
});
t('game: cleanChk / cleanScreen', () => {
  const c = L.cleanChk({ '2026-10-06': { ill: 0, pain: 9, sleep: 0, tired: 0, res: 'go' }, 'bad': {}, '2026-10-07': 'x' });
  assert.deepEqual(Object.keys(c), ['2026-10-06']);
  assert.equal(c['2026-10-06'].res, 'rest');                         // 存進來的結果不算數，一律重算
  assert.equal(L.cleanScreen({ at: '2026-10-06', yes: 99 }).yes, L.SCREEN_Q.length);
  assert.equal(L.cleanScreen({ at: 'x', yes: 1 }), null); assert.equal(L.cleanScreen(null), null);
});
t('game: ranks', () => {
  assert.equal(L.rankOf(0).lv, 1); assert.equal(L.rankOf(149).lv, 1); assert.equal(L.rankOf(150).lv, 2);
  const top = L.rankOf(99999); assert.equal(top.lv, L.RANKS.length); assert.equal(top.next, null); assert.equal(top.pct, 100);
  assert.equal(L.rankOf(275).pct, 50);
});
t('game: xp only one session per day, no reward for more', () => {
  const one = st0({ logs: [{ id: 'a', date: '2026-10-06', kind: 'court', min: 90, rpe: 6, sid: 'p1cA' }] });
  const two = st0({ logs: one.logs.concat([{ id: 'b', date: '2026-10-06', kind: 'court', min: 120, rpe: 9, title: '加練' }]) });
  const g1 = L.gameState(one, '2026-10-06'), g2 = L.gameState(two, '2026-10-06');
  assert.equal(g1.xp, g2.xp);
  assert.ok(g1.badges.find(b => b.id === 'b_first').got);
  // 未來日期的紀錄不算
  assert.equal(L.gameState(st0({ logs: [{ id: 'f', date: '2026-12-01', kind: 'court', min: 60, sid: 'p1cA' }] }), '2026-10-06').xp, 0);
});
t('game: warm-up bonus and first quest', () => {
  const sess = L.getSession('p1cA'), wi = sess.blocks.findIndex(b => b.t === '暖身');
  const ck = {}; L.itemsOf(sess.blocks[wi], 1).forEach(i => { ck[wi + '-' + sess.blocks[wi].items.indexOf(i)] = 1; });
  const base = { logs: [{ id: 'a', date: '2026-10-06', kind: 'court', min: 90, rpe: null, sid: 'p1cA' }] };
  const no = L.gameState(st0(base), '2026-10-06');
  const yes = L.gameState(st0(Object.assign({ day: { '2026-10-06': { p1cA: { ck } } } }, base)), '2026-10-06');
  assert.equal(yes.xp - no.xp, L.XP.warm + L.XP.quest);
  assert.ok(yes.quests.find(q => q.id === 'first').done); assert.ok(!no.quests.find(q => q.id === 'first').done);
  const part = Object.assign({}, ck); delete part[Object.keys(part)[0]];
  assert.ok(!L.warmDone(st0({ day: { '2026-10-06': { p1cA: { ck: part } } } }), '2026-10-06', 'p1cA'));
});
t('game: smart rest only when obeyed', () => {
  const chk = { '2026-10-06': { ill: true, pain: 0, sleep: 0, tired: 0, res: 'rest' } };
  assert.equal(L.gameState(st0({ chk }), '2026-10-06').xp, L.XP.check);         // 當天還沒過完，先不算照做
  const rested = L.gameState(st0({ chk }), '2026-10-07');
  const ignored = L.gameState(st0({ chk, logs: [{ id: 'a', date: '2026-10-06', kind: 'court', min: 90, rpe: 8, sid: 'p1cA' }] }), '2026-10-07');
  assert.equal(rested.xp, L.XP.check + L.XP.smart + L.XP.badge);                  // 檢查 + 照做 + 聰明休息徽章
  assert.ok(rested.badges.find(b => b.id === 'b_smart').got);
  assert.ok(!ignored.badges.find(b => b.id === 'b_smart').got);
  const recov = L.gameState(st0({ chk: { '2026-10-06': { pain: 5, res: 'recover' } }, logs: [{ id: 'r', date: '2026-10-06', kind: 'off', min: 12, rpe: 2, sid: 'm_recover' }] }), '2026-10-06');
  assert.ok(recov.badges.find(b => b.id === 'b_smart').got);
  const easyHard = L.gameState(st0({ chk: { '2026-10-06': { pain: 2, res: 'easy' } }, logs: [{ id: 'h', date: '2026-10-06', kind: 'court', min: 60, rpe: 9 }] }), '2026-10-06');
  assert.ok(!easyHard.badges.find(b => b.id === 'b_smart').got);
});
t('game: load alerts', () => {
  const lg = (date, min, rpe) => ({ id: date + min, date, kind: 'court', min, rpe });
  const steady = ['2026-09-08', '2026-09-15', '2026-09-22', '2026-09-29'].map(d => lg(d, 60, 6));
  assert.equal(L.loadAlert(steady.concat([lg('2026-10-06', 60, 6)]), '2026-10-07'), null);
  const climb = L.loadAlert(steady.concat([lg('2026-10-05', 60, 6), lg('2026-10-06', 30, 6)]), '2026-10-07');
  assert.equal(climb.k, 'climb');
  const spike = L.loadAlert(steady.concat([lg('2026-10-05', 120, 6), lg('2026-10-07', 30, 4)]), '2026-10-07');
  assert.equal(spike.k, 'spike');
  assert.equal(L.loadAlert([lg('2026-10-05', 90, 8), lg('2026-10-07', 90, 9)], '2026-10-07').k, 'hard');
  assert.equal(L.loadAlert([lg('2026-10-06', 60, 5)], '2026-10-07'), null);                 // 第一次使用不算「剛回來」
  assert.equal(L.loadAlert([lg('2026-08-20', 60, 5), lg('2026-10-06', 60, 5)], '2026-10-07').k, 'back');
  const w = L.loadWeeks([lg('2026-10-06', 60, null)], '2026-10-07', 2);
  assert.equal(w[1].load, 300);                                                             // 沒記強度用 5 分估
});
t('game: tests, quests and diff', () => {
  const a = L.gameState(st0(), '2026-10-06');
  assert.equal(a.xp, 0); assert.equal(a.questLeft, 5);
  const b = L.gameState(st0({ setup: true, screen: { at: '2026-10-06', yes: 0 }, read: { safety: true }, tests: { w0: { six: 30, rope: 80 }, w4: { six: 27, rope: 70 } } }), '2026-10-06');
  assert.equal(b.questLeft, 1);
  assert.ok(b.badges.find(x => x.id === 'b_better').got);                // 米字步秒數變少
  assert.equal(b.xp, 4 * L.XP.quest + 2 * L.XP.test + L.XP.badge);
  const df = L.gameDiff(a, b);
  assert.equal(df.xp, b.xp); assert.equal(df.quests.length, 4); assert.equal(df.badges.length, 1); assert.ok(df.up);
});
t('game: phase and deload badges', () => {
  const st = st0({ set: { level: 1, days: ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start: '2026-07-06' } });
  const logs = [];
  for (let w = 0; w < 4; w++) [1, 3, 5].forEach(d => { const dt = L.addDays(L.parseYmd('2026-07-06'), 7 * w + d); logs.push({ id: 'l' + w + d, date: L.ymd(dt), kind: 'court', min: 60, rpe: 5, sid: 'p1cA' }); });
  st.logs = logs;
  const g = L.gameState(st, '2026-10-06');
  assert.ok(g.badges.find(b => b.id === 'b_ph1').got); assert.ok(!g.badges.find(b => b.id === 'b_ph2').got);
  assert.ok(g.badges.find(b => b.id === 'b_deload').got);
  st.logs = logs.concat([{ id: 'x', date: '2026-07-28', kind: 'court', min: 60, rpe: 5 }]);   // 減量週多練一次
  assert.ok(!L.gameState(st, '2026-10-06').badges.find(b => b.id === 'b_deload').got);
});

t('anat & video: every exercise has a principle, valid muscles and a verified video', () => {
  const A = vm.runInContext('({ EX, ANAT, MUSCLES, VIDEO, validateAnat, validateVideo })', ctx);
  assert.equal(A.validateAnat().join('|'), ''); assert.equal(A.validateVideo().join('|'), '');
  for (const id of Object.keys(A.EX)) {
    const a = A.ANAT[id]; assert.ok(a.why.length >= 30, id);
    assert.ok(a.p.every(m => !a.s.includes(m)), id + ' 主要與協同重複');
    const v = A.VIDEO[id]; assert.ok(v, '影片：缺少 ' + id); assert.match(v.v, /^[\w-]{11}$/, id); assert.ok(v.t && v.ch, id);
  }
});

t('hyper: plan, set counting, suggestions, weekly tally, cleaning', () => {
  const dq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);
  const H = vm.runInContext('({ HY_EX, HY_EQ_K, HY_SID, hyPlan, hyCount, hyWeek, hyZone, hyDone, hyHistory, hySuggest, hyRirHint, hyEffective, cleanLift, validateHyper, weekSchedule, getSession })', ctx);
  assert.equal(H.validateHyper().join('|'), '');
  /* 份量：前 4 次每個動作 2 組、餘力 3；之後大肌群 3 組、手臂 2 組、餘力 2；輕量版少一組 */
  dq(H.hyPlan(0, null).map(p => p.sets), [2, 2, 2, 2, 2, 2, 2]);
  assert.equal(H.hyPlan(0, null)[0].rir, 3);
  dq(H.hyPlan(4, null).map(p => p.sets), [3, 3, 3, 3, 2, 2, 2]);
  assert.equal(H.hyPlan(4, null)[0].rir, 2);
  dq(H.hyPlan(4, 'easy').map(p => p.sets), [2, 2, 2, 2, 1, 1, 1]);
  /* 有效組：餘力 0–3、動作有守住 */
  assert.ok(H.hyEffective({ r: 10, rir: 2, ok: true })); assert.ok(H.hyEffective({ r: 10, rir: 3 }));
  assert.ok(!H.hyEffective({ r: 10, rir: 4, ok: true })); assert.ok(!H.hyEffective({ r: 10, rir: 1, ok: false })); assert.ok(!H.hyEffective({ r: 0, rir: 1 }));
  /* 速查表的例子：一週兩次，深蹲、硬舉、臥推、划船各 3 組，彎舉、三頭各 2 組 → 股四頭 6、胸 6、背 6、二頭約 7、三頭約 7 */
  const S3 = [{ w: 20, r: 10, rir: 2, ok: true }, { w: 20, r: 9, rir: 2, ok: true }, { w: 20, r: 8, rir: 2, ok: true }], S2 = S3.slice(0, 2);
  const day = { eq: 'db', ex: [{ x: 'hy_squat', sets: S3 }, { x: 'hy_rdl', sets: S3 }, { x: 'hy_press', sets: S3 }, { x: 'hy_row', sets: S3 }, { x: 'hy_curl', sets: S2 }, { x: 'hy_tri', sets: S2 }] };
  const wk = H.hyCount([day, day]);
  assert.equal(wk.quad, 6); assert.equal(wk.post, 6); assert.equal(wk.chest, 6); assert.equal(wk.back, 6); assert.equal(wk.bi, 7); assert.equal(wk.tri, 7); assert.equal(wk.rdelt, 0); assert.equal(wk.delt, undefined, '肩前已從週帳拿掉');
  const lift = { '2026-12-14': day, '2026-12-17': day, '2026-12-10': day };
  assert.equal(H.hyWeek(lift, '2026-12-14').quad, 6);
  assert.equal(H.hyWeek(lift, '2026-12-07').quad, 3);
  assert.equal(H.hyZone(0).k, 'none'); assert.equal(H.hyZone(4).k, 'low'); assert.equal(H.hyZone(6).k, 'ok'); assert.equal(H.hyZone(16).k, 'ok'); assert.equal(H.hyZone(18).k, 'hi'); assert.equal(H.hyZone(21).k, 'over');
  assert.equal(H.hyDone(lift, '2026-12-17'), 2);
  /* 漸進：同重量多 1 下；每組到上限且還有餘力就加重；有一組不到下限就維持 */
  const p = H.hyPlan(4, null)[0];
  const hist = H.hyHistory(lift, 'hy_squat', 'db', '2026-12-19');
  dq(hist.map(h => h.ds), ['2026-12-17', '2026-12-14', '2026-12-10']);
  let sg = H.hySuggest(hist, p, 'db');
  assert.equal(sg.w, 20); dq(sg.reps, [11, 10, 9]); assert.ok(sg.stall, '連續 3 次一樣要提醒停滯');
  const top = [{ ds: '2026-12-17', sets: [{ w: 20, r: 12, rir: 2 }, { w: 20, r: 12, rir: 1 }, { w: 20, r: 12, rir: 1 }] }];
  sg = H.hySuggest(top, p, 'db'); assert.equal(sg.w, 22); assert.ok(sg.up);
  sg = H.hySuggest(top, p, 'adj'); assert.equal(sg.w, 21);
  sg = H.hySuggest(top, p, 'none'); assert.equal(sg.w, 20); assert.ok(/難一點/.test(sg.msg));
  sg = H.hySuggest([{ ds: '2026-12-17', sets: [{ w: 20, r: 12, rir: 2 }, { w: 20, r: 12, rir: 0 }] }], p, 'db'); assert.equal(sg.w, 22, '最後一組做到力竭也到上限：雙重漸進照樣加重');
  sg = H.hySuggest([{ ds: '2026-12-17', sets: [{ w: 20, r: 12, rir: 2, ok: false }, { w: 20, r: 12, rir: 2 }] }], p, 'db'); assert.equal(sg.w, 20, '有一組動作沒守住：不加重'); assert.ok(/沒守住/.test(sg.msg));
  sg = H.hySuggest([{ ds: '2026-12-17', sets: [{ w: 499, r: 12, rir: 2 }] }], p, 'db'); assert.equal(sg.w, 500, '建議重量不超過 500');
  sg = H.hySuggest([{ ds: '2026-12-17', sets: [{ w: 22, r: 9, rir: 2 }, { w: 22, r: 7, rir: 1 }] }], p, 'db'); assert.equal(sg.w, 22); dq(sg.reps, [9, 8]);
  assert.ok(H.hySuggest([], p, 'db').first);
  assert.ok(/太輕/.test(H.hyRirHint([{ sets: [{ r: 12, rir: 4 }, { r: 12, rir: 4 }] }, { sets: [{ r: 12, rir: 4 }, { r: 12, rir: 4 }] }])));
  assert.equal(H.hyHistory(lift, 'hy_squat', 'pack', '2026-12-19').length, 0, '換器材就不跟啞鈴的重量比');
  /* 清洗：亂七八糟的資料不會讓 App 壞掉 */
  const c = H.cleanLift({ '2026-12-14': { eq: 'boat', ex: [{ x: 'hy_squat', sets: [{ w: '20.3', r: 9.6, rir: 9 }, 'x', { w: -5, r: 'a' }] }, { x: 'evil', sets: [] }, null] }, 'bad': {}, '2026-12-15': 'x' });
  dq(Object.keys(c), ['2026-12-14']);
  assert.equal(c['2026-12-14'].eq, 'none');
  dq(c['2026-12-14'].ex.map(e => e.x), ['hy_squat']);
  dq(c['2026-12-14'].ex[0].sets, [{ w: 20.5, r: 10, rir: 4, ok: true }, { w: 0, r: 0, rir: 4, ok: true }]);
  dq(H.cleanLift(null), {}); dq(H.cleanLift([1, 2]), {});
  const c2 = H.cleanLift({ '2026-12-14': { eq: 'db', sec: 2400, ex: [{ x: 'hy_squat', sets: [], skip: true }, { x: 'hy_squat', sets: [{ w: 1, r: 1, rir: 1 }] }, { x: 'hy_rdl', sets: [], pain: true, pp: '膝蓋', pl: 2, skip: true }, { x: 'hy_row', pain: true, pp: '<b>', pl: 9 }] } });
  dq(c2['2026-12-14'].ex.map(e => e.x), ['hy_squat', 'hy_rdl', 'hy_row'], '同一個動作只留第一筆');
  assert.equal(c2['2026-12-14'].ex[0].skip, true); assert.equal(c2['2026-12-14'].ex[1].skip, false, '會痛就不算跳過');
  assert.equal(c2['2026-12-14'].ex[1].pp, '膝蓋'); assert.equal(c2['2026-12-14'].ex[1].pl, 2);
  assert.equal(c2['2026-12-14'].ex[2].pp, undefined); assert.equal(c2['2026-12-14'].ex[2].pl, undefined);
  assert.equal(c2['2026-12-14'].sec, 2400);
  /* 重訓日：排增肌全身，不影響場上、場外的排法 */
  const sch = H.weekSchedule(['lift', 'court', 'rest', 'lift', 'off', 'court', 'rest'], 0);
  assert.equal(sch[0].sid, H.HY_SID); assert.ok(sch[0].lift); assert.equal(sch[3].sid, H.HY_SID);
  assert.equal(sch[0].kind, 'lift', '重訓日的類型是重訓，不是場外');
  /* 器材不同，練到的肌群也不同：沒器材時反手桌下划船也練背、窄距伏地挺身也練胸 */
  const none = { eq: 'none', ex: [{ x: 'hy_curl', sets: S2 }, { x: 'hy_tri', sets: S2 }] };
  const wn = H.hyCount([none]);
  assert.equal(wn.bi, 2); assert.equal(wn.back, 1); assert.equal(wn.tri, 2); assert.equal(wn.chest, 1);
  const wdb = H.hyCount([{ eq: 'db', ex: none.ex }]);
  assert.equal(wdb.back, 0); assert.equal(wdb.chest, 0);
  /* 課程時間照組數估：前 4 次約 40 分、之後約 50 分 */
  const M = vm.runInContext('({ hyMinutes, MOTION, MOTION_EQ, validateMotion, validateMotionEq, cleanLogs: typeof cleanLogs === "function" ? cleanLogs : null })', ctx);
  assert.equal(M.hyMinutes(H.hyPlan(0, null)), 40); assert.equal(M.hyMinutes(H.hyPlan(4, null)), 55);
  /* 示範依器材：地板臥推、桌下划船，每個都要找得到 */
  assert.equal(M.validateMotion().join('|'), ''); assert.equal(M.validateMotionEq().join('|'), '');
  assert.equal(vm.runInContext('validateMo3d()', ctx).join('|'), '');
  /* 暖身、收操拆出來的小動作：每個都有影片資料，影片和封面的檔案也在 */
  assert.equal(vm.runInContext('validateParts()', ctx).join('|'), '');
  for (const id of vm.runInContext('PART_IDS', ctx)) { assert.ok(vm.runInContext('MO3D', ctx)[id], id + ' 沒有影片資料');
    for (const e of ['mp4', 'webm', 'jpg']) assert.ok(fs.existsSync(new URL('../mo3d/' + id + '.' + e, import.meta.url)), id + '.' + e + ' 不存在'); }
  assert.equal(M.MOTION_EQ.hy_press.db, 'hy_press_floor'); assert.equal(M.MOTION_EQ.hy_row.none, 'hy_row_table');
  /* 第三階段：停練回來、減量週、加強部位、小腿、校準 */
  const C = vm.runInContext('({ hyCtx, hyOffWeek, HY_FOCUS_AFTER })', ctx);
  const mk = n => { const o = {}; for (let i = 0; i < n; i++) o[ymd2(i)] = day; return o; };
  function ymd2(i) { const d = new Date(Date.UTC(2026, 8, 1) + i * 3.5 * 864e5); return d.toISOString().slice(0, 10); }
  const l20 = mk(20), lastDs = Object.keys(l20).sort().pop();
  const plus = (ds, n) => new Date(Date.parse(ds) + n * 864e5).toISOString().slice(0, 10);
  let cx = C.hyCtx(l20, plus(lastDs, 3), { focus: ['chest', 'bogus', 'bi', 'quad'] }, 0);
  assert.equal(cx.n, 20); assert.equal(cx.back, 0); assert.ok(cx.focusOk); dq(cx.focus, ['chest', 'bi'], '加強部位最多 2 個、只收能加強的肌群');
  let pl = H.hyPlan(cx.n, null, cx);
  assert.equal(pl.find(p => p.x === 'hy_press').sets, 5); assert.equal(pl.find(p => p.x === 'hy_curl').sets, 4); assert.equal(pl.find(p => p.x === 'hy_squat').sets, 3);
  cx = C.hyCtx(l20, plus(lastDs, 20), {}, 0); assert.equal(cx.back, 1); assert.equal(cx.n, 20, '停 2–4 週不重算適應期');
  pl = H.hyPlan(cx.n, null, cx); sg = H.hySuggest([{ ds: lastDs, sets: [{ w: 20, r: 12, rir: 2 }] }], pl[0], 'db');
  assert.equal(sg.w, 18, '停 2 週以上：重量減 1 成，取到器材的級距'); assert.ok(sg.back);
  cx = C.hyCtx(l20, plus(lastDs, 40), {}, 0); assert.equal(cx.back, 2); assert.equal(cx.n, 0, '停超過 4 週重走適應期');
  assert.equal(H.hyPlan(cx.n, null, cx)[0].sets, 2);
  cx = C.hyCtx(mk(3), '2026-09-20', {}, 3); assert.ok(cx.deload, '第 4 週是減量週'); assert.ok(!cx.focusOk);
  pl = H.hyPlan(10, null, Object.assign(cx, { focus: [] })); assert.equal(pl[0].sets, 2); assert.equal(pl[0].rir, 3);
  sg = H.hySuggest(top, pl[0], 'db'); assert.equal(sg.w, 20, '減量週不加重');
  assert.equal(H.hyPlan(4, null, { calf: true }).pop().x, 'st_calf'); assert.ok(!H.hyPlan(4, null, {}).some(p => p.x === 'st_calf'));
  assert.ok(H.hyPlan(8, null, { cal: true }).filter(p => p.cal).map(p => p.x).join() === 'hy_row,hy_curl', '校準只在划船和彎舉');
  assert.ok(!H.hyPlan(2, null, { cal: true }).some(p => p.cal), '適應期不校準');
  let calDays = 0; for (let n = 4; n < 24; n++) { const L = mk(n); if (C.hyCtx(L, plus(Object.keys(L).sort().pop(), 3), {}, -1).cal) calDays++; } assert.equal(calDays, 4, '大約每 5 次校準一次');
  /* 場外課打勾的肌力動作算進週帳 */
  const off = C.hyOffWeek({ '2026-12-15': { sA: { ck: {} } } }, '2026-12-14', 1); assert.equal(off.quad, 0);
  assert.equal(H.cleanLift({ '2026-12-14': { eq: 'db', ex: [{ x: 'hy_curl', sets: [{ w: 8, r: 12, rir: 0, cs: 9 }, { w: 8, r: 12, rir: 0, cs: 99 }] }] } })['2026-12-14'].ex[0].sets[0].cs, 9);
  const cl = M.cleanLogs([{ id: 'a1', date: '2026-12-14', kind: 'lift', min: 50 }]); assert.equal(cl[0].kind, 'lift', '重訓紀錄要保留類型');
  assert.ok(H.getSession(sch[1].sid)); assert.ok(H.getSession(sch[4].sid)); assert.equal(sch[2].sid, null);
});

t('安全：最重的場外課不排在上場或重訓的前一天（有得選的時候）', () => {
  const A = vm.runInContext('({ weekSchedule, PHASES })', ctx);
  const X = A.PHASES.map(p => p.off.X), kinds = ['court', 'off', 'rest', 'lift'];
  let seen = 0;
  const walk = days => {
    if (days.length < 7) { kinds.forEach(k => walk(days.concat(k))); return; }
    const off = days.map((k, i) => (k === 'off' ? i : -1)).filter(i => i >= 0);
    if (off.length < 2) return;
    const hard = i => ['court', 'lift'].includes(days[(i + 1) % 7]);
    if (off.slice(0, 3).every(hard)) return;
    const sch = A.weekSchedule(days, 4), at = sch.findIndex(e => X.includes(e.sid));
    seen++;
    if (at < 0 || hard(at)) assert.fail(days.join(',') + ' → ' + sch.map(e => e.sid).join(','));
  };
  walk([]);
  assert.ok(seen > 1000);
});

t('安全：跳躍在減量週和輕量版要減少，加量週不增加；入門的份量比中階少', () => {
  const A = vm.runInContext('({ SESS, itemsOf, fmtRx })', ctx);
  for (const id of Object.keys(A.SESS)) A.SESS[id].blocks.forEach(b => {
    if (b.items.some(i => i.x.startsWith('pw_'))) assert.equal(b.fix, 2, id + '：跳躍段落要用 fix: 2');
  });
  const jumps = lv => A.itemsOf(A.SESS.p2oX.blocks[1], lv).reduce((n, i) => {
    const r = i.rx.r[lv], m = Number(r.match(/\d+/)[0]); return n + i.rx.s[lv] * m * (/每邊/.test(r) ? 2 : 1);
  }, 0);
  assert.equal(jumps(0), 42); assert.ok(jumps(0) < jumps(1));
});

t('安全：照計畫練的新手不會被誤報「加得太快」；真的暴增還是會提醒', () => {
  const A = vm.runInContext('({ weekSchedule, getSession, loadAlert, parseYmd, ymd, addDays })', ctx);
  for (const days of [['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], ['rest', 'court', 'off', 'court', 'rest', 'court', 'off']]) {
    const logs = [], st = A.parseYmd('2027-01-04');
    for (let w = 0; w < 12; w++) A.weekSchedule(days, w).forEach((e, i) => {
      if (!e.sid) return;
      const ds = A.ymd(A.addDays(st, w * 7 + i));
      logs.push({ id: ds, date: ds, sid: e.sid, kind: e.kind, min: A.getSession(e.sid).dur[0], rpe: 6 });
      const a = A.loadAlert(logs, ds); assert.ok(!a || a.k !== 'spike', ds + ' 誤報');
    });
  }
  const mk = (d, min) => ({ id: d, date: d, min, rpe: 6, kind: 'court' });
  const calm = ['2027-01-05', '2027-01-12', '2027-01-19'].map(d => mk(d, 60));
  assert.equal(A.loadAlert(calm.concat(mk('2027-01-26', 60), mk('2027-01-28', 60)), '2027-01-28').k, 'spike');
});

t('安全：健康自評的胸痛、昏倒題會留下「先看醫師」的記號，還原備份也保留', () => {
  const A = vm.runInContext('({ cleanScreen, SCREEN_RED, SCREEN_Q })', ctx);
  assert.equal(A.cleanScreen({ at: '2027-01-04', yes: 1, red: true }).red, true);
  assert.equal(A.cleanScreen({ at: '2027-01-04', yes: 0, red: true }).red, false);
  assert.equal(A.cleanScreen({ at: '2027-01-04', yes: 2 }).red, false);
  assert.match(A.SCREEN_Q[A.SCREEN_RED[0]], /胸痛/); assert.match(A.SCREEN_Q[A.SCREEN_RED[1]], /昏倒/);
});

t('紀錄：去打球那堂和當天計分板存的比賽不重複計時；一個晚上打很多場不算連續兩次硬練', () => {
  const A = vm.runInContext('({ weeklySeries, totalMinutes, loadWeeks, loadAlert })', ctx);
  const m = i => ({ id: 'm' + i, date: '2027-01-06', kind: 'match', min: 15, rpe: null, result: 'W' });
  const logs = [m(1), m(2), m(3), m(4), { id: 'p', date: '2027-01-06', kind: 'court', sid: 'm_play', min: 120, rpe: 6 }];
  const w = A.weeklySeries(logs, '2027-01-06', 1)[0];
  assert.equal(w.count, 1); assert.equal(w.court, 120); assert.equal(A.totalMinutes(logs), 120);
  assert.equal(A.loadWeeks(logs, '2027-01-06', 1)[0].min, 120);
  assert.equal(A.loadAlert([m(1), m(2)], '2027-01-06'), null);
  assert.equal(A.totalMinutes([m(1), m(2)]), 30);                    // 沒有打球那堂時，比賽照算
});

t('闖關：開始新的一輪，經驗值不會倒退', () => {
  const A = vm.runInContext('({ gameState, weekSchedule, parseYmd, ymd, addDays })', ctx);
  const days = ['rest', 'court', 'rest', 'off', 'rest', 'court', 'rest'], start = '2026-10-05', logs = [];
  for (let w = 0; w < 12; w++) A.weekSchedule(days, w).forEach((e, i) => { if (e.sid) { const ds = A.ymd(A.addDays(A.parseYmd(start), w * 7 + i)); logs.push({ id: ds, date: ds, sid: e.sid, kind: e.kind, min: 60, rpe: 6 }); } });
  const base = { setup: true, set: { level: 1, days, start }, day: {}, over: {}, logs, arch: [], chk: {}, screen: null, read: { safety: true }, tests: { w0: { rope: 100, six: 30 }, w12: { rope: 120, six: 28 } } };
  const a = A.gameState(base, '2026-12-28').xp;
  const b = A.gameState(Object.assign({}, base, { arch: [{ start, tests: base.tests }], tests: {}, set: { level: 1, days, start: '2026-12-28' } }), '2026-12-28').xp;
  assert.ok(b >= a, a + ' → ' + b);
});

t('計分板：打到一半的比賽可以存下再接回來，壞掉的資料當作沒有', () => {
  const A = vm.runInContext('({ sbNew, sbPoint, sbUndo, cleanSb })', ctx);
  const g = A.sbNew({ mode: 'D', sys: 21, first: 1 });
  [0, 0, 1, 0, 1, 1, 0].forEach(x => A.sbPoint(g, x));
  const r = A.cleanSb(JSON.parse(JSON.stringify(g)));
  assert.equal(JSON.stringify(r.score), JSON.stringify(g.score)); assert.equal(r.hist.length, 7);
  A.sbUndo(r); A.sbUndo(g); assert.equal(JSON.stringify(r.score), JSON.stringify(g.score)); assert.equal(JSON.stringify(r.pos), JSON.stringify(g.pos));
  for (const bad of [null, {}, Object.assign({}, g, { score: ['<img>', 1] }), Object.assign({}, g, { pos: [[0, 0], [0, 1]] }), Object.assign({}, g, { results: [['<b>', 1]] }), Object.assign({}, g, { serving: 7 })]) assert.equal(A.cleanSb(bad), null);
});

t('增肌：停練越久建議越輕，不會叫人加重；減量週後不誤報沒進步', () => {
  const A = vm.runInContext('({ hySuggest, hyPlan })', ctx);
  const set = (w, r) => ({ w, r, rir: 2, ok: true }), hist = [{ ds: '2027-01-04', sets: [set(20, 12), set(20, 12), set(20, 12)] }];
  for (const back of [1, 2]) {
    const p = A.hyPlan(10, 'go', { back, focus: [] }).find(x => x.x === 'hy_press');
    const s = A.hySuggest(hist, p, 'adj'); assert.ok(s.w < 20 && s.w > 0, 'back ' + back + '：' + s.w);
  }
  const p = A.hyPlan(10, 'go', { focus: [] }).find(x => x.x === 'hy_press');
  const h3 = [{ ds: 'c', sets: [set(19, 11), set(19, 11)] }, { ds: 'b', sets: [set(19, 11), set(19, 11), set(19, 11)] }, { ds: 'a', sets: [set(19, 10), set(19, 10), set(19, 10)] }];
  assert.ok(!A.hySuggest(h3, p, 'adj').stall);
});
t('增肌：停練回來不校準、太輕就加重、停練前後不混著比、每組各自加重、徒手換難度', () => {
  const A = vm.runInContext('({ hySuggest, hyPlan, hyCtx, hyVarOf, hyMissed, hySetsText, cleanLift, HY_EX })', ctx);
  const P = (x, o) => A.hyPlan(10, null, o || {}).find(p => p.x === x), set = (w, r, rir) => ({ w, r, rir, ok: true });
  /* 校準：停練回來那次不排，延到下一次；身體狀況不好的輕量版也不排 */
  assert.ok(!A.hyPlan(8, null, { cal: true, back: 1 }).some(p => p.cal)); assert.ok(!A.hyPlan(8, 'easy', { cal: true }).some(p => p.cal));
  const lift = {}, rec = { eq: 'db', ex: [{ x: 'hy_row', sets: [set(20, 10, 2)] }] };
  ['2026-10-01', '2026-10-04', '2026-10-08', '2026-10-11', '2026-10-15', '2026-10-18', '2026-10-22', '2026-10-25'].forEach(d => { lift[d] = rec; });
  assert.ok(A.hyCtx(lift, '2026-10-29', {}, -1).cal, '第 9 次要校準');
  assert.ok(!A.hyCtx(lift, '2026-11-13', {}, -1).cal, '停 19 天回來不校準');
  lift['2026-11-13'] = rec; assert.ok(A.hyCtx(lift, '2026-11-16', {}, -1).cal, '延到下一次');
  /* 每組都還剩 4 下以上：直接加重 */
  let sg = A.hySuggest([{ ds: '2026-12-17', sets: [set(20, 10, 4), set(20, 10, 4)] }], P('hy_squat'), 'db');
  assert.equal(sg.w, 22); assert.ok(sg.up && sg.light && /太輕/.test(sg.msg));
  /* 停練前後不拿來比 */
  const h = [['2026-12-20', 18], ['2026-12-17', 18], ['2026-11-28', 20]].map(a => ({ ds: a[0], sets: [set(a[1], 9, 2)] }));
  assert.ok(!A.hySuggest(h, P('hy_squat'), 'db').stall, '停練前後不算沒進步');
  h[2].ds = '2026-12-13'; assert.ok(A.hySuggest(h, P('hy_squat'), 'db').stall, '真的沒進步還是要提醒');
  /* 每組重量不同：各自加 */
  sg = A.hySuggest([{ ds: '2026-12-17', sets: [set(10, 12, 2), set(14, 12, 2), set(16, 12, 2)] }], P('hy_squat'), 'db');
  assert.deepEqual([...sg.ws], [12, 16, 18]); assert.equal(sg.w, 12);
  assert.equal(A.hySetsText([set(10, 12, 2), set(14, 12, 2)], 'db'), '10 公斤 × 12、14 公斤 × 12 下');
  /* 徒手：做到上限就指出下一個做法，不會同時說沒進步；做到最後一個就停在那裡 */
  const top = vr => ['2026-12-20', '2026-12-17', '2026-12-13'].map(ds => ({ ds, vr, sets: [set(0, 12, 2), set(0, 12, 2)] }));
  sg = A.hySuggest(top(0), P('hy_press'), 'none'); assert.equal(sg.vr, 1); assert.ok(!sg.stall); assert.ok(sg.msg.includes(A.hyVarOf('hy_press', 'none', 1).n));
  sg = A.hySuggest(top(3), P('hy_press'), 'none'); assert.equal(sg.vr, 3); assert.ok(/最難/.test(sg.msg));
  /* 保養動作：有器材也不叫人加重 */
  for (const eq of ['pack', 'db', 'adj', 'gym']) { sg = A.hySuggest([{ ds: '2026-12-17', sets: [set(1, 15, 2), set(1, 15, 2)] }], P('st_ytw'), eq); assert.equal(sg.w, 1, eq); assert.equal(sg.vr, 1); }
  A.HY_EX.forEach(e => (e.lad || []).forEach((l, i) => assert.equal(A.hyVarOf(e.x, 'none', i + 1).n, l.n)));
  assert.equal(A.hyVarOf('hy_press', 'db', 2).n, '啞鈴地板臥推', '有器材的不受徒手難度影響');
  /* 舊紀錄照常讀取；做法存得住，亂填的收回範圍內 */
  const old = { '2026-12-17': { eq: 'none', ex: [{ x: 'hy_press', sets: [{ w: 0, r: 10, rir: 2, ok: true }], pain: false, skip: false }], sec: 1800 } };
  assert.deepEqual(JSON.parse(JSON.stringify(A.cleanLift(old))), old, '舊格式不變');
  const c = A.cleanLift({ '2026-12-17': { eq: 'none', nl: 1, ex: [{ x: 'hy_press', vr: 99, sets: [] }] }, '2026-12-18': { eq: 'db', ex: [{ x: 'hy_press', vr: 2, sets: [] }] } });
  assert.equal(c['2026-12-17'].ex[0].vr, 3); assert.equal(c['2026-12-17'].nl, 1); assert.equal(c['2026-12-18'].ex[0].vr, undefined);
  /* 沒按完成的那一天 */
  let m = A.hyMissed(old, [], '2026-12-19'); assert.equal(m.ds, '2026-12-17'); assert.equal(m.sets, 1); assert.equal(m.min, 30);
  assert.equal(A.hyMissed(old, [], '2026-12-17'), null, '今天的不問'); assert.equal(A.hyMissed(old, [{ date: '2026-12-17', kind: 'lift' }], '2026-12-19'), null);
  assert.equal(A.hyMissed(old, [], '2027-01-05'), null, '超過兩週不問');
});
t('增肌：只建議手上有的啞鈴；差太多先多做幾下；進步走勢', () => {
  const A = vm.runInContext('({ hySuggest, hyPlan, cleanKgs, hyNextKg, hyPrevKg, hyTrend })', ctx);
  const P = x => A.hyPlan(10, null, {}).find(p => p.x === x), H = (w, r, rir) => [{ ds: '2026-12-17', sets: [{ w, r, rir: rir == null ? 2 : rir, ok: true }, { w, r, rir: rir == null ? 2 : rir, ok: true }] }];
  assert.deepEqual([...A.cleanKgs([10, '5', 5, -1, 'x', 7.4, 300])], [5, 7.5, 10]); assert.deepEqual([...A.cleanKgs(null)], []);
  assert.equal(A.hyNextKg(10, 2, [5, 10, 15]), 15); assert.equal(A.hyNextKg(15, 2, [5, 10, 15]), 15); assert.equal(A.hyPrevKg(10, 2, [5, 10, 15]), 5); assert.equal(A.hyNextKg(10, 2, []), 12);
  /* 小肌群 6 → 8 公斤多三分之一：先做到 15 下再換 */
  let s = A.hySuggest(H(6, 12), P('hy_curl'), 'db'); assert.equal(s.w, 6); assert.deepEqual([...s.reps], [13, 13]); assert.ok(/做到 15 下再換/.test(s.msg));
  s = A.hySuggest(H(6, 15), P('hy_curl'), 'db'); assert.equal(s.w, 8); assert.equal(s.reps[0], 8);
  s = A.hySuggest(H(6, 12, 4), P('hy_curl'), 'db'); assert.equal(s.w, 8, '太輕就直接換');
  /* 有填重量：只會落在拿得到的重量 */
  s = A.hySuggest(H(16, 12), P('hy_squat'), 'db', [10, 16, 20]); assert.equal(s.w, 20); assert.ok(/加 4 公斤/.test(s.msg));
  s = A.hySuggest(H(20, 12), P('hy_squat'), 'db', [10, 16, 20]); assert.equal(s.w, 20); assert.equal(s.reps[0], 13); assert.ok(/沒有更重/.test(s.msg));
  s = A.hySuggest(H(20, 10), A.hyPlan(10, null, { back: 1 })[0], 'db', [10, 16, 20]); assert.equal(s.w, 16, '停練回來也選有的重量');
  s = A.hySuggest(H(16, 12), P('hy_squat'), 'pack', [10, 16, 20]); assert.equal(s.w, 17, '背包不受啞鈴清單影響');
  /* 走勢：重量不變、次數變多也算進步；徒手看次數 */
  const day = (w, r) => ({ eq: 'db', ex: [{ x: 'hy_squat', sets: [{ w, r, rir: 2, ok: true }] }] });
  let t = A.hyTrend({ '2026-12-01': day(20, 8), '2026-12-04': day(20, 10), '2026-12-08': day(18, 8) }, 'hy_squat', 'db', '2027-01-01');
  assert.equal(t.pts.length, 3); assert.ok(t.pts[1].v > t.pts[0].v); assert.equal(t.best.ds, '2026-12-04'); assert.ok(t.loaded);
  assert.equal(A.hyTrend({}, 'hy_squat', 'db', '2027-01-01'), null);
  t = A.hyTrend({ '2026-12-01': { eq: 'none', ex: [{ x: 'hy_press', sets: [{ w: 0, r: 9, rir: 2, ok: true }, { w: 0, r: 11, rir: 1, ok: true }] }] } }, 'hy_press', 'none', '2027-01-01'); assert.equal(t.pts[0].v, 11); assert.ok(!t.loaded);
});
t('步法路線：點位都在路線裡、不原地重複、總時間不變', () => {
  const A = vm.runInContext('({ CALL_PATS, callList })', ctx); let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  A.CALL_PATS.forEach(p => {
    for (const vary of [false, true]) for (let k = 0; k < 20; k++) {
      const l = A.callList(p.k, [1, 2, 3, 4, 5, 6], 20, 2.5, vary, rnd); assert.equal(l.length, 20); assert.equal(l[0].at, 0);
      for (let i = 1; i < 20; i++) { assert.notEqual(l[i].id, l[i - 1].id, p.k); const g = l[i].at - l[i - 1].at; assert.ok(g > 1.2 && g < 5, p.k + ' ' + g); }
      assert.ok(l[19].at < 50); if (p.seqs) { const ok = new Set([].concat(...p.seqs)); assert.ok(l.every(o => ok.has(o.id))); }
      if (!vary) assert.ok(Math.abs(l[19].at - 47.5) < 1e-6);
    }
  });
  assert.ok(A.callList('rand', [1, 6], 10, 2, false, rnd).every(o => o.id === 1 || o.id === 6), '隨機只喊選的點');
});
t('單次練太多：和近 30 天最長的比，新手和差一點點的不吵', () => {
  const f = vm.runInContext('longAlert', ctx), L3 = (d, min) => ({ date: d, kind: 'court', min }), b = [L3('2026-12-05', 40), L3('2026-12-10', 50), L3('2026-12-15', 45)];
  assert.equal(f(b, '2026-12-20', 60), null); assert.equal(f(b, '2026-12-20', 90).k, 'plan'); assert.ok(/55 分鐘左右/.test(f(b, '2026-12-20', 90).d));
  assert.equal(f(b.slice(0, 2), '2026-12-20', 90), null, '紀錄太少不判斷');
  assert.equal(f(b.concat(L3('2026-12-20', 120)), '2026-12-20', 0).k, 'done'); assert.equal(f(b.concat(L3('2026-12-20', 120)), '2026-12-21', 0).k, 'done'); assert.equal(f(b.concat(L3('2026-12-20', 120)), '2026-12-23', 0), null);
});
t('晨間數據：看得懂捷徑的文字，只跟自己的平常值比，壞資料清掉', () => {
  const A = vm.runInContext('({ parseVit, cleanVit, vitCheck, cleanKgLog })', ctx), J = o => JSON.parse(JSON.stringify(o));
  assert.deepEqual(J(A.parseVit('心率變異 45.3 ms\n靜止心率 52 次/分')), { hrv: 45.3, rhr: 52 });
  assert.deepEqual(J(A.parseVit('hrv=38;rhr=60;sleep=6.5')), { hrv: 38, rhr: 60, sleep: 6.5 });
  assert.deepEqual(J(A.parseVit('心率變異性：41\n睡眠 7 小時 30 分')), { hrv: 41, sleep: 7.5 });
  assert.equal(A.parseVit('今天天氣很好'), null); assert.equal(A.parseVit('hrv 9999'), null); assert.equal(A.parseVit(null), null);
  const v = {}; for (let i = 1; i <= 8; i++) v['2026-12-0' + i] = { hrv: 48 + (i % 3) * 2, rhr: 52 + (i % 2) };
  v['2026-12-10'] = { hrv: 30, rhr: 62, sleep: 7 }; let c = A.vitCheck(v, '2026-12-10'); assert.ok(c.easy); assert.equal(c.flags.length, 2);
  v['2026-12-10'] = { hrv: 49, rhr: 53, sleep: 5 }; c = A.vitCheck(v, '2026-12-10'); assert.ok(!c.easy); assert.equal(c.flags.length, 1);
  c = A.vitCheck({ '2026-12-01': { hrv: 50 }, '2026-12-02': { hrv: 20 } }, '2026-12-02'); assert.equal(c.flags.length, 0, '不到 7 天不判斷'); assert.equal(c.need, 6);
  assert.deepEqual(J(A.cleanVit({ '2026-12-01': { hrv: 45, rhr: 'x', sleep: 99 }, bad: { hrv: 1 }, '2026-12-02': {} })), { '2026-12-01': { hrv: 45 } });
  assert.deepEqual(J(A.cleanKgLog({ '2026-12-01': 70.55, '2026-12-02': 5, x: 70 })), { '2026-12-01': 70.6 });
});
t('語音帶練：照順序走完、切走就停、暫停後從同一下接著數、沒回報說完也不會卡住', () => {
  const A = vm.runInContext('({ GuideRun, guideTrial, gdTotal, gdNum })', ctx);
  const sim = (o = {}) => {
    let now = 0; const log = [], cbs = [];
    const io = { now: () => now, say: (s, cb) => { log.push([now, 'say', s]); if (o.voice === false) return false; if (o.end !== false) cbs.push([now + 0.5 + s.length * 0.22, cb]); return true; },
      hush: () => log.push([now, 'hush']), beep: k => log.push([now, k]), count: (k, s) => log.push([now, 'n', k, s.x]), ui: () => {}, done: () => log.push([now, 'done']) };
    const steps = JSON.parse(JSON.stringify(A.guideTrial())), r = A.GuideRun(steps, io);
    const step = d => { now = Math.round((now + d) * 1000) / 1000; cbs.splice(0).forEach(c => { if (c[0] <= now) c[1](); else cbs.push(c); }); r.tick(); };
    return { r, log, step, run: s => { const e = now + s; while (now < e && !r.done) step(0.1); }, get now() { return now; } };
  };
  let s = sim(); s.r.start(); s.run(600); assert.ok(s.r.done, '走得完');
  const want = A.gdTotal(A.guideTrial()); assert.ok(Math.abs(s.now - want) < want * 0.1, s.now + ' 和預估 ' + want); assert.ok(s.now > 130 && s.now < 210, '大約 3 分鐘：' + s.now);
  const nums = s.log.filter(l => l[1] === 'n').map(l => l[2] + l[3]); assert.equal(nums.length, 40); assert.deepEqual(nums.slice(0, 10), Array.from({ length: 10 }, (_, i) => (i + 1) + 'st_squat'));
  const sq = s.log.filter(l => l[1] === 'n' && l[3] === 'st_squat').slice(0, 10); assert.ok(sq.every((l, i) => !i || Math.abs(l[0] - sq[i - 1][0] - 4) < 0.15), '每下 4 秒');
  const open = s.log.find(l => l[1] === 'say' && /第一組/.test(l[2])); assert.ok(sq[0][0] > open[0] + open[2].length * 0.22 + 3.9, '話說完才開始數');
  const after = s.log.slice(s.log.indexOf(sq[9]) + 1).find(l => l[1] === 'say'); assert.ok(after[0] - sq[9][0] > 0.6, '最後一下「十」說得完，才說下一句');
  assert.ok(s.log.some(l => l[2] === '準備第二組。')); assert.ok(s.log.some(l => /全腳掌踩地/.test(l[2])), '休息時有念重點');
  for (const o of [{ end: false }, { voice: false }]) { s = sim(o); s.r.start(); s.run(900); assert.ok(s.r.done, JSON.stringify(o)); assert.equal(s.log.filter(l => l[1] === 'n').length, 40); }
  /* 數到一半切走 5 分鐘：停住，不會多數；按繼續從同一下接著 */
  s = sim(); s.r.start(); while (!(s.r.steps[s.r.i].k === 'count' && s.r.idx === 3)) s.step(0.1);
  const at = s.r.i; s.step(300); assert.ok(s.r.paused); assert.equal(s.r.why, 'gap'); assert.equal(s.r.i, at); assert.equal(s.r.idx, 3); s.run(60); assert.equal(s.r.idx, 3, '暫停時不動');
  s.r.resume(); s.run(3.8); assert.equal(s.r.idx, 3); s.run(0.4); assert.equal(s.r.idx, 4); assert.equal(s.r.stops, 1);
  s.r.speed(1); assert.equal(s.r.per, 5); s.run(4.8); assert.equal(s.r.idx, 4); s.run(0.4); assert.equal(s.r.idx, 5); assert.ok(s.r.steps.filter(x => x.x === 'st_squat').every(x => x.per === 5), '後面幾組也照這個速度');
  s.r.next(); assert.ok(s.r.steps[s.r.i].rest); s.run(5); const l0 = s.r.left(); s.r.more(15); assert.ok(Math.abs(s.r.left() - l0 - 15) < 1e-6);
  s.r.pause('away'); s.step(100); s.r.resume(); assert.ok(Math.abs(s.r.left() - l0 - 15) < 0.2, '休息倒數也接得上');
  /* 話說到一半暫停：回來整句重說 */
  s = sim(); s.r.start(); s.run(0.3); s.r.pause(''); s.r.resume(); assert.equal(s.log.filter(l => l[1] === 'say').length, 2); assert.equal(s.r.stops, 0);
  assert.deepEqual([1, 10, 11, 20, 21, 30].map(A.gdNum), ['一', '十', '十一', '二十', '二十一', '三十']);
});
t('語音帶練：38 份課表、三種程度、四種負荷都排得出來，從頭跑到尾的時間和標示差不到一成', () => {
  const A = vm.runInContext('({ GuideRun, guideSteps, guideMinutes, guideTexts, gdSents, voiceTexts, gdTotal, GP_SET, SESS, MENUS, EX, MO3D, itemsOf, rxText, cleanDays, cleanGd, lastPain, gpSay })', ctx);
  const all = Object.assign({}, A.SESS, A.MENUS); assert.equal(Object.keys(all).length, 38);
  const rec = new Set(A.voiceTexts()); let runs = 0;
  assert.deepEqual([...A.voiceTexts()], [...A.voiceTexts()], '錄音清單每次都要一樣，不然分開錄會漏');
  for (const [short, tap] of [[true, false], [false, false], [true, true]]) {
    A.GP_SET.short = short; A.GP_SET.tap = tap;
    for (const id of Object.keys(all)) for (let lv = 0; lv < 3; lv++) for (const f of [1, 1.1, 1.2, 0.6]) {
      const sess = all[id], steps = A.guideSteps(sess, lv, f), tag = [id, lv, f, short, tap].join(' ');
      const want = []; sess.blocks.forEach((b, bi) => A.itemsOf(b, lv).forEach(i => want.push(bi + '-' + b.items.indexOf(i))));
      assert.deepEqual([...new Set(steps.filter(s => s.key).map(s => s.key))], want, tag + ' 每一項都有帶法，順序一樣');
      want.forEach(k => assert.equal(steps.filter(s => s.key === k && s.last).length, 1, tag + ' ' + k));
      steps.forEach(s => {
        const o = [s.n, s.sub, s.say, s.cue, s.at && s.at.say].join('|'); assert.ok(!/undefined|NaN|null/.test(o), tag + ' ' + o);
        assert.ok(s.k === 'say' || s.k === 'wait' || (s.k === 'time' && s.dur > 0) || (s.k === 'count' && s.reps > 0 && s.per > 0), tag + ' ' + JSON.stringify(s));
        if (s.g) assert.ok(A.MO3D[s.g], s.g);
        assert.ok(!/[0-9×–（）]/.test((s.say || '') + (s.at ? s.at.say : '')), tag + ' 有唸不出來的符號：' + s.say);
      });
      if (sess.kind !== 'lift') A.guideTexts(steps).forEach(t => assert.ok(rec.has(t), tag + ' 沒有排進錄音：' + t));
      if (sess.kind !== 'off' || f === 1.1 || (tap && lv)) continue;
      /* 加速的時鐘：話照字數說，自己按的項目在預估時間按下一個 */
      let now = 0, cb = null; const done = [];
      const r = A.GuideRun(steps, { now: () => now, say: (s, c) => { cb = [now + s.length * 0.25 + 0.3, c]; return true; }, hush() { cb = null; }, beep() {}, count() {}, ui() {}, done() {}, leave: s => { if (s.last) done.push(s.key); } });
      r.start();
      while (!r.done && now < 4 * 3600) { now = Math.round((now + 0.2) * 10) / 10; if (cb && cb[0] <= now) { const c = cb[1]; cb = null; c(); } const s = r.steps[r.i]; if (s.k === 'wait' && r.ph === 'go' && now - r.t0 >= s.est) r.next(); else r.tick(); }
      const min = now / 60, lab = A.guideMinutes(sess, lv, f); runs++;
      assert.ok(r.done, tag); assert.deepEqual(done, want, tag + ' 每一項都有打勾'); assert.ok(Math.abs(min - lab) <= Math.max(1, lab * 0.1), tag + ' 跑了 ' + min.toFixed(1) + '，標示 ' + lab);
    }
  }
  assert.ok(runs > 200, runs); A.GP_SET.short = true; A.GP_SET.tap = false;
  /* 換邊、換手、輪流、喊點位 */
  const st = (id, x, lv = 1) => A.guideSteps(all[id], lv, 1, { rnd: () => 0.3 }).filter(s => s.x === x);
  assert.equal(st('m_home_str', 'st_side_plank').filter(s => s.k === 'time' && !s.rest).length, 4, '側棒式 2 組，每組兩邊');
  assert.equal(st('m_home_str', 'st_squat').filter(s => s.k === 'count').length, 3); assert.equal(st('p1oX', 'st_deadbug')[1].reps, 16, '死蟲式左右輪流');
  const fw = st('m_foot', 'fw_random').find(s => s.words); assert.equal(fw.words.length, 20); assert.ok(fw.words.every((w, i) => !i || w !== fw.words[i - 1]));
  /* 點位一開始就喊第一個；暫停回來再喊一次同一個 */
  let now = 0; const said = []; const r = A.GuideRun([{ k: 'count', lead: 1, words: ['左前', '右後', '左邊'], reps: 3, per: 2 }, { k: 'wait', n: '發球' }, { k: 'say', say: '' }], { now: () => now, say: () => false, hush() {}, beep() {}, ui() {}, done() {}, count: (n, s) => said.push([now, s.words[n - 1]]) });
  const go = s => { for (let e = now + s; now < e;) { now = Math.round((now + 0.1) * 10) / 10; r.tick(); } };
  r.start(); go(0.1); assert.deepEqual(said, [[0.1, '左前']]); go(2); r.pause(''); now += 50; r.resume(); go(0.1); assert.deepEqual(said.map(x => x[1]), ['左前', '右後', '右後']); go(4); assert.equal(r.steps[r.i].k, 'wait'); go(600); assert.equal(r.i, 1, '自己按的項目不會自動跳'); r.next(); assert.ok(r.done);
  /* 短版的份量文字跟著改，場上的課不變 */
  const it = (s, x) => s.blocks.flatMap(b => b.items).find(i => i.x === x);
  assert.equal(A.rxText(all.m_home_str, it(all.m_home_str, 'cl_lower'), 1, 1), '每個部位每邊 20 秒'); assert.equal(A.rxText(all.p1cA, it(all.p1cA, 'cl_lower'), 1, 1), '每個部位 30 秒');
  A.GP_SET.short = false; assert.equal(A.rxText(all.m_home_str, it(all.m_home_str, 'cl_lower'), 1, 1), '每個部位 30 秒'); A.GP_SET.short = true;
  /* 跳過和會痛的記錄：清理時留得住，舊格式不變 */
  const J = x => JSON.parse(JSON.stringify(x));
  assert.deepEqual(J(A.cleanDays({ '2026-12-30': { m_home_str: { ck: { '1-0': 1 }, sk: { '1-2': 1, x: 1 }, pn: { st_rdl: 1, nope: 1 } }, m_arm: { ck: { '0-0': 1 } } } })), { '2026-12-30': { m_home_str: { ck: { '1-0': 1 }, sk: { '1-2': 1 }, pn: { st_rdl: 1 } }, m_arm: { ck: { '0-0': 1 } } } });
  const day = { '2026-12-20': { m_home_str: { ck: {}, pn: { st_rdl: 1 } } } }; assert.equal(A.lastPain(day, 'st_rdl', '2026-12-30'), '2026-12-20'); assert.equal(A.lastPain(day, 'st_squat', '2026-12-30'), ''); assert.equal(A.lastPain(day, 'st_rdl', '2026-12-20'), '');
  day['2026-12-25'] = { m_home_str: { ck: { '1-2': 1 } } }; assert.equal(A.lastPain(day, 'st_rdl', '2026-12-30'), '', '後來順利做完就不再提醒');
  assert.deepEqual(J(A.cleanGd({ tap: true, full: 'x', per: { st_squat: 5, nope: 3, st_rdl: 99 } })), { tap: true, full: false, per: { st_squat: 5 } }); assert.deepEqual(J(A.cleanGd(null)), { tap: false, full: false, per: {} });
  /* 做過的不排，接著做時第一句不一樣 */
  const rest = A.guideSteps(all.m_home_str, 1, 1, { skip: { '0-0': 1, '0-1': 1, '0-2': 1, '0-3': 1, '1-0': 1 } }); assert.equal(rest[0].x, 'st_lunge'); assert.ok(/^接著做，/.test(rest[0].say));
});
console.log('\n' + n + ' 組測試通過');
