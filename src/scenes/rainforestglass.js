// Hybrid: photographic (offline-rendered CC0 firs) forest layers with live fog, seen through a simulated wet pane.
import * as THREE from 'three';
import { createGlass, GLASS_GLSL } from './shared/glass.js';
import { soft } from './shared/soft.js';
import { levelled } from './shared/levels.js';

const BG = `uniform sampler2D tForest,tDepth,tBolt; uniform float uT,uLevel,uFlash,uBolt; uniform vec4 uBoltP;
void main(){ vec2 uv=vUv; float d0=texture(tDepth,uv).r; float sw=(1.-d0)*(1.-d0); uv.x+=sw*.0022*sin(uT*.55+uv.x*9.+uv.y*3.)*uv.y+sw*.0011*sin(uT*1.3+uv.x*31.);
  float d=texture(tDepth,uv).r; vec3 tree=texture(tForest,uv).rgb; tree=mix(tree,vec3(luma(tree)),.2)*vec3(.66,1.,.86)*.17;
  vec2 p=vec2(vUv.x*16./9.,vUv.y); float skyH=sat((vUv.y-.55)/.45);
  float cl=fbm(vec2(p.x*1.1-uT*.006,p.y*2.6+uT*.002),4); vec3 sky=mix(vec3(.36,.418,.42),vec3(.098,.130,.142),pow(skyH,.8)); sky*=1.+.62*cl*smoothstep(.0,.6,skyH+.15);
  // two banks of fog drifting at different depth; it gathers in the hollows between ridges
  float n1=fbm(vec2(p.x*1.5-uT*.016,p.y*3.8-uT*.004+2.),4), n2=fbm(vec2(p.x*2.6+uT*.021+7.,p.y*6.+uT*.006),4);
  float dn=mix(.72,1.15,uLevel); float od=dn*(pow(d,1.7)*2.7+.02); od*=1.+.55*n1*smoothstep(.1,.5,d)+.3*n2*(1.-d); od+=max(0.,n2+.05)*.75*smoothstep(.10,.34,d)*smoothstep(.75,.1,vUv.y)*dn;
  float veil=vnoise(vec2(p.x*46.+p.y*5.,p.y*1.6+uT*2.4))*vnoise(vec2(p.x*17.+p.y*2.,p.y*.9+uT*1.7)); od+=uLevel*.16*veil;
  vec3 fogC=mix(vec3(.32,.37,.375),vec3(.15,.20,.198),smoothstep(.62,.0,vUv.y)); float tr=exp(-od); 
  float isSky=smoothstep(.93,.985,d); vec3 bg=mix(fogC,sky,smoothstep(.36,.72,vUv.y));
  vec3 c=mix(bg,tree,tr*(1.-isSky));
  // lightning: a line far behind the ridges, its light soaks into cloud and fog
  vec2 b=(vUv-uBoltP.xy)/uBoltP.zw; vec2 q=vec2((vUv.x-uBoltP.x-uBoltP.z*.5)*16./9.,vUv.y-.86); float glow=exp(-dot(q,q)*3.2)*.8+.30;
  float back=mix(.10,1.,smoothstep(.15,.9,d)); c+=uFlash*vec3(.52,.62,.86)*glow*back*(.55+.45*sat(cl+.5))*.55;
  if(b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.){ float m=smoothstep(.80,.93,d); float bolt=texture(tBolt,b).r, hal=textureLod(tBolt,b,4.5).r, hal2=textureLod(tBolt,b,6.5).r; float fade=smoothstep(0.,.25,b.y)*.75+.25; vec2 e=smoothstep(vec2(0.),vec2(.12),b)*smoothstep(vec2(1.),vec2(.88),b); c+=uBolt*m*vec3(.80,.86,1.)*(bolt*5.*fade+(hal*1.1+hal2*1.3)*e.x); }
  fragColor=vec4(c,1); }`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 uD; uniform float uL; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); s+=textureLod(tSrc,vUv+uD*float(i),uL).rgb*k; w+=k; } fragColor=vec4(s/w,1); }`;
const PANE = GLASS_GLSL + `uniform sampler2D tBg,tSoft,tFog; uniform float uLevel,uFlash;
void main(){ Glass g=glass(vUv,mix(.40,.86,uLevel)+.30*fbm(vUv*vec2(4.,2.6)+9.,2)); vec2 a=vec2(9./16.,1.);
  vec3 clear=mix(textureLod(tBg,vUv,1.).rgb,texture(tSoft,vUv).rgb,.18);
  // condensation: a thin veil of tiny beads. scatters the view, thicker low and at the sides
  float big=fbm(vUv*vec2(3.2,2.4)+4.,3); float side=smoothstep(.55,.02,vUv.y)*.35+smoothstep(.32,.5,abs(vUv.x-.5))*.4; float co=sat(g.cond*(.20+side+.5*big)+.01); co=max(co,g.fog*(.72+.35*big)); float gr=hash21(floor(gl_FragCoord.xy/1.5))-.5;
  vec3 fog=texture(tFog,vUv).rgb; vec3 c=mix(clear,fog*1.03+.006,co*.80); c=mix(c,vec3(luma(textureLod(tFog,vUv,0.).rgb)*.55+.17)*vec3(.95,1.,1.02),g.fog*(.50+.35*big)); c*=1.+gr*.05*co;
  // contact shadow around large drops
  c*=1.-.16*g.edge;
  float r=length(g.n), k=g.cov; vec2 n=g.n*min(1.,1./max(r,1e-3));
  // each drop is a small wide-angle lens: the scene upside down inside it
  float bend=.10+.24*r*r; vec2 ru=vUv-n*a*mix(.16,bend*1.5,g.big)-vec2(0,n.y*.10); ru.y=mix(ru.y,.52-n.y*.46,.62); ru=clamp(ru,.004,.996);
  vec3 lens=textureLod(tBg,ru,mix(3.,2.2,g.big)).rgb; float rim=smoothstep(.60,1.02,r); lens*=mix(1.22,.30,rim*mix(.75,1.,sat(n.y*.6+.5)));
  vec2 hp=n-vec2(-.30,.44); float hi=exp(-dot(hp,hp)*30.)*.55+exp(-dot(n-vec2(.28,-.62),n-vec2(.28,-.62))*14.)*.20; lens+=hi*texture(tFog,vec2(.5,.8)).rgb*mix(.45,1.,g.big);
  c=mix(c,lens,k*mix(.72,.97,g.big));
  fragColor=vec4(c,1); }`;

const boltPaint = (rng, w, h) => ctx => {
  ctx.clearRect(0, 0, w, h); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#fff'; ctx.lineCap = ctx.lineJoin = 'round';
  const seg = (x, y, ang, len, wd, a, depth) => { const n = Math.ceil(len / 10); let drift = 0; ctx.globalAlpha = a; for (let i = 0; i < n; i++) { const k = i / n; drift = drift * .72 + (rng() - .5) * 1.25; const an = ang + drift + (rng() < .1 ? (rng() - .5) * 1.1 : 0), L = 5 + 12 * rng(), nx = x + Math.sin(an) * L, ny = y + Math.cos(an) * L; ctx.lineWidth = Math.max(.7, wd * (1 - .55 * k)); ctx.globalAlpha = a * (depth ? 1 - .8 * k : 1); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke(); x = nx; y = ny; if (y > h) return;
      if (depth < 3 && rng() < (depth ? .035 : .055)) seg(x, y, ang + (rng() < .5 ? -1 : 1) * (.45 + .65 * rng()), len * (.16 + .3 * rng()) * (1 - .4 * k), wd * .5, a * .55, depth + 1); if (depth) ctx.globalAlpha = a * (1 - k); } };
  seg(w * (.42 + .16 * rng()), -4, (rng() - .5) * .3, h * 1.25, 3.4, 1, 0);
};

export default {
  id: 'rainforestglass', name: '雨の森', kind: 'hybrid',
  why: '森と霧は写真のような絵の層を重ね、ガラスの雨粒は1粒ずつ計算して背景を屈折させる方が、全部を3Dにするより本物に近いため。',
  wrap: 7200, touch: true, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '雨量', icon: 'rain', def: .55 }, thunder: true, rares: [],
  assets: ['rainforestglass/forest.webp', 'rainforestglass/depth.webp', 'rainforestglass/lo.webp', 'rainforestglass/hi.webp'],
  credits: [{ what: 'Fir Tree 01 (rendered to the forest layers)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/fir_tree_01' }],
  post: { exposure: 1.12, bloom: .22, bloomThreshold: 1, vignette: .3 },
  async create(env) {
    const [forest, depth] = await Promise.all([env.texture('rainforestglass/forest.webp', { repeat: false }), env.texture('rainforestglass/depth.webp', { repeat: false, srgb: false })]);
    const dim = { high: [1920, 1080], medium: [1600, 900], low: [1280, 720] }[env.tier] || [1920, 1080];
    const glass = await createGlass(env, { seed: 'rfg', w: dim[0], h: dim[1], max: env.tier === 'low' ? 700 : 1100, level: .55 });
    const V = x => ({ value: x }), bg = env.target(960, 540, { mips: true }), soft = env.target(480, 270), s2 = env.target(240, 136), fog = env.target(240, 136);
    const bolt = env.paint(1024, 1024, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); }, { srgb: false });
    const qB = env.quad(BG, { tForest: V(forest), tDepth: V(depth), tBolt: V(bolt), uT: V(0), uLevel: V(.5), uFlash: V(0), uBolt: V(0), uBoltP: V(new THREE.Vector4(.5, .5, .3, .5)) });
    const blur = (src, x, y, l) => env.quad(BLUR, { tSrc: V(src), uD: V(new THREE.Vector2(x, y)), uL: V(l) });
    const b1 = blur(bg.texture, 1.1 / 480, .8 / 270, 1), b2 = blur(bg.texture, 1.9 / 240, 0, 2), b3 = blur(s2.texture, 0, 1.9 / 136, 0);
    const pane = env.quad(PANE, { tBg: V(bg.texture), tSoft: V(soft.texture), tFog: V(fog.texture), tDrops: V(glass.drops), tWipe: V(glass.wipe), tMicro: V(glass.micro), uLevel: V(.5), uFlash: V(0) });
    let seed = -1, lv = .5;
    return {
      feedback: true, touch: p => glass.wipeAt(p),
      update(f) {
        const T = f.thunder; lv = f.level; let fl = 0, bo = 0;
        if (T) { if (T.seed !== seed) { seed = T.seed; const r = env.rng('b' + seed); bolt.redraw(boltPaint(r, 1024, 1024)); const w = .30 + .08 * r(); qB.uniforms.uBoltP.value.set(.16 + (.68 - w) * r(), .56, w, .46); }
          const e = (a, k, d) => T.t < a ? 0 : Math.min(1, (T.t - a) / k) ** 2 * (3 - 2 * Math.min(1, (T.t - a) / k)) * Math.exp(-Math.max(0, T.t - a - k) * d), end = 1 - Math.min(1, Math.max(0, (T.t - 2) / .5));
          fl = (e(0, .09, 2.5) + (T.seed > .5 ? .22 * e(.5, .14, 3) : 0)) * end * (f.reduced ? .35 : 1); bo = (e(0, .05, 3.4) + (T.seed > .5 ? .15 * e(.5, .14, 4) : 0)) * end; }
        const u = qB.uniforms; u.uT.value = f.t % 7200; u.uLevel.value = f.level; u.uFlash.value = fl; u.uBolt.value = bo; pane.uniforms.uLevel.value = f.level; pane.uniforms.uFlash.value = fl;
        if (f.dt) glass.step(f.dt, f.level);
      },
      render(f, target) { glass.draw(lv); qB.render(bg); b1.render(soft); b2.render(s2); b3.render(fog); pane.render(target); },
      resize(w, h) { glass.resize(w, h); },
    };
  },
  audio(a) {
    const to = soft(a), room = a.reverb({ dur: 3.8, tone: .12, wet: .9 }), glass = a.filter('lowpass', 2600, .4, to);
    const rain = a.rain({ gain: .2, freq: 3200, to }), far = a.noise('brown', { to, gain: .16, type: 'lowpass', freq: 420 }), wind = a.wind({ gain: .1, freq: 260, to }); a.drift(rain, .045, 1.4); a.drift(far, .05, .9);
    let rubAt = 0, lv = .5; a.every(.07, .5, w => { if (a.rng() > .35 + .65 * lv) return; const f = 900 + 1500 * a.rng(); a.burst({ type: 'bandpass', freq: f, q: 3 + 4 * a.rng(), dur: .06, decay: .010 + .012 * a.rng(), gain: .03 + .07 * a.rng() ** 3, pan: a.rng() * 1.6 - .8, to: glass, when: w }); }); // drops on the pane
    a.every(5, 13, w => a.tone({ freq: 620 + 500 * a.rng(), glide: .7, dur: .12, gain: .010, attack: .003, pan: a.rng() - .5, when: w, to: room })); // gutter drip
    return { level(v) { lv = v; rain.set(.07 + .25 * v); rain.setFreq(2300 + 2600 * v); far.set(.08 + .16 * v); wind.set(.07 + .08 * v); },
      touch(p, s) { if (p.phase === 'down') a.burst({ type: 'bandpass', freq: 520, q: .8, dur: .2, attack: .01, decay: .03, gain: .05, pan: p.x - .5 }); else if (a.ctx.currentTime - rubAt > .09) { rubAt = a.ctx.currentTime; a.burst({ type: 'bandpass', freq: 1500 + 700 * s, q: 1.2, dur: .22, attack: .05, decay: .05, gain: .020 + .03 * s, pan: p.x - .5 }); } }, // a fingertip on wet glass
      rare(kind, seed) { if (kind !== 'thunder') return; const t = a.ctx.currentTime + 1.7 + 1.6 * seed, r = a.rng(seed), low = a.filter('lowpass', 190, .5, to); // soft, late, rolling
        a.burst({ kind: 'brown', type: 'lowpass', freq: 130, q: .5, attack: .5, dur: 6, decay: 1.5, gain: .42, pan: seed - .5, when: t, to: low }); for (let i = 0; i < 6; i++) a.burst({ kind: 'brown', type: 'lowpass', freq: 90 + 90 * r(), q: .7, attack: .25 + .3 * r(), dur: 3.4, decay: .5 + .5 * r(), gain: .10 + .16 * r(), pan: r() * 1.2 - .6, when: t + .4 + i * .7 + r() * .5, to: low }); } };
  },
  fallback: { draw(fx, f) {
    levelled(fx, 'rainforestglass', f.level, .55); fx.mist(.45, .34, [150, 170, 178], .05 + .10 * f.level); fx.mist(.68, .3, [120, 140, 146], .03 + .10 * f.level); fx.rain(15 + 330 * f.level, .06 + .13 * f.level);
    const { ctx, w, h } = fx, t = f.t, n = 1 + Math.round(15 * f.level); // running drops with a bright lower edge
    for (let i = 0; i < n; i++) { const s = i * 7.31 + 1, per = 9 + (s * 3.7) % 8, k = t / per + (s * .37) % 1, c = Math.floor(k), p = k - c, x = ((s * 12.9898 + c * 4.1414) * 43.7) % 1, y = -.05 + 1.15 * (p + .035 * Math.sin(p * 23 + s) + .02 * Math.sin(p * 51)), r = (.006 + .004 * ((s * 1.7) % 1)) * h, X = (x + .004 * Math.sin(p * 9 + s)) * w, Y = y * h;
      const g = ctx.createLinearGradient(0, Y - h * .16, 0, Y); g.addColorStop(0, 'rgba(40,52,56,0)'); g.addColorStop(1, 'rgba(40,52,56,.12)'); ctx.fillStyle = g; ctx.fillRect(X - r * .4, Y - h * .16, r * .8, h * .16);
      const d = ctx.createLinearGradient(0, Y - r * 1.4, 0, Y + r); d.addColorStop(0, 'rgba(24,32,36,.85)'); d.addColorStop(.55, 'rgba(92,108,114,.8)'); d.addColorStop(1, 'rgba(186,202,208,.9)'); ctx.fillStyle = d; ctx.beginPath(); ctx.ellipse(X, Y, r, r * 1.3, 0, 0, 7); ctx.fill(); }
    if (f.thunder) { const T = f.thunder, e = Math.min(1, T.t / .09) * Math.exp(-Math.max(0, T.t - .09) * 2.5) * Math.max(0, 1 - Math.max(0, T.t - 2) * 2); fx.glow(.3 + .4 * T.seed, .12, .8, [150, 170, 225], .55 * e);
      let q = Math.floor(T.seed * 1e6) | 1; const r = () => (q = Math.imul(q, 48271) >>> 0 & 0x7fffffff) / 0x7fffffff; ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; const go = (x, y, end, wd, an) => { ctx.beginPath(); ctx.moveTo(x, y); while (y < end) { x += (r() - .5 + an) * h * .017; y += h * .011; ctx.lineTo(x, y); if (wd > 1.4 && r() < .12) { const px = x, py = y; ctx.lineWidth = wd; ctx.stroke(); go(px, py, Math.min(end, py + h * (.04 + .09 * r())), wd * .5, r() < .5 ? -.8 : .8); ctx.beginPath(); ctx.moveTo(px, py); } } ctx.lineWidth = wd; ctx.stroke(); };
      ctx.strokeStyle = `rgba(205,218,255,${.8 * e})`; go((.3 + .4 * T.seed) * w, 0, h * .30, 2.2, 0); }
  } },
};
