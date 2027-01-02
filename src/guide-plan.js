/* ============================================================
   把一份課表排成語音帶練的步驟（純邏輯，不碰畫面）
   每個步驟帶著 key（段落-項目，和打勾用的一樣），做完一項就打一項的勾
   ============================================================ */
/* 一下要幾秒：照動作說明的快慢定的，在帶練畫面可以調，調過的記在設定裡 */
const GP_SEC = {
  st_squat: 4, st_lunge: 9, st_split: 4, st_rdl: 4, st_bridge: 4, st_calf: 5, st_deadbug: 4, st_antirot: 4, st_er: 3, st_forearm: 3, st_row: 3, st_pushup: 3, st_ytw: 3,
  pw_pogo: 0.5, pw_squat_jump: 4, pw_skater: 3, pw_hop_stick: 5, pw_split_jump: 2, so_swing: 3, so_finger: 1, so_grip: 1, wu_shadow: 3, mv_catcow: 6,
  fw_ready: 3, fw_front: 4, fw_rear: 4,
  fw_six: 18, fw_two: 5, so_serve: 6, cd_shuttle: 3, mb_net: 3, mb_rear: 3, mb_four: 3, mb_defense: 3, mb_smash_net: 4, tc_net_kill: 5      // 這一行自己按下一個，秒數只用來估時間
};
const GP_BEEP = ['pw_pogo', 'so_finger', 'so_grip'];                         // 太快，語音跟不上，用嗶聲數
const GP_ALT = ['st_deadbug', 'pw_skater', 'pw_split_jump', 'fw_front', 'fw_rear'];      // 左右輪流做的動作，不是一邊做完再換邊
const GP_BOTH = ['st_side_plank', 'st_ankle'];                               // 計時的動作裡，要換邊的
const GP_VAR = { st_forearm: ['腕屈', '腕伸', '旋前旋後'], st_ytw: ['手臂擺成 Y', '手臂擺成 T', '手臂擺成 W'] };      // 「每個動作」「各」指的是哪幾個
const gpRest = x => (/^pw/.test(x) || /^mb/.test(x) ? 60 : /^st_(squat|lunge|split|rdl)/.test(x) ? 45 : x === 'cd_shuttle' ? 90 : 30);
const CALL_PTS = {}; CALL_POINTS.forEach(p => { CALL_PTS[p.id] = p.n; });
const GP_GO = '準備，開始。', GP_PRESS = '做完按下一個。', GP_MOVE = 12;        // 換動作時至少留 12 秒走位、拿器材；要說的話比較長就跟著加長
/* 暖身和收操每個小動作做多久：[完整版, 短版]。次數的用下數，其他是秒數（要換邊的是每一邊） */
const GP_PART = { wu_joint: [15, 8], wu_dynamic: [25, 16], wu_activate: [10, 10], wu_shadow: [10, 4], cl_lower: [30, 20], cl_upper: [30, 20], cl_back: [30, 30], cl_roll: [45, 30] };
const GP_RX = { wu_joint: '各約 8 秒', wu_dynamic: '每個動作約 16 秒', wu_activate: '各 10 秒 × 1', wu_shadow: '各 4 下', cl_lower: '每個部位每邊 20 秒', cl_upper: '每個部位每邊 20 秒', cl_roll: '每個部位 30 秒' };
/* 使用者選的設定，由畫面那邊填進來。short：在家的課用短版暖身和收操（場上的課一律完整版） */
const GP_SET = { short: true, tap: false, per: {} };
const gpShort = sess => !!GP_SET.short && sess.kind !== 'court';
const gpIsPart = i => typeof PARTS !== 'undefined' && !!PARTS[i.x] && i.rx.k === 'txt' && !/正手、反手/.test(i.rx.v[0]);
/* 這一項在這一週的份量（固定的段落不隨負荷增減） */
const gpF = (b, f) => (b.fix === 2 ? Math.min(1, f) : b.fix ? 1 : f);
/* 畫面上的份量文字：短版就寫短版的，不會寫 30 秒卻只帶 20 秒 */
function rxText(sess, i, lv, f, bump) { return gpIsPart(i) && gpShort(sess) && GP_RX[i.x] ? GP_RX[i.x] : fmtRx(i.rx, lv, f, bump); }

/* 要說出口的文字：數字換成中文，符號換成唸得出來的說法 */
function gpSay(t) {
  return String(t).replace(/（[^）]*）/g, '').replace(/三局兩勝 /g, '三局兩勝，打 ').replace(/剩餘時間(打比賽)?/, '剩下的時間打比賽').replace(/^(\d+(?:–\d+)? [局場])/, '打 $1')
    .replace(/(\d+):(\d+)/g, '$1比$2').replace(/(\d+)\s*(?:–|-)\s*(\d+)/g, '$1到$2').replace(/(\d)\.(\d)/g, '$1點$2').replace(/\s*×\s*(?=\d+ 局)/g, '，打').replace(/\s*×\s*/g, '，做')
    .replace(/(^|[^\d點])2(?=到)/g, '$1兩')
    .replace(/(^|[^\d])2(?=\s*(下|組|輪|趟|回|分鐘|局|次|顆|場))/g, '$1兩').replace(/\d+/g, n => gdNum(+n)).replace(/Y-T-W/g, 'Y T W')
    .replace(/([\u4e00-\u9fff，、。])\s+(?=[\u4e00-\u9fff])/g, '$1').replace(/([\u4e00-\u9fff])\s+(?=[A-Z])/g, '$1').trim();
}
const gpDot = t => (/[。！？]$/.test(t) ? t : t + '。');
const gpLen = s => (s % 60 === 0 ? gpSay(s / 60 + ' 分鐘') : gpSay(s + ' 秒'));
const gpAll = (n, u) => (n > 1 ? '總共' : '做') + gpSay(n + ' ' + u) + '。';
const gpNth = (n, u) => '第' + gdNum(n) + u;

/* 一堂課的全部步驟。o.only：只排這幾段；o.skip：這些 key 已經做完，不排；o.rnd：步法點位的亂數 */
function guideSteps(sess, lv, f, o) {
  o = o || {}; f = f || 1;
  const out = [], short = gpShort(sess); let prev = null, no = 0;
  const all = [];
  sess.blocks.forEach((b, bi) => {
    if (o.only && o.only.indexOf(bi) < 0) return;
    itemsOf(b, lv).forEach((i, n) => all.push({ b, bi, i, n, key: bi + '-' + b.items.indexOf(i) }));
  });
  const todo = all.filter(a => !(o.skip && o.skip[a.key])), cont = todo.length < all.length;
  todo.forEach(a => {
    const st = gpItem(sess, a.i, lv, gpF(a.b, f), a.n % 2 === 0, short, o.rnd);
    if (!st.length) return;
    /* 換段落時多說一句：先暖身、暖身完成、接著收操 */
    const warm = b => /暖身/.test(b.t), cool = b => /收操|伸展放鬆/.test(b.t);
    let pre = '';
    if (!prev) pre = cont ? '接著做，' : warm(a.b) ? '先暖身，' : '';
    else if (prev !== a.b) pre = warm(prev) ? '暖身完成，' : cool(a.b) ? '主課完成，接著收操，' : '';
    const nm = gpSay(EX[a.i.x].n), s0 = st[0], t0 = s0.say || '';
    s0.say = pre + (prev && !/收操/.test(pre) ? '下一個是' : '') + nm + (/^做/.test(t0) ? '，' : '。') + t0;      // 短句用逗號連起來，錄的時候一口氣講完，語調才不會斷
    if (s0.ready) s0.dur = Math.max(GP_MOVE, Math.ceil(s0.say.length * 0.27 + gdSents(s0.say).length * 0.2) + 2);
    prev = a.b; no++;
    st.forEach((s, k) => { s.key = a.key; s.b = a.b.t; s.no = no; s.of = todo.length; s.x = a.i.x; s.item = EX[a.i.x].n; if (a.i.note) s.note = a.i.note; s.last = k === st.length - 1; out.push(s); });
  });
  if (out.length) out.push({ k: 'say', n: '完成', sub: '', say: '今天的訓練全部完成，辛苦了，記得喝水。' });
  return out;
}

/* 一個項目排成幾個步驟 */
function gpItem(sess, i, lv, f, bump, short, rnd) {
  const x = i.x, e = EX[x], rx = i.rx, st = [], cue = k => e.cues[k % e.cues.length], per = GP_SET.per[x] || GP_SEC[x] || 4;
  const T = (n, sub, dur, say, more) => st.push(Object.assign({ k: 'time', n, sub, dur, say, cue: cue(0) }, more));
  const rest = (sec, sub, k, next) => T('休息', sub, sec, '好，休息' + gpLen(sec) + '。' + gpDot(gpSay(cue(k))), { rest: 1, over: 1, cue: cue(k), at: next && sec >= 20 ? { left: 10, say: next } : undefined });
  const move = say => T('準備', '接下來：' + e.n, GP_MOVE, say, { rest: 1, over: 1, ready: 1 });
  const wait = (n, sub, say, est, more) => st.push(Object.assign({ k: 'wait', n, sub, say: say + GP_PRESS, est: est || 0, cue: cue(0) }, more));
  const c0 = gpDot(gpSay(cue(0)));

  if (gpIsPart(i)) { gpParts(x, short, st); return st; }

  if (rx.k === 'min') {
    const sec = scaleN(rx.v[lv], f) * 60, swap = /過半交換|交換角色/.test(i.note || '') ? '時間過半，交換角色。' : /後半段換對角/.test(i.note || '') ? '時間過半，改打對角。' : '', court = sess.kind === 'court';
    T(e.n, i.note || '', sec, (court ? '這一項做' : '做') + gpLen(sec) + '。' + c0, { at: swap ? { left: sec / 2, say: swap } : sec >= 300 ? { left: 60, say: '剩最後一分鐘。' } : undefined });
  } else if (rx.k === 'hold') {
    const n = setsFor(rx.s[lv], f, bump), sec = rx.sec[lv], two = GP_BOTH.indexOf(x) >= 0 || /左右/.test(i.note || '');
    move(c0 + (two ? '每邊' : '每組') + gpLen(sec) + '，' + gpAll(n, '組'));
    for (let k = 1; k <= n; k++) {
      const s = '第 ' + k + ' 組，共 ' + n + ' 組';
      T(e.n + (two ? '，第一邊' : ''), s, sec, gpNth(k, '組') + '，' + GP_GO, { cue: cue(k - 1) });
      if (two) T(e.n + '，另一邊', s, sec, '換邊，' + GP_GO, { cue: cue(k - 1) });
      if (k < n) rest(30, '下一組：第 ' + (k + 1) + ' 組', k, '準備' + gpNth(k + 1, '組') + '。');
    }
  } else if (rx.k === 'int') {
    const n = Math.max(2, Math.round(rx.n[lv] * f)), g = rx.g[lv], w = rx.w[lv], r = rx.r[lv];
    move(c0 + '動' + gpLen(w) + '，休息' + gpLen(r) + '，' + (g > 1 ? '每組' + gpSay(n + ' 回') + '，' + gpAll(g, '組') : gpAll(n, '回')));
    for (let s = 1; s <= g; s++) {
      for (let k = 1; k <= n; k++) {
        T(e.n, '第 ' + k + ' 回，共 ' + n + ' 回' + (g > 1 ? '，第 ' + s + ' 組' : ''), w, k === 1 ? GP_GO : '', { cue: cue(k - 1) });
        if (k < n) T('休息', '下一回：第 ' + (k + 1) + ' 回', r, '休息。', { rest: 1, over: 1, cue: cue(k), at: r >= 20 ? { left: 10, say: '準備' + gpNth(k + 1, '回') + '。' } : undefined });
      }
      if (s < g) rest(120, '下一組：第 ' + (s + 1) + ' 組', s, '準備' + gpNth(s + 1, '組') + '。');
    }
  } else if (rx.k === 'call') {
    const n = setsFor(rx.s[lv], f, bump), pts = rx.n[lv], gap = rx.gap[lv];
    move(c0 + '每組' + gpSay(pts + ' 個點') + '，' + gpAll(n, '組'));
    for (let k = 1; k <= n; k++) {
      const w = []; let p = 0; for (let q = 0; q < pts; q++) { p = nextCall([1, 2, 3, 4, 5, 6], p, rnd); w.push(CALL_PTS[p]); }
      st.push({ k: 'count', lead: 1, words: w, n: e.n, sub: '第 ' + k + ' 組，共 ' + n + ' 組', cue: cue(k - 1), reps: pts, per: gap, say: gpNth(k, '組') + '，' + GP_GO });
      if (k < n) rest(60, '下一組：第 ' + (k + 1) + ' 組', k, '準備' + gpNth(k + 1, '組') + '。');
    }
  } else if (rx.k === 'sets') {
    gpSets(i, setsFor(rx.s[lv], f, bump), String(rx.r[lv]), { x, e, st, cue, per, c0, move, wait, rest });
  } else {
    const t = String(rx.v[lv]), m = t.match(/(\d+) 分鐘/), c = t.match(/(\d+) 下/);
    if (/每人/.test(t) && m) {
      for (let k = 0; k < Math.max(2, sess.ppl); k++) T(e.n, t, m[1] * 60, k ? '換人。' : gpDot(gpSay(t)) + c0);
    } else if (m && !/回/.test(t)) T(e.n, t, m[1] * 60, '做' + gpLen(m[1] * 60) + '。' + c0);
    else if (c && !/回/.test(t) && per) gpSets(i, 1, t, { x, e, st, cue, per, c0, move, wait, rest });
    else {
      /* 顛球、比賽這類：說份量，做完自己按。估得出來的才算時間 */
      const q = t.match(/× (\d+) 回/), two = /正手、反手各/.test(t) ? 2 : 1, n = q ? +q[1] : 1;
      const est = c && q ? (c[1] * two + 15) * n : m && q ? (m[1] * 60 + 15) * n : /輪|顆/.test(t) ? (+(t.match(/(\d+)/) || [0, 1])[1]) * per : 0;
      wait(e.n, t, gpDot(gpSay(t)) + c0, est, est ? {} : { open: 1 });
    }
  }
  return st;
}

/* 幾組 × 幾下 */
function gpSets(i, n, r, h) {
  const { x, e, st, cue, per, c0, move, wait, rest } = h, m = r.match(/(\d+)(?:–(\d+))?\s*(下|次|趟|輪|顆)/), cnt = m ? +(m[2] || m[1]) : 10, u = m ? m[3] : '下';
  const alt = GP_ALT.indexOf(x) >= 0, hand = /正手、反手|正反手/.test(r), swap = x === 'so_grip', beep = GP_BEEP.indexOf(x) >= 0, gap = gpRest(x);
  const count = u === '下' || u === '次' || (alt && u === '趟');
  const two = !alt && !swap && !hand && /每邊|左右|單腳/.test(r);
  const vars = GP_VAR[x] && /各|每個/.test(r) ? GP_VAR[x] : hand && !swap ? ['正手', '反手'] : two ? ['第一邊', '另一邊'] : [''];
  const reps = alt || (swap && hand) ? cnt * 2 : cnt;
  const pre = (r.match(/^(單腳|跪姿)/) || [''])[0], load = /加重量/.test(r) ? '加重量，' : '';
  const amt = load + (pre ? pre + '，' : '') + (alt ? '左右輪流，每組' : vars.length > 1 ? (two ? '每邊' : hand ? '正手、反手各' : '每個動作') : '每組') + gpSay(reps + ' ' + u);
  const setsub = k => '第 ' + k + ' 組，共 ' + n + ' 組';
  if (!count) {
    /* 發球、多球、折返跑：語音沒辦法替你數，做完自己按 */
    for (let k = 1; k <= n; k++) {
      wait(e.n + '，' + r, setsub(k), k === 1 ? c0 + amt + '，' + gpAll(n, '組') : gpNth(k, '組') + '，', cnt * vars.length * (GP_SEC[x] || 5) * (/每條路線/.test(r) ? 3 : 1), { cue: cue(k - 1) });
      if (k < n) rest(gap, '下一組：第 ' + (k + 1) + ' 組', k, '準備' + gpNth(k + 1, '組') + '。');
    }
    return;
  }
  move(c0 + amt + '，' + gpAll(n, '組') + (beep ? '跟著嗶聲做。' : ''));
  for (let k = 1; k <= n; k++) {
    vars.forEach((v, vi) => {
      const say = (vi === 0 ? gpNth(k, '組') + '，' + (v && !two ? gpSay(v) + '，' : '') : two ? '換邊，' : gpSay(v) + '，');
      const s = { n: e.n + (v ? '，' + v : ''), sub: setsub(k) + (load ? '，加重量' : '') + (pre ? '，' + pre : ''), cue: cue(k - 1) };
      if (GP_SET.tap && !beep) st.push(Object.assign(s, { k: 'wait', n: s.n + '，' + reps + ' ' + u, say: say + GP_PRESS, est: reps * per }));
      else st.push(Object.assign(s, { k: 'count', reps, per, say: say + GP_GO }, beep ? { beep: 1 } : {}));
    });
    if (k < n) rest(gap, '下一組：第 ' + (k + 1) + ' 組', k, '準備' + gpNth(k + 1, '組') + '。');
  }
}

/* 暖身和收操：一個小動作一個步驟，要換邊的分兩步 */
function gpParts(x, short, st) {
  const e = EX[x], ps = PARTS[x], d = GP_PART[x][short ? 1 : 0], rounds = x === 'wu_activate' && !short ? 2 : 1, half = x === 'cl_roll' || x === 'wu_dynamic';
  for (let r = 1; r <= rounds; r++) {
    ps.forEach((p, k) => {
      const sub = e.n + ' ' + (k + 1) + ' / ' + ps.length + (rounds > 1 ? '，第 ' + r + ' 輪' : ''), g = p.id;
      const say = (k || r > 1 ? '' : gpDot(gpSay(e.cues[0]))) + (r > 1 ? gpDot(gpSay(p.n)) : gpSay(p.n) + '，' + gpDot(gpSay(p.d)));
      if (x === 'wu_shadow' || g === 'mv_catcow') {
        const reps = x === 'wu_shadow' ? d : 10, per = GP_SET.per[g] || GP_SEC[x === 'wu_shadow' ? x : g];
        st.push({ k: 'count', g, pk: x === 'wu_shadow' ? '' : g, n: p.n, sub, cue: p.d, reps, per, say: say + GP_GO }); return;
      }
      const sec = p.lr && half ? Math.round(d / 2) : d;
      st.push({ k: 'time', g, n: p.n + (p.lr ? '，第一邊' : ''), sub, cue: p.d, dur: sec, say });
      if (p.lr) st.push({ k: 'time', g, n: p.n + '，另一邊', sub, cue: p.d, dur: sec, say: '換邊。' });
    });
  }
}

/* 估一堂課幾分鐘。場上的課有比賽和對練，先照原本標示的時間 */
const gpMin = {};
function guideMinutes(sess, lv, f) {
  f = f || 1;
  const id = Object.keys(SESS).find(k => SESS[k] === sess) || Object.keys(MENUS).find(k => MENUS[k] === sess) || '';
  const k = [id, lv, f, gpShort(sess), GP_SET.tap, JSON.stringify(GP_SET.per)].join('|');
  if (id && gpMin[k]) return gpMin[k];
  const m = Math.max(1, Math.round(gdTotal(guideSteps(sess, lv, f, { rnd: () => 0 })) / 60));
  if (id) gpMin[k] = m;
  return m;
}
/* 全部可能說到的句子（短版和完整版都要） */
function guideAllTexts(want) {
  const o = {}, keep = { short: GP_SET.short, tap: GP_SET.tap };
  const add = ss => guideTexts(ss).forEach(t => { o[t] = 1; });
  [true, false].forEach(short => [false, true].forEach(tap => {
    GP_SET.short = short; GP_SET.tap = tap;
    [SESS, MENUS].forEach(G => Object.keys(G).forEach(id => {
      const s = G[id]; if (!want(s, id)) return;
      for (let lv = 0; lv < 3; lv++) [1, 1.1, 1.2, 0.6].forEach(f => {
        const only = s.kind === 'lift' ? s.blocks.map((b, i) => (/暖身|收操/.test(b.t) ? i : -1)).filter(i => i >= 0) : null;
        add(guideSteps(s, lv, f, { only, rnd: () => 0 })); add(guideSteps(s, lv, f, { only, rnd: () => 0, skip: { '0-0': 1 } }));     // 順序要固定，分開錄才不會漏
      });
    }));
  }));
  Object.assign(GP_SET, keep);
  Object.keys(CALL_PTS).forEach(k => { o[CALL_PTS[k]] = 1; });
  return Object.keys(o);
}
