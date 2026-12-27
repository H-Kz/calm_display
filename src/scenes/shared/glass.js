// Rain on a window pane, shared by rainforestglass and cafe. Units: pane height = 1, x = 0..16/9, y up.
// drops target: rg = lens normal * w, b = w (overlapping drops melt together), a = seed * w
// wipe target:  b = breath on the glass around a finger; r = condensation 0..1, g = fine-droplet cover 0..1 (both wiped by running drops and slowly grow back)
import * as THREE from 'three';
const AR = 16 / 9;

const MICRO = `
void cell(vec2 p,float s,float o,float keep,inout vec4 best){ vec2 g=p/s; g=rot2(o)*g; vec2 b=floor(g);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=b+vec2(i,j); vec2 h=hash22(c+o*17.3); float k=hash21(c*1.7+o); if(k>keep) continue; float r=mix(.13,.52,pow(hash21(c+3.1+o),2.6));
    vec2 d=(g-c-.5-(h-.5)*.8); d*=1.+.22*sin(atan(d.y,d.x)*2.+k*40.)*k; float l=length(d)/r; if(l<1.&&(1.-l*l)*r*s>best.w){ vec2 n=(d/r)*rot2(o); best=vec4(n,hash21(c+9.7+o),(1.-l*l)*r*s); } } }
void main(){ vec2 p=vec2(vUv.x*16./9.,vUv.y); vec4 b=vec4(0); cell(p,.0210,.3,.45,b); cell(p,.0118,1.1,.55,b); cell(p,.0062,2.2,.6,b); 
  fragColor=vec4(b.xy*.5+.5,b.z,b.w>0.?1.:0.); }`;
const VERT = `in vec3 position; in vec4 aA; in vec4 aB; out vec2 vP; out vec4 vB; uniform float uK;
void main(){ vP=position.xy*2.; vB=aB; vec2 q=vP*aA.z*uK; q.y*=q.y>0.?1.+aA.w:1.+aA.w*.25; vec2 p=(aA.xy+q)/vec2(${AR},1.); gl_Position=vec4(p*2.-1.,0,1); }`;
const DROP = `void main(){ vec2 p=vP; float s=vB.x*40., a=atan(p.y,p.x); p*=1.+vB.z*(.10*sin(a*2.+s)+.07*sin(a*3.+s*1.7)+.04*sin(a*5.+s*2.3)); if(p.y>0.) p.x*=1.+vB.y*p.y*.9; float d=dot(p,p); if(d>=1.) discard;
  float w=(1.-d)*(1.-d); fragColor=vec4(p*w,w,vB.x*w); }`;
const ERASE = `void main(){ float d=length(vP); if(d>=1.) discard; float e=1.-smoothstep(.45,1.,d); fragColor=vec4(e*vB.w,e*mix(.5,1.,vB.w),e*vB.w,0); }`;
const BREATH = `void main(){ float d=length(vP); if(d>=1.) discard; float e=(1.-d*d); fragColor=vec4(0,0,e*e*vB.w,0); }`;

export async function createGlass(env, { seed = 'glass', w, h, max = 900, crit = .0088, settle = 45, level = .5, clear = null }) {
  const { renderer } = env, R = env.rng(seed), D = [];
  const micro = await env.bake({ frag: MICRO, type: 'byte', tiles: [4, 2] });
  const drops = env.target(w, h, {}), wipe = env.target(960, 540, {});
  const A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.setAttribute('aA', A); geo.setAttribute('aB', B); geo.instanceCount = 0;
  const NF = 48, fA = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4), 4), fB = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4).map((_, i) => i % 4 === 3 ? 1 : 0), 4), fgeo = new THREE.InstancedBufferGeometry(); fA.setUsage(THREE.DynamicDrawUsage); fgeo.setAttribute('position', geo.attributes.position); fgeo.setIndex(geo.index); fgeo.setAttribute('aA', fA); fgeo.setAttribute('aB', fB); fgeo.instanceCount = 0; // finger strokes
  const mk = (frag, k, src, dst, geo_ = geo) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float;' + VERT, fragmentShader: 'precision highp float; in vec2 vP; in vec4 vB; out vec4 fragColor;' + frag, uniforms: { uK: { value: k } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: src, blendDst: dst, blendSrcAlpha: src === THREE.ZeroFactor ? THREE.ZeroFactor : THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const me = new THREE.Mesh(geo_, m); me.frustumCulled = false; const s = new THREE.Scene(); s.add(me); return env.track(s); };
  const sDrop = mk(DROP, 1.32, THREE.OneFactor, THREE.OneFactor), sErase = mk(ERASE, 1.75, THREE.ZeroFactor, THREE.OneMinusSrcColorFactor), sFing = mk(ERASE, 1, THREE.ZeroFactor, THREE.OneMinusSrcColorFactor, fgeo), cam = new THREE.Camera();
  let nf = 0, last = null, breath = null, trail = []; const bA = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), bB = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), bgeo = new THREE.InstancedBufferGeometry(); bgeo.setAttribute('position', geo.attributes.position); bgeo.setIndex(geo.index); bgeo.setAttribute('aA', bA); bgeo.setAttribute('aB', bB); bgeo.instanceCount = 1; const sBreath = mk(BREATH, 1, THREE.OneFactor, THREE.OneMinusSrcColorFactor, bgeo);
  const fade = env.quad('uniform float uK; void main(){ fragColor=vec4(0,0,uK,0); }', { uK: { value: 0 } }, { blending: THREE.CustomBlending, material: { blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor } }); let misty = 0;
  const grow = env.quad('uniform vec2 uG; void main(){ fragColor=vec4(uG,0,0); }', { uG: { value: new THREE.Vector2() } }, { blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor } });
  let acc = 0, imp = 0;
  const ok = clear || (() => true); // pane area that can hold drops
  const add = (x, y, r, o) => { if (D.length < max - 2 && ok(x, y, r)) { const d = { x, y, r, v: 0, s: R(), st: 0, next: r * 3, move: false, wait: 0, fresh: 1, k: .8 + .5 * R(), bead: false, ...o }; D.push(d); return d; } };
  const eat = d => { for (let j = D.length - 1; j >= 0; j--) { const e = D[j]; if (e === d || e.dead) continue; const dx = e.x - d.x, dy = e.y - d.y, q = (d.r + e.r) * .82; if (Math.abs(dy) > q || dx * dx + dy * dy > q * q) continue; if (e.r > d.r * 1.02 && !d.move) { e.r = Math.cbrt(e.r ** 3 + d.r ** 3); e.fresh = 1; d.dead = true; return; } const m = d.r ** 3 / (d.r ** 3 + e.r ** 3); d.x = d.x * m + e.x * (1 - m); d.r = Math.cbrt(d.r ** 3 + e.r ** 3); e.dead = true; } };
  function step(dt, lv) { misty = Math.max(0, misty - dt); if (breath && (breath.t += dt) > .8) breath = null; for (const q of trail) q.t += dt; while (trail.length && trail[0].t > 1.4) trail.shift();
    imp += dt * (3 + 44 * lv * lv + 14 * lv); while (imp > 1) { imp--; const big = Math.pow(R(), 5); add(R() * AR, R() * 1.04, .0015 + .0026 * R() + .0085 * big); }
    for (let i = 0; i < D.length; i++) { const d = D[i]; if (d.dead) continue;
      if (d.fresh) { d.fresh = 0; eat(d); if (d.dead) continue; }
      const rc = crit * d.k;
      if (!d.move) { d.r -= dt * (d.bead ? 2.6e-5 : 1.1e-5) * (1.4 - lv); d.st *= Math.exp(-dt * 1.2); d.v = 0; if (d.r < .0011) { d.dead = true; continue; } if (d.r > rc) { d.wait -= dt; if (d.wait <= 0) { d.move = true; d.dir = (R() - .5) * .2; d.seg = 0; } } }
      else { d.seg -= dt; if (d.seg <= 0) { d.seg = .25 + 1.6 * R() * R(); d.goal = R() < .3 ? .004 : (.03 + .20 * R()) * Math.min(1.7, d.r / rc); d.dir = d.dir * .5 + (R() - .5) * .22; } // stick, creep, run
        d.v += (d.goal - d.v) * Math.min(1, dt * (d.goal > d.v ? 3 : 7)); const dy = d.v * dt; d.y -= dy; d.x += d.dir * dy; d.r -= dy * .0052 * (1 + d.r * 20); d.next -= dy; d.st += (Math.min(.9, d.v * 5) - d.st) * Math.min(1, dt * 4);
        if (d.next <= 0) { d.next = d.r * (1.6 + 5.5 * R() * R()); add(d.x + (R() - .5) * d.r * .7, d.y + d.r * (1.5 + d.st), d.r * (.13 + .24 * R() * R()), { fresh: 0, bead: true }); }
        eat(d); if (d.r < rc * .62) { d.move = false; d.wait = 1 + 3 * R(); } if (d.y < -.05) d.dead = true; } }
    let n = 0; for (const d of D) if (!d.dead) D[n++] = d; D.length = n; acc += dt;
  }
  function fill() { const a = A.array, b = B.array; let i = 0; for (const d of D) { a[i] = d.x; a[i + 1] = d.y; a[i + 2] = d.r; a[i + 3] = d.st; b[i] = d.s; b[i + 1] = d.st; b[i + 2] = Math.min(1, d.r / .006) * (d.move ? .35 : 1); b[i + 3] = d.move ? 1 : 0; i += 4; }
    geo.instanceCount = D.length; A.clearUpdateRanges(); B.clearUpdateRanges(); A.addUpdateRange(0, i); B.addUpdateRange(0, i); A.needsUpdate = B.needsUpdate = true; }
  function stamp(lv) { if (acc > .2) { grow.uniforms.uG.value.set(acc / 70, acc / (22 - 9 * lv)); grow.render(wipe); if (misty) { fade.uniforms.uK.value = acc / 9; fade.render(wipe); } acc = 0; } renderer.setRenderTarget(wipe); renderer.render(sErase, cam); if (breath) { bA.array.set([breath.x, breath.y, .62, 0]); bB.array.set([0, 0, 0, .075]); bA.needsUpdate = bB.needsUpdate = true; renderer.render(sBreath, cam); } nf = 0; for (const q of trail) fA.array.set([q.x, q.y, q.r, 0], nf++ * 4); if (nf) { fgeo.instanceCount = nf; fA.needsUpdate = true; renderer.render(sFing, cam); nf = 0; } }
  // finger on the glass: x,y 0..1. Wipes mist and drops along the stroke; the water it pushed gathers at its lower end and runs down.
  function wipeAt(p, rad = .042) {
    const x = p.x * AR, y = p.y; if (p.phase === 'up') { if (last && last.v > .02 && ok(last.x, last.y - rad, .01)) add(last.x + (R() - .5) * rad * .6, last.y - rad * .85, Math.min(.0125, .006 + last.v * .010), {}); last = null; return 0; }
    if (!ok(x, y, rad * .6)) return 0; const from = p.phase === 'move' && last ? last : { x, y, v: .05, bx: x, by: y }, L = Math.hypot(x - from.x, y - from.y); if (p.phase === 'move' && last && L < rad * .15) return 0; const n = Math.min(16, 1 + Math.ceil(L / (rad * .45))); misty = 40; if (p.phase === 'down' || (!breath && Math.hypot(x - from.bx, y - from.by) > .26)) breath = { x, y, t: 0 };
    for (let i = 1; i <= n; i++) { const u = i / n, X = from.x + (x - from.x) * u, Y = from.y + (y - from.y) * u; if (!ok(X, Y, rad * .5)) continue; trail.push({ x: X, y: Y, r: rad * (1.75 + .15 * R()), t: 0 }); if (trail.length > NF) trail.shift(); for (const d of D) if ((d.x - X) ** 2 + (d.y - Y) ** 2 < (rad * .95) ** 2) d.dead = true; }
    last = { x, y, v: Math.min(.6, from.v + L), bx: breath && !breath.t ? x : from.bx, by: breath && !breath.t ? y : from.by }; return p.phase === 'down' ? 1 : Math.min(1, L * 12); }
  await Promise.all([renderer.compileAsync(sErase, cam), renderer.compileAsync(sFing, cam), renderer.compileAsync(sBreath, cam), renderer.compileAsync(sDrop, cam)]); await env.breathe(); // stops here if the scene was left meanwhile
  { renderer.setRenderTarget(wipe); const c = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0xffff00, 1); renderer.clear(); renderer.setClearColor(c, ca); // an evening of rain that already happened
    for (let i = 0; i < 260 + 380 * level; i++) add(R() * AR, R(), .0016 + .0025 * R() + .0075 * Math.pow(R(), 3.5));
    for (let i = 0, n = settle / .08; i < n; i++) { step(.08, level); if (i % 2 === 0) { fill(); stamp(level); } if (i % 40 === 39) { renderer.setRenderTarget(null); await env.breathe(); } } renderer.setRenderTarget(null); }
  return {
    micro, drops: drops.texture, wipe: wipe.texture, list: D, step, wipeAt,
    draw(lv) { fill(); stamp(lv); renderer.setRenderTarget(drops); renderer.clear(); renderer.render(sDrop, cam); },
    resize(a, b) { drops.setSize(a, b); },
  };
}
// GLSL: reads the three maps. n = lens normal (-1..1), cov = coverage 0..1, big = 1 for the large drops
export const GLASS_GLSL = `uniform sampler2D tDrops,tWipe,tMicro;
struct Glass{ vec2 n; float cov; float big; float cond; float edge; float fog; };
Glass glass(vec2 uv,float dens){ Glass g; vec4 w=texture(tWipe,uv); g.cond=w.r; g.fog=w.b; vec4 d=texture(tDrops,uv); g.big=smoothstep(.12,.24,d.b); vec4 m=texture(tMicro,uv);
  float mc=m.a*smoothstep(0.,.12,w.g*dens-m.b); g.n=mix((m.xy*2.-1.),d.rg/max(d.b,1e-4)*1.12,g.big); g.cov=max(g.big,mc*smoothstep(1.,.8,length(m.xy*2.-1.))); g.edge=smoothstep(.02,.16,d.b)*(1.-g.big); return g; }`;
