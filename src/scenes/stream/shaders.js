export const HEAD = /* glsl */`
#define F 1.25
#define VH .66
#define HC 1.25
#define ASP 1.7777778
uniform float uT,uLevel; uniform vec4 uP1,uP2; // moving patterns, wrapped on the cpu
uniform vec4 uAdv; // current phases for three time constants, chop clock
uniform vec4 uSpr,uDive; // spring x,z ; dive x,z,age,amount
vec2 wpos(vec2 uv){ float z=F*HC/max(VH-uv.y,.02); return vec2((uv.x-.5)*ASP*z/F,z); }
vec2 wscr(vec2 p){ return vec2(.5+p.x*F/p.y/ASP,VH-F*HC/p.y); }
vec3 dec(vec3 t){ return 2.*pow(t,vec3(2.4)); }
`;
// tileable noise pack: r,g = gradient of a smooth height field, b = streaks, a = soft blobs; second: caustic net
export const NOISE = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec2 gh(vec2 i,vec2 n){ float a=hash21(mod(i,n)+n.x*1.3)*TAU; return vec2(cos(a),sin(a)); }
float gp(vec2 u,vec2 n){ vec2 p=u*n,i=floor(p),f=fract(p),v=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(gh(i,n),f),dot(gh(i+vec2(1,0),n),f-vec2(1,0)),v.x),mix(dot(gh(i+vec2(0,1),n),f-vec2(0,1)),dot(gh(i+1.,n),f-1.),v.x),v.y); }
float hf(vec2 u){ return gp(u,vec2(5.))+.55*gp(u+.3,vec2(11.))+.30*gp(u+.7,vec2(23.))+.14*gp(u+.1,vec2(47.)); }
float cv(vec2 u,float n){ vec2 p=u*n,i=floor(p),f=fract(p); float a=8.,b=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+hash22(mod(i+g,n)+n)-f; float d=length(r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return b-a; }
void main(){ float e=1./1024.; float h=hf(vUv); vec2 g=vec2(hf(vUv+vec2(e,0))-h,hf(vUv+vec2(0,e))-h)/e;
  float st=.5+.62*gp(vUv,vec2(24.,3.))+.42*gp(vUv+.4,vec2(61.,6.))+.26*gp(vUv+.2,vec2(131.,11.)); float bl=.5+.8*gp(vUv,vec2(4.))+.45*gp(vUv+.6,vec2(9.))+.25*gp(vUv,vec2(21.));
  vec2 w=vec2(gp(vUv,vec2(6.)),gp(vUv+.5,vec2(6.)))*.07; float c=pow(1.-smoothstep(0.,.42,cv(vUv+w,7.)),2.2)+.5*pow(1.-smoothstep(0.,.5,cv(vUv+w*1.6+.3,13.)),2.); float fo=.5+.7*gp(vUv,vec2(40.))+.5*gp(vUv,vec2(90.));
  o0=vec4(g*.035,st,bl); o1=vec4(c,fo,cv(vUv+w,31.),1.); }`;
export const GRID = `
#define GX vec2(-7.2,1.9)
#define GS vec2(15.36,9.6)
vec3 cur(sampler2D tx,vec2 W){ vec3 q=textureLod(tx,(W-GX)/GS,0.).rgb; vec2 v=q.rg*2.-1.0039; return vec3(v*abs(v),q.b); }
`;
export const FRAME = HEAD + GRID + /* glsl */`
uniform sampler2D tPlate,tFlow,tMask,tN,tC; uniform vec4 uStone[14]; uniform vec4 uStoneV[14]; uniform vec4 uRing[7];
float ring(float r,float age,float sp,float k,float w){ float x=r-age*sp; return cos(x*k)*exp(-x*x*w)*step(0.,age); }
vec2 gW1,gW2;
// carry a pattern along the current: two overlapping copies that restart at different moments from place to place
vec4 carry(sampler2D tx,vec2 W,vec2 v,float ph,float T,float k,float seed){ float p=ph+seed; float c0=floor(p),f0=p-c0,c1=floor(p+.5),f1=p+.5-c1; vec2 o0=vec2(.371,.617)*mod(c0,64.),o1=vec2(.593,.283)*mod(c1,64.)+.41; float w=1.-abs(2.*f0-1.);
  vec4 a=textureGrad(tx,(W-v*T*(f0-.5))*k+o0,gW1*k,gW2*k), b=textureGrad(tx,(W-v*T*(f1-.5))*k+o1,gW1*k,gW2*k); float iv=1./sqrt(w*w+(1.-w)*(1.-w)); return vec4(.5+(mix(b,a,w).ba-.5)*iv,mix(b.rg,a.rg,w)*iv); } // zw: slopes with constant energy, so nothing pulses
void main(){ vec2 uv=vUv; vec3 m=texture(tMask,uv).rgb; float pool=m.r;
  vec2 dq=vec2(uv.x*ASP,uv.y)*1.0; float sway=.0015*sin(uT*.7)+.003*sin(uT*.23); float dp=texture(tN,dq*.9+uP2.xy+sway).a*.6+texture(tN,dq*2.3-uP2.xy*1.4+sway*2.).a*.4;
  vec2 q=uv,sl=vec2(0),W=wpos(uv),rs=vec2(0); float dome=0.,foam=0.,E=0.; gW1=dFdx(W); gW2=dFdy(W);
  if(pool>.004){ // --- clear pool with a real current
    vec3 cu=cur(tFlow,W); vec2 v=cu.xy; float sp=length(v); v*=min(1.,.6/max(sp,.01)); E=cu.z*mix(.55,1.35,uLevel); float seed=textureLod(tN,W*.085,2.).a*2.3+textureLod(tN,W*.031+.3,0.).a*3.; float run=smoothstep(.03,.32,sp);
    vec4 A=carry(tN,W,v,uAdv.x,1.6,.52,seed), B=carry(tN,W,v,uAdv.y,1.0,1.45,seed*1.7+.3);
    float chop=smoothstep(.12,1.,E); float calm=mix(.085,.46,run)+.80*chop; sl=A.zw*calm*.60+B.zw*(calm*.30+.07*run);
    if(chop>.01){ vec2 c1=texture(tN,rot2(.7)*W*.8+vec2(uAdv.w*.21,uAdv.w*.09)).rg*rot2(.7), c2=texture(tN,rot2(2.6)*W*.93+vec2(uAdv.w*.19,-uAdv.w*.12)).rg*rot2(2.6); sl+=(c1+c2)*.62*chop; } // short waves crossing each other near the falls
    // standing waves: a bow ripple and a V behind every stone that splits the current
    for(int i=0;i<14;i++){ vec4 S=uStone[i],D=uStoneV[i]; vec2 d=(W-S.xy)/S.z; if(dot(d,d)>64.||D.z<.02) continue; vec2 n=D.xy; float al=dot(d,n),la=dot(d,vec2(-n.y,n.x)),ab=abs(la); la+=A.z*.10; float wob=A.x*.9; vec2 g=vec2(0);
      float x=ab-(1.02+.36*max(al,0.)); float arm=exp(-x*x*3.2)*exp(-max(al,0.)*.42)*smoothstep(-1.1,.4,al); g+=(vec2(-n.y,n.x)*sign(la)-n*.36)*sin(x*7.5+wob)*arm;
      float r=length(d); float bow=exp(-max(r-1.,0.)*2.6)*smoothstep(.1,-.8,al/max(r,.01))*step(.8,r); g+=d/max(r,.01)*sin((r-1.)*11.+wob)*bow;
      sl+=g*D.z*mix(.55,1.35,uLevel)*(.7+.6*B.x); foam+=arm*smoothstep(.12,.45,D.z)*smoothstep(1.,.0,al*.4)*.10; }
    // spring: water wells up unevenly; each push sends out its own fading ring, drifting with the current
    vec2 s0=sl; float amp=mix(.6,1.3,uLevel); { vec2 d=W-uSpr.xy; float r=length(d*vec2(1.,1.12)+A.zw*.05); dome=exp(-r*r*26.)*amp; if(r<1.8){ vec2 t1=texture(tN,d*1.1-normalize(d+1e-3)*.0+vec2(uAdv.w*.05,0.)).rg, t2=texture(tN,rot2(1.3)*d*1.9-vec2(0.,uAdv.w*.07)).rg; sl+=(t1+t2)*.50*exp(-r*r*16.)*amp; } }
    for(int i=0;i<7;i++){ vec4 g=uRing[i]; if(g.w<.004) continue; vec2 d=W-g.xy; float r=length(d); if(r>g.z*.5+.5) continue; float an=dot(d/max(r,.01),vec2(cos(g.w*91.),sin(g.w*91.))); float rr=r*(1.+.07*an)+A.z*.025; float x=rr-g.z*.34-.03; sl+=d/max(r,.03)*cos(x*(34.-min(g.z,1.6)*9.))*exp(-x*x*(70./(1.+g.z*2.2)))*g.w*amp*(.62+.38*an); }
    if(uDive.w>0.){ vec2 d=W-uDive.xy; float r=length(d); float A0=uDive.z; sl+=d/max(r,.02)*uDive.w*(ring(r,A0,.62,30.,28.)*.55*exp(-A0*.55)+ring(r,A0*.8,.45,44.,60.)*.4*exp(-A0*.8)+ring(r,A0-.45,.55,34.,40.)*.35*exp(-A0*.6)); }
    rs=sl-s0; float near=smoothstep(3.6,1.2,W.y); vec2 off=clamp(vec2(sl.x,sl.y*.55),-.8,.8)*.0095*mix(.45,1.5,near); q=uv+off*m.r; // the bed itself never moves
    // foam born at the foot of the falls, combed out and thinned by the current
    float dn=smoothstep(.16,1.,E); vec4 K=carry(tN,W*vec2(1.,1.),v,uAdv.z,2.4,1.25,seed+.7); float lace=K.x*.36+K.y*.38+B.x*.16+B.y*.24; foam+=smoothstep(1.02-.62*dn,1.22-.55*dn,lace+.12*B.x)*dn; }
  vec3 c=dec(texture(tPlate,q).rgb); float L=luma(c), warm=c.r/(c.b+.02);
  if(pool>.004){ // light on and in the water
    float sunbed=smoothstep(.10,.34,L)*smoothstep(1.6,3.2,warm); vec2 cq=W+sl*.06; float cu=min(texture(tC,cq*.62+uP1.xy).r,texture(tC,rot2(.8)*cq*.71-uP1.zw).r)*2.3; float cg=smoothstep(7.,2.,W.y);
    c*=1.+(cu-.42)*cg*pool*(.30+1.15*sunbed)*(.65+.5*uLevel); c+=vec3(.75,.55,.30)*cu*cu*sunbed*.10*pool;
    vec3 V=normalize(vec3(-W.x,HC,-W.y)); vec3 N=normalize(vec3(-sl.x*.35,1.,-sl.y*.35)); float fr=fresnel(max(dot(V,N),0.),.02); float el=(VH-uv.y)*1.25-sl.y*.10; vec2 ruv=vec2(uv.x+sl.x*.045,.62+.36*sat(el)); vec3 rf=dec(textureLod(tPlate,vec2(clamp(ruv.x,.02,.98),clamp(ruv.y,.6,.985)),2.5).rgb); rf=rf*1.4+vec3(.42,.47,.40)*smoothstep(.45,1.05,el+.45*texture(tN,vec2(uv.x*1.3+sl.x*.05,.3)).a);
    vec3 N0=vec3(0,1,0); float fr0=fresnel(max(dot(V,N0),0.),.02); c+=(rf*fr*1.25-rf*fr0*.55)*pool*.9;
    float g=dot(sl,normalize(vec2(.35,.9))); float gl=smoothstep(.42,.90,g*.9)*smoothstep(9.8,3.,W.y); c+=vec3(1.,.93,.78)*gl*.50*pool*(.35+smoothstep(.45,.7,dp));
    c+=vec3(.50,.55,.55)*smoothstep(.10,.75,g)*sat(E)*.16*pool; c*=1.-.30*smoothstep(.10,.75,-g)*sat(E*1.2)*pool;
    float rl=dot(rs,vec2(.30,.95)); c*=1.-pool*.55*sat(-rl*3.); c+=pool*vec3(.46,.49,.42)*(1.-exp(-max(rl,0.)*3.))*.46; c=mix(c,c*1.10+vec3(.045,.055,.052),dome*pool*.9);
    c=mix(c,vec3(.50,.54,.55)*(.55+.6*dp),sat(foam)*.50*pool); }
  if(m.g>.02){ float hi=smoothstep(.30,.95,L)*m.g; float tw=texture(tN,uv*vec2(7.,9.)+vec2(uP2.z*.23,uP2.z*.31)).b; c*=1.+hi*(tw*2.-.95)*1.0; float fi=texture(tN,vec2(uv.x*2.2+uv.y*3.1,uv.y*7.+uv.x*1.6)+vec2(0.,uP2.z*.45)).b; c+=vec3(.5,.52,.52)*m.g*smoothstep(.72,.95,fi)*smoothstep(.10,.4,L)*.22*(.5+uLevel); }
  // churn at the foot: patches flare up, spread outward and die within half a second, each on its own beat
  if(m.b>.01){ vec2 P=vec2(uv.x*ASP,uv.y*2.6); float sd=texture(tN,P*2.1).a*9.+texture(tN,P*7.).a*6.; vec2 dir=vec2(sin(sd*7.),.8*cos(sd*5.)); float p=uAdv.w*1.9+sd,c0=floor(p),f0=p-c0,c1=floor(p+.5),f1=p+.5-c1,w=1.-abs(2.*f0-1.); float a=texture(tC,P*2.6-dir*.022*f0+mod(c0,61.)*vec2(.37,.61)).g, b=texture(tC,P*2.6-dir*.022*f1+mod(c1,61.)*vec2(.59,.28)).g; float x=.5+(mix(b,a,w)-.5)/sqrt(w*w+(1.-w)*(1.-w)); float ch=m.b*(.30+.95*uLevel); c+=vec3(.56,.60,.62)*ch*(.14+smoothstep(.40,.95,x+ch*.3))*.46; }
  { vec2 a=vec2((uv.x-.555)*ASP*1.15,(uv.y-.535)*2.4), b=vec2((uv.x-.41)*ASP*1.6,(uv.y-.43)*3.2); float mi=exp(-dot(a,a)*9.)+.45*exp(-dot(b,b)*14.); float mn=texture(tN,vec2(uv.x*1.1,uv.y*.9)+vec2(uP2.x*2.,-uP2.z*.045)).a; c+=vec3(.34,.37,.36)*mi*smoothstep(.25,.9,mn)*mix(.06,.30,uLevel); }
  float sunny=smoothstep(.12,.55,luma(c)); c*=1.+sunny*(smoothstep(.30,.70,dp)*.55-.30);
  { vec2 o=vec2(.60,1.12); vec2 d=vec2((uv.x-o.x)*ASP,uv.y-o.y); float an=atan(d.x,-d.y); float sh=texture(tN,vec2(an*.9+uP2.x*.35,.2+uP2.y*.2)).a; sh=smoothstep(.45,.95,sh)*smoothstep(1.05,.1,length(d))*smoothstep(-.75,-.1,an)*smoothstep(.6,.1,an); c+=vec3(.62,.56,.38)*sh*.10; }
  fragColor=vec4(c,1); }`;
// --- falling water: thin sheets laid over the photograph. They only brighten or dim the water that is there, so the rock never slides.
// vT = seconds since the water left the lip: a pattern in (vT - time) falls with true acceleration and stretches by itself.
export const FALL_V = /* glsl */`precision highp float; in vec3 position; in vec4 aF,aG; out vec4 vF,vG; out vec2 vUv; void main(){ vF=aF; vG=aG; vUv=position.xy; gl_Position=vec4(position.xy*2.-1.,0.,1.); }`; // aF: seconds, px across, 0..1 across, 0..1 along; aG: kind, seed, strength, photo cover
export const FALL_F = HEAD + /* glsl */`
in vec4 vF,vG; in vec2 vUv; uniform sampler2D tFallW,tPlate; uniform vec4 uFt; // clocks folded to 1024 lattice steps
float vp(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float y0=mod(i.y,1024.),y1=mod(i.y+1.,1024.); return mix(mix(hash21(vec2(i.x,y0)),hash21(vec2(i.x+1.,y0)),f.x),mix(hash21(vec2(i.x,y1)),hash21(vec2(i.x+1.,y1)),f.x),f.y); }
void main(){ float tau=vF.x, X=vF.y+vG.y*137., slope=vG.x; vec2 fu=(vUv*vec2(1920.,1080.)-vec2(380.,400.))/vec2(920.,440.); float w0=texture(tFallW,fu).r;
  float vol=vp(vec2(X*.022+3.,uFt.w))-.5; float side=(vp(vec2(vG.y*9.+tau*2.6,uFt.w*3.1))-.5)*7.*smoothstep(0.,.35,tau); X+=side; if(slope>.5) X+=13.*(vp(vec2(X*.045+vG.y,vF.w*vG.w*.040))-.5)+6.*(vp(vec2(X*.13,vF.w*vG.w*.11+40.))-.5); // slow swelling, slight sway that grows with the drop
  float brk=smoothstep(.02,.40,tau);
  float a=vp(vec2(X*.085,tau*8.-uFt.x)), b=vp(vec2(X*.23+9.,tau*18.-uFt.y)), d=vp(vec2(X*.47+31.,tau*33.-uFt.z)), st=vp(vec2(X*.31+50.,tau*1.6));
  float n=a*.32+b*.40+d*.28; if(slope>.5){ float al=vF.w*vG.w; float sw=.5+.5*sin(al*.42+vp(vec2(X*.06,al*.05))*9.+(vp(vec2(X*.05,uFt.w*5.+3.))-.5)*1.6); n=(vp(vec2(X*.075,tau*8.-uFt.x))*.34+b*.40+vp(vec2(X*.30,tau*33.-uFt.z))*.26)*.88+.15*sw*vp(vec2(X*.11,al*.030-uFt.x)); } // rapids over the rock: humps that stay while water runs through
  float edge=smoothstep(0.,.13,vF.z)*smoothstep(1.,.87,vF.z)*smoothstep(0.,.05,vF.w)*smoothstep(1.,.93,vF.w);
  float th=mix(.60,.10,uLevel)-vol*.34; float w=smoothstep(th-.16,th+.34,w0+(st-.5)*.22+(b-.5)*.20*brk)*edge; // the outline narrows and widens with the water, frayed by the strands
  float con=mix(1.9,3.4,brk)*mix(1.,.62,slope); float mod1=clamp(1.+(n-.5)*con*1.35,.18,2.6); vec3 soft=dec(textureLod(tPlate,vUv,slope>.5?3.:1.6).rgb); if(slope>.5) soft=mix(soft,dec(textureLod(tPlate,vUv,0.).rgb),.42); float lum=luma(soft);
  // the water in the photograph is a long exposure: take its light, blur its fixed detail away and let the live strands carry it
  float rep=w*mix(.66,.74,slope)*mix(.6,1.,w0), keep=mix(1.,.40,w0*(1.-w)*edge)*(1.-rep); vec3 wc=mix(vec3(lum)*vec3(.94,1.,1.05),soft,.35);
  float th2=mix(.62,.46,uLevel)-vol*.12; vec3 add=wc*mod1*mix(.86,1.10,uLevel)*rep; add+=vec3(.60,.66,.70)*w*(smoothstep(th2,th2+.20,n)*(.10+.60*min(lum,.4))+.05*uLevel*n)*mix(.55,1.45,uLevel)*vG.z;
  fragColor=vec4(add,keep); }`;
// foam flecks and drifting leaves, carried by the same current on the cpu
export const TRC_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position; in vec4 aP; out vec4 vP; out float vS; uniform float uH; uniform sampler2D tMask;
#define F 1.25
#define VH .66
#define HC 1.25
void main(){ vec2 p=position.xy; vec2 s=vec2(.5+p.x*F/p.y/1.7777778,VH-F*HC/p.y); float m=textureLod(tMask,s,0.).r; vP=vec4(aP.x*m,aP.yzw); vS=HC/p.y; float sz=position.z*F/p.y*uH; gl_PointSize=vP.x<.01?0.:max(sz,1.6)+1.; vP.x*=min(1.,sz*sz/2.6); gl_Position=vec4(s*2.-1.,0.,1.); }`; // aP: alpha, angle, leaf?, seed
export const TRC_F = /* glsl */`in vec4 vP; in float vS; void main(){ vec2 q=(gl_PointCoord*2.-1.)*vec2(1.,-1.); q.y/=clamp(vS*1.15,.16,1.); float c=cos(vP.y),s=sin(vP.y); q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y); vec3 col; float a;
  if(vP.z>.5){ float hw=.42*sqrt(max(0.,1.-q.x*q.x))*(1.-.35*q.x); a=smoothstep(.10,-.06,abs(q.y)-hw); col=mix(vec3(.30,.145,.045),vec3(.44,.27,.09),vP.w)*(.65+.5*smoothstep(-.4,.4,q.y))*(1.-.35*smoothstep(.07,.0,abs(q.y))); }
  else { float r=length(q*vec2(1.,1.2+.6*vP.w)); a=smoothstep(1.,.55,r)*(.55+.45*smoothstep(.25,.8,r)); col=vec3(.58,.61,.59); } a*=vP.x; fragColor=vec4(col*a,a); }`;
// droplets thrown up where the falls land
export const DRP_V = /* glsl */`precision highp float; in vec3 position; in vec4 aR; out float vA; uniform float uH,uT,uLevel; void main(){ float pr=.20+.22*aR.y, k=uT/pr+aR.x*7.; float n=mod(floor(k),997.),t=(k-floor(k))*pr; float h1=fract(aR.z+n*.618),h2=fract(aR.w+n*.754),h3=fract(aR.y*3.+n*.569); vec2 o=position.xy+vec2((h1-.5)*position.z,(h3-.5)*.006); float vy=.055+.15*h2*h2; vec2 s=o+vec2((h1-.5)*.05*t+(h3-.5)*.06*t,vy*t-.57*t*t); vA=step(aR.x,.25+.75*uLevel)*smoothstep(0.,.03,t)*smoothstep(-.004,.002,s.y-o.y)*(.35+.5*h3); gl_Position=vec4(s*2.-1.,0.,1.); gl_PointSize=vA<.01?0.:(.0008+.0012*h3*h3*h3)*uH+1.; }`;
export const BUB_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position; in vec4 aR; out float vA; float sat(float x){return clamp(x,0.,1.);}
mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
${HEAD}
uniform float uH; void main(){ float sp=.33+.5*aR.x, k=fract(uT*sp+aR.y), n=floor(mod(uT*sp+aR.y,512.)); float a=6.283*fract(aR.z+n*.618), rr=.03+.13*sqrt(fract(aR.w+n*.754)); vec2 p=uSpr.xy+vec2(cos(a),sin(a))*rr*(.35+.9*k)+uSpr.zw*k*.35; float dep=.20*(1.-k)*(1.-k); vec2 s=wscr(p); s.y-=dep*F/p.y*.8; s.x+=.0015*sin(k*18.+aR.x*9.);
  float on=step(aR.z,.25+.65*uLevel)*step(.35,fract(n*.381+aR.y*5.)); vA=on*smoothstep(0.,.2,k)*smoothstep(1.,.93,k)*mix(.25,1.,k); gl_Position=vec4(s*2.-1.,0.,1.); gl_PointSize=(.004+.007*aR.w)*(.6+.6*k)*F/p.y*uH; }`;
export const BUB_F = /* glsl */`in float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float rim=smoothstep(.45,.95,r)*smoothstep(1.,.92,r), sp=smoothstep(.34,.0,length(q-vec2(-.3,-.35))); float a=(rim*.35+sp*.95+.05)*vA; fragColor=vec4(vec3(.95,.93,.82)*a,a*.6); }`;
