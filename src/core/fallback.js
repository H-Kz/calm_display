// 2D drawing kit for the no-WebGL mode. Coordinates 0..1, y down. The poster is already drawn when draw() runs.
import { rng } from './rng.js';
const TAU = Math.PI * 2;
const css = (c, a = 1) => Array.isArray(c) ? `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})` : c;

export class FallbackRenderer {
  constructor(ctx) { this.ctx = ctx; this.poster = null; this.glows = new Map(); this.reset(); }
  reset() { this.seeds = {}; }
  field(name, n, dims) { // n particles with stable random numbers
    const k = this.seeds[name]; if (k && k.length >= n) return k;
    const r = rng(name + 'x'); return this.seeds[name] = Array.from({ length: n }, () => Array.from({ length: dims }, r));
  }
  glowTile(color) {
    const key = String(color); let c = this.glows.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let rgb = color;
      if (!Array.isArray(rgb)) { x.fillStyle = color; x.fillRect(0, 0, 1, 1); rgb = x.getImageData(0, 0, 1, 1).data; x.clearRect(0, 0, 1, 1); }
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, css([rgb[0], rgb[1], rgb[2]], Math.pow(1 - t, 2.2))); }
      x.fillStyle = g; x.fillRect(0, 0, 128, 128); if (this.glows.size > 40) this.glows.clear(); this.glows.set(key, c);
    }
    return c;
  }
  draw(def, f) {
    const { ctx } = this, w = ctx.canvas.width, h = ctx.canvas.height, P = this.poster, t = f.t;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    if (P) { const s = Math.max(w / P.width, h / P.height); ctx.drawImage(P, (w - P.width * s) / 2, (h - P.height * s) / 2, P.width * s, P.height * s); }
    else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#18202c'); g.addColorStop(.6, '#33404c'); g.addColorStop(1, '#12151a'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    if (!def.fallback?.draw) return;
    const self = this, group = (op, a, fn) => { ctx.save(); ctx.globalCompositeOperation = op; ctx.globalAlpha = Math.max(0, Math.min(1, a)); fn(); ctx.restore(); };
    const fx = {
      ctx, w, h, poster: P,
      glow(x, y, r, color, a = 1) { group('lighter', a, () => ctx.drawImage(self.glowTile(color), (x * w - r * h), (y - r) * h, 2 * r * h, 2 * r * h)); },
      light(color, a = .1) { group(a >= 0 ? 'soft-light' : 'multiply', Math.abs(a), () => { ctx.fillStyle = css(color); ctx.fillRect(0, 0, w, h); }); },
      rain(n = 200, a = .22) { group('source-over', 1, () => { ctx.lineCap = 'round'; for (const [i, p] of self.field('rain', n, 4).slice(0, n).entries()) {
        const z = .35 + .65 * p[2], y = ((p[1] + t * (1.1 + z * .9)) % 1.15) - .1, L = (.02 + .035 * z), x = p[0] - y * .03; ctx.strokeStyle = `rgba(205,218,230,${a * z})`; ctx.lineWidth = .6 + z * .8;
        ctx.beginPath(); ctx.moveTo(x * w, y * h); ctx.lineTo((x - L * .03) * w, (y + L) * h); ctx.stroke(); } }); },
      snow(n = 200, a = .8) { group('source-over', 1, () => { for (const p of self.field('snow', n, 4).slice(0, n)) {
        const z = .25 + .75 * p[2] * p[2], y = ((p[1] + t * (.018 + .05 * z)) % 1.06) - .03, x = (p[0] + Math.sin(t * .35 * (1 + p[3]) + p[3] * TAU) * .012 * z + 1 + t * .004 * z) % 1;
        ctx.fillStyle = `rgba(236,242,250,${a * (.35 + .65 * z)})`; ctx.beginPath(); ctx.arc(x * w, y * h, (.5 + 1.5 * z) * h / 720, 0, TAU); ctx.fill(); } }); },
      dust(n = 40, color = [255, 230, 190], a = .35) { for (const p of self.field('dust', n, 5).slice(0, n)) {
        const x = (p[0] + t * .004 * (p[3] - .5) + Math.sin(t * .11 + p[4] * TAU) * .01 + 1) % 1, y = (p[1] + Math.cos(t * .09 + p[3] * TAU) * .012 + 1) % 1; fx.glow(x, y, .002 + .003 * p[2], color, a * (.5 + .5 * Math.sin(t * .4 + p[4] * TAU))); } },
      mist(y, hh, color = [220, 228, 235], a = .15) { group('source-over', a, () => { const g = self.glowTile(color); for (let i = 0; i < 5; i++) { const x = ((i * .27 + t * .006 * (1 + i * .23)) % 1.6) - .3; ctx.drawImage(g, (x - .45) * w, (y - hh / 2) * h, .9 * w, hh * h); } }); },
      shimmer(x, y, ww, hh, amp = .002) { if (!P) return; const sx = P.width / w, sy = P.height / h, st = Math.max(2, h / 240), n = Math.min(110, Math.ceil(hh * h / st)), sh = hh * h / n;
        for (let i = 0; i < n; i++) { const yy = y * h + i * sh, q = i / n, dx = Math.sin(q * 34 / (.35 + q) + t * 1.5) * Math.sin(q * 11 - t * .7) * amp * w * (.25 + q); ctx.drawImage(P, x * w * sx, yy * sy, ww * w * sx, sh * sy, x * w + dx, yy, ww * w, sh + .6); } },
      twinkle(n = 60, yMax = .4) { for (const p of self.field('star', n, 4).slice(0, n)) fx.glow(p[0], p[1] * yMax, .0016 + .0022 * p[2], [225, 234, 255], .12 + .3 * Math.pow(.5 + .5 * Math.sin(t * (.25 + p[3] * .5) + p[3] * 40), 3)); },
      sprite(img, x, y, scale = 1, alpha = 1, flip = false) { if (alpha <= 0 || !img) return; ctx.save(); ctx.globalAlpha = Math.min(1, alpha); ctx.translate(x * w, y * h); const s = scale * h; ctx.scale(flip ? -s : s, s);
        if (typeof img === 'function') img(ctx); else { const a = img.width / img.height; ctx.drawImage(img, -a / 2, -.5, a, 1); } ctx.restore(); },
    };
    ctx.save(); try { def.fallback.draw(fx, f); } finally { ctx.restore(); }
  }
}
