import * as THREE from 'three';
import { tileNoise, SKY_GLSL } from './shared/terrain.js';
import { levelled, shimmer } from './shared/levels.js';

const HZ = .66, TW = 1.1, TH = TW * .5625, CAM = 36;
const PA = [0, 0, .36146, 1], PB = [.75625, 0, .89635, .45741]; // where the two palm pictures sit on the screen
const COMP = `const float HZ=${HZ}, TW=${TW}, TH=TW*.5625, CAM=${CAM}.; const vec4 PA=vec4(${PA.map(v => v.toFixed(5))}), PB=vec4(${PB.map(v => v.toFixed(5))});\n` + /* glsl */`
uniform sampler2D tLand,tMask,tDist,tWet,tPA,tPB,tN; uniform float uT,uL;
${SKY_GLSL}
vec3 sky(vec2 uv){ vec3 s=skyAt(uv,uT); return s*mix(vec3(1.06,.98,.90),vec3(.95,.99,1.06),sat((uv.y-.7)*2.2)); }
float valley(vec2 uv,float d,float y,vec2 w){ // mist lies only in the bottom of the valley
  float n=texture(tN,w/vec2(150.,190.)+vec2(uT*.0021,-uT*.0008)).b*.62+.38*texture(tN,vec2(w.x/64.,w.y/110.+y*.05)-vec2(uT*.0034,0.)).a; float top=8.5+9.*(n-.45); return (1.-exp(-max(d-52.,0.)/95.))*smoothstep(top+4.5,top-6.5,y)*smoothstep(.26,.72,n+.10)*smoothstep(300.,215.,d); }
vec4 palm(sampler2D s,vec4 b,vec2 uv,vec2 hub,float len,float ph){ vec2 q=uv-hub; q.x*=1.7778; float r=length(q)/len, a=atan(q.y,q.x); float w=smoothstep(.12,1.1,r); 
  float trunk=smoothstep(b.y,hub.y,uv.y); float g=.5+.5*sin(uT*.31+ph); float lean=(sin(uT*.52+ph)*.6+sin(uT*.83+ph*2.)*.4)*(.4+.6*g); vec2 o=vec2(lean*.0022*trunk*trunk,0.);
  float side=smoothstep(-.30,-.02,q.y+.55*abs(q.x)); float f=sin(uT*1.05+.9*sin(a*3.+ph)+a*1.6+ph)*.62+sin(uT*2.1+a*1.1+ph*3.)*.22*g; vec2 t=normalize(vec2(-q.y,q.x)+1e-4); float k=w*len*(.016+.022*g)*f*max(side,smoothstep(.02,.17,abs(q.x))); o+=vec2(t.x/1.7778,t.y)*k;
  vec2 p=(uv-o-b.xy)/(b.zw-b.xy); if(b.w>.99) p=vec2(max(p.x,.001),min(p.y,.999)); if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return vec4(0); return texture(s,p); }
void main(){ vec3 mk=texture(tMask,vUv).rgb; bool hi=vUv.y>.665; float sc=hi?mk.r:0., pm=hi?0.:mk.r; vec2 dy=texture(tDist,vUv).rg; float d=8.*exp2(dy.r*9.); vec2 r=vec2((vUv.x-.5)*TW,(vUv.y-HZ)*TH), w=vec2(r.x*d,d); float y=dy.g*48.; vec2 fw=vec2(r.x,1.)*17./max(-r.y,.03); // smooth floor coordinates for ripples and wind (the stored depth is too coarse)
  float gust=smoothstep(.40,.72,texture(tN,fw/vec2(70.,110.)-vec2(uT*.018,uT*.005)).b); float ph=20.*texture(tN,fw/vec2(13.,19.)).a+fw.x*.7;
  vec2 sw=vec2((sin(uT*1.4+ph)*.5+sin(uT*2.3+ph*1.6)*.3)*(.35+.65*gust)+gust*.5,0.)*.011/max(d,14.)*(1.-sc)*smoothstep(400.,200.,d);
  float cn=mix(texture(tN,w/vec2(620.,520.)+vec2(uT*.0022,uT*.0005)).b,texture(tN,vec2(r.x*1.9,vUv.y*2.6)+vec2(uT*.0022,uT*.0005)).b,smoothstep(.57,.66,vUv.y)); float cs=mix(.74,1.26,smoothstep(.36,.60,cn)); // slow cloud shade
  vec3 land=texture(tLand,vUv+sw).rgb*1.4*cs*(1.+.10*(gust-.4)*step(vUv.y,.62)); float wetv=texture(tWet,vUv+sw).r;
  vec3 S=sky(vUv);
  vec3 c=land;
  if(pm>0.){ // paddies: each one floods at its own water level of the slider
    float fill=mix(-.02,1.06,uL); float fl=smoothstep(mk.g*.98+.055,mk.g*.98-.055,1.-fill); vec2 u=fw; vec2 n=(texture(tN,u/7.+vec2(uT*.011,uT*.017)).rg*.65+texture(tN,u/2.6-vec2(uT*.021,-uT*.013)).rg*.35)*smoothstep(150.,25.,d); float pw=.25+.75*gust; 
    vec2 m=vec2(r.x+n.x*.020*pw,-r.y+n.y*.050*pw); vec2 ru=vec2(.5+m.x/TW,HZ+m.y/TH); vec3 rs=sky(ru); if(ru.y<.95){ float s2=ru.y>.668?texture(tMask,ru).r:0.; rs=mix(textureLod(tLand,ru,1.).rgb*1.4,rs,s2); }
    rs=rs*1.12/(1.+.55*luma(rs)); float occ=mk.b*.86; vec3 rw=mix(rs,vec3(.052,.080,.026)*(.8+.5*cs),occ); float s=-r.y/length(vec3(r,1.)); float F=mix(.42,1.,pow(1.-s,3.)); vec3 water=mix(vec3(.060,.052,.034),rw,F);
    float seed=smoothstep(.10,.32,land.g)*(1.-wetv)*.16; water=mix(water,land,seed); float wt=pm*max(fl,wetv*mix(.22,.75,uL)*smoothstep(.0,.5,pm)); c=mix(c,water,wt); }
  c=mix(c,S,sc);
  float mi=valley(vUv,d,y,w)*(1.-sc)*.80; c=mix(c,vec3(.80,.76,.71)*(.62+.38*cs),mi);
  // light haze from the sun side, upper right
  c+=vec3(.34,.23,.12)*.10*exp(-(1.-vUv.x)*2.6)*smoothstep(.15,.85,vUv.y)*(1.-.5*sc);
  vec4 p=palm(tPB,PB,vUv,vec2(.8385,.382),.13,1.7); c=mix(c,p.rgb*mix(1.,cs,.5),p.a*(1.-.35*valley(vUv,66.,CAM+r.y*66.,vec2(r.x*66.,66.))));
  if(vUv.x<PA.z){ p=palm(tPA,PA,vUv,vUv.x<.115?vec2(.0835,.862):vec2(.195,.93),.30,0.); c=mix(c,p.rgb,p.a); }
  fragColor=vec4(c,1.); }`;

// the egret: comes in from the right, beats, glides down, brakes and stands on a bund
const LAND = { x: 0, y: 26.7, z: 26.8 };
const smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
function egret(p) { const T0 = .60, u = Math.min(1, p / T0), e = 1 - u, q = e * e * (1 - .28 * e) / .72; const x = LAND.x + 31 * (.55 * e + .45 * q), y = LAND.y + 13.5 * q * (1 - .12 * Math.sin(u * 9)) , z = LAND.z + 26 * q; const t = p * 10;
  let fr; if (u < .84) { const beat = u < .30 || u > .50 && u < .66; const f = (t * 2.3) % 1; fr = beat ? Math.floor(f * 8) : 1; } else if (u < .92) fr = 8; else if (u < .97) fr = 9; else if (p < T0 + .02) fr = 10; else if (p < T0 + .045) fr = 11; else if (p < T0 + .075) fr = 12; else if (p < T0 + .105) fr = 13; else fr = t % 2.6 < 1.7 ? 14 : 15;
  return { u: .5 + x / z / TW, v: HZ + (y - CAM) / z / TH, h: 2.4 / z / TH, fr, a: smooth(p * 14) * smooth((1 - p) * 9), al: y - LAND.y }; }

export default {
  id: 'bali', name: '棚田', kind: 'hybrid', why: '等高線どおりに切った棚田と稲・ヤシを立体で前もって精密に計算し、水面の映り込み・霧・風だけを毎フレーム動かすと写真に近くなるため。',
  slider: { name: '田の水', icon: 'water', def: .55 }, assets: ['land', 'mask', 'dist', 'wet', 'palm_a', 'palm_b', 'sky', 'egret', 'lo', 'hi'].map(n => `bali/${n}.webp`),
  credits: [{ what: '空 (citrus_orchard_puresky)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/citrus_orchard_puresky' }],
  post: { exposure: 1.0, bloom: .16, bloomThreshold: 1.2, vignette: .2, samples: 0 },
  async create(env) {
    const px = (n, srgb, o) => env.texture(`bali/${n}.webp`, { srgb, repeat: false, mips: false, ...o }), v = value => ({ value });
    const [la, ma, di, we, pa, pb, sk, eg, noise] = await Promise.all([px('land', true), px('mask', false), px('dist', false), px('wet', false), px('palm_a', true), px('palm_b', true), px('sky', true), px('egret', true, { mips: true, sprite: true }), tileNoise(env)]);
    const q = env.quad(COMP, { tLand: v(la), tMask: v(ma), tDist: v(di), tWet: v(we), tPA: v(pa), tPB: v(pb), tN: v(noise), tSky: v(sk), uT: v(0), uL: v(.5), uSkyR: v(new THREE.Vector4(HZ, 1.34, .08, 1 / 300)), uSkyK: v(new THREE.Vector4(1.5, 1.5, 1.5, .03)) });
    const bird = env.sprite(eg, { h: .1, anchor: [.5, .34], frames: [8, 2] });
    return {
      update(f) { env.signal.throwIfAborted(); q.uniforms.uT.value = f.t; q.uniforms.uL.value = f.level; if (!f.rare) return bird.set({ alpha: 0 }); const e = egret(f.rare.p); bird.set({ x: e.u, y: e.v, h: e.h, frame: e.fr, alpha: e.a, tint: [.92, .92, .92] }); },
      render(f, target) { q.render(target); if (f.rare) bird.render(target); },
    };
  },
  audio(a) {
    const rv = a.reverb({ dur: 2.2, tone: .4, wet: .3 }), wind = a.wind({ gain: .27, freq: 430 }), leaf = a.noise('pink', { gain: .052, type: 'bandpass', freq: 3400, q: .6 }); a.drift(leaf, .024, 1.4);
    const wat = a.water({ gain: .12, freq: 760, rate: 1.1 }); a.drift(wat, .035, 1.2); // water running from field to field
    const ins = a.gain(.05, rv); for (const [f, r, g] of [[4300, 17, .5], [5150, 23, .32]]) { const fl = a.filter('bandpass', f, 14, ins), n = a.noise('white', { gain: g, to: fl }); a.lfo(n, r, g * .8, g); } a.drift(ins, .03, .8);
    let lv = .6; a.every(2.5, 8, w => { const f = 330 + 260 * a.rng(), p = a.rng() * 1.6 - .8, n = 1 + (a.rng() * 4 | 0), g = .008 + .006 * a.rng(); for (let i = 0; i < n; i++) for (const k of [0, .045, .09]) a.tone({ type: 'triangle', freq: f * (1 + .05 * i), glide: 1.25, dur: .055, attack: .008, gain: g, pan: p, when: w + i * .42 + k, to: rv }); }); // frogs
    a.every(7, 18, w => { const p = a.rng() * 1.4 - .7, f = 1700 + 900 * a.rng(), n = 2 + (a.rng() * 3 | 0); for (let i = 0; i < n; i++) a.tone({ freq: f * [1, 1.19, .94, 1.12][i % 4], glide: .9, dur: .20, attack: .03, gain: .007, pan: p, when: w + i * .24, to: rv }); });
    return { level(v) { lv = v; const t = a.ctx.currentTime; wat.set(.08 + .17 * v, .8); },
      rare() { const t = a.ctx.currentTime; for (let i = 0; i < 9; i++) { const s = t + .3 + i * .43 + (i > 4 ? .9 : 0); a.burst({ type: 'bandpass', freq: 420, q: .8, dur: .26, decay: .1, attack: .07, gain: .035 * (1 - i * .05), pan: .6 - i * .07, when: s }); } for (const s of [6.7]) a.tone({ type: 'sawtooth', freq: 210, glide: .8, dur: .28, attack: .04, gain: .010, pan: 0, when: t + s, to: a.filter('bandpass', 900, 1.5, rv) }); } };
  },
  rares: [{ kind: 'egret', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) { shimmer(fx, levelled(fx, 'bali', f.level, .55), f.t, 0, .4, 1, .55, .0004 + .0010 * f.level);
    fx.mist(.50 + .01 * Math.sin(f.t * .05), .10, [214, 206, 196], .22 + .06 * Math.sin(f.t * .07));
    if (f.rare) { const e = egret(f.rare.p); fx.sprite(c => { c.fillStyle = '#d3cfc4'; c.strokeStyle = '#d3cfc4'; c.lineCap = 'round'; const st = e.fr > 11, up = st ? 0 : Math.sin(f.rare.p * 145) * .5; c.beginPath(); c.ellipse(0, st ? -.12 : 0, .22, .075, st ? .35 : 0, 0, 7); c.fill(); c.lineWidth = .045; c.beginPath(); if (st) { c.moveTo(-.16, -.2); c.quadraticCurveTo(-.27, -.34, -.18, -.48); } else { c.moveTo(-.18, 0); c.quadraticCurveTo(-.3, .06, -.34, -.03); } c.stroke(); if (!st) for (const s of [1, -.7]) { c.beginPath(); c.moveTo(-.1, 0); c.lineTo(-.02 + .1 * s, -.45 * up - .1); c.lineTo(.12 + .1 * s, -.42 * up - .08); c.lineTo(.1, .02); c.fill(); } c.strokeStyle = '#333'; c.lineWidth = .015; c.beginPath(); st ? (c.moveTo(0, -.06), c.lineTo(0, .22)) : (c.moveTo(.2, 0), c.lineTo(.4, .02)); c.stroke(); c.strokeStyle = '#c08a2a'; c.beginPath(); st ? (c.moveTo(-.19, -.49), c.lineTo(-.29, -.47)) : (c.moveTo(-.36, -.03), c.lineTo(-.46, 0)); c.stroke(); }, e.u, 1 - e.v - .01, e.h * .8, e.a); } } },
};
