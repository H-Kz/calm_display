// Offline: CC0 panorama (Poly Haven "Monbachtal Riverbank") -> camera plate + hand-drawn water/flow masks.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { readHDR, plate } from '../seaside/hdr.mjs'; import { pools, rocks } from './areas.mjs';
const sharp = createRequire(new URL('../../../package.json', import.meta.url))('sharp'), D = 'D:/calm-mode/.dl/stream/', O = 'D:/calm-mode/assets/stream/', W = 1920, H = 1080;
if (!fs.existsSync(D + 'plate.f32') || process.argv[2] === 'plate') { const p = plate(readHDR(D + 'mon16.hdr'), W, H, { F: 1.25, vh: .66, yaw: .02, ss: 3 }); fs.writeFileSync(D + 'plate.f32', Buffer.from(p.buffer)); }
const b = fs.readFileSync(D + 'plate.f32'), P = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
// carved letters on the cliff: replace with neighbouring rock (no text may show on screen)
const heal = (x0, y0, w, h, dx, dy) => { const s = P.slice(); const mean = (X, Y) => { let q = [0, 0, 0], n = 0; for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i += 3) { const k = ((Y + j) * W + X + i) * 3; q[0] += s[k]; q[1] += s[k + 1]; q[2] += s[k + 2]; n++; } return q.map(v => v / n); }; const A = mean(x0, y0), B = mean(x0 + dx, y0 + dy);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = Math.min(1, Math.min(i, w - i, j, h - j) / 10), a = e * e * (3 - 2 * e), k = ((y0 + j) * W + x0 + i) * 3, q = ((y0 + dy + j) * W + x0 + dx + i) * 3; for (let c = 0; c < 3; c++) P[k + c] = s[k + c] * (1 - a) + s[q + c] * A[c] / B[c] * a; } };
for (const h of JSON.parse(fs.readFileSync(new URL('./heal.json', import.meta.url)))) heal(...h);
const c = Buffer.alloc(W * H * 3); for (let i = 0; i < P.length; i++) c[i] = Math.round(255 * Math.min(1, P[i] * 1.6 / 2) ** (1 / 2.4)); // decode 2*pow(t,2.4)
await sharp(c, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90, effort: 6, smartSubsample: true }).toFile(O + 'plate.webp');
const poly = (pts, fill, blur) => `<polygon points="${pts.map(p => p.join()).join(' ')}" fill="${fill}"${blur ? ` filter="url(#b${blur})"` : ''}/>`, defs = '<defs>' + [2, 4, 8, 30].map(n => `<filter id="b${n}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${n}"/></filter>`).join('') + '</defs>';
const svg = (body, bg) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" color-interpolation-filters="sRGB">${defs}<rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`)).removeAlpha();
// how much falling water the photograph shows (bright and colourless), slightly widened; the falls shader lets it breathe
const fw = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) { const r = P[i * 3], g = P[i * 3 + 1], b = P[i * 3 + 2], l = .3 * r + .55 * g + .15 * b, sat = (Math.max(r, g, b) - Math.min(r, g, b)) / (l + .02), q = Math.max(0, Math.min(1, (l - .025) / .10)) * Math.max(0, Math.min(1, (.62 - sat) / .3)); fw[i] = 255 * q; }
const fallW = await sharp(fw, { raw: { width: W, height: H, channels: 1 } }).blur(1.1).extract({ left: 380, top: 240, width: 920, height: 440 }).toColourspace('b-w').webp({ quality: 80, effort: 6 }).toFile(O + 'falls.webp');
// masks: r = still water surface, g = wet rock that glints, b = foot-of-fall churn
const wt = a => `rgb(${a},0,0)`;
const wet = [[[0, 400], [200, 390], [590, 440], [590, 560], [700, 600], [740, 645], [440, 690], [0, 800]], [[400, 350], [850, 345], [885, 440], [930, 540], [1080, 545], [900, 610], [720, 560], [600, 500], [420, 380]], [[1000, 300], [1290, 290], [1420, 560], [1240, 530], [1230, 430], [1190, 330]]];
const foot = [[950, 518, 60, 16], [1165, 526, 95, 18], [790, 632, 75, 20], [655, 488, 45, 10], [950, 446, 55, 8]];
await svg(`<g style="mix-blend-mode:screen">${pools.map(p => poly(p, wt(255), 8)).join('')}</g>` + rocks.map(p => poly(p, wt(0), 2)).join('') + wet.map(p => `<g style="mix-blend-mode:screen">${poly(p, 'rgb(0,255,0)', 8)}</g>`).join('') + foot.map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="rgb(0,0,255)" filter="url(#b8)" style="mix-blend-mode:screen"/>`).join(''), 'black').resize(960, 540).webp({ quality: 88, effort: 6, smartSubsample: true }).toFile(O + 'mask.webp');
for (const f of fs.readdirSync(O)) console.log(f, fs.statSync(O + f).size >> 10, 'KB');
