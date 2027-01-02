/* ============================================================
   面板內容、操作處理、啟動
   ============================================================ */
const TABS = [['today', '今日'], ['plan', '計畫'], ['menu', '菜單'], ['learn', '知識'], ['log', '紀錄']];
const VIEWS = { today: viewToday, plan: viewPlan, menu: viewMenu, learn: viewLearn, log: viewLog };
let renderedDay = '';

function render(keep) {
  const y = window.scrollY, view = $('#view'), key = keep ? focusKey(view) : null;
  if (!own(VIEWS, UI.tab)) UI.tab = 'today';
  gdSync();
  try {
    view.innerHTML = VIEWS[UI.tab]();
    $('#topPos').textContent = posLabel(todayInfo().w);
  } catch (e) {
    /* 資料有問題時不要整頁空白：給一個可以備份和清除的出口 */
    if (window.console && console.error) console.error(e);
    view.innerHTML = '<div class="note-box warn"><div><b>這個畫面顯示時出了問題</b><span>可能是存在這台裝置上的資料損毀了。可以先備份，再清除資料重新開始。</span>' +
      '<div class="btn-row"><button class="btn sm" type="button" data-act="backup">備份</button><button class="btn sm ghost" type="button" data-act="wipe">清除全部資料</button></div></div></div>';
  }
  $$('#nav button').forEach(b => { if (b.getAttribute('data-tab') === UI.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  renderedDay = todayStr();
  if (UI.tab === 'log') { try { drawChart(); } catch (e) { /* 圖表畫不出來不影響其他內容 */ } }
  try { markTerms(view); } catch (e) { /* 術語標示失敗不影響內容 */ }
  refocus(view, key);
  /* 原本聚焦的按鈕被重繪掉了（例如按下「完成訓練」之後）：把焦點放回內容區，鍵盤使用者不用從頁首重新走 */
  if (keep && (!document.activeElement || document.activeElement === document.body) && !document.querySelector('dialog[open]')) {
    try { view.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
  }
  window.scrollTo(0, keep ? y : 0);
}
function go(tab) {
  if (!own(VIEWS, tab)) return;
  UI.tab = tab;
  try { window.history.replaceState(null, '', '#' + tab); } catch (e) { /* 預覽環境可能不允許 */ }
  render();
  try { $('#view').focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
}
/* 開始新的一輪：上一輪的開始日和檢測收起來，新的一輪重新比 */
function newRound() {
  S.arch.push({ start: S.set.start, tests: S.tests }); S.arch = S.arch.slice(-10);
  S.tests = {}; S.set.start = defaultStart();
}
/* 知識文章：打開時多一步歷史，手機的返回手勢才會回到主題列表，不會離開 App */
function openLearn(id) {
  UI.learn = id; if (id === 'safety') markSafetyRead();
  try { window.history.pushState({ bmtLearn: id }, ''); } catch (e) { /* 預覽環境可能不允許 */ }
  render();
}
/* 危險操作要按兩次 */
function armed(btn, text) {
  if (btn.getAttribute('data-armed') === '1') {
    return Date.now() - (+btn.getAttribute('data-armed-at') || 0) > 400;      // 連點兩下不算確認，要隔一下再按
  }
  btn.setAttribute('data-armed', '1'); btn.setAttribute('data-armed-at', String(Date.now()));
  const orig = btn.innerHTML, cls = btn.className;
  btn.textContent = text || '再按一次確認';
  btn.classList.add('danger');
  setTimeout(() => { if (btn.isConnected && btn.getAttribute('data-armed') === '1') { btn.removeAttribute('data-armed'); btn.removeAttribute('data-armed-at'); btn.innerHTML = orig; btn.className = cls; } }, 4000);
  return false;
}
/* 面板內容整個換掉之後，把焦點放到新畫面的主要按鈕上 */
function focusIn(d, sel) {
  const el = d ? $(sel, d) : null;
  if (el && !el.disabled) { try { el.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
}
function refreshSheetBody(d, html) {
  const b = $('.sheet-b', d), y = b ? b.scrollTop : 0;
  setSheetBody(d, html);
  if (b) b.scrollTop = y;
}

/* ---------- 動作說明 ---------- */
/* 暖身和收操的一個項目裡有好幾個小動作：示範影片下面放一排按鈕，按了換看那一個 */
function partsHTML(x, i) {
  const ps = PARTS[x], p = ps[i];
  return motionHTML(p.id, { name: p.n }) +
    '<div class="parts" role="group" aria-label="選要看的小動作">' + ps.map((q, j) => '<button type="button" class="chip" data-act="exPart" data-x="' + x + '" data-i="' + j + '" aria-pressed="' + (j === i) + '">' + esc(q.n) + '</button>').join('') + '</div>' +
    '<p class="part-d" role="status"><b>' + esc(p.n) + '</b>　' + esc(p.d) + (p.lr ? '。左右都要做' : '') + '</p>';
}
function openEx(x, rx, note, specJson) {
  const e = EX[x]; if (!e) return;
  const cat = CATS.find(c => c.k === e.c);
  let body = '';
  if (rx) body += '<div class="ex-rx"><b>' + esc(rx) + '</b>' + (note ? '<span class="small">' + esc(note) + '</span>' : '') + '</div>';
  body += typeof PARTS !== 'undefined' && PARTS[x] ? '<div id="exMo">' + partsHTML(x, 0) + '</div>' : motionHTML(x);
  body += '<p class="ex-d">' + esc(e.d) + '</p>';
  body += '<div class="ex-sec"><h4>要點</h4><ul>' + e.cues.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div>';
  if (e.err && e.err.length) body += '<div class="ex-sec err"><h4>常見錯誤</h4><ul>' + e.err.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul></div>';
  body += '<div class="pills"><span class="pill">' + cat.n + '</span>' + (e.need.length ? e.need.map(k => '<span class="pill">' + NEED[k] + '</span>').join('') : '<span class="pill">不需要器材</span>') + '</div>';
  body += anatHTML(x) + videoHTML(x, e);
  let foot = '';
  if (specJson) {
    let sp = null; try { sp = JSON.parse(specJson); } catch (er) { sp = null; }
    if (sp) foot = '<button class="btn" type="button" data-act="tool" data-spec="' + esc(specJson) + '" data-name="' + esc(e.n) + '">' + icon(sp.t === 'call' ? 'steps' : 'timer') + (sp.t === 'call' ? '開啟步法點位' : '開始計時') + '</button>';
  }
  if (x === 'gm_match') foot = '<button class="btn" type="button" data-act="score">' + icon('score') + '開啟計分板</button>';
  openSheet({ title: e.n, body, foot });
}

/* ---------- 課表預覽 ---------- */
function openPreview(sid, w, date) {
  if (!getSession(sid)) return;
  const lv = S.set.level, ti = todayInfo(), hds = date || ti.ds, sess = sid === HY_SID ? hySess(hds) : getSession(sid);
  const ww = (w === undefined || w === null || w === '') ? ti.w : +w, f = ctxFactor(sid, ww);
  const isToday = ti.sid === sid && (!date || date === ti.ds);
  const hy = sid === HY_SID ? hyRowsAt(hds, null, ww) : null;
  const body = '<p class="lede">' + esc(sess.goal) + '</p><div class="pills">' + kindPill(sess.kind) + '<span class="pill">約 ' + (hy ? hyMinutes(Object.values(hy)) : sessionMinutes(sess, lv, f)) + ' 分鐘</span><span class="pill">' + pplLabel(sess.ppl) + '</span>' +
    '<span class="pill">' + LEVELS[lv].n + '</span></div>' + rowsHTML(sess, lv, f, { live: false, hy });
  const foot = isToday
    ? '<button class="btn" type="button" data-act="goToday">到「今日」開始練</button>'
    : '<button class="btn' + (sess.kind === 'off' ? ' ghost' : '') + '" type="button" data-act="do" data-sid="' + sid + '">今天做這份</button>' + (sess.kind === 'off' || sess.kind === 'court' ? '<button class="btn' + (sess.kind === 'off' ? '' : ' ghost') + '" type="button" data-act="gdDo" data-sid="' + sid + '">語音帶我做</button>' : '');
  openSheet({ title: sess.n, body, foot });
}

/* ---------- 完成訓練 ---------- */
function rpeHTML(val) {
  return '<div class="field"><span class="lbl" id="l-rpe">自覺強度（1 很輕鬆，10 到極限）</span><div class="rpe" role="group" aria-labelledby="l-rpe">' +
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => '<button type="button" data-act="rpe" data-v="' + n + '" aria-pressed="' + (+val === n) + '">' + n + '</button>').join('') + '</div>' +
    '<input type="hidden" id="f-rpe" value="' + esc(val || '') + '"></div>';
}
function openFinish(real) {
  const sh = SHOWN, sess = sh ? getSession(sh.sid) : null; if (!sess) return;
  if (sessLog(sh.ds, sh.sid)) { render(true); return; }
  const min = real || sessionMinutes(sess, S.set.level, sh.f);
  const d = openSheet({
    title: '完成訓練',
    body: '<div class="form"><p class="muted">' + esc(sess.n) + '</p>' +
      '<div class="field"><label for="f-min">實際練了幾分鐘</label>' + numPickHTML('f-min', min, { step: 5, quick: [30, 45, 60, 90, 120] }) + '</div>' +
      rpeHTML(null) +
      '<div class="field"><label for="f-note">備註</label><textarea class="inp" id="f-note" placeholder="例：高遠球到位變多了；反手還是容易出界"></textarea></div>' +
      (sess.blocks.some(b => b.t === '暖身') && !warmDone(S, sh.ds, sh.sid) ? '<p class="small muted">暖身還沒有全部打勾。暖身做完並打勾，這堂課多 ' + XP.warm + ' 分。</p>' : '') +
      '<p class="small muted">記下自覺強度多 ' + XP.rpe + ' 分。照實記就好，分數高低不影響經驗值。</p></div>',
    foot: '<button class="btn" type="button" data-act="finishSave">儲存紀錄</button>'
  });
  d.setAttribute('data-ds', sh.ds); d.setAttribute('data-sid', sh.sid);        // 記下是哪一天的哪一堂，跨過午夜也不會寫錯
}
function finishSave(d) {
  const ds = d.getAttribute('data-ds'), sid = d.getAttribute('data-sid'), sess = getSession(sid);
  if (!sess || !isYmd(ds)) { closeSheet(d); return; }
  if (!sessLog(ds, sid)) {
    const min = clamp(parseInt($('#f-min', d).value, 10) || 0, 0, 600), rpe = clamp(parseInt($('#f-rpe', d).value, 10) || 0, 0, 10) || null;
    S.logs.push({ id: uid(), date: ds, kind: sess.kind === 'off' || sess.kind === 'lift' ? sess.kind : 'court', title: sess.n, min, rpe, note: $('#f-note', d).value.trim().slice(0, 500), sid });
    save();
  }
  closeSheet(d); render(true); toast('已寫入紀錄');
}

/* ---------- 紀錄的新增與修改 ---------- */
function openLog(id) {
  const l = id ? S.logs.find(x => x.id === id) : null;
  const v = l || { date: todayStr(), kind: 'court', title: '', min: 90, rpe: null, note: '', result: '', score: '' };
  const games = parseScore(v.score);
  const kind = own(LOG_KIND, v.kind) ? v.kind : 'court';
  const seg = (name, label, opts, cur) => '<div class="seg wide" role="group" aria-label="' + label + '">' + opts.map(o => '<button type="button" data-act="segPick" data-name="' + name + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>').join('') + '</div><input type="hidden" id="f-' + name + '" value="' + esc(cur) + '">';
  openSheet({
    title: l ? '修改紀錄' : '新增紀錄',
    body: '<div class="form">' +
      '<div class="field"><span class="lbl">類型</span>' + seg('kind', '類型', [['court', '場上'], ['off', '場外'], ['lift', '重訓'], ['match', '比賽']], kind) + '</div>' +
      '<div class="field"><label for="f-date">日期</label>' + datePickHTML('f-date', v.date) + '</div>' +
      '<div class="field"><label for="f-min">練了幾分鐘</label>' + numPickHTML('f-min', +v.min || 0, { step: 5, quick: [30, 45, 60, 90, 120] }) + '</div>' +
      '<div class="field"><label for="f-title">名稱</label><input class="inp" id="f-title" maxlength="40" placeholder="例：球隊零打、週末雙打賽" value="' + esc(v.title || '') + '"></div>' +
      '<div id="f-match"' + (kind === 'match' ? '' : ' hidden') + '><div class="form"><div class="field"><span class="lbl">結果</span>' + seg('result', '結果', [['W', '勝'], ['L', '負']], v.result === 'L' || v.result === 'W' ? v.result : '') + '<span class="small muted">填了每局比分，可以不選，會自動判斷。</span></div>' +
      [0, 1, 2].map(i => '<div class="field game-row"><span class="lbl">第 ' + (i + 1) + ' 局' + (i === 2 ? '（有打才填）' : '') + '</span><div class="game-2">' +
        '<div><span class="small muted">我方</span>' + numPickHTML('f-g' + i + 'a', games[i] ? games[i][0] : '', { step: 1, max: 30 }) + '</div>' +
        '<div><span class="small muted">對方</span>' + numPickHTML('f-g' + i + 'b', games[i] ? games[i][1] : '', { step: 1, max: 30 }) + '</div></div></div>').join('') +
      (games.raw ? '<p class="small muted">原本的比分：' + esc(v.score) + '</p>' : '') + '</div></div>' +
      rpeHTML(v.rpe) +
      '<div class="field"><label for="f-note">備註</label><textarea class="inp" id="f-note">' + esc(v.note || '') + '</textarea></div></div>',
    foot: '<button class="btn" type="button" data-act="logSave" data-id="' + esc(id || '') + '">儲存</button>' + (l ? '<button class="btn ghost" type="button" data-act="logDel" data-id="' + esc(id) + '">刪除</button>' : '')
  });
}
/* 比分文字「21-18、19-21」拆成每局 */
function parseScore(t) {
  const out = []; t = String(t || '');
  t.split(/[、,，\s]+/).forEach(p => { const m = /^(\d{1,2})\s*[-:：]\s*(\d{1,2})$/.exec(p); if (m && out.length < 3) out.push([+m[1], +m[2]]); });
  if (t.trim() && !out.length) out.raw = 1;
  return out;
}
function logSave(d, id) {
  const date = $('#f-date', d).value;
  if (!isYmd(date)) { toast('請選擇日期'); return; }
  const kind = $('#f-kind', d).value, cur = id ? S.logs.find(x => x.id === id) : null;
  const o = cur ? Object.assign({}, cur) : { id: uid() };
  o.date = date; o.kind = own(LOG_KIND, kind) ? kind : 'court';
  o.title = $('#f-title', d).value.trim().slice(0, 40);
  o.min = clamp(parseInt($('#f-min', d).value, 10) || 0, 0, 600);
  o.rpe = clamp(parseInt($('#f-rpe', d).value, 10) || 0, 0, 10) || null;
  o.note = $('#f-note', d).value.trim().slice(0, 500);
  if (o.kind === 'match') {
    const gs = [0, 1, 2].map(i => [$('#f-g' + i + 'a', d).value, $('#f-g' + i + 'b', d).value]).filter(g => g[0] !== '' && g[1] !== '').map(g => [clamp(parseInt(g[0], 10) || 0, 0, 30), clamp(parseInt(g[1], 10) || 0, 0, 30)]);
    let r = $('#f-result', d).value;
    if (r !== 'W' && r !== 'L' && gs.length) { const won = gs.filter(g => g[0] > g[1]).length, lost = gs.filter(g => g[0] < g[1]).length; r = won > lost ? 'W' : lost > won ? 'L' : ''; }
    if (r !== 'W' && r !== 'L') { toast('選一下這場是勝還是負'); return; }
    o.result = r;
    if (gs.length) o.score = gs.map(g => g[0] + '-' + g[1]).join('、'); else if (!cur || !cur.score) o.score = '';
  }
  else { delete o.result; delete o.score; }
  if (cur) S.logs[S.logs.indexOf(cur)] = o; else S.logs.push(o);
  save(); closeSheet(d); render(true); toast('已儲存');
}

/* ---------- 檢測 ---------- */
function testsBody(k) {
  if (!TEST_POINTS.some(p => p.k === k)) k = 'w0';
  const vals = own(S.tests, k) ? S.tests[k] : {};
  return '<div class="form"><div class="seg wide" role="group" aria-label="檢測時間點">' + TEST_POINTS.map(p => '<button type="button" data-act="testPt" data-k="' + p.k + '" aria-pressed="' + (p.k === k) + '">' + p.n + '</button>').join('') + '</div>' +
    '<p class="small"><b>先做完整暖身再測。</b>折返和跳繩用八成力就好；膝蓋、腳踝或小腿會痛，或健康自評有答「是」，這兩項先跳過。</p><p class="small muted">有測到的項目再填，數字會自動存起來。每次用同樣的方式測，才比得出進步。</p>' +
    TESTS.map(t => '<div class="field"><label for="t-' + t.id + '">' + t.n + '（' + t.u + '）</label><input class="inp" id="t-' + t.id + '" type="number" inputmode="decimal" min="0" step="0.1" value="' + (own(vals, t.id) && vals[t.id] != null ? esc(vals[t.id]) : '') + '" data-inp="test" data-k="' + k + '" data-id="' + t.id + '"><span class="small muted">' + t.how + '</span>' + testToolHTML(t.id) + '</div>').join('') + '</div>';
}
/* 檢測工具：計時的項目內建碼錶，限時的項目倒數加計數，數顆數的項目直接點 +1 */
const TEST_TOOL = { six: 'sw', plank: 'sw', line: 30, wall: 30, rope: 60, serve: 'cnt', clear: 'cnt', juggle: 'cnt' };
let TT = null;
function testToolHTML(id) {
  const k = TEST_TOOL[id]; if (!k) return '';
  const tap = '<button class="btn sm ghost" type="button" data-act="tTap" data-id="' + id + '" data-d="-1" aria-label="減 1">−1</button><button class="btn sm" type="button" data-act="tTap" data-id="' + id + '" data-d="1" aria-label="加 1">＋1</button>';
  if (k === 'sw') return '<div class="btn-row t-tool"><button class="btn sm" type="button" data-act="tSw" data-id="' + id + '">開始計時</button></div>';
  if (k === 'cnt') return '<div class="btn-row t-tool">' + tap + '</div>';
  return '<div class="btn-row t-tool"><button class="btn sm" type="button" data-act="tCd" data-id="' + id + '">開始倒數 ' + k + ' 秒</button>' + tap + '</div>';
}
function testSet(d, id, v) {
  const i = $('#t-' + id, d); if (!i) return;
  i.value = v === '' ? '' : String(v); i.dispatchEvent(new Event('input', { bubbles: true }));
}
function testStop() { if (TT) { clearInterval(TT.iv); if (TT.undo) TT.undo(); const b = TT.btn; if (b && b.isConnected) b.textContent = TT.label; TT = null; } }
function openTests(k) {
  if (!k) { const w = todayInfo().w; k = w <= 1 ? 'w0' : w <= 5 ? 'w4' : w <= 9 ? 'w8' : 'w12'; }
  openSheet({ title: '檢測', body: testsBody(k), foot: '<button class="btn" type="button" data-act="close">完成</button>', onClose: () => { testStop(); render(true); } });
}

/* ---------- 設定 ---------- */
/* 重訓日的隔天就上場：腿還痠就拚步法，容易受傷 */
function liftWarn(days) {
  const bad = [];
  days.forEach((k, i) => { if (k === 'lift' && days[(i + 1) % 7] === 'court') bad.push('週' + WD[i]); });
  return bad.length ? '<div class="note-box warn"><div><b>' + bad.join('、') + '重訓，隔天就上場</b><span>腿可能還痠，步法會慢、也比較容易受傷。可以的話，重訓日和上場日中間隔一天；同一天先打球、再重訓也可以。</span></div></div>' : '';
}
function settingsBody() {
  const st = S.set, c = st.days.filter(k => k === 'court').length, o = st.days.filter(k => k === 'off').length, lf = st.days.filter(k => k === 'lift').length;
  return '<div class="form">' +
    '<div class="field"><button class="btn sm ghost" type="button" data-act="obStart">用 3 個問題重新排計畫</button></div>' +
    '<div class="field"><span class="lbl">你的程度</span><div class="opt" role="group" aria-label="程度">' + LEVELS.map((l, i) =>
      '<button type="button" data-act="setLevel" data-v="' + i + '" aria-pressed="' + (st.level === i) + '"><b>' + l.n + '</b><span>' + l.d + '</span></button>').join('') + '</div></div>' +
    '<div class="field"><span class="lbl">每週哪幾天可以練</span><div class="set-days">' + st.days.map((k, i) =>
      '<div class="set-day"><b>週' + WD[i] + '</b><div class="seg wide" role="group" aria-label="週' + WD[i] + '">' +
      [['rest', '休息'], ['court', '場上'], ['off', '場外'], ['lift', '重訓']].map(op => '<button type="button" data-act="setDay" data-i="' + i + '" data-v="' + op[0] + '" aria-pressed="' + (k === op[0]) + '">' + op[1] + '</button>').join('') + '</div></div>').join('') + '</div>' +
      '<span class="small muted">目前每週場上 ' + c + ' 天、場外 ' + o + ' 天' + (lf ? '、重訓 ' + lf + ' 天' : '') + '。場上是有球場和球友的日子；場外是在家或健身房練肌力、步法、球感；重訓日排增肌全身，建議一週兩天、中間隔兩天以上。</span>' + liftWarn(st.days) + '</div>' +
    '<div class="field"><span class="lbl">重訓用的器材</span><div class="opt" role="group" aria-label="重訓用的器材">' + HY_EQ.map(e =>
      '<button type="button" data-act="setEq" data-v="' + e.k + '" aria-pressed="' + (st.eq === e.k) + '"><b>' + e.n + '</b><span>' + e.d + '</span></button>').join('') + '</div>' +
      '<span class="small muted">每個增肌動作都有沒有器材時的做法。重量不用先猜公斤數，照「還剩幾下」來選：目標還剩 2 下，前 4 次還剩 3 下。</span></div>' +
    (hyOwnOk(st.eq) ? '<div class="field"><span class="lbl" id="l-kgs">你有哪些啞鈴重量（公斤，選填）</span><div class="pick-q" role="group" aria-labelledby="l-kgs">' +
      Array.from(new Set(HY_KGS.concat(st.kgs))).sort((a, b) => a - b).map(k => '<button type="button" data-act="setKgs" data-v="' + k + '" aria-pressed="' + (st.kgs.indexOf(k) >= 0) + '">' + k + '</button>').join('') + '</div>' +
      '<div class="add-row"><input class="inp" id="s-kg" type="number" inputmode="decimal" min="0.5" max="100" step="0.5" placeholder="其他重量，例如 7.5" aria-label="其他重量"><button class="btn sm ghost" type="button" data-act="addKg">加入</button></div>' +
      '<span class="small muted">選了之後，加重只會建議你拿得到的重量。兩手各一顆時選一顆的重量。</span></div>' : '') +
    '<label class="toggle" for="s-calf"><span>增肌課加做提踵（練小腿，蹬跨和起跳更有力）</span><input type="checkbox" id="s-calf" data-chg="calf"' + (st.calf ? ' checked' : '') + '></label>' +
    '<div class="field"><label for="s-start">計畫從哪一週開始</label><input class="inp" id="s-start" type="date" value="' + st.start + '" data-chg="start"><span class="small muted">選任何一天，會自動對齊到那一週的週一。</span></div>' +
    '<div class="field"><span class="lbl">平常打的計分制</span><div class="seg wide" role="group" aria-label="計分制"><button type="button" data-act="setSys" data-v="21" aria-pressed="' + (st.sys === 21) + '">21 分制</button><button type="button" data-act="setSys" data-v="15" aria-pressed="' + (st.sys === 15) + '">15 分制</button></div></div>' +
    '<label class="toggle" for="s-sound"><span>計時提示音</span><input type="checkbox" id="s-sound" data-chg="sound"' + (st.sound ? ' checked' : '') + '></label>' +
    '<label class="toggle" for="s-voice"><span>語音提示（帶練、步法點位、增肌訓練模式）</span><input type="checkbox" id="s-voice" data-chg="voice"' + (st.voice ? ' checked' : '') + '></label>' +
    (isIOS() || navigator.audioSession ? '<label class="toggle" for="s-loud"><span>手機開靜音時也要響（正在放的音樂可能會停）</span><input type="checkbox" id="s-loud" data-chg="loud"' + (st.loud ? ' checked' : '') + '></label>' : '') +
    '<div class="field"><button class="btn sm ghost" type="button" data-act="tryAudio">試聽提示音和語音</button> <button class="btn sm ghost" type="button" data-act="gdTrial">試聽帶練（3 分鐘）</button> <button class="btn sm ghost" type="button" data-act="ckOpen">聲音檢查（20 秒）</button></div>' +
    gdSetHTML() +
    '<div class="field"><span class="lbl">畫面顏色</span><div class="seg wide" role="group" aria-label="畫面顏色">' +
      [['auto', '跟著手機'], ['light', '淺色'], ['dark', '深色']].map(o => '<button type="button" data-act="setTheme" data-v="' + o[0] + '" aria-pressed="' + ((st.theme || 'auto') === o[0]) + '">' + o[1] + '</button>').join('') + '</div></div>' +
    '<div class="field"><span class="lbl">文字大小</span><div class="seg wide" role="group" aria-label="文字大小">' +
      [[1, '標準'], [1.15, '大'], [1.3, '特大']].map(o => '<button type="button" data-act="setFs" data-v="' + o[0] + '" aria-pressed="' + ((st.fs || 1) === o[0]) + '">' + o[1] + '</button>').join('') + '</div></div>' +
    installHTML() + shareHTML() + creditsHTML() + '<p class="small muted">版本 ' + APP_VER + '</p></div>';
}

/* 裝到主畫面：Android 和桌機的 Chrome、Edge 會給一個事件，按鈕可以直接跳出安裝視窗；其他瀏覽器只能用文字說明 */
let installEvt = null;
function installHTML() {
  if (!onWeb() || inApp()) return '';
  const after = '裝好之後從主畫面開啟，是全螢幕，沒有網路也能用。';
  let body;
  if (installEvt) body = '<span class="small muted">' + after + '</span><div><button class="btn sm" type="button" data-act="install">安裝到這台裝置</button></div>';
  else if (inWebView()) body = '<span class="small muted">' + WEBVIEW_STEPS + '</span>';
  else if (isIOS()) body = '<span class="small muted">' + IOS_STEPS + after + '主畫面版本和 Safari 的資料是分開存的，換過去之前先到「紀錄」分頁備份，再到主畫面版本裡還原。</span>';
  else body = '<span class="small muted">在瀏覽器的選單裡選「安裝」或「加到主畫面」。' + after + '</span>';
  return '<div class="field"><span class="lbl">裝到主畫面</span>' + body + '</div>';
}
/* 分享給球友：放在網址上才有東西可以分享 */
function shareHTML() {
  if (!onWeb()) return '';
  return '<div class="field"><label for="s-share">分享給球友</label>' +
    '<span class="small muted">對方不用註冊，點開連結就能用。每個人的紀錄只存在自己的手機裡，互相看不到。</span>' +
    '<input class="inp" id="s-share" type="text" readonly value="' + esc(shareUrl()) + '">' +
    '<div><button class="btn sm ghost" type="button" data-act="share">分享連結</button></div></div>';
}
/* 授權與來源：所有外部素材集中列在這裡 */
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/deed.zh-hant';
function creditsHTML() {
  const a = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + t + '</a>';
  return '<details class="field credits"><summary class="lbl">授權與來源</summary><ul class="small">' +
    '<li>3D 人體、肌肉圖與動作示範：BodyParts3D, © The Database Center for Life Science（DBCLS），' + a(CC_BY, 'CC BY 4.0') + ' 授權（' + a('https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html', '原始授權說明') + '）。本 App 加上骨架、姿勢、上色並算繪成圖片與影片，是改作的版本，與 DBCLS 無關。</li>' +
    '<li>數字字型：Barlow Condensed，SIL Open Font License 1.1。</li>' +
    '<li>帶練語音：電腦合成的聲音，用 ' + a('https://github.com/mtkresearch/BreezyVoice', 'BreezyVoice') + '（聯發科技 MediaTek Research，Apache License 2.0）產生，不是真人教練的錄音。聲音的範本是 ' + a('https://commonvoice.mozilla.org/zh-TW', 'Common Voice') + ' 台灣志工捐出的公開錄音（CC0）。</li>' +
    '<li>動作說明裡的「示範影片」連到 YouTube，影片屬於各頻道作者，本 App 沒有收錄或轉載。</li>' +
    '<li>訓練與安全建議的研究出處，列在「知識」的「安全訓練的依據」。</li>' +
    '<li>健康自評的題目由本 App 撰寫，不是醫療診斷，也不是任何正式量表。</li>' +
    '<li>App 裡的建議僅供一般運動參考，不能取代醫師、物理治療師或合格教練的評估。</li>' +
    '</ul></details>' +
    (STANDALONE ? '<p class="small legal-links"><a href="about.html" target="_blank" rel="noopener">介紹與常見問題</a>　<a href="legal.html#privacy" target="_blank" rel="noopener">隱私政策</a>　<a href="legal.html#terms" target="_blank" rel="noopener">使用條款</a>　<a href="legal.html#disclaimer" target="_blank" rel="noopener">免責聲明</a></p>' : '');
}
function refreshInstall() {                                  // 設定面板開著時，安裝狀態一變就重畫
  const el = document.querySelector('dialog[open] #s-start'), d = el && el.closest('dialog');
  if (d) refreshSheetBody(d, settingsBody());
}
function openSettings() {
  openSheet({ title: '設定', body: settingsBody(), foot: '<button class="btn" type="button" data-act="close">完成</button>', onClose: () => { S.setup = true; save(); render(true); } });
}
function settingsChanged(el) {
  S.setup = true; UI.planWeek = null; save();
  refreshSheetBody(el.closest('dialog'), settingsBody());
}

/* ---------- 備份與還原 ---------- */
/* 下載備份檔有兩條路：獨立網頁版用一般的下載連結；在 Claude 的頁面檢視器裡，頁面不能自己下載，
   要經由平台的 downloads 功能交給使用者（會先跳出確認）。兩條路都沒有時就不顯示按鈕，只留複製文字 */
let DL = null;
const BK_FILE_BTN = '<button class="btn ghost" type="button" data-act="bkFile">下載備份檔</button>';
const bkName = () => 'badminton-backup-' + todayStr() + '.json';
function bkFileOff() {                                      // 平台說這裡不能存檔：收起按鈕，改請使用者複製文字
  DL = null;
  $$('dialog [data-act="bkFile"]').forEach(b => b.remove());
  toast('這裡無法下載檔案，請改用複製備份文字');
}
function bkMark() { S.bak = todayStr(); save(); }
/* 手機的分享選單可以直接把備份檔存到 iCloud、Google 雲端硬碟，或用 LINE、郵件傳給自己 */
const bkShareFile = () => { try { return new File([JSON.stringify(S)], bkName(), { type: 'application/json' }); } catch (e) { return null; } };
function bkCanShare() {
  try { const f = STANDALONE && navigator.share && navigator.canShare && bkShareFile(); return !!(f && navigator.canShare({ files: [f] })); } catch (e) { return false; }
}
function openBackup() {
  const text = JSON.stringify(S);
  openSheet({
    title: '備份',
    body: '<div class="form"><p class="muted">把下面這段文字複製起來，貼到記事本或傳給自己。之後在「還原」貼回來，設定和紀錄就會回來。</p>' +
      '<div class="field"><label for="bk-text">備份文字</label><textarea class="inp" id="bk-text" readonly rows="6">' + esc(text) + '</textarea></div></div>',
    foot: (bkCanShare() ? '<button class="btn" type="button" data-act="bkShare">存到雲端或傳給自己</button>' : '') +
      '<button class="btn' + (bkCanShare() ? ' ghost' : '') + '" type="button" data-act="bkCopy">複製備份文字</button>' + (STANDALONE || DL ? BK_FILE_BTN : '')
  });
}
/* ---------- 匯出行事曆：把剩下的計畫日排進手機行事曆，當天早上 8 點提醒 ---------- */
function icsText() {
  const lv = S.set.level, start = parseYmd(S.set.start), t0 = now(), from = dayDiff(start, t0) > 0 ? t0 : start;
  /* 匯出到 12 週結束；計畫已經走完（維持期），就匯出接下來 4 週 */
  let end = addDays(start, PLAN_WEEKS * 7 - 1);
  if (dayDiff(from, end) < 27) end = addDays(from, 27);
  const esc2 = v => String(v).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const fold = line => {                                   // 每行不超過 75 位元組（中文一字 3 位元組）
    const out = []; let cur = '', n = 0;
    for (const ch of line) {
      const c = ch.codePointAt(0), b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
      if (n + b > 73) { out.push(cur); cur = ' '; n = 1; }
      cur += ch; n += b;
    }
    out.push(cur); return out.join('\r\n');
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'), url = shareUrl();
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//badminton-handbook//zh-TW', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:羽球訓練計畫'];
  let n = 0;
  for (let dt = new Date(from.getFullYear(), from.getMonth(), from.getDate()); dayDiff(dt, end) >= 0; dt = addDays(dt, 1)) {
    const ds = ymd(dt), w = weekIndex(ds, S.set.start), e = weekSchedule(S.set.days, w)[dow(dt)];
    const sess = e.sid ? getSession(e.sid) : null;
    if (!sess) continue;
    const min = sessionMinutes(sess, lv, ctxFactor(e.sid, w)), d2 = ymd(addDays(dt, 1)).replace(/-/g, '');
    L.push('BEGIN:VEVENT', 'UID:' + ds + '-' + e.sid + '@badminton-handbook', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + ds.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + d2,
      fold('SUMMARY:' + esc2('羽球 ' + kindLabel(e.kind) + '：' + sess.n)),
      fold('DESCRIPTION:' + esc2('第 ' + (w + 1) + ' 週，約 ' + min + ' 分鐘。' + (sess.goal || '') + (url ? '\n打開 App：' + url : ''))),
      'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc2('今天練：' + sess.n), 'TRIGGER:PT8H', 'END:VALARM', 'END:VEVENT');
    n++;
  }
  L.push('END:VCALENDAR');
  return { text: L.join('\r\n') + '\r\n', n };
}
function icsExport() {
  const r = icsText();
  if (!r.n) { toast('計畫裡已經沒有接下來的訓練日'); return; }
  const name = 'badminton-plan.ics';
  let f = null;
  try { f = new File([r.text], name, { type: 'text/calendar' }); } catch (e) { f = null; }
  /* 手機：交給分享選單，選「行事曆」或存到檔案；電腦：直接下載，點兩下就會匯入 */
  try {
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      navigator.share({ files: [f], title: '羽球訓練計畫' }).then(() => toast('已匯出 ' + r.n + ' 天的訓練'), e => { if (!e || e.name !== 'AbortError') icsDownload(r, name); });
      return;
    }
  } catch (e) { /* 改用下載 */ }
  icsDownload(r, name);
}
function icsDownload(r, name) {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([r.text], { type: 'text/calendar' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('已下載 ' + r.n + ' 天的訓練，打開檔案就會加進行事曆');
  } catch (e) { toast('無法匯出行事曆'); }
}
const RESCUE = {};
function rescueHTML() {
  const b = [];
  if (RESCUE.damaged) b.push('<button class="btn sm ghost" type="button" data-act="rsRescue" data-src="damaged">放入壞掉之前的資料</button>');
  if (RESCUE.prev) b.push('<button class="btn sm ghost" type="button" data-act="rsRescue" data-src="prev">放入另一份備份</button>');
  return b.length ? '<div class="field" id="rs-rescue"><span class="lbl">救回舊資料</span><span class="small muted">這台裝置上還留著舊的資料。按下去會把它放進上面的欄位，確認後再按「還原」。</span><div class="btn-row">' + b.join('') + '</div></div>' : '<div id="rs-rescue"></div>';
}
function openRestore() {
  try { const t = window.localStorage.getItem(KEY + '-damaged'); if (t) { JSON.parse(t); RESCUE.damaged = t; } } catch (e) { /* 壞到讀不出來就不提供 */ }
  const d = openSheet({
    title: '還原',
    body: '<div class="form"><p class="muted">貼上備份文字，或選擇備份檔。還原會取代這台裝置上現有的設定和紀錄。</p>' +
      '<div class="field"><label for="rs-text">備份文字</label><textarea class="inp" id="rs-text" rows="6" placeholder="貼在這裡"></textarea></div>' +
      '<div class="field"><label for="rs-file">或選擇備份檔</label><input class="inp" id="rs-file" type="file" accept=".json,application/json,text/plain" data-chg="rsFile"></div>' + rescueHTML() + '</div>',
    foot: '<button class="btn danger" type="button" data-act="rsApply">還原並取代現有資料</button>'
  });
  if (mirror.db) mirror.get('state-prev').then(t => {
    if (typeof t !== 'string' || !t) return;
    try { JSON.parse(t); } catch (e) { return; }
    RESCUE.prev = t;
    const box = $('#rs-rescue', d); if (box) box.outerHTML = rescueHTML();
  }).catch(() => {});
}
function restoreApply(btn) {
  const d = btn.closest('dialog'), raw = $('#rs-text', d).value.trim();
  let obj = null;
  try { obj = JSON.parse(raw); } catch (e) { obj = null; }
  if (!isObj(obj) || !isObj(obj.set) || !Array.isArray(obj.logs)) { toast('這不是有效的備份文字，請確認有完整貼上'); return; }
  if (!armed(btn, '再按一次，確定取代')) return;
  S = normalize(obj); GS = null; save(); UI.planWeek = null; SBG = null; sbKeep();
  const nl = Object.keys(S.lift).length;
  closeSheet(d); render(); toast('已還原 ' + S.logs.length + ' 筆訓練紀錄' + (nl ? '、' + nl + ' 天的重訓組數' : ''));
}

/* ---------- 操作處理 ---------- */
const ACT = {
  close: el => closeSheet(el),
  settings: () => openSettings(),
  ex: el => openEx(el.getAttribute('data-x'), el.getAttribute('data-rx'), el.getAttribute('data-note'), el.getAttribute('data-spec')),
  exPart: el => {
    const x = el.getAttribute('data-x'), i = +el.getAttribute('data-i'), box = el.closest('#exMo'); if (!box || !PARTS[x] || !PARTS[x][i]) return;
    box.innerHTML = partsHTML(x, i); const b = $('[data-act="exPart"][aria-pressed="true"]', box); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
  },
  tool: el => {
    let sp = null; try { sp = JSON.parse(el.getAttribute('data-spec')); } catch (e) { sp = null; }
    if (!sp) return;
    if (sp.t === 'call') openCaller(sp); else if (sp.t === 'timer') openTimer(sp, el.getAttribute('data-name'));
  },
  timer: () => openTimer(null, ''),
  caller: () => openCaller(null),
  score: () => openScore(),
  preview: el => openPreview(el.getAttribute('data-sid'), el.getAttribute('data-w'), el.getAttribute('data-date')),
  goToday: () => { closeAllSheets(); go('today'); },
  do: el => {
    const sid = el.getAttribute('data-sid'), sess = getSession(sid); if (!sess) return;
    const ds = todayStr(), ti = todayInfo(), planned = ti.w >= 0 ? ti.sched[ti.d].sid : null;
    if (planned === sid) delete S.over[ds]; else S.over[ds] = sid;
    save(); closeAllSheets(); go('today'); toast('今天的課表：' + sess.n);
  },
  unover: () => { delete S.over[SHOWN ? SHOWN.ds : todayStr()]; delete S.over[todayStr()]; save(); render(); },
  finish: () => openFinish(),
  finishSave: el => finishSave(el.closest('dialog')),
  rpe: el => {
    const box = el.closest('.field'), inp = $('#f-rpe', box), v = el.getAttribute('data-v'), same = inp.value === v;
    inp.value = same ? '' : v;
    $$('.rpe button', box).forEach(b => b.setAttribute('aria-pressed', String(!same && b === el)));
  },
  segPick: el => {
    const name = el.getAttribute('data-name'), d = el.closest('dialog');
    $('#f-' + name, d).value = el.getAttribute('data-v');
    $$('button', el.parentNode).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    if (name === 'kind') $('#f-match', d).hidden = el.getAttribute('data-v') !== 'match';
  },
  addLog: () => openLog(null),
  editLog: el => openLog(el.getAttribute('data-id')),
  rsRescue: el => { const t = RESCUE[el.getAttribute('data-src')], a = $('#rs-text', el.closest('dialog')); if (t && a) { a.value = t; toast('已放進欄位，確認後按「還原」'); } },
  logSave: el => logSave(el.closest('dialog'), el.getAttribute('data-id')),
  logDel: el => {
    if (!armed(el, '再按一次，確定刪除')) return;
    const id = el.getAttribute('data-id');
    S.logs = S.logs.filter(x => x.id !== id);              // 那一天的課會自動變回「未完成」，因為完成與否是看紀錄
    save(); closeSheet(el); render(true); toast('已刪除');
  },
  logMore: () => { UI.logMore = true; render(true); },
  tests: el => openTests(el.getAttribute('data-k')),
  testPt: el => refreshSheetBody(el.closest('dialog'), testsBody(el.getAttribute('data-k'))),
  pickWeek: el => { UI.planWeek = +el.getAttribute('data-w'); render(true); },
  shift: el => {
    const n = +el.getAttribute('data-n');
    S.set.start = ymd(addDays(parseYmd(S.set.start), 7 * n)); S.setup = true; UI.planWeek = null; save(); render(true);
    toast(n > 0 ? '計畫已延後一週' : '計畫已提前一週');
  },
  startNow: () => { S.set.start = ymd(mondayOf(now())); UI.planWeek = null; save(); render(); toast('計畫改成本週開始'); },
  restart: el => {
    if (el.getAttribute('data-up') === '1') S.set.level = clamp(S.set.level + 1, 0, 2);
    newRound(); UI.planWeek = null; save(); render(); toast('新的一輪從 ' + fmtMD(parseYmd(S.set.start)) + ' 開始');
  },
  hintOff: () => { UI.hintOff = true; S.setup = true; save(); render(true); },
  instOff: () => { UI.instOff = true; render(true); },
  share: el => {
    const url = shareUrl(), box = $('#s-share', el.closest('dialog'));
    const pick = () => { if (box) { box.focus(); box.select(); } toast('已選取連結，請按複製'); };
    const copy = () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText && allowed('clipboard-write')) navigator.clipboard.writeText(url).then(() => toast('已複製連結，貼給球友就能用'), pick);
        else pick();
      } catch (e) { pick(); }
    };
    /* 手機有系統的分享選單就用它（可以直接選 LINE）；沒有就複製連結 */
    try {
      if (navigator.share) {
        navigator.share({ title: '羽球訓練手冊', text: '羽球訓練計畫、菜單和計分工具。不用註冊，點開就能用。', url }).catch(e => { if (!e || e.name !== 'AbortError') copy(); });
        return;
      }
    } catch (e) { /* 改用複製 */ }
    copy();
  },
  install: () => {
    const ev = installEvt;
    if (!ev || typeof ev.prompt !== 'function') return;
    installEvt = null;                                       // 這個事件只能用一次
    try { ev.prompt(); Promise.resolve(ev.userChoice).then(refreshInstall, refreshInstall); } catch (e) { refreshInstall(); }
  },
  menuSeg: el => { UI.menuSeg = el.getAttribute('data-v'); render(true); },
  menuWhere: el => { UI.menuWhere = el.getAttribute('data-v'); render(true); },
  exCat: el => { UI.exCat = el.getAttribute('data-v'); render(true); },
  learn: el => {
    const id = el.getAttribute('data-id'), st = window.history.state;
    if (id) { openLearn(id); return; }
    if (st && st.bmtLearn) { window.history.back(); return; }          // 退掉打開文章那一步，popstate 會回到列表
    UI.learn = null; render();
  },
  chartTable: () => { UI.chartTable = !UI.chartTable; render(true); },
  backup: () => openBackup(),
  tSw: el => {
    const id = el.getAttribute('data-id'), d = el.closest('dialog');
    if (TT && TT.id === id && TT.k === 'sw') { const sec = Math.round((Date.now() - TT.t0) / 100) / 10; testStop(); testSet(d, id, sec); toast('記下 ' + sec + ' 秒'); return; }
    testStop(); audioCtx();
    TT = { id, k: 'sw', t0: Date.now(), btn: el, label: '開始計時' };
    TT.iv = setInterval(() => { if (!el.isConnected) { testStop(); return; } el.textContent = '停止（' + ((Date.now() - TT.t0) / 1000).toFixed(1) + ' 秒）'; }, 100);
    el.textContent = '停止（0.0 秒）';
  },
  tCd: el => {
    const id = el.getAttribute('data-id'), d = el.closest('dialog'), n = TEST_TOOL[id];
    if (TT && TT.id === id) { testStop(); return; }
    testStop(); audioCtx();
    const inp = $('#t-' + id, d), prev = inp.value; inp.value = '';
    TT = { id, k: 'cd', t0: Date.now(), btn: el, undo: () => { if (inp.value === '') inp.value = prev; }, label: '開始倒數 ' + n + ' 秒' };
    TT.iv = setInterval(() => {
      if (!el.isConnected) { testStop(); return; }
      const left = n - (Date.now() - TT.t0) / 1000;
      if (left <= 0) { testStop(); beep(880, 400, 0.5); toast('時間到，數字已經記下'); return; }
      el.textContent = '剩 ' + Math.ceil(left) + ' 秒（按這裡停止）';
    }, 200);
    el.textContent = '剩 ' + n + ' 秒（按這裡停止）'; beep(660, 150, 0.4);
  },
  tTap: el => {
    const id = el.getAttribute('data-id'), d = el.closest('dialog'), i = $('#t-' + id, d); if (!i) return;
    testSet(d, id, Math.max(0, (parseFloat(i.value) || 0) + (+el.getAttribute('data-d') || 0)));
  },
  reload: () => { saveFlush(); window.location.reload(); },
  setFs: el => { const v = +el.getAttribute('data-v'); S.set.fs = FS_OK.indexOf(v) >= 0 ? v : 1; save(); applyTheme(); settingsChanged(el); },
  setTheme: el => { const v = el.getAttribute('data-v'); S.set.theme = v === 'light' || v === 'dark' ? v : 'auto'; save(); applyTheme(); settingsChanged(el); },
  restore: () => openRestore(),
  wipe: el => {
    if (!armed(el, '再按一次，清除全部')) return;
    S = defaultState(); GS = null; save(); UI.planWeek = null; SBG = null; sbKeep();
    /* 為了救援留下的舊副本也一起清，說全部就是全部 */
    try { window.localStorage.removeItem(KEY + '-damaged'); } catch (e) { /* 忽略 */ }
    if (mirror.db) mirror.write('', 'state-prev');
    delete RESCUE.damaged; delete RESCUE.prev;
    render(); toast('資料已清除');
  },
  ics: () => icsExport(),
  nagOff: () => { S.nag = todayStr(); save(); render(true); },
  bkShare: () => {
    const f = bkShareFile();
    if (!f) return;
    navigator.share({ files: [f], title: '羽球訓練手冊備份' }).then(() => { bkMark(); toast('備份已存好'); render(true); }, e => { if (!e || e.name !== 'AbortError') toast('沒辦法分享，請改用下載或複製'); });
  },
  bkCopy: el => {
    const ta = $('#bk-text', el.closest('dialog'));
    const fallback = () => { ta.focus(); ta.select(); toast('已選取文字，請按複製'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && allowed('clipboard-write')) navigator.clipboard.writeText(ta.value).then(() => { bkMark(); toast('已複製到剪貼簿'); }, fallback);
      else fallback();
    } catch (e) { fallback(); }
  },
  bkFile: el => {
    if (DL) {
      if (el.getAttribute('aria-busy') === 'true') return;                 // 平台一次只開一個確認視窗
      el.setAttribute('aria-busy', 'true');
      const done = () => { if (el.isConnected) el.removeAttribute('aria-busy'); };
      let p;
      try { p = Promise.resolve(DL.save({ filename: bkName(), data: JSON.stringify(S) })); } catch (e) { p = Promise.reject(e); }
      p.then(() => { done(); bkMark(); toast('已下載備份檔'); }, err => {
        done();
        const code = err && err.code;
        if (code === 'declined') toast('已取消，沒有下載');
        else if (code === 'rate_limited') toast('請稍等一下再按一次');
        else bkFileOff();
      });
      return;
    }
    if (!STANDALONE) return;
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
      a.download = bkName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      bkMark(); toast('已下載備份檔');
    } catch (e) { toast('無法下載，請改用複製備份文字'); }
  },
  rsApply: el => restoreApply(el),
  /* 設定 */
  setLevel: el => { S.set.level = clamp(parseInt(el.getAttribute('data-v'), 10) || 0, 0, 2); settingsChanged(el); },
  setDay: el => {
    const i = parseInt(el.getAttribute('data-i'), 10), v = el.getAttribute('data-v');
    if (i >= 0 && i <= 6) S.set.days[i] = (v === 'court' || v === 'off' || v === 'lift') ? v : 'rest';
    settingsChanged(el);
  },
  setEq: el => { const v = el.getAttribute('data-v'); S.set.eq = HY_EQ_K.indexOf(v) >= 0 ? v : 'none'; settingsChanged(el); },
  setKgs: el => { const v = +el.getAttribute('data-v'), a = S.set.kgs, i = a.indexOf(v); S.set.kgs = cleanKgs(i >= 0 ? a.filter(x => x !== v) : a.concat(v)); settingsChanged(el); },
  addKg: el => {
    const i = $('#s-kg', el.closest('dialog')), v = i ? parseFloat(i.value) : NaN;
    if (!(v >= 0.5 && v <= 100)) { toast('填 0.5 到 100 公斤'); return; }
    S.set.kgs = cleanKgs(S.set.kgs.concat(v)); settingsChanged(el); toast('已加入 ' + fmtKg(Math.round(v * 2) / 2));
  },
  tryAudio: () => { audioCtx(); speakReset(); const no = () => toast('這台裝置說不出中文語音，訓練時會用提示音'); if (!speak(VOICE_TEST, no)) no(); setTimeout(() => beep(1175, 300, 0.6), 2200); },
  sys15: el => { S.set.sys = el.getAttribute('data-v') === '15' ? 15 : 21; S.read.sys15 = true; save(); render(true); toast('計分板用 ' + S.set.sys + ' 分制，之後在設定可以改'); },
  clPat: el => { if (!CL) return; const k = el.getAttribute('data-v'); CL.cfg.pat = CALL_PATS.some(p => p.k === k) ? k : 'rand'; CL.cfg.vary = CL.cfg.pat !== 'rand'; clRenderCfg(CL); },
  setSys: el => { S.set.sys = el.getAttribute('data-v') === '15' ? 15 : 21; settingsChanged(el); },
  /* 計時器與步法點位 */
  step: el => { const f = el.getAttribute('data-f'), dd = +el.getAttribute('data-d'); if (el.closest('.caller') && CL) clStep(CL, f, dd); else if (TM) tmStep(TM, f, dd); },
  tmPreset: el => { if (!TM) return; const p = TM_PRESETS[+el.getAttribute('data-i')]; Object.assign(TM.cfg, { work: p.work, rest: p.rest, rounds: p.rounds, sets: p.sets }); tmRenderCfg(TM); },
  tmStart: () => { if (TM) { tmStart(TM); focusIn(TM.d, '#tmPauseBtn'); } },
  tmPause: () => { if (TM) tmPause(TM); },
  tmSkip: () => { if (TM && TM.eng) { TM.eng.skip(); const b = $('#tmPauseBtn', TM.d); if (b) b.textContent = '暫停'; } },
  tmBack: () => { if (TM && TM.auto) { closeSheet(TM.d); return; } if (TM) { if (TM.eng) TM.eng.stop(); wakeOff(); tmRenderCfg(TM); focusIn(TM.d, '[data-act="tmStart"]'); } },
  clToggle: el => { if (CL) clToggle(CL, +el.getAttribute('data-id')); },
  clStart: () => { if (CL) { clStart(CL); focusIn(CL.d, '#clPauseBtn'); } },
  clPause: () => { if (CL) clPause(CL); },
  clBack: () => { if (CL) { if (CL.eng) CL.eng.stop(); wakeOff(); speakStop(); clRenderCfg(CL); focusIn(CL.d, '[data-act="clStart"]'); } },
  /* 計分板 */
  sbMode: el => { S.sb.mode = el.getAttribute('data-v') === 'S' ? 'S' : 'D'; save(); sbRenderSetup(); },
  sbSys: el => { S.set.sys = el.getAttribute('data-v') === '15' ? 15 : 21; save(); sbRenderSetup(); },
  sbFirst: el => { S.sb.first = el.getAttribute('data-v') === '1' ? 1 : 0; save(); sbRenderSetup(); },
  sbStart: () => { S.sb.names = cleanNames(S.sb.names); save(); SBG = sbNew({ mode: S.sb.mode, sys: S.set.sys, first: S.sb.first }); SBT0 = Date.now(); audioCtx(); sbRender(); focusIn(SBD, '[data-act="sbPt"]'); },
  sbPt: el => {
    if (!SBG) return;
    sbPoint(SBG, el.getAttribute('data-side') === '1' ? 1 : 0);
    if (SBG.over && !SBG.endedAt) SBG.endedAt = Date.now();
    if (SBG.note) { beep(SBG.note === 'match' ? 1568 : 1175, 320, 0.5); buzz(160); } else buzz(15);
    sbRender();
  },
  sbUndo: () => { if (SBG && !SBG.saved) { sbUndo(SBG); if (!SBG.over) SBG.endedAt = 0; sbRender(); } },
  sbSwap: el => { if (SBG) { sbSwap(SBG, el.getAttribute('data-side') === '1' ? 1 : 0); sbRender(); } },
  sbNext: () => { if (SBG) { sbNextGame(SBG); sbRender(); focusIn(SBD, '[data-act="sbPt"]'); } },
  sbRest: el => openTimer({ work: el.getAttribute('data-s') === '120' ? 120 : 60, rest: 0, rounds: 1, sets: 1, prep: 0 }, '休息', true),
  sbSave: () => { sbSaveLog(); sbRender(); },
  /* 球團多半只打一局：打完這局就結束並存到紀錄 */
  sbSaveGame: () => {
    const g = SBG; if (!g || g.saved || g.over || !g.results.length) return;
    const r = g.results[g.results.length - 1];
    g.winner = g.games[0] !== g.games[1] ? (g.games[0] > g.games[1] ? 0 : 1) : (r[0] > r[1] ? 0 : 1);
    g.over = true; g.note = 'match'; g.endedAt = Date.now();
    sbSaveLog(); sbRender();
  },
  sbReset: () => { SBG = null; sbKeep(); sbRenderSetup(); focusIn(SBD, '[data-act="sbStart"]'); },
  sbAskReset: el => { if (SBG && (SBG.score[0] || SBG.score[1] || SBG.results.length) && !SBG.over && !armed(el, '再按一次，放棄這場')) return; SBG = null; sbKeep(); sbRenderSetup(); }
};
Object.assign(ACT, GAME_ACT, WO_ACT, PICK_ACT, MO_ACT, OB_ACT, SHARE_ACT, TERM_ACT, GD_ACT);

document.addEventListener('click', e => {
  const tabEl = e.target.closest('[data-tab]');
  if (tabEl) { e.preventDefault(); go(tabEl.getAttribute('data-tab')); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const name = el.getAttribute('data-act');
  if (own(ACT, name)) ACT[name](el, e);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target;
  if (el && el.getAttribute && el.getAttribute('role') === 'button' && el.hasAttribute('data-act') && el.tagName !== 'BUTTON') { e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.hasAttribute('data-ck')) {
    const sh = SHOWN, sess = sh ? getSession(sh.sid) : null, key = el.getAttribute('data-ck');
    if (!sess || !/^\d{1,2}-\d{1,2}$/.test(key)) return;
    const rec = dayRec(sh.ds, sh.sid);                    // 記在畫面上顯示的那一天、那一堂
    if (el.checked) rec.ck[key] = 1; else delete rec.ck[key];
    setDayRec(sh.ds, sh.sid, rec); save();
    const row = el.closest('.row'); if (row) row.classList.toggle('is-done', el.checked);
    const pg = progOf(sess, S.set.level, rec), bar = $('#progBar'), txt = $('#progTxt');
    if (bar) bar.style.width = (pg.total ? Math.round(pg.done / pg.total * 100) : 0) + '%';
    if (txt) txt.textContent = pg.done + ' / ' + pg.total + ' 項';
    return;
  }
  const chg = el.getAttribute('data-chg');
  if (chg === 'calf') { S.set.calf = !!el.checked; save(); render(); return; }
  if (chg === 'loud') { S.set.loud = !!el.checked; save(); if (!S.set.loud) audioLoud(false); return; }
  if (chg === 'vary') { if (CL) { CL.cfg.vary = !!el.checked; clRenderCfg(CL); } return; }
  if (chg === 'sound' || chg === 'voice') { S.set[chg] = !!el.checked; save(); if (el.checked && chg === 'sound') { audioCtx(); beep(880, 120, 0.4); } return; }
  if (chg === 'start') {
    /* 只更新資料，不重繪面板：用鍵盤逐段輸入日期時每一段都會觸發 change，重繪會打斷輸入。對齊週一等離開欄位時再顯示 */
    if (isYmd(el.value)) { S.set.start = ymd(mondayOf(parseYmd(el.value))); S.setup = true; UI.planWeek = null; save(); }
    return;
  }
  if (chg === 'rsFile') {
    const f = el.files && el.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { const ta = $('#rs-text', el.closest('dialog')); if (ta) ta.value = String(rd.result || ''); toast('已讀入備份檔，按下方按鈕還原'); };
    rd.onerror = () => toast('讀不到這個檔案');
    rd.readAsText(f);
  }
});
document.addEventListener('input', e => {
  const el = e.target, k = el.getAttribute && el.getAttribute('data-inp');
  if (!k) return;
  if (k === 'exQ') { UI.exQ = el.value; const l = $('#exList'); if (l) l.innerHTML = exListHTML(); }
  else if (k === 'kg') {
    const v = parseFloat(el.value);
    S.set.kg = (v >= 30 && v <= 200) ? v : null; if (S.set.kg) S.kgLog[todayStr()] = Math.round(v * 10) / 10; saveSoon();
    const o = $('#calcOut'); if (o) o.innerHTML = dietCalcHTML();
  } else if (k === 'sbName') {
    const side = +el.getAttribute('data-side'), p = +el.getAttribute('data-p');
    S.sb.names = cleanNames(S.sb.names);
    if ((side === 0 || side === 1) && (p === 0 || p === 1)) { S.sb.names[side][p] = String(el.value).slice(0, 12); saveSoon(); }
  } else if (k === 'test') {
    const tk = el.getAttribute('data-k'), id = el.getAttribute('data-id'), v = parseFloat(el.value);
    if (!TEST_POINTS.some(x => x.k === tk) || !TESTS.some(x => x.id === id)) return;
    if (!own(S.tests, tk) || !isObj(S.tests[tk])) S.tests[tk] = {};
    if (!isFinite(v) || v < 0 || v > 100000) delete S.tests[tk][id]; else S.tests[tk][id] = Math.round(v * 10) / 10;
    saveSoon();
  }
});

/* 另一個分頁改了資料時，同步過來，避免互相覆蓋 */
window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return;
  try { S = normalize(JSON.parse(e.newValue)); } catch (er) { return; }
  gameTick(true);
  if (!document.querySelector('dialog[open]')) render(true);
});

/* 開始日：離開欄位時才把顯示的日期對齊到週一 */
document.addEventListener('focusout', e => {
  const el = e.target;
  if (el && el.id === 's-start' && el.value !== S.set.start) el.value = S.set.start;
});

window.addEventListener('pagehide', () => mirror.flush());
let rsT = null;
window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { if (UI.tab === 'log') drawChart(); }, 150); });
/* ---------- 新版本：回到前景時檢查；下載好了就在畫面上方常駐提示，不在訓練中、沒開面板時直接換新 ---------- */
const UPD = { reg: null, at: 0, ready: false };
function updCheck(force) {
  if (!UPD.reg || (!force && Date.now() - UPD.at < 10 * 60 * 1000)) return;
  UPD.at = Date.now();
  try { UPD.reg.update().catch(() => {}); } catch (e) { /* 忽略 */ }
}
const updBusy = () => !!(WO || document.querySelector('dialog[open]'));       // 進行中的比分另外存著，重新載入不會不見
function updBar() {
  if (!UPD.ready || $('#updBar') || gdBusy()) return;       // 帶練進行中不提示，結束再說
  const b = document.createElement('div');
  b.id = 'updBar'; b.className = 'upd-bar'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>有新版本</span><button class="btn sm" type="button" data-act="reload">更新</button>';
  document.body.appendChild(b);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (UPD.ready && !updBusy()) { ACT.reload(); return; }       // 新版已經下載好、又沒在用：回到前景時直接換新
    updCheck(false);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { mirror.flush(); return; }     // 切到背景前，把還沒寫的第二份備份寫完
  if (wakeWant) wakeReq();                               // 切回來時螢幕恆亮已經被系統收回，計時中就再要一次
  if (renderedDay && renderedDay !== todayStr() && !document.querySelector('dialog[open]')) render(true);
});

function init() {
  document.documentElement.setAttribute('lang', 'zh-Hant-TW');      // 讓系統挑繁體中文的字形
  $('#brandIc').innerHTML = icon('shuttle');
  $('#setBtn').innerHTML = icon('set');
  $('#nav').innerHTML = TABS.map(t => '<button type="button" data-tab="' + t[0] + '">' + icon(t[0]) + '<span>' + t[1] + '</span></button>').join('');
  let h = '';
  try { h = (window.location.hash || '').replace('#', ''); } catch (e) { h = ''; }
  if (TABS.some(t => t[0] === h)) UI.tab = h;
  /* 網址列直接改 #log 這類分頁代碼時也切過去（站內切換用 replaceState，不會觸發這裡） */
  window.addEventListener('hashchange', () => { const k = (window.location.hash || '').replace('#', ''); if (k !== UI.tab && TABS.some(t => t[0] === k)) go(k); });
  applyTheme();
  gameTick(true);
  render();
  ckLink();
  mirrorStart(() => { gameTick(true); UI.planWeek = null; render(); toast('這台裝置上的紀錄曾被清除，已自動還原'); });
  if (STANDALONE) {
    try {
      const secure = window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (secure && 'serviceWorker' in navigator) {
        const had = !!navigator.serviceWorker.controller;            // 第一次安裝不用提示，換新版才提示
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { UPD.ready = true; updBar(); } });
        navigator.serviceWorker.register('sw.js').then(r => { UPD.reg = r; UPD.at = Date.now(); }).catch(() => {});
        /* 主畫面 App 從背景切回來不會重新檢查新版，所以自己每 30 分鐘問一次 */
        setInterval(() => updCheck(true), 30 * 60 * 1000);
      }
    } catch (e) { /* 忽略 */ }
    /* 從主畫面開啟時，請瀏覽器把這個 App 的資料列為不要自動清除（紀錄只存在這台裝置上） */
    try { if (inApp() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* 忽略 */ }
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; refreshInstall(); });
    window.addEventListener('appinstalled', () => { installEvt = null; refreshInstall(); toast('已裝到主畫面'); });
  } else {
    /* 在 Claude 的頁面檢視器裡：問平台有沒有下載功能。答案晚一點才會回來，沒有也照常使用 */
    try {
      const c = window.claude;
      if (c && typeof c.use === 'function') {
        Promise.resolve(c.use('downloads')).then(ns => {
          if (!ns || typeof ns.save !== 'function') return;
          DL = ns;
          const ta = document.querySelector('dialog[open] #bk-text');          // 備份面板剛好開著，就把按鈕補上
          const foot = ta && $('.sheet-f', ta.closest('dialog'));
          if (foot && !$('[data-act="bkFile"]', foot)) foot.insertAdjacentHTML('beforeend', BK_FILE_BTN);
        }, () => {});
      }
    } catch (e) { /* 忽略 */ }
  }
}
init();
