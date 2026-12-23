/* ---------- 術語說明：畫面上第一次出現的術語加虛線，點一下看解釋 ---------- */
const TERMS = {
  '場外': '不在球場、一個人就能做的訓練，例如步法、肌力、球感，在家或公園都可以。',
  '基準週': '每 4 週一輪的第 1 週，照表上的份量練。',
  '加量週': '每 4 週一輪的第 2 週，計時的項目多一成，算組數的項目有一半多做一組。',
  '高峰週': '每 4 週一輪的第 3 週，這一期最重的一週。',
  '減量週': '每 4 週一輪的第 4 週，時間和組數減少約四成、強度不變，讓身體恢復，並安排檢測。',
  '基礎期': '12 週計畫的第 1–4 週：把動作做對，建立體能的底。',
  '強化期': '12 週計畫的第 5–8 週：提高速度和力量，把球路串成進攻組合。',
  '實戰期': '12 週計畫的第 9–12 週：把練到的東西變成比賽裡用得出來的能力。',
  '維持期': '12 週計畫走完之後，用實戰期的課表四週一輪繼續練，直到你重新開始下一輪。',
  '餘力': '一組做完後，覺得還能再做幾下。「餘力 2」就是再做 2 下才會做不動。增肌的組大多停在餘力 1–3。',
  '有效組': '夠重、做到接近力竭（餘力 0–3 下）的組才算，熱身組不算。增肌看的是每個肌群每週累積幾個有效組。',
  '自覺強度': '用 1–10 分記這堂課有多累：3–4 輕鬆可以聊天，5–6 有點喘但能持續，7–8 只能講短句，9–10 接近極限。',
  '多球': '一個人連續餵球、另一個人連續打，用來大量重複同一種球路。',
  '啟動步': '對手擊球的瞬間做一個小跳步，讓兩腳先準備好，往任何方向都能馬上出發。'
};
const TERM_RE = new RegExp('(' + Object.keys(TERMS).join('|') + ')');
const TERM_SKIP = 'button, a, input, textarea, select, label, svg, h1, h2, h3, .term, .tbl thead, [contenteditable]';
function markTerms(root) {
  const seen = {}, walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.nodeValue && TERM_RE.test(n.nodeValue) && !(n.parentElement && n.parentElement.closest(TERM_SKIP)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
  });
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) hits.push(n);
  hits.forEach(n => {
    let node = n;
    for (;;) {
      const m = Object.keys(TERMS).map(k => [k, node.nodeValue.indexOf(k)]).filter(x => x[1] >= 0 && !seen[x[0]]).sort((a, b) => a[1] - b[1])[0];
      if (!m) break;
      seen[m[0]] = 1;
      const after = node.splitText(m[1]), rest = after.splitText(m[0].length), b = document.createElement('button');
      b.type = 'button'; b.className = 'term'; b.setAttribute('data-act', 'term'); b.setAttribute('data-k', m[0]);
      b.setAttribute('aria-label', m[0] + '，點一下看說明'); b.textContent = m[0];
      after.parentNode.replaceChild(b, after);
      node = rest;
    }
  });
}
const TERM_ACT = {
  term: el => {
    const k = el.getAttribute('data-k');
    if (!own(TERMS, k)) return;
    openSheet({ title: k, cls: 'sm', body: '<p>' + esc(TERMS[k]) + '</p>', foot: '<button class="btn block" type="button" data-act="close">知道了</button>' });
  }
};
