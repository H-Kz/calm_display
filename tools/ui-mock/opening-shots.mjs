// node tools/ui-mock/opening-shots.mjs --html <dev build> [--w 1920 --h 1080] [--name x] [--reduced] [--nogl] -> shots/op-<name>*.png: idle cycle and reveal strips
import sharp from 'sharp'; import { withPage, args, run } from '../lib/page.mjs';
const a = args(), w = +(a.w || 1920), h = +(a.h || 1080), name = a.name || `${w}x${h}`, S = 'D:/calm-mode/shots/op-' + name;
const strip = async (shots, file, cols) => { const W = 640, H = Math.round(W * h / w); await sharp({ create: { width: W * cols, height: H * Math.ceil(shots.length / cols), channels: 3, background: '#000' } }).composite(await Promise.all(shots.map(async (s, i) => ({ input: await sharp(Buffer.from(s)).resize(W, H).toBuffer(), left: (i % cols) * W, top: Math.floor(i / cols) * H })))).png().toFile(file); };
// screenshots are slow, so all animations are frozen and moved to the wanted moment
const seek = (p, ms) => p.evaluate(ms => { for (const x of document.getAnimations()) { x.pause(); x.currentTime = ms; } }, ms);
run(() => withPage({ html: a.html, ui: true, nogl: !!a.nogl, w, h }, async p => {
  if (a.reduced) { await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.reload(); }
  await p.waitForSelector('.cm-opening'); const idle = [];
  for (const t of [300, 1500, 2600, 4200, 5600, 6500, 7200, 7900, 8700]) { await seek(p, t); idle.push(await p.screenshot()); }
  await sharp(Buffer.from(idle[6])).toFile(S + '.png'); await strip(idle, S + '-idle.png', 3);
  await p.waitForFunction(() => { const i = window.__calm.info(); return i.phase === 'live' || i.mode === 'canvas' && i.active; }, { timeout: 30000 }); await new Promise(r => setTimeout(r, 1800));
  // reveal: a virtual clock drives rAF and the animations together
  await p.evaluate(() => { for (const x of document.getAnimations()) x.play(); window.__vt = performance.now(); performance.now = () => window.__vt; const q = window.__q = []; window.requestAnimationFrame = f => { q.push(f); return q.length; }; });
  await p.mouse.move(w * .62, h * .7); await p.mouse.down(); await p.mouse.up(); const out = []; let at = 0;
  for (const t of [80, 350, 600, 800, 1000, 1200, 1400, 1650, 1900, 2150, 2230, 2600]) {
    await p.evaluate((t, dt) => { const n = Math.max(1, Math.round(dt / 16.7)); for (let i = 1; i <= n; i++) { window.__vt += dt / n; for (const f of window.__q.splice(0)) f(window.__vt); } for (const x of document.getAnimations()) { const e = x.effect.getComputedTiming().endTime; if (Number.isFinite(e)) { x.pause(); x.currentTime = Math.min(t, e - .1); } } }, t, t - at); at = t; out.push(await p.screenshot());
  }
  await strip(out, S + '-reveal.png', 4); console.log(S, 'opening left:', await p.evaluate(() => !!document.querySelector('.cm-opening')));
}));
