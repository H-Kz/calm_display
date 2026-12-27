// Black sand beach under an overcast sky. Cliff, columns and sea stacks: own offline path-traced plate with distance. Sea, swash and spray: live 3D.
import * as THREE from 'three';
import { levelled, shimmer } from './shared/levels.js';
const COMMON = `
const float HZ=.47, KX=1.1547, KY=.6495, T0=6.4, CB=.906, SB=.423; const vec3 EYE=vec3(0.,2.5,0.);
uniform float uT,uL; uniform sampler2D tSky,tRock,tDep,tTile;
float hw(float x){ return fract(sin(mod(x,997.)*12.9898)*43758.5453); }
float dpt(float s){ return max(.028*s+.25,.02); }
float tau(float s){ return 22.8*(sqrt(dpt(s))-.5); }
float warp(float a,float p){ return .34*texture(tTile,vec2(a*.0085,p*.061)).b*2.; }
float ampl(float a,float n){ return mix(.62,1.18,hw(n))*(.62+.76*texture(tTile,vec2(a*.0062+hw(n+3.),n*.37)).b); }
// height of the train of waves; o = (phase 0..1 with the crest at .5, breaking 0..1.3, amplitude)
float wave(float a,float s,out vec3 o){ float p=tau(s)/T0+uT/T0; p+=warp(a,p); float n=floor(p),f=p-n; float A=ampl(a,n)*mix(.55,1.55,uL)*(1.+.35*smoothstep(110.,45.,s)); float lim=.62*dpt(s); float r=A/lim; float b=smoothstep(.80,1.35,r); float H=min(A,lim*mix(1.,.86,b));
  float wf=mix(.30,.055,smoothstep(.35,1.,r)); float x=f-.5; x+=.020*(texture(tTile,vec2(a*.055+hw(n),n*.13)).b-.5)*b*2.; float cr=mix(1.,.70+.6*texture(tTile,vec2(a*.040+n*.21,.37+uT*.004)).b,sat(b*1.4)); cr*=mix(1.,.74+.52*texture(tTile,vec2(a*.17+n*.37,.71+uT*.012)).b,sat(b*1.3)); H*=cr; float h=x<0.?smoothstep(-wf,0.,x):pow(max(0.,1.-x/.5),mix(2.2,4.2,sat(r)))*(1.-.0*b); if(x<0.) h=mix(h,h*h,.35*(1.-b)); o=vec3(p,r,H); return H*h*smoothstep(-.5,3.,s); }
vec2 toAS(vec2 xz){ vec2 q=xz-vec2(0.,19.); return vec2(q.x*CB-q.y*SB,q.x*SB+q.y*CB); }
vec2 toXZ(vec2 as){ return vec2(as.x*CB+as.y*SB,-as.x*SB+as.y*CB)+vec2(0.,19.); }
vec3 rg(vec3 c){ return pow(max(c,0.)*2.35,vec3(1.42))*.62; }
vec4 proj(vec3 p){ float z=max(p.z,.6); return vec4(p.x/(z*KX*.5)*z,((p.y-EYE.y)/(z*KY)+HZ)*2.*z-z,z-1.,z); }
vec3 skyT(vec2 uv){ float az=atan((uv.x-.5)*KX)/TAU, el=(uv.y-HZ)*KY/sqrt(1.+pow((uv.x-.5)*KX,2.)); el=max(el,.004); vec2 q=vec2(.655+az*.92-uT*.000032,el*1.42); vec3 c=texture(tSky,q).rgb; float l=luma(c); c=mix(vec3(l)*vec3(.93,1.,1.075),c,.30); c=pow(c,vec3(1.35))*2.35; return mix(c,vec3(.47,.52,.565),exp(-el*16.)*.72); }
`;
const BACK = COMMON + `void main(){ vec3 c=skyT(vUv); vec4 r=texture(tRock,vUv); float d=texture(tDep,vUv).r; vec3 rc=rg(r.rgb); float dist=60.*d/max(1.-d,.01);
  float m=texture(tTile,vec2(vUv.x*.9-uT*.0016,vUv.y*2.2)).b; vec3 air=vec3(.47,.52,.565); rc=mix(rc,air,sat((1.-exp(-dist*.0010))+.30*smoothstep(.35,.8,m)*smoothstep(120.,220.,dist)*exp(-max(vUv.y-HZ,0.)*7.))); fragColor=vec4(mix(c,rc,r.a),1.); }`;
const SEA_V = COMMON + `in vec3 position; out vec3 vP; out vec3 vN; out vec3 vO; out vec2 vAS; out float vH;
float ground(float s){ return s<0.?-s*.055:0.; }
void main(){ float v=position.y, u=position.x; float z=EYE.y/((HZ-v)*KY); vec2 xz=vec2((u-.5)*KX*z,z), as=toAS(xz); vec3 o,q; float e=max(.12,z*.006); float h=wave(as.x,as.y,o); float hs=wave(as.x,as.y+e,q), ha=wave(as.x+e*2.,as.y,q);
  float far=smoothstep(330.,170.,z); h*=far; vec2 g=vec2((ha-h)/(e*2.),(hs-h)/e)*far; float lean=.85*o.z*pow(h/max(o.z,.05),2.)*smoothstep(.75,1.,o.y)*smoothstep(1.9,1.1,o.y); vec2 as2=vec2(as.x,as.y-lean); vec2 X=toXZ(as2);
  vec3 n=vec3(-g.x*CB-g.y*SB,1.,g.x*SB-g.y*CB); vN=normalize(n); vP=vec3(X.x,h+ground(as.y),X.y); vO=o; vAS=as; vH=h; gl_Position=proj(vP); }`;
const SEA_F = COMMON + `in vec3 vP; in vec3 vN; in vec3 vO; in vec2 vAS; in float vH; out vec4 fragColor;
vec3 envR(vec3 P,vec3 R,float lod){ R.y=abs(R.y)+.004; vec2 uv=vec2(.5+R.x/(max(R.z,.05)*KX),HZ+R.y/(max(R.z,.05)*KY)); vec3 c=skyT(clamp(uv,vec2(0.,HZ),vec2(1.,1.3))); 
  vec4 far=textureLod(tRock,clamp(uv,.002,.998),lod); if(uv.x>.5) c=mix(c,mix(rg(far.rgb),vec3(.47,.52,.565),.25),far.a);
  float k=.115*R.z-R.x; float t=(P.x+12.0-.115*(P.z-20.))/max(k,1e-3); t=max(t,.02); if(k>0.){ vec3 Q=P+R*t; if(Q.z<92.){ Q.z=max(Q.z,2.); vec2 w=vec2(.5+Q.x/(Q.z*KX),HZ+(Q.y-EYE.y)/(Q.z*KY)); if(w.x<.03) w.y=max(w.y,.42); vec4 n=textureLod(tRock,clamp(w,vec2(.012,.002),vec2(.998)),lod); float over=smoothstep(1.,1.25,w.y)*0.; c=mix(c,rg(n.rgb),n.a*(1.-over)*smoothstep(92.,84.,Q.z)); } }
  return c; }
void main(){ vec3 V=vP-EYE; float dist=length(V); V/=dist; vec2 suv=vec2(.5+vP.x/(vP.z*KX),HZ+(vP.y-EYE.y)/(vP.z*KY)); vec4 rk=texture(tRock,suv); float rd=texture(tDep,suv).r; rd=60.*rd/max(1.-rd,.01); float hid=smoothstep(-.4,.9,dist-rd)*rk.a;
  float a=vAS.x,s=vAS.y,f=fract(vO.x),r=vO.y; float x=f-.5;
  // small chop, two drifting copies of the noise tile
  vec2 w=vP.xz; float lodF=1./(1.+dist*.022); vec2 u1=w*vec2(.115,.16)+vec2(uT*.021,uT*.034), u2=w*vec2(.31,.40)+vec2(-uT*.042,uT*.051); float e=.006; float b0=texture(tTile,u1).b,c0=texture(tTile,u2).b;
  vec2 g=vec2(texture(tTile,u1+vec2(e,0)).b-b0,texture(tTile,u1+vec2(0,e)).b-b0)*.115/e*.55+vec2(texture(tTile,u2+vec2(e,0)).b-c0,texture(tTile,u2+vec2(0,e)).b-c0)*.31/e*.16;
  vec3 col; float key=.80+.42*sat(vN.x*1.1+.25);
  float edge,film=0.,foam=0.,t2G=0.; { edge=99.; float age=0.,run=0.,top=99.; float p0=uT/T0; p0+=warp(a,p0)-.5; for(int k=0;k<2;k++){ float n=floor(p0)-float(k), ta=fract(p0)+float(k), q=ta/1.92; float R=(2.6+6.6*hw(n+11.))*mix(.62,1.35,uL)*(.72+.6*textureLod(tTile,vec2(a*.021+hw(n),.3),0.).b); float lob=1.1*(textureLod(tTile,vec2(a*.047,hw(n+5.)),0.).b-.5)*2.+.35*(textureLod(tTile,vec2(a*.17,hw(n+7.)),0.).b-.5)*2.; float sh=q<1.?sin(PI*pow(q,.58)):0.; float se=3.6-R*sh-lob*sh; if(se<edge){ edge=se; age=q; run=sh; } float st=3.6-R-lob; if(q>.3) film=max(film,.55*smoothstep(.16,.0,abs(s-st))*smoothstep(1.,.45,q)); }
    // film of water on the sand
    float in_=smoothstep(-.03,.10,s-edge); float up=smoothstep(.42,.22,age); vec2 fu=vec2(a,s-edge*.62)*.24; vec2 gx=dFdx(vAS)*.24, gy=dFdy(vAS)*.24; vec3 tl=textureGrad(tTile,fu,gx,gy).rgb, t2=textureGrad(tTile,fu*2.7+.3,gx*2.7,gy*2.7).rgb; t2G=t2.g; float lace=max(tl.r,t2.r*.72);
    float den=(mix(.26,.66,up)*exp(-max(s-edge,0.)*.16)+.22*smoothstep(-1.,4.,s))*mix(.75,1.15,uL); float lf=smoothstep(1.02-den,1.18-den*.75,lace)*in_; float rim=smoothstep(.55,.05,s-edge)*in_*mix(.35,1.,up)*(.45+.75*t2.g); foam=sat(max(lf*.92,rim)+film*(1.-in_)*(.2+.8*smoothstep(.45,.8,t2.g)));
    // sand below
    vec2 su=w*.9; float gr=texture(tTile,su).g, gr2=texture(tTile,su*4.3).g, un=texture(tTile,w*.06).b; float peb=smoothstep(.72,.86,texture(tTile,w*2.1).g)*smoothstep(20.,8.,dist); float fine=texture(tTile,w*9.7).g, nf=smoothstep(22.,5.,dist); float pb2=smoothstep(.70,.86,texture(tTile,w*5.3+.37).g)*smoothstep(12.,5.,dist);
    // runnels: thin branching channels left by the draining water, running down the beach
    float wa=a+.13*(texture(tTile,vec2(a*.12,s*.09)).b-.5)*2.+.05*(texture(tTile,vec2(a*.5,s*.33)).b-.5)*2.; float r1=abs(texture(tTile,vec2(wa*.46,s*.012)).b-.5), r2=abs(texture(tTile,vec2(wa*1.1+.4,s*.030)).b-.5); float drn=(smoothstep(.075,.0,r1)+.6*smoothstep(.07,.0,r2))*smoothstep(3.,-2.,s)*smoothstep(34.,9.,dist);
    vec3 sand=vec3(.034,.035,.038)*(.35+.6*gr+1.3*gr2*gr2*smoothstep(26.,6.,dist))*(1.+1.1*(fine-.45)*nf)+vec3(.105,.107,.110)*(peb*1.2+.9*pb2)*(.6+.8*fine);
    float wet=mix(smoothstep(-15.,-3.5,s+7.*(un-.5)+1.6*(gr-.5)),1.,in_); vec2 sg=(vec2(texture(tTile,su+vec2(e,0)).b,texture(tTile,su+vec2(0,e)).b)-texture(tTile,su).b)*.9/e*.0026; vec3 N=normalize(vec3(-sg.x*(1.-.65*in_)-g.x*.10*in_-.055*SB*.6,1.,-sg.y*(1.-.65*in_)-g.y*.10*in_-.055*CB*.6)); vec3 R=reflect(V,N);
    float F=fresnel(dot(-V,N),.025); vec3 rf; if(in_>.98) rf=envR(vP,R,1.); else { // rough mirror: rays fan out, so the picture softens with height above the sand
      rf=vec3(0.); float ws=0., jt=hash21(gl_FragCoord.xy)-.5, rough=mix(1.,.25,in_); for(int i=0;i<8;i++){ float o=(float(i)-3.5+jt)/4.; float wg=exp(-o*o*2.2); rf+=wg*envR(vP,normalize(vec3(R.x+o*.105*rough,abs(R.y)*(1.+.55*o*rough*(mod(float(i),2.)*2.-1.))+.012*rough,R.z)),3.6*rough+.6); ws+=wg; } rf/=ws; }
    float pat=smoothstep(.30,.66,texture(tTile,vec2(a*.095,s*.17)+.21).b*.7+un*.3); float rw=wet*wet*mix(mix(.50,1.,pat),1.,in_)*(1.-.55*max(peb,pb2)*(1.-in_)); rw*=1.+(1.-in_)*(.55*drn-.75*(fine-.45)*nf-.35*(gr2-.45)*nf); col=sand*mix(1.,.55,wet)*.95*(1.-.45*drn*(1.-in_)); col=mix(col,rf,sat(F*mix(.10,.95,rw))); }
  if(s>-.5){ // open water
    vec3 N=normalize(vN+vec3(-g.x,0.,-g.y)*lodF*.62*smoothstep(0.,14.,s)); vec3 R=reflect(V,N); float cs=max(dot(-V,N),.0); float F=.02+.98*pow(1.-max(cs,.10+.10*smoothstep(20.,120.,dist)),5.);
    float hn=vH/max(vO.z,.1), front=smoothstep(.02,-.02,x)*smoothstep(-.30,-.03,x); vec3 deep=mix(vec3(.030,.048,.052),vec3(.014,.028,.034),smoothstep(5.,70.,s)); vec3 body=deep*(.8+.5*key)+vec3(.075,.135,.125)*front*hn*hn*smoothstep(.45,1.,r)*key; vec3 wc=mix(body,envR(vP,R,1.5),F*.92);
    // foam: rolling front, streaks left behind, lace
    float br=smoothstep(.86,1.18,r+.44*(textureLod(tTile,vec2(a*.035,s*.004),0.).b-.5)); vec2 q1=vec2(a*.105,s*.105), q2=vec2(a*.36,s*.36+uT*.02); vec3 tc=texture(tTile,vec2(a*.085,vH*.17+uT*.035)).rgb, te=texture(tTile,vec2(a*.27,vH*.42+uT*.06)).rgb; vec3 t1=texture(tTile,q1+vec2(0.,uT*.0035)).rgb, t3=texture(tTile,q2).rgb; float lace=max(t1.r,t3.r*.75);
    float hn0=vH/max(vO.z,.1); float xj=x+.075*(t3.g-.5)+.10*(textureLod(tTile,vec2(a*.115,s*.02+uT*.013),0.).b-.5); float roll=br*smoothstep(-.115,-.06,xj)*smoothstep(.15,.0,xj+.05*(t1.r-.4)), lip=smoothstep(.70,1.,r)*smoothstep(-.045,-.012,x)*smoothstep(.055,.0,x)*.85; roll*=smoothstep(.10,.42,tc.b*.55+te.g*.30+hn0*.42-.18); float age=x>0.?x*T0:(x+1.)*T0; float zone=smoothstep(95.,28.,s)*smoothstep(.45,1.,r)*mix(.8,1.2,uL); float den=zone*(.86*exp(-age*.75)+.10+.34*smoothstep(24.,3.,s))*(.55+.9*texture(tTile,vec2(a*.013+.3,s*.017+uT*.0015)).b); float lf=smoothstep(1.10-den,1.32-den*.70,lace*(.80+.34*t3.g));
    float cap=smoothstep(60.,130.,s)*smoothstep(.03,.0,abs(x+.004))*smoothstep(.62,.80,texture(tTile,vec2(a*.021,s*.004+uT*.004)).b)*uL; float fo=sat(max(max(roll*(.72+.5*t3.g),lip*(.55+.7*t3.g)),max(lf*.95,cap*.8)));
    float shade=mix(.70+.50*t3.g*(.6+.4*t1.g),(.30+.78*smoothstep(.05,1.,hn+.95*(tc.b-.5)+.45*(te.g-.5)))*(.80+.34*te.b),smoothstep(.0,.5,roll)); vec3 fc=vec3(.62,.665,.70)*key*shade*(.72+.34*vN.y); wc=mix(wc,fc,fo); float k=smoothstep(-.2,4.5,s+.8*(b0-.5)); col=mix(col,wc,k); foam*=1.-k; }
  col=mix(col,vec3(.62,.665,.70)*.92,foam*(.46+.60*t2G));
  float fg=1.-exp(-dist*.0021); fg=max(fg,smoothstep(300.,900.,dist)*.80); col=mix(col,vec3(.47,.52,.565),fg*.92); col=mix(col,mix(rg(rk.rgb),vec3(.47,.52,.565),1.-exp(-rd*.0010)),hid);
  fragColor=vec4(col,1.); }`;
const NE = 5, EM = [[-3.6, .3, 62.5, 1.0], [-6.6, .5, 67.5, 1.15], [3.2, .1, 63, .55], [27, .2, 95, 1.0], [-9.6, .3, 72, .9]];
const PUF_V = COMMON + `in vec3 position; in vec4 iR; in vec2 iK; uniform vec4 uEm[${NE}]; uniform vec3 uRare; out vec2 vQ; out float vA; out float vS2; out float vD;
void main(){ vec3 p=vec3(0.); float al=0.,sz=.3; vQ=position.xy; vS2=iR.z;
  if(iK.x<.5){ float m=ceil(uT/T0)+floor(iR.x*7.); float a=mix(-60.,95.,hw(iR.y*91.7+m*.37)); float w=warp(a,m+.3); w=warp(a,m+.5-w); w=warp(a,m+.5-w); float ta=T0*(m+.5-uT/T0-w); if(ta>1.){ float dq=ta/22.8+.5, s=(dq*dq-.25)/.028; float A=ampl(a,m)*mix(.55,1.55,uL)*(1.+.35*smoothstep(110.,45.,s)), lim=.62*dpt(s), r=A/lim, H=min(A,lim); float lf=fract(uT*(.45+.4*iR.z)+iR.w); float b=smoothstep(.92,1.12,r)*smoothstep(2.6,1.35,r);
      vec2 X=toXZ(vec2(a,s-.35+lf*1.5)); p=vec3(X.x,H*(.72+.55*lf*(1.1-lf)*2.)+.35*iR.x*lf,X.y); sz=(.30+.60*lf)*(.6+.6*iR.z)*sqrt(H+.2); al=b*.26*smoothstep(0.,.15,lf)*(1.-lf); } }
  else { int j=int(iK.y+.5); vec4 E=uEm[min(j,${NE - 1})]; float tl,st; if(j>=${NE}){ E=vec4(-2.9,.2,63.4,1.); tl=uRare.x; st=uRare.y; } else { vec2 as=toAS(E.xz); float ph=tau(as.y)/T0+uT/T0; ph+=warp(as.x,ph); float n=floor(ph-.44); tl=fract(ph-.44)*T0; st=E.w*mix(.45,1.1,hw(n+iK.y*3.))*mix(.5,1.25,uL); }
    float mist=step(.72,iR.w); float dl=(j>=${NE}?1.7:.55)*iR.x*iR.x; tl-=dl; if(tl>0.&&st>0.){ float an=iR.y*TAU, sp=mix(.35,2.6,iR.z)*st, up=(2.6+7.4*pow(iR.w/.72*(1.-mist)+mist*iR.z*.75,.8))*pow(st,.62)*(1.-.35*iR.z*(1.-mist))*(1.-.28*iR.x); float dr=mist>.5?.75:.28; float kt=(1.-exp(-dr*tl))/dr; float gv=mist>.5?1.2:9.8;
      p=E.xyz+vec3((hash21(iR.xy*77.)-.5)*3.6*st,0.,(iR.x-.5)*1.5)+vec3(cos(an)*sp+.9*(mist+.3),up,sin(an)*sp*.5)*kt; p.y-=.5*gv*tl*kt; float life=mist>.5?5.2:2.8*pow(st,.4); al=(mist>.5?.075:.40)*smoothstep(0.,.10,tl)*smoothstep(life,life*.35,tl)*smoothstep(-.4,.15,p.y); sz=(mist>.5?mix(.8,2.4,iR.z)*(.55+tl*.42):mix(.10,.42,iR.z*iR.z)*(1.+tl*.55))*pow(st,.4); al*=min(st,1.); } }
  if(al<.004){ gl_Position=vec4(3.,3.,3.,1.); vA=0.; vD=0.; return; } vA=al; vD=length(p-EYE); float rt=iR.y*6.28+uT*.1*(iR.x-.5); vec2 c=vec2(cos(rt)*position.x-sin(rt)*position.y,sin(rt)*position.x+cos(rt)*position.y)*sz; gl_Position=proj(p+vec3(c,0.)); }`;
const PUF_F = COMMON + `in vec2 vQ; in float vA; in float vS2; in float vD; uniform vec2 uRes; out vec4 fragColor;
void main(){ float r=length(vQ); if(r>1.) discard; vec2 uv=gl_FragCoord.xy/uRes; float n=texture(tTile,vQ*.10+vS2*7.).g*.65+texture(tTile,vQ*.045+vS2*3.).b*.6; float a=vA*sat((1.-r)*1.7)*smoothstep(.22+.45*r,.85,n+.25); float d=texture(tDep,uv).r; d=60.*d/max(1.-d,.01); a*=1.-texture(tRock,uv).a*smoothstep(.8,2.2,vD-d); vec3 c=vec3(.66,.705,.74)*(.82+.3*n)*(.9+.18*vQ.y); fragColor=vec4(c*a,a); }`;
const TILE = `vec2 hp(vec2 i,float P){ return hash22(mod(i,P)+3.1); }
float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash21(mod(i,P)),hash21(mod(i+vec2(1,0),P)),f.x),mix(hash21(mod(i+vec2(0,1),P)),hash21(mod(i+vec2(1,1),P)),f.x),f.y); }
float fb(vec2 u,float P,int o){ float s=0.,a=.5,w=0.; for(int i=0;i<o;i++){ s+=a*vn(u*P+float(i)*17.,P); w+=a; a*=.52; P*=2.; } return s/w; }
float cell(vec2 u,float P){ vec2 p=u*P,n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+hp(n+g,P)-f; float d=length(r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
void main(){ vec2 u=vUv; vec2 w=u+.045*(vec2(fb(u+.2,5.,4),fb(u+.7,5.,4))-.5)*2.+.012*(vec2(fb(u+.4,18.,3),fb(u+.9,18.,3))-.5)*2.; float hol=fb(u+.13,4.,5);
  float l=max(1.-smoothstep(.0,.36,cell(w,9.)),.82*(1.-smoothstep(0.,.42,cell(w+.31,21.)))); l=max(l,.66*(1.-smoothstep(0.,.5,cell(w+.57,47.)))); l=mix(l,1.,smoothstep(.56,.80,hol)*.6); l*=.55+.75*smoothstep(.28,.68,hol);
  float gr=.55*fb(u,64.,4)+.45*(1.-sat(cell(w,72.)*1.2)); fragColor=vec4(sat(l),sat((gr-.32)*1.9),sat((fb(u,6.,6)-.5)*1.75+.5),1.); }`;

export default {
  id: 'iceland', name: 'アイスランド黒砂浜', kind: '3d', why: '砕ける波・濡れ砂の映り込み・しぶきは奥行きのある動きなので3Dで計算。柱状節理の崖は精密に描いて焼き込み、距離情報つきで重ねた。',
  slider: { name: '波の強さ', icon: 'wave', def: .5 }, assets: ['iceland/sky.webp', 'iceland/rock.webp', 'iceland/dep.webp', 'iceland/lo.webp', 'iceland/hi.webp'],
  credits: [
    { what: '曇り空 (Kloofendal Overcast HDRI, Greg Zaal)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/kloofendal_overcast' },
    { what: '岩肌の質感 (Rock Face 03 / Rock Boulder Dry)', source: 'Poly Haven', license: 'CC0', url: 'https://polyhaven.com/a/rock_face_03' },
  ],
  post: { exposure: 1.04, bloom: .16, bloomThreshold: 1, vignette: .26, samples: 2 },
  async create(env) {
    const [sky, rock, dep] = await Promise.all([env.texture('iceland/sky.webp', { repeat: true }), env.texture('iceland/rock.webp'), env.texture('iceland/dep.webp', { srgb: false, mips: false })]);
    const tile = await env.bake({ frag: TILE, w: 1024, h: 1024, type: 'byte', tiles: [4, 4], mips: true, repeat: true }); tile.anisotropy = env.tier === 'low' ? 2 : 6;
    const U = { uT: { value: 0 }, uL: { value: .5 }, tSky: { value: sky }, tRock: { value: rock }, tDep: { value: dep }, tTile: { value: tile }, uRes: { value: new THREE.Vector2(1920, 1080) }, uRare: { value: new THREE.Vector3() }, uEm: { value: EM.map(e => new THREE.Vector4(...e)) } };
    const back = env.quad(BACK, U); back.uniforms.uT = U.uT; back.uniforms.uL = U.uL;
    const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.matrixAutoUpdate = false;
    const mat = (v, f, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; precision highp int; precision highp sampler2D;\n' + env.glsl + v, fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D;\n' + env.glsl + f, uniforms: U, ...o });
    const [NX, NY] = env.tier === 'low' ? [150, 210] : [240, 330], pos = new Float32Array((NX + 1) * (NY + 1) * 3), idx = new Uint32Array(NX * NY * 6);
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const q = j / NY, v = -.36 + (.4695 + .36) * (1 - Math.pow(1 - q, 1.75)); pos[k++] = -.08 + 1.16 * i / NX; pos[k++] = v; pos[k++] = 0; }
    for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx[k++] = a; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b; idx[k++] = a + 1; idx[k++] = b + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const sea = new THREE.Mesh(g, mat(SEA_V, SEA_F, { side: THREE.DoubleSide })); sea.frustumCulled = false; scene.add(sea);
    const r = env.rng('spray'), NP = 1300, NS = 230, NR = 1500, n = NP + NS * NE + NR, iR = new Float32Array(n * 4), iK = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) iR[i * 4 + k] = r(); iK[i * 2] = i < NP ? 0 : 1; iK[i * 2 + 1] = i < NP ? 0 : i < NP + NS * NE ? (i - NP) % NE : NE; }
    const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); pg.setAttribute('iR', new THREE.InstancedBufferAttribute(iR, 4)); pg.setAttribute('iK', new THREE.InstancedBufferAttribute(iK, 2)); pg.instanceCount = n - NR;
    const spray = new THREE.Mesh(pg, mat(PUF_V, PUF_F, { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); spray.frustumCulled = false; spray.renderOrder = 2; scene.add(spray);
    return {
      update(f) { U.uT.value = f.t * (f.reduced ? .6 : 1); U.uL.value = f.level; U.uRes.value.set(f.w, f.h); const R = f.rare; U.uRare.value.set(R ? R.t - .25 : 0, R ? 2.7 + .5 * R.seed : 0, 0); pg.instanceCount = R ? n : n - NR; },
      render(f, target) { back.render(target); env.renderer.setRenderTarget(target); env.renderer.render(scene, cam); },
    };
  },
  audio(a) {
    const sea = a.noise('brown', { gain: .20, type: 'lowpass', freq: 420 }), surf = a.noise('pink', { gain: .10, type: 'lowpass', freq: 1500 }), hiss = a.noise('white', { gain: .010, type: 'bandpass', freq: 4200, q: .5 }), wind = a.wind({ gain: .10, freq: 420 });
    a.drift(sea, .08, 1.3); a.drift(surf, .05, 2.6); a.drift(hiss, .006, 2.2); a.drift(wind, .05, 1); let v = .5;
    a.every(5.2, 8.4, w => { const p = a.rng() * 1.4 - .7, k = .6 + .8 * v; a.burst({ type: 'lowpass', freq: 520 + 200 * a.rng(), q: .4, dur: 5, attack: 1.0, decay: 1.2, gain: .17 * k, pan: p, when: w }); a.burst({ type: 'bandpass', freq: 2600, q: .4, dur: 5.5, attack: 1.9, decay: 1.5, gain: .045 * k, pan: p * .5, when: w + .9 }); });
    a.every(20, 48, w => { const f0 = 1500 + 300 * a.rng(), p = a.rng() * 1.6 - .8; for (let i = 0; i < 3; i++) a.tone({ freq: f0, glide: .72, dur: .34, gain: .005, attack: .06, pan: p, when: w + i * .52 }); });
    return { level(x) { v = x; sea.set(.12 + .17 * x); surf.set(.06 + .10 * x); hiss.set(.006 + .010 * x); }, rare() { const t = a.ctx.currentTime; a.burst({ type: 'lowpass', freq: 190, q: .5, dur: 4, attack: .35, decay: .9, gain: .34, pan: -.12, when: t + .1 }); a.burst({ type: 'lowpass', freq: 1300, q: .4, dur: 6, attack: .8, decay: 1.5, gain: .16, pan: -.1, when: t + .35 }); a.burst({ type: 'bandpass', freq: 3600, q: .4, dur: 6, attack: 1.6, decay: 1.5, gain: .05, when: t + 1.4 }); } };
  },
  rares: [{ kind: 'splash', dur: 9, weight: 1 }],
  fallback: { draw(fx, f) {
    const v = f.level, t = f.t; shimmer(fx, levelled(fx, 'iceland', v, .5), t, 0, .56, 1, .2, .0008 + .0028 * v); fx.mist(.54, .1, [205, 214, 222], .02 + .06 * v);
    for (let i = 0; i < 3; i++) { const q = (t / 6.4 + i / 3) % 1, y = .60 + .12 * q * q; fx.mist(y, .014 + .034 * v, [228, 234, 238], Math.sin(Math.PI * q) * (.03 + .14 * v)); }
    for (let i = 0; i < 2; i++) { const q = (t / 6.4 + .3 + i * .5) % 1, a = v * v * Math.sin(Math.PI * q) * (1 - q); for (let j = 0; j < 4; j++) fx.glow(.405 + .028 * j + .012 * q, .555 - (.05 + .012 * ((j * 7 + i * 3) % 4)) * v * Math.sin(Math.PI * Math.sqrt(q)), .03 + .05 * q, [188, 198, 206], .09 * a); } // spray thrown up at the rocks, more with stronger waves
    if (f.rare) { const R = f.rare, k = Math.sin(Math.PI * Math.min(1, Math.pow(R.p * 1.25, .5))), a = Math.min(1, R.p * 14) * Math.max(0, 1 - R.p * 1.05); for (let i = 0; i < 26; i++) { const h = ((i * 37) % 26) / 26, dx = (((i * 17) % 26) / 26 - .5) * (.03 + .07 * R.p); fx.glow(.462 + dx + .02 * R.p, .60 - .26 * k * h * (1 - Math.abs(dx) * 5), .02 + .03 * (1 - h) + .03 * R.p, [178, 188, 196], a * .13); } }
  } },
};
