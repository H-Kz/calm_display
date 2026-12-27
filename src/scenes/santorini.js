// Santorini at sunset. The town is real 3D geometry, path traced offline (src/scenes/santorini/bake/town.py) into separate light plates:
// sun, sky and three groups of lamps. The shader relights them live and adds sky, sun, sea, haze and moving leaves.
const CAM = /* glsl */`
const vec3 CP=vec3(0.,0.,82.5), CR=vec3(.98768836,-.15643451,0.), CU=vec3(CUX,CUY,CUZ), CB=vec3(CBX,CBY,CBZ); const float TN=.54295570;
vec3 rayDir(vec2 uv){ return normalize(CR*(uv.x*2.-1.)*TN+CU*(uv.y*2.-1.)*TN*.5625-CB); }`;
const P = Math.hypot(1, .115), SY = Math.sin(9 * Math.PI / 180), CY = Math.cos(9 * Math.PI / 180);
const B = [-SY / P, -CY / P, .115 / P], U = [SY * .115 / P, CY * .115 / P, 1 / P], RR = [CY, -SY, 0]; // camera basis: back, up, right
const cam = CAM.replace(/C([UB])([XYZ])/g, (_, a, b) => (a === 'U' ? U : B)['XYZ'.indexOf(b)].toFixed(8));
const TN = .5429557, project = (x, y, z) => { const d = [x, y, z - 82.5], k = q => d[0] * q[0] + d[1] * q[1] + d[2] * q[2], w = -k(B); return [k(RR) / w / TN * .5 + .5, k(U) / w / (TN * .5625) * .5 + .5, 1 / w / (2 * TN * .5625)]; };

// screen space backdrop: r cloud cover, g cloud light, b island cover, a island relief
const BACK = cam + /* glsl */`
void main(){ vec3 d=rayDir(vUv); float az=atan(d.x,d.y), el=d.z/length(d.xy);
  vec2 q=vec2(az*5.,el*26.+az*1.4); q+=.35*vec2(fbm(q*.8+3.,4),fbm(q*.8+9.,4)); float a=fbm(q*vec2(.8,1.),7), b=fbm(q*vec2(2.3,3.1)+20.,6);
  float c=smoothstep(-.12,.62,a+.35*b+.18-.9*abs(el-.13)); c*=.35+.65*smoothstep(.0,.07,el); float low=smoothstep(.12,.5,fbm(vec2(az*9.,el*150.)+40.,5))*smoothstep(.055,.02,el)*smoothstep(.0,.008,el); c=max(c,low*.75);
  float h1=.0165*smoothstep(.02,.10,az)*smoothstep(.40,.27,az)*(.62+.5*fbm(vec2(az*16.,1.),5))+.006*smoothstep(.13,.15,az)*smoothstep(.23,.2,az);
  float h2=.0075*smoothstep(.30,.42,az)*smoothstep(.75,.55,az)*(.8+.6*fbm(vec2(az*22.,7.),5)), px=.0007;
  float i1=smoothstep(px,-px,el-h1)*step(.0008,h1), i2=smoothstep(px,-px,el-h2)*step(.0008,h2);
  float rel=.5+.5*fbm(vec2(az*120.,el*300.-abs(fract(az*30.)-.5)*3.),5)-.25*smoothstep(0.,h1+1e-4,el);
  fragColor=vec4(c,.5+.5*b,max(i1,i2*.55),rel); }`;
// tiling water slopes: many small wave trains with whole wave numbers
const WAVE = /* glsl */`
void main(){ vec2 s=vec2(0); float h=0.; for(int i=0;i<44;i++){ float f=float(i); vec2 r=hash22(vec2(f,3.7)); float k=2.+pow(r.x,1.6)*30., a=.75+(r.y-.5)*3.1; vec2 K=floor(vec2(cos(a),sin(a))*k+.5); float l=max(length(K),1.);
    float ph=dot(K,vUv)*TAU+hash11(f*3.1)*TAU, A=1./pow(l,1.25); s+=K/l*cos(ph)*A*l; h+=sin(ph)*A; }
  fragColor=vec4(s*.075,h*.2,1.); }`;
const COMP = cam + /* glsl */`
uniform sampler2D tSun,tSky,tLamp,tG,tBack,tWave; uniform float uT,uDusk,uSunE; uniform vec4 uLamp; uniform vec3 uSunC,uAmb,uLampC;
const float SA=.4055; // sun azimuth
vec3 sunDir(){ return normalize(vec3(sin(SA),cos(SA),uSunE)); }
vec3 skyCol(vec3 d){ float el=max(d.z,0.)/max(length(d.xy),1e-3); vec3 s=sunDir(); float c=max(dot(d,s),0.), az=max(dot(normalize(d.xy),normalize(s.xy)),0.);
  vec3 hor=mix(vec3(.90,.47,.24),vec3(.52,.185,.105),uDusk), mid=mix(vec3(.50,.40,.40),vec3(.185,.13,.215),uDusk), zen=mix(vec3(.115,.20,.40),vec3(.040,.066,.17),uDusk);
  hor=mix(hor*vec3(.72,.74,.88),hor,pow(az,4.)); vec3 k=mix(hor,mid,1.-exp(-el*8.5)); k=mix(k,zen,smoothstep(.06,.62,el));
  k+=mix(vec3(1.,.52,.2),vec3(1.,.33,.09),uDusk)*(.55*pow(c,60.)+.22*pow(c,9.))*mix(1.,.8,uDusk); return k; }
vec2 slope(vec2 p,float t,out float h){ mat2 m=mat2(.8,.6,-.6,.8); vec4 a=texture(tWave,p/86.+vec2(t*.0085,t*.0052)), b=texture(tWave,m*p/31.+vec2(-t*.014,t*.019)), c=texture(tWave,m*m*p/11.3+vec2(t*.034,-t*.021)); h=a.z+b.z*.5; vec2 cb=b.xy*m, cc=(c.xy*m)*m; return a.xy*.55+cb*.75+cc*.65; }
void main(){ vec2 uv=vUv; vec3 G=texture(tG,uv).rgb; float near=smoothstep(.36,.1,G.g);
  // leaves move, everything built stays still
  vec2 sw=vec2(sin(uT*.9+uv.y*31.+uv.x*17.)+.6*sin(uT*1.7+uv.y*63.-uv.x*41.),sin(uT*.8+uv.x*37.)+.5*sin(uT*1.9+uv.x*71.+uv.y*20.)); float gust=.45+.55*sin(uT*.21+uv.x*2.)*sin(uT*.13);
  uv+=sw*G.b*mix(.00035,.0011,near)*(.35+.65*abs(gust));
  vec4 K=texture(tSky,uv); vec3 S=texture(tSun,uv).rgb*1.5; float cov=K.a; vec3 col=vec3(0);
  vec3 d=rayDir(vUv), s=sunDir(); float el=d.z/length(d.xy);
  if(cov<.996){ vec3 bg;
    if(el>0.){ bg=skyCol(d); vec4 k=texture(tBack,vUv+vec2(.035*sin(uT*.0023),0.)); vec4 isl=texture(tBack,vUv); float c=max(dot(d,s),0.);
      float r=acos(min(dot(d,s),1.)); float disc=smoothstep(.0168,.0152,r); vec3 dc=mix(vec3(7.,3.9,1.5),vec3(4.6,1.25,.26),uDusk)*(.82+.18*sqrt(max(0.,1.-r*r/.00028))); bg=mix(bg,dc,disc*smoothstep(-.001,.006,el));
      vec3 lit=mix(vec3(.62,.47,.44),vec3(.30,.18,.235),uDusk)+mix(vec3(1.,.55,.25),vec3(1.,.27,.09),uDusk)*(.16+.9*pow(c,7.)+1.3*pow(c,70.))*(.35+.8*k.g); bg=mix(bg,lit,k.r*.62*(1.-.72*disc));
      vec3 ic=mix(mix(vec3(.25,.19,.21),vec3(.085,.062,.092),uDusk)*(.72+.5*isl.a),skyCol(normalize(vec3(d.xy,.02))),mix(.42,.30,uDusk)); bg=mix(bg,ic,isl.b); }
    else { float t=CP.z/max(-d.z,1e-4); vec2 p=CP.xy+d.xy*t; float h; vec2 sl=slope(p,uT,h); float far=sat(t/2600.);
      float gustm=vnoise(p*vec2(.0035,.0016)+vec2(uT*.006,-uT*.003))*.65+vnoise(p*.011-uT*.012)*.35; float rough=mix(.45,1.25,smoothstep(.22,.74,gustm)); sl*=rough*mix(.92,.5,far);
      vec3 n=normalize(vec3(-sl,1.)); vec3 v=-d; float nv=max(dot(n,v),.02), sg=.085*rough; float F=.02+.98*pow(1.-nv,5.)/(1.+22.*sg*sg*6.);
      vec3 r=reflect(d,n); r.z=abs(r.z)+.05+.12*sg/.085; r=normalize(r); vec3 rc=skyCol(r); rc=mix(rc,rc*.86+vec3(.04,.02,.02),.3);
      vec3 deep=mix(vec3(.012,.058,.088),vec3(.006,.022,.048),uDusk); bg=mix(deep*(1.+1.6*h),rc,sat(F));
      // sun glitter: chance that a facet inside the pixel mirrors the sun
      vec3 H=normalize(v+s); vec2 ms=-H.xy/H.z-(-sl)*-1.; float sg2=mix(.0016,.0062,far)*rough; float pr=exp(-dot(ms,ms)/(2.*sg2))/(TAU*sg2);
      vec2 cell=vec2(vUv.x*960.,vUv.y*540.); float tw=vnoise(vec3(cell*vec2(.42,.95),uT*2.2)); tw=smoothstep(.42,.9,tw); float Fg=.02+.98*pow(1.-max(dot(H,v),0.),5.);
      bg+=mix(vec3(1.,.60,.27),vec3(1.,.32,.10),uDusk)*pr*Fg*mix(.5,.42,uDusk)*(.22+1.9*tw)*smoothstep(-.004,.05,uSunE+.02);
      bg=mix(bg,skyCol(normalize(vec3(d.xy,.004)))*.82,smoothstep(.030,.0,-el)*.62); }
    col+=bg*(1.-cov); }
  if(cov>.004){ vec3 a=K.rgb*.75; vec2 lu=vec2(uv.x,uv.y/3.); vec3 L=vec3(texture(tLamp,lu+vec2(0,2./3.)).r,texture(tLamp,lu+vec2(0,1./3.)).r,texture(tLamp,lu).r); L*=L*3.5; float lamp=dot(L,uLamp.xyz);
    vec3 lc=mix(uLampC,vec3(1.,.72,.42),sat(lamp*.35)); float pool=smoothstep(.25,.6,(K.g-K.r)/max(K.g,.002))*smoothstep(.45,.7,K.g/max(K.b,.002))*step(.02,K.g); lc=mix(lc,vec3(.04,.62,.66),pool*(1.-G.b)); vec3 c=S*uSunC+a*uAmb+lamp*lc; float z=G.g*G.g*400.; vec3 hz=skyCol(normalize(vec3(d.xy,.05)))*mix(.62,.55,uDusk); c=mix(c,hz*cov,(1.-exp(-max(z-30.,0.)/1150.))); col+=c; }
  fragColor=vec4(col,1.); }`;

export default {
  id: 'santorini', name: 'サントリーニの夕暮れ', kind: 'hybrid', why: '白い家並みは立体モデルを光ごとに分けて焼き込み、空・海・太陽・灯りはその場で計算すると、写真に近い陰影と動きを両立できるため。',
  slider: { name: '夕暮れの深さ', icon: 'lights', def: .5 },
  assets: ['santorini/sun.webp', 'santorini/sky.webp', 'santorini/lamp.webp', 'santorini/g.webp', 'santorini/boat.webp'],
  credits: ['White Plaster Rough 01', 'Cliff Side', 'Rock Face 03', 'Stone Floor', 'Wood Planks Grey'].map(n => ({ what: 'Texture: ' + n, source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/' + n.toLowerCase().replace(/ /g, '_') })),
  post: { exposure: 1.02, bloom: .38, bloomThreshold: 1.1, vignette: .22 },
  async create(env) {
    const V3 = (...a) => new env.THREE.Vector3(...a), o = { mips: false, repeat: false };
    const [sun, sky, lamp, g, bt] = await Promise.all([env.texture('santorini/sun.webp', o), env.texture('santorini/sky.webp', o), env.texture('santorini/lamp.webp', { ...o, srgb: false }), env.texture('santorini/g.webp', { ...o, srgb: false }), env.texture('santorini/boat.webp', { sprite: true })]);
    const back = await env.bake({ frag: BACK, tiles: [4, 3] }), wave = await env.bake({ frag: WAVE, w: 512, h: 512, tiles: [1, 1], mips: true, repeat: true }); wave.anisotropy = 8;
    const u = { tSun: { value: sun }, tSky: { value: sky }, tLamp: { value: lamp }, tG: { value: g }, tBack: { value: back }, tWave: { value: wave }, uT: { value: 0 }, uDusk: { value: .5 }, uSunE: { value: .03 }, uLamp: { value: new env.THREE.Vector4() }, uSunC: { value: V3() }, uAmb: { value: V3() }, uLampC: { value: V3(1, .52, .2) } };
    const q = env.quad(COMP, u), boat = env.sprite(bt, { anchor: [.5, .03], mask: g }), refl = env.sprite(bt, { anchor: [.5, .97], mask: g }), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    return {
      update(f) {
        const t = f.t, d = Math.min(1, Math.max(0, f.level + .03 * Math.sin(t * .021))); u.uT.value = f.reduced ? t * .5 : t; u.uDusk.value = d; u.uSunE.value = mix(.070, .009, d);
        u.uSunC.value.set(mix(1.8, .52, d), mix(1.12, .165, d), mix(.60, .055, d)); u.uAmb.value.set(mix(.62, .29, d), mix(.62, .265, d), mix(.72, .37, d));
        const w = (i, a, b) => ss(a, b, d) * (.97 + .03 * Math.sin(t * (.31 + i * .07) + i * 2)); u.uLamp.value.set(.30 + .85 * w(0, .08, .5), 1.1 * w(1, .22, .62) + .05, 1.15 * w(2, .4, .85), 0);
        const R = f.rare; let a = 0;
        if (R) { const p = R.p, dir = R.seed < .5 ? 1 : -1, s = dir > 0 ? p : 1 - p, x = mix(121, 170, s), y = 432 - 14 * s, [X, Y, k] = project(x, y, 0); a = ss(0, .12, p) * ss(0, .16, 1 - p); const h = 15.5 * k, bob = Math.sin(R.t * 1.1) * .012;
          const c = [mix(1.25, .62, d), mix(.95, .40, d), mix(.80, .40, d)], fog = [mix(.62, .33, d), mix(.42, .16, d), mix(.32, .13, d)]; boat.set({ x: X, y: Y, h, rot: bob, alpha: a, flip: dir < 0, tint: c, fog, fogAmt: .12 }); refl.set({ x: X, y: Y, h: -h * .55, rot: -bob, alpha: a * .30, flip: dir < 0, tint: c, fog, fogAmt: .2, soft: 2.5 }); }
        else { boat.set({ alpha: 0 }); refl.set({ alpha: 0 }); }
      },
      render(f, target) { q.render(target); if (f.rare) { refl.render(target); boat.render(target); } },
    };
  },
  audio(a) {
    const wind = a.wind({ gain: .26, freq: 320 }), sea = a.noise('pink', { gain: .12, type: 'lowpass', freq: 480, q: .3 }), wash = a.noise('brown', { gain: .16, type: 'lowpass', freq: 240 }); a.drift(sea, .07, 1.6); a.drift(wash, .08, 1.1); a.drift(wind, .1, .8);
    const hall = a.reverb({ dur: 3.2, tone: .35, wet: .55 }); let lev = .5;
    a.every(5, 11, () => a.burst({ type: 'lowpass', freq: 420, q: .4, dur: 4.5, attack: 1.6, decay: 1.3, gain: .10, pan: a.rng() * 1.2 - .2 }));                 // swell on the rocks far below
    a.every(1.5, 4.5, w => { if (a.rng() < .25 + lev) for (let i = 0, n = 3 + a.rng() * 4 | 0, p = a.rng() * 1.6 - .8, f = 3500 + a.rng() * 500; i < n; i++) a.tone({ freq: f, dur: .05, gain: .0028 * (.3 + lev), attack: .012, pan: p, when: w + i * .075 }); }); // crickets in the walls
    a.every(38, 95, w => { const f = 392; [[1, 1], [2.02, .5], [2.76, .3], [5.4, .08]].forEach(([k, g]) => a.tone({ freq: f * k, dur: 5 / Math.sqrt(k), gain: .012 * g, attack: .012, pan: -.5, to: hall, when: w })); });                                         // one far chapel bell
    a.every(9, 26, w => { if (lev < .75) { const p = a.rng() * 1.8 - .9; for (let i = 0; i < 4; i++) a.tone({ freq: 3900 + a.rng() * 900, glide: .72, dur: .10, gain: .0035, attack: .02, pan: p + i * .06, to: hall, when: w + i * (.13 + a.rng() * .05) }); } }); // swifts
    return { level(v) { lev = v; wind.set(.29 - .08 * v, 2); sea.set(.13, 2); }, rare(kind, seed) { a.burst({ type: 'bandpass', freq: 260, q: .7, dur: 6, attack: 2.4, decay: 1.6, gain: .06, pan: .4 }); for (let i = 0; i < 3; i++) a.tone({ freq: 1240 + seed * 60, dur: 1.4, gain: .004, attack: .004, pan: .45, to: hall, when: a.ctx.currentTime + 2.2 + i * 2.1 }); } };
  },
  rares: [{ kind: 'sailboat', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; fx.shimmer(.60, .335, .4, .14, .0007); fx.glow(.735, .28, .34, [255, 140, 60], .34 - .16 * v); fx.light([40, 40, 90], -.34 * Math.max(0, v - .5)); fx.light([255, 210, 160], .30 * Math.max(0, .5 - v));
    [[.155, .43], [.17, .49], [.219, .715], [.187, .795], [.241, .795], [.305, .525], [.315, .565], [.355, .39], [.361, .435], [.037, .35], [.213, .35], [.345, .48], [.30, .39]].forEach(([x, y], i) => fx.glow(x, y, .030, [255, 176, 90], Math.max(0, Math.min(1, v * 2.4 - i * .09)) * (.40 + .04 * Math.sin(t * .4 + i))));
    if (f.rare) { const p = f.rare.p, a = Math.min(1, p * 8, (1 - p) * 6); fx.sprite(c => { c.fillStyle = '#d9a981'; c.beginPath(); c.moveTo(.05, -.95); c.quadraticCurveTo(-.22, -.5, -.36, -.12); c.lineTo(.05, -.12); c.fill(); c.fillStyle = '#c79873'; c.beginPath(); c.moveTo(.08, -.9); c.quadraticCurveTo(.3, -.45, .44, -.1); c.lineTo(.08, -.13); c.fill(); c.fillStyle = '#5a5866'; c.beginPath(); c.moveTo(-.46, -.08); c.lineTo(.5, -.1); c.quadraticCurveTo(.44, .02, .3, .02); c.lineTo(-.4, .02); c.fill(); }, .625 + .08 * p, .59, .055, a); }
  } },
};
