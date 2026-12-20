const { solve } = require('./pose.cjs'); const { render, savePNG } = require('./render.cjs');
const poses = {
  rest: {},
  squat: { root: { pos: [0, 0.52, -0.12], pitch: 18 }, spine: { flex: 22 }, neck: { flex: -25 },
    leg: { L: { ik: [0.11, 0.075, 0.0], pole: [0.25, 0, 1], foot: { yaw: 8 } }, R: { ik: [-0.11, 0.075, 0.0], pole: [-0.25, 0, 1], foot: { yaw: -8 } } },
    arm: { L: { sh: [80, 5, 0], el: 20 }, R: { sh: [80, 5, 0], el: 20 } } }
};
const t0 = Date.now();
for (const [nm, p] of Object.entries(poses)) {
  const G = solve(p);
  for (const yaw of [30, 90]) {
    const img = render({ G, cam: { target: [0, 0.85, 0], yaw, pitch: 8, dist: 4.2, fov: 30 }, W: 360, H: 450, ss: 2, hi: { quad: 1, gmax: 0.5 } });
    savePNG(img, 360, 450, `out_${nm}_${yaw}.png`);
  }
}
console.log('ms', Date.now() - t0);
