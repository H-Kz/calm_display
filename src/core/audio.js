import { rng } from './rng.js';

// ---------- shared, lazily built buffers (one set per sample rate, so they can be made before there is an AudioContext) ----------
const cache = new Map();
const buf = (ctx, key, make) => { let m = cache.get(ctx.sampleRate); if (!m) cache.set(ctx.sampleRate, m = new Map()); if (!m.has(key)) m.set(key, make()); return m.get(key); };

function finish(b, rms, crest = 0) { // equal loudness, no DC
  let s = 0, n = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); let m = 0; for (const v of d) m += v; m /= d.length; for (let i = 0; i < d.length; i++) { d[i] -= m; s += d[i] * d[i]; } n += d.length; }
  const k = rms / Math.sqrt(s / n || 1); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) { d[i] *= k; if (crest) d[i] = crest * rms * Math.tanh(d[i] / (crest * rms)); } } return b;
}
function noiseBuffer(ctx, kind) {
  const sr = ctx.sampleRate, L = Math.floor(sr * 9.7), X = Math.floor(sr * .5), b = ctx.createBuffer(2, L, sr), r = rng('n' + kind);
  for (let c = 0; c < 2; c++) {
    const t = new Float32Array(L + X); let a = 0, b1 = 0, b2 = 0, br = 0;
    for (let i = 0; i < t.length; i++) { const w = r() * 2 - 1;
      if (kind === 'pink') { a = .99765 * a + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; t[i] = a + b1 + b2 + w * .1848; }
      else if (kind === 'brown') { br = br * .9985 + w * .05; t[i] = br; } else t[i] = w; }
    const d = b.getChannelData(c); d.set(t.subarray(0, L)); // equal-power tail over head = seamless loop
    for (let i = 0; i < X; i++) { const k = i / X * Math.PI / 2; d[i] = t[i] * Math.sin(k) + t[L + i] * Math.cos(k); }
  }
  return finish(b, .2);
}
function driftBuffer(ctx) { // slow random curve -1..1, periodic
  const sr = 3000, T = 44, b = ctx.createBuffer(1, sr * T, sr), d = b.getChannelData(0), r = rng('drift'); let pk = 0;
  for (const [n, amp] of [[7, 1], [19, .6], [47, .3]]) { const v = Array.from({ length: n }, () => r() * 2 - 1);
    for (let i = 0; i < d.length; i++) { const x = i / d.length * n, k = Math.floor(x), f = x - k, u = f * f * (3 - 2 * f); d[i] += amp * (v[k % n] * (1 - u) + v[(k + 1) % n] * u); } }
  for (const v of d) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= pk; return b;
}
// many tiny events summed into a loop: natural texture for the price of one source
function grains(ctx, key, T, perSec, rms, crest, make) {
  return buf(ctx, key, () => { const sr = ctx.sampleRate, L = Math.floor(sr * T), b = ctx.createBuffer(2, L, sr), r = rng(key), l = b.getChannelData(0), q = b.getChannelData(1);
    for (let i = 0; i < perSec * T; i++) { const at = Math.floor(r() * L), pan = r(), gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2), g = make(r, sr);
      for (let k = 0; k < g.n; k++) { const v = g.f(k), j = (at + k) % L; l[j] += v * gl; q[j] += v * gr; } }
    return finish(b, rms, crest); });
}
const bubbles = ctx => grains(ctx, 'bubbles', 8.3, 55, .1, 6, (r, sr) => { // decaying, slightly rising sines (gas bubbles)
  const f0 = 260 * Math.pow(9, Math.pow(r(), 1.5)), tau = .004 + 7 / f0 * (.4 + r()), a = Math.pow(r(), 2.5) * Math.pow(300 / f0, .45), up = .03 + .25 * r(); let ph = 0;
  return { n: Math.floor(tau * 6 * sr), f: k => { const t = k / sr; ph += 2 * Math.PI * f0 * (1 + up * t / tau * .3) / sr; return a * Math.sin(ph) * Math.exp(-t / tau) * Math.min(1, k / 40); } }; });
const drops = ctx => grains(ctx, 'drops', 7.1, 420, .1, 5, (r, sr) => {
  const a = Math.pow(r(), 5), tau = .0006 + .0035 * r() * r(), f = 1500 + 6500 * r(), w = r() * 6; let y = 0;
  return { n: Math.floor(tau * 7 * sr), f: k => { y += .6 * ((r() * 2 - 1) - y); return a * Math.exp(-k / sr / tau) * (.55 * y + .45 * Math.sin(w + 2 * Math.PI * f * k / sr)) * Math.min(1, k / 8); } }; });
const pops = ctx => grains(ctx, 'pops', 11.3, 9, .05, 11, (r, sr) => { // wood fire
  const a = Math.pow(r(), 3.2) + .03, tau = .0012 + .009 * Math.pow(r(), 2), c = .12 + .6 * r(); let y = 0;
  return { n: Math.floor(tau * 7 * sr), f: k => { y += c * ((r() * 2 - 1) - y); return a * y * Math.exp(-k / sr / tau); } }; });
function impulse(ctx, dur, tone) {
  return buf(ctx, 'ir' + dur + '_' + tone, () => { const sr = ctx.sampleRate, n = Math.floor(sr * dur), b = ctx.createBuffer(2, n, sr), r = rng('ir');
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = tone * Math.pow(1 - t, 1.5) + .02; y += k * ((r() * 2 - 1) - y); d[i] = y * Math.exp(-6 * t) * Math.min(1, i / (sr * .012)); } }
    return b; });
}

// ---------- one kit per scene ----------
export class AudioKit {
  constructor(ctx, dest, seed = 1) {
    this.ctx = ctx; this.nodes = new Set(); this.timers = []; this.lift = 1; this.dead = false; this.at = 0;
    this.bus = ctx.createGain(); this.bus.gain.value = 0; this.bus.connect(dest);
    this.api = this.makeApi(rng('audio' + seed)); this.handle = null; this.last = -1;
  }
  fade(v, tc) { const g = this.bus.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tc); }
  begin(def, level) { this.handle = def.audio?.(this.api) || null; this.handle?.level?.(level); this.last = level; this.fade(1, .8); }
  tick(level) {
    if (this.dead) return; const now = this.ctx.currentTime;
    if (Math.abs(level - this.last) > .002) { this.last = level; this.handle?.level?.(level); }
    for (const t of [...this.timers]) { if (t.next < now - 1) t.next = now; let guard = 0;
      while (t.next < now + .15 && guard++ < 40 && this.timers.includes(t)) { this.at = Math.max(t.next, now); t.fn(this.at); this.at = 0; t.next += t.min + (t.max - t.min) * this.api.rng(); } }
  }
  rare(kind, seed) { if (!this.dead) this.handle?.rare?.(kind, seed); }
  touch(p, s) { if (this.dead) return; this.lift = 2.8; try { this.handle?.touch?.(p, s); } finally { this.lift = 1; } } // an answer to the finger stands out from the bed
  sources() { let n = 0; for (const x of this.nodes) if (typeof x.stop === 'function') n++; return n; }
  kill() {
    if (this.dead) return; this.dead = true; this.timers.length = 0; this.handle = null;
    for (const n of this.nodes) { n.onended = null; try { n.stop?.(); } catch { } try { n.disconnect(); } catch { } } this.nodes.clear(); this.bus.disconnect();
  }
  makeApi(random) {
    const K = this, ctx = this.ctx, track = n => { if (K.dead) { try { n.stop?.(); } catch { } n.disconnect?.(); } else K.nodes.add(n); return n; };
    const out = track(ctx.createGain()); out.connect(this.bus);
    const G = (v = 1, to = out) => { const g = track(ctx.createGain()); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type = 'lowpass', freq = 1000, q = .7, to = out) => { const f = track(ctx.createBiquadFilter()); f.type = type; f.frequency.value = freq; f.Q.value = q; if (to) f.connect(to); return f; };
    const loop = (b, rate = 1) => { const s = track(ctx.createBufferSource()); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, random() * b.duration); return s; };
    const glide = (p, v, tc = .4) => p.setTargetAtTime(v, ctx.currentTime, tc);
    const N = kind => buf(ctx, kind, () => noiseBuffer(ctx, kind));
    const P = x => x?.gain instanceof AudioParam ? x.gain : x; // a voice stands for its gain
    const voice = (o, src, gain, filter) => Object.assign(o, { src, node: gain, gain: gain.gain, filter, freq: filter?.frequency ?? src.frequency, q: filter?.Q,
      set(v, tc) { glide(gain.gain, v, tc); return o; }, setFreq(v, tc) { glide(o.freq, v, tc); return o; } });
    const oneShot = (srcs, all, when, end) => { srcs.forEach(s => { s.stop(end); }); srcs[0].onended = () => all.forEach(n => { n.disconnect(); K.nodes.delete(n); }); };
    const start = w => Math.max(ctx.currentTime, w ?? (K.at || ctx.currentTime + .005));
    const panTo = (pan, to) => { const p = track(ctx.createStereoPanner()); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(to); return p; };

    const a = {
      ctx, out, rng: s => s === undefined ? random() : rng(s), track,
      gain: G, filter: F,
      noise(kind = 'pink', { gain = .1, type, freq = 800, q = .7, to = out, rate = 1 } = {}) { const g = G(gain, to), f = type ? F(type, freq, q, g) : null, s = loop(N(kind), rate); s.connect(f || g); return voice({}, s, g, f); },
      osc(type = 'sine', freq = 110, gain = .05, to = out) { const s = track(ctx.createOscillator()), g = G(gain, to); s.type = type; s.frequency.value = freq; s.connect(g); s.start(); return voice({}, s, g, null); },
      lfo(target, freq = .1, depth = .1, offset) { const p = P(target); if (offset !== undefined) p.value = offset; const s = track(ctx.createOscillator()); s.frequency.value = freq; const g = G(depth, null); s.connect(g); g.connect(p); s.start(); return g; },
      drift(target, depth = .1, rate = 1) { const g = G(depth, null); loop(buf(ctx, 'drift', () => driftBuffer(ctx)), rate).connect(g); g.connect(P(target)); return g; },
      every(min, max, fn) { const t = { min: Math.max(.02, min), max: Math.max(.02, max), fn, next: ctx.currentTime + min * random() + (max - min) * random() }; K.timers.push(t); return () => { K.timers = K.timers.filter(x => x !== t); }; },
      burst({ type = 'bandpass', freq = 1200, q = 1, dur = .2, gain = .1, pan = 0, decay = dur / 4, attack = .002, kind = 'white', when, to = out } = {}) {
        if (K.dead) return; gain *= K.lift; const t = start(when), s = track(ctx.createBufferSource()), b = N(kind); s.buffer = b; const p = panTo(pan, to), g = G(0, p), f = F(type, freq, q, g); s.connect(f);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + attack, decay); s.start(t, random() * (b.duration - dur - .1)); oneShot([s], [s, f, g, p], t, t + attack + Math.max(dur, decay * 6)); },
      tone({ freq = 440, dur = 1, gain = .05, type = 'sine', attack = .01, pan = 0, glide: gl = 1, when, to = out } = {}) {
        if (K.dead) return; gain *= K.lift; const t = start(when), s = track(ctx.createOscillator()), p = panTo(pan, to), g = G(0, p); s.type = type; s.frequency.setValueAtTime(freq, t); if (gl !== 1) s.frequency.exponentialRampToValueAtTime(freq * gl, t + dur);
        s.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setTargetAtTime(0, t + attack, Math.max(.005, (dur - attack) / 5)); s.start(t); oneShot([s], [s, g, p], t, t + dur + .05); },
      reverb({ dur = 2.5, tone = .5, wet = .5, to = out } = {}) { const c = track(ctx.createConvolver()); c.buffer = impulse(ctx, dur, tone); const i = G(1, null), w = G(wet, to); i.connect(c); c.connect(w); return i; },
      wind({ gain = .1, freq = 400, to = out } = {}) { // two bands, gusting irregularly and brightening with strength
        const g = G(gain, to), gust = G(.62, g); a.drift(gust, .36, .8);
        const lo = F('lowpass', freq, .3, gust), s = loop(N('pink')); s.connect(lo); a.drift(lo.frequency, freq * .4, .8);
        const hi = F('bandpass', freq * 2.1, 1.6, G(.35, gust)), s2 = loop(N('pink'), .83); s2.connect(hi); a.drift(hi.frequency, freq * .7, .55);
        return voice({}, s, g, lo); },
      water({ gain = .1, freq = 900, rate = 1, to = out } = {}) { // broadband rush + bubbles; freq = brightness, rate = liveliness
        const g = G(gain, to), f = F('bandpass', freq, .35, g), s = loop(N('pink')); s.connect(f); a.drift(f.frequency, freq * .25, 1.7);
        const b = G(1.1, g), b1 = loop(bubbles(ctx), rate), b2 = loop(bubbles(ctx), rate * .71); b1.connect(b); b2.connect(b); a.drift(b, .35, 2.3);
        return Object.assign(voice({}, s, g, f), { rate(v) { glide(b1.playbackRate, v); glide(b2.playbackRate, v * .71); } }); },
      rain({ gain = .1, freq = 5200, to = out } = {}) { // hiss of far drops + separate near drops
        const g = G(gain, to), f = F('lowpass', freq, .2, g), h = F('highpass', 500, .3, f); loop(N('pink')).connect(h);
        const d = G(.9, g), s = loop(drops(ctx)); s.connect(d); loop(drops(ctx), .77).connect(d); a.drift(d, .2, 1.3); return Object.assign(voice({}, s, g, f), { drops: d.gain }); },
      crackle({ gain = .2, rate = 1, to = out } = {}) { const g = G(gain, to), s = loop(pops(ctx), rate); s.connect(g); loop(pops(ctx), rate * .63).connect(g); return voice({}, s, g, null); },
    };
    return a;
  }
}

function softClip(ctx) { const s = ctx.createWaveShaper(), n = 1025, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .4 ? a : .4 + .4 * Math.tanh((a - .4) / .4)); } s.curve = c; return s; }

// Browsers allow sound only after a tap. Building the noise takes about 0.1 s, so it is done beforehand, in small steps, while the opening waits.
export function prepareAudio(def, sr = 48000) {
  if (typeof OfflineAudioContext === 'undefined' || !def?.audio) return;
  const ctx = new OfflineAudioContext(2, 128, sr), idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 60));
  const steps = [...['pink', 'brown', 'white'].map(k => () => buf(ctx, k, () => noiseBuffer(ctx, k))), () => buf(ctx, 'drift', () => driftBuffer(ctx)), () => { const k = new AudioKit(ctx, ctx.destination, def.id); try { k.begin(def, .5); } finally { k.kill(); } }];
  const next = () => { const s = steps.shift(); if (!s) return; try { s(); } catch (e) { console.warn('sound preparation', e); return; } idle(next); }; idle(next);
}

export class AudioEngine {
  constructor(engine) { this.engine = engine; this.ctx = null; this.kit = null; this.dying = new Set(); this.vol = 1; this.paused = false; }
  get unlocked() { return !!this.ctx && this.ctx.state !== 'closed' && (this.ctx.state === 'running' || this.wasRunning === true); }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return Promise.resolve(false);
      this.ctx = new AC({ latencyHint: 'playback' }); this.master = this.ctx.createGain(); this.master.gain.value = this.vol;
      this.master.connect(softClip(this.ctx)).connect(this.ctx.destination);
      this.timer = setInterval(() => this.kit?.tick(this.engine.level), 100);
    }
    if (this.paused) return Promise.resolve(false);
    return this.ctx.resume().then(() => { this.wasRunning = true; if (!this.kit && this.scene) this.start(this.scene); return true; }, () => false);
  }
  setVolume(v) { this.vol = Math.max(0, Math.min(1, v)); if (this.master) this.master.gain.setTargetAtTime(this.vol, this.ctx.currentTime, .1); }
  start(def) {
    this.stop(); this.scene = def; if (!this.ctx || !this.wasRunning || !def.audio) return;
    const k = this.kit = new AudioKit(this.ctx, this.master, def.id);
    try { k.begin(def, this.engine.level); } catch (e) { console.error('audio failed: ' + def.id, e); k.kill(); this.kit = null; }
  }
  stop() { // fade ~1 s, then hard stop and disconnect
    const k = this.kit; this.kit = null; this.scene = null; if (!k) return; k.timers.length = 0; k.fade(0, .22); this.dying.add(k); setTimeout(() => { k.kill(); this.dying.delete(k); }, 1200);
  }
  pause(p) {
    this.paused = p; if (!this.ctx) return; clearTimeout(this.pt); const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t);
    if (p) { g.setTargetAtTime(0, t, .05); this.pt = setTimeout(() => this.ctx.suspend(), 250); } else if (this.wasRunning) { this.ctx.resume(); g.setTargetAtTime(this.vol, t, .3); }
  }
  info() { const ks = [...this.dying]; if (this.kit) ks.push(this.kit); return { state: this.ctx?.state ?? 'none', buses: ks.length, nodes: ks.reduce((s, k) => s + k.nodes.size, 0), sources: ks.reduce((s, k) => s + k.sources(), 0), scene: this.kit ? this.scene?.id : null }; }
}

// used by tools/audio.mjs: the same kit in an OfflineAudioContext, with a.every() ticking on the audio clock
export async function renderOffline(def, { level = .5, dur = 20, rare, rareAt = 4, touch } = {}) {
  const sr = 44100, ctx = new OfflineAudioContext(2, sr * dur, sr), k = new AudioKit(ctx, ctx.destination, def.id); k.begin(def, level); k.bus.gain.cancelScheduledValues(0); k.bus.gain.value = 1; k.bus.gain.setValueAtTime(1, 0);
  k.tick(level); let fired = false; const start = k.nodes.size; let live = 0;
  for (let t = .1; t < dur - .05; t += .1) ctx.suspend(t).then(() => { if (rare && !fired && ctx.currentTime >= rareAt) { fired = true; k.rare(rare, .37); } if (touch && ctx.currentTime >= rareAt && ctx.currentTime < rareAt + 3) k.touch({ x: .3 + .15 * (ctx.currentTime - rareAt), y: .4, phase: ctx.currentTime < rareAt + .15 ? 'down' : 'move' }, 1); k.tick(level); live = Math.max(live, k.nodes.size); ctx.resume(); });
  const b = await ctx.startRendering(); const end = k.nodes.size; k.kill();
  return { buffer: b, nodesStart: start, nodesMax: live, nodesEnd: end, nodesAfterStop: k.nodes.size };
}
