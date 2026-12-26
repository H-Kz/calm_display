// Offline tool: Radiance .hdr reader + camera reprojection. node only, not bundled.
import fs from 'node:fs';
export function readHDR(file) {
  const b = fs.readFileSync(file); let p = 0; const line = () => { let s = p; while (b[p] !== 10) p++; return b.toString('latin1', s, p++); };
  let l; do l = line(); while (l !== ''); const m = line().match(/-Y (\d+) \+X (\d+)/), h = +m[1], w = +m[2], d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) { p += 4; for (let c = 0; c < 4; c++) { let x = 0; while (x < w) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; for (; n--; x++) d[(y * w + x) * 4 + c] = v; } else for (; n--; x++) d[(y * w + x) * 4 + c] = b[p++]; } } }
  const px = (x, y, o) => { x = ((x % w) + w) % w; y = Math.max(0, Math.min(h - 1, y)); const i = (y * w + x) * 4, e = 2 ** (d[i + 3] - 136); o[0] = d[i] * e; o[1] = d[i + 1] * e; o[2] = d[i + 2] * e; };
  const q = [0, 0, 0]; const sample = (dx, dy, dz) => { // direction, y up
    const L = Math.hypot(dx, dy, dz), fx = (Math.atan2(dx, dz) / (2 * Math.PI) + .5) * w - .5, fy = Math.acos(dy / L) / Math.PI * h - .5, x = Math.floor(fx), y = Math.floor(fy), a = fx - x, c = fy - y, o = [0, 0, 0];
    for (const [i, j, k] of [[0, 0, (1 - a) * (1 - c)], [1, 0, a * (1 - c)], [0, 1, (1 - a) * c], [1, 1, a * c]]) { px(x + i, y + j, q); o[0] += q[0] * k; o[1] += q[1] * k; o[2] += q[2] * k; } return o; };
  return { w, h, sample };
}
// perspective plate: u,v 0..1 (v up); horizon at vh; F = focal length in screen heights; yaw in rad. ss x ss supersampling. Returns linear Float32 rgb, top row first
export function plate(hdr, W, H, { F, vh, yaw, aspect = 16 / 9, ss = 2, vScale = 1 }) {
  const o = new Float32Array(W * H * 3), cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
    const X = ((x + (i + .5) / ss) / W - .5) * aspect / F, Y = (1 - (y + (j + .5) / ss) / H * vScale - vh) / F, s = hdr.sample(X * cy + sy, Y, cy - X * sy); r += s[0]; g += s[1]; b += s[2]; }
    const k = (y * W + x) * 3, n = ss * ss; o[k] = r / n; o[k + 1] = g / n; o[k + 2] = b / n; }
  return o;
}
