// Offline: .dl/snow/final/*.f32 (from plate.js) -> assets/snow/*.webp
import { createRequire } from 'node:module'; import fs from 'node:fs'; const sharp = createRequire(new URL('../../../package.json', import.meta.url))('sharp');
const W = 1920, H = 1080, D = 'D:/calm-mode/.dl/snow/final/', O = 'D:/calm-mode/assets/snow/', rd = n => { const b = fs.readFileSync(D + n + '.f32'); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const moon = rd('moon'), sky = rd('sky'), geo = rd('geo'), N = 1; let na = 0; for (let i = 3; i < sky.length; i += 4) na = Math.max(na, sky[i]);
const g = (f, o = {}) => { const b = Buffer.alloc(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[(H - 1 - y) * W + x] = Math.max(0, Math.min(255, Math.round(255 * f((y * W + x) * 4)))); return sharp(b, { raw: { width: W, height: H, channels: 1 } }).toColourspace('b-w').webp({ quality: 78, effort: 6, ...o }); };
const l = (a, i) => a[i] * .3 + a[i + 1] * .5 + a[i + 2] * .2;
await g(i => Math.sqrt(l(moon, i) / 1.6)).toFile(O + 'moon.webp'); await g(i => Math.sqrt(l(sky, i) / 1.6)).toFile(O + 'sky.webp');
await g(i => sky[i + 3] / na, { quality: 75 }).toFile(O + 'mask.webp');
await g(i => geo[i] > 0 ? Math.log2(1 + geo[i]) / 7 : 1, { quality: 90 }).resize(1280, 720, { kernel: 'nearest' }).toFile(O + 'dist.webp');
for (const f of fs.readdirSync(O)) console.log(f, fs.statSync(O + f).size >> 10, 'KB');
