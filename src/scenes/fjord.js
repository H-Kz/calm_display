import * as THREE from 'three';
import { tileNoise, SKY_GLSL } from './shared/terrain.js';
import { levelled, shimmer } from './shared/levels.js';

const HZ = .42, TW = 1.1547, CAM = 9;
const VIEW = `const float HZ=${HZ}, TW=${TW}, CAM=${CAM}.; const vec3 SUN=normalize(vec3(-.80,.33,-.42));\n`;
const COMP = VIEW + /* glsl */`
uniform sampler2D tCol,tG,tD,tRC,tRG,tN,tBoat; uniform float uT,uMist; uniform vec4 uRing[5]; uniform vec4 uBoat; // boat: x, z, alpha, wake
float undist(float v){ return 15.*exp2(v*11.); }
${SKY_GLSL}
vec4 cloud(vec2 p,float z,float seed,float soft){ vec2 q=vec2(p.x/2600.+seed*.37+uT*.00042*(1.+seed*.21),p.y/900.+seed*.61); float a=texture(tN,q).b; float b=texture(tN,q*vec2(2.7,2.1)-vec2(uT*.0009,uT*.0003)).a; return vec4(a,b,0,0); }
vec3 fog(vec3 c,float dist,vec2 r,float cy){ // sheets of mist hanging between the walls, back to front
  for(int i=5;i>=0;i--){ float fi=float(i); float z=520.*pow(1.52,fi); if(dist<z*.72) continue; float y=cy+r.y*z; vec4 n=cloud(vec2(r.x*z,y),z,fi*1.7,0.); float d=n.x*.72+n.y*.42; 
    float top=mix(45.,150.,uMist)*(.55+.9*n.x)+fi*mix(16.,46.,uMist); float low=smoothstep(top,top*.15,y); float band=exp(-pow((y-mix(330.,390.,.5+.5*sin(fi*2.3))-90.*fi*.4)/mix(60.,120.,uMist),2.))*smoothstep(.50,.80,d)*mix(.35,.95,uMist);
    float a=max(low*smoothstep(mix(.62,.26,uMist),mix(.95,.72,uMist),d+.25*low),band); a*=mix(.55,.90,uMist)*smoothstep(z*.72,z*1.25,dist); 
    vec3 fc=mix(vec3(.29,.33,.47),vec3(.62,.52,.55),sat((y-60.)/420.))*(.82+.36*n.y); c=mix(c,fc,sat(a)); }
  return c; }
vec3 falls(vec3 c,vec2 uv){ for(int i=0;i<2;i++){ vec3 F=i==0?vec3(.3155,.652,.487):vec3(.4075,.562,.478); float k=(F.y-uv.y)/(F.y-F.z); if(k<0.||k>1.||abs(uv.x-F.x)>.02) continue; float fi=float(i); 
  float x=F.x+.0035*k*k*(1.-fi*.5)+.0007*(texture(tN,vec2(fi*.3+.1,uv.y*1.3)).a-.5)*4.; float w=mix(.00028,.00085,k); float br=smoothstep(.36,.56,texture(tN,vec2(fi*.4+.2,uv.y*2.1)).a);
  float n=texture(tN,vec2(uv.x*14.,uv.y*2.6+uT*.05)).a; float e=smoothstep(0.,.08,k)*smoothstep(1.,.82,k); float a=exp(-pow((uv.x-x)/w,2.))*(.25+.9*n)*(.3+.7*br)*e; a+=.16*exp(-pow((uv.x-x)/(w*5.),2.))*smoothstep(.35,.8,k)*n*e; c=mix(c,vec3(.46,.50,.62),sat(a*.75)); } return c; }
vec3 boat(vec3 c,vec2 uv,float m){ if(uBoat.z<=0.) return c; float k=88./uBoat.y, vb=HZ+(m>.5?1.:-1.)*CAM/uBoat.y/(TW*.5625); vec2 q=vec2((uv.x-.5-uBoat.x/uBoat.y/TW)/(.108*k)+.5,(uv.y-vb)/(.108*k)+.185); if(q.x<=0.||q.x>=1.||q.y<=.0||q.y>=1.) return c; vec4 b=texture(tBoat,vec2(q.x,q.y*.5+(m>.5?0.:.5))); return mix(c,mix(b.rgb,vec3(.36,.37,.48),.10),b.a*uBoat.z); }
vec3 mirror(vec2 uv){ vec2 q=vec2(uv.x,(uv.y-.42)/(464./1080.)); vec3 c=texture(tRC,q).rgb; vec4 g=texture(tRG,q); c=falls(c,uv); vec3 r=c+g.g*skyAt(uv,uT); r=fog(r,undist(g.r),vec2((uv.x-.5)*TW,(uv.y-HZ)*TW*.5625),-CAM); return boat(r,uv,1.); }
void main(){ vec4 g; g=texture(tG,vUv); float cov=g.g; vec3 c=vec3(0); if(cov>.003){ c=texture(tCol,vUv).rgb/max(cov,.05); c=falls(c,vUv); c+=g.r*skyAt(vUv,uT); c=fog(c,undist(texture(tD,vUv).r),vec2((vUv.x-.5)*TW,(vUv.y-HZ)*TW*.5625),CAM)*cov; } 
  if(cov<.997){ float Y=min((vUv.y-HZ)*TW*.5625,-.0006), z=min(CAM/-Y,9000.); vec2 p=vec2((vUv.x-.5)*TW*z,z);
    float w=smoothstep(.50,.72,texture(tN,p/vec2(1500.,2600.)+vec2(uT*.0006,uT*.0002)).b+.18*texture(tN,p/vec2(260.,700.)).a-.05); 
    vec2 n=texture(tN,p/vec2(23.,31.)+vec2(uT*.006,uT*.004)).rg*.6+texture(tN,p.yx/vec2(9.,7.5)+vec2(-uT*.012,uT*.007)).gr*.5+texture(tN,p/vec2(3.1,2.7)+vec2(uT*.02,-uT*.013)).rg*.35;
    float amp=mix(.0065,.034,w); vec2 s=n*amp; float swell=.0022*sin(p.y*.11+p.x*.035+uT*.5+3.*texture(tN,p/400.).b); s.y+=swell;
    if(uBoat.w>0.){ vec2 b=p-uBoat.xy; float ast=-b.x; if(ast>-1.){ float arm=abs(abs(b.y)-ast*.36-.6); float e=uBoat.w*exp(-ast*.022)*smoothstep(-1.,2.,ast); float W=.35+ast*.045; s+=e*vec2(.03,.075)*sin((ast*.6-abs(b.y)*2.6)*1.5)*exp(-arm*arm/(W*W*6.)); s+=e*n*.09*exp(-b.y*b.y/(1.+ast*.05)); } }
    for(int i=0;i<5;i++){ vec4 R=uRing[i]; if(R.w<.004) continue; vec2 d=p-R.xy; float r=length(d), R0=R.z*2.3, q=r-R0; if(abs(q)>7.) continue; s+=d/max(r,.2)*R.w*cos(q*2.1)*exp(-q*q*.14)*smoothstep(0.,1.2,r)*(q<0.?.75:1.); }
    float gy=-Y; vec3 rc=vec3(0); float blur=mix(.0015,.020,w)+.0012; 
    for(int i=0;i<3;i++){ float o=(float(i)-1.)*blur; vec2 u=vec2(vUv.x+s.x*.35/TW,2.*HZ-vUv.y+(s.y*1.9+o)/(TW*.5625)); u.y=max(u.y,HZ+.0015); u.y=u.y>.848?1.696-u.y:u.y; rc+=mirror(u)*(i==1?.44:.28); }
    float F=fresnel(gy/sqrt(1.+gy*gy)+max(s.y,0.)*.5,.02); F=mix(F,.62,.35); vec3 deep=vec3(.010,.028,.040)+vec3(.012,.03,.04)*w; vec3 wc=mix(deep,rc,F); 
    wc=fog(wc,z,vec2((vUv.x-.5)*TW,Y),CAM); c+=(1.-cov)*wc; } c=boat(c,vUv,0.);
  fragColor=vec4(c,1.); }`;

export default {
  id: 'fjord', touch: true, name: 'フィヨルド', kind: 'hybrid', why: '実際の標高データから山と水面の映り込みを一度だけ立体計算し、霧と水だけを毎フレーム動かすと写真に近くなるため。',
  slider: { name: '霧の濃さ', icon: 'mist', def: .5 }, assets: ['land', 'land_g', 'land_d', 'mirror', 'mirror_g', 'boat', 'sky', 'lo', 'hi'].map(n => `fjord/${n}.webp`),
  credits: [{ what: '標高データ (3D Elevation Program)', source: 'U.S. Geological Survey', license: 'Public Domain', url: 'https://www.usgs.gov/3d-elevation-program' }, { what: '空 (belfast_sunset_puresky)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/belfast_sunset_puresky' }],
  post: { exposure: 1.15, bloom: .22, bloomThreshold: 1.1, vignette: .22, samples: 0 },
  async create(env) {
    const px = (n, srgb, o) => env.texture(`fjord/${n}.webp`, { srgb, repeat: false, mips: false, ...o });
    const [col, g, d, rc, rg, bt, sky, noise] = await Promise.all([px('land', true), px('land_g', false), px('land_d', false), px('mirror', true, { mips: true }), px('mirror_g', false), px('boat', true, { mips: true }), px('sky', true), tileNoise(env)]);
    const V4 = (...a) => ({ value: new THREE.Vector4(...a) }), v = x => ({ value: x });
    const q = env.quad(COMP, { tCol: v(col), tG: v(g), tD: v(d), tRC: v(rc), tRG: v(rg), tBoat: v(bt), tN: v(noise), tSky: v(sky), uSkyR: V4(HZ, 1, .08, 1 / 260), uSkyK: V4(1, 1, 1, .035), uT: v(0), uMist: v(.5), uRing: v(Array.from({ length: 5 }, () => new THREE.Vector4())), uBoat: V4(0, 88, 0, 0) });
    const rings = q.uniforms.uRing.value, amp = rings.map(() => 0); let next = 0, lastT = -9;
    return {
      touch(p, f) { if (p.phase === 'up' || p.y > HZ - .05 || (p.phase === 'move' && f.t - lastT < .3)) return 0; lastT = f.t; const z = CAM / ((HZ - p.y) * TW * .5625); rings[next].set((p.x - .5) * TW * z, z, 0, 0); amp[next] = p.phase === 'down' ? .17 : .09; next = (next + 1) % 5; return p.phase === 'down' ? 1 : .4; },
      update(f) { env.signal.throwIfAborted(); // engine may warm a scene that was cancelled during upload
        const u = q.uniforms, R = f.rare; rings.forEach((r, i) => { if (amp[i] > 0) { r.z += f.dt; r.w = amp[i] * Math.min(1, r.z * 5) * Math.exp(-r.z * .42); if (r.z > 11) amp[i] = r.w = 0; } }); u.uT.value = f.t; u.uMist.value = f.level; const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
        if (R) u.uBoat.value.set(-58 + 52 * R.p, 88, ss(0, .06, R.p) * ss(1, .78, R.p), ss(0, .1, R.p) * ss(1, .7, R.p)); else u.uBoat.value.set(0, 88, 0, 0); },
      render(f, target) { q.render(target); },
    };
  },
  audio(a) {
    const rv = a.reverb({ dur: 4, tone: .25, wet: .5 }), lp = a.filter('lowpass', 900, .4);
    const air = a.wind({ gain: .2, freq: 300 }), lap = a.water({ gain: .15, freq: 420, rate: .55, to: lp }), low = a.noise('brown', { gain: .07, type: 'lowpass', freq: 150 }), falls = a.noise('pink', { gain: .02, type: 'bandpass', freq: 750, q: .4 });
    a.drift(lap, .07, 1.6); a.drift(low, .03, .7);
    a.every(3.5, 9, () => a.burst({ type: 'bandpass', freq: 330 + 260 * a.rng(), q: 1.1, dur: 1.4, decay: .3, attack: .16, gain: .035 + .03 * a.rng(), pan: a.rng() * 1.6 - .8 })); // small waves on stone
    a.every(28, 75, w => { const p = a.rng() * 1.4 - .7, f = 950 + 200 * a.rng(), n = 2 + (a.rng() * 2 | 0); for (let i = 0; i < n; i++) a.tone({ freq: f * (1 - i * .03), glide: .72, dur: .42, attack: .06, gain: .006, pan: p, when: w + i * .62, to: rv }); }); // far gull
    return {
      level(v) { air.set(.23 - .09 * v); air.setFreq(330 - 110 * v); lp.frequency.setTargetAtTime(1000 - 420 * v, a.ctx.currentTime, .6); falls.set(.026 - .012 * v); },
      touch(p, s) { const t = a.ctx.currentTime, q = p.x - .5; a.tone({ freq: 330 + 160 * a.rng(), glide: 1.9, dur: .16, gain: .07 * s, attack: .005, pan: q, when: t, to: rv }); a.tone({ freq: 560 + 200 * a.rng(), glide: 1.5, dur: .1, gain: .03 * s, attack: .004, pan: q, when: t + .11, to: rv }); a.burst({ type: 'bandpass', freq: 900, q: .7, dur: .4, attack: .01, decay: .07, gain: .06 * s, pan: q, when: t }); },
      rare() { const t = a.ctx.currentTime, g = a.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.8, t + 3.5); g.gain.linearRampToValueAtTime(.7, t + 6); g.gain.linearRampToValueAtTime(0, t + 10);
        const f = a.filter('lowpass', 260, .8, g); a.every(.21, .23, w => { if (w < t + 10) a.burst({ kind: 'brown', type: 'lowpass', freq: 210, q: 1.4, dur: .12, decay: .035, attack: .008, gain: .16, pan: -.5 + (w - t) * .06, to: f }); }); }, // slow single-cylinder engine
    };
  },
  rares: [{ kind: 'boat', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; shimmer(fx, levelled(fx, 'fjord', v, .5), t, 0, .6, 1, .4, .0014);
    if (v > .5) fx.mist(.45 + .01 * Math.sin(t * .05), .2, [165, 168, 195], (v - .5) * .5);
    fx.mist(.56 + .008 * Math.sin(t * .07), .07, [165, 172, 198], .02 + .16 * v + .1 * v * Math.sin(t * .04) ** 2);
    if (f.rare) { const p = f.rare.p, a = Math.min(1, p * 10, (1 - p) * 4.5), x = -.07 + .51 * p; fx.sprite(boat, x, .735, .085, a); }
  } },
};
function boat(c) { // side view, one unit = sprite height
  const g = c.createLinearGradient(0, -.1, 0, .12); g.addColorStop(0, '#3c4a63'); g.addColorStop(.28, '#46546c'); g.addColorStop(.34, '#d9cfcc'); g.addColorStop(1, '#8f8d99');
  const w = c.createLinearGradient(-2.8, 0, -.5, 0); w.addColorStop(0, 'rgba(190,196,214,0)'); w.addColorStop(1, 'rgba(190,196,214,.3)'); c.fillStyle = w; c.beginPath(); c.moveTo(-.55, .115); c.lineTo(-2.8, .07); c.lineTo(-2.8, .2); c.closePath(); c.fill();
  c.fillStyle = '#cbbdb4'; c.fillRect(-.36, -.33, .3, .32); c.fillStyle = '#5d4a3a'; c.fillRect(-.4, -.37, .38, .045); c.fillStyle = '#f0c98a'; c.fillRect(-.32, -.27, .1, .1); c.fillRect(-.19, -.27, .09, .1);
  c.fillStyle = '#4b4440'; c.fillRect(-.16, -.62, .014, .27); c.fillStyle = g; c.beginPath(); c.moveTo(-.6, -.03); c.quadraticCurveTo(.1, .03, .66, -.16); c.quadraticCurveTo(.56, .05, .47, .12); c.lineTo(-.56, .12); c.closePath(); c.fill();
}
