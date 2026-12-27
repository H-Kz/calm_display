// Shapes of the falling water (traced on the plate, 1920x1080, y down) and everything that rides the current on the cpu.
import * as THREE from 'three';
// ribs: [left x, left y, right x, right y] from lip to foot; v0 = px/s at the lip, g = px/s2 (1 m is about 130 px back there, 200 px at the cascade)
const FALLS = [
  { k: 1, v0: 190, g: 80, s: .7, r: [[996, 262, 1048, 262], [992, 276, 1046, 276], [988, 290, 1042, 290]] },
  { k: 0, v0: 70, g: 1230, s: 1, r: [[884, 294, 992, 292], [896, 312, 996, 310], [903, 350, 1002, 350], [906, 400, 1006, 400], [905, 451, 1008, 449]] },
  { k: 0, v0: 110, g: 1200, s: .8, r: [[902, 449, 1010, 448], [905, 468, 1010, 468], [908, 492, 1012, 492], [910, 517, 1014, 517]] },
  { k: 1, v0: 150, g: 260, s: .8, r: [[1132, 298, 1196, 298], [1142, 318, 1186, 318], [1146, 342, 1184, 342], [1140, 369, 1192, 367]] },
  { k: 0, v0: 90, g: 1200, s: 1, r: [[1128, 364, 1196, 362], [1130, 384, 1212, 382], [1130, 412, 1226, 410], [1128, 446, 1234, 444]] },
  { k: 0, v0: 150, g: 1150, s: 1, r: [[1072, 446, 1226, 440], [1074, 464, 1238, 460], [1072, 492, 1250, 488], [1070, 527, 1258, 525]] },
  { k: 0, v0: 90, g: 1300, s: .8, r: [[442, 314, 466, 316], [432, 328, 468, 330], [420, 354, 470, 354]] },
  { k: 0, v0: 80, g: 1300, s: .8, r: [[652, 303, 682, 301], [654, 322, 688, 322], [650, 349, 694, 349]] },
  { k: 1, v0: 170, g: 120, s: .7, r: [[646, 344, 702, 344], [654, 366, 728, 364], [674, 388, 738, 386], [684, 404, 744, 402]] },
  { k: 0, v0: 90, g: 1300, s: .9, r: [[636, 352, 654, 356], [642, 378, 662, 378], [648, 420, 672, 420]] },
  { k: 0, v0: 100, g: 1300, s: 1, r: [[634, 416, 666, 416], [635, 440, 675, 438], [634, 490, 686, 490]] },
  { k: 0, v0: 40, g: 1300, s: .7, r: [[688, 402, 716, 402], [688, 440, 716, 440], [688, 482, 716, 482]] },
  { k: 0, v0: 40, g: 1300, s: .7, r: [[754, 402, 796, 402], [754, 440, 796, 440], [752, 484, 798, 484]] },
  { k: 0, v0: 190, g: 1100, s: 1, r: [[588, 449, 600, 447], [591, 470, 612, 468], [594, 494, 624, 490]] },
  { k: 1, v0: 230, g: 230, s: 1, r: [[606, 500, 624, 480], [650, 512, 688, 482], [690, 542, 738, 498], [702, 566, 778, 526], [712, 594, 822, 560], [724, 622, 868, 588], [738, 652, 884, 620]] },
  { k: 1, v0: 200, g: 150, s: .45, r: [[762, 486, 802, 484], [776, 512, 822, 504], [796, 540, 852, 526]] },
  { k: 0, v0: 40, g: 1300, s: .7, r: [[572, 476, 594, 476], [572, 500, 592, 500], [572, 530, 590, 530]] },
  { k: 0, v0: 30, g: 1300, s: .6, r: [[402, 544, 432, 544], [402, 580, 432, 580], [402, 620, 432, 620]] },
];
export const FEET = [[955, 449, 84], [1165, 443, 90], [960, 514, 84], [1165, 526, 150], [660, 488, 44], [606, 492, 24], [800, 626, 110]]; // where drops jump: x, y, width
export function fallGeometry() {
  const P = [], A = [], B = [], I = [], M = 10, NV = 26, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  FALLS.forEach((f, id) => { const n = f.r.length - 1, at = q => { const i = Math.min(n - 1, Math.floor(q)), g = j => f.r[Math.max(0, Math.min(n, j))]; return [0, 1, 2, 3].map(k => cr(g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k], q - i)); }; const b = P.length / 3; let len = 0, L = null;
    for (let j = 0; j <= NV; j++) { const r = at(j / NV * n), c = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; if (L) len += Math.hypot(c[0] - L[0], c[1] - L[1]); L = c; const tau = (-f.v0 + Math.sqrt(f.v0 * f.v0 + 2 * f.g * len)) / f.g, wd = Math.hypot(f.r[n][2] - f.r[n][0], f.r[n][3] - f.r[n][1]);
      for (let i = 0; i <= M; i++) { const u = i / M; P.push((r[0] + (r[2] - r[0]) * u) / 1920, 1 - (r[1] + (r[3] - r[1]) * u) / 1080, 0); A.push(tau, u * wd, u, j / NV); B.push(f.k, id * .618 % 1 + id, f.s, len / Math.max(.01, j / NV)); } }
    for (let j = 0; j < NV; j++) for (let i = 0; i < M; i++) { const a = b + j * (M + 1) + i; I.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aG', new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I); return g;
}
export const STONES = [ // printed by flow.mjs: x, distance, radius, current there
  [1.3, 2.67, 0.13, -0.14, -0.49], [0.52, 3.27, 0.19, 0.06, -0.15], [0.23, 5.38, 0.17, 0.05, -0.15], [2.12, 9.63, 0.33, -0.04, -0.14], [2.1, 4.32, 0.12, -0.07, -0.1], [2.07, 3.54, 0.11, -0.02, -0.12], [1.18, 7.64, 0.12, 0, -0.08], [2.26, 8.47, 0.14, 0.02, -0.07], [-0.71, 4.41, 0.14, 0.02, -0.07], [1.55, 5.58, 0.15, -0.01, -0.07], [0.73, 4.98, 0.09, 0.01, -0.06], [2.53, 3.76, 0.14, -0.03, -0.04], [-1.72, 2.53, 0.08, 0, -0.04], [0.49, 5.03, 0.13, 0.02, -0.03],
];
const GX = -7.2, GZ = 1.9, D = .06, NX = 256, NZ = 160;
export function current(bmp) { // velocity lookup, m/s at half water
  const c = document.createElement('canvas'); c.width = NX; c.height = NZ; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0); const q = x.getImageData(0, 0, NX, NZ).data, V = new Float32Array(NX * NZ * 3);
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) { const o = ((NZ - 1 - k) * NX + i) * 4, p = (k * NX + i) * 3; for (let j = 0; j < 2; j++) { const v = q[o + j] / 127.5 - 1.0039; V[p + j] = v * Math.abs(v); } V[p + 2] = q[o + 2] / 255; } c.width = c.height = 0;
  const r = [0, 0, 0]; return (X, Z) => { const x = Math.max(0, Math.min(NX - 1.01, (X - GX) / D - .5)), z = Math.max(0, Math.min(NZ - 1.01, (Z - GZ) / D - .5)), i = x | 0, k = z | 0, a = x - i, b = z - k, p = (k * NX + i) * 3; for (let j = 0; j < 3; j++) r[j] = (V[p + j] * (1 - a) + V[p + 3 + j] * a) * (1 - b) + (V[p + NX * 3 + j] * (1 - a) + V[p + NX * 3 + 3 + j] * a) * b; return r; };
}
export class Tracers { // 170 foam flecks and 5 leaves
  constructor(cur, r, n = 175, leaves = 5) { Object.assign(this, { cur, r, n, leaves }); this.p = new Float32Array(n * 3); this.a = new Float32Array(n * 4); this.life = new Float32Array(n); this.age = new Float32Array(n); this.w = new Float32Array(n); for (let i = 0; i < n; i++) this.born(i, true); this.lv = .5; for (let i = 0; i < 260; i++) this.step(.1, 1, .5); }
  born(i, first) { const { r, p, a } = this, leaf = i < this.leaves, q = r(); let x, z; if (leaf) { x = first ? -.2 + 2.4 * r() : 1.0 + .7 * r(); z = first ? 3.6 + 4.5 * r() : 9.1 + .7 * r(); if (!first && r() < .4) { x = -.75 + .5 * r(); z = 5.75 + .3 * r(); } } else if (q < .52) { x = .75 + 1.0 * r(); z = 9.2 + 1.0 * r(); } else if (q < .86) { x = -.95 + 1.0 * r(); z = 5.5 + .55 * r(); } else { x = -.3 + 3 * r(); z = 3 + 5.5 * r(); }
    p[i * 3] = x; p[i * 3 + 1] = z; p[i * 3 + 2] = leaf ? .045 + .03 * r() : .007 + .017 * r() * r(); a[i * 4 + 1] = r() * 6.28; a[i * 4 + 2] = leaf ? 1 : 0; a[i * 4 + 3] = r(); this.w[i] = r(); this.life[i] = leaf ? 60 + 40 * r() : 7 + 16 * r(); this.age[i] = 0; }
  step(dt, S, level) { if (dt <= 0) return; const { p, a, r } = this; for (let i = 0; i < this.n; i++) { const o = i * 3, u = this.cur(p[o], p[o + 1]), E = u[2], sp = Math.hypot(u[0], u[1]), j = .22 * Math.sqrt(sp * E + .0004) * Math.sqrt(dt); p[o] += u[0] * S * dt + (r() - .5) * j; p[o + 1] += u[1] * S * dt + (r() - .5) * j; this.age[i] += dt; const g = this.age[i], L = this.life[i], leaf = i < this.leaves;
      a[i * 4 + 1] += dt * ((this.w[i] - .5) * (.3 + 2.2 * sp)); a[i * 4] = Math.min(1, g / (leaf ? 1.5 : .8)) * Math.min(1, Math.max(0, L - g) / 2.5) * (leaf ? .95 : (.35 + .4 * this.w[i]) * (this.w[i] < .30 + .7 * level ? 1 : 0)); if (g > L || p[o + 1] < 2.05 || (leaf && sp < .004 && g > 12)) { if (leaf && g <= L && p[o + 1] >= 2.05) this.life[i] = Math.min(L, g + 2.5); else this.born(i); } } }
}
export class Spring { // each upward push of water sends out one ring: [x, z, age, height]
  constructor(c, v, r, out) { Object.assign(this, { c, v, r, out, wait: .3, i: 0, h: out.map(() => 0) }); for (let i = 0; i < 90; i++) this.step(.05, 1, .5); }
  step(dt, S, level) { const { out, r, h } = this; out.forEach((g, i) => { if (h[i] <= 0) return; g.z += dt; const w = this.at?.[i] || this.v; g.x += w[0] * S * dt; g.y += w[1] * S * dt; g.w = h[i] * Math.min(1, g.z * 5) * Math.exp(-g.z * .75); if (g.z > 5) { h[i] = 0; g.w = 0; } });
    this.wait -= dt; if (this.wait > 0) return; const a = r() * 6.283, q = .10 * Math.sqrt(r()); this.wait = (.45 + 1.25 * r()) / (.75 + .5 * level); const g = out[this.i]; h[this.i] = .25 + .42 * r() * r(); g.set(this.c[0] + Math.cos(a) * q, this.c[1] + Math.sin(a) * q, 0, 0); this.i = (this.i + 1) % out.length; if (this.at) this.at[this.i] = null; }
  drop(x, z, v, k = 1) { const j = this.i, g = this.out[j]; this.h[j] = 2.4 * k; (this.at ??= [])[j] = v; g.set(x, z, 0, 0); this.i = (j + 1) % this.out.length; this.wait = Math.max(this.wait, .5); } // a fingertip: one clear ring that drifts with the water there
}
