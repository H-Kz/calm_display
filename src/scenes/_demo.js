// Reference scene for the engine: sunset over rocks on a shore. Not one of the 24.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const BAKE = /* glsl */`
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oMask; // mask: r = sky, g = water, b = distance 0..1
void main(){
  vec2 p=vec2((vUv.x-.5)*16./9.,vUv.y); float hz=.42;
  vec3 col=skyGradient((p.y-hz)/.58,vec3(.95,.38,.14)*.9,vec3(.34,.24,.32)*.6,vec3(.05,.09,.2)*.55);
  vec2 s=vec2(.28,.50); float d=length(p-s); col+=vec3(1.,.42,.13)*(.35*exp(-d*7.)+.12*exp(-d*2.2));
  float cl=smoothstep(.0,.55,fbm(vec2(p.x*1.3,p.y*6.)+3.,6)); col=mix(col,vec3(.5,.2,.16)*.7+vec3(1.,.4,.15)*.7*exp(-d*3.),cl*.6*smoothstep(hz,.6,p.y));
  float sky=1., dist=1.;
  for(int i=0;i<4;i++){ float z=float(i)/3.; float hgt=hz+.012+mix(.16,.05,z)*ridged(vec2(p.x*mix(1.1,2.2,1.-z)+float(i)*7.3,float(i)),7)*smoothstep(-.1,1.3,abs(p.x-.25)+.25*z);
    float a=smoothstep(.0015,-.0015,p.y-hgt);
    vec3 m=mix(vec3(.018,.016,.022),vec3(.32,.17,.16),mix(.75,.1,z)); m*=.8+.35*fbm(p*vec2(18.,30.)+float(i),5); m=mix(m,col,.18*(1.-z)); col=mix(col,m,a); sky*=1.-a; dist=mix(dist,1.-z,a); }
  float w=smoothstep(.0008,-.0008,p.y-hz); oCol=vec4(col,1); oMask=vec4(sky*(1.-w),w,dist,1);
}`;
const COMP = /* glsl */`
uniform sampler2D tCol,tMask; uniform float uT,uLevel;
void main(){ float hz=.42; vec4 m=texture(tMask,vUv); vec3 c=texture(tCol,vUv).rgb;
  vec2 p=vec2((vUv.x-.5)*16./9.,vUv.y); float d=length(p-vec2(.28,.50));
  c+=m.r*vec3(1.,.36,.1)*(9.*smoothstep(.047,.043,d)+.5*exp(-d*14.))*mix(.6,1.3,uLevel);
  if(m.g>0.){ float dep=max(hz-vUv.y,1e-4), z=.05/dep; vec2 q=vec2(p.x*z*14.,z*26.); float far=sat(z*.8);
    float n=snoise(vec3(q*vec2(.6,1.)+vec2(0,uT*.5),uT*.25))+.5*snoise(vec3(q*vec2(1.7,2.6)-vec2(uT*.2,0),uT*.4)); n*=1./(1.+z*.5);
    vec2 r=vec2(vUv.x+n*.006*(1.+dep*6.),2.*hz-vUv.y+dep*.35+n*(.03+.12*dep)); r.y=clamp(r.y,hz+.003,.995);
    vec3 rc=texture(tCol,r).rgb; float rs=texture(tMask,r).r; float rd=length(vec2((r.x-.5)*16./9.,r.y)-vec2(.28,.50));
    rc+=rs*vec3(1.,.36,.1)*7.*smoothstep(.06,.03,rd)*mix(.6,1.3,uLevel); c=mix(vec3(.01,.016,.024),rc,mix(.45,.85,sat(1.-dep*2.))); }
  fragColor=vec4(c,1); }`;
const gull = (ctx, w = 0, h = 0) => { if (w) { ctx.translate(w / 2, h / 2); ctx.scale(w / 2, w / 2); } ctx.fillStyle = '#4a4a52'; ctx.beginPath(); ctx.moveTo(-.95, -.12); ctx.quadraticCurveTo(-.45, -.34, -.06, -.03); ctx.quadraticCurveTo(0, -.07, .06, -.03); ctx.quadraticCurveTo(.45, -.34, .95, -.12); ctx.quadraticCurveTo(.45, -.2, .08, .06); ctx.quadraticCurveTo(0, .12, -.08, .06); ctx.quadraticCurveTo(-.45, -.2, -.95, -.12); ctx.fill(); };

export default {
  id: '_demo', name: 'デモ', kind: 'hybrid', why: '基盤の動作確認用。', slider: { name: '夕日の強さ', icon: 'sun', def: .5 }, assets: [], credits: [],
  post: { exposure: 1, bloom: .35, bloomThreshold: 1.2, vignette: .3, samples: 4 },
  async create(env) {
    const { renderer } = env, r = env.rng('rocks');
    const [col, mask] = await env.bake({ frag: BAKE, count: 2 });
    const back = env.quad(COMP, { tCol: { value: col }, tMask: { value: mask }, uT: { value: 0 }, uLevel: { value: .5 } });
    // real 3D foreground: displaced, lit rocks with a painted texture
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 16 / 9, .1, 60); camera.position.set(0, 1.5, 7); camera.lookAt(0, 1.25, 0);
    const tex = env.paint(512, 512, (c, w, h) => { c.fillStyle = '#6d655e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = r() * 90 + 40 | 0; c.fillStyle = `rgba(${v},${v * .95},${v * .9},.25)`; const s = 1 + r() * r() * 14; c.fillRect(r() * w, r() * h, s, s * .5); } }, { repeat: true });
    const mat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 3, roughness: .62 });
    for (let i = 0; i < 9; i++) { await env.breathe(); const ico = new THREE.IcosahedronGeometry(1, 40); ico.deleteAttribute('normal'); ico.deleteAttribute('uv'); const g = mergeVertices(ico, 1e-4), a = g.attributes.position, o = r() * 50, v = new THREE.Vector3(), uv = [];
      for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k); let n = 0, f = 1.3, m = .32; for (let q = 0; q < 5; q++) { n += m * (1 - 2 * Math.abs(Math.sin(v.x * f + o + q) * Math.cos(v.y * f * 1.1 + o) + .6 * Math.sin(v.z * f * 1.3 + q * 2))) * .6; f *= 2.05; m *= .48; } v.multiplyScalar(1 + n); a.setXYZ(k, v.x, v.y, v.z); uv.push(v.x * .5 + v.z * .3, v.y * .5 + v.z * .4); }
      ico.dispose(); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const M = new THREE.Mesh(g, mat), side = i % 3 ? -1 : 1, s = .28 + r() * .5; M.position.set(side * (1.3 + r() * 2.6), -.28 + r() * .1, 1.2 + r() * 1.6); M.scale.set(s * 1.5, s * .8, s); M.rotation.y = r() * 6; scene.add(M); }
    const sun = new THREE.DirectionalLight(new THREE.Color(1, .45, .2), 5); sun.position.set(2.5, 1.1, -5); scene.add(sun, new THREE.HemisphereLight(new THREE.Color(.35, .35, .5), new THREE.Color(.12, .08, .06), .5));
    const bird = env.sprite(env.paint(256, 128, gull, { sprite: true }), { h: .035, tint: [.25, .14, .12] });
    return {
      update(f) { back.uniforms.uT.value = f.t; back.uniforms.uLevel.value = f.level; sun.intensity = 3 + 4 * f.level; const R = f.rare; if (R) bird.set({ x: -.05 + 1.1 * R.p, y: .72 + .05 * Math.sin(R.p * 5), h: .03 + .006 * Math.sin(R.t * 7), alpha: Math.min(1, R.p * 12, (1 - R.p) * 12) }); else bird.set({ alpha: 0 }); },
      render(f, target) { back.render(target); renderer.render(scene, camera); if (f.rare) bird.render(target); },
    };
  },
  audio(a) {
    const surf = a.noise('pink', { gain: .28, type: 'lowpass', freq: 700 }); a.drift(surf, .05, 2.2); const wind = a.wind({ gain: .22, freq: 350 });
    a.every(3, 7, () => a.burst({ freq: 900, q: .5, dur: 2.5, decay: .7, attack: .8, gain: .05, pan: a.rng() * 1.6 - .8 }));
    return { level(v) { surf.set(.18 + .2 * v); wind.set(.14 + .16 * v); }, rare(kind, seed) { for (let i = 0; i < 3; i++) a.tone({ freq: 1500 + seed * 200, glide: .7, dur: .4, gain: .012, attack: .05, pan: -.6 + i * .4, when: a.ctx.currentTime + 1 + i * .6 }); } };
  },
  rares: [{ kind: 'gull', dur: 9, weight: 1 }],
  fallback: { draw(fx, f) { fx.shimmer(0, .58, 1, .42, .0016 + .002 * f.level); fx.glow(.6575, .5, .3, [255, 130, 50], .1 + .2 * f.level); if (f.rare) { const p = f.rare.p; fx.sprite(c => gull(c), -.05 + 1.1 * p, .28, .06, Math.min(1, p * 12, (1 - p) * 12)); } } },
};
