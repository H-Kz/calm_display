// Offline: builds assets/seaside/* from CC0 sources in .dl/seaside. Run: node src/scenes/seaside/make.mjs
import { createRequire } from 'node:module'; import { readHDR, plate } from './hdr.mjs'; import fs from 'node:fs';
const sharp = createRequire(new URL('../../../package.json', import.meta.url))('sharp'), D = 'D:/calm-mode/.dl/seaside/', O = 'D:/calm-mode/assets/seaside/';
const W = 2048, H = 680; // sky: v .424 .. 1, slightly wider than the screen for the drift
const p = plate(readHDR(D + 'sky16k.hdr'), W, H, { F: 1.15, vh: .42, yaw: .85, aspect: 16 / 9 * 1.066, ss: 3, vScale: .576 }), b = Buffer.alloc(W * H * 3);
for (let i = 0; i < p.length; i++) b[i] = Math.round(255 * Math.min(1, p[i] * .12 / 2) ** (1 / 2.4)); // decode: 2*pow(t,2.4)
await sharp(b, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 95, effort: 6, smartSubsample: true }).toFile(O + 'sky.webp');
await sharp(D + 'damp_beach_sand/Diffuse.jpg').resize(1024, 1024).webp({ quality: 74, effort: 6 }).toFile(O + 'sand.webp');
await sharp(D + 'damp_beach_sand/nor_gl.jpg').resize(512, 512).webp({ quality: 80, effort: 6 }).toFile(O + 'sand_n.webp');
for (const f of fs.readdirSync(O)) console.log(f, fs.statSync(O + f).size >> 10, 'KB');
