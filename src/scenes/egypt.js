// Giza-like pyramids at dusk. Land = our own offline ray-march (exact planes, dunes, penumbra) stored as sun light / sky light / distance, relit here.
import { levelled } from './shared/levels.js';
import { critters } from './shared/critter.js';
import { soft } from './shared/soft.js';
const HZ = .36, SX = .205, SY = .475;
const RIP = `float crest(float x){ float a=mix(.111,.185,sat(x/.21)); a=mix(a,.2215,smoothstep(.19,.33,x)); a=mix(a,.2365,smoothstep(.31,.45,x)); a=mix(a,.2465,smoothstep(.44,.66,x)); a=mix(a,.2735,smoothstep(.62,.82,x)); return a; }
// wind ripples on the near slope: a wave train whose phase carries the dislocations of a complex noise, which is what makes real ripples fork
float rip(vec2 uv){ float cy=crest(uv.x), v=cy+.075-uv.y; vec2 g=vec2((uv.x-.5)*1.78/v,1./v); vec2 q=vec2(g.x+.32*g.y,g.y); q+=vec2(.5,.35)*vec2(fbm(q*.30,3),fbm(q*.30+9.,3));
  float n1=snoise(q*vec2(1.05,1.5)+3.), n2=snoise(q*vec2(1.05,1.5)+41.); float base=q.y*19.+q.x*4.6+3.4*snoise(q*.55+17.)+1.1*snoise(q*1.9+2.); float ph=base+atan(n1,n2);
  float s=sin(ph), c=cos(ph); float sl=c+.42*cos(2.*ph+.9); float amp=(.62+.55*snoise(q*.8+5.))*smoothstep(0.,.35,length(vec2(n1,n2))); return sl*amp*.7; }
void main(){ float a=0.; for(int j=0;j<4;j++)for(int i=0;i<4;i++) a+=rip(vUv+(vec2(float(i),float(j))-1.5)*.25/vec2(1920.,1080.)); fragColor=vec4(.5+.5*clamp(a/16.,-1.,1.),0.,0.,1.); }`;
const COMP = `const float HZ=${HZ}; const vec2 SUN=vec2(${SX},${SY}); uniform float uT,uL; uniform sampler2D tSun,tSky,tDep,tRip;
vec3 skyAt(vec2 uv,float dust){ vec2 p=vec2((uv.x-SUN.x)*16./9.,uv.y-SUN.y); float h=sat((uv.y-HZ)/(1.-HZ)), d=length(p*vec2(.75,1.));
  vec3 c=mix(vec3(.80,.40,.17),vec3(.74,.43,.27),smoothstep(0.,.18,h)); c=mix(c,vec3(.46,.33,.32),smoothstep(.13,.45,h)); c=mix(c,vec3(.165,.195,.30),smoothstep(.36,1.,h));
  c=mix(c,vec3(.70,.37,.18)*(1.-.35*h),dust*.72*(1.-.45*h)); c*=mix(.70,1.,exp(-abs(p.x)*.75));
  c+=vec3(1.,.47,.15)*(.60*exp(-d*6.5)+.34*exp(-d*2.4)); return c; }
float crest(float x){ float a=mix(.111,.185,sat(x/.21)); a=mix(a,.2215,smoothstep(.19,.33,x)); a=mix(a,.2365,smoothstep(.31,.45,x)); a=mix(a,.2465,smoothstep(.44,.66,x)); a=mix(a,.2735,smoothstep(.62,.82,x)); return a; }
void main(){ vec2 uv=vUv; vec2 p=vec2((uv.x-SUN.x)*16./9.,uv.y-SUN.y); float r=length(p), R=.058, h=uv.y-HZ; float dust=mix(.03,.78,uL*uL*.55+uL*.45);
  vec3 c=skyAt(uv,dust);
  // brushed cirrus, thinning out as the dust rises
  vec2 q=vec2(uv.x*1.5+h*1.1,h*4.6-uv.x*.9); float cm=0.; if(h>.06){ vec2 w=vec2(fbm(q*.9+uT*.0011,3),fbm(q*.9+7.,3)); float ci=fbm(q*vec2(1.2,2.3)+w*.9+vec2(-uT*.0021,3.),5); cm=smoothstep(.02,.62,ci)*smoothstep(.06,.24,h)*(1.-.75*dust); }
  c=mix(c,vec3(1.02,.52,.30)*(.42+.75*exp(-r*1.5)),cm*.62);
  float lo=0.; if(h>.015&&h<.2) lo=smoothstep(.05,.45,fbm(vec2(uv.x*1.6-uT*.0013,h*26.)+4.,4))*smoothstep(.015,.05,h)*smoothstep(.2,.08,h); c=mix(c,c*vec3(.80,.66,.66),lo*.55*(1.-.5*dust));
  float disc=smoothstep(R+.0012,R-.0012,r); vec3 sc=mix(vec3(3.2,.85,.13),vec3(7.,2.9,.75),smoothstep(-R,R,p.y))*mix(1.12,.42,dust)*(1.-.2*sat(r/R)*sat(r/R)); c=mix(c,sc*(1.-.3*lo),disc);
  vec4 A=texture(tSky,uv); float s=texture(tSun,uv).r, dc=texture(tDep,uv).r, yc0=crest(uv.x);
  if(abs(uv.y-yc0)<.012){ vec2 tg=vec2(1.,(crest(uv.x+.004)-crest(uv.x-.004))/.008)*min(.0016,min(uv.x,1.-uv.x)*.24); for(int i=1;i<5;i++){ vec2 o=tg*float(i); A+=texture(tSky,uv+o)+texture(tSky,uv-o); s+=texture(tSun,uv+o).r+texture(tSun,uv-o).r; dc+=texture(tDep,uv+o).r+texture(tDep,uv-o).r; } A/=9.; s/=9.; dc/=9.; }
  s/=.9; float a=A.a, k=A.r/.6; dc=min(dc,.93); float dist=-log(1.-dc)*900.;
  float stone=smoothstep(520.,600.,dist)*smoothstep(HZ-.012,HZ+.004,uv.y); vec3 alb=mix(vec3(.66,.41,.225),vec3(.60,.44,.285),stone);
  vec3 sunC=vec3(3.1,1.42,.55)*mix(1.12,.50,dust), amb=mix(vec3(.235,.225,.32),vec3(.44,.27,.175),.25+dust*.62)*mix(.92,1.05,dust);
  // sand creeping over the ground, seen in perspective
  float dep=max(HZ-uv.y,.002); vec2 g=vec2((uv.x-.5)/dep,1./dep); float cr=0.; if(dep>.0021){ float str=fbm(vec2(g.x*.55-uT*1.15,g.y*1.7+.25*snoise(vec2(g.x*.4-uT*.5,g.y*.8))),4); cr=smoothstep(.02,.55,str)*(1.-stone)*smoothstep(0.,.05,dep)*uL; }
  float nd=smoothstep(.0,-.012,uv.y-yc0)*(1.-stone); float rp=(texture(tRip,uv).r*2.-1.)*nd;
  // raking light: faces toward the sun catch it, lee sides fall into blue shade
  float gz=0.; if(nd>0.) gz=(.35+.65*fbm(vec2(uv.x*2.3+3.,uv.y*7.),3)+.5)*nd; s=max(s*(1.+.75*rp),0.)+max(rp,0.)*.105*gz; k*=1.+.40*rp;
  vec3 land=alb*(s*sunC*(1.+.3*stone)+k*amb*(1.-.12*stone)); land+=alb*(sunC*(.05+.38*min(s,.6))+amb*.22)*cr;
  // air between: dust lit by the low sun
  vec3 air=skyAt(vec2(uv.x,HZ+.02),dust); float hz=1.-exp(-dist*mix(.00016,.00135,dust)); float roll=0.; if(a>0.) roll=fbm(vec2(uv.x*3.2-uT*.021,(uv.y-HZ)*13.),4); hz=sat(hz*(1.+roll*.7*uL*smoothstep(60.,500.,dist))); hz=max(hz,smoothstep(1250.,1500.,dist)); land=mix(land,air*mix(.92,.86,dust),hz);
  // crest lip, one grain layer thick, catching the sun
  if(abs(uv.y-yc0)<.02){ float up0=(texture(tDep,uv+vec2(0.,.0014)).r+texture(tDep,uv+vec2(0.,.0024)).r+texture(tDep,uv+vec2(0.,.0034)).r)/3., lip=smoothstep(.0,.09,min(up0,.93)-dc)*smoothstep(.02,.0,abs(uv.y-yc0))*(1.-stone); land+=sunC*alb*lip*.20*(.6+.8*vnoise(vec2(uv.x*22.,3.))); }
  c=mix(c,land,a);
  // spindrift blown off the crest
  float yc=crest(uv.x)+.001, up=uv.y-yc; if(up>-.003&&up<.2){ float n=fbm(vec2(uv.x*13.-uT*.62,up*70.+uT*.10-uv.x*4.),4), n2=vnoise(vec2(uv.x*7.-uT*.33,uT*.21)); float pl=smoothstep(-.12,.55,n)*exp(-max(up,0.)/(.004+.022*n2*uL))*smoothstep(-.003,.001,up)*smoothstep(.12,.7,n2);
  float sn=smoothstep(.05,.6,fbm(vec2(uv.x*34.-uT*1.5,up*330.+uv.x*9.),3))*exp(-max(up,0.)/.0055)*smoothstep(-.001,.001,up)*smoothstep(.25,.75,n2); c+=air*(pl*.62*smoothstep(.02,1.,uL)+sn*.42*smoothstep(.0,.5,uL)); }
  // slow veils in front of the pyramids
  float v=fbm(vec2(uv.x*2.1-uT*.030,uv.y*5.5+uT*.004),4); c=mix(c,air*.95,sat(smoothstep(-.05,.62,v)*exp(-abs(uv.y-.37)*8.)*.62*uL*uL));
  fragColor=vec4(c,1.); }`;
// one camel = far legs, body, near legs. Pacing gait: both legs of a side swing together, as real camels do.
// Joints: hoof, knee, hip. Two-bone IK puts the ankle on a point fixed to the ground for the whole stance, so feet neither slide nor bend.
const LEG = { H: { hip: [.195, .52], knee: [.115, .25], ank: [.150, .075], mid: .165 }, F: { hip: [.60, .52], knee: [.518, .25], ank: [.503, .075], mid: .560 } };
const JO = L => [{ p: L.ank, d: [0, -1], s: .035 }, { p: L.knee, d: [L.ank[0] - L.knee[0], L.ank[1] - L.knee[1]], s: .045 }, { p: L.hip, d: [L.knee[0] - L.hip[0], L.knee[1] - L.hip[1]], s: .06 }], HIND = JO(LEG.H), FORE = JO(LEG.F);
const N = 5, H = .064, BODY = [1, 0, 2, 0, 1], DUTY = .62, STEP = .50, SLOPE = .022 / .45 * 9 / 16; // stride length and ground slope in cell units
for (const L of Object.values(LEG)) { const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), g = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]); L.l1 = d(L.hip, L.knee); L.l2 = d(L.knee, L.ank); L.a1 = g(L.hip, L.knee); L.a2 = g(L.knee, L.ank); L.bend = L === LEG.H ? 1 : -1; } // hock points back, fore knee points forward
// ph = cycle 0..1, down = how far the hip has sunk. Returns [ankle, knee, hip] angles.
const leg = (L, ph, down) => {
  ph -= Math.floor(ph); const T = STEP * DUTY; let x, y = 0, pitch = 0;
  if (ph < DUTY) { x = T * (.5 - ph / DUTY); const e = Math.max(0, (ph / DUTY - .80) / .2); pitch = -.42 * e * e; y = .020 * e * e; }
  else { const q = (ph - DUTY) / (1 - DUTY), e = q * q * (3 - 2 * q); x = T * (e - .5); y = .020 * (1 - q) * (1 - q) + .060 * Math.sin(Math.PI * q); pitch = -.42 * (1 - q) * Math.cos(q * 1.2) - .25 * Math.sin(Math.PI * q); }
  const fx = L.mid + x - L.hip[0], fy = L.ank[1] + x * SLOPE + y + down - L.hip[1], d = Math.min(Math.hypot(fx, fy), (L.l1 + L.l2) * .9995), base = Math.atan2(fy, fx), c = Math.acos(Math.max(-1, Math.min(1, (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d))));
  const t1 = base - L.bend * c, kx = L.l1 * Math.cos(t1), ky = L.l1 * Math.sin(t1), t2 = Math.atan2(d * Math.sin(base) - ky, d * Math.cos(base) - kx), a = t1 - L.a1, w = t2 - L.a2; return [pitch - w, w - a, a];
};
const track = (i, R) => { const x = .455 + .148 * R.p + .05 * (R.seed - .5) - i * .0475 + .2; return { x, y: .2635 + .022 * (x - .35) / .45 }; };

export default {
  id: 'egypt', name: 'エジプト砂漠', kind: 'hybrid', why: 'ピラミッドと砂丘は立体の光と影が命なので3D計算で正確に描いて焼き込み、毎秒の描画では光・砂・空気だけを動かして車載でも軽くした。',
  slider: { name: '風と砂ぼこり', icon: 'wind', def: .4 }, assets: ['egypt/sun.webp', 'egypt/sky.webp', 'egypt/dep.webp', 'egypt/camel.webp', 'egypt/lo.webp', 'egypt/hi.webp'],
  credits: [{ what: 'ラクダのシルエット (Camelus dromedarius, Katy Lawler)', source: 'PhyloPic', license: 'CC0 1.0', url: 'https://www.phylopic.org/images/93c5e5b0-6606-4e10-97e8-699156c57042' }],
  post: { exposure: 1, bloom: .32, bloomThreshold: 1.05, vignette: .28 },
  async create(env) {
    const [sun, sky, dep, cam] = await Promise.all([env.texture('egypt/sun.webp'), env.texture('egypt/sky.webp'), env.texture('egypt/dep.webp', { srgb: false }), env.texture('egypt/camel.webp', { srgb: false })]);
    const rip = await env.bake({ frag: RIP, w: 1920, h: 1080, type: 'byte' });
    const back = env.quad(COMP, { tRip: { value: rip }, tSun: { value: sun }, tSky: { value: sky }, tDep: { value: dep }, uT: { value: 0 }, uL: { value: .5 } });
    const C = critters(env, cam, 3, 2), herd = [], base = { x: -1, y: 0, h: H, grass: 0, rimDir: [-.006, .008], depthTex: dep, depth: .092 };
    for (let i = 0; i < N; i++) {
      const part = (cell, joints, far, o) => ({ m: C.add({ ...base, cell, joints, rimTop: cell > 2 ? .33 : 9, seed: i, order: 10 - i + o, dark: far ? [.03, .018, .013] : [.05, .028, .018], top: [.10, .055, .032], rim: far ? [.05, .02, .01] : [.42, .17, .06] }), s: C.add({ ...base, cell, joints, seed: i, order: -50, shear: [2.6, -.34], dark: [.10, .055, .045], shadow: .8 }) });
      const neck = [{ p: [.70, .50], d: [.7, .5], s: .25 }];
      herd.push({ farH: part(3, HIND, true, 0), farF: part(4, FORE, true, .1), body: part(BODY[i], neck, false, .2), nearH: part(3, HIND, false, .3), nearF: part(4, FORE, false, .4) });
    }
    return {
      update(f) {
        const u = back.uniforms; u.uT.value = f.t; u.uL.value = f.level; const R = f.rare; if (!R) return; const al = Math.min(1, R.p * 5, (1 - R.p) * 5), S = al * al * (3 - 2 * al), D = .03 + .75 * (f.level * f.level * .55 + f.level * .45);
        herd.forEach((c, i) => {
          const q = track(i, R), sc = 1 + .05 * Math.sin(i * 5.1), h = H * sc, ph = (q.x - track(i, { p: 0, seed: R.seed }).x) / (h * 9 / 16) / STEP + i * .37, sink = .022 + .005 * Math.cos(ph * 12.566);
          // far and near side half a cycle apart, fore leg just behind the hind leg of its side
          const pts = [[c.farH, leg(LEG.H, ph + .5, sink), 1], [c.farF, leg(LEG.F, ph + .42, sink), 1], [c.nearH, leg(LEG.H, ph, sink), 0], [c.nearF, leg(LEG.F, ph - .08, sink), 0]];
          const put = (o, dx) => { for (const m of [o.m, o.s]) m.place(q.x + dx * H, q.y - sink * h, h); o.m.u.uAlpha.value = S; o.s.u.uAlpha.value = S * (1 - .75 * D); o.m.color('uFog', [.72, .38, .18]); o.m.u.uFogAmt.value = -.0 + .32 * D; };
          for (const [o, l, far] of pts) { put(o, far ? .012 : 0); for (const m of [o.m, o.s]) l.forEach((a, j) => m.bend(j, a)); }
          put(c.body, 0); for (const m of [c.body.m, c.body.s]) m.bend(0, .05 * Math.sin(ph * 12.566 + 1));
        });
      },
      render(f, target) { back.render(target); if (f.rare) C.render(target); },
    };
  },
  audio(a) {
    const to = soft(a), low = a.wind({ gain: .34, freq: 240, to }), hi = a.noise('white', { gain: .012, type: 'bandpass', freq: 5200, q: .6 }), mid = a.noise('pink', { to, gain: .07, type: 'bandpass', freq: 900, q: .8 });
    a.drift(low, .12, 1); a.drift(hi, .007, 2); a.drift(mid, .04, 1.3);
    a.every(7, 16, w => a.burst({ to, type: 'bandpass', freq: 480 + a.rng() * 300, q: 1.6, dur: 6, attack: 2.4, decay: 1.6, gain: .06, pan: a.rng() * 1.4 - .7, when: w }));
    return { level(v) { low.set(.30 + .40 * v); hi.set(.004 + .024 * v); mid.set(.05 + .11 * v); }, rare() { for (let i = 0; i < 9; i++) a.tone({ freq: 1480 + 210 * (i % 3), dur: 1.1, gain: .006, attack: .006, pan: .1 + .06 * i, when: a.ctx.currentTime + 1 + i * .98 + a.rng() * .12 }); } };
  },
  rares: [{ kind: 'caravan', dur: 10, weight: 1 }],
  fallback: { draw(fx, f) {
    levelled(fx, 'egypt', f.level, .4);
    const v = f.level; fx.glow(SX, 1 - SY, .45, [255, 170, 90], .22 - .12 * v); fx.mist(.62, .22, [226, 160, 104], .5 * v); fx.mist(.8, .12, [232, 170, 112], .28 * v); fx.dust(4 + 10 * v, [255, 205, 150], .14);
    if (f.rare) { const R = f.rare, al = Math.min(1, R.p * 5, (1 - R.p) * 5); for (let i = 0; i < N; i++) { const q = track(i, R), k = (q.x - track(i, { p: 0, seed: R.seed }).x) / (H * 9 / 16) / STEP + i * .37; fx.sprite(c => camel2d(c, k, i), q.x, 1 - q.y - H / 2, H, al); } }
  } },
};
function camel2d(c, k, i) { // simple version for the no-WebGL mode, unit = height, origin centre
  c.strokeStyle = c.fillStyle = '#4a2c1e'; c.lineCap = 'round'; c.lineWidth = .045;
  for (const [x, o, b] of [[-.27, .5, -.03], [.11, .42, .03], [-.25, 0, -.03], [.09, .92, .03]]) { let q = k + o; q -= Math.floor(q); const T = STEP * DUTY, w = Math.max(0, (q - DUTY) / (1 - DUTY)), s = q < DUTY ? T * (.5 - q / DUTY) : T * (w * w * (3 - 2 * w) - .5), u = .06 * Math.sin(Math.PI * w); c.beginPath(); c.moveTo(x, .02); c.lineTo(x + s * .45 + b, .25 - u * .5); c.lineTo(x + s, .47 - u); c.stroke(); }
  c.beginPath(); c.moveTo(-.36, .02); c.quadraticCurveTo(-.34, -.13, -.2, -.17); c.quadraticCurveTo(-.09, -.42, .02, -.18); c.quadraticCurveTo(.18, -.18, .24, -.06); c.quadraticCurveTo(.31, -.04, .33, -.2); c.quadraticCurveTo(.35, -.25, .47, -.21); c.quadraticCurveTo(.47, -.15, .4, -.15); c.quadraticCurveTo(.36, .08, .15, .08); c.quadraticCurveTo(-.05, .15, -.36, .06); c.closePath(); c.fill();
  if (i % 2 === 0) { c.fillStyle = '#7a6a5c'; c.beginPath(); c.ellipse(-.05, -.36, .07, .14, .1, 0, 6.3); c.fill(); }
}
