export const HEAD = /* glsl */`
#define F 1.25
#define VH .66
#define HC 1.25
#define ASP 1.7777778
uniform float uT,uLevel; uniform vec4 uP1,uP2; // moving patterns, wrapped on the cpu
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
export const FRAME = HEAD + /* glsl */`
uniform sampler2D tPlate,tFlow,tMask,tN,tC;
float ring(float r,float age,float sp,float k,float w){ float x=r-age*sp; return cos(x*k)*exp(-x*x*w)*step(0.,age); }
void main(){ vec2 uv=vUv, px=vec2(1./1920.,1./1080.); vec3 m=texture(tMask,uv).rgb, fl=texture(tFlow,uv).rgb; vec2 fd=(fl.rg*2.-1.)*vec2(1,-1); float fa=smoothstep(.06,.5,fl.b); float pool=m.r*(1.-fa);
  // sun through moving leaves: only where the photograph is already sunlit
  vec2 dq=vec2(uv.x*ASP,uv.y)*1.0; float sway=.0015*sin(uT*.7)+.003*sin(uT*.23); float dp=texture(tN,dq*.9+uP2.xy+sway).a*.6+texture(tN,dq*2.3-uP2.xy*1.4+sway*2.).a*.4;
  vec2 q=uv; vec3 add=vec3(0); float mul=1.; vec2 sl=vec2(0); vec2 W=wpos(uv), rs=vec2(0); float dome=0.;
  if(pool>.004){ // --- clear pool
    vec2 a=texture(tN,W*.30+uP1.xy).rg+texture(tN,rot2(1.9)*W*.47+uP1.zw).rg*.8, c=texture(tN,W*1.35+uP1.zw*2.).rg; float near=smoothstep(3.6,1.2,W.y); sl=a*.50+c*.22;
    float lively=.30+1.0*exp(-length((W-vec2(.35,8.))*vec2(.8,.30))*.9)+.25*uLevel; sl*=lively*mix(.7,1.35,uLevel);
    // ripples running out from the foot of each fall
    for(int i=0;i<3;i++){ vec2 s=i==0?vec2(-.02,8.6):i==1?vec2(1.6,8.2):vec2(-1.2,5.2); vec2 d=W-s; float r=length(d); float ph=r*7.5-uT*4.2+float(i)*2.+a.x*2.5; sl+=d/max(r,.1)*sin(ph)*.10*exp(-r*.62)*mix(.6,1.3,uLevel); }
    // spring: water wells up, smooth dome and concentric rings
    vec2 s0=sl; { vec2 d=W-uSpr.xy; float r=length(d)+.02*a.x; float amp=mix(.7,1.25,uLevel); dome=exp(-r*r*34.)*amp; sl+=d/max(r,.02)*(cos(r*46.-uT*5.2+.8*sin(uT*.7))*.46*exp(-r*3.4)*smoothstep(.03,.16,r)+cos(r*19.-uT*3.1)*.12*exp(-r*1.9)*smoothstep(.05,.3,r))*amp; sl+=(texture(tN,d*1.6-d/max(r,.05)*uT*0.+vec2(0.,uP1.x*3.)).rg)*.9*dome; }
    if(uDive.w>0.){ vec2 d=W-uDive.xy; float r=length(d); float A=uDive.z; sl+=d/max(r,.02)*uDive.w*(ring(r,A,.62,30.,28.)*.55*exp(-A*.55)+ring(r,A*.8,.45,44.,60.)*.4*exp(-A*.8)+ring(r,A-.45,.55,34.,40.)*.35*exp(-A*.6)); }
    rs=sl-s0; vec2 off=vec2(sl.x,sl.y*.55)*.0125*mix(.45,1.6,near); q=uv+off*m.r; }
  vec3 c;
  if(fa>.004){ // --- moving water: the photograph's own texture is carried along the flow, two overlapping phases
    float sp=2.1, p0=fract(uT*sp*.5+.35*texture(tN,uv*3.).a), p1=fract(p0+.5); float len=.030*(.6+.7*fl.b); vec2 d=fd*vec2(1./ASP,1.)*len; float w=abs(2.*p0-1.);
    vec3 c0=texture(tPlate,q-d*(p0-.5)).rgb, c1=texture(tPlate,q-d*(p1-.5)).rgb; c=dec(mix(c0,c1,w)); vec3 cs=dec(texture(tPlate,uv).rgb);
    vec2 n=normalize(fd+1e-4), tt=vec2(-n.y,n.x); vec2 sc=vec2(uv.x*ASP,uv.y); float along=dot(sc,n), across=dot(sc,tt); float st=texture(tN,vec2(across*3.1+.02*sin(along*30.),along*.95-uP2.z)).b, st2=texture(tN,vec2(across*6.3+.4,along*1.7-uP2.w)).b; float s=st*.6+st2*.5;
    float lum=luma(cs); float wat=smoothstep(.05,.34,lum)*smoothstep(.75,.25,(max(cs.r,max(cs.g,cs.b))-min(cs.r,min(cs.g,cs.b)))/(lum+.02)); wat=mix(.12,1.,wat);
    float gain=mix(.55,1.75,uLevel); c*=mix(1.,.50+1.05*s,fa*.9); vec3 wc=vec3(.60,.66,.70)*(.35+.9*lum); float thr=mix(.62,.34,uLevel); c+=wc*fa*wat*gain*smoothstep(thr,thr+.42,s)*.62; c=mix(cs,c,fa); }
  else c=dec(texture(tPlate,q).rgb);
  float L=luma(c), warm=c.r/(c.b+.02);
  if(pool>.004){ // light on and in the water
    float sunbed=smoothstep(.10,.34,L)*smoothstep(1.6,3.2,warm); vec2 cq=W+sl*.05; float cu=min(texture(tC,cq*.62+uP1.xy*1.3).r,texture(tC,rot2(.8)*cq*.71-uP1.zw*1.1).r)*2.3; float cg=smoothstep(7.,2.,W.y);
    c*=1.+(cu-.42)*cg*pool*(.30+1.15*sunbed)*(.65+.5*uLevel); c+=vec3(.75,.55,.30)*cu*cu*sunbed*.10*pool;
    // sky and trees mirrored with Fresnel, broken by the ripples
    vec3 V=normalize(vec3(-W.x,HC,-W.y)); vec3 N=normalize(vec3(-sl.x*.35,1.,-sl.y*.35)); float fr=fresnel(max(dot(V,N),0.),.02); float el=(VH-uv.y)*1.25-sl.y*.10; vec2 ruv=vec2(uv.x+sl.x*.045,.62+.36*sat(el)); vec3 rf=dec(textureLod(tPlate,vec2(clamp(ruv.x,.02,.98),clamp(ruv.y,.6,.985)),2.5).rgb); rf=rf*1.4+vec3(.42,.47,.40)*smoothstep(.45,1.05,el+.45*texture(tN,vec2(uv.x*1.3+sl.x*.05,.3)).a);
    vec3 N0=vec3(0,1,0); float fr0=fresnel(max(dot(V,N0),0.),.02); c+=(rf*fr*1.25-rf*fr0*.55)*pool*.9;
    // sun glints on the steep faces of ripples
    float g=dot(sl,normalize(vec2(.35,.9))); float gl=smoothstep(.50,.95,g*.9)*smoothstep(8.8,3.,W.y); c+=vec3(1.,.93,.78)*gl*.50*pool*(.35+smoothstep(.45,.7,dp));
    float rl=dot(rs,vec2(.30,.95)); c*=1.-pool*.62*sat(-rl*4.); c+=pool*vec3(.46,.49,.42)*(1.-exp(-max(rl,0.)*4.))*.55; c=mix(c,c*1.10+vec3(.045,.055,.052),dome*pool*.9); }
  // wet rock: tiny highlights wink as the film of water runs
  if(m.g>.02){ float hi=smoothstep(.30,.95,L)*m.g*(1.-fa*.5); float tw=texture(tN,uv*vec2(7.,9.)+vec2(uP2.z*.23,uP2.z*.31)).b; c*=1.+hi*(tw*2.-.95)*1.0; float fi=texture(tN,vec2(uv.x*2.2+uv.y*3.1,uv.y*7.+uv.x*1.6)+vec2(0.,uP2.z*.45)).b; c+=vec3(.5,.52,.52)*m.g*(1.-fa)*smoothstep(.72,.95,fi)*smoothstep(.10,.4,L)*.22*(.5+uLevel); }
  // churn and mist at the foot
  { float fo=texture(tC,vec2(uv.x*ASP,uv.y*2.)*3.+vec2(uP1.x*2.,uP2.z*.15)).g; float ch=m.b*(.35+.85*uLevel); float f2=texture(tC,vec2(uv.x*ASP*1.4-uP1.y,uv.y*3.1+uP2.z*.21)*2.).b; float fm=fo*.55+f2*.75+.25*texture(tN,vec2(uv.x*6.,uv.y*9.)+uP1.xy*2.).a; c+=vec3(.56,.60,.62)*ch*(.18+smoothstep(.45,1.05,fm+ch*.25))*.40;
    vec2 a=vec2((uv.x-.555)*ASP*1.15,(uv.y-.535)*2.4), b=vec2((uv.x-.41)*ASP*1.6,(uv.y-.43)*3.2); float mi=exp(-dot(a,a)*9.)+.45*exp(-dot(b,b)*14.); float mn=texture(tN,vec2(uv.x*1.1,uv.y*.9)+vec2(uP2.x*2.,-uP2.z*.045)).a; c+=vec3(.34,.37,.36)*mi*smoothstep(.25,.9,mn)*mix(.06,.30,uLevel); }
  float sunny=smoothstep(.12,.55,luma(c))*(1.-fa*.6); c*=1.+sunny*(smoothstep(.30,.70,dp)*.55-.30);
  // faint shafts from the gap above the falls
  { vec2 o=vec2(.60,1.12); vec2 d=vec2((uv.x-o.x)*ASP,uv.y-o.y); float an=atan(d.x,-d.y); float sh=texture(tN,vec2(an*.9+uP2.x*.35,.2+uP2.y*.2)).a; sh=smoothstep(.45,.95,sh)*smoothstep(1.05,.1,length(d))*smoothstep(-.75,-.1,an)*smoothstep(.6,.1,an); c+=vec3(.62,.56,.38)*sh*.10; }
  fragColor=vec4(c,1); }`;
export const BUB_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position; in vec4 aR; out float vA; float sat(float x){return clamp(x,0.,1.);}
mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
${HEAD}
uniform float uH; void main(){ float sp=.33+.5*aR.x, k=fract(uT*sp+aR.y), n=floor(mod(uT*sp+aR.y,512.)); float a=6.283*fract(aR.z+n*.618), rr=.03+.13*sqrt(fract(aR.w+n*.754)); vec2 p=uSpr.xy+vec2(cos(a),sin(a))*rr*(.35+.9*k); float dep=.20*(1.-k)*(1.-k); vec2 s=wscr(p); s.y-=dep*F/p.y*.8; s.x+=.0015*sin(k*18.+aR.x*9.);
  float on=step(aR.z,.35+.65*uLevel); vA=on*smoothstep(0.,.2,k)*smoothstep(1.,.93,k)*mix(.25,1.,k); gl_Position=vec4(s*2.-1.,0.,1.); gl_PointSize=(.004+.007*aR.w)*(.6+.6*k)*F/p.y*uH; }`;
export const BUB_F = /* glsl */`in float vA; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard; float rim=smoothstep(.45,.95,r)*smoothstep(1.,.92,r), sp=smoothstep(.34,.0,length(q-vec2(-.3,-.35))); float a=(rim*.35+sp*.95+.05)*vA; fragColor=vec4(vec3(.95,.93,.82)*a,a*.6); }`;
