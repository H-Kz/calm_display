// node src/scenes/alps/bake/far.mjs [spp] [scale] : mountains, sky part and sun part separately
import { bake, demRaw, demTex, ROOT } from '../../fjord/bake/lib.mjs';
const spp = +(process.argv[2] || 24), sc = +(process.argv[3] || 1);
const frag = /* glsl */`
const float HZ=.45, TW=1.1, CAM=34.; const vec3 SUN0=normalize(vec3(-.80,.52,-.36));
uniform sampler2D tDem; uniform float uMirror;
vec4 demTexS(vec2 p){ vec2 q=(p-vec2(-4500.,-1500.))/10.-.5, f=fract(q); q-=f; vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3; vec2 g0=w0+w1,g1=w2+w3; vec2 a=(q+w1/g0-.5)/900., b=(q+w3/g1+1.5)/900.;
  return (textureLod(tDem,a,0.)*g0.x+textureLod(tDem,vec2(b.x,a.y),0.)*g1.x)*g0.y+(textureLod(tDem,vec2(a.x,b.y),0.)*g0.x+textureLod(tDem,b,0.)*g1.x)*g1.y; }
vec2 tree(vec2 p,float cell,float s){ vec2 c=floor(p/cell),f=p/cell-c; vec2 j=.32+.36*hash22(c+s); float k=hash21(c*1.7+s); vec2 q=(f-j)*cell; float r=length(q); float H=(9.+9.*k); float rad=.36*cell*(.7+.4*k); float an=atan(q.y,q.x); float x=r/rad; 
  x*=1.+.16*sin(an*5.+k*40.+x*9.)+.25*snoise(p*1.1); if(x>1.) return vec2(-1,k); float y=1.-pow(x,.85); y+=.05*(fract(x*5.5+.35*sin(an*3.+k*9.))-.5)*smoothstep(0.,.25,x); return vec2(H*y,k); }
vec4 gS; float gTree,gK;
float forest(vec2 p,float h,float s){ float f=smoothstep(470.,250.,h+230.*(vnoise(p/210.)-.5)+90.*(vnoise(p/60.)-.5))*smoothstep(1.55,1.0,s)*smoothstep(1.,6.,h); float clear=smoothstep(.40,.56,vnoise(p/310.+4.)*.65+.35*vnoise(p/75.+1.)+.22*smoothstep(.35,.8,s)); return f*clear; }
float H(vec2 p,int o){ gTree=0.; vec4 d=demTexS(p); gS=d; float h=d.r; if(p.y<700.&&abs(p.x)<400.) return -20.; if(h<-12.) return h; float s=smoothstep(.55,1.5,d.b); vec3 q=vec3(p.x,h*.8,p.y);
  float det=(ridged(q/80.,o)-.42)*mix(3.,30.,s)*smoothstep(-4.,60.,h); det+=(s*8.+1.2)*fbm(q/19.,max(o-3,1)); h+=det; 
  float L=h-.07*p.x+16.*vnoise(q/140.); float sw=fract(L/33.); h+=s*9.*(smoothstep(.0,.75,sw)-sw)*vnoise(q/60.+3.)*1.6;
  float f=forest(p,h,d.b); if(f>.04&&o>4){ vec2 a=tree(p,9.,0.),b=tree(p+4.7,7.7,5.); if(b.x>a.x) a=b; float th=a.x*step(1.-a.y,f*1.7)*min(1.,f*2.); if(th>0.){ h+=th; gTree=th; gK=a.y; } }
  return h; }
int octs(float t){ return t<1500.?8:t<3000.?7:6; }
bool hit(vec3 ro,vec3 rd,float t0,float tm,float px,int o,int N,bool fine,out float t){ t=t0; float pt=t0; for(int i=0;i<N;i++){ vec3 p=ro+rd*t; if(t>tm||p.y>1500.||(p.y<0.&&fine)) return false;
    int oo=fine?octs(t):o; float h=p.y-H(p.xz,oo); float d=h*(fine?.33:.5); if(d<px*t+.004){ if(fine){ float a=pt,b=t; for(int j=0;j<7;j++){ float m=.5*(a+b); vec3 q=ro+rd*m; if(q.y-H(q.xz,oo)<0.) b=m; else a=m; } t=b; } return true; } pt=t; t+=max(d,fine?.0004*t:.5); } return false; }
vec3 skyL(vec3 d){ return mix(vec3(.62,.70,.82),vec3(.20,.34,.66),sat(d.y*1.7))*.82; }
// rock relief that a height field cannot hold on a near-vertical wall: slabs, joints and ledges
float relief(vec3 p){ vec3 q=p+9.*vec3(vnoise(p/31.),vnoise(p/27.+5.),vnoise(p/31.+9.)); vec3 r=vec3(q.x/15.,(q.y+.22*q.x)/38.,q.z/15.); float a=1.-abs(2.*vnoise(r)-1.), b=1.-abs(2.*vnoise(r*2.3+3.)-1.), c=1.-abs(2.*vnoise(r*5.1+7.)-1.); float l=fract((q.y+.22*q.x)/21.+.35*vnoise(p/40.)); l=smoothstep(0.,.8,l)-l*.0; return -5.*a*a-2.6*b*b-1.2*c*c+2.2*l*vnoise(p/50.+2.)+1.1*vnoise(p/2.6); }
void bakeMain(){ o0=o1=o2=vec4(0); vec3 rd=vec3((vUv.x-.5)*TW,(vUv.y-HZ)*TW*.5625,1.); float ln=length(rd); rd/=ln; vec3 ro=vec3(0,uMirror>.5?-CAM:CAM,0); float t0=500.;
  if(uMirror>.5){ if(rd.y<.0004){ o0.a=1.; o2=vec4(30.,1.,0,1); return; } t0=max(500.,(CAM+.002)/rd.y); }
  float t; if(!hit(ro,rd,t0,9000.,.00012,7,700,true,t)){ if(rd.y>=0.){ o0.a=1.; o2=vec4(30.,1.,0,1); } return; }
  vec3 p=ro+rd*t, n, alb; float snow=0.; int o=octs(t); float px=max(.02,t*.0005); H(p.xz,o); float tr=gTree,tk=gK; vec4 D=gS; vec4 hh; for(int i=0;i<4;i++){ vec2 q=i==0?vec2(px,0):i==1?vec2(-px,0):i==2?vec2(0,px):vec2(0,-px); hh[i]=H(p.xz+q,o); } n=normalize(vec3(hh.y-hh.x,2.*px,hh.w-hh.z));
  float alt=p.y; float ns=vnoise(p/38.),nf=fbm(p/11.,5); float macro=1./sqrt(1.+D.b*D.b); 
  vec3 rock=mix(vec3(.13,.125,.125),vec3(.33,.30,.27),sat(.5+.6*fbm(vec3(p.x*.7,p.y*3.,p.z*.7)/75.,6))); float st=vnoise(vec3(p.x/7.,p.y/170.,p.z/7.)); rock*=.55+.8*st; rock=mix(rock,vec3(.30,.20,.13),.30*smoothstep(.55,.8,vnoise(p/90.+4.)));
  vec3 grass=mix(vec3(.075,.115,.030),vec3(.15,.17,.055),sat(vnoise(p.xz/60.)*.8+.3*vnoise(p.xz/9.)))*(.8+.35*vnoise(p.xz/2.7)); grass=mix(grass,vec3(.21,.18,.085),.75*smoothstep(260.,560.,alt+160.*(ns-.5))); float gl=smoothstep(.56,.76,macro+.15*nf)*smoothstep(760.,480.,alt+180.*ns); alb=mix(rock,grass,gl);
  float line=smoothstep(190.,600.,alt+190.*(ns-.5)); snow=smoothstep(.0,.12,n.y*.60+macro*.50-mix(1.0,.42,line)+.16*nf+.12*(ns-.5)-.10*clamp(D.a*.3,-1.,1.)); alb=mix(alb,vec3(.86,.88,.90),snow);
  if(tr>.3){ alb=mix(vec3(.018,.040,.016),vec3(.055,.075,.022),tk*tk)*(.5+1.0*vnoise(p*1.3))*mix(.55,1.15,sat(tr/12.)); snow=0.; }
  if(alt<3.) alb=mix(vec3(.24,.23,.20),alb,smoothstep(.6,3.,alt+nf));
  if(snow<.9&&tr<=.3){ float w=(1.-snow)*smoothstep(.80,.55,n.y), e=max(1.2,t*.0006), r0=relief(p); vec3 g=vec3(relief(p+vec3(e,0,0)),relief(p+vec3(0,e,0)),relief(p+vec3(0,0,e)))-r0; g/=e; g-=n*dot(g,n); n=normalize(n-g*.62*w); alb*=mix(1.,.55+.75*smoothstep(-6.5,-.8,r0),w); }
  vec3 q0=p+n*max(.012,t*.0006); float tt; vec3 Ls=vec3(0),La; 
  vec3 sd=normalize(SUN0+(hash33(vec3(rnd(),rnd(),rnd())*91.7)-.5)*.02); float nl=dot(n,sd); if(nl>0.&&!hit(q0,sd,max(.05,t*.0012),5500.,.0002,5,110,false,tt)) Ls=vec3(1.,.90,.74)*2.7*nl;
  float z=rnd(),ph=rnd()*TAU; vec3 u3=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),v3=cross(n,u3); vec3 sk=normalize(sqrt(1.-z)*n+sqrt(z)*(cos(ph)*u3+sin(ph)*v3)); 
  bool h2=hit(q0,sk,max(.05,t*.0012),1500.,.0004,5,46,false,tt); La=h2?vec3(.13,.14,.13)*(snow>.5?1.6:.9):sk.y>0.?skyL(sk):vec3(.16,.2,.22);
  float a=1.-exp(-t/13000.*exp(-max(p.y,0.)/1600.)); float bn=h2?.10:0.; o0=vec4(mix(alb*La,vec3(.30,.40,.56)*.62,a),1.); o1=vec4(mix(alb*(Ls+bn*vec3(1.,.9,.7)*(snow>.5?2.:1.)),vec3(.30,.38,.48)*.38,a),1.); o2=vec4(min(t/ln,30000.)/1000.,0,0,1); }`;
const nx = 900, dem = demTex(demRaw(ROOT + '/.dl/alps/dem.bin', nx, nx), nx, nx, 10), W = Math.round(1920 * sc), H = Math.round(1080 * sc), R = ROOT + '/.dl/raw/';
await bake({ angle: process.env.ANGLE || 'vulkan', frag, count: 3, textures: { tDem: dem }, jobs: [{ out: R + 'alps', w: W, h: H, spp, uniforms: { uMirror: 0 } }, { out: R + 'alpsr', w: W, h: Math.round(H * .36), region: [0, .45, 1, .81], spp, uniforms: { uMirror: 1 } }] });
