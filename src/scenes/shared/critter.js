// Animals as softly bending cut-outs: an atlas cell on a fine grid, bent by a few joints in the vertex shader.
// joint: {p:[x,y] pivot, d:[dx,dy] direction the limb points, s: softness, b:[x0,y0,x1,y1] region} in cell uv (y up).
// Joints run in list order around rest pivots, so list them from the far end inward (hoof, knee, hip). Parts that swing past other limbs (tail, trunk) are cells of their own: see group().
import * as THREE from 'three';
const MAXJ = 8;
const VERT = `precision highp float; in vec3 position; in vec2 uv; uniform vec4 uPlace,uCell; uniform vec4 uJA[${MAXJ}]; uniform vec4 uJB[${MAXJ}]; uniform vec2 uJC[${MAXJ}]; uniform int uNJ; uniform bool uFlip; uniform vec3 uShear,uBr; out vec2 vS; out vec2 vL; out vec2 vP;
void main(){ vec2 p=uv, o=uv; for(int i=0;i<uNJ;i++){ vec4 A=uJA[i],B=uJB[i]; float w=smoothstep(0.,uJC[i].x,dot(o-A.xy,A.zw)); vec2 e=vec2(.035); vec2 m=smoothstep(B.xy-e,B.xy+e*.2,o)*smoothstep(B.zw+e,B.zw-e*.2,o); w*=m.x*m.y;
  float a=uJC[i].y*w,c=cos(a),s=sin(a); vec2 q=p-A.xy; p=A.xy+vec2(c*q.x-s*q.y,s*q.x+c*q.y); }
  p.y+=uBr.z*smoothstep(uBr.x,uBr.y,o.y); vL=p; vS=(uCell.xy+o)*uCell.zw; vec2 q=p; if(uFlip) q.x=1.-q.x; q-=vec2(.5,.025); q=mix(q,vec2(q.x+uShear.x*q.y,uShear.y*q.y),uShear.z); vec2 P=uPlace.xy+q*vec2(9./16.,1.)*uPlace.z; vP=P; gl_Position=vec4(P*2.-1.,0.,1.); }`;
const FRAG = `uniform sampler2D tMap,tDepth; uniform float uDepth,uShadow,uRimTop; uniform vec4 uPlace; uniform vec3 uDark,uTop,uRim,uFog; uniform float uFogAmt,uGrass,uAlpha,uSeed; uniform vec2 uRimDir; uniform bool uFlip; in vec2 vS; in vec2 vL; in vec2 vP; out vec4 fragColor;
void main(){ vec4 t=texture(tMap,vS); float a=t.a; if(a<.01) discard; vec2 d=uRimDir; if(uFlip) d.x=-d.x; float a2=texture(tMap,vS+d).a;
  float x=vP.x*uPlace.w; float g=uGrass*(.55+.9*vnoise(vec2(x*230.,uSeed))*vnoise(vec2(x*61.,uSeed+3.))+.35*hash11(floor(x*900.)+uSeed));
  a*=smoothstep(g-.02,g+.015,vL.y); vec3 c=mix(uDark,uTop,smoothstep(.1,.9,vL.y)*.6+.25*fbm(vL*9.+uSeed,3)); float rk=smoothstep(uRimTop+.06,uRimTop-.06,vL.y); c=c*(.75+t.rgb*3.)+rk*uRim*(1.-a2)*a2*1.6+rk*uRim*(1.-a2)*.5; c=mix(c,uFog,uFogAmt); a*=uAlpha; if(uDepth>0.) a*=smoothstep(uDepth*.80,uDepth*.86,texture(tDepth,vP).r); if(uShadow>0.){ fragColor=vec4(uDark*a*uShadow,a*uShadow*(1.-.55*vL.y)); return; } fragColor=vec4(c*a,a); }`;
export function critters(env, tex, cols, rows) {
  const geo = new THREE.PlaneGeometry(1, 1, 36, 36), scene = new THREE.Scene(), cam = new THREE.Camera(), list = []; scene.matrixAutoUpdate = false;
  return {
    scene, list,
    add({ cell, joints = [], x, y, h, flip = false, dark = [.02, .014, .012], top = [.03, .02, .018], rim = [.6, .2, .06], rimDir = [.003, .004], fog = [0, 0, 0], fogAmt = 0, grass = .08, seed = 1, order = 0, shear = null, depthTex = null, depth = 0, shadow = 0, rimTop = 9, breath = null }) {
      const V = THREE.Vector4, pad = (f, z) => Array.from({ length: MAXJ }, (_, i) => joints[i] ? f(joints[i]) : z());
      const u = {
        tMap: { value: tex }, uPlace: { value: new V(x, y, h, 1) }, uCell: { value: new V(cell % cols, rows - 1 - Math.floor(cell / cols), 1 / cols, 1 / rows) }, uNJ: { value: joints.length }, uFlip: { value: flip },
        uJA: { value: pad(j => { const l = Math.hypot(...j.d); return new V(j.p[0], j.p[1], j.d[0] / l, j.d[1] / l); }, () => new V()) }, uJB: { value: pad(j => new V(...(j.b || [-.2, -.2, 1.2, 1.2])), () => new V()) }, uJC: { value: pad(j => new THREE.Vector2(j.s || .1, 0), () => new THREE.Vector2(1, 0)) },
        uDark: { value: new THREE.Color().setRGB(...dark) }, uTop: { value: new THREE.Color().setRGB(...top) }, uRim: { value: new THREE.Color().setRGB(...rim) }, uFog: { value: new THREE.Color().setRGB(...fog) }, uFogAmt: { value: fogAmt }, uRimDir: { value: new THREE.Vector2(...rimDir) },
        uGrass: { value: grass }, uAlpha: { value: 1 }, uSeed: { value: seed }, uBr: { value: new THREE.Vector3(...(breath || [0, 1]), 0) }, uShear: { value: new THREE.Vector3(...(shear || [0, 0]), shear ? 1 : 0) }, tDepth: { value: depthTex }, uDepth: { value: depth }, uRimTop: { value: rimTop }, uShadow: { value: shadow },
      };
      const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: 'precision highp float; precision highp int;\n' + env.glsl + FRAG, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
      m.frustumCulled = false; m.renderOrder = order; scene.add(m);
      const o = { u, mesh: m, bend(i, a) { u.uJC.value[i].y = a; }, place(X, Y, H) { u.uPlace.value.set(X, Y, H, 1); }, color(n, c) { u[n].value.setRGB(...c); } };
      list.push(o); return o;
    },
    // one animal from several cells sharing placement, light and breath; parts[0] is the body, the others go behind it
    group({ parts, ...common }) {
      const P = parts.map((q, i) => this.add({ ...common, ...q, order: (common.order || 0) - (i ? .01 * i : 0) }));
      return { parts: P, body: P[0], place(...a) { for (const o of P) o.place(...a); }, color(n, c) { for (const o of P) o.color(n, c); }, set(n, v) { for (const o of P) o.u[n].value = v; }, breathe(v) { for (const o of P) o.u.uBr.value.z = v; } };
    },
    render(target) { env.renderer.setRenderTarget(target); env.renderer.render(scene, cam); },
  };
}
