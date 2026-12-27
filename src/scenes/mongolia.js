// Mongolian steppe. Sky = CC0 photograph (Poly Haven) panned as a full panorama; land and gers ray-marched offline with a depth plate, relit here by moving cloud shadows and wind.
import { BRUSH, createBrush, brushSound } from './shared/brush.js';
import * as THREE from 'three';
import { critters } from './shared/critter.js';
import { soft } from './shared/soft.js';
import { levelled } from './shared/levels.js';
const HZ = .36, KX = 1.1547, KY = .6495, EYE = 5.7;
const COMMON = `const float HZ=${HZ},KX=${KX},KY=${KY}; uniform float uT,uL; uniform sampler2D tSky,tLand,tDep,tTurf,tG;
const vec3 AIR=vec3(.50,.625,.765);
// cloud cover over the ground: x metres right, y metres away. Moves with the panorama (left to right)
float cover(vec2 w){ vec2 p=vec2(w.x-uT*7.,w.y*1.15+uT*1.2)*.00165; float a=fbm(p+vec2(1.7,4.2),4)+.35*fbm(p*3.1+7.,3); return smoothstep(-.02,.30,a); }
// travelling gusts, long crests across the wind
float gust(vec2 w){ vec2 p=vec2(w.x-uT*9.,w.y*.8-uT*2.4); float a=fbm(p*vec2(.040,.017),4), b=fbm(vec2(p.x-uT*3.,p.y)*vec2(.13,.05)+5.,3); return .75*a+.45*b; }`;
const COMP = COMMON + BRUSH + `
void main(){ vec2 uv=vUv; vec4 L0=texture(tLand,uv); float d=texture(tDep,uv).r, t=400.*d/max(1.-d,.004); vec3 rd=normalize(vec3((uv.x-.5)*KX,(uv.y-HZ)*KY,1.)); vec2 w=rd.xz*t;
  // sky: 90 degrees of the panorama across the screen
  float sx=(uv.x-.5)*2., el=atan((uv.y-HZ)*1.125+.012,sqrt(1.+sx*sx*.55))*57.2958; vec2 su=vec2(.77+atan(sx)*.1591549-uT*.000105,clamp((el+1.6)/37.,.003,.997)); vec3 c=texture(tSky,su).rgb; c=pow(c,vec3(1.12))*1.12; c=mix(c,AIR,.62*exp(-max(el,0.)*.24));
  float near=smoothstep(190.,30.,t), g=gust(w); float amp=(.0010+.0042*uL)*smoothstep(.30,.0,uv.y);
  vec2 tu=vec2(uv.x,uv.y/.335); tu.x+=(g*.8+.35*snoise(vec2(w.x*.55-uT*1.5,w.y*.35)))*amp; vec3 br=brush(uv)*min(1.,45./t); tu.x-=br.x*.030; float turf=tu.y<1.?texture(tTurf,vec2(tu.x,min(tu.y,.995))).r:.376; turf=pow(turf/.376,1.35); 
  vec3 L=L0.rgb; float ger=smoothstep(.02,.10,L.b-L.g*.62); ger=max(ger,smoothstep(1.32,1.6,L.r/max(L.g,.001)))*step(60.,t)*step(t,200.); // felt and painted wood, not grass
  float tf=mix(1.,turf,smoothstep(420.,60.,t)*.85*(1.-ger)); L*=mix(1.,tf,1.); 
  // grass turning its pale side as the gust passes
  float wv=smoothstep(.02,.42,g)-.45*smoothstep(0.,-.4,g)+1.7*br.z; L*=1.+wv*(.12+.62*uL)*(1.-ger)*exp(-t*.0011)*vec3(1.05,1.,.78);
  float sh=cover(w); vec3 shade=mix(vec3(1.10,1.07,1.),vec3(.40,.47,.60),sh*exp(-t*.00009)); L*=shade;
  L=mix(L,AIR,.0*t); c=mix(c,L*1.32,L0.a);
  // thin stove smoke, bent by the wind
  for(int i=0;i<2;i++){ vec2 o=i==0?vec2(.3265,.3205):vec2(.4292,.3265); float h=(uv.y-o.y)*(16.); if(h>0.&&h<1.9){ float x=(uv.x-o.x)*28.4; float lean=(.18+1.7*uL)*pow(h,1.35)+.10*h*snoise(vec2(h*1.6-uT*.35,uT*.07+float(i)*5.)); float wd=.035+.17*h; float q=(x-lean)/wd; float n=.55+.75*fbm(vec2((x-lean)*3.2,h*2.6-uT*.42+float(i)*9.),4); float a=exp(-q*q)*sat(n)*smoothstep(0.,.05,h)*smoothstep(1.9,.2,h)*.42; c=mix(c,vec3(.72,.76,.82),a); } }
  fragColor=vec4(c,1.); }`;
// 8-bit distance plate smoothed once into half float, without crossing silhouettes
const DEPF = `uniform sampler2D tD; void main(){ float c=texture(tD,vUv).r,s=0.,n=0.; for(int j=-7;j<=7;j++)for(int i=-7;i<=7;i++){ float d=texture(tD,vUv+vec2(float(i)*2.,float(j))/vec2(1920.,1080.)).r; float w=step(abs(d-c),.0125); s+=d*w; n+=w; } fragColor=vec4(s/n,0.,0.,1.); }`;
const GRASS = COMMON + BRUSH + `
vec4 lay(vec2 uv,float s,float ox,float hh,float ph,vec2 ln){ float y=uv.y/hh; if(y>.985) return vec4(0); float x=uv.x*s+ox; float b=y*y; x-=b*ln.x*.17; y-=b*ln.y*.16; float g=fbm(vec2(uv.x*1.7-uT*.30+ph,uT*.07),3); x-=b*((.006+.040*uL)*(.55+g)+(.002+.005*uL)*sin(uT*1.7+uv.x*31.+ph)*(.6+g)+.0025*snoise(vec2(uv.x*60.+ph,uT*.8)));
  return textureGrad(tG,vec2(x,min(y+b*.06*uL*abs(.5+g),.99)),vec2(dFdx(uv.x)*s,0),vec2(0,dFdy(uv.y)/hh)); }
void main(){ vec3 br=brush(vUv); float sh=cover(vec2((vUv.x-.5)*20.,16.)); vec3 k=mix(vec3(1.12,1.08,1.),vec3(.42,.49,.62),sh); vec4 b=lay(vUv,.93,.06,.19,3.,br.xy), a=lay(vec2(1.-vUv.x,vUv.y),.8,.13,.15,0.,br.xy*vec2(-1.,1.));
  #define COL(v,y) mix(vec3(.075,.115,.024),mix(vec3(.34,.42,.11),vec3(.52,.43,.20),smoothstep(.030,.075,luma(v))),smoothstep(.002,.034,luma(v))*(.40+.60*smoothstep(.0,.12,y)))
  vec3 cb=COL(b.rgb,vUv.y)*k, ca=COL(a.rgb,vUv.y)*k*.88; vec4 o=vec4(cb*b.a,b.a); o=vec4(ca*a.a,a.a)+o*(1.-a.a); fragColor=o; }`;
// the gers again, over whatever passes behind them
const GERF = COMMON + `void main(){ vec2 uv=vUv; if(uv.y<.25||uv.y>.335||uv.x>.5) discard; float d=texture(tDep,uv).r, t=400.*d/max(1.-d,.004); float gt=${EYE}/max((HZ-uv.y)*KY,.001); float m=smoothstep(.84,.78,t/gt)*step(t,130.); if(m<.01) discard; vec3 L=texture(tLand,uv).rgb; vec2 w=vec2((uv.x-.5)*KX,1.)*t; L*=mix(vec3(1.10,1.07,1.),vec3(.40,.47,.60),cover(w)*exp(-t*.00009))*1.32; fragColor=vec4(L*m,m); }`;
const DUST = `uniform vec4 uD[12]; uniform float uT; void main(){ float a=0.; vec2 p=vec2(vUv.x*16./9.,vUv.y); if(p.y<.17||p.y>.36) discard; for(int i=0;i<12;i++){ vec4 d=uD[i]; if(d.w<=0.) continue; vec2 q=(p-vec2(d.x*16./9.,d.y))/vec2(d.z*4.6,d.z); float r=dot(q,q); if(r<1.) a+=(1.-r)*(1.-r)*d.w; } a*=.45+.9*vnoise(vec2(p.x*30.+uT*.8,p.y*46.-uT*.5)); a=1.-exp(-a); fragColor=vec4(vec3(.60,.53,.38)*a,a); }`;
const at = (x, z) => [.5 + x / (z * KX), HZ - EYE / (z * KY)];
// grazing horse: legs planted; neck and tail (own cell) are the only joints
const NECK = { p: [.68, .40], d: [1, -.1], s: .22, b: [.68, -.2, 1.4, .9] }, TAIL = { p: [.085, .47], d: [-.1, -1], s: .22 };
const COATS = [[.10, .050, .024], [.17, .095, .045], [.045, .028, .020], [.24, .165, .09], [.075, .040, .024], [.33, .29, .23], [.13, .062, .028]];
const GRAZE = [[21, 128, 1, 0], [25.5, 134, 0, 3], [30, 126, 1, 1], [38, 141, 1, 4], [17, 150, 0, 6]];
// horse at a gallop heading left; ph = stride 0..1; unit = 1.5 m, origin mid body, hooves on y=.64.
// Every leg is solved by two-bone IK: during its short contact (DUTY of the stride) the hoof stays on one ground point while the body travels.
const DUTY = .15, REACH = .70, STRIDE = REACH / DUTY, GROUND = .64;
function gallop(c, ph, col = '#f2f2f2', dk = '#5a5552') {
  const T = 6.2832, S = Math.sin, bob = .018 * S(ph * T + 1), pit = .045 * S(ph * T + 2.2), cp = Math.cos(pit), sp = S(pit); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const leg = (x0, y0, q, hind, far) => {
    q -= Math.floor(q); const hx = x0 * cp - y0 * sp, hy = x0 * sp + y0 * cp + bob, L = hind ? .372 : .341; let x, y = GROUND - .025, hoof = 0;
    if (q < DUTY) x = REACH * (q / DUTY - .5); else { const s = (q - DUTY) / (1 - DUTY), e = s * s * (3 - 2 * s); x = REACH * (.5 - e) + (hind ? -.05 : -.10) * S(Math.PI * s) * S(Math.PI * s); y -= (hind ? .24 : .30) * Math.pow(S(Math.PI * Math.min(1, s * 1.08)), 1.2); hoof = 1.1 * S(Math.PI * s) * (1 - s); }
    const fx0 = x0 + x + (hind ? -.02 : 0), dx = fx0 - hx, dy = y - hy, d = Math.min(Math.hypot(dx, dy), 2 * L * .999), a = Math.atan2(dx, dy), b = Math.acos(d / (2 * L)) * (hind ? 1 : -1), kx = hx + L * S(a + b), ky = hy + L * Math.cos(a + b), fx = hx + d * S(a), fy = hy + d * Math.cos(a);
    c.strokeStyle = c.fillStyle = far ? dk : col; const n = hind ? .115 : .085, px = Math.cos(a + b), py = -S(a + b); c.beginPath(); c.moveTo(hx - n * px, hy - n * py); c.lineTo(hx + n * px, hy + n * py); c.lineTo(kx + .036 * px, ky + .036 * py); c.lineTo(kx - .036 * px, ky - .036 * py); c.fill(); c.strokeStyle = dk; c.lineWidth = .056; c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.stroke(); c.lineWidth = .07; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx - .035 * Math.cos(hoof), fy + .012 + .035 * S(hoof)); c.stroke();
  };
  leg(.33, -.02, ph, 1, 1); leg(-.27, .04, ph + .55, 0, 1); c.save(); c.translate(0, bob); c.rotate(pit);
  const w = .05 * S(ph * T); c.fillStyle = dk; c.beginPath(); c.moveTo(.42, -.24); c.bezierCurveTo(.58, -.33, .78, -.20 + w, 1.02, .02 + w); c.bezierCurveTo(.88, -.02 + w, .66, -.08, .46, -.15); c.fill();
  const g = c.createLinearGradient(0, -.4, 0, .2); g.addColorStop(0, col); g.addColorStop(.55, col); g.addColorStop(1, dk); c.fillStyle = g;
  c.beginPath(); c.moveTo(-.24, -.29); c.bezierCurveTo(-.08, -.22, .10, -.24, .26, -.29); c.bezierCurveTo(.40, -.31, .49, -.20, .47, -.04); c.bezierCurveTo(.44, .10, .26, .06, .14, .09); c.bezierCurveTo(-.04, .16, -.22, .18, -.34, .12); c.bezierCurveTo(-.47, .04, -.48, -.06, -.52, -.16); c.bezierCurveTo(-.57, -.28, -.62, -.34, -.69, -.36); c.lineTo(-.76, -.60); c.bezierCurveTo(-.58, -.60, -.40, -.42, -.24, -.29); c.fill();
  c.fillStyle = col; c.beginPath(); c.moveTo(-.68, -.62); c.lineTo(-.79, -.60); c.lineTo(-.99, -.33); c.quadraticCurveTo(-1.02, -.25, -.93, -.25); c.lineTo(-.77, -.36); c.quadraticCurveTo(-.66, -.36, -.62, -.46); c.fill(); c.beginPath(); c.moveTo(-.76, -.60); c.lineTo(-.735, -.71); c.lineTo(-.69, -.60); c.fill();
  c.fillStyle = dk; c.beginPath(); c.moveTo(-.76, -.63); c.bezierCurveTo(-.60, -.72 + w, -.42, -.58 + w, -.20, -.36); c.lineTo(-.24, -.27); c.bezierCurveTo(-.40, -.38, -.52, -.50, -.76, -.56); c.fill();
  c.restore(); leg(.35, -.02, ph + .90, 1, 0); leg(-.29, .04, ph + .42, 0, 0); c.restore();
}
const hs = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
// herd: one loose bunch behind the gers, denser in the middle, two foals
const NH = 19, HORSE = Array.from({ length: NH }, (_, i) => ({ x: 21 * (.5 + .5 * Math.sign(hs(i, 1) - .5) * Math.pow(Math.abs(hs(i, 1) * 2 - 1), 1.3)) + 2 * hs(i, 5), z: 151 + 15 * hs(i, 2), k: i % 9 === 4 ? .68 : .88 + .22 * hs(i, 3), ph: hs(i, 4), c: Math.floor(hs(i, 7) * 7) }));
const SPEED = 17.6, DUR = 10; // m/s; the stride phase comes from the distance run, so contact always matches the ground speed
const herd = (i, R) => { const h = HORSE[i], x = 84 + h.x - R.t * SPEED + 1.1 * Math.sin(R.t * (.5 + .3 * h.ph) + i * 2.2); return { x, z: h.z, ph: (((h.ph - x / (STRIDE * 1.5 * h.k)) % 1) + 1) % 1, a: Math.min(1, R.t * 2, Math.max(0, (DUR - R.t) / 1.8 - h.ph * .25)) }; };
const GERS = [[-.202, .040], [-.083, .032], [-.284, .030]];

export default {
  id: 'mongolia', name: 'モンゴル草原', kind: 'hybrid', why: '積雲は実写の空がいちばん本物らしいので写真を使い、地形とゲルは立体計算で描いて焼き込み、距離情報を使って雲の影と風の波を実際の地面に沿って動かしている。',
  touch: true, slider: { name: '風', icon: 'wind', def: .5 }, assets: ['mongolia/sky.webp', 'mongolia/land.webp', 'mongolia/dep.webp', 'mongolia/turf.webp', 'mongolia/horse.webp', 'savanna/grass.webp', 'mongolia/lo.webp', 'mongolia/hi.webp'],
  credits: [
    { what: '積雲の空 (Rosendal Plains 2 HDRI, Greg Zaal)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/rosendal_plains_2' },
    { what: '草の質感 (Horn-Koppe Spring HDRI)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/horn-koppe_spring' },
    { what: '馬のシルエット (Equus ferus przewalskii, Andy Wilson)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/9f550f9e-b8df-43c4-9f00-396548507424' },
  ],
  post: { exposure: 1, bloom: .10, bloomThreshold: 1.05, vignette: .2 },
  async create(env) {
    const [sky, land, dep, turf, horse, grass] = await Promise.all([env.texture('mongolia/sky.webp', { repeat: true }), env.texture('mongolia/land.webp'), env.texture('mongolia/dep.webp', { srgb: false, mips: false }), env.texture('mongolia/turf.webp', { srgb: false, repeat: true }), env.texture('mongolia/horse.webp', { srgb: false }), env.texture('savanna/grass.webp')]);
    const depF = await env.bake({ frag: DEPF, w: 1920, h: 1080, uniforms: { tD: { value: dep } } });
    const hand = createBrush(), U = { tSky: { value: sky }, tLand: { value: land }, tDep: { value: depF }, tTurf: { value: turf }, tG: { value: grass }, ...hand.uniforms, uT: { value: 0 }, uL: { value: .5 } };
    const back = env.quad(COMP, U), front = env.quad(GRASS, U, { transparent: true }), D = Array.from({ length: 12 }, () => new THREE.Vector4()), dust = env.quad(DUST, { uD: { value: D }, uT: { value: 0 } }, { transparent: true });
    const C = critters(env, horse, 2, 1), hh = z => 1.45 / .56 / (z * KY);
    const mk = (i, z) => { const c = COATS[i % COATS.length]; return C.group({ parts: [{ cell: 0, joints: [NECK] }, { cell: 1, joints: [TAIL] }], breath: [.28, .5], x: -1, y: 0, h: hh(z), dark: c.map(v => v * .55), top: c.map(v => v * 1.9), rim: [.07, .065, .045], rimDir: [-.004, .014], fog: [.42, .50, .56], fogAmt: .10, grass: .035, seed: i * 2.3 + 1, order: -z }); };
    const gz = GRAZE.map((g, i) => { const o = mk(g[3], g[1]), [x, y] = at(g[0], g[1]); o.place(x, y, hh(g[1])); o.set('uFlip', !!g[2]); return o; });
    const FR = 24, gal = env.paint(192 * 6, 192 * 4, (c, w, h) => { for (let i = 0; i < FR; i++) { c.save(); c.translate((i % 6 + .5) * 192, (Math.floor(i / 6) + .52) * 192); c.scale(84, 84); gallop(c, i / FR); c.restore(); } }, { sprite: true });
    const shTex = env.paint(128, 48, (c, w, h) => { c.translate(64, 24); c.scale(1, .32); const g = c.createRadialGradient(0, 0, 4, 0, 0, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill(); }, { sprite: true });
    const run = HORSE.map((H, i) => { const c = COATS[H.c], l = (c[0] + c[1] + c[2]) / 3; return { i, z: H.z, s: env.sprite(gal, { frames: [6, 4], tint: c.map(v => (l * .22 + v * .78) * (1.25 + .5 * hs(i, 8)) + .012), fog: [.44, .45, .36], fogAmt: .13 }), g: env.sprite(shTex, { tint: [.030, .045, .014] }) }; }).sort((a, b) => b.z - a.z);
    const gers = env.quad(GERF, U, { transparent: true });
    // sheep and goats: tiny, painted, heads down
    const wool = env.paint(256, 128, (c, w, h) => { for (let k = 0; k < 2; k++) { c.save(); c.translate(k * 128, 0); c.fillStyle = '#2b2420'; for (const x of [38, 46, 78, 86]) c.fillRect(x, 74, 5, 30); const g = c.createLinearGradient(0, 30, 0, 90); g.addColorStop(0, k ? '#e9e2d2' : '#f1ebdd'); g.addColorStop(1, '#857b6b'); c.fillStyle = g; c.beginPath(); c.ellipse(64, 60, 34, 21, 0, 0, 7); c.fill(); for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(36 + i * 7, 46 + 5 * Math.sin(i * 2.2), 9, 0, 7); c.fill(); } c.fillStyle = k ? '#2a211c' : '#cfc4b0'; c.beginPath(); c.ellipse(103, k ? 74 : 86, 8, 13, k ? -.7 : -.25, 0, 7); c.fill(); c.restore(); } }, { sprite: true });
    const r = env.rng('flock'), flock = Array.from({ length: 46 }, (_, i) => { const a = i < 30 ? [20, 212] : [66, 262], z = a[1] + (r() - .5) * 46, x = a[0] + (r() + r() - 1) * 34, s = env.sprite(wool, { frames: [2, 1], tint: [1.25, 1.2, 1.1], fog: [.45, .53, .60], fogAmt: .08 }); return { s, x, z, k: r() * 9, f: r() < .24 ? 1 : 0, flip: r() < .5 }; }).filter(o => ![[-.202, .052], [-.083, .044], [-.284, .042], [.28, .034]].some(([q, w]) => Math.abs(o.x / o.z - q) < w && HZ - EYE / (o.z * KY) < (q > 0 ? .334 : .327))).sort((a, b) => b.z - a.z);
    return {
      update(f) {
        const t = f.t, k = f.reduced ? .45 : 1; U.uT.value = t * k; U.uL.value = f.level; for (const q of [back, front, gers]) { q.uniforms.uT.value = t * k; q.uniforms.uL.value = f.level; } dust.uniforms.uT.value = t; hand.update(t);
        for (const s of flock) { const [x, y] = at(s.x, s.z); s.s.set({ x, y: y + .30 * 1.7 / (s.z * KY), h: 1.7 / (s.z * KY), frame: s.f, flip: s.flip, alpha: 1 }); }
        gz.forEach((o, i) => { const up = Math.max(0, Math.sin(t * .09 + i * 2.1) - .72) * 3.4; o.parts[0].bend(0, -.62 + .62 * Math.min(1, up) + .04 * Math.sin(t * .7 + i)); o.parts[1].bend(0, .20 * Math.sin(t * 1.1 + i * 2) * (.5 + .5 * Math.sin(t * .31 + i)) - .12 * f.level); o.breathe(.003 * Math.sin(t * 1.1 + i)); });
        const R = f.rare; D.forEach(d => { d.w = 0; });
        for (const { s, g, i } of run) { if (!R) { s.set({ alpha: 0 }); g.set({ alpha: 0 }); continue; } const q = herd(i, R), H = HORSE[i], u = 1.5 * H.k / (q.z * KY), [x, y] = at(q.x, q.z), ph = q.ph; s.set({ x, y: y + u * .60, h: u * 192 / 84, alpha: q.a, frame: Math.floor(ph * FR) }); g.set({ x: x + u * .10, y: y - u * .01, h: u * .62, alpha: .62 * q.a }); }
        if (R) for (let k = 0; k < 12; k++) { const [x, y] = at(88 + k * 4.2 - R.t * SPEED, 158 - 5 * Math.sin(k * 2.3)); D[k].set(x, .0015 + y + .0007 * k, .0095 + .0013 * k, .62 * Math.pow(1 - k / 12, .7) * Math.min(1, R.t * 2, (DUR - R.t) / 1.8)); }
      },
      touch(p, f) { return hand.touch(p, f.t, p.y < HZ); },
      render(f, target) { back.render(target); for (const s of flock) s.s.render(target); if (f.rare) { for (const o of run) o.g.render(target); for (const o of run) o.s.render(target); dust.render(target); gers.render(target); } C.render(target); front.render(target); },
    };
  },
  audio(a) {
    const to = soft(a), wind = a.wind({ gain: .34, freq: 330, to }), grass = a.noise('pink', { to, gain: .10, type: 'bandpass', freq: 2300, q: .5 }); a.drift(wind, .14, 1.1); a.drift(grass, .06, 1.8);
    // skylark-like trills, far away
    a.every(9, 22, w => { const p = a.rng() * 1.6 - .8, f0 = 2700 + 700 * a.rng(), n = 6 + Math.floor(a.rng() * 8); for (let i = 0; i < n; i++) a.tone({ freq: f0 * (1 + .16 * a.rng()), glide: i % 2 ? 1.18 : .84, dur: .085, gain: .0042, attack: .02, pan: p, when: w + i * .105 }); });
    a.every(18, 46, w => { const p = a.rng() * 1.2 - .6, f0 = 420 + 90 * a.rng(); for (let i = 0; i < 5; i++) a.burst({ type: 'bandpass', freq: f0 * 2, q: 6, dur: .1, decay: .05, attack: .02, gain: .014, pan: p, when: w + i * .09 }); });
    return { touch: brushSound(a, 2500, .13), level(v) { wind.set(.27 + .38 * v); grass.set(.07 + .16 * v); }, rare() { const t0 = a.ctx.currentTime; for (let i = 0; i < 74; i++) { const q = i / 74, e = Math.sin(Math.PI * Math.min(1, q * 1.02)); a.burst({ to, type: 'lowpass', freq: 130 + 90 * a.rng(), q: .8, dur: .16, decay: .06, attack: .012, gain: .11 * e * (.6 + .6 * a.rng()), pan: .75 - 1.5 * q, when: t0 + .3 + q * 9 + (i % 3) * .035 }); } } };
  },
  rares: [{ kind: 'horses', dur: DUR, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; for (let i = 0; i < 2; i++) { const q = ((t * .012 + i * .5) % 1.4) - .2; fx.glow(q, .82 + .06 * i, .26, [20, 34, 40], .20); } const P = levelled(fx, 'mongolia', v, .5), { ctx: c, w, h } = fx;
    if (P) for (let i = 0, n = 44, y0 = .82; i < n; i++) { const q = i / n, y = y0 + (1 - y0) * q, k = Math.min(1, q * 5) * (1 - .75 * q), dx = k * w * (.0012 + .0062 * v) * (.6 * Math.sin(t * (1 + .9 * v) + q * 2) + .4 * Math.sin(t * 2.3 + q * 5) + .5 * v); c.drawImage(P, 0, y * P.height, P.width, (1 - y0) / n * P.height, dx - .006 * w, y * h, w * 1.012, (1 - y0) / n * h + .6); } // near grass leans and sways
    c.save(); c.globalCompositeOperation = 'soft-light'; for (let i = 0; i < 9; i++) { const r = (i * .618034) % 1, z = (i * .7548777) % 1, y = .64 + .30 * z, W = (.07 + .13 * z) * (1 + r), x = ((r + t * (.012 + .075 * v) * (.5 + z)) % (1 + 2 * W)) - W, g = c.createRadialGradient(0, 0, 0, 0, 0, 1), col = i % 3 === 2 ? '30,60,20' : '250,255,205', a = .06 + .74 * v; g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.5, `rgba(${col},${a * .5})`); g.addColorStop(1, `rgba(${col},0)`); c.save(); c.translate(x * w, y * h); c.rotate(-.06); c.scale(W * w, (.012 + .05 * z) * h); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); } c.restore(); // gusts run over the slope
    c.save(); c.lineCap = 'round'; for (let i = 0, n = Math.round(46 * Math.max(0, v - .15)); i < n; i++) { const r = (i * .618034) % 1, z = (i * .7548777) % 1, x = (r + t * (.03 + .16 * v) * (.5 + z)) % 1.1 - .05, y = .62 + .36 * z + .012 * Math.sin(t * 1.7 + i * 2.1); c.strokeStyle = `rgba(240,240,205,${.30 * Math.min(1, x * 12 + .6)})`; c.lineWidth = h * (.0008 + .0012 * z); c.beginPath(); c.moveTo(x * w, y * h); c.lineTo((x - (.002 + .008 * v) * (.4 + z)) * w, (y - .0016 * Math.sin(i)) * h); c.stroke(); } c.restore(); // seeds in the wind
    if (f.rare) { const R = f.rare; for (let i = 0; i < NH; i++) { const q = herd(i, R), [x, y] = at(q.x, q.z); if (GERS.some(([g, w]) => Math.abs(q.x / q.z - g) < w)) continue; fx.glow(x + .02, 1 - y - .003, .012, [190, 180, 140], .10); fx.sprite(c => gallop(c, q.ph, ['#54443a', '#6b5a4a', '#423a36', '#857763'][i % 4], '#352d29'), x, 1 - y - .008, .0135 * HORSE[i].k, 1); } }
  } },
};
