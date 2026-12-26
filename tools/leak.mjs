import { withPage, args, run } from './lib/page.mjs';
const a = args(), [A, B = '_demo'] = a._; if (!A) { console.log('usage: node tools/leak.mjs <idA> <idB>'); process.exit(2); }
run(() => withPage({ ids: [...new Set([A, B])], boot: { ui: false, scene: A } }, async page => { // live mode: real rAF loop and audio
  const r = await page.evaluate(async (A, B) => { const c = window.__calm, w = ms => new Promise(r => setTimeout(r, ms)), snap = () => { const i = c.info(); return { scene: i.active, ...i.memory, audioNodes: i.audio.nodes, buses: i.audio.buses, raf: i.raf, creating: i.creating, fallback: i.fallback }; };
    await c.unlock(); const out = []; const go = async (id, l) => { await c.show(id); await w(1900); out.push([l, snap()]); };
    await go(A, 'first ' + A); await go(B, 'then ' + B); for (let i = 0; i < 3; i++) { await go(A, 'again ' + A); await go(B, 'again ' + B); }
    for (let i = 0; i < 10; i++) { c.show(i % 2 ? B : A); await w(200); } const last = c.info().scene; await c.engine.showing; await w(1900); out.push(['after 10 switches in 2 s, want ' + last, snap()]); return out; }, A, B);
  for (const [l, s] of r) console.log(l.padEnd(42), JSON.stringify(s));
  const bs = r.filter(x => x[0].endsWith(B) && x[0].startsWith('again')).map(x => x[1]), f = bs[0], z = bs.at(-1), q = r.at(-1)[1]; const bad = [];
  if (z.geometries > f.geometries || z.textures > f.textures) bad.push('GPU memory grows'); if (q.textures > z.textures + 1 || q.geometries > z.geometries) bad.push('rapid switching leaks GPU memory'); if (z.audioNodes > f.audioNodes * 1.5 + 5) bad.push('audio nodes grow'); if (q.buses > 1 || q.raf !== 1 || q.creating) bad.push('rapid switching left extra work'); if (q.scene !== r.at(-1)[0].split('want ')[1]) bad.push('wrong scene after rapid switching');
  console.log(bad.length ? 'LEAK: ' + bad.join(', ') : 'OK'); if (bad.length) process.exitCode = 1;
}));
