// Bamboo grove. A real 3D grove (1000 culms, 150k fallen leaves, scanned rocks and ferns) path traced offline into sun, sky and light shaft plates
// (src/scenes/kyoto/bake/grove.py). Live: shifting leaf shadows projected through the scene depth, moving shafts, fog, sway, falling leaves, butterfly.
import * as THREE from 'three';
const BASIS = /* glsl */`
const vec3 CP=vec3(.1,0.,1.42), CR=vec3(.99980009,.01999601,0.), CU=vec3(.00189073,-.09453679,.99551958), CB=vec3(.01990642,-.99532056,-.09455569), SUN=vec3(-.40033,.61327,.68142); const float TN=.60086062;
vec3 rayDir(vec2 uv){ return CR*(uv.x*2.-1.)*TN+CU*(uv.y*2.-1.)*TN*.5625-CB; } // scaled so that z depth = 1
float leafGap(vec3 p,float t){ vec2 q=p.xy-SUN.xy/SUN.z*p.z; q+=.10*vec2(sin(t*.43+q.y*1.3),cos(t*.37+q.x*1.1)); float a=vnoise(q*2.3+vec2(t*.05,-t*.03)), b=vnoise(q*6.1-vec2(t*.11,t*.07)), c=vnoise(q*.45+t*.017); return smoothstep(.30,.72,a*.55+b*.25+c*.32); }`;
const COMP = BASIS + /* glsl */`
uniform sampler2D tSun,tSky,tAir,tShaft,tG; uniform float uT,uLevel,uSun;
void main(){ vec2 g0=texture(tG,vUv).rg; float z=g0.r*g0.r*90., hgt=CP.z+rayDir(vUv).z*z; float amp=1./(1.+z*.16);
  float gust=.55+.45*sin(uT*.17+vUv.x*1.7)*sin(uT*.071+1.); vec2 w=vec2(sin(uT*.52+z*.7+vUv.x*3.)+.5*sin(uT*.93+z*1.9),0.)*.0011*amp*sat(hgt*.35-.25)*gust; // whole canes lean a little
  vec2 lf=vec2(sin(uT*1.3+vUv.x*61.+vUv.y*23.)+.6*sin(uT*2.1-vUv.x*37.+vUv.y*71.),sin(uT*1.1+vUv.x*43.-vUv.y*31.)+.5*sin(uT*1.9+vUv.y*83.)); w+=lf*g0.g*.00085*(.4+.6*gust)*(.35+amp);
  vec2 uv=vUv+w; vec4 K=vec4(texture(tSky,uv).rgb,texture(tAir,uv).r); vec3 S=texture(tSun,uv).rgb*1.2; vec3 d=rayDir(vUv), P; { float zg=(CP.z-.06)/max(-d.z,1e-3); P=CP+d*mix(z,zg,smoothstep(.75,.35,abs(z/zg-1.))); }
  float gap=leafGap(P,uT); S*=mix(.30,1.75,gap);
  vec2 sp=vec2(-.045,1.55), sd=(vUv-sp)*vec2(1.,.5625); float ang=atan(sd.x,-sd.y), rr=length(sd);
  float beam=.55*vnoise(vec2(ang*13.+uT*.021,uT*.06))+.45*vnoise(vec2(ang*37.-uT*.035,uT*.09+4.)); beam=smoothstep(.22,.78,beam);
  float sh=texture(tShaft,vUv).r; sh*=sh; float shaft=sh*(.35+1.5*beam)*(.75+.25*vnoise(vec3(vUv*vec2(5.,3.)-uT*.01,uT*.05)));
  float toSun=exp(-rr*1.15), up=smoothstep(.0,1.,vUv.y);
  vec3 fogC=mix(vec3(.33,.42,.35),vec3(.34,.455,.20),uSun)*(.72+.75*up)+uSun*vec3(.62,.64,.27)*toSun;
  float mist=vnoise(vec3(vUv.x*3.2-uT*.012,vUv.y*7.,uT*.025))*vnoise(vec3(vUv.x*7.+uT*.01,vUv.y*13.,uT*.0301923+9.)); mist*=exp(-abs(hgt-.5)*1.1)*smoothstep(6.,26.,z);
  vec3 amb=mix(vec3(1.30,1.36,1.36),vec3(.98,1.07,.95),uSun);
  vec3 c=K.rgb*.45*amb*1.30+S*vec3(1.,.90,.60)*uSun*4.2; float tr=K.a*(1.-.42*mist); c*=1.-.42*mist; c+=fogC*(1.-tr)*(1.+.25*mist);
  c+=shaft*vec3(1.,.95,.62)*uSun*.95;
  fragColor=vec4(c,1.); }`;

const PV = `precision highp float; in vec3 position; in vec3 iP; in vec4 iR; out vec2 vQ; out vec3 vW; out vec4 vR; out vec4 vC; uniform mat4 viewMatrix,projectionMatrix; uniform float uT;`;
const LEAF_V = PV + /* glsl */`
void main(){ // slow spiral fall, wraps in height without a visible restart (fades at both ends)
  float sp=.16+.10*iR.y, H=5.2, ph=fract(iR.x+uT*sp/H); vec3 o=iP; o.z=5.-ph*H; float a=uT*(.5+iR.z)+iR.x*40.; o.xy+=vec2(sin(a*.8),cos(a*.63))*(.16+.25*iR.w)+vec2(ph*.7,0.);
  float r=uT*(1.1+1.7*iR.w)*(iR.y>.5?1.:-1.)+iR.z*20., t=.6*sin(a*1.3)+.3; vec2 q=position.xy*vec2(.0075,.056)*(1.+.4*iR.z); vec3 ax=normalize(vec3(cos(r),sin(r),.5*sin(t))), si=normalize(vec3(-sin(r)*cos(t),cos(r)*cos(t),sin(t)+.2));
  vec3 p=o+ax*q.y+si*q.x; vQ=position.xy; vW=p; vR=iR; vec4 c=projectionMatrix*viewMatrix*vec4(p,1.); vC=vec4(smoothstep(0.,.08,ph)*smoothstep(1.,.93,ph),c.w,0.,0.); gl_Position=c; }`;
const LEAF_F = `uniform float uSun,uT; uniform sampler2D tG; uniform vec2 uRes; in vec3 vW; in vec2 vQ; in vec4 vR; in vec4 vC; out vec4 fragColor;
void main(){ float w=1.-abs(vQ.y); float e=pow(max(w,0.),.62)*min(1.,1.25*(1.+vQ.y)+.25), aw=max(fwidth(vQ.x),.02), ed=smoothstep(e+aw*.3,e-aw,abs(vQ.x)); if(ed<.02) discard; float g=texture(tG,gl_FragCoord.xy/uRes).r; if(g*g*90.<vC.y-.35) discard;
  float s=leafGap(vW,uT); vec3 b=mix(vec3(.30,.25,.075),vec3(.13,.21,.035),step(.55,vR.y)); vec3 c=b*(vec3(.42,.48,.42)+uSun*vec3(2.6,2.3,1.3)*s)*(.62+.38*smoothstep(0.,.35,abs(vQ.x)))*(vQ.x>0.?1.:.78); float f=exp(-vC.y/40.); fragColor=vec4(mix(vec3(.28,.36,.16),c,f),vC.x*ed); }`;
const MOTE_V = PV + /* glsl */`
void main(){ vec3 o=iP+vec3(sin(uT*.09*(.5+iR.x)+iR.y*40.),cos(uT*.07+iR.z*30.),sin(uT*.11*(.5+iR.w)+iR.x*20.))*vec3(.5,.4,.35); vec4 c=viewMatrix*vec4(o,1.); float s=.0022+.0035*iR.w*iR.w; c.xy+=position.xy*s; vQ=position.xy; vW=o; vR=iR; vC=vec4(smoothstep(.9,1.8,-c.z),-c.z,0,0); gl_Position=projectionMatrix*c; }`;
const MOTE_F = `uniform float uSun,uT; uniform sampler2D tG; uniform vec2 uRes; in vec3 vW; in vec2 vQ; in vec4 vR; in vec4 vC; out vec4 fragColor;
void main(){ float r=length(vQ); if(r>1.) discard; float s=leafGap(vW,uT); fragColor=vec4(vec3(1.,.95,.62)*1.5,pow(1.-r,1.6)*s*s*uSun*.75*vC.x*(.6+.4*sin(uT*.7+vR.x*50.))); }`;

const wingPath = (c, hind) => { c.beginPath(); if (!hind) { c.moveTo(.02, .47); c.bezierCurveTo(.25, .26, .62, .05, .93, .05); c.bezierCurveTo(.99, .09, .90, .32, .80, .53); c.bezierCurveTo(.55, .60, .25, .57, .03, .55); } else { c.moveTo(.02, .50); c.bezierCurveTo(.25, .50, .52, .50, .66, .60); c.bezierCurveTo(.73, .70, .68, .78, .62, .82); c.bezierCurveTo(.62, .90, .64, .97, .60, .985); c.bezierCurveTo(.55, .985, .56, .90, .52, .86); c.bezierCurveTo(.40, .92, .22, .86, .12, .74); c.bezierCurveTo(.06, .66, .03, .60, .02, .50); } c.closePath(); };
function wing(c, w) { // swallowtail: cream cells, black veins and margins, blue dust on the hind wing
  c.scale(w, w); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const hind of [true, false]) { c.save(); wingPath(c, hind); c.clip(); c.fillStyle = '#17130f'; c.fillRect(0, 0, 1, 1); const root = hind ? [.03, .52] : [.03, .5];
    const N = hind ? 7 : 9; for (let i = 0; i < N; i++) { const u = (i + .5) / N, a = hind ? .12 + u * 1.35 : -.52 + u * .66, L = hind ? .56 - .1 * Math.abs(u - .4) : .74 + .12 * (1 - u) * (u > .15 ? 1 : .6), dx = Math.cos(a), dy = Math.sin(a), hw = hind ? .034 : .026;
      const cell = (r0, r1, k, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(root[0] + dx * (r0 + r1) / 2, root[1] + dy * (r0 + r1) / 2, (r1 - r0) / 2, hw * k, a, 0, 7); c.fill(); };
      cell(L * .16, L * .55, .85, '#efe3b4'); cell(L * .52, L * .80, 1.2, '#f0e2ad'); cell(L * .88, L * .955, .85, '#eadba6'); if (hind) cell(L * .80, L * .88, 1.05, 'rgba(70,120,190,.85)'); }
    if (hind) { c.fillStyle = '#d2662a'; c.beginPath(); c.ellipse(.16, .735, .035, .026, .5, 0, 7); c.fill(); }
    c.strokeStyle = '#17130f'; c.lineWidth = .035; wingPath(c, hind); c.stroke(); c.restore(); }
}

export default {
  id: 'kyoto', name: '京都の竹林', kind: 'hybrid', why: '竹・落ち葉・苔石は本物の立体として光を計算して焼き込み、木漏れ日・光の筋・霧・揺れはシェーダーで動かすと、奥行きと素材感が最も自然になるため。',
  slider: { name: '木漏れ日', icon: 'sun', def: .6 },
  assets: ['kyoto/sun.webp', 'kyoto/sky.webp', 'kyoto/air.webp', 'kyoto/shaft.webp', 'kyoto/g.webp'],
  credits: [...['forest_leaves_03', 'brown_mud_leaves_01', 'dry_decay_leaves', 'rock_pitted_mossy'].map(n => ['Texture: ' + n, n]), ...['fern_02', 'moss_01', 'rock_moss_set_01', 'rock_moss_set_02'].map(n => ['Model: ' + n, n])].map(([what, n]) => ({ what, source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/' + n })),
  post: { exposure: 1.08, bloom: .3, bloomThreshold: .95, vignette: .3, samples: 0 },
  async create(env) {
    const { renderer } = env, o = { mips: false, repeat: false }, r = env.rng('kyoto');
    const [sun, sky, air, shaft, g] = await Promise.all([env.texture('kyoto/sun.webp', o), env.texture('kyoto/sky.webp', o), env.texture('kyoto/air.webp', { ...o, srgb: false }), env.texture('kyoto/shaft.webp', { ...o, srgb: false }), env.texture('kyoto/g.webp', { ...o, srgb: false })]);
    const U = { uT: { value: 0 }, uLevel: { value: .5 }, uSun: { value: .5 }, tG: { value: g }, uRes: { value: new THREE.Vector2(1920, 1080) } };
    const q = env.quad(COMP, { tSun: { value: sun }, tSky: { value: sky }, tAir: { value: air }, tShaft: { value: shaft }, tG: U.tG, uT: U.uT, uLevel: U.uLevel, uSun: U.uSun });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(2 * Math.atan(.60086062 * .5625) * 180 / Math.PI, 16 / 9, .2, 60); cam.up.set(0, 0, 1); cam.position.set(.1, 0, 1.42); cam.lookAt(.08, 1, 1.515);
    const cloud = (n, pos, vert, frag) => { const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); b.setIndex([0, 1, 2, 0, 2, 3]); b.instanceCount = n; const P = [], Q = []; for (let i = 0; i < n; i++) { P.push(...pos()); Q.push(r(), r(), r(), r()); }
      b.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); b.setAttribute('iR', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4));
      const m = new THREE.Mesh(b, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: 'precision highp float; precision highp int;\n' + env.glsl + BASIS + frag, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); return m; };
    cloud(26, () => { const y = 4.2 + 11 * r(); return [(r() * 2 - 1) * (.7 + y * .6), y, 0]; }, LEAF_V, LEAF_F);
    const motes = cloud(130, () => { const y = 1.6 + 6 * r(); return [(r() * 2 - 1) * (.6 + y * .55), y, .3 + r() * (1.6 + y * .3)]; }, MOTE_V, MOTE_F);
    // butterfly: two real wings hinged on a body
    const tex = env.paint(320, 320, wing, { mips: true }), fly = new THREE.Group(), wings = [], wm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { map: { value: tex }, uL: { value: new THREE.Vector3() }, uBack: { value: new THREE.Vector3() }, uA: { value: 1 } },
      vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u=uv; vec3 p=position; p.z+=.16*p.x*p.x*10.; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 uL,uBack; uniform float uA; varying vec2 u; varying vec3 n; void main(){ vec4 t=texture2D(map,u); if(t.a<.05) discard; float d=dot(normalize(n),vec3(-.400,.613,.681)); vec3 c=t.rgb*(uBack+uL*(max(abs(d),.12)*(.55+.45*step(0.,d*(gl_FrontFacing?1.:-1.))))); gl_FragColor=vec4(c,t.a*uA); }' });
    for (const s of [1, -1]) { const W = new THREE.PlaneGeometry(.068, .068, 6, 4); W.translate(.034, 0, 0); const m = new THREE.Mesh(W, wm), p = new THREE.Group(); m.scale.x = s; p.add(m); fly.add(p); wings.push([p, s]); }
    const bodyM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.03, .025, .018), transparent: true }), body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bodyM); body.scale.set(.0026, .0125, .0028); body.position.y = -.002; fly.add(body); fly.visible = false; scene.add(fly);
    const pos = (t, s, v) => { const k = t / 10; return v.set((1 - 2 * k) * 1.75 * s + .28 * Math.sin(t * 1.13 + 1) + .13 * Math.sin(t * 2.7), 2.05 + .3 * Math.sin(t * .55) + .1 * Math.sin(t * 1.9), 1.36 + .17 * Math.sin(t * .83 + .6) + .10 * Math.sin(t * 2.21) + .035 * Math.sin(t * 5.1)); }, A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    return {
      update(f) {
        const t = f.t; U.uT.value = f.reduced ? t * .5 : t; U.uLevel.value = f.level; const cl = .5 + .5 * Math.sin(t * .047 + 1) * Math.sin(t * .029); U.uSun.value = (.05 + 1.12 * f.level) * (.80 + .28 * cl); U.uRes.value.set(f.w, f.h);
        const R = f.rare; fly.visible = !!R; if (!R) return; const s = R.seed < .5 ? 1 : -1, sp = f.reduced ? .5 : 1; pos(R.t, s, A); pos(R.t + .12, s, B); Y.subVectors(B, A); Y.z *= .6; Y.normalize(); Z.set(0, -.62 - .25 * Math.sin(R.t * .9), 1).addScaledVector(Y, -.25); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z);
        const eff = .5 + .5 * Math.sin(R.t * 1.35 + R.seed * 6 + .9 * Math.sin(R.t * .7)), on = Math.min(1, Math.max(.0, eff * 1.8 - .25)), ph = R.t * 2 * Math.PI * 7.2 * sp, a = .28 + .10 * Math.sin(R.t * 2.2) + on * (.32 + .78 * Math.sin(ph)); fly.quaternion.setFromRotationMatrix(M); fly.position.copy(A); fly.position.z += .007 * on * Math.sin(ph + 2.2);
        for (const [p, q] of wings) p.rotation.y = -q * a; const L = U.uSun.value; wm.uniforms.uL.value.set(1.35 * L + .1, 1.22 * L + .1, .8 * L + .1); wm.uniforms.uBack.value.set(.38, .45, .36); wm.uniforms.uA.value = bodyM.opacity = Math.min(1, R.p * 15, (1 - R.p) * 15);
      },
      render(f, target) { q.render(target); renderer.setRenderTarget(target); renderer.render(scene, cam); },
      setTier(t) { motes.geometry.instanceCount = t === 'low' ? 60 : 130; },
    };
  },
  audio(a) {
    // bamboo leaves are thin and dry: a bright, airy "saaa" that swells and dies with every gust, hardly any low rumble
    const rv = a.reverb({ dur: 2.8, tone: .4, wet: .6 }), dry = a.filter('highpass', 900, .5), sheen = a.filter('lowpass', 9000, .4, dry), air = a.wind({ gain: .07, freq: 420 });
    const leaf = a.noise('white', { gain: .13, type: 'bandpass', freq: 4600, q: .35, to: sheen }), leaf2 = a.noise('pink', { gain: .30, type: 'bandpass', freq: 2300, q: .45, to: dry }), water = a.water({ gain: .030, freq: 1300, rate: 1.1 });
    a.drift(leaf, .065, 2.2); a.drift(leaf.freq, 900, 1.6); a.drift(leaf2, .13, 1.7); a.drift(air, .03, 1); void water; let lv = .5;
    a.every(6, 13, w => { const p = a.rng() * 1.2 - .6, k = (.7 + .6 * a.rng()) * (1.1 - .25 * lv), up = 1.1 + 1.1 * a.rng(), n = 3; // one gust: it runs through the crowns from one side to the other, brighter at its height
      for (let i = 0; i < n; i++) { const t = w + i * .55, q = p + (i - 1) * .45 * (p > 0 ? -1 : 1); a.burst({ type: 'bandpass', freq: 3300 + 900 * i + 700 * a.rng(), q: .4, dur: 6.5, attack: up, decay: 1.15, gain: .21 * k, pan: q, when: t, to: sheen }); }
      a.burst({ kind: 'pink', type: 'bandpass', freq: 1700, q: .5, dur: 6, attack: up * 1.1, decay: 1.2, gain: .24 * k, pan: p, when: w + .3, to: dry });
      for (let i = 0; i < 26; i++) { const u = a.rng() + a.rng(); a.burst({ type: 'bandpass', freq: 5200 + 3200 * a.rng(), q: 1.6, dur: .1, attack: .008, decay: .016 + .02 * a.rng(), gain: .055 * k * a.rng(), pan: p + a.rng() * .9 - .45, when: w + .4 + u * (up + .9), to: sheen }); } }); // single leaves ticking against each other
    const cane = (w, f, g, p) => { a.tone({ freq: f, glide: .95, dur: .22, gain: g, attack: .003, pan: p, to: rv, when: w }); a.burst({ type: 'bandpass', freq: f * 3.1, q: 2.2, dur: .05, attack: .002, decay: .012, gain: g * .7, pan: p, when: w }); };
    a.every(14, 38, w => { const p = a.rng() * 1.6 - .8, f = 230 + a.rng() * 170; for (let i = 0, n = 1 + a.rng() * 2 | 0; i < n; i++) cane(w + i * (.2 + a.rng() * .4), f * (1 + a.rng() * .1), .016 + a.rng() * .012, p); }); // canes touching, deep in the grove
    // shishi-odoshi: water spills from the tipped tube, it swings back, and its heel knocks on the stone: "ko-n"
    const garden = a.reverb({ dur: 1.9, tone: .55, wet: .42 });
    a.every(26, 58, w => { const p = .32, s = .94 + .12 * a.rng(); for (let i = 0; i < 9; i++) a.tone({ freq: 620 + 620 * a.rng(), glide: 1.5 + .4 * a.rng(), dur: .07, gain: .026, attack: .004, pan: p, when: w + i * .06 + .04 * a.rng(), to: garden }); a.burst({ type: 'bandpass', freq: 1500, q: .7, dur: .9, attack: .07, decay: .16, gain: .09, pan: p, when: w });
      const t = w + 1.15; for (const [f, g, d] of [[392, .28, .30], [805, .11, .16], [1290, .066, .09], [2210, .034, .05]]) for (const to of [a.out, garden]) a.tone({ freq: f * s, glide: .985, dur: d, gain: g * (to === garden ? .8 : .62), attack: .002, pan: p, when: t, to }); a.burst({ type: 'bandpass', freq: 1650 * s, q: 1.1, dur: .05, attack: .001, decay: .007, gain: .20, pan: p, when: t }); cane(t + .19, 392 * s, .022, p); });
    a.every(24, 60, w => { const p = a.rng() * 1.4 - .7, g = .011, f = 1750 + a.rng() * 120; a.tone({ freq: f, glide: 1.012, dur: 1.15, gain: g, attack: .45, pan: p, to: rv, when: w }); [[1.22, 1.55, .13, 1.25], [1.38, 1.18, .12, 1.6], [1.55, 1.95, .2, .62]].forEach(([d, k, l, gl]) => a.tone({ freq: f * k, glide: gl, dur: l, gain: g * 1.15, attack: .02, pan: p, to: rv, when: w + d })); }); // bush warbler
    return { level(v) { lv = v; leaf.set(.145 - .03 * v, 2); leaf2.set(.32 - .06 * v, 2); air.set(.08 - .03 * v, 2); }, rare() { for (let i = 0; i < 7; i++) a.burst({ type: 'highpass', freq: 5200, q: .4, dur: .05, attack: .012, decay: .02, gain: .004, pan: .6 - i * .2, when: a.ctx.currentTime + 2 + i * .7 }); } };
  },
  rares: [{ kind: 'butterfly', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; fx.light([20, 40, 40], -.45 * Math.max(0, .6 - v)); fx.light([255, 240, 160], .35 * Math.max(0, v - .6)); const c = fx.ctx, w = fx.w, h = fx.h; c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const a = (.03 + .075 * v) * (.5 + .5 * Math.sin(t * .13 + i * 2.1)), L = 1.25 * h, W = (.10 + .05 * (i % 3)) * h; c.save(); c.translate((-.06 + i * .15 + .012 * Math.sin(t * .05 + i)) * w, -.05 * h); c.rotate(-.62); c.scale(W, L); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, `rgba(225,235,150,${a * Math.pow(1 - k / 6, 2)})`); c.fillStyle = g; c.fillRect(-1, 0, 2, 1); c.restore(); } c.restore();
    fx.dust(22, [240, 240, 180], .12 + .3 * v); if (f.rare) { const T = f.rare.t, p = f.rare.p, y = .5 - .07 * Math.sin(T * .83) - .03 * Math.sin(T * 2.2), k = .35 + .65 * Math.abs(Math.sin(T * 14)); fx.sprite(x => { for (const s of [1, -1]) { x.save(); x.scale(s * k, 1); x.translate(0, -.5); wing(x, 1); x.restore(); } }, 1.05 - 1.1 * p + .03 * Math.sin(T * 1.6), y + .06, .036, .82 * Math.min(1, p * 14, (1 - p) * 14)); }
  } },
};
