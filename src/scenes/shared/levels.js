// No-WebGL mode: the poster shows the slider's default. Two more stills of the real scene (slider at 0 and at 1, assets/<id>/lo.webp and hi.webp,
// made by levels.bake.mjs) are blended over it, so the slider changes the picture truly. Only the current scene is kept in memory.
import { assetBlob } from '../../core/assets.js';
let cur = null;
export function levelled(fx, id, v, def) { // draws the blended still, returns it for shimmer()
  if (cur?.id !== id) {
    cur?.im?.forEach(b => b.close()); const c = cur = { id, im: null, cv: null, v: -1, P: null };
    Promise.all(['lo', 'hi'].map(n => assetBlob(`${id}/${n}.webp`).then(createImageBitmap))).then(im => { if (cur === c) c.im = im; else im.forEach(b => b.close()); }).catch(() => { });
  }
  const c = cur, P = fx.poster; if (!c.im || !P) return P;
  if (!c.cv) { c.cv = document.createElement('canvas'); c.cv.width = 1280; c.cv.height = 720; }
  if (Math.abs(v - c.v) > .002 || c.P !== P) {
    const x = c.cv.getContext('2d', { alpha: false }), k = v < def ? (def - v) / def : (v - def) / (1 - def); c.v = v; c.P = P;
    x.globalAlpha = 1; x.drawImage(P, 0, 0, 1280, 720); x.globalAlpha = Math.min(1, Math.max(0, k)); x.drawImage(c.im[v < def ? 0 : 1], 0, 0, 1280, 720);
  }
  fx.ctx.drawImage(c.cv, 0, 0, fx.w, fx.h); return c.cv;
}
export function shimmer(fx, img, t, x, y, ww, hh, amp) { // like fx.shimmer, for any picture
  if (!img) return; const { ctx, w, h } = fx, sx = img.width / w, sy = img.height / h, n = Math.min(110, Math.ceil(hh * h / Math.max(2, h / 240))), sh = hh * h / n;
  for (let i = 0; i < n; i++) { const yy = y * h + i * sh, q = i / n, dx = Math.sin(q * 34 / (.35 + q) + t * 1.5) * Math.sin(q * 11 - t * .7) * amp * w * (.25 + q); ctx.drawImage(img, x * w * sx, yy * sy, ww * w * sx, sh * sy, x * w + dx, yy, ww * w, sh + .6); }
}
