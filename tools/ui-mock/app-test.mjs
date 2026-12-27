// node tools/ui-mock/app-test.mjs <dev build.html> -> opening and mute in the real app: real touch, real autoplay rules, sound measured on the master bus
import { launch, wait } from './lib.mjs'; import { pathToFileURL } from 'node:url';
const url = pathToFileURL(process.argv[2]).href; let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}  ${i}`); };
const NOGL = () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; };
const PROBE = () => { window.probe = async ms => { const a = __calm.engine.audio; if (!a.ctx) return { peak: 0, state: 'none' }; if (!window.__an) { __an = a.ctx.createAnalyser(); __an.fftSize = 32768; a.master.connect(__an); } const d = new Float32Array(32768); let pk = 0; const end = performance.now() + ms; await new Promise(r => setTimeout(r, 750)); do { __an.getFloatTimeDomainData(d); for (const v of d) pk = Math.max(pk, Math.abs(v)); await new Promise(r => setTimeout(r, 200)); } while (performance.now() < end); return { peak: pk, state: a.ctx.state }; }; };
for (const nogl of [false, true]) {
  const b = await launch(['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-features=CalculateNativeWinOcclusion']), T = nogl ? 'nogl: ' : 'webgl: ';
  try {
    const p = await b.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text())); await p.setViewport({ width: 1920, height: 1080, hasTouch: true }); await p.evaluateOnNewDocument(PROBE); if (nogl) await p.evaluateOnNewDocument(NOGL);
    const c = await p.createCDPSession(), tap = async (x, y) => { await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await wait(50); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const mid = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s), info = () => p.evaluate(() => __calm.info()), probe = ms => p.evaluate(ms => probe(ms), ms), press = async s => { if (!await p.evaluate(() => document.querySelector('.cm-ui').matches('.cm-visible:not(.cm-guard)'))) { await tap(900, 300); await wait(900); } await tap(...await mid(s)); };
    await p.goto(url); await p.waitForSelector('.cm-opening'); await tap(960, 500); // at once: the fire is not ready
    await wait(100); const early = await p.evaluate(() => !!document.querySelector('.cm-opening')); const t0 = Date.now(); await p.waitForFunction(() => !document.querySelector('.cm-opening'), { timeout: 20000 }); let i = await info();
    ok(T + 'tap during loading enters the running fire', early && i.active === 'campfire' && !i.paused && (nogl || !i.fallback), `${Date.now() - t0} ms`);
    let s = await probe(2500); ok(T + 'sound runs after the opening tap', s.state === 'running' && s.peak > .003, `peak ${s.peak.toFixed(4)}`);
    await press('.cm-mute-button'); await wait(1600); s = await probe(2000); ok(T + 'mute is silent', s.peak < 1e-5, `peak ${s.peak.toExponential(1)}`);
    await press('.cm-thumb[data-id="seaside"]'); await wait(1500); await p.waitForFunction(() => __calm.info().active === 'seaside', { timeout: 20000 }); s = await probe(3000); i = await info(); ok(T + 'silent through a scene change', s.peak < 1e-5 && i.audio.nodes > 0, `peak ${s.peak.toExponential(1)}, ${i.audio.nodes} nodes playing unheard`);
    await p.evaluate(() => { const c = __calm; c.forceRare(c.scenes.find(s => s.id === 'seaside').rares[0].kind); }); s = await probe(3500); ok(T + 'silent through a rare event', s.peak < 1e-5);
    await p.evaluate(() => __calm.engine.api().setPaused(true)); await wait(700); await p.evaluate(() => __calm.engine.api().setPaused(false)); s = await probe(2500); ok(T + 'silent after pause and resume', s.state === 'running' && s.peak < 1e-5);
    await p.reload(); await p.waitForFunction(() => __calm.info().active === 'seaside', { timeout: 20000 }); ok(T + 'second run: no opening, last scene, still muted', await p.evaluate(() => !document.querySelector('.cm-opening') && document.querySelector('.cm-mute-button').getAttribute('aria-pressed') === 'true'));
    await tap(900, 300); s = await probe(2000); ok(T + 'first tap unlocks while muted, silent', s.state === 'running' && s.peak < 1e-5); await press('.cm-mute-button'); await wait(500); s = await probe(2000); ok(T + 'unmute brings the sound back', s.peak > .003, `peak ${s.peak.toFixed(4)}`);
    // rested scene behind an untouched opening
    await p.evaluate(() => localStorage.clear()); await p.evaluateOnNewDocument(() => { const g = Storage.prototype.setItem; if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); } void g; }); await p.reload(); await p.waitForSelector('.cm-opening'); await p.waitForFunction(() => __calm.info().paused, { timeout: 25000 }); const f = (await info()).frames; await wait(500); const rests = (await info()).frames === f;
    await tap(960, 500); await wait(4500); i = await info(); s = await probe(1500); ok(T + 'waiting opening: scene rests, then runs with sound', rests && !i.paused && i.frames > f && s.peak > .003 && await p.evaluate(() => !document.querySelector('.cm-opening')), `peak ${s.peak.toFixed(4)}`);
    ok(T + 'no console errors', !err.length, err.join(' | ').slice(0, 300));
  } finally { await b.close(); }
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exitCode = bad ? 1 : 0;
