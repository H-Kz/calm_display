import { withPage, loadScene, args, run } from './lib/page.mjs';
const a = args(), id = a._[0]; if (!id) { console.log('usage: node tools/perf.mjs <id> [--tier high] [--level .5] [--n 300] [--nogl]'); process.exit(2); }
run(() => withPage({ ids: [id], nogl: !!a.nogl, boot: { manual: true, tier: a.tier } }, async page => {
  await loadScene(page, id, a.level != null ? +a.level : null); await page.evaluate(() => window.__calm.stepTo(2));
  const r = await page.evaluate(n => window.__calm.perf(n), +(a.n || 300)); const lim = r.tier === 'low' ? .45 : 1, i = await page.evaluate(() => window.__calm.info());
  console.log(`renderer: ${r.renderer}`); if (/swiftshader|basic render/i.test(r.renderer || '')) { console.log('NOT THE REAL GPU - numbers are meaningless'); process.exitCode = 1; }
  if (r.gpu) console.log(`GPU ms  median ${r.gpu.median}  p95 ${r.gpu.p95}  min ${r.gpu.min}   budget ${lim} (hard ${lim === 1 ? 1.6 : lim})  ${r.gpu.median <= lim ? 'OK' : 'OVER'}   [tier ${r.tier}; if min is far below median, other agents share the GPU: run again]`); else if (!a.nogl) { console.log('no GPU timer'); process.exitCode = 1; }
  console.log(`JS ms   median ${r.js.median}  mean ${r.jsMean}  p95 ${r.js.p95}   budget 2  ${r.jsMean <= 2 ? 'OK' : 'OVER'}\ndraw calls ${r.calls} (<=150)   triangles ${r.tris}   create+bake ${r.createMs} ms (<=2500), to first frame ${r.readyMs} ms\nmemory ${JSON.stringify(i.memory)}`);
  if (i.fallback && !a.nogl) { console.log('SCENE FAILED: measured the fallback'); process.exitCode = 1; }
}));
