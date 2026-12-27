// Random wave trains for tiling sea textures (seaside, iceland).
export const NW = 44;
// random wave trains of a Phillips-like wind sea, periodic in a tile of L metres
export function spectrum(r, L, lmin, lmax, rms, wind) {
  const k = new Float32Array(NW * 4), w = new Float32Array(NW), ph = new Float32Array(NW); let e = 0;
  for (let i = 0; i < NW; i++) { const lam = lmax * Math.pow(lmin / lmax, (i + r()) / NW), n = L / lam, a = (r() + r() + r() - 1.5) * wind; const kx = Math.round(Math.sin(a) * n), kz = Math.round(Math.cos(a) * n) || 1, K = Math.hypot(kx, kz) * 2 * Math.PI / L;
    const amp = Math.pow(K, -1.32) * (.6 + .8 * r()); k.set([kx * 2 * Math.PI, kz * 2 * Math.PI, amp, 0], i * 4); w[i] = Math.sqrt(9.81 * K); ph[i] = r() * 6.283; e += amp * amp * K * K / 2; }
  const s = rms / Math.sqrt(e); for (let i = 0; i < NW; i++) { k[i * 4 + 2] *= s; k[i * 4 + 3] = k[i * 4 + 2] / L; } return { k, w, ph, p: new Float32Array(NW) };
}
