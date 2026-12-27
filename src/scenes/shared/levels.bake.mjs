// node src/scenes/shared/levels.bake.mjs <ids...>  -> assets/<id>/lo.webp, hi.webp. Run it after tools/posters.mjs when a scene changes.
import { withPage, loadScene, run, ROOT } from '../../../tools/lib/page.mjs'; import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
run(async () => { for (const id of process.argv.slice(2)) for (const [n, l] of [['lo', 0], ['hi', 1]]) await withPage({ ids: [id], boot: { manual: true, tier: 'high' } }, async p => {
  await loadScene(p, id, l); await p.evaluate(() => window.__calm.stepTo(12)); if ((await p.evaluate(() => window.__calm.info())).fallback) throw new Error('scene failed');
  const f = path.join(ROOT, 'assets', id, n + '.webp'); await sharp(await p.screenshot()).resize(1280, 720).webp({ quality: 74, effort: 6 }).toFile(f); console.log(id, n, fs.statSync(f).size >> 10, 'KB'); }); });
