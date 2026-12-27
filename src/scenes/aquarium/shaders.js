export const HEAD = /* glsl */`
#define F 1.2
#define ASP 1.7777778
#define YS 4.4
#define SUN normalize(vec3(.20,.93,-.30))
uniform float uT,uLight; uniform vec4 uC; uniform sampler2D tC;
float caus(vec2 p,float lod){ vec2 a=p*.17+uC.xy, b=mat2(.62,.78,-.78,.62)*p*.21+uC.zw; float x=textureLod(tC,a,lod).r, y=textureLod(tC,b,lod).r; return min(x,y)*1.6+.32*x*y; }
float dst(sampler2D s,vec2 uv,vec3 d){ vec2 a=texture(s,uv).rg; float q=(a.x*4080.+floor(a.y*15.94+.5))/4095.; return q*q*1.15*2.35/max(-d.y,.055); }
vec2 toSurf(vec3 p){ return p.xz+SUN.xz/SUN.y*(YS-p.y); }
vec3 deepC(vec3 d){ float y=d.y; vec3 c=mix(vec3(.0012,.010,.032),vec3(.0025,.034,.098),smoothstep(-.50,.20,y)); c=mix(c,vec3(.008,.115,.235),smoothstep(.02,.50,y)); vec3 g=normalize(vec3(.10,.62,-1.)); float s=max(dot(d,g),0.); c+=vec3(.008,.095,.150)*pow(s,8.)+vec3(.02,.095,.115)*pow(s,45.); return c*uLight; }
vec3 fogT(float d){ return exp(-d*vec3(.185,.062,.046)); }
vec3 sea(vec3 c,vec3 dir,float d){ vec3 t=fogT(d); return c*t+deepC(dir)*(1.-exp(-d*vec3(.10,.085,.075))); }
`;
// caustic net from a tileable cell pattern
export const CAUS = /* glsl */`
float cv(vec2 u,float n){ vec2 p=u*n,i=floor(p),f=fract(p); float a=8.,b=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+hash22(mod(i+g,n)+n)-f; float d=length(r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }
vec2 gh(vec2 i,float n){ float a=hash21(mod(i,n)+n)*TAU; return vec2(cos(a),sin(a)); }
float gp(vec2 u,float n){ vec2 p=u*n,i=floor(p),f=fract(p),v=f*f*(3.-2.*f); return mix(mix(dot(gh(i,n),f),dot(gh(i+vec2(1,0),n),f-vec2(1,0)),v.x),mix(dot(gh(i+vec2(0,1),n),f-vec2(0,1)),dot(gh(i+1.,n),f-1.),v.x),v.y); }
void main(){ vec2 w=vec2(gp(vUv,5.)+.5*gp(vUv,11.),gp(vUv+.5,5.)+.5*gp(vUv+.5,11.))*.075; float a=pow(1.-smoothstep(0.,.55,cv(vUv+w,6.)),2.6), b=pow(1.-smoothstep(0.,.6,cv(vUv+w*1.5+.3,11.)),2.4); fragColor=vec4(sat(a+.45*b),.5+.8*gp(vUv,7.)+.4*gp(vUv,17.),.5+.7*gp(vUv+.2,31.),1.); }`;
export const RAYS = HEAD + /* glsl */`
void main(){ vec3 d=normalize(vec3((vUv.x-.5)*ASP/F,(vUv.y-.5)/F,-1.)); float s=0.,w=0.; float tm=d.y>.01?min(24.,YS/d.y):24.; float j=hash21(gl_FragCoord.xy); const int N=26; for(int i=0;i<N;i++){ float q=(float(i)+j)/float(N), t=1.5+(tm-1.5)*q; vec3 p=d*t; float c=caus(toSurf(p)*.62,2.6); c=smoothstep(.17,.62,c); float att=exp(-t*.075)*exp(-(YS-p.y)*.17); s+=c*att; }
  fragColor=vec4(s*(tm-1.5)/float(N)*.16); }`;
export const BACK = HEAD + /* glsl */`
uniform sampler2D tTop,tAmb,tMask,tDist,tRays;
void main(){ vec2 uv=vUv+vec2(sin(uT*.37+vUv.y*11.),cos(uT*.31+vUv.x*9.))*.0005; vec3 d=normalize(vec3((uv.x-.5)*ASP/F,(uv.y-.5)/F,-1.)); vec3 bg=deepC(d);
  if(d.y>.04){ float t=YS/d.y; vec3 p=d*t; float lo=clamp(log2(t*.16),0.,5.); vec2 q=p.xz+.35*vec2(textureLod(tC,p.xz*.05+uC.xy,lo).g,textureLod(tC,p.zx*.05+uC.zw,lo).g); float h1=textureLod(tC,q*.062+uC.zw*2.,lo).g,h2=textureLod(tC,mat2(.6,.8,-.8,.6)*q*.13-uC.xy*3.,lo).g,h3=textureLod(tC,q*.12+uC.xy*4.,lo).b; float c=pow(sat(1.-abs(h1*.6+h2*.4-.5)*3.6),3.); float l=sat(.10+.55*h1*h2+.25*h2*h3+.42*c); vec3 g=normalize(vec3(.10,.62,-1.)); float hot=pow(max(dot(d,g),0.),18.); vec3 s=mix(vec3(.005,.070,.150),vec3(.13,.50,.62)*(.65+1.9*hot),l*l)*uLight+vec3(.35,.60,.62)*uLight*hot*c*c*.7; bg=mix(bg,s,exp(-t*.105)*smoothstep(.04,.16,d.y)); }
  float cov=texture(tMask,uv).r,zf=99.; vec3 col=bg;
  if(cov>.004){ float zl=dst(tDist,uv,d); zf=zl; vec3 a=texture(tTop,uv).rgb,b=texture(tAmb,uv).rgb; a*=a; b*=b; vec3 p=d*zl; float c=caus(toSurf(p)*.95,clamp(log2(zl*.16),0.,5.)); float depthA=1.; vec3 L=vec3(.80,1.05,1.08)*uLight; vec3 r=a*L*(.22+2.3*c)*.80*exp(-max(zl-5.,0.)*.05)+b*vec3(.62,.70,.76)*uLight*(.55+.5*exp(-zl*.12)); float sl=dot(r,vec3(.3,.5,.2)); r=max(mix(vec3(sl),r,1.35),0.); col=mix(bg,sea(r,d,zl*.55+zl*zl*.016),cov); }
  vec2 rp=vec2(1./480.,1./270.)*.75; float ry=.25*(texture(tRays,vUv+rp).r+texture(tRays,vUv-rp).r+texture(tRays,vUv+vec2(rp.x,-rp.y)).r+texture(tRays,vUv+vec2(-rp.x,rp.y)).r); col+=vec3(.040,.235,.330)*ry*uLight*1.15*mix(1.,.55,cov*exp(-zf*.055));
  float zp=dst(tDist,uv,d)*-d.z; gl_FragDepth=cov>.5?1.-.2/max(zp,.5):1.; fragColor=vec4(col,1); }`;

export const FISH_V = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; in vec3 position,normal; in vec3 aP; in vec4 iA,iB,iC; out vec3 vN,vW,vL; out vec3 vP; out vec3 vU; flat out vec4 vI; // aP: s along, side/height, part ; iA pos,size ; iB dir,phase ; iC roll,curve,seed,vis
float sat(float x){return clamp(x,0.,1.);}
void main(){ float s=aP.x; vec3 p=position,n=normal; float A=(.010+.105*s*s)*(1.-.25*sat(iC.y*iC.y)); float ph=iB.w-s*4.2; float bend=A*sin(ph)+iC.y*(s-.35)*(s-.35)*.35; float db=(.21*s*sin(ph)-4.2*A*cos(ph)+iC.y*(s-.35)*.7); p.z+=bend; n=normalize(vec3(n.x+n.z*db,n.y,n.z)); // body wave travels to the tail
  if(aP.z>1.5) p.z+=.02*sin(iB.w*.7)*aP.y;
  vec3 f=normalize(iB.xyz), r0=normalize(cross(f,vec3(0,1,0))), u0=cross(r0,f); float c=cos(iC.x),q=sin(iC.x); vec3 u=u0*c+r0*q, r=r0*c-u0*q; float S=iA.w*iC.w; vW=iA.xyz+(f*p.x+u*p.y+r*p.z)*S; vN=f*n.x+u*n.y+r*n.z; vU=u; vL=position; vP=aP; vI=vec4(iC.z,iA.w,iC.w,0.); if(iC.w<.02){ gl_Position=vec4(2.,2.,2.,1.); return; }
  gl_Position=vec4(2.*1.2*vW.x/1.7777778,2.*1.2*vW.y,-vW.z-.4,-vW.z); }`;
export const FISH_F = HEAD + /* glsl */`
in vec3 vN,vW,vL,vP,vU; flat in vec4 vI; uniform int uKind;
void main(){ float dist=length(vW); vec3 V=-vW/dist, n=normalize(vN); if(dot(n,V)<0.) n=-n; float s=vP.x,h=vL.y; bool fin=vP.z>.5;
  vec3 back,flank,belly; float mir=.7; float hh=h/.13;
  if(uKind==0){ back=vec3(.035,.075,.085); flank=vec3(.46,.52,.52); belly=vec3(.62,.66,.64); mir=.85; }
  else if(uKind==1){ back=vec3(.05,.17,.30); flank=vec3(.16,.42,.58); belly=vec3(.60,.58,.56); mir=.45; }
  else if(uKind==2){ back=vec3(1.0,.26,.07); flank=vec3(1.1,.40,.16); belly=vec3(1.0,.62,.46); mir=.05; }
  else { back=vec3(.10,.12,.11); flank=vec3(.36,.39,.36); belly=vec3(.48,.50,.48); mir=.45; }
  float t=hh+.10*sin(s*20.)*.2; vec3 al=mix(belly,flank,smoothstep(-.75,-.25,t)); al=mix(al,back,smoothstep(.10,.62,t));
  if(uKind==1){ al=mix(al,vec3(.72,.58,.08),smoothstep(.05,.02,abs(h-.030-.01*s))*smoothstep(.12,.3,s)); if(fin&&s>.8) al=vec3(.62,.52,.10); }
  if(uKind==3) al*=.78+.40*vnoise(vec2(s*14.+vI.x*9.,h*40.));
  float sc=vnoise(vec2(s*150.,h*230.)); al*=.90+.2*sc; al*=1.-.35*smoothstep(.012,.0,abs(s-.235+.25*h*h*8.))*step(abs(hh),.7); // gill edge
  if(fin){ al=mix(al,mix(back,flank,.45),.7); al*=.75+.5*smoothstep(.2,.8,fract(vP.y*9.+s*22.)); mir*=.15; }
  float ey=length((vec2(s,h)-vec2(.082,.022))*vec2(1.,1.)); bool eb=!fin&&abs(n.y)<.8;
  if(eb&&ey<.021){ al=ey<.0115?vec3(.004):vec3(.42,.42,.34); mir=.1; }
  float up=n.y*.5+.5; vec3 amb=mix(vec3(.010,.060,.100),vec3(.10,.42,.54),up*up)*uLight; float c=caus(toSurf(vW)*.95,1.2); vec3 L=vec3(.62,.92,.92)*uLight*(.25+2.2*c)*exp(-(YS-vW.y)*.10); vec3 col=al*(amb*1.25+L*sat(dot(n,SUN)*.9+.12));
  vec3 R=reflect(-V,n); float g=sat(R.y); vec3 env=deepC(R)*1.15+vec3(.34,.62,.66)*uLight*pow(g,3.)*(.5+1.4*c); float fr=mir*(.55+.45*pow(1.-sat(dot(n,V)),3.))*(1.-smoothstep(.25,.7,t)*.75); col=mix(col,env*mix(vec3(1.),al*1.8,.45),fr); col+=vec3(.55,.8,.8)*uLight*mir*pow(sat(dot(n,normalize(V+SUN))),40.)*(.3+c); // flank flash
  col+=al*vec3(.05,.22,.26)*uLight*pow(1.-sat(dot(n,V)),3.)*up; fragColor=vec4(sea(col,-V,dist*.72),1.); }`;
export const RAY_V = /* glsl */`precision highp float; in vec3 position,normal; out vec3 vW,vL,vN,vM; uniform vec4 uRP,uRD; uniform float uFl; // eagle ray: x forward, z span
vec3 flap(vec3 p){ float a=abs(p.z), w=sin(uFl-a*1.25-p.x*.45); p.y+=a*a*(.36*w+.05)+.03*a*w; p.y+=.10*a*a*a*sin(uFl-1.9)*(1.-.5*p.x); p.z*=1.-.09*w*w*a; float L=max(0.,-p.x-.5); p.y+=.05*sin(uFl*.5+p.x*2.)*L-.02*L*L; p.z+=.06*sin(uFl*.31+p.x*1.6)*L; return p; }
void main(){ vec3 p=flap(position), t=normalize(abs(normal.x)<.8?cross(normal,vec3(1,0,0)):cross(normal,vec3(0,0,1))), q=cross(normal,t); const float e=.004; vec3 m=normalize(cross(flap(position+t*e)-p,flap(position+q*e)-p));
  vec3 f=normalize(uRD.xyz), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f); float c=cos(uRD.w),s=sin(uRD.w); vec3 u2=u*c+r*s,r2=r*c-u*s; vW=uRP.xyz+(f*p.x+u2*p.y+r2*p.z)*uRP.w; vN=f*m.x+u2*m.y+r2*m.z; vL=position; vM=normal; gl_Position=vec4(2.*1.2*vW.x/1.7777778,2.*1.2*vW.y,-vW.z-.4,-vW.z); }`;
export const RAY_F = HEAD + /* glsl */`
in vec3 vW,vL,vN,vM; uniform vec4 uRD; void main(){ float dist=length(vW); vec3 V=-vW/dist,n=normalize(vN), g=cross(dFdx(vW),dFdy(vW)); if(dot(g,V)<0.) g=-g; if(dot(n,g)<0.) n=-n; float a=abs(vL.z); float top=smoothstep(-.10,.18,normalize(vM).y); if(vL.x<-.56) top=1.;
  vec3 v=voronoi(vL.xz*vec2(12.,13.)); float sp=smoothstep(.30,.20,v.x)*step(.22,v.z)*smoothstep(.95,.80,a)*smoothstep(-.60,-.45,vL.x)*smoothstep(.50,.36,vL.x); vec3 al=mix(vec3(.62,.64,.61),mix(vec3(.050,.062,.072)*(.85+.3*vnoise(vL.xz*5.)),vec3(.50,.54,.52),sp*.8),top); al*=mix(1.-.25*smoothstep(.75,1.,a),1.,top);
  { float gl=smoothstep(.012,.004,abs(abs(fract((vL.x-.02)*18.)-.5)-.5)*.055)*step(.02,vL.x)*step(vL.x,.27)*smoothstep(.018,.010,abs(a-.105)); al*=1.-.55*gl*(1.-top); } // gill slits underneath
  float ey=length(vec2(vL.x-.405,(vL.y-.022)*1.1)); if(a>.075&&a<.2&&ey<.026) al=ey<.016?vec3(.004):vec3(.20,.21,.18);
  float c=caus(toSurf(vW)*.95,1.), up=n.y*.5+.5; vec3 col=al*(mix(vec3(.012,.07,.11),vec3(.10,.42,.54),up*up)*uLight*1.25+vec3(.62,.92,.92)*uLight*(.25+2.*c)*exp(-(YS-vW.y)*.1)*sat(dot(n,SUN)*.92+.08)); col+=al*vec3(.02,.09,.11)*uLight*(1.-top); col+=vec3(.10,.34,.40)*uLight*pow(1.-sat(dot(n,V)),4.)*up*.35; col+=vec3(.5,.8,.8)*uLight*pow(sat(dot(n,normalize(V+SUN))),28.)*.10*(.3+c)*top; fragColor=vec4(sea(col,-V,dist*.72),1.); }`;
export const DUST_V = /* glsl */`precision highp float; in vec3 position; in vec4 aR; out float vA; uniform float uT,uH; void main(){ float z=.9+9.*aR.x*aR.x; vec2 B=vec2(z*1.7,z*1.1); vec2 p=mod(position.xy*B+vec2(uT*.02*(aR.y-.3)+.05*sin(uT*.21+aR.z*30.),-uT*.011*(.4+aR.w)+.04*sin(uT*.17+aR.y*30.)),B)-B*.5; vec2 s=vec2(1.2*p.x/z/1.7777778,1.2*p.y/z); float px=(.0009+.0016*aR.w)*1.2/z*uH*2.; vA=min(1.,px*px/2.2)*exp(-z*.14)*(.55+.45*sin(uT*.4*(aR.y+.4)+aR.z*40.))*smoothstep(-.75,.4,s.y*2.+.3); gl_Position=vec4(s*2.,0.,1.); gl_PointSize=max(px,1.5)+1.; }`;
export const DUST_F = /* glsl */`in float vA; uniform float uLight; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=smoothstep(1.,.1,dot(q,q))*vA*.5; fragColor=vec4(vec3(.30,.62,.66)*uLight*a,0.); }`;

// Green sea turtle, distance field. local x forward, y up, z right
export const TURTLE = HEAD + /* glsl */`
uniform vec4 uTP,uTR; uniform float uA,uPx; uniform sampler2D tDist,tMask; // pos,flap ; yaw,pitch,roll
vec3 loc(vec3 w){ float a=uTR.x; w.xz=vec2(cos(a)*w.x+sin(a)*w.z,-sin(a)*w.x+cos(a)*w.z); a=uTR.y; w.xy=vec2(cos(a)*w.x+sin(a)*w.y,-sin(a)*w.x+cos(a)*w.y); a=uTR.z; w.yz=vec2(cos(a)*w.y+sin(a)*w.z,-sin(a)*w.y+cos(a)*w.z); return w; }
float blade(vec3 p,float L,float c,float th,float sweep){ float t=sat(p.x/L); p.z+=sweep*t*t*L; float w=c*sqrt(max(1.-t*t*.96,0.))*(.62+.62*t*(1.-t)*1.6+.25*(1.-t)); float dx=max(max(-p.x,p.x-L),0.); vec2 q=vec2(max(abs(p.z)-w*.80,0.),p.y); return length(vec3(q,dx))-th*(1.1-.7*t)-.004; }
float map(vec3 p,out float id){ float side=sign(p.z); vec3 q=vec3(p.xy,abs(p.z)); float tap=1.-.26*smoothstep(.0,-.5,p.x)-.05*smoothstep(.2,.5,p.x); 
  float sh=sdEllipsoid(vec3(p.x,p.y-.0,p.z/tap),vec3(.50,.185,.40)); sh=max(sh,-(p.y+.045)); sh=sh*.8; float rim=length(vec2(length(vec2(p.x/.505,p.z/(.41*tap)))-1.,(p.y+.035)*2.6))*.36-.016; sh=smin(sh,rim,.03); id=0.; float d=sh;
  float pl=sdEllipsoid(p-vec3(.02,-.055,0),vec3(.44,.075,.32*tap)); if(pl<d) id=2.; d=smin(d,pl,.02);
  vec3 h=p-vec3(.46,-.01,0); float nod=.06*sin(uTP.w*.5); h.y-=nod*.4*sat(h.x*4.); float nk=sdCapsule(h,vec3(-.06,-.01,0),vec3(.13,.03,0),.066); float hd=sdEllipsoid(h-vec3(.20,.045,0),vec3(.105,.066,.060)); hd=smin(hd,sdEllipsoid(h-vec3(.275,.030,0),vec3(.045,.036,.034)),.03); float nh=smin(nk,hd,.04); if(nh<d) id=hd<nk?3.:1.; d=smin(d,nh,.02);
  // power stroke: down and back, feathered up
  float fl=uTP.w, el=.12+.72*sin(fl), sw=.42+.34*sin(fl+1.2), tw=-.55*cos(fl); vec3 f=q-vec3(.30,-.03,.27); f=vec3(f.z,f.y,-f.x); { float c=cos(sw),s=sin(sw); f.xz=vec2(c*f.x+s*f.z,-s*f.x+c*f.z); c=cos(el);s=sin(el); f.xy=vec2(c*f.x+s*f.y,-s*f.x+c*f.y); float be=.35*sin(fl-1.)*sat(f.x)*sat(f.x)*1.6; f.y-=be; c=cos(tw);s=sin(tw); f.yz=vec2(c*f.y+s*f.z,-s*f.y+c*f.z); }
  float fb=blade(f,.66,.115,.022,.34)*.8; if(fb<d) id=4.; d=smin(d,fb,.03);
  vec3 k=q-vec3(-.36,-.05,.17); k=vec3(-k.x*.80+k.z*.6,k.y,k.z*.80+k.x*.6); { float a=.18*sin(fl*.5+1.5*side); float c=cos(a),s=sin(a); k.xy=vec2(c*k.x+s*k.y,-s*k.x+c*k.y); } float hb=blade(k,.27,.085,.018,.12)*.8; if(hb<d) id=4.5; d=smin(d,hb,.025);
  float tl=sdCapsule(p,vec3(-.44,-.05,0),vec3(-.56,-.06,0),.018); d=smin(d,tl,.02); return d; }
void main(){ vec3 rd=normalize(vec3((vUv.x-.5)*ASP/F,(vUv.y-.5)/F,-1.)); float tc=dot(uTP.xyz,rd); if(length(rd*tc-uTP.xyz)>1.12){ fragColor=vec4(0); return; } float zd=dst(tDist,vUv,rd); if(texture(tMask,vUv).r<.5) zd=99.;
  vec3 o=loc(-uTP.xyz), r=loc(rd), S=loc(SUN); float t=tc-1.1,id,md=1.,mt=t,pw=tc/(F*uPx); bool hit=false; for(int i=0;i<60;i++){ float d=map(o+r*t,id); if(d<md){md=d;mt=t;} if(d<.0016){hit=true;break;} t+=d*.9; if(t>tc+1.1) break; } float cov=hit?1.:smoothstep(pw*1.1,0.,md); if(cov<.01){ fragColor=vec4(0); return; } if(!hit) t=mt;
  vec3 p=o+r*t,V=-r; float i2; vec2 e=vec2(.004,0); vec3 n=normalize(vec3(map(p+e.xyy,i2)-map(p-e.xyy,i2),map(p+e.yxy,i2)-map(p-e.yxy,i2),map(p+e.yyx,i2)-map(p-e.yyx,i2))); map(p,id); vec3 al;
  if(id<.5&&p.y>-.045){ // carapace: central, costal and marginal scutes
    vec2 u=p.xz; float az=abs(u.y); float rr=length(vec2(u.x/.505,u.y/.41)); float x1=u.x*5.1+(az>.115?.5:0.); float cx=fract(x1)-.5; float hexw=.115+.028*(1.-abs(cx)*4.)*1.; float seam=min(abs(cx+.5),abs(cx-.5))/5.1; seam=min(seam,abs(az-hexw)); if(rr>.86){ float an=atan(u.y/.41,u.x/.505)*4.0; seam=min(abs(fract(an)-.5)*.09,abs(rr-.86)*.4); } vec2 cc=vec2(cx,az>.115?(az-.24)*4.:az*4.); float ang=atan(cc.y,cc.x), l=length(cc); float ray=.5+.5*sin(ang*13.+5.*vnoise(vec2(l*6.,floor(x1)*3.+az*2.))); al=mix(vec3(.115,.070,.032),vec3(.34,.235,.10),ray*smoothstep(.05,.5,l)*.85); al*=.75+.5*vnoise(p*34.); al=mix(vec3(.030,.024,.018),al,smoothstep(.001,.0065,seam)); al=mix(al,vec3(.12,.16,.08),.25*vnoise(p*7.)); }
  else if(id>1.5&&id<2.5) al=vec3(.52,.47,.33)*(.85+.3*vnoise(p*20.));
  else { vec3 vv=voronoi(id>3.5?vec2(p.x*26.+p.z*8.,p.z*24.):vec2(p.x*38.,atan(p.z,p.y-.02)*4.)); float sm=smoothstep(.02,.12,vv.y-vv.x); al=mix(vec3(.46,.42,.28),vec3(.085,.075,.045)*(.7+.7*vv.z),sm); al=mix(al,vec3(.50,.46,.34),smoothstep(-.02,-.09,p.y)*.6); if(length(vec3(p.x-.685,p.y-.050,abs(p.z)-.052))<.0165) al=vec3(.004); }
  vec3 w=rd*t; float c=caus(toSurf(w)*.95,.5), nl=sat(dot(n,S)), up=dot(n,loc(vec3(0,1,0)))*.5+.5; float ao=sat(.35+.65*sat(map(p+n*.09,i2)/.09)); vec3 col=al*(mix(vec3(.018,.09,.13),vec3(.13,.46,.56),up)*1.25*ao+vec3(.80,1.05,1.0)*(.30+2.4*c)*nl*exp(-(YS-w.y)*.10))*uLight; col+=vec3(.16,.42,.46)*uLight*pow(1.-sat(dot(n,V)),4.)*up*.35;
  float a=cov*uA*smoothstep(-.3,.1,zd-t); fragColor=vec4(sea(col,rd,t*.75)*a,a); }`;
