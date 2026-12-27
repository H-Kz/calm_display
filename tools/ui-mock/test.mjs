// node tools/ui-mock/test.mjs -> behaviour, layout and contrast checks with real dispatched touch / mouse / key input
import sharp from 'sharp';
import { launch, seed, wait } from './lib.mjs';
let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${info}`); };
const b = await launch(['--enable-features=OverlayScrollbar']);
const vis = p => p.evaluate(() => getComputedStyle(document.querySelector('.cm-dock')).visibility === 'visible' && document.querySelector('.cm-ui').classList.contains('cm-visible'));
const log = p => p.evaluate(() => __log);
const store = p => p.evaluate(() => JSON.parse(localStorage.getItem('calm-mode')));
const box = (p, s) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; }, s);
const touch = async (p, type, pts) => (p._c ||= await p.createCDPSession()).send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
const tap = async (p, x, y) => { await touch(p, 'touchStart', [[x, y]]); await wait(40); await touch(p, 'touchEnd', []); };
const swipe = async (p, x0, y, x1, n = 8) => { await touch(p, 'touchStart', [[x0, y]]); for (let i = 1; i <= n; i++) { await touch(p, 'touchMove', [[x0 + (x1 - x0) * i / n, y]]); await wait(12); } await touch(p, 'touchEnd', []); };
const left = p => p.evaluate(() => document.querySelector('.cm-strip').scrollLeft);
try {
  { // reveal, hide, taps
    const p = await seed(b, null, 1920, 1080, { touch: true });
    ok('starts hidden', !await vis(p));
    ok('cursor hidden with UI', await p.evaluate(() => getComputedStyle(document.body).cursor) === 'none');
    // land exactly on where the clock button will be, twice (double tap)
    const c = await box(p, '.cm-clock-button');
    await p.evaluate(() => { window.__d = []; addEventListener('pointerdown', () => __d.push(performance.now()), true); for (const t of ['pointerup', 'touchend']) addEventListener(t, () => (window.__t = performance.now()), true); new MutationObserver(() => { if (!document.querySelector('.cm-ui').classList.contains('cm-visible')) window.__h ??= performance.now(); }).observe(document.querySelector('.cm-ui'), { attributes: true }); });
    await tap(p, c.cx, c.cy); await wait(60); await tap(p, c.cx, c.cy);
    ok('reveal tap shows UI', await vis(p));
    ok('reveal (double) tap hits no control', await p.evaluate(() => __d[1] - __d[0] > 500) || await p.evaluate(() => document.querySelector('.cm-clock-button').getAttribute('aria-pressed')) === 'false' && (await log(p)).show.length === 1, `taps ${await p.evaluate(() => __d.map(t => Math.round(t - __d[0])).join(', '))} ms`);
    ok('first tap unlocks audio', (await log(p)).unlock === 1);
    while (await vis(p)) await wait(20);
    ok('hides about 5 s after last input', ...await p.evaluate(() => [Math.abs(__h - __t - 5000) < 120, `${Math.round(__h - __t)} ms`]));
    await wait(260); ok('dock not painted when hidden', await p.evaluate(() => getComputedStyle(document.querySelector('.cm-dock')).visibility) === 'hidden');
    // finger held down
    await touch(p, 'touchStart', [[900, 300]]); await wait(6500); ok('stays while finger is down 6.5 s', await vis(p));
    await touch(p, 'touchEnd', []); await wait(4600); const still = await vis(p); await wait(800); ok('hides 5 s after lift', still && !await vis(p));
    // thumbs: tap vs swipe
    await tap(p, 900, 300); await wait(600);
    const s = await box(p, '.cm-strip');
    await swipe(p, 1500, s.cy, 500); await wait(1500);
    const L = await left(p); ok('touch swipe scrolls with momentum', L > 900, `1000 px swipe -> ${Math.round(L)} px`); ok('swipe selects nothing', (await log(p)).show.length === 1);
    let n = 0; while (n++ < 12 && await left(p) < await p.evaluate(() => { const e = document.querySelector('.cm-strip'); return e.scrollWidth - e.clientWidth - 1; })) { await swipe(p, 1600, s.cy, 400); await wait(700); }
    const last = await box(p, '.cm-thumb:last-child'), d = await box(p, '.cm-dock');
    ok('scene 24 fully inside dock', last.x + last.w < d.x + d.w - 10, `${n + 1} swipes, right gap ${Math.round(d.x + d.w - last.x - last.w)} px`);
    await tap(p, last.cx, last.cy); await wait(700);
    ok('tap opens scene 24', (await log(p)).show.at(-1) === 'jungle' && await p.evaluate(() => document.querySelector('.cm-thumb:last-child').getAttribute('aria-selected')) === 'true');
    // touch slider: jump-free, relative
    const sl = await box(p, '.cm-slider');
    await touch(p, 'touchStart', [[sl.x + 700, sl.cy]]); await wait(60); const n0 = (await log(p)).level.length;
    await touch(p, 'touchMove', [[sl.x + 600, sl.cy]]); await wait(60); await touch(p, 'touchEnd', []);
    const lv = (await log(p)).level.at(-1); ok('slider: touch alone changes nothing, drag is relative', n0 === 0 && Math.abs(lv[1] - (.6 - 100 / (sl.w - 72.8))) < .02 && lv[0] === 'jungle', `0.6 -> ${lv[1].toFixed(3)}`);
    await wait(400); ok('scene and level saved', (await store(p)).scene === 'jungle' && Math.abs((await store(p)).levels.jungle - lv[1]) < 1e-9);
    await p.close();
  }
  { // mouse, wheel, persistence across reload
    const p = await seed(b, null);
    await p.mouse.move(400, 300); await p.mouse.move(700, 400, { steps: 5 }); ok('mouse move alone does not reveal', !await vis(p));
    await p.mouse.click(900, 400); await wait(500);
    const s = await box(p, '.cm-strip');
    await p.mouse.move(1500, s.cy); await p.mouse.down(); await p.mouse.move(700, s.cy, { steps: 10 }); const a = await left(p); await p.mouse.up(); await wait(900);
    ok('mouse drag scrolls 1:1 then glides, selects nothing', Math.abs(a - 800) < 12 && await left(p) > a + 20 && (await log(p)).show.length === 1, `${Math.round(a)} -> ${Math.round(await left(p))}`);
    await p.mouse.wheel({ deltaY: 6000 }); await wait(900); const last = await box(p, '.cm-thumb:last-child'); ok('wheel reaches scene 24', last.x + last.w < 1890);
    await p.mouse.wheel({ deltaY: -9000 }); await wait(900); ok('wheel returns to first', await left(p) === 0);
    await p.mouse.move(1500, 860); // off the thumbs
    const c = await box(p, '.cm-clock-button'); await p.mouse.click(c.cx, c.cy);
    const br = await box(p, '.cm-slider + .cm-slider'); await p.mouse.move(br.x + 400, br.cy); await p.mouse.down(); await p.mouse.move(br.x + 200, br.cy, { steps: 5 }); await p.mouse.up();
    const v = (await log(p)).bright.at(-1); await wait(400); await p.reload(); await wait(700);
    ok('clock and brightness survive reload', (await store(p)).clock === true && (await log(p)).bright[0] === v && v < .8, `brightness ${v.toFixed(3)}`);
    ok('always-on clock visible while UI hidden', !await vis(p) && await p.evaluate(() => getComputedStyle(document.querySelector('.cm-clock')).visibility) === 'visible');
    // keyboard
    await p.keyboard.press('ArrowRight'); await wait(100); ok('arrow key reveals and focuses current scene', await vis(p) && await p.evaluate(() => document.activeElement.dataset.id) === 'campfire');
    for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight'); await wait(5600); ok('keyboard focus keeps UI open', await vis(p));
    await p.screenshot({ path: 'D:/calm-mode/shots/ui-focus.png' });
    await p.keyboard.press('Enter'); await wait(400); ok('Enter opens the focused scene', (await log(p)).show.at(-1) === 'snow');
    await p.keyboard.press('Tab'); // wraps out of dock or to browser; go to the slider explicitly
    await p.evaluate(() => document.querySelector('.cm-slider').focus({ focusVisible: true })); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Home'); const h = (await log(p)).level.at(-1)[1]; await p.keyboard.press('End');
    ok('slider keys', h === 0 && (await log(p)).level.at(-1)[1] === 1);
    await p.mouse.click(900, 400); await wait(5400); ok('pointer use after keys: hides again', !await vis(p));
    await p.close();
  }
  for (const [name, raw] of [['broken JSON', '{oops'], ['bad fields', { scene: 'nope', levels: { snow: 9, city: 'x', bay: .3 }, brightness: null, clock: 'yes' }]]) {
    const p = await seed(b, raw); ok(`settings: ${name}`, !p.errors.length && (await log(p)).show[0] === 'campfire' && (await log(p)).bright[0] === 1); await p.close();
  }
  { // storage blocked, no fullscreen / wakeLock
    const p = await seed(b, null, 1920, 1080, { before: () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }); } });
    ok('storage blocked: opening shown', await p.evaluate(() => !!document.querySelector('.cm-opening'))); await p.mouse.click(900, 400); await wait(2600);
    ok('storage blocked: opening left', await p.evaluate(() => !document.querySelector('.cm-opening'))); await p.mouse.click(900, 400); await wait(400); ok('works with storage blocked; no fullscreen button when unsupported', !p.errors.length && await vis(p) && await p.evaluate(() => document.querySelector('.cm-full-button').hidden)); await p.close();
  }
  const op = p => p.evaluate(() => !!document.querySelector('.cm-opening'));
  { // opening: first run with touch, double tap, dock once, second run
    const p = await seed(b, null, 1920, 1080, { touch: true, opening: true }); await wait(3600);
    ok('opening on first run: no dock, no clock on top, words shown', await op(p) && !await vis(p) && await p.evaluate(() => document.elementFromPoint(100, 100).closest('.cm-opening') && document.querySelector('.cm-op-words').innerText.replace(/\s+/g, ' ').trim()) === 'Calm Mode タップしてはじめる');
    ok('opening rests the hidden scene, does not leave by itself', JSON.stringify((await log(p)).paused) === '[true]');
    await p.evaluate(() => { window.__m = {}; const u = document.querySelector('.cm-ui'); addEventListener('pointerup', () => { __m.tap ??= performance.now(); }, true); new MutationObserver(() => { if (!document.querySelector('.cm-opening')) __m.gone ??= performance.now(); if (u.classList.contains('cm-visible')) __m.dock ??= performance.now(); else if (__m.dock) __m.hid ??= performance.now(); }).observe(u, { childList: true, attributes: true }); });
    const c = await box(p, '.cm-mute-button'); await tap(p, c.cx, c.cy); await tap(p, c.cx, c.cy); const l = await log(p);
    ok('opening tap: scene resumes, sound unlocks', l.paused.at(-1) === false && l.unlock === 1);
    await wait(9600); const m = await p.evaluate(() => ({ g: Math.round(__m.gone - __m.tap), d: Math.round(__m.dock - __m.gone), h: Math.round(__m.hid - __m.dock) }));
    ok('entry about 2.2 s, dock once 1.5 s later, gone after 5 s', Math.abs(m.g - 2250) < 200 && Math.abs(m.d - 1500) < 120 && Math.abs(m.h - 5000) < 150, JSON.stringify(m));
    ok('opening (double) tap hits no control', (await log(p)).show.length === 1 && !(await store(p)).muted && (await store(p)).opened === true);
    ok('nothing of the opening is left', !await op(p) && await p.evaluate(() => !document.getAnimations().some(a => a.effect.getComputedTiming().iterations === Infinity)));
    await p.reload(); await wait(700); ok('second run goes straight to the scene', !await op(p)); await p.close();
  }
  { // tap while the scene is still being prepared; finger resting through the entry
    const p = await seed(b, null, 1920, 1080, { touch: true, opening: true, before: () => { window.__slow = 3500; } });
    await tap(p, 700, 600); await wait(1500); const glow = await p.evaluate(() => +getComputedStyle(document.querySelector('.cm-op-more')).opacity), held = await op(p); await wait(4600);
    ok('tap during loading: ember brightens, then enters', held && glow > .3 && !await op(p), `glow ${glow.toFixed(2)}`); await p.close();
    const q = await seed(b, null, 1920, 1080, { touch: true, opening: true }); await tap(q, 700, 600); await wait(200); await touch(q, 'touchStart', [[700, 600]]); await wait(3000); await touch(q, 'touchEnd', []); await wait(200);
    const left = await op(q); await wait(8000); ok('finger resting through the entry: cleaned up, dock still hides', !left && !await vis(q)); await q.close();
  }
  { // keyboard and reduced motion
    const p = await seed(b, null, 1920, 1080, { opening: true, media: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await p.keyboard.press('ArrowRight'); await wait(100); const stay = await op(p) && !await vis(p); await p.keyboard.press('Space'); await wait(1300);
    ok('opening: Space enters, arrows do not; plain fade with reduced motion', stay && !await op(p)); await p.close();
  }
  { // mute
    const p = await seed(b, { clock: false }, 1920, 1080, { touch: true }); await tap(p, 900, 300); await wait(700); const c = await box(p, '.cm-mute-button'), st = () => p.evaluate(() => [document.querySelector('.cm-mute-button').getAttribute('aria-pressed'), document.querySelector('.cm-mute-button svg').innerHTML.length]);
    const s0 = await st(); await tap(p, c.cx, c.cy); await wait(500); const s1 = await st(), v1 = (await log(p)).volume; await p.reload(); await wait(700); const v2 = (await log(p)).volume, s2 = await st();
    ok('mute: touch toggles, icon changes, survives reload', s0[0] === 'false' && s1[0] === 'true' && s0[1] !== s1[1] && v1.at(-1)[0] === 0 && v2[0][0] === 0 && s2[0] === 'true');
    await p.keyboard.press('m'); await wait(500); ok('mute: M toggles and shows the dock', (await st())[0] === 'false' && (await log(p)).volume.at(-1)[0] === 1 && await vis(p)); await p.close();
    const q = await seed(b, { muted: 'yes' }); ok('mute: invalid stored value = sound on', !(await log(q)).volume.length); await q.close();
  }
  { // clock rollover and sleep
    const p = await seed(b, { clock: true }, 1280, 720, { before: () => { const D = Date; window.__off = new D(2026, 11, 31, 23, 59, 57).getTime() - D.now(); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + window.__off); } static now() { return D.now() + window.__off; } }; } });
    const read = () => p.evaluate(() => document.querySelector('.cm-now').innerText.replace(/\s+/g, ' ')); const a = await read(); await wait(3000); const c = await read();
    ok('minute, day and year change', a.startsWith('23:59') && a.includes('12月31日') && c.startsWith('0:00') && c.includes('1月1日'), `${a} -> ${c}`);
    await p.evaluate(() => { __off += 7.5 * 36e5; document.dispatchEvent(new Event('visibilitychange')); }); ok('resync after sleep', (await read()).startsWith('7:30'), await read()); await p.close();
  }
  { // fullscreen + wake lock, real API wrapped with a counter
    const p = await seed(b, null, 1920, 1080, { before: () => { window.__wl = { on: 0, req: 0 }; const o = WakeLock.prototype.request; WakeLock.prototype.request = async function (t) { __wl.req++; const l = await o.call(this, t); __wl.on++; __wl.last = l; l.addEventListener('release', () => __wl.on--); return l; }; } });
    await p.mouse.click(900, 400); await wait(500); const w = () => p.evaluate(() => ({ on: __wl.on, req: __wl.req, fs: !!document.fullscreenElement, l: document.querySelector('.cm-full-button').ariaLabel }));
    const a = await w(); const f = await box(p, '.cm-full-button'); await p.mouse.click(f.cx, f.cy); await wait(700); const c = await w();
    await p.evaluate(() => __wl.last.release()); await wait(100); const d0 = await w();
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await wait(300); const d = await w();
    const g = await box(p, '.cm-full-button'); await p.mouse.click(g.cx, g.cy); await wait(700); const e = await w();
    ok('wake lock only in fullscreen, re-acquired, released', a.req === 0 && c.fs && c.on === 1 && d0.on === 0 && d.on === 1 && !e.fs && e.on === 0, JSON.stringify([a, c, d0, d, e])); await p.close();
  }
  { // reduced motion / transparency
    const p = await seed(b, null, 1920, 1080, { media: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-reduced-transparency', value: 'reduce' }] });
    const r = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.cm-dock')); return [c.transform, c.backdropFilter]; }); ok('reduced motion = fade only; reduced transparency = solid', r[0] === 'none' && r[1] === 'none', r.join(' / ')); await p.close();
  }
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [2560, 1080], [390, 844], [844, 390]]) { // layout
    const p = await seed(b, { clock: true }, w, h); await p.mouse.click(w * .8, h * .2); await wait(600);
    const r = await p.evaluate(() => {
      const q = s => [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()), d = q('.cm-dock')[0], cs = q('.cm-slider,.cm-button'), n = q('.cm-now')[0];
      let hit = true; for (const e of document.querySelectorAll('.cm-slider,.cm-button')) { const r = e.getBoundingClientRect(); for (const [x, y] of [[r.x + 2, r.y + r.height / 2], [r.right - 2, r.y + r.height / 2], [r.x + r.width / 2, r.y + 2], [r.x + r.width / 2, r.bottom - 2]]) if (!e.contains(document.elementFromPoint(x, y))) hit = false; }
      const over = cs.some((a, i) => cs.some((b, j) => j > i && a.x < b.right - .5 && b.x < a.right - .5 && a.y < b.bottom - .5 && b.y < a.bottom - .5));
      return { dockPct: Math.round(100 * (innerHeight - d.y) / innerHeight), inside: d.x >= 0 && d.right <= innerWidth && d.bottom <= innerHeight && cs.every(c => c.x >= d.x && c.right <= d.right + .5), minHit: Math.min(...cs.map(c => Math.min(c.width, c.height)), ...q('.cm-thumb').map(c => c.height)), clear: n.bottom < d.y, over, hit };
    });
    ok(`layout ${w}x${h}`, r.inside && r.minHit >= 64 && r.clear && !r.over && r.hit, JSON.stringify(r)); await p.close();
  }
  // contrast from pixels: glyph colour against the worst pixel behind it (element removed, so text shadow is not credited)
  const lum = d => d.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0), cr = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const px = async (p, r) => { const f = await p.screenshot({ clip: { x: r.x, y: r.y, width: r.w, height: r.h } }); const { data, info } = await sharp(Buffer.from(f)).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const l = []; for (let i = 0; i < data.length; i += info.channels) l.push(lum([data[i], data[i + 1], data[i + 2]])); return l.sort((x, y) => x - y); };
  const measure = async (p, sel, hideSel) => { const r = await box(p, sel), a = await px(p, r); await p.evaluate(s => document.querySelectorAll(s).forEach(e => e.style.visibility = 'hidden'), hideSel); await wait(60); const g = await px(p, r); await p.evaluate(s => document.querySelectorAll(s).forEach(e => e.style.visibility = ''), hideSel); const lo = g[Math.floor(g.length * .01)], hi = g[Math.floor(g.length * .99)]; return Math.max(cr(a.at(-1), hi), cr(a[0], lo)); };
  for (const [scene, br] of [['snow', 1], ['snow', .7], ['snow', .4], ['snow', 0], ['aurora', 1], ['savanna', 1], ['jungle', 1], ['bali', 1], ['kyoto', 1]]) {
    const p = await seed(b, { scene, clock: true, brightness: br }); await wait(1600);
    const h = await measure(p, '.cm-date', '.cm-now'), ht = await measure(p, '.cm-time', '.cm-now');
    await p.mouse.click(1400, 300); await wait(900);
    const v = await measure(p, '.cm-date', '.cm-now'), i = await measure(p, '.cm-slider-icon', '.cm-slider-icon .cm-icon'), f = await measure(p, '.cm-full-button .cm-face', '.cm-full-button .cm-icon');
    const s = await box(p, '.cm-track'), edge = await box(p, '.cm-fill'), F = await px(p, { x: edge.x + edge.w * .5, y: s.cy - 5, w: 20, h: 10 }), T = await px(p, { x: edge.x + edge.w + 20, y: s.cy - 5, w: 20, h: 10 }), ft = cr(F[100], T[100]);
    ok(`contrast ${scene} @${br}`, Math.min(h, ht, v, i, f, ft) >= 3, `always-on time ${ht.toFixed(1)} date ${h.toFixed(1)} | date ${v.toFixed(1)} slider icon ${i.toFixed(1)} button ${f.toFixed(1)} fill/track ${ft.toFixed(1)}`);
    await p.close();
  }
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [2560, 1080], [390, 844], [844, 390]]) { // opening text: dimmest moment of the breath (title 0.74), ring at its widest
    const p = await seed(b, null, w, h, { opening: true });
    const r = await p.evaluate(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = 5600 * 3; } const q = s => document.querySelector(s).getBoundingClientRect(), t = document.createRange(), o = []; for (const s of ['.cm-op-title span', '.cm-op-hint']) { t.selectNodeContents(document.querySelector(s)); const r = t.getBoundingClientRect(); o.push(r.left >= 12 && r.right <= innerWidth - 12 && r.bottom <= innerHeight - 12); } const l = q('.cm-op-light'), u = q('.cm-op-ring').width; return { fit: o.every(Boolean), dim: +getComputedStyle(document.querySelector('.cm-op-title span')).opacity, gap: Math.round(q('.cm-op-title').top - l.top - document.querySelector('.cm-op-ring').offsetWidth / 2) }; });
    const t = await measure(p, '.cm-op-title', '.cm-op-words'), n = await measure(p, '.cm-op-hint', '.cm-op-words');
    ok(`opening ${w}x${h}`, r.fit && r.gap >= 0 && r.dim < .76 && t >= 4.5 && n >= 4.5, `dimmest title ${t.toFixed(1)}:1, hint ${n.toFixed(1)}:1, ring to title ${r.gap} px`); await p.close();
  }
  { const p = await seed(b, null); ok('no title attributes, all controls labelled', await p.evaluate(() => !document.querySelector('.cm-ui [title]') && [...document.querySelectorAll('.cm-ui button,.cm-ui [role=slider]')].every(e => /[ぁ-んァ-ヶ一-龠]/.test(e.getAttribute('aria-label'))))); await p.close(); }
} finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exitCode = bad ? 1 : 0;
