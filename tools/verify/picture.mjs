// 2. each scene at level 0 / .5 / 1: contact sheets, brightness statistics, slider effect
import { each, load, jpgBuf, sheet, save, IDS, fs, path, OUT, opt, done } from './lib.mjs';
done(async () => {
  const nogl = !!opt.nogl, N = nogl ? '-nogl' : ''; const pics = {}; const r = await each({ boot: { manual: true }, nogl }, async (p, id) => {
    pics[id] = []; const out = { lv: [] };
    for (const l of [0, .5, 1]) { await load(p, id, l); const s = await p.evaluate(l => { const E = __calm.engine; __calm.stepTo(l === 0 ? 12 : l === .5 ? 12 : 12); const d = V.px(480, 270), prev = V.prev; V.prev = d; const i = __calm.info(); return { ...V.stat(d), diff: prev && l > 0 ? V.diff(prev, d, 480, 270) : null, fallback: i.fallback, w: E.canvas.width, scene: i.active }; }, l); out.lv.push(s); const b = await jpgBuf(p); pics[id].push(b); fs.mkdirSync(path.join(OUT, 'full' + N), { recursive: true }); fs.writeFileSync(path.join(OUT, 'full' + N, `${id}-l${l}.jpg`), b); }
    // noise floor: how much the picture changes by itself in the same 0 -> 0 step (12 s pre-roll restarted)
    await p.evaluate(() => { __calm.stepTo(12); V.prev = V.px(480, 270); __calm.stepTo(12); }); return out; });
  for (const [id, x] of Object.entries(r)) if (x.lv) console.log(id.padEnd(16), x.lv.map(s => `mean ${s.mean} sd ${s.sd} blk ${s.black}`).join(' | '), 'slider d0>.5', x.lv[1].diff.mean.toFixed(2), 'blk', x.lv[1].diff.block.toFixed(0), 'd.5>1', x.lv[2].diff.mean.toFixed(2), 'blk', x.lv[2].diff.block.toFixed(0), x.lv.some(s => s.fallback) ? 'FALLBACK' : '', x.console || ''); else console.log(id, x);
  save('picture' + N, r); for (let i = 0; i < IDS.length; i += 4) console.log(await sheet(`picture${N}-${1 + i / 4}.jpg`, IDS.slice(i, i + 4).map(id => ({ label: id + '   level 0 / .5 / 1', imgs: pics[id] })), 640, 360));
});
