import { withPage, loadScene, args, run, ROOT } from './lib/page.mjs'; import path from 'node:path'; import fs from 'node:fs';
const a = args(), id = a._[0]; if (!id) { console.log('usage: node tools/shot.mjs <id> [--t 12] [--level .5] [--rare kind --p .5] [--thunder .1] [--tier high] [--nogl] [--ui] [--reduced] [--w 1920 --h 1080] [--out file.png]'); process.exit(2); }
run(() => withPage({ ids: [id], ui: !!a.ui, nogl: !!a.nogl, w: +(a.w || 1920), h: +(a.h || 1080), boot: a.ui ? { tier: a.tier, scene: id } : { manual: true, tier: a.tier, reduced: a.reduced ? true : undefined } }, async page => {
  const name = [id, 't' + (a.t ?? 12), a.level != null && 'l' + a.level, a.rare && a.rare + (a.p ?? .5), a.thunder != null && 'thunder' + a.thunder, a.tier, a.nogl && 'nogl', a.ui && 'ui', a.reduced && 'reduced'].filter(Boolean).join('-');
  const out = path.resolve(a.out || path.join(ROOT, 'shots', name + '.png')); fs.mkdirSync(path.dirname(out), { recursive: true }); let info;
  if (a.ui) { // the real app, running live
    await page.evaluate(async (id, l) => { const c = window.__calm; if (l != null) c.engine.levels[id] = l; await c.show(id); }, id, a.level != null ? +a.level : null);
    if (a.rare) await page.evaluate(k => window.__calm.forceRare(k), a.rare); await new Promise(r => setTimeout(r, Math.min(20, +(a.t ?? 2.5)) * 1000));
    await page.mouse.click(+(a.w || 1920) / 2, +(a.h || 1080) * .95); await new Promise(r => setTimeout(r, 900));
  } else { await loadScene(page, id, a.level != null ? +a.level : null); await page.evaluate((t, o) => window.__calm.stepTo(t, o), +(a.t ?? 12), { rare: a.rare, p: +(a.p ?? .5), thunder: a.thunder != null ? +a.thunder : undefined }); }
  info = await page.evaluate(() => window.__calm.info()); await page.screenshot({ path: out });
  console.log(`${out}\n${info.mode} tier=${info.tier} t=${info.t.toFixed(2)} calls=${info.calls} create=${Math.round(info.createMs || 0)}ms gpu=${info.gpu || '-'}`);
  if (info.fallback && !a.nogl) { console.log('SCENE FAILED: the picture is the poster fallback, see the errors above'); process.exitCode = 1; }
}));
