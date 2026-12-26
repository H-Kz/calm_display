// Offline: .dl/aquarium/final/*.f32 (from plate.js) -> assets/aquarium/*.webp
import { createRequire } from 'node:module'; import fs from 'node:fs'; const sharp = createRequire(new URL('../../../package.json', import.meta.url))('sharp');
const W = 1920, H = 1080, D = 'D:/calm-mode/.dl/aquarium/final/', O = 'D:/calm-mode/assets/aquarium/', rd = n => { const b = fs.readFileSync(D + n + '.f32'); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const top = rd('top'), amb = rd('amb'), geo = rd('geo'); let na = 0; for (let i = 3; i < amb.length; i += 4) na = Math.max(na, amb[i]);
const out = (ch, f, q, name) => { const b = Buffer.alloc(W * H * ch); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = f((y * W + x) * 4); for (let c = 0; c < ch; c++) b[((H - 1 - y) * W + x) * ch + c] = Math.max(0, Math.min(255, Math.round(255 * (ch === 1 ? v : v[c])))); } let s = sharp(b, { raw: { width: W, height: H, channels: ch } }); if (ch === 1) s = s.toColourspace('b-w'); return s.webp({ quality: q, effort: 6, smartSubsample: ch > 1 }).toFile(O + name); };
const g = x => Math.sqrt(Math.max(0, x)); // decode t*t
await out(3, i => [g(top[i]), g(top[i + 1]), g(top[i + 2])], 80, 'top.webp'); await out(3, i => [g(amb[i]), g(amb[i + 1]), g(amb[i + 2])], 78, 'amb.webp');
await out(1, i => amb[i + 3] / na, 72, 'mask.webp'); // distance as a ratio to a flat sea bed: nearly constant on sand, so 8 bits do not band there
const zp = i => { const p = i / 4, u = (p % W + .5) / W - .5, v = (Math.floor(p / W) + .5) / H - .5, a = u * 16 / 9 / 1.2, b = v / 1.2, L = Math.hypot(a, b, 1); return 2.35 / Math.max(-b / L, .055); };
{ // 12 bits in two channels, lossless: 8 bits show as steps in the light net on the rocks
  const b = Buffer.alloc(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 3, v = geo[i] > 0 && amb[i + 3] > na * .02 ? Math.round(4095 * Math.sqrt(Math.min(1, geo[i] / zp(i) / 1.15))) : 4095; b[o] = v >> 4; b[o + 1] = (v & 15) << 4; }
  await sharp(b, { raw: { width: W, height: H, channels: 3 } }).webp({ lossless: true, effort: 6 }).toFile(O + 'dist.webp'); }
for (const f of fs.readdirSync(O)) console.log(f, fs.statSync(O + f).size >> 10, 'KB');
