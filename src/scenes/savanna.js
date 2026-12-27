// Savanna sunset. Ground = CC0 photograph (Poly Haven), acacias grown offline by space colonisation, animals = CC0 silhouettes bent by joints.
import { critters } from './savanna/critter.js';
const HZ = .31, SX = .62, SY = .405;
const LIGHT = `const float HZ=${HZ}; const vec2 SUN=vec2(${SX},${SY}); uniform float uT,uL;
vec3 skyAt(vec2 uv){ vec2 p=vec2((uv.x-SUN.x)*16./9.,uv.y-SUN.y); float h=sat((uv.y-HZ)/(1.-HZ)), d=length(p*vec2(.82,1.)); float L=mix(.62,1.18,uL);
  vec3 c=mix(vec3(.62,.17,.055),vec3(.66,.25,.10),smoothstep(0.,.16,h)); c=mix(c,vec3(.40,.20,.16),smoothstep(.12,.46,h)); c=mix(c,vec3(.135,.105,.155),smoothstep(.38,.95,h));
  c*=mix(.72,1.,exp(-abs(p.x)*.9)); c+=vec3(1.,.31,.075)*(.62*exp(-d*7.)+.32*exp(-d*2.6))*mix(.45,1.15,uL); return c*L; }
`;
const COMP = `${LIGHT} uniform sampler2D tLand,tTree;
void main(){ vec2 uv=vUv; vec2 p=vec2((uv.x-SUN.x)*16./9.,uv.y-SUN.y); float r=length(p), R=.066;
  vec3 c=skyAt(uv); float h=uv.y-HZ;
  // thin dust strata and high cirrus lit from below
  float st=fbm(vec2(uv.x*2.2+uT*.0011,h*15.)+vec2(3.,sin(uv.x*2.)*.3),5), ci=fbm(vec2(uv.x*2.+h*1.5-uT*.0016,h*7.-uv.x*1.2)+9.,6);
  float s1=smoothstep(.02,.5,st)*smoothstep(.02,.1,h)*smoothstep(.5,.15,h), s2=smoothstep(.05,.62,ci)*smoothstep(.2,.42,h);
  c=mix(c,c*vec3(.74,.62,.70),s1*.6); c+=vec3(.42,.13,.06)*s2*mix(.35,.75,uL)*(.35+exp(-r*2.)); 
  // sun disc: dimmer and redder toward the horizon, crossed by the strata
  float disc=smoothstep(R+.0012,R-.0012,r); vec3 sc=mix(vec3(1.25,.13,.022),mix(vec3(2.5,.40,.045),vec3(6.5,1.75,.28),uL*uL),smoothstep(-R*1.1,R,p.y))*mix(.68,1.35,uL)*(1.-.22*sat(r/R)*sat(r/R)); float band=smoothstep(.0,.4,fbm(vec2(uv.x*3.+uT*.0011,h*46.),3))*smoothstep(.12,.02,h);
  c=mix(c,sc*(1.-.42*band),disc*smoothstep(-.004,.05,h));
  // land: photo ground lit by the low sun; wind runs through the grass
  float dep=max(HZ-uv.y,0.), z=.03/(dep+.012); vec2 w=vec2((uv.x-.5)*z*9.,z*5.); float gust=fbm(w*.55+vec2(uT*.16,uT*.05),3), fl=snoise(vec2(w.x*3.-uT*.55,w.y*3.));
  float amp=smoothstep(0.,.3,dep); vec2 q=uv; q.x+=(gust*.7+fl*.3)*.0045*amp; float up=smoothstep(.40,.72,uv.y); q+=vec2(snoise(vec2(uv.x*7.-uT*.22,uv.y*6.)),.4*snoise(vec2(uv.x*9.+uT*.2,uv.y*9.+4.)))*.0011*up;
  vec4 L=texture(tLand,q); vec3 g=L.rgb; float tr=texture(tTree,q).r; float isG=smoothstep(HZ+.004,HZ-.004,uv.y)*(1.-tr); float near=exp(-abs(p.x)*1.5);
  float lum=luma(g); vec3 amb=vec3(.30,.20,.215)*mix(.8,1.,uL), sun=vec3(1.45,.50,.15)*mix(.45,1.35,uL)*(.28+.95*near);
  vec3 lit=g*amb*1.15+g*sun*smoothstep(.05,.36,lum)*1.25*(1.+.7*gust); lit*=mix(1.,.62,smoothstep(.02,.3,dep)); 
  vec3 tree=g*(amb*.8+sun*.35); vec3 land=mix(tree,lit,isG);
  float glowT=(1.-L.a)*L.a*4.; land+=vec3(1.,.32,.08)*glowT*.35*near*mix(.5,1.2,uL);
  vec3 hz=skyAt(vec2(uv.x,HZ+.012)); float haze=(1.-tr)*(.72*exp(-dep*34.)*exp(-max(h,0.)*20.)+.05)+tr*(uv.x>.6?.26:.07); haze*=mix(.75,1.05,uL); land=mix(land,hz*.8,sat(haze));
  // drifting dust over the plain
  float du=fbm(vec2(uv.x*3.-uT*.018,(uv.y-HZ)*16.+uT*.004),4); c=mix(c,land,L.a); c+=skyAt(vec2(uv.x,HZ+.03))*.20*smoothstep(-.1,.6,du)*exp(-abs(uv.y-HZ+.015)*26.)*mix(.4,1.2,uL);
  fragColor=vec4(c,1.); }`;
const GRASS = `${LIGHT} uniform sampler2D tG;
vec4 lay(vec2 uv,float s,float ox,float hh,float ph){ float y=uv.y/hh; if(y>.985) return vec4(0); float x=uv.x*s+ox; float b=y*y; float g=fbm(vec2(uv.x*1.6-uT*.17+ph,uT*.05),3); x+=b*(.018*g+.0045*sin(uT*1.1+uv.x*31.+ph)*(.6+g)+.0025*snoise(vec2(uv.x*60.+ph,uT*.5)));
  return textureGrad(tG,vec2(x,min(y+b*.02*abs(g),.99)),vec2(dFdx(uv.x)*s,0),vec2(0,dFdy(uv.y)/hh)); }
void main(){ float near=exp(-abs(vUv.x-SUN.x)*2.4); vec3 rim=vec3(1.25,.40,.10)*mix(.4,1.25,uL)*(.18+near); vec3 amb=vec3(.42,.27,.27);
  vec4 b=lay(vUv,.93,.06,.27,3.), a=lay(vec2(1.-vUv.x,vUv.y),.8,.13,.215,0.);
  vec3 cb=b.rgb*(amb+rim*3.4*smoothstep(.0,.05,luma(b.rgb)))+skyAt(vec2(vUv.x,HZ+.02))*.035, ca=a.rgb*(amb*.55+rim*2.*smoothstep(.0,.06,luma(a.rgb)));
  vec4 o=vec4(cb*b.a,b.a); o=vec4(ca*a.a,a.a)+o*(1.-a.a); fragColor=o; }`;
// joints in cell uv
const NECK_R = { p: [.55, .62], d: [.6, .8], s: .5 }, NECK_L = { p: [.52, .62], d: [-.6, .8], s: .5 };
const A = [
  { cell: 0, x: .822, y: .238, h: .25, grass: .075, joints: [NECK_R, { p: [.8, .9], d: [1, -.3], s: .1, b: [.72, .8, 1.1, 1.1] }, { p: [.2, .45], d: [0, -1], s: .25, b: [.1, .1, .235, .47] }] },
  { cell: 1, x: .772, y: .272, h: .13, grass: .09, joints: [NECK_L, { p: [.27, .9], d: [-1, -.3], s: .1, b: [-.1, .8, .32, 1.1] }, { p: [.82, .45], d: [0, -1], s: .25, b: [.8, .1, 1, .47] }] },
  { cell: 2, x: .405, y: .281, h: .098, grass: .1, flip: false, joints: [{ p: [.6, .74], d: [-1, .15], s: .5 }, { p: [.22, .88], d: [-1, 0], s: .1, b: [-.1, .7, .28, 1.1] }, { p: [.93, .6], d: [0, -1], s: .3, b: [.9, .2, 1, .62] }] },
  { cell: 4, x: .645, y: .247, h: .136, grass: .075, joints: [{ p: [.74, .5], d: [0, -1], s: .2, b: [.7, .2, .9, .56] }, { p: [.72, .74], d: [1, 0], s: .2, b: [.7, .5, 1.1, 1] }] },
  { cell: 3, x: .548, y: .252, h: .176, grass: .055, joints: [{ p: [.16, .4], d: [0, -1], s: .4, b: [-.1, -.1, .27, .42] }, { p: [.3, .5], d: [-1, 0], s: .3, b: [-.1, .3, .33, .7] }, { p: [.92, .4], d: [0, -1], s: .2, b: [.9, .15, 1, .42] }] },
  { cell: 5, x: .602, y: .254, h: .086, grass: .06, joints: [{ p: [.88, .5], d: [.3, -1], s: .4, b: [.8, .1, 1.1, .5] }, { p: [.75, .5], d: [1, 0], s: .2, b: [.72, .3, 1.1, .7] }] },
  { cell: 5, x: .704, y: .272, h: .118, grass: .06, flip: false, joints: [{ p: [.88, .5], d: [.3, -1], s: .4, b: [.8, .1, 1.1, .5] }, { p: [.75, .5], d: [1, 0], s: .2, b: [.72, .3, 1.1, .7] }, { p: [.15, .36], d: [0, -1], s: .15, b: [.0, .1, .16, .36] }] },
];
// a stork-like bird seen obliquely from the side; ph = wing beat 0..1, origin at centre, x = heading left, unit = half span
function stork(c, ph, col = '#3b3436') {
  const a = Math.sin(ph * 6.2832), lift = .34 * a + .1, tip = .52 * Math.sin(ph * 6.2832 - .9) + .16; c.fillStyle = col;
  const wing = (s, k) => { const ex = .16 * s + .1, ey = -lift * .8 * k, tx = .42 * s + .16, ty = -(lift + tip) * k; c.beginPath(); c.moveTo(-.13, -.01); c.quadraticCurveTo(-.10 + ex * .3, ey * .7 - .03, ex - .09, ey - .02); c.quadraticCurveTo(tx - .1, (ey + ty) / 2 - .05, tx, ty); c.lineTo(tx + .05, ty + .03); c.lineTo(tx + .045, ty + .075); c.lineTo(tx + .09, ty + .11); c.quadraticCurveTo(ex + .19, ey + .1, .13, .035); c.closePath(); c.fill(); };
  c.globalAlpha *= .85; wing(.2, .95); c.globalAlpha /= .85; wing(1, 1);
  c.beginPath(); c.moveTo(-.62, .035); c.quadraticCurveTo(-.46, -.012, -.40, .0); c.quadraticCurveTo(-.26, .02, -.16, -.03); c.quadraticCurveTo(0, -.06, .17, .005); c.lineTo(.30, .02); c.lineTo(.46, .04); c.lineTo(.30, .042); c.quadraticCurveTo(.05, .085, -.12, .045); c.quadraticCurveTo(-.27, .045, -.40, .03); c.closePath(); c.fill();
}
const flockPos = (i, n, p, seed, t) => { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2), j = Math.sin(i * 12.9) * .5; return { x: 1.08 - 1.32 * p + k * .0205 + j * .006 + .002 * Math.sin(t * .6 + i), y: .70 + .06 * seed + .05 * p + s * k * .0125 + k * .003 + j * .008 + .003 * Math.sin(t * .8 + i * 2.1), h: .056 * (1 - .22 * p) * (1 + .1 * j) }; };

export default {
  id: 'savanna', name: 'サバンナの夕日', kind: 'hybrid', why: '草原は実写素材、木と動物はシルエットが主役なので、無理に3D模型にせず、光・砂ぼこり・風だけをシェーダーで動かす方が写真に近い。',
  slider: { name: '夕日の強さ', icon: 'sun', def: .42 }, assets: ['savanna/land.webp', 'savanna/animals.webp', 'savanna/grass.webp', 'savanna/trees.webp'],
  credits: [
    { what: '草原の写真 (Plains Sunset HDRI, Greg Zaal)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/plains_sunset' },
    { what: 'キリンのシルエット (Giraffa tippelskirchi, Matthew Speight)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/7a0981e5-7614-4922-8e92-42098499cc8b' },
    { what: 'キリンのシルエット (Giraffa, An Ignorant Atheist / Jody Taylor)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/bbce74cf-4df3-4b7d-8b1d-f5b24dd3264a' },
    { what: 'キリンのシルエット (Giraffa, Steven Traver)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/a0b3548c-3757-48e5-8b3f-5c42d212a4a8' },
    { what: 'ゾウのシルエット (Loxodonta africana africana, Steven Traver)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/62398ac0-f0c3-48f8-8455-53512a05fbc4' },
    { what: 'ゾウのシルエット (Loxodonta africana, Margot Michaud)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/2a070808-0874-409d-81c0-d0c1995e54bb' },
    { what: 'ゾウのシルエット (Loxodonta, An Ignorant Atheist / Jody Taylor)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/47a8b95c-4981-4873-a87a-c51e99f34f63' },
  ],
  post: { exposure: 1, bloom: .34, bloomThreshold: .95, vignette: .32 },
  async create(env) {
    const [land, animals, grass, trees] = await Promise.all([env.texture('savanna/land.webp'), env.texture('savanna/animals.webp', { srgb: false }), env.texture('savanna/grass.webp'), env.texture('savanna/trees.webp', { srgb: false })]);
    const back = env.quad(COMP, { tLand: { value: land }, tTree: { value: trees }, uT: { value: 0 }, uL: { value: .5 } }), front = env.quad(GRASS, { tG: { value: grass }, uT: back.uniforms.uT, uL: back.uniforms.uL }, { transparent: true });
    front.uniforms.uT = back.uniforms.uT;
    const C = critters(env, animals, 3, 2), all = A.map((o, i) => C.add({ ...o, seed: i * 3.7 + 1, order: -o.y * 100, rimDir: [Math.sign(SX - o.x) * .0016, .0028] }));
    const FR = 12, birdTex = env.paint(160 * 4, 160 * 3, (c, w, h) => { for (let i = 0; i < FR; i++) { c.save(); c.translate((i % 4 + .5) * 160, (Math.floor(i / 4) + .56) * 160); c.scale(72, 72); stork(c, i / FR, '#4a4444'); c.restore(); } }, { sprite: true });
    const N = 19, birds = Array.from({ length: N }, () => env.sprite(birdTex, { frames: [4, 3], h: .03, tint: [.16, .09, .09], fog: [.4, .16, .09], fogAmt: .22 }));
    return {
      update(f) {
        const t = f.t, L = f.level, k = f.reduced ? .4 : 1; back.uniforms.uT.value = t; back.uniforms.uL.value = L; front.uniforms.uT.value = t; front.uniforms.uL.value = L;
        const n = (a, b) => (Math.sin(t * a + b) + .6 * Math.sin(t * a * .43 + b * 2.7) + .4 * Math.sin(t * a * 1.71 + b * 1.3)) / 2 * k;
        for (const [i, o] of all.entries()) {
          const d = A[i], near = Math.exp(-Math.abs(d.x - SX) * 2.6), S = .5 + .8 * L, fog = [.62 * S, .20 * S, .075 * S];
          o.color('uFog', fog); o.u.uFogAmt.value = [.1, .3, .42, .1, .1, .12, .28][i] * (.8 + .4 * L); o.color('uRim', [.45 * S * near + .02, .12 * S * near + .006, .03 * S * near + .003]);
          if (i < 3) { o.bend(0, .045 * n(.21, i * 2) + (i === 0 ? .03 : 0)); o.bend(1, .10 * n(.5, i * 3 + 1)); o.bend(2, .30 * n(1.3, i)); }
          else if (i === 3) { o.bend(0, .16 * n(.5, 1)); o.bend(1, .035 * n(.8, 2)); }
          else if (i === 4) { o.bend(0, .14 * n(.42, 3)); o.bend(1, .03 * n(.3, 3)); o.bend(2, .25 * n(1.1, 4)); }
          else { o.bend(0, .16 * n(.55, i)); o.bend(1, .035 * n(.35, i)); if (i === 6) o.bend(2, .25 * n(1.2, i)); }
        }
        const R = f.rare; for (let i = 0; i < N; i++) { if (!R) { birds[i].set({ alpha: 0 }); continue; } const q = flockPos(i, N, R.p, R.seed, t), gl = Math.sin(t * .5 + i * 1.7) > .75; birds[i].set({ x: q.x, y: q.y, h: q.h, alpha: 1, frame: gl ? 1 : Math.floor(((t * 1.55 + i * .37) % 1) * FR) }); }
      },
      render(f, target) { back.render(target); if (f.rare) for (const b of birds) b.render(target); C.render(target); front.render(target); },
    };
  },
  audio(a) {
    const wind = a.wind({ gain: .42, freq: 300 }), grass = a.noise('pink', { gain: .09, type: 'bandpass', freq: 2600, q: .5 }); a.drift(wind, .13, 1); a.drift(grass, .05, 1.6);
    const ins = a.osc('sine', 4350, .0018), ins2 = a.osc('sine', 4720, .0012); a.lfo(ins, 9.3, .0012); a.lfo(ins2, 7.1, .0008); a.drift(ins, .0005, 1.4);
    a.every(5, 13, w => { const p = a.rng() * 1.6 - .8, fr = 1500 + a.rng() * 900, n = 2 + Math.floor(a.rng() * 4); for (let i = 0; i < n; i++) a.tone({ freq: fr * (1 + .06 * (i % 2)), glide: .86, dur: .16, gain: .007, attack: .03, pan: p, when: w + i * .24 }); });
    a.every(26, 60, w => { a.tone({ type: 'triangle', freq: 74, glide: .8, dur: 2.6, gain: .035, attack: .6, pan: .25, when: w }); a.tone({ freq: 111, glide: .8, dur: 2.2, gain: .015, attack: .6, pan: .25, when: w }); });
    return { level(v) { ins.set(.0008 + .002 * v); ins2.set(.0005 + .0013 * v); wind.set(.46 - .08 * v); }, rare(kind, seed) { for (let i = 0; i < 6; i++) a.burst({ type: 'bandpass', freq: 780 + 120 * a.rng(), q: 7, dur: .3, decay: .09, attack: .04, gain: .05, pan: .7 - i * .22, when: a.ctx.currentTime + 1 + i * 1.15 }); } };
  },
  rares: [{ kind: 'flock', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level; fx.glow(SX, 1 - SY, .5, [255, 120, 40], .12 + .32 * v); fx.light([255, 140, 60], (v - .55) * .5); fx.mist(1 - HZ, .1, [235, 130, 70], .05 + .1 * v); fx.dust(18, [255, 190, 120], .16);
    if (f.rare) for (let i = 0; i < 19; i++) { const q = flockPos(i, 19, f.rare.p, f.rare.seed, f.t); fx.sprite(c => stork(c, (f.t * 1.55 + i * .37) % 1, '#3a2226'), q.x, 1 - q.y, q.h * .45, 1); }
  } },
};
