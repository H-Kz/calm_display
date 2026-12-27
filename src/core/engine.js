import * as THREE from 'three';
import { Post } from './post.js';
import { createEnv, disposeAny, sleep } from './env.js';
import { RareClock, WRAP_FADE } from './rare.js';
import { prepareAudio, AudioEngine, renderOffline } from './audio.js';
import { FallbackRenderer } from './fallback.js';
import { posterBitmap, hasAsset, assetBlob } from './assets.js';
import { rng } from './rng.js';

const TIERS = { high: [1920, 1080], medium: [1600, 900], low: [1280, 720] }, ORDER = ['high', 'medium', 'low'];
const SAMPLES = { high: 4, medium: 4, low: 2 };
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const POSTER_FADE = .8, LIVE_FADE = 1.4;

export async function createEngine(o) { const e = new Engine(o); await e.init(); return e.api(); }

class Engine {
  constructor({ canvas, scenes, boot = {} }) {
    this.canvas = canvas; this.scenes = scenes; this.boot = boot; this.manual = !!boot.manual;
    this.byId = new Map(scenes.map(s => [s.id, s])); this.levels = {}; this.level = .5; this.listeners = {};
    const q = new URLSearchParams(location.search).get('tier'); // diagnostics: ?tier=low
    this.tier = TIERS[boot.tier] ? boot.tier : TIERS[q] ? q : 'high'; this.autoTier = !this.manual && !TIERS[q];
    this.clock = new RareClock(this.manual ? rng('tool' + (boot.seed ?? '')) : Math.random);
    this.audio = new AudioEngine(this); this.token = 0; this.current = null; this.active = null; this.pending = null; this.loading = Promise.resolve();
    this.view = { mode: 2, post: {} }; this.mix = 1; this.mixDur = 1; this.t = 0; this.rafId = 0; this.frames = 0; this.userPaused = false; this.failed = {};
    this.mq = matchMedia('(prefers-reduced-motion: reduce)');
    this.f = { t: 0, dt: 0, level: .5, rare: null, thunder: null, w: 0, h: 0, tier: this.tier, reduced: false };
    this.lastDraw = null;
  }

  async init() {
    this.stage = this.canvas.parentElement; this.dim = document.getElementById('dim');
    let gl = null; const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    try { gl = this.canvas.getContext('webgl2', attrs); } catch { }
    if (gl) {
      const x = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      const soft = /swiftshader|llvmpipe|softpipe|basic render/i.test(this.gpu), usable = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
      if ((soft && !this.boot.allowSoft) || !usable) { gl.getExtension('WEBGL_lose_context')?.loseContext(); this.replaceCanvas(); gl = null; }
    }
    if (gl) try { this.initGL(gl); } catch (e) { console.error('WebGL init failed', e); this.replaceCanvas(); this.renderer = null; }
    if (!this.renderer) this.initCanvas();
    this.layout(); addEventListener('resize', () => this.layout());
    const vis = () => this.applyPause(); document.addEventListener('visibilitychange', vis); addEventListener('pagehide', vis); addEventListener('pageshow', vis);
    const unlock = () => { this.audio.unlock().then(ok => { if (ok) ['pointerdown', 'keydown', 'touchend'].forEach(n => removeEventListener(n, unlock, true)); }); };
    if (!this.manual) ['pointerdown', 'keydown', 'touchend'].forEach(n => addEventListener(n, unlock, true)); // touchend: Chrome only counts that as a gesture for touch
    window.__calm = this.debugApi(); this.applyPause();
  }
  replaceCanvas() { const c = document.createElement('canvas'); c.id = this.canvas.id; this.canvas.replaceWith(c); this.canvas = c; }
  initGL(gl) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, context: gl, antialias: false, alpha: false, depth: false, stencil: false });
    this.mode = 'webgl'; this.gl = gl; r.setPixelRatio(1); r.info.autoReset = false;
    r.debug.onShaderError = (gl, prog, vs, fs) => {
      let msg = 'SHADER ERROR ' + (gl.getProgramInfoLog(prog) || '');
      for (const s of [vs, fs]) { const log = (gl.getShaderInfoLog(s) || '').replace(/\0/g, '').trim(); if (!log) continue; const src = gl.getShaderSource(s).split('\n');
        msg += '\n' + log; for (const m of [...log.matchAll(/ERROR: \d+:(\d+)/g)].slice(0, 4)) { const n = +m[1]; for (let i = Math.max(1, n - 1); i <= n + 1; i++) msg += `\n  ${i === n ? '>' : ' '} ${i}: ${(src[i - 1] || '').slice(0, 240)}`; } }
      this.shaderError = msg; console.error(msg);
    };
    const real = r.render; this.collect = null;
    r.render = (s, c) => { if (!s.userData.engine) (this.active?.seen ?? this.creating?.seen)?.add(s); if (this.collect) { this.collect.push(r.compileAsync(s, c)); return; } real.call(r, s, c); };
    this.resetRenderer(); this.post = new Post(r); [this.f.w, this.f.h] = TIERS[this.tier]; r.setSize(this.f.w, this.f.h, false); this.post.resize(this.f.w, this.f.h, 0); this.post.compile();
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onLost(); });
    this.canvas.addEventListener('webglcontextrestored', () => this.onRestored());
  }
  resetRenderer() { const r = this.renderer; r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = true; r.localClippingEnabled = false; r.setClearColor(0, 1); }
  initCanvas() { this.mode = 'canvas'; this.renderer = null; this.canvas.width = 1280; this.canvas.height = 720; this.f.w = 1280; this.f.h = 720; this.fb = new FallbackRenderer(this.canvas.getContext('2d', { alpha: false })); this.snap = document.createElement('canvas'); this.snap.width = 1280; this.snap.height = 720; }

  // ---------- public ----------
  api() {
    const E = this; return {
      get mode() { return E.mode; }, get current() { return E.current; }, get tier() { return E.tier; },
      show: id => E.show(id), setLevel(id, v) { E.levels[id] = Math.max(0, Math.min(1, +v)); }, getLevel: id => E.getLevel(id),
      setBrightness(v) { if (E.dim) E.dim.style.opacity = ((1 - Math.max(0, Math.min(1, v))) * .84).toFixed(3); },
      audio: { unlock: () => E.audio.unlock(), prepare: id => prepareAudio(E.byId.get(id)), setVolume: v => E.audio.setVolume(v), get unlocked() { return E.audio.unlocked; } },
      on(ev, fn) { (E.listeners[ev] ??= new Set()).add(fn); return () => E.listeners[ev].delete(fn); }, setPaused(b) { E.userPaused = !!b; E.applyPause(); },
      get touchable() { return E.touchable; }, touch: (x, y, phase) => E.touch(x, y, phase),
    };
  }
  emit(ev, ...a) { for (const fn of this.listeners[ev] || []) try { fn(...a); } catch (e) { console.error(e); } }
  getLevel(id) { return this.levels[id] ?? this.byId.get(id)?.slider?.def ?? .5; }

  show(id) {
    const def = this.byId.get(id); if (!def) return Promise.reject(new Error('unknown scene ' + id));
    if (id === this.current && !this.reload) return this.showing;
    this.reload = false; const token = ++this.token; this.current = id; this.phase = 'queued'; this.emit('change', id);
    this.hold(); this.teardown();
    const prev = this.loading; return this.showing = this.loading = this.load(def, token, prev);
  }
  hold() { // freeze what is on screen into a snapshot
    if (this.lost) return;
    if (this.mode === 'canvas') { this.snap.getContext('2d').drawImage(this.canvas, 0, 0); return; }
    const v = this.view; if (v.mode !== 2) { this.post.snapshot(v.post, v.mode, this.viewTex(), this.blend()); this.view = { mode: 1, hold: true, post: {} }; if (v.own) v.tex.dispose(); } this.mix = 1; this.renderer.setRenderTarget(null);
  }
  viewTex() { return this.view.hold ? this.post.snaps[this.post.snapIx].texture : this.view.tex; }
  // a time wrap starts dissolving at once, so motion does not seem to stop; scene changes ease in
  blend() { return this.wrapping ? Math.sin(Math.min(1, this.mix) * Math.PI / 2) : smooth(this.mix); }
  transition(view, dur, wrapping = false) { if (this.mode === 'webgl') { const v = this.view; this.post.snapshot(v.post, v.mode, this.viewTex(), this.blend()); this.renderer.setRenderTarget(null); } this.wrapping = wrapping; const old = this.view; this.view = view; this.mix = 0; this.mixDur = dur; if (old.own) old.tex.dispose(); this.dirty = true; }
  teardown() {
    this.audio.stop(); this.clock.reset(null); this.f.rare = this.f.thunder = null;
    if (this.pending) { this.pending.scope.abort(); this.pending = null; } // load() still owns it and releases it after its last use
    const a = this.active; this.active = null; if (!a) return;
    if (a.fallback) { this.fbTex?.dispose(); this.fbTex = null; return; }
    this.release(a);
  }
  // frees everything a scene made: exactly once, only when nothing will call the instance again
  release(a) {
    if (a.released) return; a.released = true; a.scope.abort();
    try { a.inst?.dispose?.(); } catch (e) { console.error('dispose failed: ' + a.def.id, e); }
    const seen = new Set(); for (const s of a.seen) disposeAny(s, seen); a.seen.clear(); a.scope.dispose(); this.renderer?.renderLists.dispose();
  }
  setPhase(p) { this.phase = p; this.onPhase?.(p); } // onPhase: tools/abort.mjs only
  async load(def, token, prev) {
    const alive = () => token === this.token; this.t = 0; this.level = this.getLevel(def.id);
    if (this.mode === 'canvas' || this.lost) return this.startFallback(def, token);
    const poster = posterBitmap(def.id, true).then(b => {
      if (!b) return; if (!alive() || this.active || this.lost || this.mode !== 'webgl') return b.close();
      const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.addEventListener('dispose', () => b.close());
      this.transition({ mode: 1, tex: t, own: true, post: {} }, POSTER_FADE);
    }).catch(e => console.warn('poster', e));
    await Promise.race([prev.catch(() => { }), sleep(4000)]); if (!this.manual) { await poster; await sleep(120); }
    if (!alive()) return;
    const scope = createEnv({ renderer: this.renderer, tier: this.tier, def }), rec = this.pending = this.creating = { def, scope, inst: null, seen: new Set() }; let inst = null; const t0 = performance.now();
    const gone = () => !alive() || this.lost, check = () => { if (gone()) throw new DOMException('scene aborted', 'AbortError'); };
    try {
      this.resetRenderer(); this.shaderError = null; this.setPhase('create'); check();
      const making = Promise.resolve(def.create(scope.env)); making.then(i => { if (rec.released && i !== rec.inst) i?.dispose?.(); }).catch(() => { }); // arrives after a time-out
      inst = rec.inst = await Promise.race([making, sleep(30000).then(() => { throw new Error('create timed out'); })]);
      check(); this.createMs = performance.now() - t0; this.post.resize(this.f.w, this.f.h, def.post?.samples ?? (def.kind === '3d' ? SAMPLES[this.tier] : 0));
      scope.env.tier = this.tier; inst.resize?.(this.f.w, this.f.h);
      this.setPhase('upload'); await scope.upload(); check(); this.setPhase('warm'); check(); await this.warm(def, inst, scope); check(); this.setPhase('first'); check();
      this.pending = this.creating = null; this.active = rec; this.fillF(0); // from here teardown() releases it
      inst.render(this.f, this.clearHdr());
      if (this.shaderError) throw new Error('shader failed to compile'); this.renderer.setRenderTarget(null); this.gl.flush(); await sleep(0); check(); this.readyMs = performance.now() - t0;
    } catch (e) {
      if (this.creating === rec) this.creating = null; if (this.pending === rec) this.pending = null;
      if (gone()) { if (this.active !== rec) this.release(rec); return; }
      console.error('SCENE FAILED ' + def.id + ' -> poster fallback:', e?.stack || e); this.failed[def.id] = String(e?.message || e);
      this.teardown(); this.release(rec); this.emit('error', def.id, e); return this.startFallback(def, token);
    }
    this.clock.reset(def, def.wrap || Infinity); if (this.manual) this.clock.nextRare = this.clock.nextThunder = Infinity;
    this.transition({ mode: 0, tex: null, post: def.post || {} }, LIVE_FADE); this.slow = null; this.readyAt = performance.now(); if (this.manual) this.mix = 1;
    this.audio.scene = def; this.audio.start(def); this.setPhase('live'); this.emit('ready', def.id);
  }
  // compile every program of the scene in parallel while the poster is still showing
  async warm(def, inst, scope) {
    const r = this.renderer, jobs = this.collect = []; this.fillF(0);
    try { inst.update(this.f); r.setRenderTarget(this.post.hdr); inst.render(this.f, this.post.hdr); r.setRenderTarget(this.post.hdr); for (const p of scope.passes) jobs.push(r.compileAsync(p.scene, p.camera)); } finally { this.collect = null; r.setRenderTarget(null); }
    await Promise.race([Promise.all(jobs), sleep(8000)]);
  }
  async startFallback(def, token) {
    const b = await posterBitmap(def.id, false).catch(() => null); if (token !== this.token) { b?.close(); return; }
    if (this.mode === 'webgl' && !this.lost) {
      if (!this.fbCanvas) { this.fbCanvas = document.createElement('canvas'); this.fbCanvas.width = 1280; this.fbCanvas.height = 720; this.fb = new FallbackRenderer(this.fbCanvas.getContext('2d', { alpha: false })); }
      this.fbTex?.dispose(); this.fbTex = new THREE.CanvasTexture(this.fbCanvas); this.fbTex.generateMipmaps = false; this.fbTex.minFilter = THREE.LinearFilter;
    }
    this.fb?.poster?.close?.(); if (this.fb) { this.fb.poster = b; this.fb.reset(); }
    this.active = { def, fallback: true }; this.clock.reset(def); if (this.manual) this.clock.nextRare = this.clock.nextThunder = Infinity;
    if (this.lost) return; this.transition({ mode: 1, tex: this.fbTex, post: {} }, LIVE_FADE); if (this.manual) this.mix = 1;
    this.audio.scene = def; this.audio.start(def); this.emit('ready', def.id);
  }

  // ---------- frame ----------
  fillF(dt) { const f = this.f; f.dt = dt; f.t = this.t; f.level = this.level; f.rare = this.clock.rare; f.thunder = this.clock.thunder; f.tier = this.tier; f.reduced = this.boot.reduced ?? this.mq.matches; return f; }
  clearHdr() { const r = this.renderer, h = this.post.hdr; r.setRenderTarget(h); r.setClearColor(0, 1); r.clear(); return h; }
  // def.wrap: the scene's time functions restart every `wrap` seconds. Freeze the last frame and dissolve it into the restarted scene.
  wrapStep(from) {
    const a = this.active, W = a && !a.fallback && a.def.wrap, c = this.clock; if (!W) { c.wrapIn = c.sinceWrap = Infinity; return; }
    const n = Math.floor(this.t / W); c.wrapIn = (n + 1) * W - this.t; c.sinceWrap = n > 0 ? this.t - n * W : Infinity;
    if (n === Math.floor(from / W)) return; if (this.manual) a.inst.render(this.f, this.clearHdr()); // tools step without drawing: f still is the last frame
    this.transition(this.view, WRAP_FADE, true);
  }
  advance(real) { // one time step, no drawing
    const dt = Math.min(.05, real), from = this.t; this.t += dt; this.wrapStep(from); const target = this.getLevel(this.current); this.level += (target - this.level) * (1 - Math.exp(-dt / .35)); if (Math.abs(target - this.level) < 1e-4) this.level = target;
    const ev = this.clock.step(Math.min(.25, real)); if (ev?.rare) this.audio.kit?.rare(ev.rare.kind, ev.rare.seed); if (ev?.thunder) this.audio.kit?.rare('thunder', ev.thunder.seed);
    this.mix = Math.min(1, this.mix + real / this.mixDur); this.fillF(dt); if (this.active && !this.active.fallback) this.active.inst.update(this.f);
  }
  draw() {
    const a = this.active; this.frames++;
    if (this.mode === 'canvas') { if (!a) return; this.fb.draw(a.def, this.f); const c = this.fb.ctx; if (this.mix < 1) { c.globalAlpha = 1 - smooth(this.mix); c.drawImage(this.snap, 0, 0); c.globalAlpha = 1; } return; }
    this.renderer.info.reset();
    if (a?.fallback) { this.fb.draw(a.def, this.f); this.fbTex.needsUpdate = true; }
    else if (a) a.inst.render(this.f, this.clearHdr());
    else if (this.mix >= 1 && !this.dirty) return; // holding a still picture while the next scene bakes
    this.dirty = this.mix < 1; const v = this.view; this.post.final(v.post, v.mode, this.viewTex(), this.blend(), null, this.manual ? 0 : this.frames % 61);
  }
  safeFrame(dt) {
    try { this.advance(dt); this.draw(); } catch (e) {
      const def = this.active?.def; console.error('SCENE FAILED while running ' + def?.id, e); if (!def || this.active.fallback) { this.emit('error', this.current, e); if (def) def.fallback = null; return; }
      this.failed[def.id] = String(e?.message || e); this.emit('error', def.id, e); this.hold(); this.teardown(); this.startFallback(def, this.token);
    }
  }
  tick = now => {
    this.rafId = 0; if (this.paused || this.lost) return; const real = Math.max(0, (now - (this.last ?? now)) / 1000); this.last = now;
    this.rafId = requestAnimationFrame(this.tick); this.safeFrame(Math.min(real, 1)); if (this.autoTier && real > 0) this.watch(real * 1000, now);
  };
  applyPause() {
    this.paused = this.userPaused || document.hidden; this.audio.pause(this.paused);
    if (this.paused) { cancelAnimationFrame(this.rafId); this.rafId = 0; } else if (!this.manual && !this.rafId && !this.lost) { this.last = undefined; this.slow = null; this.rafId = requestAnimationFrame(this.tick); }
  }
  // drop a tier after about 6 s of slow frames; undo if it did not help (the display itself is slow)
  watch(ms, now) {
    if (this.mode !== 'webgl' || !this.active || this.active.fallback || this.mix < 1 || now - this.readyAt < 3000) return;
    const s = this.slow ??= { a: [], bad: 0 }; s.a.push(ms); s.sum = (s.sum || 0) + ms; if (s.sum < 3000) return;
    const med = s.a.sort((a, b) => a - b)[s.a.length >> 1]; s.a = []; s.sum = 0; if (med < 21) { s.bad = 0; return; } if (++s.bad < 2) return; s.bad = 0;
    const i = ORDER.indexOf(this.tier); this.slowAt ??= med;
    if (i < 2) this.setTier(ORDER[i + 1]);
    else if (med > 90) { const d = this.active.def; this.hold(); this.teardown(); this.startFallback(d, this.token); }
    else { this.autoTier = false; if (med > this.slowAt * .92) this.setTier('high'); }
  }
  setTier(t) {
    if (this.mode !== 'webgl' || t === this.tier) return; this.tier = this.f.tier = t; const [w, h] = TIERS[t], a = this.active; this.f.w = w; this.f.h = h;
    this.renderer.setSize(w, h, false); this.post.resize(w, h, a && !a.fallback ? a.def.post?.samples ?? (a.def.kind === '3d' ? SAMPLES[t] : 0) : this.post.samples);
    if (a?.inst) { a.scope.env.tier = t; a.inst.setTier?.(t); a.inst.resize?.(w, h); this.fillF(0); } this.dirty = true; this.draw();
  }
  layout() { const W = innerWidth, H = innerHeight, w = Math.max(W, H * 16 / 9); this.canvas.style.width = Math.ceil(w) + 'px'; this.canvas.style.height = Math.ceil(w * 9 / 16) + 'px'; }

  // ---------- touch ----------
  // Scenes with def.touch react to a finger on the picture. x,y: 0..1 in the scene's own picture, y up; phase: down | move | up
  get touchable() { const a = this.active; return !!(a && a.def.touch && !a.fallback && a.inst.touch && !this.paused && !this.lost && this.mix > .5); }
  touch(clientX, clientY, phase = 'down') {
    if (!this.touchable) return false; const r = this.canvas.getBoundingClientRect(), p = { x: (clientX - r.left) / r.width, y: 1 - (clientY - r.top) / r.height, phase };
    const hit = this.active.inst.touch(p, this.f); if (hit) try { this.audio.kit?.touch?.(p, hit); } catch (e) { console.warn('touch sound', e); } return !!hit;
  }

  // ---------- context loss ----------
  async onLost() {
    if (this.lost) return; this.lost = true; cancelAnimationFrame(this.rafId); this.rafId = 0; this.canvas.style.visibility = 'hidden'; const id = this.current;
    if (id && hasAsset('posters/' + id + '.webp')) { const u = URL.createObjectURL(await assetBlob('posters/' + id + '.webp')); this.stage.style.backgroundImage = `url(${u})`; }
    this.lostTimer = setTimeout(() => { if (!this.lost) return; console.warn('WebGL did not come back: Canvas mode'); this.token++; this.teardownLost(); this.replaceCanvas(); this.initCanvas(); this.lost = false; this.layout(); this.afterLoss(id); }, 4000);
  }
  onRestored() { if (!this.lost) return; clearTimeout(this.lostTimer); this.token++; this.teardownLost(); this.lost = false; this.resetRenderer(); this.canvas.style.visibility = ''; this.afterLoss(this.current); }
  teardownLost() { try { this.teardown(); } catch (e) { console.warn(e); } if (this.view.own) this.view.tex.dispose(); this.view = { mode: 2, post: {} }; this.mix = 1; }
  afterLoss(id) { this.reload = true; const p = id ? this.show(id) : Promise.resolve(); p.then(() => { this.stage.style.backgroundImage = ''; }); this.applyPause(); }

  // ---------- verifier / tools ----------
  debugApi() {
    const E = this; return {
      engine: E, boot: E.boot, scenes: E.scenes, THREE,
      info() { const m = E.renderer?.info.memory; return { mode: E.mode, gpu: E.gpu, scene: E.current, active: E.active?.def.id ?? null, fallback: !!E.active?.fallback, creating: !!E.pending, phase: E.phase, tier: E.tier, t: E.t, mix: E.mix, frames: E.frames, raf: E.rafId ? 1 : 0, paused: E.paused,
        memory: m ? { geometries: m.geometries, textures: m.textures, programs: E.renderer.info.programs.length } : null, calls: E.renderer?.info.render.calls, audio: E.audio.info(), rare: E.clock.rare?.kind ?? null, thunder: !!E.clock.thunder, nextRareIn: E.clock.nextRare - E.clock.time, nextThunderIn: E.clock.nextThunder - E.clock.time, failed: E.failed, createMs: E.createMs, readyMs: E.readyMs }; },
      show: id => E.show(id), setTier: t => { E.autoTier = false; E.setTier(t); }, unlock: () => E.audio.unlock(),
      forceRare(kind) { const r = E.clock.start(kind); E.audio.kit?.rare(r.kind, r.seed); return r.kind; }, forceThunder() { const r = E.clock.strike(); E.audio.kit?.rare('thunder', r.seed); },
      fastForward(sec) { const n = E.clock.log.length; for (let i = 0; i < sec * 10; i++) E.clock.step(.1); return E.clock.log.slice(n); },
      loseContext(restoreAfter) { const x = E.gl.getExtension('WEBGL_lose_context'); x.loseContext(); if (restoreAfter != null) setTimeout(() => x.restoreContext(), restoreAfter); },
      stepTo(t, { rare, p = .5, thunder } = {}) { // manual mode: deterministic pre-roll at 1/60 s, at most the last 30 s
        const dt = 1 / 60; let at = Infinity; if (rare) { const R = E.clock.def.rares.find(r => r.kind === rare); if (!R) throw new Error('unknown rare ' + rare + ', have: ' + E.clock.def.rares.map(r => r.kind)); const d = p * Math.min(10, R.dur ?? 8); t = Math.max(t, d + .1); at = t - d; } else if (thunder != null) { t = Math.max(t, thunder + .1); at = t - thunder; }
        E.t = Math.max(0, t - 30); E.level = E.getLevel(E.current); E.fillF(0); const n = Math.max(1, Math.round((t - E.t) / dt)); const live = E.active && !E.active.fallback; const warm = live && E.active.inst.feedback ? n : 90; let fired = false;
        for (let i = 0; i < n; i++) { if (!fired && E.t >= at - dt / 2) { fired = true; rare ? E.clock.start(rare) : E.clock.strike(); } E.advance(dt); if (live && i > n - warm) E.active.inst.render(E.f, E.clearHdr()); }
        E.draw(); return E.t;
      },
      async perf(n = 240) {
        const gl = E.gl, ext = gl?.getExtension('EXT_disjoint_timer_query_webgl2'), gpu = [], js = [], live = []; let calls = 0, tris = 0;
        const collect = async all => { while (live.length > (all ? 0 : 3)) { const q = live[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { await sleep(0); continue; } live.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && q.keep) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } };
        for (let i = -90; i < n; i++) { let q; if (ext) { q = gl.createQuery(); q.keep = i >= 0; gl.beginQuery(ext.TIME_ELAPSED_EXT, q); } const a = performance.now(); E.advance(1 / 60); E.draw(); const b = performance.now(); if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); live.push(q); gl.flush(); }
          if (i >= 0) { js.push(b - a); calls = Math.max(calls, E.renderer?.info.render.calls ?? 0); tris = Math.max(tris, E.renderer?.info.render.triangles ?? 0); } if (ext) await collect(false); else await sleep(0); }
        if (ext) await collect(true); const st = v => { if (!v.length) return null; v.sort((a, b) => a - b); return { median: +v[v.length >> 1].toFixed(3), p95: +v[Math.floor(v.length * .95)].toFixed(3), min: +v[0].toFixed(3) }; };
        return { gpu: st(gpu), js: st(js), jsMean: +(js.reduce((a, b) => a + b, 0) / js.length).toFixed(3), calls, tris, createMs: Math.round(E.createMs ?? 0), readyMs: Math.round(E.readyMs ?? 0), renderer: E.gpu, tier: E.tier, timer: !!ext };
      },
      async audioTest(opts) { const def = E.byId.get(opts.id); const r = await renderOffline(def, opts), b = r.buffer, sr = b.sampleRate, L = b.length, d = [b.getChannelData(0), b.getChannelData(1)]; let s = 0, pk = 0, w = [], ws = 0; const from = Math.floor(sr * 1);
        for (let i = from; i < L; i++) { const e = (d[0][i] ** 2 + d[1][i] ** 2) / 2; s += e; ws += e; pk = Math.max(pk, Math.abs(d[0][i]), Math.abs(d[1][i])); if ((i - from + 1) % Math.floor(sr / 2) === 0) { w.push(10 * Math.log10(ws / (sr / 2) + 1e-12)); ws = 0; } }
        const db = x => +(20 * Math.log10(x + 1e-9)).toFixed(1); const out = { rms: db(Math.sqrt(s / (L - from))), peak: db(pk), loudestHalfSecond: +Math.max(...w).toFixed(1), quietestHalfSecond: +Math.min(...w).toFixed(1), nodesStart: r.nodesStart, nodesMax: r.nodesMax, nodesEnd: r.nodesEnd, nodesAfterStop: r.nodesAfterStop };
        if (opts.pcm) { const i16 = new Int16Array(L * 2); for (let i = 0; i < L; i++) for (let c = 0; c < 2; c++) i16[i * 2 + c] = Math.max(-1, Math.min(1, d[c][i])) * 32767; let str = ''; const u = new Uint8Array(i16.buffer); for (let i = 0; i < u.length; i += 32768) str += String.fromCharCode(...u.subarray(i, i + 32768)); out.pcm = btoa(str); out.sr = sr; } return out; },
    }; }
}
