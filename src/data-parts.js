/* ============================================================
   暖身和收操拆成的小動作。一個項目裡有好幾個動作，這裡一個一個列出來：
     id  示範影片的代碼（在 MO3D 裡；還沒有影片的先只顯示文字）
     n   名稱    d  怎麼做（內容只用動作說明裡已經有的動作）
     lr  1：左右兩邊各做一次
   動作庫的說明頁用它切換示範，語音帶練用它一個一個帶
   ============================================================ */
const PARTS = {
  wu_joint: [
    { id: 'mv_ankle', n: '腳踝繞圈', d: '腳尖點地，腳踝慢慢繞圈', lr: 1 },
    { id: 'mv_knee', n: '膝蓋繞圈', d: '雙手扶膝，膝蓋一起慢慢繞圈' },
    { id: 'mv_hip', n: '髖部繞圈', d: '抬起膝蓋，從前面往外打開再放下', lr: 1 },
    { id: 'mv_waist', n: '腰部繞圈', d: '雙手叉腰，腰慢慢繞圈' },
    { id: 'wu_joint', n: '手臂繞大圈', d: '手臂伸直，慢慢繞大圈' },
    { id: 'mv_elbow', n: '手肘和手腕繞圈', d: '手肘彎著，前臂和手腕一起繞圈' }
  ],
  wu_dynamic: [
    { id: 'wu_dynamic', n: '弓箭步轉體', d: '弓箭步往前，上身轉向前腳那側' },
    { id: 'mv_leg_fb', n: '腿前後擺', d: '站穩，一腳放鬆前後擺', lr: 1 },
    { id: 'mv_leg_lr', n: '腿左右擺', d: '面向牆站穩，一腳在身體前面左右擺', lr: 1 },
    { id: 'mv_knee_hug', n: '抱膝走', d: '每走一步，雙手把膝蓋抱向胸口' },
    { id: 'mv_butt_kick', n: '後踢臀', d: '小跑步，腳跟往後踢向臀部' },
    { id: 'mv_inchworm', n: '毛毛蟲走', d: '彎腰手撐地，手往前走到平板，再把腳走回來' }
  ],
  wu_activate: [
    { id: 'mv_fast_feet', n: '小碎步', d: '前腳掌著地，原地快速小碎步' },
    { id: 'mv_shuffle', n: '側併步', d: '壓低重心往側邊併步，兩腳不要交叉' },
    { id: 'mv_cross', n: '交叉步', d: '往側邊移動，後腳一前一後交叉' },
    { id: 'wu_activate', n: '高抬腿', d: '手腳快速交替，膝蓋抬高' },
    { id: 'mv_sprint', n: '短距離加速', d: '從準備姿勢往前加速跑幾步' }
  ],
  wu_shadow: [
    { id: 'wu_shadow', n: '高遠球', d: '轉身側對，在最高點揮拍' },
    { id: 'tc_smash_block', n: '殺球', d: '在身體前方最高點往下揮' },
    { id: 'mv_drive', n: '平抽', d: '拍子舉在胸前，短而快往前揮' },
    { id: 'mv_lift', n: '挑球', d: '跨步，拍子由下往上揮' },
    { id: 'mv_net', n: '放網', d: '跨步，拍面朝上輕輕往前托' }
  ],
  cl_lower: [
    { id: 'mv_calf', n: '小腿，膝蓋伸直', d: '後腳膝蓋伸直，腳跟踩地', lr: 1 },
    { id: 'mv_soleus', n: '小腿，膝蓋微彎', d: '後腳膝蓋微彎，腳跟踩地', lr: 1 },
    { id: 'mv_ham', n: '大腿後側', d: '一腳往前伸直，身體前傾', lr: 1 },
    { id: 'mv_quad', n: '大腿前側', d: '站穩，一手把腳跟拉向臀部', lr: 1 },
    { id: 'mv_hip_flexor', n: '髖屈肌', d: '單膝跪地，骨盆往前推', lr: 1 },
    { id: 'mv_glute', n: '臀部', d: '仰躺，腳踝放在另一腳大腿上，抱向胸口', lr: 1 }
  ],
  cl_upper: [
    { id: 'mv_chest', n: '胸口', d: '前臂靠牆，身體往前轉開', lr: 1 },
    { id: 'mv_shoulder', n: '肩膀後側', d: '手臂橫過胸前，另一手往身體壓', lr: 1 },
    { id: 'mv_triceps', n: '上臂後側', d: '手肘舉過頭，另一手輕輕往下壓', lr: 1 },
    { id: 'mv_wrist_up', n: '前臂，掌心朝上', d: '手臂伸直，另一手把手指往身體方向帶', lr: 1 },
    { id: 'mv_wrist_dn', n: '前臂，掌心朝下', d: '手臂伸直，另一手把手背往身體方向帶', lr: 1 }
  ],
  cl_back: [
    { id: 'mv_catcow', n: '貓牛式', d: '四足跪姿，背往上拱，再往下凹，配合呼吸' },
    { id: 'mv_child', n: '嬰兒式', d: '臀部坐向腳跟，手往前伸，放鬆' },
    { id: 'mv_twist', n: '仰躺扭轉', d: '仰躺，膝蓋倒向一側，肩膀貼地', lr: 1 }
  ],
  cl_roll: [
    { id: 'cl_roll', n: '小腿', d: '滾筒放小腿下，前後慢慢滾', lr: 1 },
    { id: 'mv_roll_quad', n: '大腿前側', d: '趴著，滾筒放大腿前側', lr: 1 },
    { id: 'mv_roll_side', n: '大腿外側', d: '側躺，滾筒放大腿外側', lr: 1 },
    { id: 'mv_roll_glute', n: '臀部', d: '坐在滾筒上，重心偏向一側', lr: 1 },
    { id: 'mv_roll_back', n: '上背', d: '仰躺，滾筒放上背，抬起臀部前後滾' }
  ]
};
const PART_IDS = Object.keys(PARTS).reduce((a, k) => a.concat(PARTS[k].map(p => p.id)), []);
function validateParts() {
  const e = [];
  Object.keys(PARTS).forEach(k => {
    if (!EX[k]) e.push('PARTS ' + k + ' 不是動作庫裡的動作');
    PARTS[k].forEach(p => { if (!/^[a-z0-9_]+$/.test(p.id) || !p.n || !p.d) e.push('PARTS ' + k + ' 資料不完整：' + p.id); });
  });
  if (new Set(PART_IDS).size !== PART_IDS.length) e.push('PARTS 有重複的代碼');
  return e;
}
