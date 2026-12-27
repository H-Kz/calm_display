// Real-time combustion: a small 2D fluid solver (velocity, pressure, hot gas). Three independent flame sheets live side by side
// in one texture; the picture layers them. Nothing is pre-recorded, so the fire never repeats.
const COMMON = /* glsl */`
uniform vec2 uPx; // 1/size of the velocity grid
#define NS 3.
vec2 side(vec2 u){ return vec2(floor(min(u.x*NS,NS-.001)),0); } // which sheet
vec2 keep(vec2 u,float s,vec2 px){ float a=s/NS; return vec2(clamp(u.x,a+px.x*.6,a+1./NS-px.x*.6),clamp(u.y,px.y*.6,1.-px.y*.6)); } // sheets do not mix
`;
// velocity is in sheet units per second (sheet = 1 wide, 1 high); uv.x of the texture = (sheet + x)/NS
const ADVECT_V = COMMON + /* glsl */`
uniform sampler2D tV,tS; uniform float uDt,uT,uLevel;
float curl(vec2 u,float s){ vec2 a=vec2(uPx.x,0),b=vec2(0,uPx.y); return texture(tV,keep(u+a,s,uPx)).y-texture(tV,keep(u-a,s,uPx)).y-texture(tV,keep(u+b,s,uPx)).x+texture(tV,keep(u-b,s,uPx)).x; }
void main(){ float s=side(vUv).x; vec2 p=vec2(vUv.x*NS-s,vUv.y);
  vec2 v0=texture(tV,vUv).xy; vec2 q=vUv-uDt*.5*v0*vec2(1./NS,1.); v0=texture(tV,keep(q,s,uPx)).xy; vec2 v=texture(tV,keep(vUv-uDt*v0*vec2(1./NS,1.),s,uPx)).xy;
  vec4 g=texture(tS,vUv); // x reaction left, y heat, z smoke
  v.y+=uDt*(6.8*g.y-.2*g.z);
  // keep the small curls alive
  vec2 e=uPx*1.5; float c=curl(vUv,s); vec2 n=vec2(abs(curl(vUv+vec2(e.x,0),s))-abs(curl(vUv-vec2(e.x,0),s)),abs(curl(vUv+vec2(0,e.y),s))-abs(curl(vUv-vec2(0,e.y),s)));
  n/=length(n)+1e-3; v+=uDt*2.6*(1.-.85*smoothstep(.25,.6,p.y))*vec2(n.y,-n.x)*c; // no combing of the tall flames
  // turbulence in the surrounding air, and a very light breeze
  vec3 w=vec3(p*vec2(4.5,3.2)-vec2(0,uT*.9),uT*.55+s*31.); float h=.02; vec2 k=vec2(snoise(w+vec3(0,h,0))-snoise(w-vec3(0,h,0)),-(snoise(w+vec3(h,0,0))-snoise(w-vec3(h,0,0))))/(2.*h);
  vec3 w2=vec3(p*vec2(13.,8.)-vec2(0,uT*2.6),uT*1.3+s*17.); k+=.55*vec2(snoise(w2+vec3(0,h,0))-snoise(w2-vec3(0,h,0)),-(snoise(w2+vec3(h,0,0))-snoise(w2-vec3(h,0,0))))/(2.*h);
  v+=uDt*k*(.30+1.7*g.y); v.x+=uDt*.10*snoise(vec2(uT*.11,s*9.));
  v.x+=uDt*(.5-p.x)*.30*smoothstep(.0,.35,p.y)*(1.-g.y);      // air is drawn in towards the column
  v*=1.-uDt*(.55+2.5*smoothstep(.86,1.,p.y)); float b=smoothstep(0.,.05,p.x)*smoothstep(1.,.95,p.x); v.x*=mix(.9,1.,b);
  fragColor=vec4(clamp(v,-4.,4.),0,1); }`;
const DIVERGE = COMMON + /* glsl */`uniform sampler2D tV,tS;
void main(){ float s=side(vUv).x; vec2 a=vec2(uPx.x,0),b=vec2(0,uPx.y);
  float L=texture(tV,vUv-a).x,R=texture(tV,vUv+a).x,B=texture(tV,vUv-b).y,T=texture(tV,vUv+b).y; float x=vUv.x*NS-s;
  if(x<uPx.x*2.) L=0.; if(x>1.-uPx.x*2.) R=0.; if(vUv.y<uPx.y) B=0.;
  vec4 g=texture(tS,vUv); float ex=.8*smoothstep(.15,.7,g.x)*(1.-smoothstep(.8,1.,g.x)); // burning gas expands
  fragColor=vec4(.5*(R-L+T-B)-ex*uPx.y,0,0,1); }`;
const JACOBI = COMMON + /* glsl */`uniform sampler2D tP,tD;
void main(){ float s=side(vUv).x; vec2 a=vec2(uPx.x,0),b=vec2(0,uPx.y); float L=texture(tP,keep(vUv-a,s,uPx)).x,R=texture(tP,keep(vUv+a,s,uPx)).x,B=texture(tP,vUv-b).x,T=vUv.y>1.-uPx.y?0.:texture(tP,vUv+b).x;
  fragColor=vec4((L+R+B+T-texture(tD,vUv).x)*.25*.9995,0,0,1); }`;
const PROJECT = COMMON + /* glsl */`uniform sampler2D tV,tP;
void main(){ float s=side(vUv).x; vec2 a=vec2(uPx.x,0),b=vec2(0,uPx.y); vec2 g=vec2(texture(tP,keep(vUv+a,s,uPx)).x-texture(tP,keep(vUv-a,s,uPx)).x,texture(tP,vUv+b).x-texture(tP,vUv-b).x);
  vec2 v=texture(tV,vUv).xy-.5*g; fragColor=vec4(v,0,1); }`;
const ADVECT_S = COMMON + /* glsl */`uniform sampler2D tV,tQ; uniform float uDt; uniform vec2 uSx;
void main(){ float s=side(vUv).x; vec2 v=texture(tV,vUv).xy; v=texture(tV,keep(vUv-uDt*.5*v*vec2(1./NS,1.),s,uPx)).xy; fragColor=texture(tQ,keep(vUv-uDt*v*vec2(1./NS,1.),s,uSx)); }`;
// MacCormack correction (keeps edges crisp), cooling, burning, and fresh fuel gas leaving the logs
const REACT = COMMON + /* glsl */`uniform sampler2D tV,tQ,tA,tB; uniform float uDt,uT,uLevel; uniform vec2 uSx;
void main(){ float s=side(vUv).x; vec2 p=vec2(vUv.x*NS-s,vUv.y); vec2 v=texture(tV,vUv).xy; v=texture(tV,keep(vUv-uDt*.5*v*vec2(1./NS,1.),s,uPx)).xy; vec2 q=keep(vUv-uDt*v*vec2(1./NS,1.),s,uSx);
  vec4 a=texture(tA,vUv), o=texture(tQ,vUv), b=texture(tB,vUv); vec4 g=a+mix(.5,.0,smoothstep(.30,.60,p.y))*(o-b);
  vec2 c=floor(q/uSx-.5)*uSx+uSx*.5; vec4 k0=texture(tQ,c),k1=texture(tQ,keep(c+vec2(uSx.x,0),s,uSx)),k2=texture(tQ,keep(c+vec2(0,uSx.y),s,uSx)),k3=texture(tQ,keep(c+uSx,s,uSx));
  g=clamp(g,min(min(k0,k1),min(k2,k3)),max(max(k0,k1),max(k2,k3)));
  float burn=mix(3.1,1.75,uLevel)*(1.+.10*s); float tip=smoothstep(.45,.84,p.y), eat=vnoise(vec3(p.x*9.+s*5.,p.y*6.-uT*1.5,uT*.6+s*3.)); burn*=1.+tip*(.35+4.*eat*eat); // tall flames are eaten into loose tongues that burn out below the top edge
  g.x=max(0.,g.x-uDt*burn*(.75+.7*(1.-g.x)));
  g.y=max(0.,g.y-uDt*(.35+2.6*g.y*g.y*(1.-step(.02,g.x)*.75)));
  g.z=max(0.,g.z*(1.-uDt*.35)+uDt*.9*smoothstep(.0,.08,g.x)*(1.-smoothstep(.08,.25,g.x)));
  // sources: uneven line of burning wood, wandering slowly
  float half_=mix(.17,.265,uLevel), x=(p.x-.5)/half_, ax=abs(x);
  // fuel leaves the embers and the charred faces of the leaning logs: a low bed plus an uneven tent above it
  float hop=vnoise(vec3(p.x*7.+s*11.,uT*.55,s*3.+4.)); float yb=.055+.035*(1.-x*x)+.012*sin(p.x*41.+s*4.)+max(0.,1.-ax)*(.06+.30*hop*hop)*(.55+.45*uLevel);
  float n=vnoise(vec3(p.x*8.+s*17.,uT*.8,s*5.+uT*.21)), n2=vnoise(vec3(p.x*34.+s*7.,uT*2.6,p.y*22.+s*3.)), n3=vnoise(vec3(p.x*90.,uT*4.,s*7.));
  float y=(p.y-yb)/.034, y1=(p.y-.075-.02*n2)/.026; float m=smoothstep(1.12,.55,ax)*max(exp(-y*y),exp(-y1*y1))*smoothstep(mix(.24,.02,uLevel)+.12*ax,.52,n*.62+n2*.40);
  float add=sat(m*uDt*44.); g.x=mix(g.x,max(g.x,mix(.85,1.,n2)),add); g.y=mix(g.y,max(g.y,.8+.3*n),add); g.w=mix(g.w,.25*n+.35*n2+.4*n3,sat(m*uDt*60.));
  float edge=smoothstep(0.,.03,p.x)*smoothstep(1.,.97,p.x)*smoothstep(1.,.93,p.y); g*=mix(1.-uDt*4.,1.,edge);
  fragColor=g; }`;

export function createFire(env, { vw = 576, vh = 192, sw = 1536, sh = 512, iters = 14 } = {}) {
  const { renderer, THREE } = env, V2 = (x, y) => new THREE.Vector2(x, y), T = (w, h) => env.target(w, h, { type: 'half' }), U = v => ({ value: v });
  const px = V2(1 / vw, 1 / vh), sx = V2(1 / sw, 1 / sh), dt = U(1 / 60), t = U(0), lv = U(.6);
  let v = [T(vw, vh), T(vw, vh)], p = [T(vw, vh), T(vw, vh)], q = [T(sw, sh), T(sw, sh)]; const d = T(vw, vh), A = T(sw, sh), B = T(sw, sh);
  const base = { uPx: U(px), uDt: dt, uT: t, uLevel: lv, uSx: U(sx) }, mk = (f, u) => env.quad(f, { ...base, ...u });
  const P = { av: mk(ADVECT_V, { tV: U(null), tS: U(null) }), dv: mk(DIVERGE, { tV: U(null), tS: U(null) }), ja: mk(JACOBI, { tP: U(null), tD: U(null) }), pr: mk(PROJECT, { tV: U(null), tP: U(null) }),
    as: mk(ADVECT_S, { tV: U(null), tQ: U(null) }), ab: mk(ADVECT_S, { tV: U(null), tQ: U(null), uDt: U(-1 / 60) }), re: mk(REACT, { tV: U(null), tQ: U(null), tA: U(null), tB: U(null) }) };
  const set = (k, o) => { for (const n in o) P[k].uniforms[n].value = o[n].texture; };
  const prev = renderer.getRenderTarget(); for (const r of [...v, ...p, ...q]) { renderer.setRenderTarget(r); renderer.clear(); } renderer.setRenderTarget(prev);
  return {
    get texture() { return q[0].texture; }, get velocity() { return v[0].texture; }, iters,
    step(time, level) {
      t.value = time % 3600; lv.value = level;
      set('av', { tV: v[0], tS: q[0] }); P.av.render(v[1]); v.reverse();
      set('dv', { tV: v[0], tS: q[0] }); P.dv.render(d); P.ja.uniforms.tD.value = d.texture;
      for (let i = 0; i < this.iters; i++) { set('ja', { tP: p[0] }); P.ja.render(p[1]); p.reverse(); }
      set('pr', { tV: v[0], tP: p[0] }); P.pr.render(v[1]); v.reverse();
      set('as', { tV: v[0], tQ: q[0] }); P.as.render(A); set('ab', { tV: v[0], tQ: A }); P.ab.render(B);
      set('re', { tV: v[0], tQ: q[0], tA: A, tB: B }); P.re.render(q[1]); q.reverse();
    },
  };
}
