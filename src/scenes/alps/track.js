// Shared by the bake and the app: line of the railway in metres (x right, z away from the viewer, y above the lake).
export const TRACK_Y = 17;
export const trackZ = x => 216 - .0012 * (x + 40) * (x + 40);
// table of x by arc length, 1 m apart, for x = -230 .. 230
export function trackTable() { const X = [-230]; let x = -230; while (x < 230) { const d = -.0024 * (x + 40); x += 1 / Math.sqrt(1 + d * d); X.push(x); } return X; }
// meadow height, the same function as in the bake (the cows walk on it)
export const hsh = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hsh(i, j) * (1 - u) + hsh(i + 1, j) * u) * (1 - v) + (hsh(i, j + 1) * (1 - u) + hsh(i + 1, j + 1) * u) * v; };
export const fb = (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * (vn(x, y) - .5) * 2; const t = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6 + 7.3; x = t; a *= .5; } return s; };
export const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const ground = (x, z) => { const zt = trackZ(x), s = z - zt; let h = 6.5 + 21 * Math.exp(-Math.max(0, z - 14) / 66) + 2.6 * fb(x / 62 + 3, z / 62, 3) * ss(30, 90, z) + 5 * ss(25, 95, x) * ss(200, 60, z) + 4.5 * ss(-15, -80, x) * ss(210, 90, z) + .5 * fb(x / 11, z / 11, 3) + .12 * fb(x / 2.1, z / 2.1, 3);
    const ex = (x - 2) / 52, ez = (z - 224) / 62, d = Math.hypot(ex, ez) + .13 * fb(x / 22, z / 22, 3); h -= 26 * ss(1.12, .55, d); // inlet of the lake
    const w = ss(1.25, 1.0, Math.abs(ex)); const bench = ss(24, 3.4, Math.abs(s)) * (1 - ss(1.22, .98, d) * w); h += (TRACK_Y - 1.0 - h) * bench; h -= ss(6, 36, s) * 24; return h; };
