import * as THREE from 'three';
import { tileNoise, SKY_GLSL } from './shared/terrain.js';
import { trackZ, trackTable, TRACK_Y, ground } from './alps/track.js';

const HZ = .45, TW = 1.1, CAM = 34, TH = TW * .5625;
const LIGHT = /* glsl */`
uniform float uT,uL; uniform sampler2D tN;
float sunK(){ return mix(.10,1.12,smoothstep(0.,.85,uL)); }
vec3 sunC(){ return mix(vec3(.92,.96,1.),mix(vec3(1.),vec3(1.05,.99,.90),smoothstep(.6,1.,uL)),smoothstep(0.,.5,uL))*sunK(); }
vec3 skyC(){ return mix(vec3(1.02,.99,.95)*1.38,vec3(.97,.99,1.02),smoothstep(0.,.6,uL)); }
float cloudSh(vec2 p){ float n=texture(tN,p/vec2(5200.,4300.)+vec2(uT*.0011,uT*.0004)).b*.8+.2*texture(tN,p/vec2(1500.)+vec2(uT*.0021,0.)).a; float c=mix(.42,.60,smoothstep(.1,1.,uL)); return mix(.26,1.,smoothstep(c+.05,c-.07,n)); }
`;
const COMP = `const float HZ=${HZ}, TW=${TW}, CAM=${CAM}.;\n` + LIGHT + /* glsl */`
uniform sampler2D tSkyL,tSunL,tDist,tMask,tMS,tMU,tMG,tTrain;
${SKY_GLSL}
float undist(float v){ return 15.*exp2(v*11.); }
vec3 skyV(vec2 uv){ vec3 s=skyAt(uv,uT); vec3 g=mix(vec3(.50,.54,.60),vec3(.36,.40,.47),sat((uv.y-HZ)*2.)); float n=texture(tN,vec2(uv.x*.55+uT*.0008,uv.y*1.1)).b, m=texture(tN,vec2(uv.x*1.7+uT*.0011,uv.y*2.9)).a; g*=.72+.62*n+.18*m; return mix(g,s,smoothstep(.0,.55,uL)*.93+.07*uL); }
vec3 cap(vec3 c,float d,vec2 r,float cy){ // soft cloud wisps caught on the peaks, thicker when the sun is weak
  for(int i=2;i>=0;i--){ float fi=float(i),z=1500.+1500.*fi; if(d<z*.8) continue; float y=cy+r.y*z; float n=texture(tN,vec2(r.x*z/3600.+fi*.37+uT*.0007,y/1500.+fi*.21)).b*.7+.34*texture(tN,vec2(r.x*z/1100.+uT*.0016,y/640.)).a; float b=exp(-pow((y-mix(620.,760.,.5+.5*sin(fi*2.7))-60.*fi)/mix(330.,150.,uL),2.)); float a=smoothstep(mix(.40,.63,uL),mix(.70,.86,uL),n)*b*mix(.92,.62,uL)*smoothstep(z*.8,z*1.25,d); c=mix(c,(vec3(.52,.57,.64)+vec3(.42,.38,.33)*sunK())*(.70+.45*n),a); }
  return c; }
vec3 lit(vec3 a,vec3 b,float d,vec2 r,float sc,vec2 uv,float cy){ float s=cloudSh(vec2(r.x,1.)*d); vec3 c=a*skyC()+b*sunC()*s; float hz=1.-exp(-d/mix(9000.,26000.,uL)); c=mix(c,vec3(.44,.50,.58)*mix(.9,1.,uL),hz*.55*step(d,20000.)*(1.-sc)); c+=sc*skyV(uv); return cap(c,sc>.5?30000.:d,r,cy); }
void main(){ vec3 mk=texture(tMask,vUv).rgb; float cov=mk.g; vec2 r0=vec2((vUv.x-.5)*TW,(vUv.y-HZ)*TW*.5625); vec3 c=vec3(0);
  if(cov>.004){ float d=undist(texture(tDist,vUv).r); vec2 uv=vUv; float nearW=smoothstep(150.,40.,d)*(1.-mk.r); if(nearW>0.){ vec2 w=texture(tN,vec2(r0.x*d/46.+uT*.012,d/60.-uT*.004)).ba-.5; uv+=vec2(w.x*.0011+(texture(tN,vec2(r0.x*d/9.+uT*.035,r0.y*3.)).b-.5)*.0010,w.y*.0003)*nearW; }
    c=texture(tSkyL,uv).rgb/max(cov,.1); vec3 s=texture(tSunL,uv).rgb*1.6/max(cov,.1); c=lit(c,s,d,r0,mk.r/max(cov,.1),vUv,CAM)*cov; }
  if(cov<.996){ float Y=min(r0.y,-.0008), z=min(CAM/-Y,7000.); vec2 p=vec2(r0.x*z,z); float w=smoothstep(.46,.70,texture(tN,p/vec2(1300.,2300.)+vec2(uT*.0008,uT*.0003)).b+.25*(texture(tN,p/vec2(190.,520.)).a-.5));
    vec2 n=texture(tN,p/vec2(41.,57.)+vec2(uT*.007,uT*.005)).rg*.7+texture(tN,p.yx/vec2(15.,13.)+vec2(-uT*.013,uT*.009)).gr*.6+texture(tN,p/vec2(5.1,4.3)+vec2(uT*.022,-uT*.015)).rg*.45; vec2 s=n*mix(.016,.055,w);
    vec3 rc=vec3(0); float bl=mix(.006,.035,w); for(int i=0;i<3;i++){ vec2 u=vec2(vUv.x+s.x*.4/TW,2.*HZ-vUv.y+(s.y*1.8+(float(i)-1.)*bl)/(TW*.5625)); u.y=HZ+abs(u.y-HZ); u.y=min(u.y,.808); vec2 q=vec2(u.x,(u.y-HZ)/(389./1080.)); vec3 g=texture(tMG,q).rgb; vec2 rr=vec2((u.x-.5)*TW,(u.y-HZ)*TW*.5625); rc+=lit(texture(tMS,q).rgb,texture(tMU,q).rgb*1.6,undist(g.r),rr,g.g,u,-CAM)*(i==1?.44:.28); }
    float cs=-Y/sqrt(1.+Y*Y); float F=mix(fresnel(cs+max(s.y,0.)*.6,.02),.42,.30); float sh=cloudSh(p); vec3 deep=mix(vec3(.012,.105,.125),vec3(.030,.215,.215),smoothstep(700.,170.,z)); deep=deep*(.42*skyC()+.72*sunC()*sh)*(1.+.25*w); 
    c+=(1.-cov)*mix(deep,rc,F); }
  vec2 tq=vec2(vUv.x,(vUv.y-.26)/.17); if(tq.y>0.&&tq.y<1.){ vec4 t=texture(tTrain,tq); float v=t.a*(1.-smoothstep(.1,.9,mk.b)); c=mix(c,t.rgb/max(t.a,1e-3),v); }
  fragColor=vec4(c,1.); }`;

// ---- red train: lofted bodies, all detail drawn in the shader ----
const LEN = 17.4, GAP = 18.3, CARS = 5;
function carGeometry(nose) { // x along the car, y up, z across; nose: +1 / -1 / 0 = driving end
  const prof = [[1.18, .92], [1.33, 1.1], [1.36, 1.6], [1.36, 2.2], [1.33, 2.75], [1.22, 3.2], [.98, 3.52], [.6, 3.7], [0, 3.76]], ring = [...prof, ...prof.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  const xs = []; for (let i = 0; i <= 14; i++) xs.push(-LEN / 2 + LEN * i / 14); const P = [], I = [], n = ring.length, hl = LEN / 2;
  if (nose) for (const e of [.35, .8, 1.4, 2.1]) xs.push(nose * (hl - e)); xs.sort((a, b) => a - b);
  for (const x of xs) for (const [z, y] of ring) { let X = x, Z = z, Y = y; const d = nose ? hl - x * nose : 9; if (d < 2.2) { const k = 1 - d / 2.2; Z *= 1 - .16 * k * k; Y = y > 2 ? y - .42 * k * k * (y - 2) / 1.76 : y; X -= nose * k * Math.max(0, y - 1.7) * .62; } P.push(X, Y, Z); }
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const parts = [g]; for (const e of [0, xs.length - 1]) { const c = new THREE.BufferGeometry(), q = [], ix = []; for (let j = 0; j < n; j++) q.push(...P.slice((e * n + j) * 3, (e * n + j) * 3 + 3)); const m = q.length / 3; q.push(q[0], 2, 0); for (let j = 0; j < n - 1; j++) ix.push(j, j + 1, m); ix.push(n - 1, 0, m); c.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: m + 1 }, () => [e ? 1 : -1, .25, 0]).flat(), 3)); c.setIndex(ix); parts.push(c); }
  const box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); b.deleteAttribute('uv'); parts.push(b); };
  box(LEN - 7.5, .5, 2.1, 0, .72, 0); for (const s of [-1, 1]) { box(2.5, .42, 2.2, s * 5.9, .52, 0); for (const q of [-.85, .85]) box(.72, .72, 2.0, s * 5.9 + q, .36, 0); } box(GAP - LEN + .3, 2.3, 2.0, LEN / 2 + .3, 2.1, 0); box(2.6, .26, 1.5, 2.6, 3.86, 0); box(1.9, .22, 1.4, -4.2, 3.84, 0);
  if (nose) { for (const [a, b, w] of [[-.7, .55, .1], [.55, -.35, .1]]) { const c = new THREE.BoxGeometry(1.5, .06, .06); c.rotateZ(a > b ? -.62 : .62); c.translate(-nose * 4 + (a + b) / 2, 4.25, 0); c.deleteAttribute('uv'); parts.push(c); } box(.12, .06, 1.7, -nose * 4 - .55, 4.72, 0); }
  let nv = 0, ni = 0; parts.forEach(p => { nv += p.attributes.position.count; ni += p.index.count; }); const A = new Float32Array(nv * 3), N = new Float32Array(nv * 3), X = new Uint16Array(ni); let v = 0, k = 0; parts.forEach(p => { A.set(p.attributes.position.array, v * 3); N.set(p.attributes.normal.array, v * 3); for (const i of p.index.array) X[k++] = i + v; v += p.attributes.position.count; p.dispose(); });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(A, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setIndex(new THREE.BufferAttribute(X, 1)); return o;
}
const trainMat = env => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uL: { value: .5 }, tN: { value: null }, uNose: { value: 0 } },
  vertexShader: `precision highp float; in vec3 position,normal; uniform mat4 modelMatrix; out vec3 vL,vN,vW,vM; void main(){ vL=position; vM=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; float z=w.z; vec2 u=vec2(.5+w.x/(z*${TW}), ${HZ}+(w.y-${CAM}.)/(z*${TH})); gl_Position=vec4((u.x*2.-1.)*z,((u.y-.26)/.17*2.-1.)*z,(z-160.)/120.*z-z*.5,z); }`,
  fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; in vec3 vL,vN,vW,vM; out vec4 fragColor; ${env.glsl} ${LIGHT} uniform float uNose;
  void main(){ vec3 V=normalize(vec3(0,${CAM}.,0)-vW), n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 m=normalize(vM); vec3 L=normalize(vec3(-.80,.52,-.36)); vec3 fw=fwidth(vL)+1e-3; float ax=fw.x*.8,ay=fw.y*.8;
    vec3 a=vec3(.37,.016,.018); float side=step(abs(m.x),.6)*step(1.15,abs(vL.z)); float gl=0.; bool under=vL.y<.915;
    #define B(v,lo,hi,e) (smoothstep(lo-e,lo+e,v)*smoothstep(hi+e,hi-e,v))
    a=mix(a,vec3(.60,.58,.54),B(vL.y,1.36,1.46,ay)*side); a=mix(a,vec3(.075,.072,.075),smoothstep(3.02-ay,3.02+ay,vL.y)); a=mix(a,vec3(.11,.105,.10),smoothstep(1.02+ay,1.02-ay,vL.y));
    float d=uNose!=0.?${(LEN / 2).toFixed(2)}-vL.x*uNose:9.; float inr=smoothstep(7.95,7.75,abs(vL.x))*step(2.6,d); float w=abs(fract((vL.x+.9)/1.86)-.5)*1.86; float win=B(vL.y,1.88,2.72,ay)*smoothstep(.80+ax,.80-ax,w)*side*inr; float door=side*B(abs(abs(vL.x)-7.1),-.1,.62,ax)*step(2.9,d); win=mix(win,B(vL.y,1.7,2.72,ay)*smoothstep(.42+ax,.42-ax,abs(abs(vL.x)-7.1)),door); a=mix(a,a*.80,door*B(vL.y,1.05,2.95,ay)*.8);
    a=mix(a,vec3(.05,.012,.014),B(vL.y,1.76,2.84,ay)*side*inr*.55*(1.-door)); if(d<2.4){ win=max(win*step(1.9,d),B(vL.y,1.92,2.98,ay)*smoothstep(1.55,1.35,d)*step(vL.y,3.05)); a=mix(a,vec3(.60,.58,.54),B(vL.y,1.36,1.46,ay)); vec2 h=vec2(abs(vL.z)-.85,vL.y-1.42); gl+=smoothstep(.17,.11,length(h))*step(d,1.2)*1.6; }
    if(under){ a=vec3(.045,.042,.040); win=0.; }
    float s=cloudSh(vW.xz); float nl=max(dot(n,L),0.); if(under) nl*=.35; float up=.5+.5*n.y; vec3 amb=mix(vec3(.20,.21,.17),vec3(.42,.50,.64),up)*(under?.45:1.)*skyC(); vec3 sun=vec3(2.7,2.43,2.0)*sunC()*s; vec3 c=a*(amb+sun*nl); vec3 H=normalize(V+L); c+=sun*.05*pow(max(dot(n,H),0.),60.)*(1.-win);
    vec3 R=reflect(-V,n); vec3 env=mix(vec3(.10,.13,.07),mix(vec3(.55,.62,.72),vec3(.24,.36,.62),sat(R.y*1.5)),smoothstep(-.12,.10,R.y+.10*(vnoise(vec2(vW.x*.23,2.))-.5)))*skyC(); float F=fresnel(max(dot(n,V),0.),.06); c+=env*F*.5*(under?0.:1.); vec3 g=vec3(.020,.022,.024)+env*(.18+F)+vec3(.28,.19,.10)*.30*step(.35,hash11(floor((vL.x+.9)/1.86)+uNose*7.)); c=mix(c,g,win); c+=gl*vec3(1.,.93,.78);
    float t=length(vW-vec3(0,${CAM}.,0)); c=mix(c,vec3(.44,.50,.58),1.-exp(-t/9000.)); fragColor=vec4(c,1.); }` });

// time table: pass to the right, pause out of view, pass to the left, pause. The line is never empty for more than about 45 s.
const PASS = 46, WAIT = 26, CYCLE = 2 * (PASS + WAIT);
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function headAt(t) { const c = (t + 17) % CYCLE, run = u => { const e = .16; return u < e ? u * u / (2 * e) / (1 - e) : u > 1 - e ? 1 - (1 - u) ** 2 / (2 * e) / (1 - e) : (u - e / 2) / (1 - e); };
  const a = 88, b = 368 + CARS * GAP - 62; if (c < PASS) return a + (b - a) * run(c / PASS); if (c < PASS + WAIT) return b; if (c < 2 * PASS + WAIT) return b + (a - b) * run((c - PASS - WAIT) / PASS); return a; }

export default {
  id: 'alps', name: 'アルプス鉄道', kind: 'hybrid', why: '山・草原・石橋は実データと立体モデルから前もって精密に計算し、列車は本物の3Dモデルとして橋の上を走らせると、奥行きと光が自然になるため。',
  slider: { name: '日差し', icon: 'sun', def: .7 }, assets: ['sky_lit', 'sun_lit', 'dist', 'mask', 'mirror_sky', 'mirror_sun', 'mirror_g', 'clouds', 'cow'].map(n => `alps/${n}.webp`),
  credits: [{ what: '標高データ (3D Elevation Program)', source: 'U.S. Geological Survey', license: 'Public Domain', url: 'https://www.usgs.gov/3d-elevation-program' }, { what: '空 (kloofendal_48d_partly_cloudy_puresky)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky' }, { what: '木 (fir_sapling_medium)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/fir_sapling_medium' }, { what: '草 (grass_medium_01)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/grass_medium_01' }],
  post: { exposure: 1.02, bloom: .12, bloomThreshold: 1.3, vignette: .16, samples: 0 },
  async create(env) {
    const px = (n, srgb, o) => env.texture(`alps/${n}.webp`, { srgb, repeat: false, mips: false, ...o }), v = value => ({ value });
    const [sk, su, di, ma, ms, mu, mg, cl, cow, noise] = await Promise.all([px('sky_lit', true), px('sun_lit', true), px('dist', false), px('mask', false), px('mirror_sky', true, { mips: true }), px('mirror_sun', true, { mips: true }), px('mirror_g', false), px('clouds', true), px('cow', true, { mips: true, sprite: true }), tileNoise(env)]);
    let rt = null; const makeRT = tier => { const h = tier === 'low' ? 720 : tier === 'medium' ? 900 : 1080; return env.target(h / 9 * 16, Math.round(h * .17), { samples: 4, depth: true }); }; rt = makeRT(env.tier);
    const uT = v(0), uL = v(.5), q = env.quad(COMP, { tSkyL: v(sk), tSunL: v(su), tDist: v(di), tMask: v(ma), tMS: v(ms), tMU: v(mu), tMG: v(mg), tSky: v(cl), tN: v(noise), tTrain: v(rt.texture), uT, uL, uSkyR: v(new THREE.Vector4(HZ, 1, .08, 1 / 300)), uSkyK: v(new THREE.Vector4(1.2, 1.2, 1.2, .03)) });
    const X = trackTable(), xAt = s => { s = Math.max(0, Math.min(X.length - 1.01, s)); const i = Math.floor(s); return X[i] + (X[i + 1] - X[i]) * (s - i); };
    const scene = env.track(new THREE.Scene()), cam = new THREE.Camera(), cars = []; for (let i = 0; i < CARS; i++) { const nose = i === 0 ? 1 : i === CARS - 1 ? -1 : 0, m = trainMat(env); m.uniforms.uT = uT; m.uniforms.uL = uL; m.uniforms.tN = v(noise); m.uniforms.uNose = v(nose); const M = new THREE.Mesh(carGeometry(nose), m); M.frustumCulled = false; scene.add(M); cars.push(M); }
    const cows = [], r = env.rng('cows'); for (let i = 0; i < 7; i++) cows.push({ s: env.sprite(cow, { h: .06, anchor: [.417, .1667], frames: [8, 2] }), x: -7 + i * 3.7 + r() * 2.2, z: 121 - (i * 7.3 % 12) - r() * 2, k: r() > .45 ? 0 : 1, f: r(), v: .94 + .12 * r(), g: .92 + .14 * r() }); cows.sort((a, b) => b.z - a.z);
    let busy = false;
    return {
      update(f) { env.signal.throwIfAborted(); // engine may warm a scene that was cancelled during upload
        uT.value = f.t; uL.value = f.level; const h = headAt(f.t); busy = false;
        cars.forEach((M, i) => { const s = h - i * GAP - LEN / 2, a = xAt(s - 5.9), b = xAt(s + 5.9), za = trackZ(a), zb = trackZ(b); M.position.set((a + b) / 2, TRACK_Y + .2, (za + zb) / 2); M.rotation.y = -Math.atan2(zb - za, b - a); M.visible = Math.abs(M.position.x) < M.position.z * TW * .5 + 12; busy ||= M.visible; });
        const R = f.rare, al = R ? smooth(R.p / .16) * smooth((1 - R.p) / .18) : 0, K = .30 + .70 * smooth(f.level / .85);
        for (const c of cows) { if (!al) { c.s.set({ alpha: 0 }); continue; } const d = 1.12 * c.v * R.t, x = c.x - d, z = c.z - .10 * d, y = ground(x, z) - .02; const ph = ((d / 1.22 + c.f) % 1 + 1) % 1; c.s.set({ x: .5 + x / z / TW, y: HZ + (y - CAM) / z / TH, h: 3.1 / z / TH * c.g, frame: Math.floor(ph * 8) + 8 * c.k, alpha: al, tint: [K * .92, K * .92, K * (1.12 - .12 * f.level)] }); } },
      render(f, target) { const R = env.renderer; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); if (busy) R.render(scene, cam); q.render(target); if (f.rare) for (const c of cows) c.s.render(target); },
      setTier(t) { const o = rt; rt = makeRT(t); q.uniforms.tTrain.value = rt.texture; o.dispose(); },
    };
  },
  audio(a) {
    const rv = a.reverb({ dur: 3.2, tone: .35, wet: .35 }), air = a.wind({ gain: .17, freq: 380 }), leaf = a.noise('pink', { gain: .028, type: 'bandpass', freq: 2300, q: .5 }), lake = a.water({ gain: .07, freq: 520, rate: .6 }); a.drift(leaf, .016, 1.3); a.drift(lake, .03, 1.1);
    let lv = .7; a.every(3, 11, w => { if (a.rng() > .35 + .6 * lv) return; const p = a.rng() * 1.6 - .8, n = 2 + (a.rng() * 4 | 0), f = 2500 + 1400 * a.rng(), up = a.rng() > .5; for (let i = 0; i < n; i++) a.tone({ freq: f * (1 + (up ? 1 : -1) * .05 * i), glide: up ? 1.18 : .8, dur: .1 + .06 * a.rng(), attack: .02, gain: .0065 * (.5 + a.rng() * .5), pan: p, when: w + i * (.13 + .03 * a.rng()), to: rv }); }); // small birds
    const bell = (w, f, g, p) => { for (const [m, k, d] of [[1, 1, 1.1], [2.63, .45, .6], [4.1, .2, .35]]) a.tone({ freq: f * m, dur: d, attack: .004, gain: g * k, pan: p, when: w, to: rv }); };
    a.every(7, 19, w => { const f = 520 + 260 * a.rng(), p = a.rng() * 1.2 - .6; for (let i = 0, n = 1 + (a.rng() * 3 | 0); i < n; i++) bell(w + i * (.45 + .3 * a.rng()), f, .0045, p); }); // herd far away, now and then
    // wheels over rail joints while the train is on the bridge (same clock idea as the picture, softly)
    const roll = a.noise('brown', { gain: 0, type: 'lowpass', freq: 260 }), hum = a.noise('pink', { gain: 0, type: 'bandpass', freq: 520, q: .8 }), t0 = a.ctx.currentTime; let next = 0;
    a.every(.2, .2, w => { const c = (w - t0 + 17) % CYCLE, u = c < PASS ? c / PASS : c > PASS + WAIT && c < 2 * PASS + WAIT ? (c - PASS - WAIT) / PASS : -1, g = u < 0 ? 0 : Math.sin(Math.PI * u) ** 1.3; roll.set(.15 * g, .5); hum.set(.022 * g, .5); if (g > .15 && w >= next) { const p = c < PASS ? u * 1.4 - .7 : .7 - u * 1.4; for (const k of [0, .17]) a.burst({ type: 'bandpass', freq: 240, q: 1.6, dur: .1, decay: .03, attack: .004, gain: .10 * g, pan: p, when: w + k }); next = w + 1.55; } });
    return { level(v) { lv = v; air.set(.21 - .07 * v); air.setFreq(330 + 90 * v); }, rare() { const t = a.ctx.currentTime; for (let i = 0; i < 15; i++) { const u = a.rng(); bell(t + .8 + u * 8, [470, 560, 610, 700, 790][i % 5] * (1 + .01 * a.rng()), .011 * Math.sin(Math.PI * (.08 + .84 * u)), .1 - .5 * u + .3 * a.rng()); } for (const [d, f] of [[4.2, 128]]) { const l = a.filter('lowpass', 520, 1, rv); a.tone({ type: 'sawtooth', freq: f, glide: 1.12, dur: 1.3, attack: .3, gain: .010, pan: .1, when: t + d, to: l }); } } };
  },
  rares: [{ kind: 'cows', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) { const L = f.level - .7; fx.shimmer(.17, .565, .8, .1, .0012);
    if (L > 0) fx.light([255, 236, 190], L * .5); else { fx.light([118, 128, 146], L * .75); fx.mist(.14, .3, [176, 184, 196], -L * .55); fx.mist(.34, .14, [186, 194, 204], -L * .75); }
    fx.light([150, 162, 182], -.10 - .10 * Math.sin(f.t * .06)); // slow cloud shade
    if (f.rare) { const p = f.rare.p, a = Math.min(1, p * 7, (1 - p) * 6); for (let i = 0; i < 6; i++) fx.sprite(c => cowShape(c, i, f.t), .46 + i * .031 + .006 * Math.sin(i * 9) - .085 * p, .867 - .008 * (i * 5 % 3), .036, a); } } },
};
function cowShape(c, i, t) { // walking to the left, one unit = sprite height
  const k = i % 3, body = k ? '#c9bda8' : '#5b4531', leg = k ? '#b5a88f' : '#4d3a28'; c.fillStyle = 'rgba(20,30,10,.35)'; c.beginPath(); c.ellipse(.12, .44, .62, .06, 0, 0, 7); c.fill(); c.strokeStyle = leg; c.lineWidth = .085; c.lineCap = 'round';
  for (const [x, o] of [[-.36, 0], [-.27, 3.1], [.34, 1.6], [.44, 4.7]]) { const s = Math.sin(t * 5 + o + i) * .08; c.beginPath(); c.moveTo(x, .05); c.lineTo(x + s * .5, .24); c.lineTo(x + s, .42); c.stroke(); }
  c.fillStyle = body; c.beginPath(); c.moveTo(-.5, -.22); c.bezierCurveTo(-.1, -.3, .3, -.27, .52, -.24); c.bezierCurveTo(.62, -.1, .58, .1, .46, .14); c.bezierCurveTo(.2, .2, -.1, .22, -.38, .13); c.bezierCurveTo(-.5, .1, -.6, .02, -.66, -.06); c.bezierCurveTo(-.76, 0, -.84, .06, -.92, .06); c.bezierCurveTo(-.98, .02, -.92, -.08, -.8, -.2); c.bezierCurveTo(-.72, -.3, -.6, -.28, -.5, -.22); c.fill();
  if (k) { c.fillStyle = '#7d3f22'; c.beginPath(); c.moveTo(-.5, -.2); c.bezierCurveTo(-.3, -.28, -.15, -.2, -.2, -.05); c.bezierCurveTo(-.25, .05, -.42, .1, -.5, 0); c.closePath(); c.moveTo(.05, -.27); c.bezierCurveTo(.3, -.28, .6, -.26, .56, -.05); c.bezierCurveTo(.5, .06, .2, .04, .1, -.08); c.closePath(); c.fill(); } c.strokeStyle = leg; c.lineWidth = .025; c.beginPath(); c.moveTo(.55, -.2); c.quadraticCurveTo(.63, 0, .6, .2); c.stroke();
}
