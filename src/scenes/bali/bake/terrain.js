// The valley as a smooth height H0 and the same slope cut into level paddies along its contour lines.
import { vn, fb, ss, hsh } from '../../alps/track.js';
export { vn, fb, ss, hsh };
export const STEP = 1.32, CAM = 36, HZ = .66, TW = 1.1;
export const H0 = (x, z) => { const c = 12 * Math.sin(z / 62 + .6), w = 34 + z * .16, d = (x - c) / w, side = 17 * (1 - Math.exp(-d * d * 1.25)) * ss(4, 80, z);
  return 5 + 25 * ss(84, -14, z) + 17 * ss(84, 262, z) + side * (1 - .45 * ss(120, 260, z)) + 9 * fb(x / 52 + 2.2, z / 52 + .7, 2) * ss(-10, 34, z) + 1.5 * fb(x / 19, z / 19, 2) + 12 * ss(255, 420, z); };
export const wild = (x, z) => ss(29.5, 31, H0(x, z) + 4 * (vn(x / 14, z / 14) - .5)) + ss(238, 250, z + 22 * (vn(x / 21 + 7, 1.5) - .5)); // forest edge
export function cell(x, z) { const h = H0(x, z), e = .25, gx = (H0(x + e, z) - H0(x - e, z)) / (2 * e), gz = (H0(x, z + e) - H0(x, z - e)) / (2 * e), g = Math.hypot(gx, gz) + .02, s = h / STEP, k = Math.floor(s), f = s - k, dOut = f * STEP / g, dIn = (1 - f) * STEP / g;
  const R = Math.hypot(x, z - 105), L = 26 + 20 * hsh(k, 91), a = (Math.atan2(x, z - 105) + 3.1416) * Math.max(R, 8) / 1, n = Math.max(2, Math.round(6.283 * 62 / L)), u = (Math.atan2(x, z - 105) / 6.2832 + .5) * n + hsh(k, 17), i = Math.floor(u), dC = Math.min(u - i, i + 1 - u) * 6.2832 * Math.max(R, 6) / n;
  const wd = 1.45 * STEP / g; return { h, k, dOut, dIn, dC, id: hsh(k * 31 + 7, (i % n) * 57 + 3), g }; }
export const BW = .54, BH = .30, WALL = .36;
export function T(x, z, o) { const c = cell(x, z), w = wild(x, z); const base = c.k * STEP; let y = base; const wob = .10 * (vn(x * 1.7, z * 1.7) - .5) + .05 * (vn(x * 5, z * 5) - .5), jag = .24 * (vn(x / 1.3, z / 1.3) - .5); const b = Math.max(ss(BW + .30 + jag, BW - .06 + jag, c.dOut), ss(.52 + jag, .22 + jag, c.dC)) * (BH + wob); const wl = ss(WALL + jag * .6, 0, c.dIn); y = Math.max(base + b, base + wl * (STEP + BH + wob)); const wet = w < .02 && b < .03 && wl < .03 ? 1 : 0;
  if (w > 0) y += (c.h + .6 - y) * Math.min(1, w); if (o) { o.wet = wet; o.id = c.id; o.w = w; o.base = base; } return y; }
