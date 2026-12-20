const { solve } = require('./pose.cjs'); const { render, savePNG } = require('./render.cjs');
const G = solve({});
const imgs = [[0,0],[1,0],[0,1],[1,1]].map(([a,b],i)=>{const img=render({ G, cam: { target: [0, 0.85, 0], yaw: 30, pitch: 8, dist: 4.2, fov: 30 }, W: 300, H: 450, ss: 2, noShadow:a, noAO:b }); savePNG(img,300,450,'d'+i+'.png');});
