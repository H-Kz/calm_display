// Venetian side canal at blue hour. Real 3D houses, bridge, poles and gondolas (all modelled in src/scenes/venice/bake/canal.py, CC0 plaster, brick and stone) path traced
// offline into a sky light plate and two lamp plates, once from the eye and once from its mirror image below the water. Live: dusk, lamps, the water surface that bends
// and breaks the true mirror image, bobbing boats, and the passing gondola with its rowing stroke and its own reflection.
import * as THREE from 'three';
import { assetBlob } from '../core/assets.js';
import { soft } from './shared/soft.js';
const FRAG = /* glsl */`
uniform sampler2D tSky,tLA,tLB,tBSky,tBLamp,tRSky,tRLamp,tZ,tOcc,tHull,tRow; uniform float uT,uLevel,uCalm; uniform vec4 uPass; uniform vec4 uBob; // uPass: world x, alpha, frame, roll
const vec3 CP=vec3(-.55,0.,2.7), CR=vec3(.998989,-.0449545,0.), CU=vec3(-.002779,-.0617566,.9980873), CB=vec3(-.0448685,-.9970784,-.0618191); const float TN=.55430905, YC=21.4;
vec3 rayDir(vec2 uv){ return CR*(uv.x*2.-1.)*TN+CU*(uv.y*2.-1.)*TN*.5625-CB; }
vec3 dec(vec3 t){ return pow(t,vec3(2.5))*vec3(6.,4.75,3.5); }
float K(){ return mix(5.2,1.05,pow(uLevel,.8)); }
vec3 skyTint(){ return mix(vec3(1.02,.98,1.0),vec3(.70,.86,1.22),uLevel); }
vec2 lampK(){ float f=1.+.03*sin(uT*1.7)*sin(uT*.61); return vec2(mix(.55,1.75,smoothstep(0.,.6,uLevel))*f,1.75*smoothstep(.08,.75,uLevel)); }
vec3 skyCol(vec3 d){ d=normalize(d); float e=max(d.z,0.); vec3 h=vec3(.60,.47,.52), m=vec3(.25,.33,.62), z=vec3(.085,.16,.43); vec3 c=mix(h,m,smoothstep(.0,.22,e)); c=mix(c,z,smoothstep(.12,.62,e));
  vec2 q=d.xy/(e+.16); float n=vnoise(q*vec2(.55,1.5)+vec2(uT*.004,0.))*.55+vnoise(q*vec2(1.3,3.7)+vec2(uT*.007,3.))*.30+vnoise(q*vec2(3.1,8.)+5.)*.15; float cl=smoothstep(.50,.80,n)*smoothstep(.03,.2,e); c=mix(c,vec3(.52,.40,.50),cl*.42);
  c*=mix(1.05,.20,pow(uLevel,.8)); c*=mix(vec3(1.),vec3(.62,.86,1.25),uLevel); return c; }
vec3 stars(vec2 uv){ vec2 g=uv*vec2(150.,84.), i=floor(g); vec2 h=hash22(i); float r=length(fract(g)-.2-.6*h); return vec3(.75,.85,1.)*smoothstep(.10,.0,r)*step(.965,h.x)*(.55+.45*sin(uT*(.6+h.y)+h.x*90.))*smoothstep(.45,1.,uLevel)*.5; }
vec3 lit(vec3 s,vec3 a,vec3 b){ vec2 l=lampK(); return s*.5*K()*skyTint()+dec(a)*l.x+dec(b)*l.y; }
// gondola sprite, premultiplied. uv on screen
vec4 passAt(vec2 uv){ vec2 o=vec2(uPass.x*.04252,-uPass.x*.0007); vec2 c=vec2(.4824,.1960)+o, q=uv-c; float a=uPass.w; q=vec2(q.x+q.y*.5625*a,q.y-q.x*1.7778*a); vec2 s=(q+c-o-vec2(.2347525,.1894859))/vec2(.5039469,.2376549);
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return vec4(0.); vec4 h; float r=(s.x-.1928737)/.16189; if(r>.0&&r<1.){ float f=uPass.z, i=floor(f), k=smoothstep(.2,.8,f-i); vec2 e=vec2(clamp(r,.004,.996),clamp(s.y,.004,.996)); vec2 A=vec2(mod(i,8.),1.-floor(mod(i,16.)/8.)), B=vec2(mod(i+1.,8.),1.-floor(mod(i+1.,16.)/8.)); h=mix(texture(tRow,(A+e)/vec2(8.,2.)),texture(tRow,(B+e)/vec2(8.,2.)),k); } else h=texture(tHull,s); h.rgb*=smoothstep(.0,.05,h.a); return vec4(h.rgb*.5*mix(2.8,1.25,uLevel),h.a)*uPass.y; }
vec2 slope(vec2 p,float px,float busy){ vec2 s=vec2(0.); float a=.021+.018*busy; vec2 q=p*vec2(.8,1.15); vec2 dr=vec2(.10,-.22); for(int i=0;i<4;i++){ float w=smoothstep(.75,.2,px*float(1<<i)*.9); if(w<=0.) break; vec3 z=vec3(q+dr*uT*(1.+.35*float(i)),uT*.35*(1.+.5*float(i))); float e=.12, n=vnoise(z); s+=vec2(vnoise(z+vec3(e,0.,0.))-n,vnoise(z+vec3(0.,e,0.))-n)/e*a*w; q=rot2(1.1)*q*2.07; a*=.72; } return s; }
vec3 water(vec3 d){ float t=CP.z/max(-d.z,.004); vec3 P=CP+d*t; float px=t*t*TN*1.125/900./CP.z*2.; float wake=0.; if(uPass.y>.001){ vec2 w=P.xy-vec2(uPass.x-1.2,YC); wake=uPass.y*exp(-pow(abs(w.y)*.55,1.4))*smoothstep(6.6,3.,abs(w.x)); }
  vec2 s=slope(P.xy,px,wake*1.6)*uCalm; vec2 off=vec2(1.2*s.x,3.0*s.y); float spread=mix(.011,.034,smoothstep(3.,30.,t)); vec3 c=vec3(0.); vec2 l=lampK();
  for(int i=0;i<6;i++){ float k=(float(i)-2.5)*.9; vec2 uv=vUv+off+vec2(.0006*k,spread*k*(.55+.12*k)); uv.y=min(uv.y,.352); vec2 u=clamp(uv,vec2(.002),vec2(.998)); vec4 r=texture(tRSky,u); r.rgb*=step(.02,r.a); vec3 A=texture(tRLamp,vec2(u.x,.5+u.y*.5)).rgb, B=texture(tRLamp,vec2(u.x,u.y*.5)).rgb; vec3 e=rayDir(uv); e.z=abs(e.z); vec3 q=r.rgb*.5*K()*skyTint()+dec(A)*l.x+dec(B)*l.y+(1.-r.a)*skyCol(e)*1.02;
    if(uPass.y>.001&&P.y<YC+.7){ float v0=.1960-uPass.x*.0007; vec4 g=passAt(vec2(uv.x,2.*v0-uv.y)); q=q*(1.-g.a)+g.rgb; } c+=q/(1.+.32*max(q.r,q.g)); } c*=.1667;
  float co=-normalize(d).z, F=mix(.66,1.,pow(1.-co,3.)); F*=1.+2.2*s.y; return c*F*vec3(.90,.97,.98)+vec3(.007,.024,.025)*K()*.22*(1.-F); }
vec4 boats(vec2 uv){ vec2 b=uv.x<.45?uBob.xy:uBob.zw; vec2 c=uv.x<.45?vec2(.295,.05):vec2(.64,.05); vec2 q=uv-c; q=vec2(q.x+q.y*.5625*b.y,q.y-q.x*1.7778*b.y*.35-b.x); vec2 s=(q+c-vec2(.225,0.))/vec2(.675,.3481481); if(s.y>.998||s.x<0.||s.x>1.) return vec4(0.); s.y=max(s.y,.001); vec4 k=texture(tBSky,s); if(k.a<.004) return vec4(0.);
  vec3 r=lit(k.rgb,texture(tBLamp,vec2(s.x,.5+s.y*.5)).rgb,texture(tBLamp,vec2(s.x,min(s.y*.5,.4995))).rgb); return vec4(r,k.a)*(1.-smoothstep(.03,.45,texture(tOcc,uv).r)); }
void main(){ vec3 d=rayDir(vUv); vec4 S=texture(tSky,vUv); S.rgb*=step(.006,S.a); vec3 c=lit(S.rgb,texture(tLA,vUv).rgb,texture(tLB,vUv).rgb); float z0=texture(tZ,vUv).r, z=z0*z0*120.; 
  float h=1.-exp(-max(z-14.,0.)/230.); c=mix(c,skyCol(vec3(d.xy,.05))*.8*S.a,h*step(.01,S.a));
  vec4 B=boats(vUv); if(S.a<.996&&B.a<.996) c+=(1.-S.a)*(d.z<-.004?water(d):skyCol(d)+stars(vUv));
  if(uPass.y>.001){ vec4 g=passAt(vUv); float o=mix(1.,smoothstep(19.6,20.8,z),S.a); g*=o; c=c*(1.-g.a)+g.rgb; }
  c=c*(1.-B.a)+B.rgb; fragColor=vec4(c,1.); }`;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const STROKE = 2.5, boatX = t => -10.2 + 2.04 * t + .10 * Math.sin((t / STROKE) * 6.2832 - 1.2); // each stroke gives a slight surge
// no-WebGL mode: the same pictures, decoded on first use, and a small cover mask made from the depth picture
let pic = null; const pics = () => { if (!pic) { pic = {}; Promise.all(['hull', 'row', 'z', 'bsky'].map(n => assetBlob(`venice/${n}.webp`).then(createImageBitmap))).then(([hull, row, z, b]) => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(z, 0, 0); const I = x.getImageData(0, 0, 960, 540), D = I.data; for (let i = 0; i < D.length; i += 4) { const q = D[i] / 255, m = q * q * 120; D[i + 3] = 255 * (1 - ss(19.6, 20.8, m)); } x.putImageData(I, 0, 0); x.drawImage(b, .225 * 960, (1 - .3481481) * 540, .675 * 960, .3481481 * 540); const l = document.createElement('canvas'); l.width = 960; l.height = 540; Object.assign(pic, { hull, row, mask: c, lay: l, ok: true }); }).catch(() => { }); } return pic; };

export default {
  id: 'venice', name: 'ヴェネツィアの運河', kind: 'hybrid', why: '建物・橋・ゴンドラは立体で作って夕暮れと灯りの光を計算し、水面だけをシェーダーで動かすと、水に映った本物の鏡像が波で崩れる様子まで出せるため。',
  slider: { name: '夜の深まり', icon: 'lights', def: .5 },
  assets: ['sky', 'la', 'lb', 'bsky', 'blamp', 'rsky', 'rlamp', 'z', 'occ', 'hull', 'row'].map(n => `venice/${n}.webp`),
  credits: ['plastered_wall', 'plastered_wall_04', 'worn_plaster_wall', 'red_plaster_weathered', 'yellow_plaster', 'worn_brick_wall', 'white_sandstone_blocks_02', 'clay_roof_tiles_02', 'wood_shutter', 'wood_peeling_paint_weathered'].map(n => ({ what: 'Texture: ' + n, source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/' + n })),
  post: { exposure: 1.1, bloom: .5, bloomThreshold: .9, vignette: .3, samples: 0 },
  async create(env) {
    const o = { mips: false, repeat: false }, d = { ...o, srgb: false }, n = ['sky', 'la', 'lb', 'bsky', 'blamp', 'rsky', 'rlamp', 'z', 'occ', 'hull', 'row'], T = await Promise.all(n.map(k => env.texture(`venice/${k}.webp`, ['sky', 'bsky', 'rsky', 'hull', 'row'].includes(k) ? o : d))), v = x => ({ value: x }), t = k => v(T[n.indexOf(k)]);
    const U = { tSky: t('sky'), tLA: t('la'), tLB: t('lb'), tBSky: t('bsky'), tBLamp: t('blamp'), tRSky: t('rsky'), tRLamp: t('rlamp'), tZ: t('z'), tOcc: t('occ'), tHull: t('hull'), tRow: t('row'), uT: v(0), uLevel: v(.5), uCalm: v(1), uPass: v(new THREE.Vector4()), uBob: v(new THREE.Vector4()) }, q = env.quad(FRAG, U);
    return {
      update(f) {
        const t = f.reduced ? f.t * .5 : f.t, m = f.reduced ? .4 : 1; U.uT.value = t; U.uLevel.value = f.level; U.uCalm.value = .92 + .16 * Math.sin(t * .061) * Math.sin(t * .023 + 1); const R = f.rare;
        const wk = R ? Math.exp(-Math.pow((R.t - 8.2) / 1.6, 2)) : 0; U.uBob.value.set((.0013 * Math.sin(t * .93) + .0008 * Math.sin(t * 1.61 + 1)) * m * (1 + wk), .0052 * Math.sin(t * .71 + .6) * m * (1 + wk), (.0014 * Math.sin(t * .81 + 2) + .0008 * Math.sin(t * 1.43)) * m * (1 + wk), .0045 * Math.sin(t * .66 + 2.4) * m * (1 + wk));
        if (R) U.uPass.value.set(boatX(R.t), Math.min(1, R.p * 30, (1 - R.p) * 30), (R.t / STROKE * 16) % 16, .0035 * Math.sin(R.t * 2.5133 + .8)); else U.uPass.value.y = 0;
      },
      render(f, target) { q.render(target); },
    };
  },
  audio(a) {
    const R = a.rng, far = a.reverb({ dur: 4.5, tone: .35, wet: .7 }), wall = a.reverb({ dur: 1.6, tone: .45, wet: .4 }); const to = soft(a); const lap = a.water({ gain: .26, freq: 620, rate: .62, to }), bed = a.noise('brown', { to, gain: .16, type: 'lowpass', freq: 240, q: .2 }), air = a.wind({ gain: .10, freq: 280, to }); a.drift(lap, .10, 1.6); a.drift(bed, .06, .8);
    a.every(1.3, 4.2, w => { const p = R() * 1.7 - .85, f = 300 + R() * 330; for (let i = 0, n = 1 + R() * 3 | 0; i < n; i++) { a.tone({ freq: f * (1 + .3 * R()), glide: 1.5, dur: .13, gain: .016 + .012 * R(), attack: .012, pan: p, to: wall, when: w + i * (.13 + .12 * R()) }); a.burst({ type: 'lowpass', freq: 900, q: .4, dur: .28, attack: .06, decay: .1, gain: .04, pan: p, when: w + i * .16 }); } });     // water slapping stone and hulls
    a.every(11, 27, w => { const p = R() * 1.4 - .7, f = 190 + R() * 60; a.tone({ type: 'triangle', freq: f, glide: 1.22, dur: .42, gain: .008, attack: .12, pan: p, to: wall, when: w }); a.tone({ freq: 115, glide: .8, dur: .16, gain: .022, attack: .004, pan: p, to: wall, when: w + .5 }); });     // hull rubs the pole
    const bell = (w, f, g, p) => [[.5, .8, 5.5], [1, 1, 4.2], [1.19, .5, 3.2], [1.5, .3, 2.6], [2, .45, 2.2], [2.74, .14, 1.2]].forEach(([k, l, d]) => a.tone({ freq: f * k, dur: d, gain: g * l, attack: .012, pan: p, to: far, when: w }));
    a.every(26, 58, w => { const p = R() < .5 ? -.4 : .35, f = R() < .5 ? 262 : 311, n = 2 + R() * 3 | 0; for (let i = 0; i < n; i++) bell(w + i * 2.3, f, .0105 * (1 - .12 * i), p); });
    return { level(v) { air.set(.10 + .03 * v, 2); lap.set(.27 - .05 * v, 2); }, rare() { const t = a.ctx.currentTime; for (let i = 0; i < 4; i++) { const w = t + .5 + i * STROKE, p = -.7 + i * .45; a.burst({ type: 'bandpass', freq: 620, q: .5, dur: .9, attack: .3, decay: .28, gain: .11, pan: p, when: w }); for (let k = 0; k < 4; k++) a.tone({ freq: 480 + R() * 420, glide: 1.5, dur: .08, gain: .014, attack: .006, pan: p, to: wall, when: w + 1.15 + k * .12 }); a.tone({ type: 'triangle', freq: 205, glide: 1.15, dur: .22, gain: .009, attack: .05, pan: p, to: wall, when: w + .25 }); } } };
  },
  rares: [{ kind: 'gondola', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t, P = pics(), c = fx.ctx, w = fx.w, h = fx.h; fx.light([10, 18, 50], -.8 * Math.max(0, v - .5)); fx.light([120, 130, 180], .35 * Math.max(0, .5 - v));
    [[.424, .455, .016], [.541, .455, .016], [.357, .570, .020], [.376, .573, .014], [.608, .568, .018], [.718, .545, .026], [.004, .47, .04]].forEach(([x, y, r], i) => { fx.glow(x, y, r * 3.2, [255, 170, 80], (.05 + .22 * v) * (.94 + .06 * Math.sin(t * 1.3 + i * 2))); });
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const u = (i * .6180339) % 1, y = .68 + .31 * u * u, z = (y - .62) / .38, x = .5 + (((i * .7548777) % 1) - .5) * (.22 + .25 * z), a = Math.max(0, Math.sin(t * (.5 + .4 * u) + i * 1.9)); c.fillStyle = `rgba(${i % 3 ? '150,170,215' : '255,190,120'},${.10 * a})`; c.beginPath(); c.ellipse(x * w, y * h, (.008 + .022 * z) * w, (.0008 + .0016 * z) * h, 0, 0, 7); c.fill(); } c.restore();
    if (f.rare && P.ok) { const R = f.rare, X = boatX(R.t), fr = Math.floor(R.t / STROKE * 16) % 16, l = P.lay.getContext('2d'), x0 = (.2347525 + X * .04252) * 960, W = .5039469 * 960, y0 = (1 - .4271408 + X * .0007) * 540, H = .2376549 * 540; l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, 960, 540);
      const boat = () => { const a = .1928737 * W, q = .16189 * W; l.drawImage(P.hull, 0, 0, P.hull.width * .1928737, P.hull.height, 0, 0, a, H); l.drawImage(P.hull, P.hull.width * .3547637, 0, P.hull.width * .6452363, P.hull.height, a + q, 0, W - a - q, H); const cw = P.row.width / 8, ch = P.row.height / 2; l.drawImage(P.row, (fr % 8) * cw, (fr >> 3) * ch, cw, ch, a, 0, q, H); }, yw = (1 - .1960 + X * .0007) * 540;
      l.save(); l.beginPath(); l.rect(0, yw, 960, 540); l.clip(); l.globalAlpha = .55; l.translate(x0, 2 * yw - y0); l.scale(1, -1); boat(); l.restore(); l.save(); l.beginPath(); l.rect(0, 0, 960, yw); l.clip(); l.translate(x0, y0); boat(); l.restore(); l.globalCompositeOperation = 'destination-out'; l.drawImage(P.mask, 0, 0); c.save(); c.globalAlpha = Math.min(1, R.p * 30, (1 - R.p) * 30); c.drawImage(P.lay, 0, 0, w, h); c.restore(); }
  } },
};
