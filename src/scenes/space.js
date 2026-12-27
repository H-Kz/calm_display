import * as THREE from 'three';
import { sheet } from './campfire/sheet.js';
// Orbit view over East Asia and the Pacific at dawn. The globe is ray-traced analytically; its maps are NASA public domain images.
const evaSheet = sheet('space/astronaut.webp', 4, 4);
const EARTH = /* glsl */`
uniform sampler2D tDay,tNight,tCloud; uniform float uLon,uT,uLevel,uLights,uCl; uniform mat3 uCam; uniform vec3 uSun,uC; uniform float uF;
const vec4 BOX=vec4(72.,4.,138.,76.);
vec3 geo(vec3 a){ vec3 e=uCam*a; return e; }                 // camera axes -> earth axes (x east, y north, z up at lon 0 of the frame)
vec2 mapUv(vec3 e){ float la=asin(clamp(e.y,-1.,1.)), lo=atan(e.x,e.z); return vec2((degrees(lo)+uLon-BOX.x)/BOX.z,(degrees(la)-BOX.y)/BOX.w); }
float cloud(vec2 u){ return texture(tCloud,u).r; }
void main(){
  vec2 p=(vUv-.5)*vec2(2.,1.125); vec3 rd=normalize(vec3(p,-uF)); float b=dot(rd,uC), c2=dot(uC,uC), d2=c2-b*b; float D=sqrt(c2);
  float r=sqrt(d2), px=fwidth(r); vec3 sunC=uSun; float cov=smoothstep(px,-px,r-1.);
  // outside: only a thin, neutral, faint glow on the sunlit limb
  vec3 q=normalize(rd*b-uC); float hs=dot(q,sunC); float h=max(r-1.,0.);
  vec3 halo=vec3(.80,.86,.95)*(.20*exp(-h/.0042)+.030*exp(-h/.016))*smoothstep(-.16,.45,hs); halo=mix(halo,halo*vec3(1.25,.80,.55),smoothstep(.30,-.10,hs));
  if(cov<=0.){ fragColor=vec4(halo,0.); return; }
  float t=b-sqrt(max(1.-d2,0.)); vec3 n=normalize(rd*t-uC); float mu=sat(dot(n,-rd)); vec3 e=geo(n); vec2 u=mapUv(e); float nl=dot(n,sunC);
  vec2 dx=dFdx(u),dy=dFdy(u);
  vec3 day=texture(tDay,u).rgb; vec2 cu=u+vec2(uCl,0); float c=cloud(cu);
  // light direction on the map, for cloud relief and cloud shadows
  vec3 se=geo(sunC), east=normalize(vec3(e.z,0,-e.x)), nor=cross(e,east); vec2 sd=vec2(dot(se,east)/max(.2,length(e.xz)),dot(se,nor)); sd/=max(length(sd),.05); vec2 st=sd*vec2(1./138.,1./76.); 
  float lowSun=1./max(nl,.10); float c1=cloud(cu+st*.16), c3=cloud(cu-st*.16), c4=cloud(cu+st*.5);
  float relief=clamp((c3-c1)*1.0+(c-c4)*.35,-1.,1.); relief=-relief;
  float shadow=cloud(cu+st*min(.10*lowSun,.75)); 
  float ocean=smoothstep(1.25,1.9,day.b/max(day.r,.002))*smoothstep(.0,.004,day.b-day.r);
  vec3 land=pow(day,vec3(1.08))*1.35; vec3 sea=mix(vec3(.0045,.0125,.030),mix(vec3(luma(day)),day,.7),.30);
  vec3 g=mix(land,sea,ocean);
  // sunlight: long, soft, warm transition into the night
  float air=nl+.05; vec3 sunCol=exp(-vec3(.045,.13,.30)*min(1./max(air,.018),16.)); float lit=smoothstep(-.09,.30,nl)*mix(.35,1.,sat(nl*2.2)); vec3 L=sunCol*lit*2.05;
  L=mix(L,vec3(luma(L))*vec3(1.06,.99,.95),mix(.30,.75,smoothstep(.05,.45,nl)));
  vec3 skyL=vec3(.10,.14,.21)*smoothstep(-.14,.25,nl)*.55;
  vec3 col=g*(L*(1.-.72*shadow*(1.-c))+skyL);
  // sun glint on open water, broken up by the waves and by clouds
  vec3 hv=normalize(sunC-rd); float nh=sat(dot(n,hv)); float gl=.60*pow(nh,34.)+1.6*pow(nh,200.); float F=.02+.98*pow(1.-sat(dot(hv,-rd)),5.);
  float rough=.82+.36*vnoise(u*vec2(900.,520.))*vnoise(u*vec2(210.,130.)+3.); col+=ocean*(1.-shadow*.8)*gl*rough*(F*9.+.42)*L*vec3(1.,.90,.74);
  // clouds with relief
  float th=smoothstep(.02,.95,c); vec3 cc=vec3(.80,.81,.83)*(L*(1.+.95*relief*smoothstep(.95,.1,nl))*.62+skyL*1.1); col=mix(col,cc,sat(pow(th,.85)*.97));
  // aerial haze gathers towards the limb: pale and neutral, never a line
  float hz=pow(1.-mu,3.2); col=mix(col,vec3(.42,.49,.58)*L*.52,hz*.72); col*=1.-.25*pow(1.-mu,9.);
  // night side: electric light, dimmed by cloud, plus the faintest moonlight on cloud tops
  float nt=smoothstep(.03,-.13,nl); vec3 ni=textureGrad(tNight,u,dx,dy).rgb; float v=pow(ni.r,2.9); vec3 bl=textureLod(tNight,u,3.6).rgb; float v2=bl.r*bl.r;
  col+=nt*uLights*(1.-.88*smoothstep(.15,.9,c))*(v*mix(vec3(1.,.55,.21),vec3(1.,.80,.54),smoothstep(.2,.95,v))*4.2+v2*vec3(1.,.50,.18)*.34)*mix(.35,1.,mu);
  col+=nt*(vec3(.0042,.0062,.0100)*(th*1.5+.18)+g*vec3(.02,.028,.04))*mix(.5,1.,mu);
  fragColor=vec4(mix(halo,col,cov),cov); }`;
const STARV = `precision highp float; in vec3 position; in vec4 aCol; uniform float uRoll,uPx,uT; uniform vec2 uPan; out vec4 vC; out float vS;
void main(){ vec2 p=position.xy; p.x=mod(p.x+uPan.x+1.3,2.6)-1.3; float tw=1.+.06*sin(uT*.7+position.z*40.); gl_Position=vec4(p,.5,1.); float m=aCol.a; vS=max(1.8,1.6+1.5*pow(m,.35))*uPx; gl_PointSize=vS+1.; vC=vec4(aCol.rgb*m*tw,1.); }`;
const STARF = `precision highp float; in vec4 vC; in float vS; out vec4 o; uniform sampler2D tE; void main(){ float d=length(gl_PointCoord-.5)*(vS+1.); o=vec4(vC.rgb*exp(-d*d*1.1),0.); }`;

export default {
  id: 'space', name: '宇宙から見た地球', kind: '3d', why: '地球は球体で、昼夜の境目・海の照り返し・雲の影が見る角度で変わるため、3Dの光の計算がいちばん本物に近づく。',
  slider: { name: '漂い', icon: 'drift', def: .5 },
  assets: ['space/day.webp', 'space/night.webp', 'space/clouds.webp', 'space/astronaut.webp'],
  credits: [
    { what: '地球の昼の地図 (Blue Marble Next Generation, 2004年5月)', source: 'NASA Visible Earth / Earth Observatory', license: 'Public domain (NASA)', url: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/may/world.topo.bathy.200405.3x21600x10800.jpg' },
    { what: '夜の都市光 (Black Marble 2016)', source: 'NASA Earth Observatory', license: 'Public domain (NASA)', url: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg' },
    { what: '雲 (Suomi NPP VIIRS 2023-04-27/28 の画像から雲だけを抽出)', source: 'NASA EOSDIS GIBS', license: 'Public domain (NASA)', url: 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi (layer VIIRS_SNPP_CorrectedReflectance_TrueColor)' },
    { what: '宇宙飛行士', source: '自作モデルを事前レンダリング', license: 'Original', url: '' }],
  post: { exposure: 1, bloom: .28, bloomThreshold: 1.0, vignette: .12, samples: 0 },
  async create(env) {
    const [day, night, cloud, man] = await Promise.all([env.texture('space/day.webp', { repeat: false, aniso: 8 }), env.texture('space/night.webp', { srgb: false, repeat: false, aniso: 8 }), env.texture('space/clouds.webp', { srgb: false, repeat: false, aniso: 8 }), env.texture('space/astronaut.webp', { sprite: true, repeat: false })]);
    const V = (...a) => new THREE.Vector3(...a), F = 1 / Math.tan(25 * Math.PI / 180), D = 2.12;
    const C = V(-.06, -.80, -F).normalize().multiplyScalar(D), w = C.clone().normalize().negate(), roll = -.12;
    let up = V(0, 1, 0).applyAxisAngle(V(0, 0, 1), roll); up.addScaledVector(w, -up.dot(w)).normalize(); const u = V().crossVectors(up, w).normalize();
    const lat = 13 * Math.PI / 180, E = V(1, 0, 0), Nn = V(0, Math.cos(lat), -Math.sin(lat)), Z = V(0, Math.sin(lat), Math.cos(lat)); // earth axes at the point under the camera
    const cam = new THREE.Matrix3(), rows = [0, 1, 2].map(i => { const k = ['x', 'y', 'z'][i]; return [E[k], Nn[k], Z[k]].reduce((s, m, j) => s.addScaledVector([u, up, w][j], m), V()); });
    cam.set(rows[0].x, rows[0].y, rows[0].z, rows[1].x, rows[1].y, rows[1].z, rows[2].x, rows[2].y, rows[2].z);
    const az = 83 * Math.PI / 180, el = 6 * Math.PI / 180, sun = V().addScaledVector(u, Math.sin(az) * Math.cos(el)).addScaledVector(w, Math.cos(az) * Math.cos(el)).addScaledVector(up, Math.sin(el)).normalize();
    const q = env.quad(EARTH, { tDay: { value: day }, tNight: { value: night }, tCloud: { value: cloud }, uLon: { value: 135 }, uT: { value: 0 }, uLevel: { value: .5 }, uLights: { value: 1 }, uCl: { value: 0 }, uCam: { value: cam }, uSun: { value: sun }, uC: { value: C }, uF: { value: F } },
      { transparent: true, blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
    // stars: many faint, very few bright, real star colours
    const r = env.rng('stars'), n = 5200, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), c = new THREE.Color();
    for (let i = 0; i < n; i++) { pos.set([(r() * 2 - 1) * 1.3, r() * 1.5 - .5, r()], i * 3); const m = Math.min(5, .016 * Math.pow(1 - r() * .9998, -.72)), k = r(); c.setRGB(...(k < .18 ? [1, .80, .60] : k < .5 ? [1, .95, .88] : k < .85 ? [.86, .92, 1] : [.70, .80, 1])); col.set([c.r, c.g, c.b, m], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
    const sm = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: STARV, fragmentShader: STARF, uniforms: { uPan: { value: new THREE.Vector2() }, uPx: { value: 1 }, uT: { value: 0 }, uRoll: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const stars = new THREE.Points(g, sm); stars.frustumCulled = false; const scene = new THREE.Scene(); scene.add(stars); const cam0 = new THREE.Camera();
    const eva = env.sprite(man, { frames: [4, 4], h: .1 }); let ph = 0, pan = 0;
    return {
      update(f) {
        const sp = (.25 + 1.5 * f.level) * (f.reduced ? .4 : 1); ph = (ph + f.dt * sp * 2 * Math.PI / 1500) % (2 * Math.PI); pan = (pan + f.dt * sp * .00022) % 2.6;
        q.uniforms.uLon.value = 135 + 7 * Math.sin(ph); q.uniforms.uCl.value = .0022 * Math.sin(ph * 3); q.uniforms.uLights.value = .8 + .5 * f.level; q.uniforms.uT.value = f.t;
        sm.uniforms.uPan.value.x = pan; sm.uniforms.uT.value = f.t % (200 * Math.PI / .7); /* 100 whole twinkles: no seam */ sm.uniforms.uPx.value = f.h / 1080;
        const R = f.rare; if (R) { const p = R.p, s = R.seed; eva.set({ x: .27 + .42 * p, y: .80 + .05 * Math.sin(p * 2.6 + s) - .03 * p, h: .115, rot: -.35 + .75 * p, alpha: Math.min(1, p * 7, (1 - p) * 7), frame: Math.min(15, p * 15.99 | 0) }); eva.u2 = p * 15; } else eva.set({ alpha: 0 });
      },
      render(f, target) {
        env.renderer.setRenderTarget(target); env.renderer.render(scene, cam0); q.render(target);
        if (f.rare) { const x = eva.u2, i = Math.min(14, Math.floor(x)), k = x - i, a = eva.uniforms.uAlpha.value; eva.set({ frame: i, alpha: a }); eva.render(target); eva.set({ frame: i + 1, alpha: a * k }); eva.render(target); eva.set({ alpha: a }); }
      },
    };
  },
  audio(a) {
    const rv = a.reverb({ dur: 5, tone: .25, wet: .7 }), bed = a.noise('brown', { gain: .16, type: 'lowpass', freq: 140 }); a.drift(bed, .05, .5);
    const pads = [[55, .020], [82.4, .013], [110.3, .010], [164.8, .005]].map(([h, g], i) => { const o = a.osc('sine', h, g, rv); a.drift(o, g * .75, .35 + i * .13); return o; });
    const air = a.noise('pink', { gain: .012, type: 'bandpass', freq: 620, q: .5 }); a.drift(air, .008, .6);
    a.every(14, 30, t => a.tone({ freq: [220, 246.9, 329.6, 277.2][a.rng() * 4 | 0], dur: 7, gain: .006, attack: 2.5, pan: a.rng() - .5, to: rv, when: t }));
    return { level(v) { bed.set(.13 + .06 * v); air.set(.008 + .010 * v); }, rare() { for (let i = 0; i < 2; i++) a.tone({ freq: i ? 329.6 : 246.9, dur: 6, gain: .008, attack: 2, to: rv, when: a.ctx.currentTime + 1 + i * 2.5 }); } };
  },
  rares: [{ kind: 'astronaut', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) { evaSheet.load(); const l = f.level; fx.twinkle(26 + 20 * l | 0, .2); fx.glow(.93, .97, .5, [255, 225, 190], .05 + .09 * l + .02 * Math.sin(f.t * .2)); fx.glow(.80, .55, .7, [150, 180, 220], .04 + .06 * l);
    fx.glow(.18, .84, .14, [255, 170, 80], .06 + .14 * l); if (l < .5) fx.light([150, 155, 165], -(.5 - l) * .5);
    const R = f.rare; if (R) { const p = R.p, h = .115; fx.sprite(g => { g.rotate(.35 - .75 * p); evaSheet.draw(g, Math.min(15, p * 15.99)); }, .27 + .42 * p, .20 - .05 * Math.sin(p * 2.6 + R.seed) + .03 * p, h, Math.min(1, p * 7, (1 - p) * 7)); } } },
};
