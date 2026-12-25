// 正交光線打距離場：輸出和 raster.cjs 一樣格式的 f_/b_ depth、id、nrm
const fs = require('fs'), path = require('path');
const D = process.argv[2], OUT = process.argv[3] || D, HH = +(process.argv[4] || 1600);
const g = JSON.parse(fs.readFileSync(path.join(D, 'grid.json')));
const { h, X0, Y0, Z0, NX, NY, NZ, parts } = g;
const G = new Float32Array(fs.readFileSync(path.join(D, 'G.f32')).buffer.slice(0));
const LAB = new Int16Array(fs.readFileSync(path.join(D, 'LAB.i16')).buffer.slice(0));
const Y1 = 1.745, YB = -0.01, S = HH / (Y1 - YB), W = Math.round(0.74 * S), XL = -0.37;
const at = (x, y, z) => {   // 三線性插值
  const fx = (x - X0) / h - 0.5, fy = (y - Y0) / h - 0.5, fz = (z - Z0) / h - 0.5;
  const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
  if (ix < 0 || iy < 0 || iz < 0 || ix >= NX - 1 || iy >= NY - 1 || iz >= NZ - 1) return 0.05;
  const tx = fx - ix, ty = fy - iy, tz = fz - iz, o = (iz * NY + iy) * NX + ix, sY = NX, sZ = NX * NY;
  const c00 = G[o] * (1 - tx) + G[o + 1] * tx, c10 = G[o + sY] * (1 - tx) + G[o + sY + 1] * tx;
  const c01 = G[o + sZ] * (1 - tx) + G[o + sZ + 1] * tx, c11 = G[o + sZ + sY] * (1 - tx) + G[o + sZ + sY + 1] * tx;
  return (c00 * (1 - ty) + c10 * ty) * (1 - tz) + (c01 * (1 - ty) + c11 * ty) * tz;
};
const labAt = (x, y, z) => { const ix = Math.floor((x - X0) / h), iy = Math.floor((y - Y0) / h), iz = Math.floor((z - Z0) / h); if (ix < 0 || iy < 0 || iz < 0 || ix >= NX || iy >= NY || iz >= NZ) return -1; return LAB[(iz * NY + iy) * NX + ix]; };
for (const v of ['f', 'b']) {
  const dir = v === 'f' ? -1 : 1, z0 = v === 'f' ? Z0 + NZ * h : Z0;
  const depth = new Float32Array(W * HH).fill(-1e9), id = new Int32Array(W * HH).fill(-1), nrm = new Float32Array(W * HH * 3);
  for (let py = 0; py < HH; py++) { const y = Y1 - (py + .5) / S;
    for (let px = 0; px < W; px++) { const xs = XL + (px + .5) / S, x = v === 'f' ? xs : -xs;
      let z = z0, prev = at(x, y, z), hit = false;
      for (let st = 0; st < 2000; st++) {
        const stp = Math.max(prev * 0.9, h * 0.35); const zn = z + dir * stp; const cur = at(x, y, zn);
        if ((zn - Z0) * (Z0 + NZ * h - zn) < 0) break;
        if (cur < 0) { let a = z, b = zn; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (at(x, y, m) < 0) b = m; else a = m; } z = b; hit = true; break; }
        z = zn; prev = cur;
      }
      if (!hit) continue;
      const k = py * W + px, e = h * 0.75;
      let nx = at(x + e, y, z) - at(x - e, y, z), ny = at(x, y + e, z) - at(x, y - e, z), nz = at(x, y, z + e) - at(x, y, z - e);
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (v === 'b') { nx = -nx; nz = -nz; }
      depth[k] = v === 'f' ? z : -z; nrm[k * 3] = nx; nrm[k * 3 + 1] = ny; nrm[k * 3 + 2] = nz;
      let L = labAt(x, y, z + dir * h * 0.6); if (L < 0) L = labAt(x, y, z - dir * h * 0.6);
      id[k] = L >= 0 ? parts[L].id : -1;
    } }
  fs.writeFileSync(path.join(OUT, v + '_depth.f32'), Buffer.from(depth.buffer));
  fs.writeFileSync(path.join(OUT, v + '_id.i32'), Buffer.from(id.buffer));
  fs.writeFileSync(path.join(OUT, v + '_nrm.f32'), Buffer.from(nrm.buffer));
  console.log(v, 'done');
}
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ W, H: HH, S, X0: XL, Y1 }));
