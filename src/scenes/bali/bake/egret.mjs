// White egret, 8 x 2 cells of 192 px, 2.4 m wide each. Row 1: wing beat (cell 2 = glide). Row 2: 0-3 flare and touch down, 4-5 fold wings, 6-7 standing.
import { bake, ROOT } from '../../fjord/bake/lib.mjs';
const frag = /* glsl */`
const vec3 SUN=normalize(vec3(.66,.46,.52)); float gA,gB,gP,gL,gN,gF; // wing up angle, wrist bend, body pitch, legs down, neck out, wings folded
float dot2(vec3 v){ return dot(v,v); }
float tri(vec3 p,vec3 a,vec3 b,vec3 c,float r){ vec3 ba=b-a,pa=p-a,cb=c-b,pb=p-b,ac=a-c,pc=p-c,n=cross(ba,ac); vec3 q;
  float s=sign(dot(cross(ba,n),pa))+sign(dot(cross(cb,n),pb))+sign(dot(cross(ac,n),pc)); float d=s<2.?min(min(dot2(ba*sat(dot(ba,pa)/dot2(ba))-pa),dot2(cb*sat(dot(cb,pb)/dot2(cb))-pb)),dot2(ac*sat(dot(ac,pc)/dot2(ac))-pc)):dot(n,pa)*dot(n,pa)/dot2(n); return sqrt(d)-r; }
float map(vec3 p,out int id){ id=0; p.x=-p.x; vec3 o=vec3(0,.0,0); float c=cos(gP),s=sin(gP); vec3 q=p-vec3(0,mix(.0,.46,gL),0); q.xy=mat2(c,-s,s,c)*q.xy; // nose (+x) up by gP
  float d=sdEllipsoid(q,vec3(.27,.095,.085)); d=smin(d,sdEllipsoid(q-vec3(-.27,-.01,0),vec3(.17,.035,.06)),.05);
  vec3 nb=vec3(.22,.03,0), n1=mix(vec3(.34,-.03,0),vec3(.34,.20,0),gN), n2=mix(vec3(.30,.10,0),vec3(.29,.38,0),gN), hd=mix(vec3(.43,.10,0),vec3(.40,.50,0),gN); d=smin(d,sdCapsule(q,nb,n1,.042),.05); d=smin(d,sdCapsule(q,n1,n2,.030),.03); d=smin(d,sdCapsule(q,n2,hd,.027),.02); d=smin(d,sdEllipsoid(q-hd-vec3(.02,0,0),vec3(.055,.030,.026)),.02);
  float b=sdCapsule(q,hd+vec3(.06,-.003,0),hd+vec3(.19,-.018,0),.009); if(b<d){ d=b; id=1; }
  vec3 a=vec3(q.xy,abs(q.z)); vec3 hip=vec3(-.10,-.06,.03), fl=mix(vec3(-.62,-.03,.03),vec3(-.06,-.52,.045),gL); vec3 kn=mix(hip,fl,.45)+vec3(-.03*gL,0,0); vec3 la=vec3(p.x,p.y-mix(0.,.46,gL),abs(p.z)); vec3 lq=gL>.6?la:a; float l=min(sdCapsule(lq,hip,kn,.013),sdCapsule(lq,kn,fl,.009)); l=min(l,sdCapsule(lq,fl,fl+vec3(gL>.5?.08:-.05,0.,.01),.007)); if(l<d){ d=l; id=2; }
  if(gF<.95){ vec3 sh=vec3(.12,.04,.05); vec3 w1=sh+vec3(.05,sin(gA)*.34,cos(gA)*.34)*mix(1.,.55,gF); float A2=gA-gB; vec3 w2=w1+vec3(-.10,sin(A2)*.42,cos(A2)*.42)*mix(1.,.35,gF); vec3 bk=vec3(-.24,-.01,.0); vec3 tb=sh+bk, w1b=w1+bk*1.05, w2b=w2+vec3(-.09,0,-.03); float w=min(tri(a,sh,w1,tb,.008),tri(a,w1,w1b,tb,.008)); w=min(w,min(tri(a,w1,w2,w1b,.006),tri(a,w2,w2b,w1b,.006))); d=smin(d,w,.02); }
  else { d=smin(d,sdEllipsoid(a-vec3(-.07,.015,.06),vec3(.27,.075,.035)),.02); } return d; }
void bakeMain(){ o0=vec4(0); float row=floor((1.-vUv.y)*2.), i=floor(vUv.x*8.); vec2 c=vec2(fract(vUv.x*8.),fract(vUv.y*2.)); gF=0.; gN=0.; gL=0.; gP=.04;
  if(row<.5){ float ph=i/8.*TAU; gA=.22+.72*cos(ph); gB=.18+.50*sin(ph); if(gB<0.) gB*=.5; }
  else { gA=i<.5?.75:i<1.5?1.05:i<2.5?.70:i<3.5?1.10:.9; gB=i<1.5?.25:-.05; gP=i<.5?.28:i<1.5?.55:i<2.5?.62:i<3.5?.55:.42; gL=i<.5?.45:i<1.5?.8:1.; gN=i<.5?.25:i<1.5?.45:i<3.5?.7:1.; if(i>3.5) gF=i<4.5?.45:i<5.5?.8:1.; if(i>5.5){ gP=.42; gN=i<6.5?1.:.78; } }
  vec3 f=normalize(vec3(0.,-.42,1.)), u=normalize(cross(f,vec3(1,0,0))); if(u.y<0.) u=-u; float yaw=.45; vec3 ro=vec3((c.x-.5)*2.4,0,0)+u*(c.y-.36)*2.4-f*4.; mat2 Y=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw)); ro.xz=Y*ro.xz; f.xz=Y*f.xz; vec3 L=SUN; L.xz=Y*L.xz;
  float t=2.; int id,k; bool ok=false; for(int j=0;j<110;j++){ float d=map(ro+f*t,id); if(d<.0015){ ok=true; break; } t+=d*.8; if(t>6.5) break; } if(!ok) return; vec3 p=ro+f*t; vec2 e=vec2(.003,0); vec3 n=normalize(vec3(map(p+e.xyy,k)-map(p-e.xyy,k),map(p+e.yxy,k)-map(p-e.yxy,k),map(p+e.yyx,k)-map(p-e.yyx,k)));
  vec3 a=id==1?vec3(.75,.42,.06):id==2?vec3(.05,.05,.045):vec3(.84,.84,.82); float s=1.,tt=.03; for(int j=0;j<40;j++){ float h=map(p+n*.012+L*tt,k); if(h<.002){ s=.12; break; } tt+=max(h,.01); if(tt>1.6) break; } float nl=dot(n,L); float tr=id==0&&row<.5||id==0&&i<3.5?.35:.12;
  o0=vec4(a*(vec3(3.4,2.75,1.95)*(max(nl,0.)*s+tr*max(-nl,0.))*.62+mix(vec3(.17,.20,.12),vec3(.52,.58,.66),.5+.5*n.y)*.9),1.); }`;
await bake({ angle: process.env.ANGLE || 'vulkan', frag, jobs: [{ out: ROOT + '/.dl/raw/egret', w: 1536, h: 384, spp: 64 }] });
