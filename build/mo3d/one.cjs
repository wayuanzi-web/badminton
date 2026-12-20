// node one.cjs id key '[cams]' out
const acts = Object.assign({}, require('./acts1.cjs'), fs_try('./acts2.cjs'), fs_try('./acts3.cjs'), fs_try('./acts4.cjs'));
function fs_try(p) { try { return require(p); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; return {}; } }
const { frameScene } = require('./anim.cjs'); const { render, savePNG } = require('./render.cjs'); const { solve } = require('./pose.cjs');
const a = acts[process.argv[2]]; const key = process.argv[3]; const cams = JSON.parse(process.argv[4]); const out = process.argv[5] || 'z.png';
let G, props;
if (isNaN(+key)) { const pose = a.keys[key]; G = solve(pose); props = a.props ? a.props(G, pose, 0, {}).flat().filter(Boolean) : []; }
else { const s = frameScene(a, +key); G = s.G; props = s.props; }
const files = cams.map((c, i) => { const img = render({ G, props, cam: c, W: 360, H: 450, ss: 2, hi: a.hi || {} }); const f = '/tmp/o' + process.pid + '_' + i + '.png'; savePNG(img, 360, 450, f); return f; });
require('child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.length > 1 ? 'hstack=' + files.length : 'null', out]);
