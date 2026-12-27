// Soft ceiling for one scene's wind and rain beds: quiet and normal passages pass unchanged, only the rare tall waves of a gust are rounded off.
export function soft(a, from = .2, top = .335) {
  const s = a.track(a.ctx.createWaveShaper()), n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / 1024 - 1, v = Math.abs(x); c[i] = Math.sign(x) * (v < from ? v : from + (top - from) * Math.tanh((v - from) / (top - from))); }
  s.curve = c; s.connect(a.out); return s;
}
