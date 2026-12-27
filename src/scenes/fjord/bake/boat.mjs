import { bake, ROOT } from './lib.mjs';
const frag = /* glsl */`
const float HZ=.42, TW=1.1547; const vec3 SUN=normalize(vec3(-.74,.40,-.50)); uniform float uCam;
float bw(float x){ float s=x/4.; return 1.22*(x>0.?1.-pow(s,2.4):1.-.32*pow(-s,3.)); }
float map(vec3 p,out int id){ vec3 q=p; float gun=.72+.055*max(q.x,0.)*max(q.x,0.)*.95+.02*q.x*q.x; float w=bw(clamp(q.x,-4.,3.99))*mix(.72,1.,smoothstep(-.6,.9,q.y)); 
  float o=max(max((abs(q.z)-w)*.8,(q.y-gun)*.9),max(-q.y-.6,max(-q.x-3.7,(q.x-3.98-.35*q.y)*.6))); float in_=max(max(abs(q.z)-w+.13,-(q.y-gun+.38)),max(-q.x-3.5,q.x-3.3)); float d=max(o,-in_); id=0;
  float r=max(abs(abs(q.z)-w)-.07,abs(q.y-gun)-.05); r=max(r,abs(q.x)-3.8); if(r<d){ d=r; id=1; }
  vec3 c=q-vec3(-1.25,1.45,0.); float h=sdBox(c,vec3(.95-.12*c.y,.95,.74)); if(h<d){ d=h; id=2; } float rf=sdBox(c-vec3(.08,1.0,0.),vec3(1.16,.05,.88)); if(rf<d){ d=rf; id=3; }
  float m=sdCapsule(q,vec3(-.6,2.4,0),vec3(-.6,3.9,0),.045); m=min(m,sdCapsule(q,vec3(-.6,3.5,-.45),vec3(-.6,3.5,.45),.03)); m=min(m,sdCapsule(q,vec3(2.9,1.2,0),vec3(2.9,1.75,0),.05)); if(m<d){ d=m; id=4; }
  float f=length(vec3(q.x-1.,max(abs(q.y-.75)-.16,0.),abs(q.z)-1.28)) -.14; f=min(f,length(vec3(q.x+2.5,max(abs(q.y-.65)-.16,0.),abs(q.z)-1.24))-.14); if(f<d){ d=f; id=5; }
  float b=sdBox(q-vec3(.9,.65,.25),vec3(.45,.22,.32))-.03; if(b<d){ d=b; id=6; } return d; }
void bakeMain(){ o0=vec4(0); vec3 rd=normalize(vec3((vUv.x-.5)*TW,(vUv.y-HZ)*TW*.5625,1.)); vec3 ro=vec3(0,uCam,0)-vec3(-25.,0,88.); float t=70.; int id; float d; bool ok=false; for(int i=0;i<140;i++){ vec3 p=ro+rd*t; d=map(p,id); if(d<.004){ ok=true; break; } t+=d*.7; if(t>115.) break; }
  if(!ok) return; vec3 p=ro+rd*t; if(p.y<-.02) return; vec2 e=vec2(.01,0); int k; vec3 n=normalize(vec3(map(p+e.xyy,k)-map(p-e.xyy,k),map(p+e.yxy,k)-map(p-e.yxy,k),map(p+e.yyx,k)-map(p-e.yyx,k)));
  vec3 a=vec3(.62,.62,.60)*(.85+.2*vnoise(p*vec3(2.,9.,2.))); float gl=0.; if(id==0){ if(p.y<.16) a=vec3(.05,.07,.10); else if(p.y>.50+.05*max(p.x,0.)*max(p.x,0.)) a=vec3(.035,.09,.17); if(abs(p.z)<bw(p.x)-.12&&n.y>.5) a=vec3(.22,.14,.08); } if(id==1) a=vec3(.20,.11,.05); if(id==3) a=vec3(.12,.12,.13); if(id==4) a=vec3(.25,.2,.15); if(id==5) a=vec3(.55,.18,.05); if(id==6) a=vec3(.10,.22,.30);
  if(id==2){ vec3 c=p-vec3(-1.25,1.45,0.); vec2 q=abs(n.x)>abs(n.z)?vec2(abs(c.z)-.34,c.y-.38):vec2(abs(c.x)-.42,c.y-.38); if(sdBox(q,vec2(.25,.27))<0.){ a=vec3(.03); gl=.55; } if(c.y<-.55) a=vec3(.035,.09,.17); }
  float sh=1.,tt=.05; for(int i=0;i<40;i++){ float h=map(p+n*.01+SUN*tt,k); if(h<.004){ sh=0.; break; } tt+=h; if(tt>8.) break; }
  float z=rnd(),ph=rnd()*TAU; vec3 u=normalize(cross(n,vec3(.3,.9,.2))),v=cross(n,u),sk=normalize(sqrt(1.-z)*n+sqrt(z)*(cos(ph)*u+sin(ph)*v)); float oc=1.; tt=.05; for(int i=0;i<30;i++){ float h=map(p+n*.01+sk*tt,k); if(h<.004){ oc=0.; break; } tt+=h; if(tt>6.) break; }
  vec3 L=vec3(1.,.60,.35)*1.6*sh*max(dot(n,SUN),0.)+oc*(sk.y>0.?vec3(.40,.42,.58):vec3(.13,.15,.2))+.03; o0=vec4(a*L+gl*vec3(1.,.5,.2),1.); }`;
const vb = .42 - 9 / 88 / .649519, uc = .5 - 25 / 88 / 1.1547, r = v => [uc - .054, v, uc + .054, v + .108], R = ROOT + '/.dl/raw/';
await bake({ angle: process.env.ANGLE, frag, jobs: [{ out: R + 'boat', w: 416, h: 234, spp: 200, region: r(vb - .02), uniforms: { uCam: 9 } }, { out: R + 'boatr', w: 416, h: 234, spp: 200, region: r(.84 - vb - .02), uniforms: { uCam: -9 } }] });
