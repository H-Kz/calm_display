// A hand passing through plants: they lean the way it went, spring back and settle. Used by provence, mongolia and jungle.
// GLSL: vec3 brush(vec2 uv) = lean in screen direction (x right, y up, about -1..1) and how much is disturbed (0..1).
import * as THREE from 'three';
const N = 14, LIFE = 4.5;
export const brushGlsl = (tight = 150) => /* glsl */`
uniform vec4 uBr[${N}]; uniform vec2 uBd[${N}]; uniform vec2 uBn;
vec3 brush(vec2 uv){ vec3 o=vec3(0); if(uBn.x<.5) return o;
  for(int i=0;i<${N};i++){ vec4 b=uBr[i]; vec2 q=(uv-b.xy)*vec2(1.7778,1.4); float g=b.w*exp(-dot(q,q)*${tight.toFixed(1)}); float e=smoothstep(0.,.14,b.z)*exp(-b.z*1.0); vec2 k=uBd[i]+q*9.*(1.-step(.01,dot(uBd[i],uBd[i]))); o+=vec3(k*g*e*cos(b.z*4.6),g*e); }
  return vec3(o.xy/(1.+.55*length(o.xy)),o.z/(1.+.6*o.z)); }`;
export const BRUSH = brushGlsl();
export function createBrush() {
  const at = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 99, 0)), dir = Array.from({ length: N }, () => new THREE.Vector2()), born = new Float64Array(N).fill(-99), n = { value: new THREE.Vector2() };
  let next = 0, last = null;
  const add = (x, y, dx, dy, s, t) => { at[next].set(x, y, 0, s); dir[next].set(dx, dy); born[next] = t; next = (next + 1) % N; };
  return {
    uniforms: { uBr: { value: at }, uBd: { value: dir }, uBn: n },
    update(t) { let live = 0; for (let i = 0; i < N; i++) { const a = t - born[i]; if (a < 0 || a > LIFE) at[i].w = 0; else { at[i].z = a; live++; } } n.value.x = live; },
    touch(p, t, on = true) { // returns the strength for the sound
      if (p.phase === 'up' || !on) { last = null; return 0; }
      if (p.phase === 'down' || !last) { last = { x: p.x, y: p.y, t }; add(p.x, p.y, 0, 0, .8, t); return .6; }
      const dx = (p.x - last.x) * 16 / 9, dy = p.y - last.y, L = Math.hypot(dx, dy); if (L < .05) return 0;
      const v = Math.min(1, .55 + L / Math.max(.02, t - last.t) * .25); const n = Math.min(5, Math.ceil(L / .085)); for (let i = 1; i <= n; i++) { const k = (i - .5) / n; add(last.x + (p.x - last.x) * k, last.y + (p.y - last.y) * k, dx / L, dy / L, v, t); } last = { x: p.x, y: p.y, t }; return v;
    },
  };
}
// leaves and stalks sliding over each other under the hand
export const brushSound = (a, freq = 3200, gain = .1) => (p, s) => { const t = a.ctx.currentTime, q = p.x - .5; a.burst({ kind: 'pink', type: 'bandpass', freq: freq * (.85 + .3 * a.rng()), q: .6, dur: .5, attack: .05, decay: .10, gain: gain * s, pan: q, when: t }); a.burst({ type: 'bandpass', freq: freq * 1.7, q: .9, dur: .3, attack: .03, decay: .05, gain: gain * .35 * s, pan: q, when: t + .04 }); };
