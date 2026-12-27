// Look at a touch reaction: node tools/touch.mjs <id> --x .5 --y .4 [--x2 .6 --y2 .2] [--after .8] [--t 14] [--out f.png]   (x,y: 0..1, y up; with x2,y2 the finger drags)
import { withPage, loadScene, args, run } from './lib/page.mjs';
const a = args(), id = a._[0]; if (!id) { console.log('usage: node tools/touch.mjs <id> --x .5 --y .4 [--x2 --y2] [--after .8] [--t 14] [--out f.png]'); process.exit(2); }
run(() => withPage({ ids: [id], boot: { manual: true, tier: a.tier } }, async page => {
  await loadScene(page, id, null); const r = await page.evaluate(o => { const c = window.__calm, E = c.engine; c.stepTo(o.t); const px = (x, y) => [x * innerWidth, (1 - y) * innerHeight], go = n => { for (let i = 0; i < n; i++) { E.advance(1 / 60); E.active.inst.render(E.f, E.clearHdr()); } }; const hits = [E.touchable, E.touch(...px(o.x, o.y), 'down')]; go(2);
    if (o.x2 != null) for (let i = 1; i <= 24; i++) { const u = i / 24; hits.push(E.touch(...px(o.x + (o.x2 - o.x) * u, o.y + (o.y2 - o.y) * u), 'move')); go(1); } E.touch(...px(o.x2 ?? o.x, o.y2 ?? o.y), 'up'); go(Math.round(o.after * 60)); E.draw(); return hits.slice(0, 6); }, { t: +(a.t ?? 14), x: +(a.x ?? .5), y: +(a.y ?? .4), x2: a.x2 != null ? +a.x2 : null, y2: a.y2 != null ? +a.y2 : null, after: +(a.after ?? .8) });
  await page.screenshot({ path: a.out || `shots/touch-${id}.png` }); console.log(id, JSON.stringify(r));
}));
