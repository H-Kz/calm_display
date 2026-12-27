export const HEAD = /* glsl */`
#define F 1.3
#define VH .40
#define ASP 1.7777778
#define MOON vec2(.622,.792)
#define MR .037
uniform float uT,uLevel,uCloudMoon; uniform vec2 uWind;
float dec(float x){ return exp2(x*7.)-1.; }
`;
// moon disc with maria, thin drifting cloud, few stars
export const FRAME = HEAD + /* glsl */`
uniform sampler2D tMoon,tSky,tMask,tDist,tCl;
float clouds(vec2 p,out float thin){ vec2 q=p*vec2(.36,.95); float a=texture(tCl,q*.55+vec2(uT*.00055,0.)).r, b=texture(tCl,q*1.55+vec2(uT*.0009,.3)+a*.06).g; float c=a*.68+b*.42; thin=c; return smoothstep(.46,.86,c); }
void main(){ vec2 uv=vUv; vec2 p=vec2((uv.x-.5)*ASP,uv.y), m=vec2((MOON.x-.5)*ASP,MOON.y); float r=length(p-m);
  float d0=dec(texture(tDist,uv).r); float sw=smoothstep(.42,.75,uv.y)*smoothstep(90.,14.,d0); // snow-laden boughs barely move
  vec2 w=vec2(sin(uT*.61+uv.x*9.+d0*.7)+.5*sin(uT*1.13+uv.y*23.+uv.x*31.),.35*sin(uT*.8+uv.x*40.))*sw*(.00022+.0006*uWind.y); uv+=w;
  float cov=texture(tMask,uv).r; vec3 col=vec3(0);
  vec3 moonC=vec3(.80,.90,1.), hor=vec3(.050,.078,.125), zen=vec3(.0055,.0105,.026);
  if(cov<.995){ float h=sat((p.y-VH)/.6); vec3 s=mix(hor,zen,pow(h,.55)); float th; float c=clouds(vec2(p.x,p.y*1.25),th);
    vec2 g=floor(p*150.),f=fract(p*150.)-.5; float st=hash21(g); if(st>.988){ vec2 o=(hash22(g)-.5)*.7; float b=pow((st-.988)/.012,3.); s+=vec3(.75,.85,1.)*b*.9*smoothstep(.22,.02,length(f-o))*(.75+.25*sin(uT*(1.+st*900.-890.)+st*999.))*(1.-c)*smoothstep(.06,.4,h); }
    float gl=exp(-r*4.2)*.16+exp(-r*13.)*.26+.03/(1.+r*r*60.); s+=moonC*gl*(.35+1.1*c);
    s=mix(s,vec3(.016,.024,.042)+moonC*(.30*exp(-r*5.)+.6*exp(-r*r*140.))*(1.15-.55*c),c*.78);
    if(r<MR*1.1){ vec2 q=(p-m)/MR; float rr=dot(q,q); float z=sqrt(max(1.-rr,0.)); vec2 mq=q*(1.+.18*rr); float mar=smoothstep(-.12,.42,fbm(mq*1.35+vec2(4.1,1.7),5)+.25*exp(-dot(mq-vec2(-.3,.25),mq-vec2(-.3,.25))*3.)-.1); float cr=fbm(mq*7.,3);
      vec3 mc=vec3(1.,.965,.90)*(1.-.42*mar+.14*cr)*(.82+.18*z); float lim=smoothstep(1.03,.97,sqrt(rr)); s=mix(s,mc*mc*1.35*mix(1.,.4,c)+s*.5,lim); }
    col=s; }
  float ml=texture(tMoon,uv).r, sl=texture(tSky,uv).r; ml=ml*ml*1.6; sl=sl*sl*1.6;
  vec3 c=ml*moonC*vec3(.42,.475,.55)*uCloudMoon+sl*vec3(.040,.063,.108)*(.85+.3*(1.-uCloudMoon));
  // forward scatter through the crystals gives lit snow a slightly warmer top
  c*=mix(vec3(.94,1.,1.06),vec3(1.04,1.01,.97),smoothstep(.1,.5,luma(c)));
  float d=dec(texture(tDist,uv).r);
  // sparse sparkle on moonlit snow
  if(vUv.y<.40&&ml>.12&&d<24.){ float cs=mix(.017,.006,smoothstep(4.,18.,d)); vec2 sc=vec2(vUv.x*ASP,vUv.y)/cs, i=floor(sc), fr=fract(sc)-.5; float h=hash21(i); if(h>.93){ vec2 o=(hash22(i+3.)-.5)*.7; float tw=pow(.5+.5*sin(uT*(.35+h*7.-6.5)+h*777.),16.); float px=length(fr-o)*cs*1080.; c+=moonC*uCloudMoon*tw*1.6*smoothstep(1.35,.3,px)*smoothstep(.12,.45,ml); } }
  // cold air: distance haze plus a low drifting mist, glowing under the moon
  float ds=mix(.0050,.0155,uLevel); float fg=1.-exp(-max(d-6.,0.)*ds); vec2 mq=vec2(p.x*1.2+uT*.0045,(uv.y-VH)*5.); float mi=texture(tCl,mq*.35).r; float low=exp(-max(uv.y-.415,0.)*11.)*smoothstep(12.,42.,d); fg=sat(fg+low*(.10+.50*mi)*mix(.45,.85,uLevel));
  vec3 fc=vec3(.036,.055,.088)+moonC*(.095*exp(-abs(p.x-m.x)*2.1)*exp(-max(p.y-VH,0.)*1.6)+.07*exp(-r*5.))*uCloudMoon; c=mix(c,fc,fg*.9);
  if(d>126.) c=mix(c,fc,.3);
  col=mix(col*(1.-.45*low*step(cov,.5)*0.),c,cov); 
  col+=fc*.35*smoothstep(.55,.40,uv.y)*(1.-cov)*(.5+mi);
  fragColor=vec4(col,1); }`;
export const CLOUD = /* glsl */`
vec2 gh(vec2 i,float n){ float a=hash21(mod(i,n)+n)*TAU; return vec2(cos(a),sin(a)); }
float gp(vec2 p,float n){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(gh(i,n),f),dot(gh(i+vec2(1,0),n),f-vec2(1,0)),u.x),mix(dot(gh(i+vec2(0,1),n),f-vec2(0,1)),dot(gh(i+1.,n),f-1.),u.x),u.y); }
float pf(vec2 u,float n){ float s=0.,a=.55; for(int i=0;i<7;i++){ s+=a*gp(u*n,n); n*=2.; a*=.52; } return s; }
void main(){ vec2 w=vec2(pf(vUv,4.),pf(vUv+.4,4.)); float a=pf(vUv+w*.10,3.), b=pf(vUv+.3+w*.16,6.); fragColor=vec4(sat(.5+a*1.05),sat(.5+b*1.05),0.,1.); }`;

export const FLAKE_V = /* glsl */`precision highp float; precision highp sampler2D; in vec3 position; in vec4 aR; out float vA; out vec3 vC; out vec2 vS; float sat(float x){return clamp(x,0.,1.);}
${HEAD}
uniform sampler2D tDist; uniform vec3 uOff; uniform vec2 uRes; uniform float uN;
void main(){ float on=smoothstep(uN,uN-.06,aR.w); float z=1.6+22.*pow(aR.x,1.5); vec3 B=vec3((z+1.)*2.1*ASP/F*.5+1.,(z+1.)*1.15/F+.6,1.); // each depth has its own wrap box, so near layers move faster on screen
  float fall=.75+.55*aR.y; vec3 p; p.x=mod(position.x*B.x+uOff.x*(.8+.4*aR.z)+.10*sin(uT*(.5+aR.y)+aR.z*40.)+.05*sin(uT*1.7*(.6+aR.z)+aR.y*30.),B.x)-.5*B.x;
  p.y=mod(position.y*B.y-uOff.y*fall+.03*sin(uT*.9+aR.z*60.),B.y)-(VH/F)*z-.3; vec2 s=vec2(.5+F*p.x/z/ASP,VH+F*p.y/z);
  float d=exp2(textureLod(tDist,clamp(s,0.,1.),0.).r*7.)-1.; float vis=smoothstep(z-.6,z+.2,d); float mm=.0034+.0042*aR.z*aR.z; float px=mm*F/z*uRes.y*2.;
  float r=length(vec2((s.x-MOON.x)*ASP,s.y-MOON.y)); vC=vec3(.76,.86,1.)*(.17+.42*uCloudMoon*exp(-r*2.6)+.05*uCloudMoon+.30*uCloudMoon*smoothstep(.45,.33,s.y)); float big=max(px,1.5); vA=on*vis*min(1.,px/big*1.15)*smoothstep(1.5,2.4,z)*exp(-z*.026)*mix(.95,1.25,uLevel); vS=vec2(uOff.z,1.);
  gl_Position=vec4(s*2.-1.,0.,1.); gl_PointSize=vA<.01?0.:big+1.; }`;
export const FLAKE_F = /* glsl */`in float vA; in vec3 vC; in vec2 vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=smoothstep(1.,.15,dot(q,q))*vA; fragColor=vec4(vC*a,a); }`;

// Red fox: smooth-blended distance field with a planted four-beat walk
export const FOX = HEAD + /* glsl */`
uniform vec4 uFox; uniform vec4 uPose; uniform vec4 uY; uniform float uGy,uAlpha; uniform sampler2D tDist; // x,z,phase,yawdir ; head yaw, head pitch, walk amount, tail
#define LD normalize(vec3(.242,.426,-.872))
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 q=p-a,c=b-a; float h=sat(dot(q,c)/dot(c,c)); return length(q-c*h)-mix(r1,r2,h); }
mat2 R(float a){ return rot2(a); }
vec2 foot(float ph,float side,float x0){ ph=fract(ph); const float st=.42; float w=uPose.z; float x,y=0.; if(ph<.62) x=mix(.5,-.5,ph/.62); else { float k=(ph-.62)/.38; x=mix(-.5,.5,k*k*(3.-2.*k)); y=.06*sin(k*PI); } return vec2(x0+x*st*.62*w,y*w); }
vec2 joint(vec2 a,vec2 b,float l1,float l2,float s){ vec2 d=b-a; float L=min(length(d),l1+l2-.002); float k=(l1*l1-l2*l2+L*L)/(2.*L); float h=sqrt(max(l1*l1-k*k,0.)); d=normalize(d); return a+d*k+s*h*vec2(-d.y,d.x); }
float map(vec3 p,out float id){ float ph=uFox.z; float bob=.008*sin(ph*TAU*2.)*uPose.z; vec3 b=p-vec3(0,bob,0);
  float d=cone(b,vec3(.165,.318,0),vec3(-.05,.332,0),.108,.092); d=smin(d,cone(b,vec3(-.05,.332,0),vec3(-.2,.335,0),.090,.094),.05);
  d=smin(d,cone(b,vec3(.2,.35,0),vec3(.312,.440,0),.092,.066),.06); d=smin(d,cone(b,vec3(.225,.285,0),vec3(.285,.375,0),.066,.056),.05); id=0.;
  // head
  vec3 h=b-vec3(.335,.465,0); h.xz=R(uPose.x)*h.xz; h.xy=R(uPose.y)*h.xy; float hd=sdEllipsoid(h-vec3(.035,.012,0),vec3(.066,.052,.054)); hd=smin(hd,cone(h,vec3(.07,.0,0),vec3(.158,-.022,0),.032,.0125),.035); hd=smin(hd,cone(vec3(h.x,h.y,abs(h.z)),vec3(.03,-.01,.028),vec3(.05,-.015,.03),.03,.022),.03);
  vec3 e=vec3(h.x,h.y,abs(h.z)); float er=cone(e,vec3(.012,.045,.030),vec3(-.004,.118,.046),.026,.005); er=max(er,-(cone(e,vec3(.045,.06,.036),vec3(.02,.12,.05),.018,.004))); hd=smin(hd,er,.012); if(hd<d) id=er<hd+.004?3.:1.; d=smin(d,hd,.04);
  // tail, a thick brush
  float sw=.05*sin(uT*1.1)+uPose.w; vec3 t1=vec3(-.255,.35,0),t2=vec3(-.38,.30-.02*sw,.02+sw*.3),t3=vec3(-.52,.225,.03+sw*.6),t4=vec3(-.66,.21,.02+sw); float t=cone(b,t1,t2,.042,.066); t=smin(t,cone(b,t2,t3,.066,.080),.04); t=smin(t,cone(b,t3,t4,.077,.012),.04); if(t<d) id=2.; d=smin(d,t,.03);
  // legs: LH 0, LF .25, RH .5, RF .75
  for(int i=0;i<4;i++){ bool fr=i>1; float s=(i==0||i==2)?1.:-1.; float o=i==0?0.:i==1?.5:i==2?.25:.75; float x0=fr?.175:-.255; vec2 f=foot(ph+o,s,x0+(fr?.0:-.015)+ (1.-uPose.z)*(i==1?-.07:i==0?.035:i==2?.04:-.025)); f.y+=.012; vec2 top=vec2(fr?.17:-.195,fr?.285:.30)+vec2(0,bob); float z=s*(fr?.042:.048);
    if(fr){ vec2 k=joint(top,f+vec2(-.005,.045),.135,.125,-1.); d=smin(d,cone(p,vec3(top,z),vec3(k,z),.050,.029),.035); float l=cone(p,vec3(k,z),vec3(f+vec2(-.005,.03),z),.026,.0175); l=smin(l,cone(p,vec3(f+vec2(-.005,.022),z),vec3(f+vec2(.030,.004),z),.019,.016),.018); if(l<d) id=4.; d=smin(d,l,.015); }
    else { vec2 hk=f+vec2(-.045,.105); vec2 k=joint(top,hk,.14,.13,1.); d=smin(d,cone(p,vec3(top,z),vec3(k,z),.072,.040),.04); float l=smin(cone(p,vec3(k,z),vec3(hk,z),.037,.0205),cone(p,vec3(hk,z),vec3(f+vec2(-.004,.014),z),.0205,.0170),.015); l=smin(l,cone(p,vec3(f+vec2(-.004,.014),z),vec3(f+vec2(.030,.004),z),.019,.016),.018); if(l<d) id=4.; d=smin(d,l,.015); } }
  return d; }
vec3 loc(vec3 w){ w-=vec3(uFox.x,uGy,uFox.y); w.x*=uFox.w; w.xz=R(-.18)*w.xz; w.y-=uY.x*w.x; return w; }
void main(){ vec3 ro=vec3(0,1.75,0), rd=normalize(vec3((vUv.x-.5)*ASP/F,(vUv.y-VH)/F,-1.)); vec3 c0=vec3(uFox.x,uGy+.3,uFox.y); float tc=dot(c0-ro,rd); if(length(ro+rd*tc-c0)>1.45){ fragColor=vec4(0); return; }
  float zd=dec(texture(tDist,vUv).r); float t=tc-.8,id,md=1.,mt=t; float pxw=t/(F*uY.y); bool hit=false; vec3 L0=loc(ro),L1=loc(ro+rd)-L0;
  for(int i=0;i<56;i++){ float d=map(L0+L1*t,id); if(d<md){ md=d; mt=t; } if(d<.0012){ hit=true; break; } t+=d*.85; if(t>tc+.9) break; }
  // fur: beyond the skin, hairs swept back and down break up the outline
  float cov=1.; if(!hit){ vec3 q=L0+L1*mt; float i4; map(q,i4); float len=i4>3.5?.007:i4>2.5?.003:i4>1.5?.040:i4>.5?.009:.022; float hr=vnoise(vec3((q.x+q.y*.5)*46.,(q.y-q.x*.35)*105.,q.z*60.))*.65+vnoise(vec3((q.x+q.y*.4)*95.,(q.y-q.x*.3)*190.,q.z*90.))*.35; cov=max(smoothstep(pxw*1.1,0.,md),smoothstep(0.,1.,(len*(.15+1.25*hr)-md)/(pxw*1.3))*smoothstep(len*1.5,0.,md)); } vec3 col=vec3(0); float a=0.; vec3 md3=normalize(loc(LD+ro)-loc(ro));
  if(cov>.01){ t=hit?t:mt; vec3 p=L0+L1*t; float i2; vec2 e=vec2(.0035,0); vec3 n=normalize(vec3(map(p+e.xyy,i2)-map(p-e.xyy,i2),map(p+e.yxy,i2)-map(p-e.yxy,i2),map(p+e.yyx,i2)-map(p-e.yyx,i2))); map(p,id); float hair=vnoise(vec3((p.x+p.y*.5)*34.,(p.y-p.x*.35)*120.,p.z*90.)),clump=vnoise(vec3((p.x+p.y*.5)*15.,(p.y-p.x*.3)*38.,p.z*30.)); if(id<3.5) n=normalize(n+vec3(-.10,.55,.0)*(hair-.5)+vec3(.2,.5,.2)*(clump-.5));
    // winter coat by moonlight: the eye loses hue, so grey-brown with only a trace of rust on the flank
    vec3 al=mix(vec3(.205,.150,.112),vec3(.235,.150,.098),smoothstep(.40,.30,p.y)); al=mix(al,vec3(.150,.125,.108),smoothstep(.385,.43,p.y)*step(id,.5)*step(p.x,.2)); // darker saddle
    float pale=smoothstep(-.35,-.9,n.y)*smoothstep(.215,.24,p.y)*step(id,.5)*.6; pale=max(pale,smoothstep(.20,.30,p.x)*smoothstep(.40,.33,p.y)*step(id,1.5)*.9); al=mix(al,vec3(.40,.385,.37),pale); if(id>.5&&id<1.5) al=mix(al,vec3(.42,.40,.38),smoothstep(.0,-.6,n.y)*.8);
    if(id>1.5&&id<2.5){ al=mix(al,vec3(.105,.090,.082),.35*smoothstep(-.35,-.52,p.x)); al=mix(al,vec3(.50,.49,.48),smoothstep(-.575,-.625,p.x+.05*(clump-.5))); } if(id>2.5) al=vec3(.085,.075,.068); if(id<.5||id>3.5) al=mix(vec3(.080,.071,.066),id>3.5?vec3(.205,.155,.12):al,smoothstep(.07,.25,p.y+.03*(clump-.5))); al=mix(vec3(dot(al,vec3(.35,.45,.2))),al,.72); al*=.66+.42*hair+.32*clump;
    vec3 V=-normalize(L1); float nl=sat(dot(n,md3)), rim=pow(1.-sat(dot(n,V)),2.2); vec3 up=normalize(loc(ro+vec3(0,1,0))-loc(ro)); float ny=dot(n,up); col=al*(vec3(.46,.55,.66)*nl*1.9*uCloudMoon+vec3(.17,.205,.27)*(.62+.38*ny)+vec3(.13,.155,.20)*sat(-ny*.8+.25)*uCloudMoon);
    col+=vec3(.56,.67,.82)*pow(rim,.8)*sat(dot(n,md3)*.75+.35)*smoothstep(-.15,.6,ny)*(.50+.6*hair)*uCloudMoon*(id>3.5?.35:1.); if(!hit) col=mix(col,vec3(.30,.36,.45)*uCloudMoon,.30*smoothstep(-.1,.5,ny)); col=mix(col,vec3(.055,.08,.12),.12); a=cov; }
  if(a<.99){ float tg=L0.y/max(-L1.y,1e-3); vec3 g=L0+L1*tg; if(abs(tg-tc)<2.2){ g.y=.004; float sh=1.,s=.02,i3; for(int i=0;i<22;i++){ float d=map(g+md3*s,i3); sh=min(sh,.5+9.*d/s*.5); s+=clamp(d,.016,.10); if(sh<.02||s>1.6) break; } float ao=smoothstep(.0,.16,map(g+vec3(0,.03,0),i3)); float k=1.-mix(.40,1.,sat(sh))*mix(.55,1.,ao); float b=k*(1.-a)*smoothstep(1.7,1.1,length(g.xz)); col=col*a/max(a+b,1e-3); a=a+b; } }
  a*=uAlpha*smoothstep(-1.1,-.4,zd-(cov>.01?tc:min(tc,L0.y/max(-L1.y,1e-3)))); fragColor=vec4(col*a,a); }`;
// Paw prints: small dents pressed into the snow on the real ground, far wall lit, near wall in blue shade
export const PRINT_V = /* glsl */`precision highp float; in vec3 position; in vec4 iP; out vec2 vQ; out float vA; uniform float uS,uTr; // iP: world x, distance, ground y, path length at which the foot has left it
#define F 1.3
#define VH .40
void main(){ vec3 p=vec3(iP.x+position.x*.062,iP.z-1.75,iP.y-position.y*.062); vQ=position.xy; vA=uTr*step(iP.w,uS)*smoothstep(0.,.10,uS-iP.w); vec2 s=vec2(.5+F*p.x/p.z/1.7777778,VH+F*p.y/p.z); gl_Position=vA<.004?vec4(2.,2.,2.,1.):vec4(s*2.-1.,0.,1.); }`;
export const PRINT_F = /* glsl */`in vec2 vQ; in float vA; void main(){ float r=length(vQ*vec2(1.,1.15)); float dent=smoothstep(.78,.35,r); float lip=smoothstep(.98,.78,r)*smoothstep(.55,.80,r)*smoothstep(.2,-.7,vQ.y); float a=dent*.52*vA; vec3 c=vec3(.050,.078,.125)*a+vec3(.34,.41,.50)*lip*.35*vA; fragColor=vec4(c,a+lip*.35*vA); }`;
