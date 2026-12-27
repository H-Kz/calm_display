// Sprite sheet for the no-WebGL mode: loaded on first use, then drawn frame by frame inside fx.sprite.
import { assetBlob } from '../../core/assets.js';
export function sheet(name, cols, rows) {
  let img = null, asked = false;
  return {
    load() { if (!asked) { asked = true; assetBlob(name).then(createImageBitmap).then(b => { img = b; }, () => { asked = false; }); } return !!img; },
    draw(g, frame, boost = 0) { if (!img) return; const w = img.width / cols, h = img.height / rows, i = Math.floor(frame), a = w / h; const put = () => g.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h, w, h, -a / 2, -.5, a, 1); put(); if (boost > 0) { g.globalAlpha *= boost; g.globalCompositeOperation = 'lighter'; put(); } },
  };
}
