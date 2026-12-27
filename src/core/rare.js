// Low-frequency events. Policy: every 2-5 min, <=10 s, never two at once, cancelled on scene switch,
// at least 90 s after a switch. Thunder has its own 45-90 s clock (start to start, never below 45).
const MIN_AFTER_SWITCH = 90, RARE = [120, 300], THUNDER = [45, 90], THUNDER_DUR = 2.5;
export const WRAP_FADE = 4; // seconds of dissolve when a scene restarts its time (def.wrap)

export class RareClock {
  constructor(random = Math.random) { this.random = random; this.def = null; this.reset(null); }
  between([a, b]) { return a + (b - a) * this.random(); }
  // draws the next wait; moves it out of the way of a coming time wrap, staying inside the policy range
  wait(range, dur, min = range[0]) {
    const d = Math.max(min, this.between(range)), a = this.wrapIn - dur - 1, b = this.wrapIn + WRAP_FADE + .5;
    return d > a && d < b ? (a >= min ? a : b) : d;
  }
  reset(def, wrapIn = Infinity) {
    this.wrapIn = wrapIn; this.sinceWrap = Infinity;
    this.def = def; this.rare = this.thunder = null; this.time = 0; this.log = [];
    this.nextRare = def?.rares?.length ? this.wait(RARE, 10, Math.max(MIN_AFTER_SWITCH, RARE[0])) : Infinity;
    this.nextThunder = def?.thunder ? this.wait(THUNDER, THUNDER_DUR) : Infinity;
  }
  pick() {
    const L = this.def.rares; let s = 0; for (const r of L) s += r.weight ?? 1;
    let x = this.random() * s; for (const r of L) if ((x -= r.weight ?? 1) <= 0) return r;
    return L[0];
  }
  start(kind) {
    const r = kind ? this.def?.rares?.find(r => r.kind === kind) : this.pick();
    if (!r) throw new Error('unknown rare: ' + kind);
    const dur = Math.min(10, r.dur ?? 8);
    this.rare = { kind: r.kind, p: 0, t: 0, dur, seed: this.random() };
    this.nextRare = this.time + this.wait(RARE, 10);
    this.log.push({ at: this.time, kind: r.kind, dur });
    return this.rare;
  }
  strike() {
    this.thunder = { t: 0, dur: THUNDER_DUR, seed: this.random() };
    this.nextThunder = this.time + this.wait(THUNDER, THUNDER_DUR);
    this.log.push({ at: this.time, kind: 'thunder', dur: THUNDER_DUR });
    return this.thunder;
  }
  // returns {rare?, thunder?} for things that started in this step
  step(dt) {
    let ev = null; this.time += dt;
    if (this.rare) { this.rare.t += dt; this.rare.p = this.rare.t / this.rare.dur; if (this.rare.p >= 1) this.rare = null; }
    if (this.thunder) { this.thunder.t += dt; if (this.thunder.t >= this.thunder.dur) this.thunder = null; }
    const fading = this.sinceWrap < WRAP_FADE; // safety net when slow frames let the two clocks drift apart
    if (!this.rare && this.time >= this.nextRare && !fading && this.wrapIn > 10.2) (ev ??= {}).rare = this.start();
    if (!this.thunder && this.time >= this.nextThunder && !fading && this.wrapIn > THUNDER_DUR + .2) (ev ??= {}).thunder = this.strike();
    return ev;
  }
}
