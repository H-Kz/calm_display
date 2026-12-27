import * as THREE from 'three';
import { createStars } from './campfire/stars.js';
// Aurora = thin glowing sheets hanging along magnetic field lines. Each view ray is cut with the sheets in 3D and the light is
// integrated exactly along every step, so folds brighten where the sheet is seen edge-on, as in reality, without visible slices.
// Space: x right, y away, h height (1 = lower border, about 100 km). Camera: hfov 78, horizon at 30% of the picture height.
const AUR = /* glsl */`
uniform float uT,uLevel,uE; uniform vec3 uK; // brightness of the three sheets
const float TX=.80978;
vec3 ray(vec2 u){ return vec3((u.x*2.-1.)*TX,1.,max(.012,(u.y-.30)*2.*TX*.5625)); }
uniform sampler2D tN; float n1(float x){ return textureLod(tN,vec2(x/128.,.5),0.).r; } // smooth 1D noise, baked
float ga(float x){ return tanh(1.13*x+.09*x*x*x); } // about erf
void main(){ if(vUv.y<.50){ fragColor=vec4(0.,0.,0.,1.); return; } // behind the mountains everywhere
  vec3 d=ray(vUv); vec3 c=vec3(0.);
  float S=STEPS; float rough=0.;
  for(int k=0;k<3;k++){ if(uK[k]<.004) continue; float fk=float(k), t=uT*(1.+.25*fk), g0=0., x0=0., h0=1.; vec3 acc=vec3(0.); float veil=0.; float w=k==1?.040:.030;
    for(float i=0.;i<=S;i++){ float a=i/S, h=.965+1.25*a*(.45+.55*a); vec2 p=d.xy*h/d.z;
      // the sheet: a long sweep, big bends, and small folds that wander along it
      float x=p.x+.42*n1(p.y*.62+t*.021+fk*7.)+.10*n1(p.y*2.1-t*.05+fk*3.);
      float C=(k==0?2.95+.20*x:k==1?4.3-.25*x:2.05+.62*x)+.78*n1(x*.62-t*.017+fk*13.)+.30*n1(x*2.1+t*.043+fk*5.)+.085*n1(x*5.7-t*.11+fk*9.);
      float g=(p.y-C)/(1.+.25*p.y*.3);
      if(i>0.){ float dg=g-g0, ad=max(abs(dg),1e-4), dh=1.25/S*(.45+1.1*a); float seg=(ga(max(g,g0)/w)-ga(min(g,g0)/w))*w*.886/ad; float sv=exp(-g*g/.10);
        if(sv>.012){ float q=h-1.; veil+=smoothstep(-.035,.03,q)*exp(-max(q,0.)*6.)*(.4+.6*smoothstep(-.6,.5,n1((x+fk*11.)*.85-t*.045)))*sv*dh; }
        if(seg>.0008){
          float fr=sat(g0/(g0-g+(g0==g?1e-5:0.))), xc=mix(x0,x,fr), hc=mix(h0,h,fr); float s=xc+fk*11.; float r1=n1(s*9.+t*.10)*.5+.5, r2=n1(s*27.-t*.23)*.5+.5, r3=n1(s*71.+t*.5)*.5+.5, patchy=smoothstep(-.75,.55,n1(s*.85-t*.045)+.45*n1(s*2.3+t*.07)); // field-aligned rays
          vec3 fw=abs(x-x0)*vec3(9.,27.,71.); fw=exp(-fw*fw*.8); r1=mix(.5,r1,fw.x); r2=mix(.5,r2,fw.y); r3=mix(.5,r3,fw.z); // no beads where a sheet is seen edge-on
          float ry=mix(.62,1.,r1)*mix(.55,1.1,r2)*mix(.80,1.08,r3); float H=mix(.075,.26,sat(r1*r2*1.15+.25*uLevel*r1)); float q=hc-1.;
          float prof=smoothstep(-.035,.030,q)*exp(-max(q,0.)/H);
          vec3 col=mix(vec3(.085,1.,.36),vec3(.20,.62,.60),smoothstep(.10,.34,q)); col=mix(col,vec3(.50,.15,.60),smoothstep(.17,.55,q)); col=mix(vec3(.78,.20,.52),col,smoothstep(-.02,.055,q+.05*(1.-uLevel)));
          float lift=1.+.9*smoothstep(.2,.7,q); // the violet top is faint but wide
          acc+=col*lift*prof*ry*patchy*seg*dh/d.z; } }
      g0=g; x0=x; h0=h; }
    c+=uK[k]*(acc*23.+vec3(.07,.85,.34)*veil*.085); }
  c*=uE; float m=max(c.r,max(c.g,c.b)); c*=1./(1.+.34*m); fragColor=vec4(c,1.); }`;
const SKYC = /* glsl */`
uniform sampler2D tA; uniform float uT; uniform vec4 uUfo; uniform vec3 uGlow;
vec3 skyBase(vec2 u){ float h=max(0.,(u.y-.30)/.70); vec3 c=mix(vec3(.0125,.0215,.036),vec3(.0032,.0060,.0165),smoothstep(0.,.75,h)); c+=uGlow*(.005+.020*exp(-h*4.)); return c; }
vec3 ufo(vec2 u,float soft){ vec2 p=(u-uUfo.xy)*vec2(1.7778,1.); float d=length(p); return uUfo.z*(vec3(1.,.95,.84)*2.6*exp(-d*d/(.0020*.0020*soft))+vec3(.55,.8,1.)*.10*exp(-d/.010)); }`;
const SKY = SKYC + /* glsl */`void main(){ fragColor=vec4(skyBase(vUv)+textureLod(tA,vUv,0.).rgb+ufo(vUv,1.),1.); }`;
const LAND = SKYC + /* glsl */`
uniform sampler2D tBg,tFg; uniform vec3 uA,uB,uC; uniform float uLevel;
const vec2 CR=vec2(VLO,VHI); // rows of the picture covered by the mountain plate
vec4 land(vec2 u,float mn){ float y=(u.y-CR.x)/(CR.y-CR.x); if(y<=0.||y>=1.) return vec4(0.); y=clamp(y,.004,.996)*.25; vec2 k=vec2(u.x,y);
  float a=texture(tBg,k).r; vec3 L=vec3(texture(tBg,k+vec2(0,.75)).r,texture(tBg,k+vec2(0,.5)).r,texture(tBg,k+vec2(0,.25)).r); L=L*L; a=smoothstep(.06,.94,a);
  vec3 c=L.x*uA+L.y*uB+L.z*uC; float mist=exp(-max(0.,u.y-.302)*34.)*mn; c=mix(c,(uA+uB)*.055+uC*.10,.42*mist); return vec4(c*a,a); }
vec3 mirror(vec2 u){ u.x=clamp(u.x,.001,.999); u.y=clamp(u.y,.303,.995); vec4 l=land(u,.5); return (skyBase(u)+textureLod(tA,u,1.5).rgb+ufo(u,9.))*(1.-l.a)+l.rgb; }
void main(){ vec4 o; float mn=vUv.y>.29&&vUv.y<.45?.55+.45*fbm(vec2(vUv.x*5.-uT*.012,vUv.y*22.+uT*.006),2):.55;
  if(vUv.y<.3005){ float dn=.3005-vUv.y+.0012, Y=3./(dn*.911), X=(vUv.x*2.-1.)*.80978*Y; // lake surface, metres
    float far=smoothstep(10.,240.,Y); vec2 q=vec2(X,Y); float calm=smoothstep(-.35,.5,snoise(vec3(X*.012+3.,Y*.0045-uT*.006,uT*.012))); // wind lanes
    float r=snoise(vec3(q*vec2(.55,1.25)+vec2(uT*.10,-uT*.42),uT*.22))*.55+snoise(vec3(q*vec2(1.7,3.4)-vec2(uT*.16,uT*.70),uT*.35+9.))*.30*(1.-far)+snoise(vec3(q*vec2(.10,.24)+vec2(0.,-uT*.10),uT*.09))*.6;
    float amp=mix(.010,.0045,far)*mix(.35,1.25,calm)*smoothstep(0.,.03,dn); vec2 m=vec2(vUv.x+r*amp*.22,.3+(.301-vUv.y)*1.5+r*amp*1.35); float bl=mix(.004,.016,smoothstep(0.,.2,dn))*mix(.5,1.2,calm);
    float j=hash21(gl_FragCoord.xy)-.5; vec3 c=vec3(0.); for(int i=0;i<4;i++){ float e=(float(i)-1.5+j*.9)*.5; c+=mirror(m+vec2(0.,e*bl*1.6)); } c*=.25;
    float cosv=clamp(3./sqrt(Y*Y+9.),0.,1.), F=.06+.90*pow(1.-cosv,3.4); c=c*F*.90+vec3(.0010,.0030,.0042)+(uA+uB)*.0016; o=vec4(c,1.); 
    vec4 l=land(vUv,mn); o.rgb=o.rgb*(1.-l.a)+l.rgb; }
  else o=land(vUv,mn);
  vec2 k=vec2(vUv.x,clamp(vUv.y,.001,.999)/3.); float a=smoothstep(.05,.95,texture(tFg,k).r); if(a>0.){ float n=texture(tFg,k+vec2(0.,2./3.)).r, s=texture(tFg,k+vec2(0.,1./3.)).r; o=o*(1.-a)+vec4((n*n*(uA*.6+uB*.5)+s*s*uC)*.62*a,a); }
  fragColor=o; }`;
const ROWS = [250, 780];
const h1 = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, n1 = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i % 4096 + s) * (1 - u) + h1((i + 1) % 4096 + s) * u) * 2 - 1; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// brightness of the three sheets: slow waxing and waning, never all gone
function sheets(t, l, still) {
  const k = still ? .3 : 1, e = .30 + 1.05 * l;
  return [e * (1 + k * (.26 * n1(t * .045, 3) + .10 * n1(t * .21, 8))), e * .55 * (1 + k * (.4 * n1(t * .038, 21) + .1 * n1(t * .17, 5))), e * sm(.25, .9, l) * .62 * (1 + k * .55 * n1(t * .05, 40))];
}
// a small quiet light: drifts in, hesitates, then slips away
function light(p) { const x = p < .42 ? .20 + .30 * (1 - (1 - p / .42) ** 2) : p < .62 ? .50 + .012 * Math.sin((p - .42) / .2 * Math.PI) : .50 + .42 * ((p - .62) / .38) ** 2.4, y = .775 + .018 * Math.sin(p * 9) + (p > .62 ? .16 * ((p - .62) / .38) ** 2.2 : 0); return [x, y, sm(0, .10, p) * (1 - sm(.88, 1, p)) * (.85 + .15 * Math.sin(p * 40))]; }

export default {
  id: 'aurora', name: 'オーロラ', kind: '3d', why: 'オーロラは空に立つ薄い光の幕なので、3D空間で光の幕を計算すると、ひだの重なりや縦の筋が自然に出る。',
  wrap: 3600, // seconds until its time restarts; the engine dissolves over it
  slider: { name: 'オーロラの強さ', icon: 'aurora', def: .55 },
  assets: ['aurora/land.webp', 'aurora/fg.webp', 'aurora/stars.bin'],
  credits: [{ what: '雪山の地形 (アラスカ山脈の標高データ, 3D Elevation Program)', source: 'U.S. Geological Survey', license: 'Public domain', url: 'https://www.usgs.gov/3d-elevation-program' },
    { what: '星の位置・明るさ (Deep Star Maps 2020: hiptyc_2020_8k_gal)', source: 'NASA/Goddard Space Flight Center Scientific Visualization Studio', license: 'Public domain (NASA)', url: 'https://svs.gsfc.nasa.gov/4851' },
    { what: '針葉樹の3Dスキャン (fir_sapling)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/fir_sapling' }],
  post: { exposure: 1.1, bloom: .22, bloomThreshold: .9, vignette: .2, samples: 0 },
  async create(env) {
    const o = { srgb: false, repeat: false, mips: false }, [bg, fg, sb] = await Promise.all([env.texture('aurora/land.webp', o), env.texture('aurora/fg.webp', o), env.buffer('aurora/stars.bin')]);
    const nd = new Float32Array(2048), rn = env.rng('folds'), kn = Array.from({ length: 128 }, () => rn() * 2 - 1); for (let i = 0; i < 2048; i++) { const x = (i + .5) / 16, k = Math.floor(x), q = x - k, u = q * q * (3 - 2 * q); nd[i] = kn[k] * (1 - u) + kn[(k + 1) % 128] * u; }
    const noise = env.track(new THREE.DataTexture(new Uint16Array(nd.length).map((_, i) => THREE.DataUtils.toHalfFloat(nd[i])), 2048, 1, THREE.RedFormat, THREE.HalfFloatType)); noise.wrapS = THREE.RepeatWrapping; noise.magFilter = noise.minFilter = THREE.LinearFilter; noise.needsUpdate = true;
    const size = { high: [960, 540, 36], medium: [768, 432, 30], low: [512, 288, 28] }, make = tier => { const [w, h, n] = size[tier] || size.high; return { rt: env.target(w, h, { type: 'half', mips: true }), q: env.quad(AUR.replace('STEPS', n.toFixed(1)), { tN: { value: noise }, uT: { value: 0 }, uLevel: { value: .5 }, uE: { value: 1 }, uK: { value: new THREE.Vector3() } }) }; };
    const A = make(env.tier), ufo = { value: new THREE.Vector4(0, 0, 0, 0) }, glow = { value: new THREE.Vector3() }, uT = { value: 0 }, tA = { value: A.rt.texture }, shared = { tA, uT, uUfo: ufo, uGlow: glow };
    const S = env.quad(SKY, shared), L = env.quad(LAND.replace('VLO', (1 - ROWS[1] / 1080).toFixed(6)).replace('VHI', (1 - ROWS[0] / 1080).toFixed(6)), { ...shared, tBg: { value: bg }, tFg: { value: fg }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uLevel: { value: .5 } }, { transparent: true, blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
    const stars = createStars(sb, { gain: 2.0, horizon: -.38, extinction: .45 }), s1 = new THREE.Scene(), id = new THREE.Camera(); s1.add(stars); let at = 40, lap = 0;
    return {
      update(f) {
        at = (at + f.dt * (.75 + .7 * f.level) * (f.reduced ? .35 : 1)); if (Math.floor(f.t / 3600) !== lap) { lap = Math.floor(f.t / 3600); at = 40; } const t = f.t, k = sheets(at, f.level, f.reduced), u = A.q.uniforms; u.uT.value = at; u.uLevel.value = f.level; u.uE.value = 1; u.uK.value.set(k[0], k[1], k[2]); uT.value = t % 3600;
        const v = L.uniforms, a = k[0] * .60 + k[2] * .55, b = k[1] * .55 + k[0] * .16; v.uA.value.set(.15 * a, .76 * a, .41 * a); v.uB.value.set(.21 * b, .57 * b, .42 * b); v.uC.value.set(.050, .080, .150); v.uLevel.value = f.level; const g = a + b; glow.value.set(.10 * g, .75 * g, .36 * g);
        const su = stars.material.uniforms; su.uT.value = t % 3600; su.uPx.value = f.h / 1080; const R = f.rare; if (R) { const [x, y, i] = light(R.p); ufo.value.set(x, y, i, 0); } else ufo.value.z = 0;
      },
      render(f, target) { const r = env.renderer; A.q.render(A.rt); S.render(target); r.setRenderTarget(target); r.render(s1, id); L.render(target); },
    };
  },
  audio(a) {
    const w = a.wind({ gain: .29, freq: 300 }), low = a.noise('brown', { gain: .10, type: 'lowpass', freq: 140 }), firs = a.noise('pink', { gain: .030, type: 'bandpass', freq: 900, q: .5 }), lap = a.noise('pink', { gain: .012, type: 'bandpass', freq: 520, q: 1.1 });
    a.drift(low, .05, .7); a.drift(firs, .022, 1.1); a.drift(lap, .010, 2.6); const rv = a.reverb({ dur: 5, tone: .4, wet: .6 }); let l = .5;
    a.every(6, 15, t => a.burst({ kind: 'pink', type: 'bandpass', freq: 380 + 260 * a.rng(), q: .6, dur: 6, attack: 2, decay: 1.5, gain: .05, pan: a.rng() * 1.4 - .7, when: t }));
    a.every(9, 21, t => a.tone({ freq: [196, 220, 261.6, 293.7, 329.6][a.rng() * 5 | 0], glide: 1.004, dur: 8, attack: 3, gain: .0035 + .008 * l, pan: a.rng() - .5, to: rv, when: t })); // barely there
    return { level(v) { l = v; w.set(.29); low.set(.14); firs.set(.042); lap.set(.012); }, rare() { for (let i = 0; i < 2; i++) a.tone({ freq: 587.3 * [1, 1.5][i], glide: .97, dur: 6, gain: .004, attack: 1.4, pan: -.4 + .8 * i, to: rv, when: a.ctx.currentTime + .3 + i * 1.4 }); } };
  },
  rares: [{ kind: 'light', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const t = f.t, l = f.level, { ctx, w, h } = fx; fx.shimmer(.06, .71, .88, .2, .0012 + .0008 * l); fx.twinkle(50, .42); if (l < .55) fx.light([120, 160, 150], -(.55 - l) * .7);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; // soft upright rays wandering through the painted curtain
    for (let i = 0; i < 16; i++) { const x = (.10 + .72 * ((i * .618) % 1) + .03 * n1(t * .05, i * 9)) * w, a = Math.max(0, n1(t * .11, i * 31 + 5)) * (.05 + .13 * l), y0 = (.16 + .06 * n1(t * .03, i)) * h, y1 = (.44 + .03 * n1(t * .04, i + 50)) * h, W = (.02 + .02 * ((i * .37) % 1)) * w, g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(130,60,170,0)'); g.addColorStop(.35, `rgba(90,120,150,${a * .5})`); g.addColorStop(.85, `rgba(60,230,130,${a})`); g.addColorStop(1, 'rgba(60,230,130,0)'); ctx.fillStyle = g;
      for (const q of [1, .55, .25]) ctx.fillRect(x - W * q / 2, y0, W * q, y1 - y0); }
    ctx.restore();
    const R = f.rare; if (R) { const [x, y, a] = light(R.p); fx.glow(x, 1 - y, .010, [200, 225, 255], a * .7); fx.glow(x, 1 - y, .004, [255, 246, 225], a); }
  } },
};
