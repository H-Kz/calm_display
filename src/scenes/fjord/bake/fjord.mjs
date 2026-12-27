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
const vec4 CP[NC]=vec4[NC](vec4(24.6,133.6,.26,4.5),vec4(38.6,146.,-.30,4.3),vec4(52.,134.2,.50,5.3),vec4(67.,150.,.05,4.6),vec4(9.5,154.,-.5,3.5)); // x,z,yaw,half length
const vec4 CQ[NC]=vec4[NC](vec4(2.75,1.55,0.,1.),vec4(2.85,1.60,1.,0.),vec4(3.25,2.35,0.,1.),vec4(2.95,2.25,2.,0.),vec4(2.35,1.40,0.,0.)); // half width, half wall height, paint (0 red, 1 ochre, 2 white), stands on piles over the water with a deck
const float FL=2.15, SL=.90; // floor level, roof slope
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
// Norwegian fishermen's cabins (rorbu): parts 0 wall, 1 roof boards and snow, 2 chimney, 3 piles, 4 deck, 5 rail, 6 side shed
float cab(vec3 p,out vec3 l,out int id){ float d=1e5; id=-1; l=vec3(0); for(int i=0;i<NC;i++){ vec4 c=CP[i],k=CQ[i]; float hl=c.w,hw=k.x,wh=k.y; vec3 q=p-vec3(c.x,FL+wh,c.y); float R=dot(q.xz,q.xz); if(R>170.){ d=min(d,sqrt(R)-9.2); continue; }
    q.xz=rot2(c.z)*q.xz; float ax=abs(q.x),az=abs(q.z); float ry=wh+hw*SL-ax*SL; const float K=.743;
    float body=max(max(ax-hw,az-hl),max(-q.y-wh,(q.y-ry)*K)); float bt[7]; bt[0]=body;
    float lump=.10*vnoise(vec2(q.x*.9+c.x,q.z*.8))+.05*vnoise(q.xz*2.7); float edge=smoothstep(0.,.45,min(hw+.52-ax,hl+.50-az)); float top=.20+(.20+lump)*edge; bt[1]=max(max(ax-hw-.52,az-hl-.50),max(q.y-ry-top,ry+.02-q.y)*K);
    vec3 ch=vec3(q.x-hw*.22,q.y-wh-hw*SL,q.z-hl*.30); bt[2]=max(max(abs(ch.x),abs(ch.z))-.36-.07*step(.62,ch.y),abs(ch.y)-.85);
    float z0=k.w>.5?-hl-2.7:-hl; float pz=clamp(floor((q.z-z0-.2)/2.1+.5),0.,floor((hl-z0-.4)/2.1+.001)); float px=clamp(floor(q.x/(hw-.15)+.5),-1.,1.); vec2 pp=vec2(q.x-px*(hw-.15),q.z-z0-.2-pz*2.1); bt[3]=max(length(pp)-.15,max(q.y+wh,-(q.y+wh+5.5))); bt[3]=min(bt[3],max(max(abs(q.y+wh+.42)-.13,abs(q.x-px*(hw-.15))-.10),abs(q.z-(z0+hl)*.5)-(hl-z0)*.5));
    bt[4]=1e5; bt[5]=1e5; bt[6]=1e5; if(k.w>.5){ bt[4]=sdBox(q-vec3(0.,-wh-.12,-hl-1.35),vec3(hw+.45,.10,1.42)); vec3 r=q-vec3(0.,-wh,-hl-2.65); float rl=min(max(abs(r.y-.98)-.05,abs(r.y-.98)-.05),abs(r.y-.52)-.035); float post=max(abs(mod(q.x+.62,1.24)-.62)-.05,abs(r.y-.48)-.52); float fr=max(max(min(rl,post),abs(r.z)-.05),max(ax-hw-.42,.0-r.y)); fr=max(fr,.75-abs(q.x+hw*.55)); // gap for the steps
        float sr=max(max(min(rl,abs(r.y-.48)-.52+8.*step(.06,min(abs(r.z),abs(r.z-1.3)))),abs(ax-hw-.38)-.05),max(abs(r.z-1.3)-1.32,-r.y)); bt[5]=min(fr,sr); }
    else if(i==1||i==3){ vec3 r=q-vec3(-hw-1.05,-wh+1.0,.9); bt[6]=max(max(abs(r.x)-1.05,abs(r.z)-2.2),max(-r.y-1.,(r.y-1.05-r.x*.42)*.92)); }
    for(int j=0;j<7;j++) if(bt[j]<d){ d=bt[j]; l=q; id=i*8+j; } }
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
  vec3 p=ro+rd*t, n, alb; float snow=0.,wet=0.,glow=0.,occ=1.; vec3 col0=vec3(0); vec2 e;
  if(isC){ vec3 l; int id; float e0=cab(p,l,id),j0=jetty(p); e=vec2(.015,0); vec3 a; int b; 
    if(j0<e0){ n=normalize(vec3(jetty(p+e.xyy)-jetty(p-e.xyy),jetty(p+e.yxy)-jetty(p-e.yxy),jetty(p+e.yyx)-jetty(p-e.yyx))); alb=vec3(.13,.11,.10)*(.7+.6*hash21(floor(p.xz*vec2(.3,4.)))); if(n.y>.5) alb=mix(alb,vec3(.75),smoothstep(.45,.6,vnoise(p.xz*1.2))); }
    else { n=normalize(vec3(cab(p+e.xyy,a,b)-cab(p-e.xyy,a,b),cab(p+e.yxy,a,b)-cab(p-e.yxy,a,b),cab(p+e.yyx,a,b)-cab(p-e.yyx,a,b)));
      int part=id%8,ci=id/8; vec4 c=CP[ci],k=CQ[ci]; float hl=c.w,hw=k.x,wh=k.y; float r=hash11(float(ci)+3.); vec3 ln=n; ln.xz=rot2(c.z)*n.xz; const vec3 WHT=vec3(.66,.655,.64);
      vec3 paint=k.z<.5?mix(vec3(.30,.030,.020),vec3(.22,.024,.018),r):k.z<1.5?vec3(.46,.235,.050):vec3(.58,.565,.53);
      if(part==1){ float ry=wh+hw*SL-abs(l.x)*SL, up=l.y-ry; bool under=n.y<-.2; if(under) alb=vec3(.13,.10,.085); else if(up<.215&&n.y<.5) alb=WHT*(.88+.12*vnoise(l*5.)); else { alb=vec3(.83,.86,.91)*(.95+.06*vnoise(p*3.)); snow=1.; } }
      else if(part==2){ float cy=l.y-wh-hw*SL; vec2 bk=vec2((abs(ln.x)>.5?l.z:l.x)*4.+.5*mod(floor(cy*9.),2.),cy*9.); float m=max(smoothstep(.40,.48,abs(fract(bk.x)-.5)),smoothstep(.36,.46,abs(fract(bk.y)-.5))); alb=mix(vec3(.22,.085,.055)*(.7+.6*hash21(floor(bk))),vec3(.24,.22,.20),m*.7); if(n.y>.5||cy>.80){ alb=vec3(.83,.86,.91); snow=1.; } }
      else if(part==3) alb=mix(vec3(.16,.125,.095),vec3(.045,.045,.035),smoothstep(1.3,.5,p.y))*(.6+.7*vnoise(vec3(l.xz*14.,l.y*1.5)));
      else if(part==4){ alb=vec3(.21,.165,.13)*(.6+.6*hash21(vec2(floor(l.x*6.5),1.)))*(.8+.3*vnoise(l.xz*vec2(9.,1.5))); if(n.y>.5){ float sn=smoothstep(.40,.62,vnoise(l.xz*1.1+r*7.)+.35*smoothstep(.8,.0,hw+.4-abs(l.x))+.18*vnoise(l.xz*6.)-.30*exp(-pow((l.x+hw*.55)/.7,2.))); alb=mix(alb,vec3(.83,.86,.91),sn); snow=step(.5,sn); } }
      else if(part==5){ alb=WHT; if(n.y>.6) alb=vec3(.83,.86,.91); }
      else { bool side=abs(ln.x)>.7; float u=side?l.z:l.x, hf=side?hl:hw, fy=l.y+wh; if(part==6&&ln.y>.4){ alb=vec3(.83,.86,.91); snow=1.; } else {
        float bd=fract(u*3.2); alb=paint*(.86+.22*vnoise(vec3(floor(u*3.2),l.y*.45,r*9.)))*(.90+.16*vnoise(vec3(l.xz*9.,l.y*1.2))); alb*=mix(1.,.62,smoothstep(.10,.03,abs(bd-.5)))*(1.+.10*smoothstep(.16,.10,abs(bd-.34))); alb*=.80+.20*smoothstep(0.,.7,fy); if(fy<.16) alb=mix(alb,WHT*.8,.0);
        if(part==0){ vec3 trim=k.z>1.5?vec3(.60,.59,.56):WHT; if(abs(u)>hf-.15) alb=trim*(.9+.1*vnoise(l*4.)); bool two=wh>1.9; if(!side&&abs(l.y-wh-.02)<.07) alb=trim; if(two&&abs(fy-2.42)<.06) alb=trim*.92;
          float nn=side?(hl>4.4?4.:3.):(hw>2.8?3.:2.); float cw=(2.*hf-.5)/nn; float ix=clamp(floor((u+hf-.25)/cw),0.,nn-1.), cu=u+hf-.25-(ix+.5)*cw; float row=two&&fy>2.42?1.:0.; bool front=!side&&ln.z<0.; float dc=hw>2.8?1.:0.; bool door=front&&ix==dc&&row<.5;
          vec2 w=vec2(cu,fy-(row>.5?3.42:1.52)), hs=vec2(.43,row>.5?.54:.62); float fr=sdBox(w,hs);
          if(door){ vec2 q2=vec2(cu,fy-1.05); float dd=sdBox(q2,vec2(.46,1.02)); if(dd<.13) alb=trim; if(dd<0.){ alb=k.z<.5?vec3(.055,.11,.10):vec3(.20,.045,.03); alb*=.75+.25*smoothstep(.02,.05,abs(abs(cu)-.22)); if(sdBox(q2-vec2(0.,.52),vec2(.25,.27))<0.&&abs(cu)>.025){ alb=vec3(.02); glow=.75; } } }
          else if(fr<.12&&fr>0.||fr<.17&&w.y<-hs.y&&abs(w.x)<hs.x+.17) alb=trim*(.92+.08*vnoise(l*6.));
          else if(fr<=0.){ bool bar=abs(w.x)<.035||abs(abs(w.y)-hs.y*.36)<.022||fr>-.045; if(bar) alb=trim; else { alb=vec3(.018,.022,.03); float h=hash21(vec2(ix+4.*float(side)+9.*row,float(ci)*7.+1.)); float cur=smoothstep(.17,.30,abs(w.x)+.05*sin(w.y*7.)*.4); if(h>.24) glow=(.34+.55*h)*(1.05-.35*w.y)*mix(1.,.50,cur)*(.85+.25*vnoise(w*4.+h*30.)); else alb+=vec3(.05,.055,.075); } }
          if(!side&&!two){ vec2 at=vec2(l.x,l.y-wh-.75); float f2=sdBox(at,vec2(.30,.36)); if(f2<.10) alb=trim; if(f2<0.&&abs(at.x)>.03&&abs(at.y)>.03){ alb=vec3(.02); glow=.55*step(.35,r); } }
          if(!side&&two){ vec2 at=vec2(l.x,l.y-wh-1.25); float f2=length(at)-.30; if(f2<.09) alb=trim; if(f2<0.&&abs(at.x)>.03&&abs(at.y)>.03){ alb=vec3(.02); glow=.5; } }
          if(front){ vec2 lm=vec2(l.x-((dc+.5)*cw-hf+.25)-.72,fy-1.95); col0+=paint*vec3(1.,.55,.22)*1.1*exp(-dot(lm,lm)*1.6); if(length(lm)<.09) glow=1.; } } } } } }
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
  if(t<260.) for(int i=0;i<NC;i++){ vec3 lp=vec3(CP[i].x,FL+1.5,CP[i].y-CP[i].w-1.4)-p; float d2=dot(lp,lp); col+=alb*vec3(1.,.45,.14)*1.5*sat(dot(n,normalize(lp))*.7+.3)*exp(-d2*.05); }
  col+=col0+glow*vec3(1.,.50,.17)*2.3;
  float a=1.-exp(-t/11000.*exp(-max(p.y,0.)/1500.)); col=mix(col,vec3(.31,.33,.46),a);
  o0=vec4(col,1.); o1=vec4(min(t/ln,30000.)/1000.,0,min(glow,1.),1); }`;
const nx = 900, dem = demTex(demRaw(ROOT + '/.dl/fjord/dem.bin', nx, nx), nx, nx, 10), W = Math.round(1920 * sc), H = Math.round(1080 * sc), R = ROOT + '/.dl/raw/';
if (process.argv[4]) await bake({ angle: process.env.ANGLE, frag, count: 2, textures: { tDem: dem }, jobs: [{ out: R + 'fjordtest', w: 1500, h: 390, region: [.5, .30, .97, .517], spp, uniforms: { uMirror: 0 } }] }); // node fjord.mjs 16 1 test: close look at the cabins
else await bake({ angle: process.env.ANGLE, frag, count: 2, textures: { tDem: dem }, jobs: [{ out: R + 'fjord', w: W, h: H, spp, uniforms: { uMirror: 0 } }, { out: R + 'fjordr', w: W, h: Math.round(H * .43), region: [0, .42, 1, .85], spp, uniforms: { uMirror: 1 } }] });
