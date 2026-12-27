// 3. sweep a long stretch of time and look for pops, flicker, speed that depends on the frame rate, and decay after an hour
import { each, load, save, sheet, IDS, jpgBuf, opt, done } from './lib.mjs';
done(async () => {
  const SWEEP = +(opt.sweep || 150), strips = {}; const r = await each({ boot: { manual: true } }, async (p, id) => {
    await load(p, id); strips[id] = [];
    const out = await p.evaluate(async SWEEP => { const E = __calm.engine, W = 160, H = 90, med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; }, o = {};
      const run = (t0, sec, dt) => { __calm.stepTo(t0); let a = V.px(W, H).slice(), la = V.lum(a); const m = [], b = [], at = [], L = []; for (let i = 0, n = Math.round(sec / dt); i < n; i++) { V.step(dt); E.draw(); const c = V.px(W, H), d = V.diff(a, c, W, H), l = V.lum(c); m.push(d.mean); b.push(d.block); at.push(d.at); L.push(l - la); la = l; a = c.slice(); }
        const mm = med(m), mb = med(b); const pops = m.map((v, i) => ({ t: +(E.t - (m.length - 1 - i) * dt).toFixed(2), mean: +v.toFixed(2), block: +b[i].toFixed(1), lum: +L[i].toFixed(2), at: at[i].map(x => +x.toFixed(2)) })).filter((x, i) => m[i] > Math.max(.6, mm * 5) || b[i] > Math.max(18, mb * 6) || Math.abs(L[i]) > 1.2);
        return { medMean: +mm.toFixed(3), maxMean: +Math.max(...m).toFixed(3), medBlock: +mb.toFixed(2), maxBlock: +Math.max(...b).toFixed(2), maxLum: +Math.max(...L.map(Math.abs)).toFixed(3), nPops: pops.length, pops: pops.sort((x, y) => y.block - x.block).slice(0, 6) }; };
      const t0 = performance.now(); for (const [k, t, s] of [['early', .1, SWEEP], ['hour', 3600, 20], ['day', 86400, 5]]) { o[k] = run(t, s, 1 / 30); await new Promise(r => setTimeout(r)); }
      // 0.25 s sequence at three times
      o.quarter = {}; for (const t of [12, 60, 3600]) { __calm.stepTo(t); let a = V.px(W, H).slice(); const q = []; for (let i = 0; i < 8; i++) { V.step(1 / 60, 15); E.draw(); const c = V.px(W, H); q.push(+V.diff(a, c, W, H).mean.toFixed(2)); a = c.slice(); } o.quarter[t] = q; }
      // 60 against 120 Hz from the same start: motion energy per 0.25 s must match, and the 120 Hz picture must fit time offset 0 best
      const energy = dt => { __calm.stepTo(20); let a = V.px(W, H).slice(), s = 0; const k = Math.round(.25 / dt); for (let i = 0; i < 24; i++) { V.step(dt, k); E.draw(); const c = V.px(W, H); s += V.diff(a, c, W, H).mean; a = c.slice(); } return { e: s / 24, last: a, t: E.t }; };
      const A = energy(1 / 60), B = energy(1 / 120), C = energy(1 / 30); o.hz = { e30: +C.e.toFixed(3), e60: +A.e.toFixed(3), e120: +B.e.toFixed(3), end60v120: +V.diff(A.last, B.last, W, H).mean.toFixed(3), t60: +A.t.toFixed(3), t120: +B.t.toFixed(3) }; return o; }, SWEEP);
    for (const t of [3600, 86400]) { await p.evaluate(t => { __calm.stepTo(t); }, t); strips[id].push(await jpgBuf(p, 960, 540)); } return out; });
  for (const [id, x] of Object.entries(r)) { if (!x.early) { console.log(id, x); continue; } console.log(id.padEnd(16), ['early', 'hour', 'day'].map(k => `${k}: med ${x[k].medMean} max ${x[k].maxMean} blk ${x[k].medBlock}/${x[k].maxBlock} lum ${x[k].maxLum} pops ${x[k].nPops}`).join(' | '), `| hz ${x.hz.e30}/${x.hz.e60}/${x.hz.e120} end ${x.hz.end60v120}`, x.sec + 's', x.console || ''); for (const k of ['early', 'hour', 'day']) for (const q of x[k].pops.slice(0, 3)) console.log('      ', k, JSON.stringify(q)); }
  save('motion', r); for (let i = 0; i < IDS.length; i += 8) console.log(await sheet(`hour-${1 + i / 8}.jpg`, IDS.slice(i, i + 8).map(id => ({ label: id + '   t=3600 / t=86400', imgs: strips[id] })), 640, 360));
});
