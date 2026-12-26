// Offline recipe: moonlit fir clearing. A second height field lays real snow volume on top of every bough.
import { cone, dome } from '../stream/plate/render.js';
import { HF } from './ground.js';
export default async function (x) {
  const { THREE, scene, tex, model, material, ft, orthoMap, shared, quad, rng, R } = x, r = rng('firs3');
  const sap = await model('snow/fir_sapling_medium'), big = await model('snow/fir_tree_01'); const al = await tex('snow/fir_sapling_medium/alpha.png'); al.flipY = false; al.needsUpdate = true;
  const sn = await tex('snow/snow_02/nor_gl.jpg');
  const snowSurf = `s.alb=vec3(.86,.89,.94); s.trans=.0; s.spec=.03; s.rough=.55; { vec2 q=vW.xz; vec3 a=texture2D(tNor,q*.55).xyz*2.-1., b=texture2D(tNor,q*vec2(-.19,.21)+.3).xyz*2.-1.; float fd=1./(1.+length(vW-uCam)*.05); s.n=normalize(g+vec3(a.x*.38+b.x*.3,0.,-(a.y*.38+b.y*.3))*fd); }`;
  // terrain
  const tg = new THREE.PlaneGeometry(1, 1, 1500, 1500), tm = material({ nor: sn, vdecl: HF, vmain: `{ vec2 u=position.xy+.5; float d=-3.+120.*pow(u.y,1.8); vec2 q=vec2((u.x-.5)*(26.+d*2.4),-d); p=vec4(q.x,ground(q),q.y,1.); float e=.05+d*.002; n=normalize(vec3(ground(q-vec2(e,0))-ground(q+vec2(e,0)),2.*e,ground(q-vec2(0,e))-ground(q+vec2(0,e)))); vU=q; }`, surf: 'if(uMode<.5||true){}' + snowSurf });
  tm.uniforms.uHasN.value = false; scene.add(new THREE.Mesh(tg, tm));
  // JS copy of the ground is awkward: read it back from the GPU
  const gt = ft(512, 512); quad(HF + 'void main(){ vec2 q=vec2((vUv.x-.5)*160.,-vUv.y*100.); gl_FragColor=vec4(ground(q)); }', {}, gt); const gd = new Float32Array(512 * 512 * 4); R.readRenderTargetPixels(gt, 0, 0, 512, 512, gd);
  const gy = (X, Z) => gd[(Math.max(0, Math.min(511, Math.round(-Z / 100 * 512 - .5))) * 512 + Math.max(0, Math.min(511, Math.round((X / 160 + .5) * 512 - .5)))) * 4];
  // trees: [species, variant, x, z, scale]
  const T = [['s', 0, -6.6, -14.5, 1.12], ['s', 1, -9.6, -12.4, .95], ['s', 2, -4.1, -19.5, .82], ['s', 1, -10.5, -19, 1.35], ['s', 0, -14, -23, 1.5], ['s', 2, -7.4, -26, 1.2], ['s', 0, 8.9, -17, 1.05], ['s', 2, 6.7, -21.5, .9], ['s', 1, 11.8, -21, 1.35], ['s', 0, 14.6, -27, 1.55], ['s', 2, 10.2, -29, 1.3], ['s', 2, -2.2, -33, .85], ['s', 1, 4.4, -36, .9]];
  for (let i = 0; i < 74; i++) { const d = 32 + 58 * Math.pow(r(), .9), sd = r() < .52 ? -1 : 1, gap = 3.5 + d * .10, X = sd * (gap + r() * (d * .85 - gap + 6)) + 1.5; T.push(['s', r() * 3 | 0, X, -d, .95 + r() * 1.0]); }
  for (let i = 0; i < 90; i++) { const d = 72 + 34 * r(), X = (r() - .5) * d * 1.7; T.push(['s', r() * 3 | 0, X, -d, .62 + r() * .75]); }
  for (let i = 0; i < 9; i++) { const d = 40 + 45 * r(), sd = i % 2 ? 1 : -1; T.push(['b', r() * 2 | 0, sd * (9 + d * .16 + r() * d * .4), -d, .95 + r() * .35]); }
  const use = {}; for (const t of T) (use[t[0] + t[1]] ??= []).push(t); const top = [];
  const frost = `{ float e=topH(vW.xz)-vW.y; float ex=smoothstep(.42,.0,e+.12*vnoise(vW*9.)); if(abs(vW.x)>33.||abs(vW.z+34.)>33.) ex=smoothstep(.25,.75,vnoise(vW*vec3(2.,3.,2.))+.35*vNw.y); s.alb=mix(s.alb*vec3(.62,.72,.70),vec3(.84,.88,.94),ex*.72*smoothstep(-.6,.3,vNw.y+.3)); }`;
  for (const [k, list] of Object.entries(use)) { const src = (k[0] === 's' ? sap : big)[+k[1]]; for (const P of src.parts) { const tw = /twig/.test(P.name); const m = material({ map: P.map, nor: P.nor, alpha: tw ? al : null, trans: tw ? .45 : 0, surf: `if(uMode>.5)${frost}` });
      const im = new THREE.InstancedMesh(P.geometry, m, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach((t, i) => { const s = t[4]; e.set((r() - .5) * .05, (t[2] * 7.3 + t[3] * 3.1) % 6.28, (r() - .5) * .05); q.setFromEuler(e); M.compose(new THREE.Vector3(t[2], gy(t[2], t[3]) - (1.25 + .25 * Math.sin(i * 9)) * s, t[3]), q, new THREE.Vector3(s, s * 1.06, s)); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; scene.add(im); top.push(im); } }
  // top-down height map -> closed, blurred -> snow blanket
  const S = 6144, E = 34, C = new THREE.Vector3(0, 0, -34); const { t, M } = orthoMap(C, new THREE.Vector3(0, 1, 0), E, 40, S); let a = t, b = ft(S, S);
  const px = 1 / S; const mor = (op, rad, dst, src) => quad(`uniform sampler2D t; void main(){ float m=texture2D(t,vUv).g; for(int j=-${rad};j<=${rad};j++)for(int i=-${rad};i<=${rad};i++){ vec2 o=vec2(i,j); if(dot(o,o)<=${(rad * rad + .5).toFixed(1)}) m=${op}(m,texture2D(t,vUv+o*${px}).g); } gl_FragColor=vec4(m); }`, { t: { value: src.texture } }, dst);
  mor('max', 7, b, a); mor('min', 5, a, b); quad(`uniform sampler2D t; void main(){ float m=0.,w=0.,c=texture2D(t,vUv).r; for(int j=-5;j<=5;j++)for(int i=-5;i<=5;i++){ float v=texture2D(t,vUv+vec2(i,j)*${px}).r,k=exp(-float(i*i+j*j)/13.)*exp(-abs(v-c)*3.5); m+=v*k; w+=k; } gl_FragColor=vec4(m/w); }`, { t: { value: a.texture } }, b);
  shared.tTop.value = b.texture; shared.uTopM.value.copy(M);
  const GN = 2700, bg = new THREE.PlaneGeometry(1, 1, GN, GN);
  const bm = material({ nor: sn, vdecl: HF + `uniform sampler2D tT; varying float vG; float hh(vec2 q){ vec2 u=vec2(q.x/${E * 2}.+.5,(-(q.y+34.))/${E * 2}.+.5); return texture2D(tT,u).r; }`, decl: 'varying float vG;', uniforms: { tT: { value: b.texture } },
    vmain: `{ vec2 q=vec2(position.x*${E * 1.98},-34.-position.y*${E * 1.98}); float e=.03,h=hh(q),gr=ground(q); float hx=hh(q+vec2(e,0))-hh(q-vec2(e,0)),hz=hh(q+vec2(0,e))-hh(q-vec2(0,e)); vec2 gd=vec2(hx,hz)/(2.*e); float sl=length(gd); vG=(h-gr<.22?9.:0.)+sl; float th=(.06+.10*vnoise(q*3.1)+.05*vnoise(q*9.))*smoothstep(2.6,.5,sl); p=vec4(q.x,h+th,q.y,1.); n=normalize(vec3(-gd.x*.7,1.,-gd.y*.7)); vU=q; }`,
    surf: `if(vG>1.7+1.1*vnoise(vW.xz*14.)) discard; ` + snowSurf + ` s.trans=.18;` }); bm.uniforms.uHasN.value = false; scene.add(new THREE.Mesh(bg, bm));
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(.5 / 1.3) * 180 / Math.PI, 16 / 9, .3, 400); camera.position.set(0, 1.75, 0); camera.lookAt(0, 1.75, -10);
  const az = .27, el = .44, moon = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return { camera, shift: -.10, center: new THREE.Vector3(0, 6, -40), extent: 46, depth: 90, // horizon at v .40
    lights: n => ({ moon: cone(moon, .012, Math.round(n * .3), [3.1, 3.1, 3.1], .3), sky: [...dome(n, d => { const u = d.y, g = Math.max(0, d.dot(moon)); const k = .55 + .45 * u + .9 * Math.pow(g, 6); return [k, k, k]; }), { d: new THREE.Vector3(0, -1, 0), c: [.55, .55, .55], shadow: false }] }) };
}
