// Shared shore model. World: x right, y up, z out to sea, camera at (0,HC,0). Screen horizon at VH.
export const COMMON = /* glsl */`
#define F 1.5
#define FS 1.15
#define VH .42
#define HC 2.5
#define Z0 15.5
#define T1 10.9
#define ZB 14.
#define VBORE 2.6
#define ASP 1.7777778
#define RATE1 .0137
#define RATE2 .083
uniform float uT,uLevel,uSunI; uniform vec4 uW[5]; uniform vec3 uSun; // sun dir
uniform sampler2D tSky,tA,tB,tFoam;
vec4 project(vec3 p){ return vec4(2.*F*p.x/ASP, 2.*((VH-.5)*p.z+F*(p.y-HC)), p.z-4., p.z); }
const float SA=.55; // swash deceleration
float lat(float x,float s){ return 1.5*sin(x*.061+s*40.)+.6*sin(x*.17+s*91.)+.2*sin(x*.47+s*17.)+.09*sin(x*1.13+s*60.)+.06*x*sign(s-.5); }
float strn(float x,vec4 w){ return w.y*(.82+.2*sin(x*.071+w.z*70.)+.1*sin(x*.21+w.z*33.)+.05*sin(x*.8+w.z*12.)); }
float crestZ(float tl){ float a=7.94-.387*min(tl,T1); return tl<T1? Z0+a*a : Z0+ZB-VBORE*(tl-T1); }
// breaker height at x,z for one wave; out: signed distance s, broken amount
float breaker(float x,float z,float tl,float st,vec4 w,out float s,out float brk,out float H,out float dfs){
  s=z-crestZ(tl); dfs=0.; brk=smoothstep(T1-1.2,T1+.7,tl);
  float hm=mix(.62,1.25,uLevel)*st; H=hm*smoothstep(0.,7.,tl)*mix(.55,1.,smoothstep(5.,T1,tl))*exp(-max(tl-T1,0.)/3.1)*smoothstep(-.5,3.5,crestZ(tl)-Z0);
  float k=smoothstep(3.,T1,tl), wf=mix(5.5,.62,k)*mix(1.,1.5,brk), wb=mix(7.,2.3,k);
  if(s<-wf*3.2) { return 0.; }
  float q=s*s/(wb*wb), f=s<0.? exp(-s*s/(wf*wf)) : 1./(1.+q+.12*q*q); dfs=H*(s<0.? -2.*s/(wf*wf)*f : -f*f*(2.*s/(wb*wb))*(1.+.24*q));
  f*=1.+brk*(.16*sin(x*1.9+w.z*20.+uT*.7)*sin(x*.83-uT*.5)+.13*sin(x*4.3+z*2.1-uT*1.7+w.z*8.)+.09*sin(x*8.7-z*4.+uT*2.6));
  return H*f; }
uniform vec4 uSpl; // dolphin entry: x,z,age,amount
float seaAtt(float z){ return mix(.12,1.,smoothstep(Z0-1.,Z0+34.,z))*mix(.6,1.25,uLevel); }
`;

export const WAVES = N => /* glsl */`
uniform vec4 uK[${N}]; uniform float uP[${N}]; // kx,kz (cycles per tile *TAU), amp, slope scale
void main(){ float h=0.; vec2 s=vec2(0); for(int i=0;i<${N};i++){ vec4 k=uK[i]; float a=dot(k.xy,vUv)+uP[i], c=cos(a), n=sin(a); h+=k.z*n; s+=k.xy*(k.w*c); }
  fragColor=vec4(h,s,dot(s,s)); }`;

export const FOAM = /* glsl */`
vec2 h2(vec2 i,float n){ return hash22(mod(i,n)+n*1.7); }
vec2 vor(vec2 p,float n){ vec2 i=floor(p),f=fract(p); float a=8.,b=8.; vec2 mr,mg; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h2(i+g,n)-f; float d=dot(r,r); if(d<a){a=d;mr=r;mg=g;} }
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),r=g+h2(i+g,n)-f; if(dot(mr-r,mr-r)>1e-5) b=min(b,dot(.5*(mr+r),normalize(r-mr))); } return vec2(sqrt(a),b); }
float pn(vec2 p,float n){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); 
  #define Q(o) (h2(i+o,n).x)
  return mix(mix(Q(vec2(0)),Q(vec2(1,0)),u.x),mix(Q(vec2(0,1)),Q(vec2(1,1)),u.x),u.y); }
float pf(vec2 u,float n){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*pn(u*n,n); n*=2.; a*=.5; } return s; }
void main(){ vec2 u=vUv; vec2 w=vec2(pf(u,6.),pf(u+.37,6.))-.5, w2=vec2(pf(u+.13,24.),pf(u+.71,24.))-.5; vec2 q=u+w*.11+w2*.018;
  float e1=vor(q*9.,9.).y, e2=vor(q*23.+3.,23.).y, e3=vor(q*58.+7.,58.).y;
  float big=pf(u+.5,4.);
  float lace=max(1.-e1*4.2,max((1.-e2*4.)*.82,(1.-e3*3.6)*.62)); lace=max(lace,0.);
  float t=lace*.62+ (big-.35)*.62+ (pf(u,40.)-.5)*.22;
  float fine=pf(u+.21,64.)*.6+.4*(1.-vor(u*120.,120.).x);
  fragColor=vec4(sat(t),fine,big,1.); }`;

// photographic sky; dir -> colour
export const SKY = /* glsl */`
vec3 skyUV(vec2 uv,float lod){ float el=max(uv.y-VH,0.); vec2 q=vec2((uv.x-.5)/1.066+.5,(uv.y-.424)/.576);
  q.x+=.016*sin(uT*.0052)*(.25+el*2.2); q+=vec2(sin(uT*.021+uv.y*9.+uv.x*4.),sin(uT*.017+uv.x*7.))*vec2(.0016,.0012)*sat(el*6.);
  vec3 t=textureLod(tSky,vec2(clamp(q.x,.002,.998),clamp(q.y,.003,.995)),lod).rgb; vec3 c=mix(1.55,2.25,uLevel)*pow(t,vec3(2.4));
  return mix(c,vec3(.115,.085,.115),smoothstep(1.,1.6,uv.y)); }
vec3 skyDir(vec3 r,float lod){ vec2 d=r.xy/max(r.z,.04); vec2 uv=vec2(.5+F*d.x/ASP,VH+F*d.y); vec3 c=skyUV(vec2(clamp(uv.x,-.03,1.03),uv.y),lod);
  return mix(vec3(.085,.075,.12),c,smoothstep(-.1,.45,r.z)); }
`;

export const SKYQUAD = COMMON + SKY + /* glsl */`
void main(){ if(vUv.y<VH-.003){ fragColor=vec4(0,0,0,1); return; } vec3 c=skyUV(vUv,0.); vec2 s=vec2(.5+F*uSun.x/uSun.z/ASP,VH+F*uSun.y/uSun.z), d=(vUv-s)*vec2(ASP,1.); float r=length(d*vec2(1.,1.06));
  float cl=luma(c); float veil=1.-.75*smoothstep(.0,.03,.02-abs(vUv.y-s.y-.006+.004*sin(vUv.x*31.+uT*.01)+.003*sin(vUv.x*83.)))*smoothstep(.1,.6,vnoise(vec2(vUv.x*26.+uT*.004,3.)));
  float limb=1.-.35*pow(sat(r/.024),4.); 
  c+=uSunI*vec3(1.,.31,.055)*(6.5*limb*smoothstep(.0245,.0225,r)*mix(1.,veil,.75)+1.0*exp(-r*r*900.)+.5*exp(-r*13.)+.16*exp(-r*4.));
  // hazy headland far left
  float X=vUv.x, hh=.0; { float q=sat((.235-X)/.235); hh=.036*pow(q,.75)*(.75+.35*fbm(vec2(X*17.,2.),5))+.004*fbm(vec2(X*90.,5.),4)*q; float a=smoothstep(.0007,-.0007,vUv.y-VH-hh)*step(.0001,q);
    float hz=.42+.25*smoothstep(.03,.0,vUv.y-VH); vec3 lc=mix(vec3(.028,.020,.026)*(1.+.9*fbm(vec2(X*60.,vUv.y*110.),4)),vec3(.30,.16,.10),hz*.62); c=mix(c,lc,a*.94); }
  fragColor=vec4(c,1); }`;

export const SEA_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position; out vec3 vP; out float vH;
float sat(float x){return clamp(x,0.,1.);}
${COMMON}
void main(){ float dv=position.y; float z=F*HC/max(dv,.0006); float X=position.x*ASP*z/F; // even spacing on screen
  float lod=clamp(log2(z*z/(F*HC*220.)*256.*RATE1)*.5+.0,0.,8.);
  float h=textureLod(tA,vec2(X,z)*RATE1+.13,lod).r*seaAtt(z), hb=0.,px=0.; float s,b,H;
  for(int i=0;i<5;i++){ float df,f=breaker(X,z,uW[i].x+lat(X,uW[i].z),strn(X,uW[i]),uW[i],s,b,H,df); hb=max(hb,f); float lip=f/max(H,.01); px+=-.55*H*lip*lip*lip*smoothstep(1.2,0.,abs(s))*smoothstep(.45,1.,b)*(1.-b)*4.*step(.02,H); }
  h=mix(h,h*.4,sat(hb)); vP=vec3(X,h+hb,z); vec3 w=vP; w.z+=px; vH=hb; gl_Position=project(w); }`;

export const SEA_F = COMMON + SKY + /* glsl */`
in vec3 vP; in float vH; uniform sampler2D tSand,tSandN; uniform float uDet;
void main(){ float x=vP.x,z=vP.z; vec3 toC=vec3(0,HC,0)-vP; float dist=length(toC); vec3 V=toC/dist;
  // --- shore state from the five live waves
  float cover=0.,roll=0.,edge=-99.,wet=0.,lip=0.,Hs=0.,film=0.; vec2 bs=vec2(0); float s,b,H;
  for(int i=0;i<5;i++){ vec4 w=uW[i]; if(w.x>38.) continue; float tl=w.x+lat(x,w.z), st=strn(x,w), df, h0=breaker(x,z,tl,st,w,s,b,H,df);
    if(h0>.004){ float l2=w.x+lat(x+.25,w.z), tex=b*.45*(texture(tFoam,vec2(x,z*2.+uT*.6)*.19).g-.5); bs+=vec2(-df*(crestZ(l2)-crestZ(tl))/.25+tex,df);
      b=sat(b*1.15+(texture(tFoam,vec2(x*.013+w.z,.3)).b-.42)*1.6*b*(1.-b)*4.); roll=max(roll,b*smoothstep(-1.7,-.5,s)*smoothstep(2.6,.0,s)*smoothstep(.03,.25,H)); lip=max(lip,smoothstep(.35,1.,h0/H)*smoothstep(.15,.6,H)*(1.-.75*b)); Hs=max(Hs,h0); }
    if(z>Z0-.5&&z<Z0+ZB+4.){ float age=tl-(T1+(Z0+ZB-z)/VBORE); float a=step(0.,age)*smoothstep(Z0+ZB+3.5,Z0+ZB-1.5,z); cover=max(cover,a*(.55*exp(-age/.9)+.56*exp(-age/9.))); }
    float v=2.15*st*mix(.8,1.12,uLevel), t2=tl-(T1+ZB/VBORE), d=Z0-z+.25*sin(x*.9+w.z*50.)*.6+.1*sin(x*2.3+w.z*9.)+(vnoise(vec2(x*.55,w.z*9.))-.5)*.7+(vnoise(vec2(x*2.7,w.z*19.))-.5)*.16, D=v*v-2.*SA*d;
    if(t2>0.&&d>-3.&&t2<30.){ float eg=v*t2-.5*SA*t2*t2; if(eg>-1.) edge=max(edge,eg-d);
      if(D>0.){ float q=sqrt(D), ti=(v-q)/SA, to=(v+q)/SA; float age=t2-ti; if(age>0.){ cover=max(cover,(.62*exp(-age/.55)+.5*exp(-age/5.))*step(t2,to)); wet=max(wet,exp(-max(t2-to,0.)/13.)); 
        if(t2>to) film=max(film,exp(-(t2-to)/1.6)); } } } }
  float sr=length(vec2(x,z)-uSpl.xy); if(uSpl.w>0.&&sr<6.){ vec2 q=vec2(x,z)-uSpl.xy; float R=.9+3.0*(1.-exp(-uSpl.z*.8)), nz=vnoise(q*1.7+3.)*.6+vnoise(q*5.+9.)*.4, r2=sr+(nz-.5)*.9; float ring=exp(-pow((r2-R)/(.28+.10*uSpl.z),2.)), in1=smoothstep(R,R*.2,r2)*exp(-uSpl.z*.55); cover=max(cover,uSpl.w*sat(ring*1.1+in1*.9)*exp(-uSpl.z*.20)*(.75+.6*nz)); } roll=max(roll,uSpl.w*exp(-uSpl.z*2.2)*smoothstep(.8,.2,sr));
  float water=smoothstep(-.02,.05,z>Z0+3.? 1. : max(edge,z-Z0-1.3*(vnoise(vec2(x*.17,.71))-.5)-.35*sin(x*.31+uT*.13)));
  // --- wave slopes with lost variance as roughness
  vec4 A=texture(tA,vec2(x,z)*RATE1+.13), B=texture(tB,rot2(.6)*vec2(x,z)*RATE2); vec2 sb=B.yz*rot2(.6); float at=seaAtt(z), shal=smoothstep(Z0-2.,Z0+9.,z);
  vec2 sl=A.yz*at+sb*mix(.35,1.,shal)*mix(.7,1.15,uLevel); float var=max(A.w-dot(A.yz,A.yz),0.)*at*at+max(B.w-dot(B.yz,B.yz),0.);
  { float w=sr-uSpl.z*1.15; sl+=uSpl.w*(vec2(x,z)-uSpl.xy)/max(sr,.1)*.22*sin(w*7.)*exp(-w*w*2.2-uSpl.z*.45)*smoothstep(0.,.3,uSpl.z); }
  vec3 col=vec3(0);
  // foam pattern, dragged by the passing water
  vec2 fq=vec2(x+.25*sin(z*.7+uT*.11),z+.6*sin(uT*.35+x*.1)); vec4 f1=texture(tFoam,fq*.105), f2=texture(tFoam,(rot2(1.1)*fq)*.31+.3);
  float pat=f1.r*.72+f2.r*.36; float th=mix(.80,.12,sat(cover)); float foam=smoothstep(th,th+.09,pat)*(.55+.45*smoothstep(th,th+.3,pat))*step(.03,cover);
  float rel=(texture(tFoam,fq*.105+vec2(.0,.0035)).r-f1.r)*2.2+(texture(tFoam,(rot2(1.1)*(fq+vec2(0,.02)))*.31+.3).r-f2.r)*1.6; foam=max(foam,smoothstep(.25,.7,roll+(f2.g-.5)*.5)); foam*=water;
  float rim=water*(1.-smoothstep(.0,.16+.1*f2.g,max(edge,0.)))*step(z,Z0+1.)*step(-.02,edge)*sat(cover*3.); foam=max(foam,rim*smoothstep(.25,.6,f2.g+.2));
  // --- sand
  if(water<.999){ vec2 sq=vec2(x,z)*.42; vec3 alb=texture(tSand,sq).rgb*mix(.75,1.15,texture(tFoam,vec2(x,z)*.031).b*1.4); vec3 sn=texture(tSandN,sq).xyz*2.-1.; vec2 un=vec2(vnoise(vec2(x*1.1,z*.7))-.5,vnoise(vec2(x*.9+9.,z*.8))-.5);
    float damp=smoothstep(8.6,11.4,z+1.6*un.x+2.4*(texture(tFoam,vec2(x,z)*.05).b-.45)); vec3 amb=vec3(.27,.17,.17); vec3 dry=alb*(amb+uSunI*vec3(.55,.2,.06)*(.45+sn.y*2.2)); dry*=mix(1.,.42,max(damp*.8,wet));
    vec3 n=normalize(vec3(sn.x*.5+un.x*.02,1.,sn.y*.5+un.y*.03)); n=normalize(mix(n,vec3(0,1,0),max(film,wet*.75))); vec3 R=reflect(-V,n); R.y=abs(R.y)+.03; float fr=fresnel(max(dot(V,n),0.),.03);
    wet=max(wet,.42*damp); float gl=mix(.10*damp,.95,sat(wet*1.1)); vec3 rf=skyDir(R,mix(5.5,1.6,wet)); vec3 HH=normalize(V+uSun); vec2 hs=-HH.xz/HH.y; float w2=mix(.0035,.0006,wet); rf+=uSunI*vec3(1.,.36,.08)*5.*exp(-dot(hs*hs,vec2(1.,.35))/(2.*w2))*wet*(.35+.9*vnoise(vec2(x*3.,z*5.)));
    col=dry*(1.-fr*gl)+rf*sat(fr*2.2+.10)*gl; }
  // --- water
  if(water>.001){ vec2 g=sl+bs; float up=sqrt(var*.6)*.55; vec3 n=normalize(vec3(-g.x,1.,-g.y-up*smoothstep(12.,60.,z))); float nv=max(dot(n,V),.03); vec3 R=reflect(-V,n); R.y=abs(R.y)+.004;
    float fr=fresnel(nv,.02); fr=mix(fr,min(fr,.62),smoothstep(30.,400.,z)); float lod=clamp(1.2+log2(1.+sqrt(var)*40.),0.,5.5); vec3 rf=skyDir(R,lod);
    float hn=sat(vH/1.); vec3 deep=vec3(.010,.022,.026)+vec3(.012,.012,.014)*shal; vec3 shallow=vec3(.085,.062,.052); vec3 body=mix(shallow,deep,smoothstep(Z0-2.,Z0+11.,z));
    body+=uSunI*(vec3(.21,.17,.06)*lip*lip*(.55+.8*f1.b)+vec3(.02,.05,.035)*hn*sat(-bs.y));
    vec3 HH=normalize(V+uSun); vec2 hs=-HH.xz/HH.y-g; vec2 sg=vec2(.0009+var*.36,.0011+var*.64); float gp=exp(-.5*(hs.x*hs.x/sg.x+hs.y*hs.y/sg.y))/(TAU*sqrt(sg.x*sg.y));
    float fh=fresnel(max(dot(V,HH),0.),.02); vec3 glint=uSunI*vec3(1.,.37,.085)*min(gp*fh*.042/max(V.y,.05),7.);
    float thin=1.-smoothstep(0.,1.1,edge); if(z<Z0+1.) body=mix(body,texture(tSand,vec2(x,z)*.42+g*.05).rgb*.2,thin*.8);
    vec3 wc=body*(1.-fr)+rf*fr+glint*(1.-foam);
    // foam: rough white, lit by the dusk sky, warm on edges facing the sun
    float bump=clamp((f2.g-.5)*1.2+(f1.g-.5)*.6-rel*1.5,-.5,.6); float face=sat(.5-bs.y*.0+.5*n.z); vec3 fc=vec3(.30,.215,.235)*(.66+.5*bump)+uSunI*vec3(.62,.26,.10)*(.22+.55*face*(.5+bump))*mix(.55,1.,lip+.4); fc*=mix(1.,.72+.5*f1.b,roll);
    wc=mix(wc,fc,foam*mix(.93,.8,1.-roll)); 
    // aerial haze toward the horizon
    float hz=1.-exp(-z/900.); vec3 hc=skyDir(normalize(vec3(-V.x,.012,-V.z)),3.); wc=mix(wc,hc*.8,hz*.6); col=mix(col,wc,water); }
  fragColor=vec4(col,1.); }`;

// Dolphin: every body section follows the same ballistic path, so the back arches along the leap.
export const DOL_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position,normal; out vec3 vN,vW,vL;
float sat(float x){return clamp(x,0.,1.);}
${COMMON}
uniform vec4 uD; uniform float uVx,uVy; // x0,z,time since leaving the water,roll
vec3 path(float t){ return vec3(uD.x+uVx*t, uVy*t-4.905*t*t, uD.y); }
void main(){ float V=length(vec2(uVx,uVy))*.92, t=uD.z+position.x*1.25/V; vec3 p=path(t), T=normalize(vec3(uVx,uVy-9.81*t,0.)); vec3 N=vec3(-T.y,T.x,0.), B=vec3(0,0,-1);
  float c=cos(uD.w),s=sin(uD.w); vec2 q=vec2(c*position.y-s*position.z,s*position.y+c*position.z)*1.25, n=vec2(c*normal.y-s*normal.z,s*normal.y+c*normal.z);
  vW=p+N*q.x+B*q.y; vN=normalize(T*normal.x+N*n.x+B*n.y); vL=position; gl_Position=project(vW); }`; // 3 m animal
export const DOL_F = COMMON + SKY + /* glsl */`
in vec3 vN,vW,vL; void main(){ vec3 n=normalize(vN),V=normalize(vec3(0,HC,0)-vW); if(dot(n,V)<0.) n=-n;
  float back=smoothstep(-.10,.05,vL.y+.03*sin(vL.x*5.)); vec3 alb=mix(vec3(.30,.27,.27),vec3(.055,.058,.07),back);
  vec3 c=alb*mix(vec3(.10,.08,.10),vec3(.34,.24,.26),.5+.5*n.y); float nv=max(dot(n,V),0.); vec3 R=reflect(-V,n);
  c+=skyDir(R,3.)*fresnel(nv,.04)*.8; vec3 H=normalize(V+uSun); c+=uSunI*vec3(1.,.4,.12)*(pow(sat(dot(n,H)),60.)*1.2+sat(dot(n,uSun))*.8*pow(1.-nv,1.5)); 
  c+=vec3(1.,.5,.25)*.06*smoothstep(.5,0.,vW.y)*sat(vnoise(vW.xy*22.)-.5); fragColor=vec4(c,1); }`;
export const SPRAY_V = /* glsl */`precision highp float; precision highp sampler2D; in vec4 position,aB; out float vA; out float vG;
float sat(float x){return clamp(x,0.,1.);}
${COMMON}
uniform vec4 uD; uniform float uVx,uVy,uH;
void main(){ float air=2.*uVy/9.81; bool entry=aB.w>.34; float t0=entry?air-.1+aB.x*.34:-.05+aB.x*.3; float t=uD.z-t0; vec3 o=vec3(uD.x+uVx*(entry?air:0.),0.,uD.y);
  // water leaves as a few ragged sheets, not as an even fountain; one in seven is a soft puff of mist
  bool mist=fract(aB.x*53.7)<.15; float jet=floor(aB.y*9.), jh=fract(sin(jet*91.7+uD.x*3.)*437.5), a=(jet+.5+(fract(aB.y*9.)-.5)*(.5+.9*aB.z))/9.*6.2832, sp=.25+1.9*aB.z*(.6+.6*jh); vec3 v=vec3(cos(a)*sp+uVx*(entry?.20:.22),(entry?3.6:2.4)*(.12+position.w*1.35)*(1.2-.75*aB.z)*(.45+.95*jh),sin(a)*sp); if(mist) v*=vec3(.8,.55,.8);
  float k=mist?2.6:.9; float e=(1.-exp(-k*t))/k; vec3 p=o+position.xyz*.22+v*e+vec3(0,-9.81*(t-e)/k,0); vA=step(0.,t)*smoothstep(-.02,.05,p.y)*uSpl.w*smoothstep(mist?1.3:1.7,.3,t); vG=aB.z; float px=(mist?.12+1.0*t:.016+.030*aB.x*aB.x)*F/p.z*uH; float big=max(px,1.4); vA*=mist?.075*smoothstep(0.,.18,t):min(1.,px/big*px/big*1.6); 
  gl_Position=project(p); gl_PointSize=vA<.01?0.:min(big+.6,40.); }`;
export const SPRAY_F = COMMON + /* glsl */`
in float vA,vG; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; fragColor=vec4(vec3(.33,.215,.21)+uSunI*vec3(.62,.27,.12)*(.25+.7*vG),1.)*vA*(1.-r)*(1.-r*.6)*.8; }`;
