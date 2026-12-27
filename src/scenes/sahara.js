import { levelled } from './shared/levels.js';
import * as THREE from 'three';
import { createStars } from './shared/stars.js';
const SKY = /* glsl */`
uniform sampler2D tSky; uniform float uT; uniform vec4 uMet; uniform vec4 uMet2;
void main(){ float h=(vUv.y-.345)/.655; vec3 m=pow(texture(tSky,vUv).rgb,vec3(2.2)); float l=luma(m);
  m=mix(vec3(l),m,.86); float ext=smoothstep(-.02,.42,h); vec3 c=m*vec3(.98,.96,1.10)*(.10+.62*pow(l,.42))*mix(vec3(.10,.065,.035),vec3(1.),ext)*1.22;
  c+=mix(vec3(.030,.033,.034),vec3(.0055,.0085,.0185),smoothstep(0.,.55,h))*(1.+.12*fbm(vec2(vUv.x*3.,vUv.y*7.),3)); // airglow
  c+=vec3(.022,.017,.010)*exp(-max(h,0.)*13.);
  if(uMet2.x>0.){ vec2 a=uMet.xy,d=uMet.zw-uMet.xy; vec2 p=(vUv-a)*vec2(1.7778,1.); d*=vec2(1.7778,1.); float L=length(d); vec2 t=d/L; float s=dot(p,t),q=abs(dot(p,vec2(-t.y,t.x))); float hd=uMet2.y*L, tail=uMet2.z*L;
    float k=smoothstep(hd-tail,hd,s)*step(s,hd); float w=mix(.00035,.00095,k); float prof=exp(-q*q/(w*w)); c+=uMet2.x*(vec3(.86,1.,.95)*pow(k,2.2)*prof*1.5+vec3(1.,.96,.88)*exp(-dot(p-t*hd,p-t*hd)/(.0013*.0013))*2.6);
    c+=uMet2.w*vec3(.45,.9,.72)*step(0.,s)*step(s,hd)*exp(-q*q/(.0016*.0016))*.09*smoothstep(0.,.3*L,s); }
  fragColor=vec4(c,1); }`;
const LAND = /* glsl */`
uniform sampler2D tBase,tMask; uniform float uT,uLevel;
void main(){ float al=texture(tMask,vec2(vUv.x,.5+vUv.y*.5)).r; al=smoothstep(.1,.95,al); if(al<=0.){ fragColor=vec4(0); return; }
  float ld=texture(tMask,vec2(vUv.x,vUv.y*.5)).r*10.; float dist=4.*exp2(ld); vec3 b=pow(texture(tBase,vUv).rgb,vec3(2.2))*.5;
  float l=luma(b), lit=smoothstep(.028,.12,l); vec3 c=mix(l*vec3(.62,.94,1.66)*.92,l*mix(vec3(.98,1.,1.02),vec3(1.20,1.0,.76),smoothstep(.06,.17,l))*mix(.68,1.20,smoothstep(.05,.21,l)),lit);
  c*=1.+.05*fbm(vec2(vUv.x*5.-uT*.012,vUv.y*9.),2);                       // thin high haze drifting over the moon
  vec3 air=vec3(.040,.043,.050); c=mix(c,air,1.-exp(-dist/mix(4200.,620.,uLevel*uLevel*.7+uLevel*.3)));  // more wind, more dust in the air
  fragColor=vec4(c*al,al); }`;
const SANDV = `precision highp float; in vec3 position; in vec3 aP; in vec3 aD; in vec4 aS; uniform mat4 uVP; uniform float uT,uLevel,uH; uniform vec3 uEye; out vec2 vP; out float vA;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=i.x+i.y*57.; return mix(mix(h1(a),h1(a+1.),f.x),mix(h1(a+57.),h1(a+58.),f.x),f.y); }
void main(){ bool crest=aD.x<-50.; float spd=mix(3.0,8.5,uLevel)*mix(.7,1.3,aS.y), life=crest?mix(.55,1.5,aS.z*aS.z):mix(1.2,2.4,aS.z); float x=uT/life+aS.x, a=fract(x), k=mod(floor(x),331.);
  float gust=n2(vec2(aP.x*.035-uT*.32+3.,aP.y*.022+uT*.05)); gust=smoothstep(mix(.55,.12,uLevel),mix(.90,.55,uLevel),gust*.75+.25*n2(vec2(uT*.21,aP.y*.01)));
  float s=a*life; vec3 p=aP, v; float r1=h1(k+aS.w*91.), r2=h1(k*1.7+aS.w*37.);
  if(crest){ p+=vec3(s*spd,(r1-.5)*1.6*s+s*.6,.04+.50*r2*r2*sqrt(s)*(.5+.8*uLevel)-.55*s*s); v=vec3(spd,.6,.22*r2-1.1*s); }
  else { p+=aD/1.2*s*spd*.8+vec3(0.,0.,.05+.12*r2); v=aD/1.2*spd; }
  v=normalize(v); float d=length(p-uEye); vec4 c0=uVP*vec4(p,1.); float len=(crest?2.6:1.4)*mix(.5,1.6,r1)*(.5+.5*uLevel); vec4 c1=uVP*vec4(p-v*len,1.);
  if(c0.w<1.||c1.w<1.){ gl_Position=vec4(3.); return; } vec2 a0=c0.xy/c0.w,a1=c1.xy/c1.w; vec2 t=(a0-a1)*vec2(1.7778,1.); float L=length(t)+1e-5; t/=L; vec2 nn=vec2(-t.y,t.x);
  float w=max((crest?.035+.16*a*(.3+r2):.03)*3.3/d,1.1/uH); float fine=min(1.,((crest?.035+.16*a*(.3+r2):.03)*3.3/d)/(1.1/uH)); vec2 o=(a0+a1)*.5+(t*position.y*(L*.5+w)+nn*position.x*w)*vec2(.5625,1.);
  vP=position.xy; vA=(crest?.34:.16)*gust*fine*smoothstep(0.,.10,a)*pow(1.-a,1.5)*mix(.35,1.45,uLevel)*smoothstep(5.,14.,d); gl_Position=vec4(o,0.,1.); }`;
const SANDF = `precision highp float; in vec2 vP; in float vA; out vec4 o; void main(){ float a=vA*exp(-vP.x*vP.x*2.8)*pow(1.-vP.y*vP.y,1.6); o=vec4(vec3(.205,.170,.130)*1.5*a,a*.8); }`;
const CAM = { pos: [60, -80, 17.978], yaw: 1, pitch: 6.5, hfov: 62 };
// drop the few sources on a small crest lying inside the big shadow: their sand seemed to come from nowhere
function keepVisible(d, vp) { let n = 0; const v = new THREE.Vector3(); for (let i = 0; i < d.length; i += 6) { v.set(d[i], d[i + 1], d[i + 2]).applyMatrix4(vp); const x = v.x * .5 + .5, y = .5 - v.y * .5; if (x > .64 && x < .80 && y > .82 && y < .93 && d[i + 3] < -50) continue; d.copyWithin(n * 6, i, i + 6); n++; } return n; }
export default {
  id: 'sahara', name: 'サハラの夜', kind: '3d', why: '砂丘は立体の起伏と月明かりの影で見え方が決まるため、3Dの地形として光を計算し、流れる砂も3D空間で動かす。',
  wrap: 3600, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '風と砂', icon: 'wind', def: .5 },
  assets: ['sahara/base.webp', 'sahara/mask.webp', 'sahara/sky.webp', 'sahara/stars.bin', 'sahara/sand.bin', 'sahara/lo.webp', 'sahara/hi.webp'],
  credits: [{ what: '天の川と星の位置・明るさ (Deep Star Maps 2020: milkyway_2020_8k_gal, hiptyc_2020_8k_gal)', source: 'NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC', license: 'Public domain (NASA)', url: 'https://svs.gsfc.nasa.gov/4851' },
    { what: '砂の写真素材 (sand_01)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/sand_01' }, { what: '砂丘の地形', source: '自作 (3D地形の事前レンダリング)', license: 'Original', url: '' }],
  post: { exposure: 1.12, bloom: .16, bloomThreshold: 1.2, vignette: .22, samples: 0 },
  async create(env) {
    const o = { srgb: false, repeat: false, mips: false }, [base, mask, sky, sb, sand] = await Promise.all([env.texture('sahara/base.webp', o), env.texture('sahara/mask.webp', o), env.texture('sahara/sky.webp', o), env.buffer('sahara/stars.bin'), env.buffer('sahara/sand.bin')]);
    const S = env.quad(SKY, { tSky: { value: sky }, uT: { value: 0 }, uMet: { value: new THREE.Vector4() }, uMet2: { value: new THREE.Vector4() } }), L = env.quad(LAND, { tBase: { value: base }, tMask: { value: mask }, uT: { value: 0 }, uLevel: { value: .5 } }, { transparent: true, blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
    const stars = createStars(sb, { gain: 3.6, horizon: -.33, extinction: .5 }), s1 = new THREE.Scene(), s2 = new THREE.Scene(), id = new THREE.Camera(); s1.add(stars);
    const cam = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(CAM.hfov * Math.PI / 360) * 9 / 16) * 180 / Math.PI, 16 / 9, .5, 5000), ya = CAM.yaw * Math.PI / 180, pi = CAM.pitch * Math.PI / 180, eye = new THREE.Vector3(...CAM.pos);
    cam.up.set(0, 0, 1); cam.position.copy(eye); cam.lookAt(eye.x + Math.sin(ya) * Math.cos(pi), eye.y + Math.cos(ya) * Math.cos(pi), eye.z + Math.sin(pi)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), d = new Float32Array(sand), n = keepVisible(d, vp), r = env.rng('sand'), ib = new THREE.InstancedInterleavedBuffer(d, 6), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aD', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => r()), 4)); g.instanceCount = env.tier === 'low' ? n * .6 | 0 : n;
    const sm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SANDV, fragmentShader: SANDF, side: THREE.DoubleSide, uniforms: { uVP: { value: vp }, uEye: { value: eye }, uT: { value: 0 }, uLevel: { value: .5 }, uH: { value: 1080 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const mesh = new THREE.Mesh(g, sm); mesh.frustumCulled = false; s2.add(mesh); let wt = 0, lap = 0;
    return {
      update(f) {
        wt += f.dt * (f.reduced ? .4 : 1); if (Math.floor(f.t / 3600) !== lap) { lap = Math.floor(f.t / 3600); wt = 0; }  S.uniforms.uT.value = f.t; L.uniforms.uT.value = f.t % 3600; L.uniforms.uLevel.value = f.level; sm.uniforms.uT.value = wt; sm.uniforms.uLevel.value = f.level; sm.uniforms.uH.value = f.h;
        const u = stars.material.uniforms; u.uT.value = f.t % 3600; u.uPx.value = f.h / 1080;
        const R = f.rare, m = S.uniforms.uMet2.value; if (R) { const s = R.seed, x = .22 + .5 * s, y = .90 - .10 * ((s * 7.3) % 1), dir = s > .5 ? -1 : 1; S.uniforms.uMet.value.set(x, y, x + dir * (.24 + .08 * ((s * 3.1) % 1)), y - .22 - .07 * ((s * 5.7) % 1));
          const q = Math.min(1, R.t / 1.5), e = q * (1.15 - .15 * q), b = Math.min(1, R.t / .22) * Math.max(0, 1 - Math.pow(Math.max(0, (R.t - .95) / .6), 1.5)), train = Math.min(1, R.t / .6) * Math.max(0, 1 - Math.max(0, R.t - 1.1) / 2.2); m.set(Math.max(b, 1e-4), e, .16 + .40 * Math.sin(Math.PI * Math.min(1, q * 1.05)), train * (1 - R.p)); } else m.set(0, 0, 0, 0);
      },
      render(f, target) { const r = env.renderer; S.render(target); r.setRenderTarget(target); r.render(s1, id); L.render(target); r.setRenderTarget(target); r.render(s2, id); },
    };
  },
  audio(a) {
    const w = a.wind({ gain: .26, freq: 260 }), low = a.noise('brown', { gain: .12, type: 'lowpass', freq: 130 }), sand = a.noise('white', { gain: .008, type: 'bandpass', freq: 5200, q: .8 }), moan = a.noise('pink', { gain: .05, type: 'bandpass', freq: 310, q: 7 });
    a.drift(low, .07, .6); a.drift(sand, .0065, 1.4); a.drift(moan, .045, .9); a.drift(moan.freq, 90, .5); let l = .5;
    a.every(7, 19, t => a.burst({ kind: 'pink', type: 'bandpass', freq: 420 + 300 * a.rng(), q: .6, dur: 6, attack: 1.8, decay: 1.4, gain: .04 + .07 * l, pan: a.rng() * 1.4 - .7, when: t }));
    return { level(v) { l = v; w.set(.13 + .26 * v); low.set(.08 + .08 * v); sand.set(.003 + .014 * v); moan.set(.03 + .05 * v); }, rare() { const rv = a.reverb({ dur: 4, tone: .5, wet: .5 }); for (let i = 0; i < 3; i++) a.tone({ freq: 1320 * [1, 1.25, 1.5][i], glide: .985, dur: 3.5, gain: .0035, attack: .5, pan: -.3 + .3 * i, to: rv, when: a.ctx.currentTime + .15 + i * .22 }); } };
  },
  rares: [{ kind: 'meteor', dur: 4, weight: 1 }],
  fallback: { draw(fx, f) {
    levelled(fx, 'sahara', f.level, .5);
    const l = f.level; fx.twinkle(70, .58); fx.mist(.70, .10 + .05 * l, [150, 140, 130], .03 + .05 * l); const { ctx, w, h } = fx; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 30 + 130 * l; i++) { const s = (i * .6180339) % 1, q = (i * .7548777) % 1, per = 2 + 2 * q, a = (f.t / per + s) % 1, y = .735 + .25 * s, x = .545 + .02 * Math.sin(y * 40) + a * (.012 + .030 * l) * (.5 + s), sc = .3 + s; ctx.strokeStyle = `rgba(200,170,135,${.08 * Math.sin(Math.PI * a)})`; ctx.lineWidth = 1 + sc; ctx.beginPath(); ctx.moveTo(x * w, (y + a * .012) * h); ctx.lineTo((x + .012 * sc) * w, (y + a * .012 + .002) * h); ctx.stroke(); }
    const R = f.rare; if (R) { const s = R.seed, x0 = .22 + .5 * s, d = s > .5 ? -1 : 1, q = Math.min(1, R.t / 1.5), b = Math.min(1, R.t / .22) * Math.max(0, 1 - Math.max(0, R.t - 1) / .7), hx = (x0 + d * .28 * q) * w, hy = (.12 + .25 * q) * h, tx = hx - d * .09 * w * Math.sin(Math.PI * q), ty = hy - .08 * h * Math.sin(Math.PI * q), g = ctx.createLinearGradient(tx, ty, hx, hy); g.addColorStop(0, 'rgba(210,240,230,0)'); g.addColorStop(1, `rgba(240,255,250,${b})`); ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke(); }
    ctx.restore(); } },
};
