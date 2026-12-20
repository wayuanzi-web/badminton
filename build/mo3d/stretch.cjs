const fs=require('fs');const { solve } = require('./pose.cjs'); const { skin } = require('./render.cjs');
const C='cache';const POS=new Float32Array(fs.readFileSync(C+'/pos.f32').buffer.slice(0));const I=new Uint32Array(fs.readFileSync(C+'/idx.u32').buffer.slice(0));const PID=new Int32Array(fs.readFileSync(C+'/pid.i32').buffer.slice(0));const PN=require('./cache/parts.json').names;
module.exports=function(pose){const {P}=skin(solve(pose));const h={};
for(let t=0;t<I.length;t+=3){let mr=0;for(const [a,b] of [[I[t],I[t+1]],[I[t+1],I[t+2]],[I[t],I[t+2]]]){const r=Math.hypot(POS[a*3]-POS[b*3],POS[a*3+1]-POS[b*3+1],POS[a*3+2]-POS[b*3+2]);const p=Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);if(p-r>0.03)mr=1}
if(mr){const n=PN[PID[I[t]]];h[n]=(h[n]||0)+1}}
return Object.entries(h).sort((a,b)=>b[1]-a[1]).slice(0,25)};
if(require.main===module){console.log(module.exports({ root: { pos: [0, 0.52, -0.12], pitch: 18 }, spine: { flex: 22 }, neck: { flex: -25 },
    leg: { L: { ik: [0.11, 0.075, 0.0], pole: [0.25, 0, 1], foot: { yaw: 8 } }, R: { ik: [-0.11, 0.075, 0.0], pole: [-0.25, 0, 1], foot: { yaw: -8 } } },
    arm: { L: { sh: [80, 5, 0], el: 20 }, R: { sh: [80, 5, 0], el: 20 } } }))}
