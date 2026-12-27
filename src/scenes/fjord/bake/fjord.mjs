// node src/scenes/fjord/bake/fjord.mjs [spp] [scale]  -> .dl/raw/fjord*.f32 ; then fjord_pack.py writes the WebP files
import { bake, demRaw, demTex, ROOT } from './lib.mjs';
const spp = +(process.argv[2] || 24), sc = +(process.argv[3] || 1);
const frag = /* glsl */`
const float HZ=.42, TW=1.1547, CAM=9.; const vec3 SUN0=normalize(vec3(-.74,.40,-.50));
uniform sampler2D tDem; uniform float uMirror;
vec4 demTexS(vec2 p){ vec2 q=(p-vec2(-4500.,-1500.))/10.-.5, f=fract(q); q-=f; vec2 f2=f*f,f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3; vec2 g0=w0+w1,g1=w2+w3; vec2 a=(q+w1/g0-.5)/900., b=(q+w3/g1+1.5)/900.;
  return (textureLod(tDem,a,0.)*g0.x+textureLod(tDem,vec2(b.x,a.y),0.)*g1.x)*g0.y+(textureLod(tDem,vec2(a.x,b.y),0.)*g0.x+textureLod(tDem,b,0.)*g1.x)*g1.y; }
const int NC=5;
const vec4 CP[NC]=vec4[NC](vec4(25.,136.,.32,4.6),vec4(38.5,147.,-.25,4.1),vec4(52.,137.,.62,5.0),vec4(66.,152.,.05,4.4),vec4(11.,155.,-.5,3.4)); // x,z,yaw,half length
float spit(vec2 p,int o){ vec2 c=(p-vec2(50.,152.))/vec2(66.,25.); c.y+=.10*sin(p.x*.08)+.18*c.x*c.x; float d=length(c)+.20*fbm(p*.045,4)+.05*fbm(p*.2,3); float h=(1.-d)*3.6; 
  float r=ridged(p*.10+3.,o-1); h+=(r-.38)*2.6*smoothstep(-1.4,.6,h)+.30*fbm(p*.8,o-2); float yard=smoothstep(.70,.25,d); h=mix(h,1.75+.35*fbm(p*.12,5),yard*.8); return h; }
float dome(vec2 p,vec2 c,vec2 r,float h,float a){ vec2 q=rot2(a)*(p-c)/r; q+=.16*vec2(snoise(q*1.7+c),snoise(q*1.9-c)); return h*(1.-dot(q,q)); }
float skerry(vec2 p,int o){ float h=-9.; h=max(h,dome(p,vec2(-20.,45.),vec2(5.5,2.2),1.15,.15)); h=max(h,dome(p,vec2(-25.5,47.5),vec2(5.,2.8),1.5,-.2)); h=max(h,dome(p,vec2(-14.2,46.5),vec2(1.9,1.1),.62,.4)); h=max(h,dome(p,vec2(-34.,62.),vec2(8.,3.6),1.7,.1)); h=max(h,dome(p,vec2(-26.,65.),vec2(4.,1.9),.9,-.3)); h=max(h,dome(p,vec2(-10.8,44.),vec2(.9,.6),.35,.4)); h=max(h,dome(p,vec2(-17.,41.),vec2(2.2,1.),.55,-.2));
  if(h>-1.5){ h+=.16*fbm(p*.9,o)+.10*(ridged(rot2(.5)*p*vec2(.35,1.1),o)-.4); } return h; }
vec2 tree(vec2 p,float cell,float s){ vec2 c=floor(p/cell),f=p/cell-c; vec2 j=.32+.36*hash22(c+s); float k=hash21(c*1.7+s); vec2 q=(f-j)*cell; float r=length(q); float H=(5.+8.*k*k); float rad=.25*cell*(.65+.5*k); float an=atan(q.y,q.x); float x=r/rad; 
  x*=1.+.16*sin(an*5.+k*40.+x*9.)+.12*sin(an*9.-k*17.)+.25*snoise(p*1.9); if(x>1.) return vec2(-1,k); float y=1.-pow(x,.82); y+=.050*(fract(x*5.5+.35*sin(an*3.+k*9.))-.5)*smoothstep(0.,.25,x); return vec2(H*y,k); }
vec4 gS; float gTree;
float H(vec2 p,int o){ gTree=0.;
  if(p.y<240.&&abs(p.x)<200.) return p.y<85.?skerry(p,min(o,7)):spit(p,o);
  vec4 d=demTexS(p); gS=d; float h=d.r; if(h<-12.) return h; float s=smoothstep(.45,1.5,d.b); vec3 q=vec3(p.x,h*.8,p.y);
  float det=(ridged(q/85.,o)-.42)*mix(4.,30.,s)*smoothstep(-6.,60.,h); det+=(s*8.+1.6)*fbm(q/19.,max(o-3,1)); det+=smoothstep(.45,.8,d.b)*(1.-s)*9.*(ridged(vec3(q.x,q.y*.6,q.z)/37.+5.,o-2)-.4); h+=det; 
  float L=h+.12*p.x+18.*vnoise(q/140.); float sw=fract(L/29.); h+=s*8.*(smoothstep(.0,.75,sw)-sw)*vnoise(q/60.+3.)*1.6;
  float f=smoothstep(430.,60.,h+260.*vnoise(p/170.)-130.)*smoothstep(1.6,.9,d.b)*smoothstep(2.,9.,h); f*=smoothstep(.34,.55,vnoise(p/55.+9.)+.25*vnoise(p/14.));
  if(f>.05&&o>4){ vec2 a=tree(p,8.,0.),b=tree(p+4.7,6.6,5.); if(b.x>a.x) a=b; float th=a.x*step(1.-a.y,f*1.25)*min(1.,f*2.); if(th>0.){ h+=th; gTree=th; } }
  return h; }
float cab(vec3 p,out vec3 l,out int id){ float d=1e5; id=-1; l=vec3(0); for(int i=0;i<NC;i++){ vec4 c=CP[i]; vec3 q=p-vec3(c.x,3.35,c.y); if(dot(q.xz,q.xz)>110.) { d=min(d,length(q.xz)-7.5); continue; }
    q.xz=rot2(c.z)*q.xz; float hl=c.w,hw=c.w*.62,wh=1.45; float ry=wh+hw*.92-abs(q.x)*.92; 
    float body=max(max(abs(q.x)-hw,abs(q.z)-hl),max(-q.y-wh,(q.y-ry)*.73)); 
    float roof=max(max(abs(q.x)-hw-.45,abs(q.z)-hl-.4),abs(q.y-ry-.24)*.73-.19); 
    float chim=max(max(abs(q.x-hw*.3),abs(q.z-hl*.35))-.32,abs(q.y-wh-hw*.92)-.7);
    vec2 g=vec2(abs(q.x)-hw*.86,0); float leg=max(max(abs(g.x)-.13,abs(mod(q.z+hl,hl*.5)-hl*.25)-.13),abs(q.y+wh+1.4)-1.6);
    float e=min(min(body,roof),min(chim,leg)); if(e<d){ d=e; l=q; id=i*4+(e==body?0:e==roof?1:e==chim?2:3); } }
  return d; }
float jetty(vec3 p){ vec3 q=p-vec3(20.,1.15,122.); q.xz=rot2(.2)*q.xz; float d=sdBox(q,vec3(1.1,.12,10.)); vec3 r=q; r.z=abs(mod(r.z+1.5,3.)-1.5); r.x=abs(r.x)-.9; return min(d,max(sdBox(vec3(r.x,q.y+1.2,r.z),vec3(.14,1.5,.14)),abs(q.z)-10.)); }
int octs(float t){ return t<260.?9:t<900.?8:t<2600.?7:6; }
bool hit(vec3 ro,vec3 rd,float t0,float tm,float px,int o,int N,bool fine,out float t,out bool isCab){ t=t0; isCab=false; float pt=t0; for(int i=0;i<N;i++){ vec3 p=ro+rd*t; if(t>tm||p.y>1780.||(p.y<0.&&fine)) return false; bool near=p.z<260.&&p.z>20.&&abs(p.x)<200.;
    int oo=fine?octs(t):(near?7:o); float h=p.y-H(p.xz,oo); float d=h*(fine?.33:.5); bool c=false; if(near){ vec3 l; int id; float e=min(cab(p,l,id),jetty(p)); if(e<d){ d=e*.9; c=true; } }
    if(d<px*t+.004){ isCab=c; if(!c&&fine){ float a=pt,b=t; for(int j=0;j<7;j++){ float m=.5*(a+b); vec3 q=ro+rd*m; if(q.y-H(q.xz,oo)<0.) b=m; else a=m; } t=b; } return true; } pt=t; t+=max(d,fine?.0004*t:.3); } return !fine?false:false; }
vec3 skyL(vec3 d){ vec3 c=mix(vec3(.46,.43,.56),vec3(.30,.35,.56),sat(d.y*1.6)); c+=vec3(.55,.30,.16)*pow(sat(dot(d,normalize(vec3(SUN0.x,.12,SUN0.z)))),3.); return c*.95; }
void bakeMain(){ o0=o1=vec4(0); vec2 uv=vUv; vec3 rd=vec3((uv.x-.5)*TW,(uv.y-HZ)*TW*.5625,1.); float ln=length(rd); rd/=ln; vec3 ro=vec3(0,uMirror>.5?-CAM:CAM,0); float t0=25.;
  if(uMirror>.5){ if(rd.y<.0004){ o0.a=1.; o1=vec4(30.,1.,0,1); return; } t0=max(25.,(CAM+.002)/rd.y); }
  float t; bool isC; if(!hit(ro,rd,t0,8600.,.00012,8,700,true,t,isC)){ if(rd.y>=0.){ o0.a=1.; o1=vec4(30.,1.,0,1); } return; }
  vec3 p=ro+rd*t, n, alb; float snow=0.,wet=0.,glow=0.,occ=1.; vec2 e;
  if(isC){ vec3 l; int id; float e0=cab(p,l,id),j0=jetty(p); e=vec2(.015,0); vec3 a; int b; 
    if(j0<e0){ n=normalize(vec3(jetty(p+e.xyy)-jetty(p-e.xyy),jetty(p+e.yxy)-jetty(p-e.yxy),jetty(p+e.yyx)-jetty(p-e.yyx))); alb=vec3(.13,.11,.10)*(.7+.6*hash21(floor(p.xz*vec2(.3,4.)))); if(n.y>.5) alb=mix(alb,vec3(.75),smoothstep(.45,.6,vnoise(p.xz*1.2))); }
    else { n=normalize(vec3(cab(p+e.xyy,a,b)-cab(p-e.xyy,a,b),cab(p+e.yxy,a,b)-cab(p-e.yxy,a,b),cab(p+e.yyx,a,b)-cab(p-e.yyx,a,b)));
      int part=id%4,ci=id/4; vec4 c=CP[ci]; float hl=c.w,hw=c.w*.62; float r=hash11(float(ci)+3.); 
      if(part==1){ alb=n.y>.2?vec3(.80,.83,.88)*(.93+.1*vnoise(p*3.)):vec3(.10,.085,.08); snow=step(.2,n.y); if(n.y>.2&&vnoise(vec3(l.xz*.8,r*9.))+.5*vnoise(l*3.)>1.02-.25*r){ alb=vec3(.085,.08,.085); snow=0.; } }
      else if(part==2) alb=vec3(.16,.13,.12); else if(part==3) alb=vec3(.09,.075,.065);
      else { alb=mix(vec3(.29,.032,.022),vec3(.20,.024,.019),r)*(.68+.4*vnoise(vec3(l.xz*7.,l.y*.7)+r*9.))*(.75+.25*smoothstep(-1.4,.2,l.y)); bool side=abs(l.x)>hw-.03&&abs(n.y)<.5&&abs((rot2(c.z)*n.xz).x)>.7; float u=side?l.z:l.x, hf=side?hl:hw; alb*=.80+.20*smoothstep(.0,.2,abs(fract(u*4.)-.5));
        if(abs(u)>hf-.17) alb=vec3(.60,.59,.58); float nn=side?3.:2.; float cw=2.*hf/nn; float cu=(fract((u+hf)/cw)-.5)*cw; float ix=floor((u+hf)/cw); vec2 w=vec2(cu,l.y-.12); bool door=!side&&ix<1.&&l.z<0.;
        vec2 hs=vec2(.50,.60); float fr=sdBox(w,hs+.13); if(!door&&fr<0.){ alb=vec3(.62,.61,.60); if(sdBox(w,hs)<0.&&abs(w.x)>.05&&abs(w.y-.12)>.04){ float on=step(.25,hash21(vec2(ix+3.*float(side),float(ci)*7.+1.))); alb=vec3(.02); glow=on*(.65+.6*sat(.6-w.y))*(.75+.5*hash21(vec2(ix,float(ci)))); } }
        if(!side){ vec2 at=vec2(l.x,l.y-2.2); if(sdBox(at,vec2(.40))<0.&&hw>2.6){ alb=vec3(.62); if(sdBox(at,vec2(.28))<0.){ alb=vec3(.02); glow=.8*step(.4,r); } } }
        if(door&&sdBox(vec2(cu,l.y+.35),vec2(.45,1.0))<0.) alb=vec3(.13,.17,.18); } } }
  else { int o=octs(t); float px=max(.02,t*.0005); H(p.xz,o); float tr=gTree; vec4 D=gS; vec4 hh; for(int i=0;i<4;i++){ vec2 q=i==0?vec2(px,0):i==1?vec2(-px,0):i==2?vec2(0,px):vec2(0,-px); hh[i]=H(p.xz+q,o); } n=normalize(vec3(hh.y-hh.x,2.*px,hh.w-hh.z));
    if(t<260.){ float w=fbm(p.xz*.35,4); float g=smoothstep(.70,.92,n.y+.12*w)*smoothstep(.9,1.7,p.y); vec3 rock=mix(vec3(.06,.057,.058),vec3(.19,.175,.165),vnoise(p*1.3))*(.6+.7*vnoise(p*6.)); rock=mix(rock,vec3(.20,.13,.05),.35*smoothstep(.6,.75,vnoise(p*2.7+3.))); alb=mix(rock,vec3(.17,.115,.05)*(.45+vnoise(p*7.)),g); 
      snow=smoothstep(.55,.78,n.y+.24*w+.12*fbm(p.xz*2.1,3)-.04)*smoothstep(.55,1.15,p.y+.5*w); alb=mix(alb,vec3(.86,.88,.92),snow); wet=smoothstep(.70,.30,p.y+.25*w); alb*=mix(1.,.34,wet); }
    else { float alt=p.y; float ns=vnoise(p/38.),nf=fbm(p/11.,5); float macro=1./sqrt(1.+D.b*D.b); 
      vec3 rock=mix(vec3(.075,.070,.074),vec3(.25,.215,.19),sat(.5+.6*fbm(vec3(p.x*.7,p.y*3.,p.z*.7)/75.,6))); float st=vnoise(vec3(p.x/7.,p.y/170.,p.z/7.)); rock*=.55+.8*st; rock=mix(rock,vec3(.19,.125,.07),.35*smoothstep(.55,.8,vnoise(p/90.+4.)));
      vec3 veg=mix(vec3(.045,.045,.030),vec3(.115,.080,.048),vnoise(p.xz/23.))*(.7+.6*vnoise(p.xz/3.)); float gl=smoothstep(.55,.8,macro+.15*nf)*smoothstep(620.,150.,alt+200.*ns); alb=mix(rock,veg,gl);
      float line=smoothstep(0.,430.,alt+170.*(ns-.5)); snow=smoothstep(.0,.14,n.y*.62+macro*.50-mix(.80,.44,line)+.15*nf+.12*(ns-.5)-.07*clamp(D.a*.3,-1.,1.)); 
      alb=mix(alb,vec3(.86,.89,.93),snow); if(tr>.3){ { float kk=hash21(floor(p.xz/8.)); alb=mix(vec3(.014,.024,.016),vec3(.045,.038,.026),kk*kk)*(.45+1.1*vnoise(p*2.3)); } snow=.8*smoothstep(.25,.7,line)*smoothstep(.12,.5,n.y+.3*(vnoise(p*1.3)-.5)); alb=mix(alb,vec3(.75,.78,.84),snow); } } }
  vec3 q0=p+n*max(.012,t*.0006); vec3 L=vec3(0); float tt; bool cc;
  vec3 sd=normalize(SUN0+(hash33(vec3(rnd(),rnd(),rnd())*91.7)-.5)*.035); float nl=dot(n,sd); if(nl>0.&&!hit(q0,sd,max(.05,t*.0012),6500.,.0002,5,110,false,tt,cc)) L+=vec3(1.,.60,.35)*3.9*nl;
  float z=rnd(),ph=rnd()*TAU; vec3 u3=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),v3=cross(n,u3); vec3 sk=normalize(sqrt(1.-z)*n+sqrt(z)*(cos(ph)*u3+sin(ph)*v3)); 
  bool h2=hit(q0,sk,max(.05,t*.0012),1500.,.0004,5,46,false,tt,cc); L+=h2?vec3(.12,.125,.16)*(snow>.5?1.5:1.)*sat(.35+tt/300.):sk.y>0.?skyL(sk):vec3(.13,.15,.20);
  vec3 col=alb*L; col+=snow*vec3(.012,.018,.032);
  if(wet>0.){ vec3 r=reflect(rd,n); col+=wet*fresnel(max(dot(n,-rd),0.),.03)*skyL(vec3(r.x,abs(r.y),r.z))*.8; }
  if(t<260.) for(int i=0;i<NC;i++){ vec3 lp=vec3(CP[i].x,2.6,CP[i].y-CP[i].w-1.2)-p; float d2=dot(lp,lp); col+=alb*vec3(1.,.45,.14)*1.5*sat(dot(n,normalize(lp))*.7+.3)*exp(-d2*.05); }
  col+=glow*vec3(1.,.47,.15)*2.6;
  float a=1.-exp(-t/11000.*exp(-max(p.y,0.)/1500.)); col=mix(col,vec3(.31,.33,.46),a);
  o0=vec4(col,1.); o1=vec4(min(t/ln,30000.)/1000.,0,min(glow,1.),1); }`;
const nx = 900, dem = demTex(demRaw(ROOT + '/.dl/fjord/dem.bin', nx, nx), nx, nx, 10), W = Math.round(1920 * sc), H = Math.round(1080 * sc), R = ROOT + '/.dl/raw/';
await bake({ angle: process.env.ANGLE, frag, count: 2, textures: { tDem: dem }, jobs: [{ out: R + 'fjord', w: W, h: H, spp, uniforms: { uMirror: 0 } }, { out: R + 'fjordr', w: W, h: Math.round(H * .43), region: [0, .42, 1, .85], spp, uniforms: { uMirror: 1 } }] });
