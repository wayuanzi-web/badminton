const { solve } = require('./pose.cjs'); const { render, savePNG } = require('./render.cjs');
const pose = JSON.parse(process.argv[2]); const cams = JSON.parse(process.argv[3]); const out = process.argv[4] || 'z.png';
const G = solve(pose); const fs=require('fs');
const files = cams.map((c, i) => { const img = render({ G, cam: c, W: c.W || 360, H: c.H || 450, ss: 2, hi: c.hi || {} }); const f = 'zz' + i + '.png'; savePNG(img, c.W || 360, c.H || 450, f); return f; });
require('child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.length > 1 ? 'hstack=' + files.length : 'null', out]);
