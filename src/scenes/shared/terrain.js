// Shared by fjord, alps, provence, bali: elevation data loader, tileable noise and GLSL blocks.
import * as THREE from 'three';

// 16 bit heights: predictor residuals, low bytes then high bytes, raw deflate.
// Texture: r+g = height in metres (split so that half floats keep centimetres), b = slope, a = convexity (ridge > 0 > gully).
export async function loadDEM(env, name, { nx, nz, q = .5, base = -30, cell }) {
  const buf = await env.buffer(name);
  const raw = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  await env.breathe();
  const n = nx * nz, v = new Int32Array(n), h = new Float32Array(n);
  for (let j = 0, k = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++, k++) { const z = raw[k] | raw[k + n] << 8, r = z & 1 ? -(z + 1) / 2 : z / 2; v[k] = r + (i ? v[k - 1] : 0) + (j ? v[k - nx] : 0) - (i && j ? v[k - nx - 1] : 0); h[k] = v[k] * q + base; }
    if (j % 200 === 199) await env.breathe();
  }
  const R = 6, blur = new Float32Array(n), tmp = new Float32Array(n);
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { let s = 0; for (let d = -R; d <= R; d += 2) s += h[j * nx + Math.max(0, Math.min(nx - 1, i + d))]; tmp[j * nx + i] = s / 7; } if (j % 200 === 199) await env.breathe(); }
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { let s = 0; for (let d = -R; d <= R; d += 2) s += tmp[Math.max(0, Math.min(nz - 1, j + d)) * nx + i]; blur[j * nx + i] = s / 7; } if (j % 200 === 199) await env.breathe(); }
  const o = new Uint16Array(n * 4), H = THREE.DataUtils.toHalfFloat;
  for (let j = 0, k = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++, k++) {
      const c = Math.round(h[k] / 8) * 8, gx = h[k + (i < nx - 1 ? 1 : 0)] - h[k - (i ? 1 : 0)], gz = h[k + (j < nz - 1 ? nx : 0)] - h[k - (j ? nx : 0)];
      o[k * 4] = H(c); o[k * 4 + 1] = H(h[k] - c); o[k * 4 + 2] = H(Math.hypot(gx, gz) / (2 * cell)); o[k * 4 + 3] = H((h[k] - blur[k]) / cell);
    }
    if (j % 100 === 99) await env.breathe();
  }
  const t = new THREE.DataTexture(o, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return env.track(t);
}

// Bicubic (B-spline) lookup of the DEM. Define DEM_ORG, DEM_SIZE (metres) and DEM_RES first.
export const DEM_GLSL = /* glsl */`
uniform sampler2D tDem;
vec4 demTex(vec2 p){ vec2 q=(p-DEM_ORG)/DEM_SIZE*DEM_RES-.5, f=fract(q); q-=f; vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3; vec2 g0=w0+w1,g1=w2+w3; vec2 a=(q+w1/g0-.5)/DEM_RES, b=(q+w3/g1+1.5)/DEM_RES;
  return (texture(tDem,a)*g0.x+texture(tDem,vec2(b.x,a.y))*g1.x)*g0.y+(texture(tDem,vec2(a.x,b.y))*g0.x+texture(tDem,b)*g1.x)*g1.y; }
`;

// Seamless noise: rg = slope of small waves (-1..1), b = soft clouds 0..1, a = finer clouds 0..1.
export const tileNoise = (env, w = 512) => env.bake({
  w, h: w, mips: true, repeat: true, tiles: [2, 2], frag: `
  float pn(vec2 p,float P){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P);
    return 1.5*mix(mix(dot(_g2(a),f),dot(_g2(vec2(b.x,a.y)),f-vec2(1,0)),u.x),mix(dot(_g2(vec2(a.x,b.y)),f-vec2(0,1)),dot(_g2(b),f-1.),u.x),u.y); }
  float pf(vec2 u,float P,int o,float s){ float r=0.,a=.5; for(int i=0;i<o;i++){ r+=a*pn(u*P+s*13.7*0.,P); u+=vec2(.137,.291); P*=2.; a*=.52; } return r; }
  float wv(vec2 u){ return pf(u,10.,5,0.); }
  void main(){ vec2 u=vUv; float e=1./1024.; float gx=wv(u+vec2(e,0))-wv(u-vec2(e,0)), gy=wv(u+vec2(0,e))-wv(u-vec2(0,e));
    vec2 q=u+.05*vec2(pf(u+.3,3.,3,0.),pf(u+.7,3.,3,0.)); fragColor=vec4(vec2(gx,gy)*20.,.5+.62*pf(q,3.,7,0.),.5+.62*pf(q.yx+.37,8.,6,0.)); }` });

// Sky photograph that drifts forever without a visible loop: two phases of a slow flow, cross-faded.
export const SKY_GLSL = /* glsl */`
uniform sampler2D tSky; uniform vec4 uSkyR; uniform vec4 uSkyK; // R: v0,v1 of the crop, margin, 1/period; K: rgb gain, drift in uv per period
vec3 skyAt(vec2 uv,float t){ vec2 q=vec2(.5+(uv.x-.5)/(1.+2.*uSkyR.z),(uv.y-uSkyR.x)/(uSkyR.y-uSkyR.x)); q.y=clamp(q.y,.002,.998);
  float a=fract(t*uSkyR.w),b=fract(t*uSkyR.w+.5); vec2 d=vec2(uSkyK.w,0.)*(.35+.65*sat(q.y)); 
  vec3 A=texture(tSky,q+d*(a-.5)).rgb,B=texture(tSky,q+d*(b-.5)).rgb; return mix(A,B,abs(2.*a-1.))*uSkyK.rgb; }
`;
