// Hybrid: path-traced (offline) bridge, shore and pier + live wheel, boats, ship; water reflects the real lights of this very frame.
import * as THREE from 'three';
import { CAM, SKY, WHEEL } from './bay/common.js';
import { createWheel, project, TX } from './bay/wheel.js';
import { levelled, shimmer } from './shared/levels.js';

const TH = CAM.th.toFixed(6), TXs = TX.toFixed(6);
// boats: x, z, heading, kind (0 small boat, 1 ferry); ship: x, alpha, heading
const FLOAT = `uniform vec4 uB[3]; uniform vec4 uShip; uniform float uT,uL;
vec2 metre(vec2 uv,float x,float z){ return vec2((uv.x-.5)*2.*${TXs}*z-x,(uv.y-.40)*2.*${TH}*z+12.); }
void over(inout vec3 c,vec3 s,float a){ c=mix(c,s,a); }
float bx(vec2 p,vec2 a,vec2 b,float w){ vec2 q=smoothstep(a-w,a+w,p)*smoothstep(b+w,b-w,p); return q.x*q.y; }
vec3 dot3(vec2 p,vec2 c,float r,vec3 k){ vec2 d=p-c; return k*exp(-dot(d,d)/(r*r)); }
vec3 boats(vec3 c,vec2 uv,float px){ for(int i=0;i<3;i++){ vec4 b=uB[i]; vec2 p=metre(uv,b.x,b.y); p.x*=b.z; float w=px*b.y*${TH}; if(abs(p.x)>34.||p.y>22.||p.y<-1.) continue;
    if(b.w>1.5){ float sh=.9*smoothstep(4.,12.5,abs(p.x)); over(c,vec3(.050,.026,.018),bx(p,vec2(-11.5-p.y*.7,0.),vec2(11.5+p.y*.9,1.25+sh),w)); over(c,vec3(.035,.022,.018),bx(p,vec2(-9.,1.2),vec2(8.4,3.6),w)); float wn=bx(p,vec2(-8.7,1.5),vec2(8.1,2.75),w); float pn=smoothstep(.03,.10,abs(fract(p.x/1.5)-.5)); c+=vec3(1.,.66,.32)*.80*wn*pn*uL*(.75+.35*hash21(vec2(floor(p.x/1.5),4.))); over(c,vec3(.085,.062,.050),bx(p,vec2(-10.-.3*(3.6-p.y),3.45),vec2(9.4+.3*(3.6-p.y),4.25-.012*p.x*p.x*.35),w));
      float q=clamp(floor(p.x/1.7+.5),-5.,5.)*1.7; float r=max(.34,w*1.1), e=min(1.,.34/r*1.7); vec2 l=(p-vec2(q,3.05))/vec2(1.,1.15); c+=vec3(1.,.42,.13)*3.1*uL*e*exp(-dot(l,l)/(r*r)); c+=vec3(1.,.55,.22)*.10*uL*exp(-pow(p.x/12.,4.)-pow((p.y-2.6)/2.2,2.)); over(c,vec3(.19,.135,.095),bx(p,vec2(-9.6,3.98-.012*p.x*p.x*.35),vec2(9.0,4.25-.012*p.x*p.x*.35),w*.6)); over(c,vec3(.06),bx(p,vec2(-9.25,4.),vec2(-9.1,5.3),w*.5)); c+=dot3(p,vec2(-9.18,5.4),max(.16,w*.9),vec3(1.,.90,.74)*2.2); continue; } float hl=b.w>.5?17.:6., k=b.w>.5?1.:.55;
    float hull=bx(p,vec2(-hl,0.),vec2(hl+p.y*.5,2.4*k+.5*k*smoothstep(0.,hl,p.x)),w); over(c,vec3(.016,.020,.028)+vec3(.05,.045,.04)*smoothstep(1.6*k,2.4*k,p.y),hull); if(b.w>.5){ over(c,vec3(.07,.068,.066),bx(p,vec2(-14.,2.2),vec2(11.,5.6),w)); float wn=bx(p,vec2(-13.,3.1),vec2(9.6,4.7),w)*smoothstep(.06,.16,abs(fract(p.x/2.2)-.5)*2.); c+=vec3(1.,.80,.54)*.85*wn*uL; over(c,vec3(.06),bx(p,vec2(1.,5.5),vec2(8.,8.),w)); c+=vec3(1.,.82,.58)*.4*uL*bx(p,vec2(3.,6.3),vec2(7.6,7.4),w); } else { over(c,vec3(.05),bx(p,vec2(-2.6,1.2),vec2(1.8,3.3),w)); c+=vec3(1.,.78,.5)*.8*uL*bx(p,vec2(-1.8,2.),vec2(1.4,2.9),w); }
    float r=max(.42,w*1.15), e=min(1.,.42/r*1.6); c+=dot3(p,vec2(b.w>.5?2.:-.4,b.w>.5?11.:6.2),r,vec3(1.,.93,.80)*7.*e); c+=dot3(p,vec2(hl*.8,3.*k),r*.8,b.z>0.?vec3(.05,.9,.35)*1.3*e:vec3(1.,.10,.05)*1.6*e); } return c; }
vec3 ship(vec3 c,vec2 uv,float px,float mask){ if(uShip.y<.002) return c; float z=800.; mask*=step(uv.x,.549); vec2 p=metre(uv,uShip.x,z); p.x*=uShip.z; float w=px*z*${TH}; if(abs(p.x)>100.||p.y>52.||p.y<0.) return c; vec3 o=c; float bow=smoothstep(40.,88.,p.x);
  float hull=bx(p,vec2(-84.+1.5*p.y*.2,0.),vec2(74.+p.y*1.35,9.5+2.*bow),w); over(c,mix(vec3(.022,.030,.050),vec3(.11,.11,.115),smoothstep(6.,7.,p.y))*(.7+.4*p.y/10.),hull);
  for(int i=0;i<6;i++){ float f=float(i), y=9.3+f*3.05, x0=-80.+f*f*.55, x1=60.-f*3.4-(f>3.5?10.:0.); float d=bx(p,vec2(x0,y-.3),vec2(x1,y+3.05),w); over(c,mix(vec3(.25,.225,.19),vec3(.17,.17,.175),smoothstep(y,y+3.,p.y))*(1.05-.05*f)*(.88+.12*step(.08,fract(p.x/2.3))),d); float u=p.x/2.3; float on=step(hash21(vec2(floor(u),f)),f<1.5?.97:.66); float wn=bx(p,vec2(x0+1.5,y+.55),vec2(x1-1.5,y+2.2),w)*smoothstep(.5,.5-.12-w*.3,abs(fract(u)-.5)*1.12); float hh=hash21(vec2(floor(u),f+9.)); c+=mix(vec3(1.,.72,.42),vec3(1.,.90,.74),hh)*uL*wn*on*(.22+1.05*hh*hh); if(f>.5&&f<1.5){ vec2 lb=vec2((fract(p.x/11.)-.5)*11.,p.y-y-1.25)/vec2(3.7,1.05); float a=smoothstep(1.12,.95,dot(lb,lb))*step(x0+6.,p.x)*step(p.x,x1-10.); over(c,mix(vec3(.30,.27,.23),vec3(.34,.115,.03),step(0.,lb.y)),a); } }
  over(c,vec3(.13,.13,.135),bx(p,vec2(30.,27.4),vec2(44.,31.8),w)); c+=vec3(.9,.85,.7)*.35*bx(p,vec2(31.,29.4),vec2(44.,31.),w); float fx=p.x+(p.y-27.)*.35; over(c,vec3(.10,.115,.15),bx(vec2(fx,p.y),vec2(-44.,27.),vec2(-31.,39.),w)); c+=vec3(1.,.8,.55)*.16*bx(vec2(fx,p.y),vec2(-44.,27.),vec2(-31.,39.),w)*smoothstep(39.,27.,p.y);
  over(c,vec3(.08),bx(p,vec2(36.7,31.),vec2(37.3,43.),w)); float ln=28.3+ (p.x>37.?(80.-p.x)*.0+(43.-28.3)*(1.-(p.x-37.)/45.)-13.*(p.x-37.)/45.*.0:0.); 
  if(p.x>37.&&p.x<82.){ float y=mix(42.6,12.,(p.x-37.)/45.); float q=fract(p.x/3.); c+=vec3(1.,.82,.58)*2.2*uL*exp(-pow((p.y-y)/max(.5,w),2.))*exp(-pow((q-.5)*3./max(.5,w),2.)); } if(p.x<37.&&p.x>-37.){ float y=42.6-3.2*(37.-p.x)/74.-5.*(1.-pow((p.x)/37.,2.)); float q=fract(p.x/3.); c+=vec3(1.,.82,.58)*2.*uL*exp(-pow((p.y-y)/max(.5,w),2.))*exp(-pow((q-.5)*3./max(.5,w),2.)); }
  c+=dot3(p,vec2(37.,43.6),max(.6,w),vec3(1.,.93,.82)*4.); return mix(o,c,uShip.y*(1.-mask)); }`;
const TEX = `uniform sampler2D tS,tW,tM; vec3 lit(vec2 uv,float lod,float L){ return textureLod(tS,uv,lod).rgb*.8*(1.-textureLod(tM,uv,lod).g)*mix(.86,1.12,L)+min(textureLod(tW,uv,lod).rgb*3.*mix(.75,1.55,L),6.); }`;

const BACK = SKY + TEX + FLOAT + `uniform float uLevel; void main(){ if(vUv.y<.374&&texture(tM,vUv).r<.003){ fragColor=vec4(0.,0.,0.,1.); return; } vec3 d=bayRay(vUv); float sky=texture(tM,vUv).g; vec3 c=lit(vUv,0.,uLevel); if(sky>.004){ vec3 s=baySky(d); vec2 q=d.xz/(max(d.y,0.)+.10); float cl=smoothstep(-.05,.62,fbm(q*vec2(.55,.9)+vec2(uT*.0022,uT*.0006),5)); s=mix(s,s*.72+vec3(.034,.029,.030)*(.35+exp(-d.y*7.)),cl*.62);
    vec2 g=vUv*vec2(192.,108.), id=floor(g); float h=hash21(id); if(h>.984){ vec2 o=(hash22(id+3.)-.5)*.7; float r=length(fract(g)-.5-o)*10.; s+=vec3(.85,.92,1.)*(.05+.40*pow(hash21(id+9.),4.))*exp(-r*r*1.1)*smoothstep(.10,.32,d.y)*(1.-cl)*(.9+.1*sin(uT*.6+h*900.)); } c+=s*sky; }
  { vec3 w=texture(tW,vUv).rgb; float mx=max(w.r,w.b); vec3 hue=mix(vec3(1.,.70,.40),vec3(.80,.94,1.),smoothstep(.72,.92,w.b/max(w.r,.01))); c+=hue*5.*smoothstep(.72,.98,mx)*uL; } // lamps: brilliance lost by clipping in the file
  c=ship(c,vUv,1./540.,texture(tM,vUv).r); fragColor=vec4(c,1.); }`;
// mirror source: what stands above the water, small; alpha = open sky
const SRC = SKY + TEX + FLOAT + `uniform float uLevel; void main(){ vec2 uv=vec2(vUv.x,.40+vUv.y*.60); if(uv.y<.405) uv.y=.405; vec3 c=lit(uv,1.,uLevel); for(int i=0;i<4;i++){ vec3 w=textureLod(tW,uv+(vec2(i&1,i>>1)-.5)*vec2(1./1920.,1./540.),0.).rgb*3.; float l=max(w.r,w.g); c+=w*mix(vec3(1.,.82,.60),vec3(1.),smoothstep(.7,.9,w.b/max(w.r,.01)))*(.75+.42*l*l)*uL; } { vec3 t=textureLod(tS,uv,1.).rgb*.8; float wh=smoothstep(.22,.45,t.b)*step(.45,uv.y); c+=t*wh*vec3(1.6,1.75,1.85)*uL; } float sky=textureLod(tM,uv,1.).g; c=ship(c,uv-vec2(0.,.018),1./135.,textureLod(tM,uv,1.).r); fragColor=vec4(c,sky); }`;
const BLUR1 = `uniform sampler2D tI; uniform float uH; void main(){ vec4 s=vec4(0.); for(int i=-3;i<=3;i++) s+=texture(tI,vec2(vUv.x,vUv.y+float(i)*1.6/uH)); fragColor=s/7.; }`;
// rows = mean angle below the horizon; how a rough sea stretches every light down towards the viewer
const BLUR2 = `uniform sampler2D tI; uniform float uK; void main(){ float e=vUv.y*.6; vec4 s=vec4(0.); float w=0.; for(int i=0;i<22;i++){ float a=(float(i)+.5)/22.; a=a*a*.6*(.35+.65*a)+.004; float ja=(.6/22.)*(a/.6*2.+.12); float d=(a-e)/mix(.055,.12,uK); float k=(exp(-.5*d*d)+.34/(1.+d*d*.45))*ja; s+=texture(tI,vec2(vUv.x,a/.6))*k; w+=(1.+.10)*.0+k; } float n=1.75*mix(.055,.12,uK); fragColor=vec4(s.rgb/n,s.a/w); }`;
const WATER = SKY + FLOAT + `uniform sampler2D tR,tM,tW; uniform float uLevel; uniform vec2 uRes;
vec3 wave(vec2 p,float fp){ vec3 g=vec3(0.); float f=.055,a=1.; vec2 dr=vec2(.8,.6); for(int i=0;i<7;i++){ float fade=smoothstep(.9,.25,fp*f); if(fade<=0.) break; vec2 q=p*f*vec2(.62,1.)+dr*uT*(.16+.10*float(i))*vec2(1.,.8); float e=.18; float n=snoise(q),nx=snoise(q+vec2(e,0.)),ny=snoise(q+vec2(0.,e)); g+=vec3((nx-n)/e*.62,(ny-n)/e,n)*a*fade; f*=2.13; a*=.86; dr=vec2(-dr.y,dr.x)*.98+vec2(.12,.05); } return g; }
void main(){ float m=texture(tM,vUv).r; vec2 mt=texture(tM,vUv).rg; float e=.40-vUv.y; float z=12./(max(e,.0006)*2.*${TH}); float x=(vUv.x-.5)*2.*${TXs}*z; float shore=1326.; if(z>shore) discard; vec2 P=vec2(x,z); float fp=z*z*2.*${TH}/12./uRes.y; vec3 g=wave(P,fp*.55);
  float wk=0., foam=0.; for(int i=0;i<4;i++){ vec4 b=i<3?uB[i]:vec4(uShip.x,800.,uShip.z,2.); float al=i<3?1.:uShip.y; float hl=b.w>1.5?80.:b.w>.5?16.:5.; float s=(b.x-x)*b.z+hl*.7; float dz=abs(z-b.y); if(s>0.&&s<420.){ float arm=dz-(1.+s*.17); float W=1.2+s*.03+fp*.7; float fall=exp(-s/(b.w>.5?170.:80.))*al; wk+=fall*exp(-arm*arm/(W*W))*1.3; foam+=fall*exp(-pow(dz/(1.2+.02*s+fp*.6),2.))*exp(-s/60.); } }
  { vec2 q=vec2(vUv.x*150.,e*1100.); float far=smoothstep(.9,6.,fp); g.xy+=far*vec2(snoise(q+vec2(uT*.10,-uT*.35)),snoise(q*vec2(1.7,1.3)+vec2(-uT*.12,uT*.3)))*vec2(2.6,1.1); }
  vec2 sl=g.xy*.062*(1.+.9*wk); float amp=smoothstep(0.,.05,e); float ee=e+sl.y*mix(.55,1.,amp)*mix(1.,.86,uLevel)-.02*wk; ee=abs(ee); vec2 uv=vec2(vUv.x+sl.x*mix(.035,.085,amp),ee/.6); vec4 R=texture(tR,uv);
  float cosv=clamp(sin(atan(e*2.*${TH}))+.05+.55*abs(sl.y),0.,1.); float F=.02+.98*pow(1.-cosv,5.); vec3 sk=baySky(normalize(vec3(uv.x-.5,.035+ee*.75+.05*abs(g.z),1.))); vec3 c=sk*R.a*F*(.92+.22*g.z); float gl=.34+1.15*smoothstep(-.45,.95,g.y*.55-g.z*.45); vec3 rl=R.rgb; rl=max(mix(vec3(dot(rl,vec3(.3,.6,.1))),rl,1.18),0.); rl/=1.+.55*max(rl.r,rl.g); c+=rl*F*mix(1.3,2.8,uLevel)*gl; c+=vec3(.0018,.0042,.0068)*(1.+.4*g.z);
  c+=(foam*.05+wk*.010)*vec3(.75,.85,1.)*(.7+.5*g.z); float hz=exp(-pow(z/3300.,1.2)); c=mix(baySky(vec3((vUv.x-.5),.015,1.))*.5,c,mix(1.,hz,.5)); c*=1.-.55*exp(-pow((z-shore)/60.,2.));
  fragColor=vec4(c,1.-smoothstep(.3,.7,m)); }`;
// boats sit on the water, in front of everything
const BOAT = FLOAT + `uniform sampler2D tM; void main(){ vec3 k=vec3(-1.); vec3 a=boats(vec3(0.),vUv,1./540.), b=boats(vec3(1.),vUv,1./540.); float al=1.-clamp(b.g-a.g,0.,1.); if(al<.003&&dot(a,a)<1e-7) discard; float far=abs(vUv.x-.5-uB[2].x/uB[2].y/${TXs}*.5)<.03&&(vUv.x>.72||vUv.x<.62)&&vUv.y>.3700?1.-texture(tM,vUv).r:1.; fragColor=vec4(a,al)*far; }`;
const SRCBOAT = FLOAT + `void main(){ vec2 uv=vec2(vUv.x,.40+vUv.y*.6); vec3 a=vec3(0.); for(int i=0;i<3;i++){ vec4 b=uB[i]; vec2 p=metre(uv-vec2(0.,12./b.y/${TH}*.5),b.x,b.y); float r=2.2; a+=vec3(1.,.86,.64)*(b.w>1.5?2.6:b.w>.5?1.5:.8)*vec3(1.,b.w>1.5?.72:1.,b.w>1.5?.5:1.)*uL*exp(-pow(p.x/(b.w>.5?9.:3.),2.)-pow((p.y-4.)/2.6,2.)); } if(dot(a,a)<1e-6) discard; fragColor=vec4(a,0.); }`;

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// at t = 12 (the poster) all three are out of sight, so the fallback can move its own boats over that picture
const fleet = t => { const B = [[365, 1, 1, 3.4, 0], [215, -1, 2, 1.5, 22], [930, -1, 0, 2.4, 271]]; return B.map(([z, d, k, v, o]) => { const half = z * TX + 60, L = 2 * half + 130, s = ((t * v + o) % L + L) % L; return [d * (s - half), z, d, k]; }); };
const shipAt = r => { const d = r.seed < .5 ? 1 : -1; return [(d > 0 ? -17 : 123) + d * 96 * r.p, sm(r.p / .26) * sm((1 - r.p) / .24), d, 0]; };

export default {
  id: 'bay', name: 'ベイエリア夜景', kind: 'hybrid',
  why: '橋と街は光まで事前に計算した絵が写真に最も近く、観覧車・船・水面は動きが命なので、同じ遠近の3Dとシェーダーでその場で描くため。',
  wrap: 7200, // seconds until its time restarts; the engine dissolves over it
  slider: { name: '明かり・反射', icon: 'lights', def: .5 }, rares: [{ kind: 'cruise', dur: 10, weight: 1 }],
  assets: ['bay/static.webp', 'bay/lights.webp', 'bay/mask.webp', 'bay/lo.webp', 'bay/hi.webp'], credits: [{ what: '橋と港と街の絵、観覧車、船', source: '自作 (Calm Mode のために計算で作成)', license: 'Original (自作)', url: '' }, { what: '壁の写真素材 (concrete_wall_008, concrete_slab_wall, red_brick_03, brown_brick_02, granite_tile, exterior_wall_cladding)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/textures' }],
  post: { exposure: 1.36, bloom: .72, bloomThreshold: .8, vignette: .24, samples: 4 },
  async create(env) {
    const o = { repeat: false, mips: true }, [S, W, M] = await Promise.all([env.texture('bay/static.webp', o), env.texture('bay/lights.webp', o), env.texture('bay/mask.webp', { ...o, srgb: false })]);
    const V = x => ({ value: x }), B = [0, 1, 2].map(() => new THREE.Vector4()), Sh = new THREE.Vector4(), com = { tS: V(S), tW: V(W), tM: V(M), uB: V(B), uShip: V(Sh), uT: V(0), uL: V(1), uLevel: V(.5), uRes: V(new THREE.Vector2(1920, 1080)) };
    const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const q = (f, extra = {}, mat) => { const p = env.quad(f, { ...com, ...extra }); if (mat) Object.assign(p.material, mat); return p; };
    const w0 = 960, h0 = 324, src = env.target(w0, h0), b1 = env.target(w0, h0), b2 = env.target(w0, 128), wheel = createWheel(env), cam = new THREE.Camera(), r = env.renderer;
    const back = q(BACK), srcQ = q(SRC), srcB = q(SRCBOAT, {}, over), bl1 = q(BLUR1, { tI: V(src.texture), uH: V(h0) }), bl2 = q(BLUR2, { tI: V(b1.texture), uK: V(.5) }), water = q(WATER, { tR: V(b2.texture) }, { transparent: true, blending: THREE.NormalBlending }), boat = q(BOAT, {}, over);
    const wres = wheel.uniforms.uRes.value; let W1 = 1920, H1 = 1080;
    return {
      update(f) { const t = f.t % 7200; com.uT.value = t; com.uLevel.value = f.level; com.uL.value = .6 + .75 * f.level; wheel.uniforms.uL.value = .55 + .8 * f.level; wheel.uniforms.uA.value = -(f.t % 1200) * Math.PI * 2 / 240 * 1; wheel.uniforms.uT.value = t; bl2.uniforms.uK.value = .5; W1 = f.w; H1 = f.h; com.uRes.value.set(f.w, f.h);
        fleet(f.t % 86400).forEach((b, i) => B[i].set(...b)); if (f.rare) Sh.set(...shipAt(f.rare)); else Sh.set(0, 0, 1, 0); },
      render(f, target) {
        srcQ.render(src); // the wheel again, squeezed into the mirror picture (upper 60 % of the frame)
        wres.set(w0, 540); src.viewport.set(0, -216, w0, 540); r.setRenderTarget(src); const wl = wheel.uniforms.uL, k0 = wl.value; wl.value = k0 * 2.2; wheel.uniforms.uMir.value = 1; r.render(wheel.scene, cam); r.render(wheel.deck, cam); wheel.uniforms.uMir.value = 0; wl.value = k0; src.viewport.set(0, 0, w0, h0); srcB.render(src);
        bl1.render(b1); bl2.render(b2); back.render(target); wres.set(W1, H1); r.setRenderTarget(target); r.render(wheel.deck, cam); r.render(wheel.scene, cam); water.render(target); boat.render(target); },
    };
  },
  audio(a) {
    const sea = a.noise('brown', { gain: .22, type: 'lowpass', freq: 240 }), wash = a.noise('pink', { gain: .05, type: 'lowpass', freq: 700 }), air = a.wind({ gain: .05, freq: 330 }), town = a.noise('brown', { gain: .16, type: 'lowpass', freq: 110 });
    a.drift(sea, .09, .9); a.drift(wash, .025, 1.6); a.drift(town, .04, .5); let lv = .5;
    a.every(1.1, 3.4, w => { const p = a.rng() * 1.4 - .7, n = 2 + (a.rng() * 3 | 0); for (let i = 0; i < n; i++) a.burst({ kind: 'pink', type: 'bandpass', freq: 330 + 420 * a.rng(), q: 1.1, attack: .09 + .08 * a.rng(), dur: .8, decay: .16 + .14 * a.rng(), gain: .05 + .06 * a.rng(), pan: p + .2 * (a.rng() - .5), when: w + i * (.24 + .2 * a.rng()) }); }); // small waves against the quay
    a.every(4, 8, w => a.burst({ kind: 'pink', type: 'lowpass', freq: 520, q: .4, attack: 1.3, dur: 5, decay: 1.2, gain: .06 + .05 * a.rng(), pan: a.rng() - .5, when: w }));
    return { level(v) { lv = v; sea.set(.22); wash.set(.045 + .015 * v); town.set(.12 + .08 * v); air.set(.05); },
      rare() { const t = a.ctx.currentTime + 2.6; for (const [f, g] of [[87.3, .105], [130.8, .052], [174.6, .024], [261.6, .008]]) a.tone({ freq: f, type: 'sine', attack: .9, dur: 4.6, decay: 1.1, gain: g, when: t, pan: .05 }); } };
  },
  fallback: { draw(fx, f) {
    shimmer(fx, levelled(fx, 'bay', f.level, .5), f.t, 0, .64, 1, .36, .0012 + .0014 * f.level);
    const t = f.t, c = fx.ctx, { w, h } = fx, W = WHEEL, cy = Math.cos(W.yaw), sy = Math.sin(W.yaw), P = (x, y, z) => { const q = project(W.x + cy * x + sy * z, W.y + y, W.z - sy * x + cy * z); return [q[0], 1 - q[1]]; }, A = -(t % 1200) * Math.PI / 120, L = .6 + .75 * f.level;
    for (let i = 0; i < 60; i++) { const a = A + i / 60 * Math.PI * 2, q = P(W.r * Math.cos(a), W.r * Math.sin(a), 0); fx.glow(q[0], q[1], .0052, [255, 214, 160], Math.min(1, .8 * L)); if (i % 2) { const k = P((W.r + .2) * Math.cos(a), W.r * Math.sin(a) - 1.6, 0); c.fillStyle = 'rgb(236,196,140)'; c.fillRect(k[0] * w - .0016 * w, k[1] * h - .002 * h, .0032 * w, .005 * h); } }
    for (const [x, z, , k] of fleet(t)) { const q = project(x, 5, z), b = project(x, 0, z); if (q[0] < -.02 || q[0] > 1.02 || z > 800 && (x > 150 || x < -150)) continue; fx.glow(q[0], 1 - q[1], k ? .012 : .007, [255, 226, 180], .9); fx.glow(b[0], 1 - b[1] + .012, k ? .02 : .012, [255, 210, 150], .25 * L); }
    
    if (f.rare) { const [x, al, d] = shipAt(f.rare), z = 800, X = m => project(x + d * m, 0, z)[0] * w, Y = m => (1 - project(0, m, z)[1]) * h; c.save(); c.globalAlpha = al; const R = (a, b, y0, y1, s) => { c.fillStyle = s; const u = X(a), v = X(b); c.fillRect(Math.min(u, v), Y(y1), Math.abs(v - u), Y(y0) - Y(y1)); }; c.fillStyle = 'rgb(34,40,54)'; c.beginPath(); for (const [m, y] of [[-84, 0], [74, 0], [90, 11], [-82, 9.5]]) c.lineTo(X(m), Y(y)); c.fill(); for (let i = 0; i < 5; i++) { R(-80 + i * i, 60 - i * 5, 9.3 + i * 3, 12.4 + i * 3, 'rgb(98,97,98)'); for (let u = -76 + i * i; u < 54 - i * 5; u += 3.2) R(u, u + 1.9, 10 + i * 3, 11.7 + i * 3, 'rgb(246,208,150)'); } R(-44, -32, 24, 36, 'rgb(76,82,98)'); c.restore(); }
  } },
};
