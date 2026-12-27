// Daytime tropical rain forest. Real 3D plants (own monstera, banana, palm, fern and aroid leaves, buttressed trees, lianas, CC0 scans) path traced offline
// into sun / sky / shaft plates, with the giant foreground leaves as their own layer. Live: leaf shadows, shafts, mist, sway, drops on the leaf tips, toucan.
import { brushGlsl, createBrush, brushSound } from './shared/brush.js';
import * as THREE from 'three';
import { assetBlob } from '../core/assets.js';
let pic = null; const sheet = n => { if (!pic) { pic = {}; assetBlob(n).then(createImageBitmap).then(b => { pic.b = b; }).catch(() => { }); } return pic.b; }; // no-WebGL mode: the same bird picture, loaded on first use
const BASIS = /* glsl */`
const vec3 CP=vec3(0.,0.,1.75), CR=vec3(.99980009,-.01999600,0.), CU=vec3(-.00169322,-.08466097,.99640840), CB=vec3(-.01992418,-.99620914,-.08467790), SUN=vec3(.35583,.47444,.80485); const float TN=.57735027;
vec3 rayDir(vec2 uv){ return CR*(uv.x*2.-1.)*TN+CU*(uv.y*2.-1.)*TN*.5625-CB; }
float leafGap(vec3 p,float t){ vec2 q=p.xy-SUN.xy/SUN.z*p.z; q+=.12*vec2(sin(t*.39+q.y*1.1),cos(t*.33+q.x*.9)); float a=vnoise(q*1.7+vec2(t*.04,-t*.03)), b=vnoise(q*4.6-vec2(t*.08,t*.06)), c=vnoise(q*.35+t*.015); return smoothstep(.30,.72,a*.55+b*.25+c*.32); }
vec3 hazeCol(vec2 uv,float mist){ vec2 s=(uv-vec2(.62,1.02))*vec2(1.,.62); float g=exp(-length(s)*2.3); return mix(vec3(.120,.225,.055),vec3(.30,.44,.17),mist)*(.40+.70*smoothstep(0.,1.,uv.y))+vec3(.95,1.,.42)*g*mix(.62,1.,mist); }`;
const BG = BASIS + /* glsl */`
uniform sampler2D tSun,tSky,tAir,tShaft,tG; uniform float uT,uMist,uSun;
void main(){ vec2 g0=texture(tG,vUv).rg; float z=g0.r*g0.r*90.; vec3 d=rayDir(vUv); float hgt=CP.z+d.z*z, amp=1./(1.+z*.13), gust=.55+.45*sin(uT*.15+vUv.x*1.9)*sin(uT*.067+1.);
  vec2 lf=vec2(sin(uT*.83+vUv.x*29.+vUv.y*17.)+.6*sin(uT*1.63-vUv.x*47.+vUv.y*39.),sin(uT*.71+vUv.x*23.-vUv.y*31.)+.5*sin(uT*1.47+vUv.y*53.)); vec2 uv=vUv+lf*g0.g*.00115*(.4+.6*gust)*(.25+amp);
  vec3 C=texture(tSky,uv).rgb*.7, S=texture(tSun,uv).rgb*1.6; float tr=texture(tAir,uv).r; tr=pow(max(tr,1e-3),mix(.34,1.55,uMist));
  float gap=mix(vnoise(vUv*vec2(9.,6.)+uT*.04),leafGap(CP+d*z,uT),smoothstep(4.,9.,z)); S*=mix(.45,1.55,gap);
  float n=vnoise(vec3(vUv.x*2.7-uT*.013,vUv.y*4.,uT*.022))*.6+vnoise(vec3(vUv.x*6.1+uT*.010,vUv.y*9.,uT*.031+9.))*.4; float veil=n*n*uMist*smoothstep(4.,22.,z)*exp(-abs(hgt-1.6)*.33); tr*=1.-.55*veil;
  vec2 sp=vec2(.95,1.75), sd=(vUv-sp)*vec2(1.,.5625); float ang=atan(sd.x,-sd.y), beam=.55*vnoise(vec2(ang*15.+uT*.017,uT*.05))+.45*vnoise(vec2(ang*41.-uT*.03,uT*.08+4.)); beam=smoothstep(.20,.80,beam);
  vec2 so=vec2(.0011,.0019); float sh=.25*(texture(tShaft,vUv+so).r+texture(tShaft,vUv-so).r+texture(tShaft,vUv+so*vec2(1,-1)).r+texture(tShaft,vUv-so*vec2(1,-1)).r); sh*=sh; float shaft=sh*(.25+1.6*beam)*(1.-.50*smoothstep(.60,.28,vUv.y));
  float low=smoothstep(.62,.30,vUv.y)*smoothstep(26.,10.,z); tr=mix(tr,pow(tr,.42),low); float lm=dot(C,vec3(.3,.6,.1)); C*=mix(1.,smoothstep(-.004,.060,lm),.35+.55*low); // shade between the ferns stays deep
  vec3 c=(C*vec3(.98,1.10,.84)*1.95+S*vec3(1.,.97,.58)*uSun*3.0)*tr+hazeCol(vUv,uMist)*(1.-tr);
  c+=shaft*vec3(.90,1.,.46)*uSun*mix(.05,.62,uMist); fragColor=vec4(c,1.); }`;
const WARP = /* glsl */`
uniform float uT; uniform vec4 uKick[6];${brushGlsl(16)}
vec2 warp(vec2 uv){ float s=uv.x<.5?0.:2.1; vec2 w=vec2(sin(uT*.47+s+uv.y*2.6)+.45*sin(uT*.91+s*2.+uv.x*7.),.7*sin(uT*.39+s+uv.x*4.)+.3*sin(uT*.83+uv.y*5.)); w*=.0032*smoothstep(1.12,.35,uv.y+.35*abs(uv.x-.5)); // hangs from above: tips move most
  for(int i=0;i<6;i++){ vec2 q=(uv-uKick[i].xy)*vec2(1.,.62); w.y+=uKick[i].z*exp(-dot(q,q)*95.); } vec3 br=brush(uv); return w+br.xy*vec2(.036,.042)*smoothstep(1.03,.45,uv.y); }`;
const FG = BASIS + WARP + /* glsl */`
uniform sampler2D tFSun,tFSky; uniform float uMist,uSun;
void main(){ vec2 uv=vUv-warp(vUv); vec4 K=texture(tFSky,uv); if(K.a<.004) discard; vec3 S=texture(tFSun,uv).rgb*2.2; float n=vnoise(uv*vec2(5.,3.6)+vec2(uT*.045,-uT*.03))*.6+vnoise(uv*vec2(13.,9.)-uT*.06)*.4; S*=mix(.42,1.45,smoothstep(.30,.66,n));
  vec3 c=K.rgb*.9*vec3(.98,1.05,.92)*1.15+S*vec3(1.,.93,.64)*uSun*1.0; c=mix(c,hazeCol(vUv,uMist)*K.a,.03+.05*uMist); fragColor=vec4(c,K.a); }`;
const DROP_V = `precision highp float; in vec3 position; in vec4 iD; out vec2 vQ; out vec2 vS; out float vA; out float vL; void main(){ vQ=position.xy; vec2 r=vec2(iD.z*.5625,iD.z*iD.w); vS=iD.xy+position.xy*r; vA=step(1e-5,iD.z); vL=iD.w; gl_Position=vec4(vS*2.-1.,0.,1.); }`;
const DROP_F = `uniform sampler2D tSun,tSky,tAir; uniform float uMist,uSun; in vec2 vQ; in vec2 vS; in float vA; in float vL; out vec4 fragColor;
void main(){ vec2 q=vQ; float hang=step(vL,1.6); q.x*=1.+hang*.75*smoothstep(-.1,1.,q.y); float r=length(q); if(r>1.||vA<.5) discard; vec2 uv=clamp(vS-q*vec2(.055,.085)*(.4+r),.01,.99); // a drop shows the forest upside down
  vec3 b=(texture(tSky,uv).rgb*1.2+texture(tSun,uv).rgb*2.4*uSun)*texture(tAir,uv).r+hazeCol(uv,uMist)*(1.-texture(tAir,uv).r)*1.25; float rim=smoothstep(.55,1.,r); b*=1.-.72*rim*smoothstep(-.5,.6,q.y+.2); b+=vec3(.7,.85,.6)*.5*rim*smoothstep(.0,-.9,q.y);
  vec2 h=(q-vec2(.30,.34))/vec2(.20,.17); b+=vec3(1.,.97,.85)*3.*exp(-dot(h,h)*2.)*(.3+uSun); fragColor=vec4(b,smoothstep(1.,.86,r)*mix(.55,.96,hang)); }`;
const PV = `precision highp float; in vec3 position; in vec3 iP; in vec4 iR; out vec2 vQ; out vec3 vW; out vec4 vR; out vec2 vC; uniform mat4 viewMatrix,projectionMatrix; uniform float uT;`;
const MOTE_V = PV + `void main(){ vec3 o=iP+vec3(sin(uT*.09*(.5+iR.x)+iR.y*40.)+.25*sin(uT*.7+iR.z*30.),cos(uT*.07+iR.z*30.),sin(uT*.11*(.5+iR.w)+iR.x*20.)+.2*sin(uT*.9+iR.x*50.))*vec3(.55,.4,.4); vec4 c=viewMatrix*vec4(o,1.); float s=.0025+.004*iR.w*iR.w; c.xy+=position.xy*s; vQ=position.xy; vW=o; vR=iR; vC=vec2(smoothstep(.9,1.8,-c.z),-c.z); gl_Position=projectionMatrix*c; }`;
const MOTE_F = `uniform float uSun,uT; uniform sampler2D tG; uniform vec2 uRes; in vec3 vW; in vec2 vQ; in vec4 vR; in vec2 vC; out vec4 fragColor;
void main(){ float r=length(vQ); if(r>1.) discard; float g=texture(tG,gl_FragCoord.xy/uRes).r; if(g*g*90.<vC.y-.3) discard; float s=leafGap(vW,uT); fragColor=vec4(vec3(1.,.97,.66)*1.6,pow(1.-r,1.5)*s*s*uSun*.8*vC.x*(.6+.4*sin(uT*.7+vR.x*50.))); }`;
// drips from the canopy in the middle distance: short bright streaks, real fall speed
const DRIP_V = PV + `void main(){ float T=2.6+5.*iR.x, k=mod(uT+iR.y*T,T), H=4.4+2.*iR.z; vec3 o=iP; float cyc=floor((uT+iR.y*T)/T); o.x+=.5*(fract(sin(mod(cyc,97.)*12.9+iR.w*78.)*437.5)-.5); o.z+=H-4.9*k*k; float v=min(9.8*k,7.5); vec4 c=viewMatrix*vec4(o,1.); c.xy+=position.xy*vec2(.0032,.006+v*.0085); vQ=position.xy; vW=o; vR=iR; vC=vec2(step(o.z,iP.z+H)*step(0.2,o.z),-c.z); gl_Position=projectionMatrix*c; }`;
const DRIP_F = `uniform float uSun,uT; uniform sampler2D tG; uniform vec2 uRes; in vec3 vW; in vec2 vQ; in vec4 vR; in vec2 vC; out vec4 fragColor;
void main(){ float g=texture(tG,gl_FragCoord.xy/uRes).r; if(vC.x<.5||g*g*90.<vC.y-.3) discard; float s=leafGap(vW,uT); fragColor=vec4(vec3(.86,1.,.80)*(.55+1.5*s*uSun),(1.-vQ.x*vQ.x)*smoothstep(1.,.4,abs(vQ.y))*.42); }`;

const TIPS = [[.1963, .3913, 6.3, 0], [.0466, .1828, 8.9, .35], [.3224, .7552, 7.4, .62], [.5849, .8249, 10.7, .18], [.6702, .8433, 9.6, .8], [.9107, .3964, 11.9, .5]]; // u, v, period, phase
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
function warpJS(u, v, t, k) { const s = u < .5 ? 0 : 2.1, m = .0032 * ss(1.12, .35, v + .35 * Math.abs(u - .5)); return [(Math.sin(t * .47 + s + v * 2.6) + .45 * Math.sin(t * .91 + s * 2 + u * 7)) * m, (.7 * Math.sin(t * .39 + s + u * 4) + .3 * Math.sin(t * .83 + v * 5)) * m + k]; }
// flight: in from the right, perch on the bough, look around, leave to the left
const PX = .658, PY = .626; const toucan = (p, T, s) => { const land = .235, off = .76; let x, y, fr, rot = 0, fly = true;
  if (p < land) { const k = p / land, e = 1 - (1 - k) * (1 - k); x = mix(1.10, PX + .012, e); y = mix(.80, PY + .045, k) - .075 * Math.sin(Math.PI * k) + .008 * Math.sin(T * 6); rot = -.10 - .55 * ss(.72, 1, k); }
  else if (p > off) { const k = (p - off) / (1 - off), e = k * k * (.55 + .45 * k); x = PX - .02 - (PX + .10) * e; y = PY + .045 + .17 * k - .05 * Math.sin(Math.PI * k) + .006 * Math.sin(T * 6); rot = -.42 * (1 - ss(0, .35, k)) - .06; }
  else { fly = false; const k = (p - land) / (off - land), bob = Math.exp(-k * 14) * Math.sin(k * 60) * .004; x = PX; y = PY + bob; const q = (k * 5.2 + s) % 4; fr = 8 + (k < .10 ? 3 : q < 1.3 ? 0 : q < 2.2 ? 1 : q < 3.2 ? 0 : 2); if (k > .93) fr = 11; }
  if (fly) { const beat = T * 5.2, glide = p < land ? ss(.55, .72, (p / land + .15) % 1) * 0 : 0; fr = Math.floor((beat % 1) * 8); void glide; } return { x, y, fr, rot, fly }; };

export default {
  id: 'jungle', touch: true, name: '熱帯雨林', kind: 'hybrid', why: '植物はすべて立体の葉として光の透けまで計算して焼き込み、手前の大きな葉・霧・光の筋・しずくは別々に動かすと、密林の奥行きと生気が出るため。',
  slider: { name: '霧と光の筋', icon: 'mist', def: .5 },
  assets: ['sun', 'sky', 'air', 'fsun', 'fsky', 'g', 'shaft', 'toucan'].map(n => `jungle/${n}.webp`),
  credits: [...['bark_willow_02', 'chinese_cedar_bark', 'forest_leaves_02'].map(n => ['Texture: ' + n, n]), ...['calathea_orbifolia_01', 'anthurium_botany_01', 'fern_02', 'pachira_aquatica_01', 'rock_moss_set_01'].map(n => ['Model: ' + n, n])].map(([what, n]) => ({ what, source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/' + n })),
  post: { exposure: 1.08, bloom: .3, bloomThreshold: 1, vignette: .3, samples: 0 },
  async create(env) {
    const { renderer } = env, r = env.rng('jungle'), o = { mips: false, repeat: false }, d = { ...o, srgb: false };
    const [sun, sky, air, fsun, fsky, g, shaft, tt] = await Promise.all([env.texture('jungle/sun.webp', o), env.texture('jungle/sky.webp', o), env.texture('jungle/air.webp', d), env.texture('jungle/fsun.webp', o), env.texture('jungle/fsky.webp', o), env.texture('jungle/g.webp', d), env.texture('jungle/shaft.webp', d), env.texture('jungle/toucan.webp', { sprite: true })]);
    const v = x => ({ value: x }), kick = TIPS.map(q => new THREE.Vector4(q[0], q[1], 0, 0)); while (kick.length < 6) kick.push(new THREE.Vector4());
    const hand = createBrush(), shift = TIPS.map(() => 0), U = { tSun: v(sun), tSky: v(sky), tAir: v(air), tShaft: v(shaft), tG: v(g), tFSun: v(fsun), tFSky: v(fsky), uT: v(0), uMist: v(.5), uSun: v(1), uKick: v(kick), ...hand.uniforms, uRes: v(new THREE.Vector2(1920, 1080)) };
    const pick = (...k) => Object.fromEntries(k.map(n => [n, U[n]])), bg = env.quad(BG, pick('tSun', 'tSky', 'tAir', 'tShaft', 'tG', 'uT', 'uMist', 'uSun')), fg = env.quad(FG, pick('tFSun', 'tFSky', 'uT', 'uMist', 'uSun', 'uKick', 'uBr', 'uBd', 'uBn'), { transparent: true, blending: THREE.CustomBlending, material: { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(2 * Math.atan(.57735027 * .5625) * 180 / Math.PI, 16 / 9, .2, 80); cam.up.set(0, 0, 1); cam.position.set(0, 0, 1.75); cam.lookAt(.02, 1, 1.835);
    const quadGeo = () => { const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]); return b; }, mat = (vs, fs) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: 'precision highp float; precision highp int;\n' + env.glsl + BASIS + fs, uniforms: U, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
    const cloud = (n, pos, vs, fs) => { const b = quadGeo(); b.instanceCount = n; const P = [], Q = []; for (let i = 0; i < n; i++) { P.push(...pos()); Q.push(r(), r(), r(), r()); } b.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); b.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); const m = new THREE.Mesh(b, mat(vs, fs)); m.frustumCulled = false; scene.add(m); return m; };
    const motes = cloud(150, () => { const y = 2.4 + 8 * r(); return [(r() * 2 - 1) * (.6 + y * .5), y, .8 + r() * (1.2 + y * .32)]; }, MOTE_V, MOTE_F); cloud(26, () => { const y = 4 + 9 * r(); return [(r() * 2 - 1) * (.4 + y * .45), y, .2]; }, DRIP_V, DRIP_F);
    const dScene = new THREE.Scene(), db = quadGeo(), arr = new THREE.InstancedBufferAttribute(new Float32Array(TIPS.length * 2 * 4), 4); arr.setUsage(THREE.DynamicDrawUsage); db.setAttribute('iD', arr); db.instanceCount = TIPS.length * 2; const dm = new THREE.Mesh(db, mat(DROP_V, DROP_F)); dm.frustumCulled = false; dScene.add(dm);
    const bird = env.sprite(tt, { frames: [4, 3], anchor: [.505, .28] });
    return {
      update(f) {
        hand.update(f.t); const t = f.reduced ? f.t * .5 : f.t; U.uT.value = t; U.uMist.value = f.level; U.uRes.value.set(f.w, f.h); U.uSun.value = .86 + .20 * Math.sin(t * .043 + 1) * Math.sin(t * .027 + .5);
        TIPS.forEach(([u, y, T, ph], i) => { // a drop swells, lets go, falls; the leaf springs back
          const k = f.t / T + ph + shift[i], c = k - Math.floor(k), a = c * T, fall = 1.05, grow = ss(0, .86, c), kq = a < 3 && k >= 1 ? .0042 * Math.exp(-a * 2.4) * Math.sin(a * 9) : 0; kick[i].z = kq; const [wx, wy] = warpJS(u, y, t, kq), R = .0088 * Math.pow(grow, .6), X = u + wx, Y = y + wy;
          arr.setXYZW(i * 2, X, Y - R * .75, R, 1.12 + .22 * grow); const fy = y - .008 - .5 * 9.5 * a * a; if (k >= 1 && a < fall && fy > -.05) arr.setXYZW(i * 2 + 1, u, fy, .0066, 1.7 + Math.min(9, a * 26)); else arr.setXYZW(i * 2 + 1, 0, -1, 0, 1); }); arr.needsUpdate = true;
        const R = f.rare; if (!R) { bird.set({ alpha: 0 }); return; } const b = toucan(R.p, R.t, R.seed), m = f.level; bird.set({ x: b.x, y: b.y - (b.fly ? .045 : 0), h: .205, frame: b.fr, rot: b.rot, alpha: Math.min(1, R.p * 40, (1 - R.p) * 40), tint: [1.02, 1.0, .88], fog: [.36, .48, .22], fogAmt: .06 + .13 * m });
      },
      touch(p, f) { // the leaves give way, and drops hanging near the finger let go
        const s = hand.touch(p, f.t); if (s) TIPS.forEach(([u, y, T, ph], i) => { const k = f.t / T + ph + shift[i], c = k - Math.floor(k); if (Math.hypot((p.x - u) * 16 / 9, p.y - y) < .24 && c > .25) shift[i] += 1 - c; }); return s; },
      render(f, target) { bg.render(target); renderer.setRenderTarget(target); if (f.rare) bird.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam); fg.render(target); renderer.setRenderTarget(target); renderer.render(dScene, cam); },
      setTier(t) { motes.geometry.instanceCount = t === 'low' ? 70 : 150; },
    };
  },
  audio(a) {
    const hall = a.reverb({ dur: 2.4, tone: .45, wet: .5 }), bed = a.noise('pink', { gain: .23, type: 'bandpass', freq: 1300, q: .35 }), low = a.wind({ gain: .34, freq: 260 }); a.drift(bed, .10, 1.4); a.drift(low, .14, 1);
    const buzz = a.noise('white', { gain: .036, type: 'bandpass', freq: 5200, q: 5 }), buzz2 = a.noise('white', { gain: .024, type: 'bandpass', freq: 6900, q: 8 }); a.drift(buzz, .024, 2.2); a.drift(buzz2, .020, 3); a.lfo(buzz, 17, .008);                                    // cicadas that swell and fade
    const R = a.rng;
    a.every(1.1, 3.6, w => { const p = R() * 1.8 - .9, f = 3900 + R() * 900, n = 4 + R() * 9 | 0; for (let i = 0; i < n; i++) a.tone({ freq: f, dur: .035, gain: .007, attack: .008, pan: p, when: w + i * .058 }); });                                               // crickets
    a.every(.5, 2.4, w => { const f = 700 + R() * 1500; a.tone({ freq: f, glide: 1.7, dur: .09, gain: .022 + R() * .022, attack: .003, pan: R() * 1.8 - .9, to: R() < .5 ? hall : undefined, when: w }); });                                                      // drops on leaves
    a.every(6, 17, w => { const p = R() * 1.6 - .8, f = 1500 + R() * 900, n = 2 + R() * 3 | 0; for (let i = 0; i < n; i++) a.tone({ freq: f * (1 + .1 * R()), glide: .62 + R() * .7, dur: .22, gain: .018, attack: .03, pan: p, to: hall, when: w + i * (.26 + R() * .06) }); });   // bird phrases
    a.every(13, 34, w => { const p = R() * 1.6 - .8, f = 610 + R() * 90; [0, .38, .72].forEach((d, i) => a.tone({ freq: f * (i ? .86 : 1), glide: .94, dur: .34, gain: .024, attack: .07, pan: p, to: hall, when: w + d })); });                                      // dove-like call
    a.every(9, 24, w => { const p = R() * 1.4 - .7; for (let i = 0, n = 5 + R() * 7 | 0; i < n; i++) a.tone({ type: 'triangle', freq: 330 + 20 * R(), glide: .8, dur: .05, gain: .016, attack: .006, pan: p, to: hall, when: w + i * .11 }); });                         // tree frog
    const leaves = brushSound(a, 2100, .10);
    return { touch(p, s) { leaves(p, s); const t = a.ctx.currentTime; for (let i = 0; i < 3; i++) a.tone({ freq: 700 + R() * 1300, glide: 1.7, dur: .09, gain: .03 * s, attack: .003, pan: p.x - .5, to: hall, when: t + .25 + R() * .7 }); }, level(v) { bed.set(.21 + .05 * v, 2); low.set(.28 + .12 * v, 2); buzz.set(.044 - .014 * v, 2); }, rare(k, seed) { const t = a.ctx.currentTime; for (let i = 0; i < 9; i++) a.burst({ type: 'bandpass', freq: 520, q: .8, dur: .09, attack: .02, decay: .03, gain: .05, pan: .8 - i * .08, when: t + .2 + i * .19 }); [3.6, 4.15, 4.7, 5.9, 6.4].forEach(d => { a.burst({ type: 'bandpass', freq: 980 + seed * 80, q: 7, dur: .24, attack: .03, decay: .08, gain: .10, pan: .3, to: hall, when: t + d }); a.tone({ type: 'sawtooth', freq: 440 + seed * 30, glide: .86, dur: .22, gain: .006, attack: .03, pan: .3, to: hall, when: t + d }); }); } };
  },
  rares: [{ kind: 'toucan', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t, I = sheet('jungle/toucan.webp'); fx.mist(.45, .75, [205, 225, 165], .06 + .34 * v); fx.light([10, 40, 20], -.35 * Math.max(0, .5 - v)); const c = fx.ctx, w = fx.w, h = fx.h; c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const a = (.02 + .10 * v) * (.5 + .5 * Math.sin(t * .13 + i * 2.1)), W = (.09 + .05 * (i % 3)) * h; c.save(); c.translate((.36 + i * .12 + .01 * Math.sin(t * .05 + i)) * w, -.05 * h); c.rotate(.42); c.scale(W, 1.2 * h); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, `rgba(240,245,170,${a * Math.pow(1 - k / 6, 2)})`); c.fillStyle = g; c.fillRect(-1, 0, 2, 1); c.restore(); } c.restore();
    fx.dust(20, [245, 245, 190], .15 + .2 * v); TIPS.forEach(([u, y, T, ph]) => { const k = t / T + ph, a = (k - Math.floor(k)) * T, yy = 1 - y + 4.7 * a * a; if (k >= 1 && yy < 1.02) fx.glow(u, yy, .008, [235, 250, 225], .8); });
    if (f.rare) { const p = f.rare.p, b = toucan(p, f.rare.t, f.rare.seed), al = Math.min(1, p * 40, (1 - p) * 40);
      if (I) fx.sprite(x => { x.rotate(-b.rot); const S = I.width / 4; x.drawImage(I, (b.fr % 4) * S, (b.fr / 4 | 0) * S, S, S, -.505, -.72, 1, 1); }, b.x, 1.010 - b.y + (b.fly ? .035 : 0), .205, .92 * al);
      else fx.sprite(x => { x.rotate(-b.rot); x.translate(0, b.fly ? -.2 : -.02); x.scale(.82, .82); const gr = x.createLinearGradient(-.1, -.3, .2, .3); gr.addColorStop(0, '#3c4238'); gr.addColorStop(1, '#23281f'); x.fillStyle = gr; // only for the instant before the picture is decoded
        if (b.fly) { const s = Math.sin(b.fr / 8 * 6.28); x.beginPath(); x.moveTo(-.22, -.03); x.bezierCurveTo(-.05, -.10, .12, -.06, .22, -.02); x.lineTo(.40, -.03); x.lineTo(.40, .03); x.lineTo(.22, .02); x.bezierCurveTo(.1, .09, -.08, .10, -.22, .05); x.fill(); x.beginPath(); x.moveTo(-.08, -.01); x.quadraticCurveTo(-.05, -.25 * s, .02, -.36 * s); x.quadraticCurveTo(.17, -.24 * s, .13, 0); x.fill(); }
        else { x.beginPath(); x.moveTo(-.20, -.50); x.bezierCurveTo(-.04, -.50, .06, -.25, .10, -.06); x.lineTo(.19, .14); x.lineTo(.15, .15); x.lineTo(.05, -.02); x.bezierCurveTo(-.08, -.12, -.14, -.28, -.20, -.36); x.fill(); }
        const X = b.fly ? -.21 : -.17, Y = b.fly ? .01 : -.43; x.fillStyle = '#c9cba6'; x.beginPath(); x.ellipse(X + .03, Y + .055, .045, .045, .6, 0, 7); x.fill(); x.fillStyle = '#c98433'; x.beginPath(); x.moveTo(X - .02, Y - .05); x.quadraticCurveTo(X - .17, Y - .06, X - .25, Y + .035); x.quadraticCurveTo(X - .13, Y + .035, X - .02, Y + .035); x.fill(); x.fillStyle = '#2a2a20'; x.beginPath(); x.ellipse(X - .225, Y + .018, .024, .014, .5, 0, 7); x.fill(); x.beginPath(); x.arc(X + .015, Y - .015, .010, 0, 7); x.fill(); }, b.x, 1 - b.y + (b.fly ? .045 : 0), .205, .92 * al); }
  } },
};
