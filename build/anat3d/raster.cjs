// 讀 BodyParts3D 模型，用正交投影把正面、背面畫成 z-buffer：每個像素存深度、法向量、部位編號
// node raster.cjs <model dir> <out dir> <H>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const dir = process.argv[2], out = process.argv[3], H = +process.argv[4] || 1600;
const atlas = JSON.parse(fs.readFileSync(path.join(dir, 'atlas.json'), 'utf8'));
const chunks = atlas.chunks.map(c => zlib.gunzipSync(fs.readFileSync(path.join(dir, c.gzip))));
const pre = process.argv[5] || '';
const sel = JSON.parse(fs.readFileSync(path.join(out, pre + 'select.json'), 'utf8'));   // [{i: part index, clip: optional}]
const parts = atlas.parts;
// 範圍：腳底 y=0 到頭頂 1.73；左右 ±0.36
const Y0 = -0.01, Y1 = 1.745, X0 = -0.37, X1 = 0.37;
const S = H / (Y1 - Y0), W = Math.round((X1 - X0) * S);
for (const view of ['f', 'b']) {
  const depth = new Float32Array(W * H).fill(-1e9), id = new Int32Array(W * H).fill(-1);
  const nrm = new Float32Array(W * H * 3);
  for (const s of sel) {
    const p = parts[s.i], buf = chunks[p.chunk];
    const pos = new Float32Array(buf.buffer, buf.byteOffset + p.positions, p.vertexCount * 3);
    const nb = new Int16Array(buf.buffer.slice(buf.byteOffset + p.normals, buf.byteOffset + p.normals + p.vertexCount * 6));
    const idx = new Uint32Array(buf.buffer.slice(buf.byteOffset + p.indices, buf.byteOffset + p.indices + p.indexCount * 4));
    const sx = new Float32Array(p.vertexCount), sy = new Float32Array(p.vertexCount), sz = new Float32Array(p.vertexCount);
    for (let v = 0; v < p.vertexCount; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2] + (s.dz || 0);
      sx[v] = ((view === 'f' ? x : -x) - X0) * S; sy[v] = (Y1 - y) * S; sz[v] = view === 'f' ? z : -z;
    }
    const inPoly = (x, y, pl) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const a = pl[i], b = pl[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const keep = (s.clip || s.poly) ? new Uint8Array(p.vertexCount) : null;
    if (keep) for (let v = 0; v < p.vertexCount; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      let ok = s.clip ? s.clip.some(r => y >= r[1] && y <= r[3] && Math.abs(x) >= r[0] && Math.abs(x) <= r[2]) : inPoly(Math.abs(x), y, s.poly);
      if (s.zs && z * s.zs < (s.zmin || 0.015)) ok = false;
      keep[v] = ok ? 1 : 0;
    }
    const pid = s.id != null ? s.id : s.i;
    for (let t = 0; t < p.indexCount; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (keep && (s.strict ? !(keep[a] && keep[b] && keep[c]) : !(keep[a] || keep[b] || keep[c]))) continue;
      const ax = sx[a], ay = sy[a], bx = sx[b], by = sy[b], cx = sx[c], cy = sy[c];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-9) continue;
      const minx = Math.max(0, Math.floor(Math.min(ax, bx, cx))), maxx = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const miny = Math.max(0, Math.floor(Math.min(ay, by, cy))), maxy = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let py = miny; py <= maxy; py++) for (let px = minx; px <= maxx; px++) {
        const qx = px + .5, qy = py + .5;
        const w0 = ((bx - qx) * (cy - qy) - (by - qy) * (cx - qx)) / area, w1 = ((cx - qx) * (ay - qy) - (cy - qy) * (ax - qx)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c], k = py * W + px;
        if (z <= depth[k]) continue;
        depth[k] = z; id[k] = pid;
        let nx = (w0 * nb[a * 3] + w1 * nb[b * 3] + w2 * nb[c * 3]) / 32767, ny = (w0 * nb[a * 3 + 1] + w1 * nb[b * 3 + 1] + w2 * nb[c * 3 + 1]) / 32767, nz = (w0 * nb[a * 3 + 2] + w1 * nb[b * 3 + 2] + w2 * nb[c * 3 + 2]) / 32767;
        if (view === 'b') { nx = -nx; nz = -nz; }
        nrm[k * 3] = nx; nrm[k * 3 + 1] = ny; nrm[k * 3 + 2] = nz;
      }
    }
  }
  fs.writeFileSync(path.join(out, pre + view + '_depth.f32'), Buffer.from(depth.buffer));
  fs.writeFileSync(path.join(out, pre + view + '_id.i32'), Buffer.from(id.buffer));
  fs.writeFileSync(path.join(out, pre + view + '_nrm.f32'), Buffer.from(nrm.buffer));
}
fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ W, H, S, X0, Y1 }));
console.log('ok', W, H);
