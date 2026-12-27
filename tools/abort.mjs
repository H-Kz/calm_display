// Leaves scenes at many moments while they are still being created, uploaded or compiled; GPU memory and audio nodes must return to baseline.
// The scenes' own abort guards are stripped from the temporary build: the engine alone has to get this right.
import { withPage, args, run } from './lib/page.mjs';
const a = args(), ids = a._.length ? a._ : ['seaside', 'stream', 'savanna', 'mongolia', 'egypt', 'iceland'], step = +(a.step || 50), max = +(a.max || 1500);
if (ids.length % 2) ids.push(ids[0] === '_demo' ? ids[1] : '_demo'); const pairs = []; for (let i = 0; i < ids.length; i += 2) pairs.push([ids[i], ids[i + 1]]);
run(async () => {
  const t0 = Date.now(); let bad = 0;
  await Promise.all(pairs.map(([A, B]) => withPage({ ids: [A, B], build: { stripGuards: true }, boot: { ui: false, scene: A } }, async (page, { errors }) => {
    const r = await page.evaluate(async (A, B, step, max) => {
      const c = window.__calm, w = ms => new Promise(r => setTimeout(r, ms)), phases = {}; let n = 0, missed = 0; await c.unlock();
      const full = async id => { await c.show(id); await w(1700); const i = c.info(); return { scene: i.active, ...i.memory, audio: i.audio.nodes, sources: i.audio.sources, buses: i.audio.buses, raf: i.raf, fallback: i.fallback }; };
      await full(A); await full(B); const base = [await full(A), await full(B)];
      for (let d = 0; d <= max; d += d < 800 ? step : step * 2) for (const id of [A, B]) { c.show(id); await w(d); const p = c.info().phase ?? '?'; phases[p] = (phases[p] || 0) + 1; n++; }
      // and exactly at every stage border, where a timer rarely lands
      const E = c.engine; for (const ph of ['create', 'upload', 'warm', 'first']) for (const wait of [-1, 0, 5]) for (const id of [A, B]) {
        const other = id === A ? B : A; let hit; const at = new Promise(r => { hit = r; }); c.show(other); await w(30); E.onPhase = p => { if (p !== ph || E.current !== id) return; E.onPhase = null; if (wait < 0) c.show(other); else setTimeout(() => c.show(other), wait); hit(); };
        c.show(id); await Promise.race([at, w(6000)]); if (E.onPhase) { E.onPhase = null; missed++; } else phases['at ' + ph] = (phases['at ' + ph] || 0) + 1; n++; await w(20); }
      return { base, after: [await full(A), await full(B)], phases, n, missed };
    }, A, B, step, max);
    const errs = errors.filter(e => e.t === 'error').length; const out = [`${A} / ${B}: ${r.n} switches, left during ${JSON.stringify(r.phases)}, missed ${r.missed}, console errors ${errs}`];
    r.base.forEach((b, i) => { const z = r.after[i], leak = ['geometries', 'textures', 'programs'].filter(k => z[k] > b[k]); if (z.sources > b.sources + 4 || z.audio > b.audio + 16) leak.push('audio'); if (z.buses !== b.buses || z.raf !== 1 || z.scene !== b.scene || z.fallback) leak.push('state');
      if (leak.length) bad++; out.push(`  ${leak.length ? 'LEAK ' + leak : 'ok'}  ${b.scene}\n    before ${JSON.stringify(b)}\n    after  ${JSON.stringify(z)}`); });
    if (errs || r.missed) bad++; console.log(out.join('\n'));
  })));
  console.log(`${bad ? 'FAILED' : 'OK'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (bad) process.exitCode = 1;
});
