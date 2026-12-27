// Black beach sea. Swell comes from the same wave model as the seaside scene (random wave spectrum + separate breakers),
// here with larger, uneven sets, short crests and flat grey light. a = along the beach, z = out to sea (Z0 = water's edge).
import { COMMON as SEA } from '../seaside/shaders.js';
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('sea model changed: ' + a); return s.replace(a, b); };
let C = SEA; for (const [a, b] of [['#define F 1.5\n', '#define F 1.5396\n'], ['#define VH .42', '#define VH .47'], ['#define ZB 14.', '#define ZB 15.'],
  ['uniform sampler2D tSky,tA,tB,tFoam;', 'uniform sampler2D tSky,tA,tB,tFoam,tRock,tDep,tTile;'],
  // short crests: every wave is high in some places and almost gone in others
  ['float strn(float x,vec4 w){ return ', 'float strn(float x,vec4 w){ float e=.5+.5*sin(x*.047+w.z*61.+.8*sin(x*.023+w.z*17.)), e2=.5+.5*sin(x*.13+w.z*29.); return (.42+.62*e+.22*e*e2)*'],
  ['return 1.5*sin(x*.061+s*40.)', 'return 1.9*sin(x*.052+s*40.)'],
  ['float hm=mix(.62,1.25,uLevel)*st', 'float hm=mix(.95,2.25,uLevel)*st'],
  ['mix(5.5,.62,k)*mix(1.,1.5,brk)', 'mix(6.5,.80,k)*mix(1.,1.5,brk)'], ['mix(7.,2.3,k)', 'mix(9.,3.0,k)'],
  ['return mix(.12,1.,smoothstep(Z0-1.,Z0+34.,z))*mix(.6,1.25,uLevel);', 'return mix(.10,1.,smoothstep(Z0-1.,Z0+36.,z))*mix(.55,1.35,uLevel);']]) C = swap(C, a, b);
export const COMMON = C + /* glsl */`
const float CB=.906,SB=.423,KX=1.1547,KY=.6495; const vec3 EYE=vec3(0.,HC,0.); const vec3 AIR=vec3(.47,.52,.565);
vec2 toAS(vec2 xz){ vec2 q=xz-vec2(0.,19.); return vec2(q.x*CB-q.y*SB,q.x*SB+q.y*CB+Z0); }
vec2 toXZ(vec2 as){ as.y-=Z0; return vec2(as.x*CB+as.y*SB,-as.x*SB+as.y*CB)+vec2(0.,19.); }
float ground(float z){ return max(Z0-z,0.)*.055; }
vec3 rg(vec3 c){ return pow(max(c,0.)*2.35,vec3(1.42))*.62; }
vec3 skyT(vec2 uv,float lod){ float az=atan((uv.x-.5)*KX)/TAU, el=(uv.y-VH)*KY/sqrt(1.+pow((uv.x-.5)*KX,2.)); el=max(el,.004); vec2 q=vec2(.655+az*.92-uT*.000032,el*1.42); vec3 c=textureLod(tSky,q,lod).rgb; float l=luma(c); c=mix(vec3(l)*vec3(.93,1.,1.075),c,.30); c=pow(c,vec3(1.35))*2.35; return mix(c,vec3(.47,.52,.565),exp(-el*16.)*.72); }
`;
export const BACK = COMMON + /* glsl */`void main(){ vec3 c=skyT(vUv,0.); vec4 r=texture(tRock,vUv); float d=texture(tDep,vUv).r; vec3 rc=rg(r.rgb); float dist=60.*d/max(1.-d,.01);
  float m=texture(tTile,vec2(vUv.x*.9-uT*.0016,vUv.y*2.2)).b; rc=mix(rc,AIR,sat((1.-exp(-dist*.0016))+.26*smoothstep(.35,.8,m)*smoothstep(90.,240.,dist)*exp(-max(vUv.y-VH,0.)*7.))); fragColor=vec4(mix(c,rc,r.a),1.); }`;
export const SEA_V = COMMON + /* glsl */`in vec3 position; out vec3 vP; out vec2 vAS; out float vH;
void main(){ float dv=max(VH-position.y,.0006); float z=F*HC/dv; vec2 xz=vec2((position.x-.5)*KX*z,z), p=toAS(xz); float lod=clamp(log2(z*z/(F*HC*260.)*256.*RATE1)*.5,0.,8.);
  float h=textureLod(tA,p*RATE1+.13,lod).r*seaAtt(p.y), hb=0., px=0.; float s,b,H,df;
  if(p.y<Z0+76.) for(int i=0;i<5;i++){ float f=breaker(p.x,p.y,uW[i].x+lat(p.x,uW[i].z),strn(p.x,uW[i]),uW[i],s,b,H,df); hb=max(hb,f); float lip=f/max(H,.01); px+=-.42*min(H,1.6)*lip*lip*smoothstep(1.8,0.,abs(s))*b*(1.-b)*4.*smoothstep(.02,.3,H); }
  h=mix(h,h*.4,sat(hb)); vAS=p; vH=hb; vec2 X=toXZ(vec2(p.x,p.y+px)); vP=vec3(X.x,h+hb+ground(p.y),X.y); gl_Position=project(vP); }`;
export const SEA_F = COMMON + /* glsl */`in vec3 vP; in vec2 vAS; in float vH; out vec4 fragColor;
vec3 envR(vec3 P,vec3 R,float lod){ R.y=abs(R.y)+.004; vec2 uv=vec2(.5+R.x/(max(R.z,.05)*KX),VH+R.y/(max(R.z,.05)*KY)); vec3 c=skyT(clamp(uv,vec2(0.,VH),vec2(1.,1.3)),min(lod*.6,3.));
  vec4 far=textureLod(tRock,clamp(uv,.002,.998),lod); if(uv.x>.5) c=mix(c,mix(rg(far.rgb),AIR,.5),far.a);
  float k=.115*R.z-R.x; float t=(P.x+10.5-.115*(P.z-20.))/max(k,1e-3); t=max(t,.02); if(k>0.){ vec3 Q=P+R*t; if(Q.z<92.){ Q.z=max(Q.z,2.); vec2 w=vec2(.5+Q.x/(Q.z*KX),VH+(Q.y-EYE.y)/(Q.z*KY)); if(w.x<.03) w.y=max(w.y,.42); vec4 n=textureLod(tRock,clamp(w,vec2(.012,.002),vec2(.998)),lod); c=mix(c,rg(n.rgb),n.a*smoothstep(94.,58.,Q.z)); } }
  return c; }
void main(){ vec3 V=vP-EYE; float dist=length(V); V/=dist; vec2 suv=vec2(.5+vP.x/(vP.z*KX),VH+(vP.y-EYE.y)/(vP.z*KY)); vec4 rk=texture(tRock,suv); float rd=texture(tDep,suv).r; rd=60.*rd/max(1.-rd,.01); float hid=smoothstep(-.3,.6,dist-rd)*rk.a; vec3 rock=mix(rg(rk.rgb),AIR,1.-exp(-rd*.0016)); if(hid>.995){ fragColor=vec4(rock,1.); return; }
  float x=vAS.x,z=vAS.y; vec2 w2=vP.xz;
  // ---- state of the shore, from the five live waves
  float cover=0.,roll=0.,edge=-99.,lip=0.,film=0.,Hs=0.,front=0.; vec2 bs=vec2(0); float s,b,H; vec3 nz=texture(tTile,vec2(x,z)*.031).rgb; float ld=clamp(log2(dist*dist/(F*HC*1080.)*1024.*.19)*.5+1.,0.,9.);
  if(z<Z0+76.) for(int i=0;i<5;i++){ vec4 w=uW[i]; if(w.x>42.) continue; float tl=w.x+lat(x,w.z), st=strn(x,w), df, h0=breaker(x,z,tl,st,w,s,b,H,df);
    if(h0>.004){ float l2=w.x+lat(x+.25,w.z), tex=b*.55*(textureLod(tFoam,vec2(x,z*2.+uT*.6)*.19,ld).g-.5); bs+=vec2(-df*(crestZ(l2)-crestZ(tl))/.25+tex,df);
      b=sat(b*1.15+(textureLod(tFoam,vec2(x*.013+w.z,.3),2.).b-.42)*1.8*b*(1.-b)*4.)*smoothstep(.10,.42,H); float jag=(textureLod(tFoam,vec2(x*.09,z*.05+uT*.05+w.z),ld).g-.5)*1.6; roll=max(roll,b*smoothstep(-1.9,-.6,s+jag*.5)*smoothstep(3.1,.0,s+jag)); lip=max(lip,smoothstep(.35,1.,h0/H)*smoothstep(.2,.8,H)*(1.-.75*b)); front=max(front,smoothstep(.1,-.4,s)*smoothstep(.1,.7,h0)); Hs=max(Hs,h0); }
    if(z>Z0-.5&&z<Z0+ZB+5.){ float age=tl-(T1+(Z0+ZB-z)/VBORE), a=step(0.,age)*smoothstep(Z0+ZB+4.5,Z0+ZB-1.5,z)*smoothstep(.30,.75,st); cover=max(cover,a*(.60*exp(-age/1.1)+.70*exp(-age/13.))*(.80+.8*(nz.b-.35))); }
    float v=2.75*sqrt(st)*mix(.75,1.12,uLevel), t2=tl-(T1+ZB/VBORE), d=Z0-z+.25*sin(x*.9+w.z*50.)*.6+(textureLod(tTile,vec2(x*.043,w.z),0.).b-.5)*2.4+(textureLod(tTile,vec2(x*.19,w.z*3.),0.).b-.5)*.7, D=v*v-2.*SA*d;
    if(t2>0.&&d>-3.&&t2<32.){ float eg=v*t2-.5*SA*t2*t2; if(eg>-1.) edge=max(edge,eg-d); if(D>0.){ float q=sqrt(D), ti=(v-q)/SA, to=(v+q)/SA, age=t2-ti; if(age>0.){ cover=max(cover,(.66*exp(-age/.7)+.52*exp(-age/5.5))*step(t2,to)); if(t2>to) film=max(film,exp(-(t2-to)/2.6)); } } } }
  float water=smoothstep(-.02,.05,z>Z0+3.?1.:max(edge,z-Z0-1.3*(nz.b-.5)-.35*sin(x*.31+uT*.13)));
  // ---- slopes of the moving surface; what is too small for a pixel becomes blur
  vec4 A=texture(tA,vec2(x,z)*RATE1+.13), B=texture(tB,rot2(.6)*vec2(x,z)*RATE2); vec2 sb=B.yz*rot2(.6); float at=seaAtt(z), shal=smoothstep(Z0-2.,Z0+9.,z);
  vec2 sl=A.yz*at+sb*mix(.35,1.,shal)*mix(.6,1.1,uLevel); float var=max(A.w-dot(A.yz,A.yz),0.)*at*at+max(B.w-dot(B.yz,B.yz),0.);
  // ---- foam: broken fronts, then a net that is stretched and thinned by the water below it
  vec2 fq=vec2(x+.25*sin(z*.7+uT*.11),z+.6*sin(uT*.35+x*.1)); vec4 f1=texture(tFoam,fq*.082), f2=texture(tFoam,(rot2(1.1)*fq)*.27+.3);
  float pat=f1.r*.72+f2.r*.36, th=mix(.84,.12,sat(cover)); float foam=smoothstep(th,th+.09,pat)*(.55+.45*smoothstep(th,th+.3,pat))*step(.03,cover); float rel=(texture(tFoam,fq*.082+vec2(.0,.0035)).r-f1.r)*2.2+(texture(tFoam,(rot2(1.1)*(fq+vec2(0,.02)))*.27+.3).r-f2.r)*1.6;
  // far out: a few small white caps that come and go
  float cap=smoothstep(.80,.93,texture(tTile,vec2(x*.0065+uT*.0011,z*.011+uT*.006)).b*.62+f2.g*.34+A.r*at*.28)*smoothstep(Z0+40.,Z0+75.,z)*smoothstep(420.,160.,z)*smoothstep(.2,.8,uLevel);
  foam=max(max(foam,cap*.7),smoothstep(.22,.62,roll+(f2.g-.5)*.62+(f1.g-.5)*.3)*step(.02,roll)); foam*=water; float rim=water*(1.-smoothstep(.0,.16+.14*f2.g,max(edge,0.)))*step(z,Z0+1.)*step(-.02,edge)*sat(cover*3.); foam=max(foam,rim*smoothstep(.25,.6,f2.g+.2));
  vec3 col=vec3(0);
  // ---- black sand
  if(water<.999){ float e=.006; vec2 su=w2*.9; float gr=texture(tTile,su).g, gr2=texture(tTile,su*4.3).g, un=texture(tTile,w2*.06).b, peb=smoothstep(.72,.86,texture(tTile,w2*2.1).g)*smoothstep(20.,8.,dist), fine=texture(tTile,w2*9.7).g, nf=smoothstep(22.,5.,dist);
    vec3 sand=vec3(.034,.035,.038)*(.35+.6*gr+1.3*gr2*gr2*smoothstep(26.,6.,dist))*(1.+1.1*(fine-.45)*nf)+vec3(.105,.107,.110)*peb*1.1*(.6+.8*fine);
    float sd=z-Z0, wet=max(smoothstep(-19.,-3.0,sd+7.*(un-.5)+1.6*(gr-.5)),film); vec2 sg=(vec2(texture(tTile,su+vec2(e,0)).b,texture(tTile,su+vec2(0,e)).b)-texture(tTile,su).b)*.9/e*.0026; vec3 N=normalize(vec3(-sg.x*(1.-.7*film)-.023,1.,-sg.y*(1.-.7*film)-.050)); vec3 R=reflect(V,N); float Fr=fresnel(dot(-V,N),.025); vec3 rf=vec3(0); float ws=0., jt=(hash21(gl_FragCoord.xy)-.5)*.35, rough=mix(1.,.22,film);
    for(int i=0;i<7;i++){ float o=(float(i)-3.+jt)/3.; float wg=exp(-o*o*2.2); rf+=wg*envR(vP,normalize(vec3(R.x+o*.105*rough,abs(R.y)*(1.+.55*o*rough*(mod(float(i),2.)*2.-1.))+.012*rough,R.z)),4.6*rough+.6); ws+=wg; } rf/=ws;
    float pat2=smoothstep(.30,.66,texture(tTile,vec2(x*.095,z*.17)+.21).b*.7+un*.3), rw=wet*wet*mix(mix(.34,.92,pat2),1.,film)*(1.-.55*peb*(1.-film)); rw*=1.-(1.-film)*(.75*(fine-.45)*nf+.35*(gr2-.45)*nf); col=sand*mix(1.,.55,wet)*.95; col=mix(col,rf,sat(Fr*mix(.10,.95,rw))); }
  // ---- water
  if(water>.001){ vec2 g=sl+bs; float up=sqrt(var*.6)*.55; vec3 n=normalize(vec3(-(g.x*CB+g.y*SB),1.,-(-g.x*SB+g.y*CB)-up*smoothstep(12.,60.,dist))); float nv=max(dot(n,-V),.03); vec3 R=reflect(V,n); float fr=fresnel(nv,.02); fr=mix(fr,min(fr,.58),smoothstep(30.,300.,dist)); float lod=clamp(2.4+log2(1.+sqrt(var)*40.)+2.6*front,0.,7.); vec3 rf=envR(vP,R,lod);
    vec3 body=mix(vec3(.050,.062,.062),vec3(.012,.026,.030),smoothstep(Z0-2.,Z0+22.,z)); // sand stirred up near the beach, dark water outside
    body+=vec3(.050,.071,.070)*lip*(.5+.8*f1.b)*(.35+.65*front)+vec3(.018,.028,.030)*front; float thin=1.-smoothstep(0.,1.3,edge); if(z<Z0+1.) body=mix(body,vec3(.012,.013,.014),thin*.8);
    vec3 wc=body*(1.-fr)+rf*fr*(1.-.42*front*(1.-roll));
    float bump=clamp((f2.g-.5)*1.3+(f1.g-.5)*.7-rel*1.6,-.55,.6); float sh=.70+.30*n.y+.55*bump; sh*=mix(1.,.62+.45*smoothstep(.05,.9,vH/max(Hs,.2)*sat(1.+s*.0)),roll*front); vec3 fc=vec3(.64,.685,.72)*sh*mix(.86,1.,roll); wc=mix(wc,fc,foam*mix(.90,.86,1.-roll)); col=mix(col,wc,water); }
  float fg=1.-exp(-dist*.0016); fg=max(fg,smoothstep(250.,900.,dist)*.86); col=mix(col,AIR,fg*.94); fragColor=vec4(mix(col,rock,hid),1.); }`;

export const NE = 5;
// spray: water torn off the breaking crests, and bursts where a crest meets the rocks
export const PUF_V = COMMON + /* glsl */`in vec3 position; in vec4 iR; in vec2 iK; uniform vec4 uEm[${NE}]; uniform vec3 uRare; out vec2 vQ; out float vA; out float vS2; out float vD;
float hw(float x){ return fract(sin(mod(x,997.)*12.9898)*43758.5453); }
void main(){ vec3 p=vec3(0.); float al=0.,sz=.3; vQ=position.xy; vS2=iR.z;
  if(iK.x<.5){ vec4 w=uW[int(iR.x*4.99)]; float a=mix(-62.,95.,hw(iR.y*91.7+w.z*37.)), tl=w.x+lat(a,w.z), st=strn(a,w); float s,b,H,df; float zc=crestZ(tl); breaker(a,zc,tl,st,w,s,b,H,df); float lf=fract(uT*(.45+.4*iR.z)+iR.w);
    vec2 X=toXZ(vec2(a,zc-.5+lf*2.2)); p=vec3(X.x,H*(.80+.55*lf*(1.1-lf)*2.)+.35*iR.w*lf,X.y); sz=(.30+.70*lf)*(.6+.6*iR.z)*sqrt(H+.2); al=smoothstep(.15,.5,b)*smoothstep(T1+5.,T1+1.,tl)*smoothstep(.45,1.1,H)*.24*smoothstep(0.,.15,lf)*(1.-lf); }
  else { int j=int(iK.y+.5); vec4 E=uEm[min(j,${NE - 1})]; float tl=99.,st=0.; if(j>=${NE}){ E=vec4(-2.9,.2,63.4,1.); tl=uRare.x; st=uRare.y; } else { vec2 as=toAS(E.xz); float ta=(7.94-sqrt(max(as.y-Z0,0.)))/.387; for(int i=0;i<5;i++){ float q=uW[i].x+lat(as.x,uW[i].z)-ta; if(q>0.&&q<tl){ tl=q; st=E.w*(strn(as.x,uW[i])*1.25-.25)*mix(.5,1.25,uLevel); } } }
    float mist=step(.72,iR.w); float dl=(j>=${NE}?1.7:.55)*iR.x*iR.x; tl-=dl; if(tl>0.&&st>0.){ float an=iR.y*TAU, sp=mix(.35,2.6,iR.z)*st, up=(2.6+7.4*pow(iR.w/.72*(1.-mist)+mist*iR.z*.75,.8))*pow(st,.62)*(1.-.35*iR.z*(1.-mist))*(1.-.28*iR.x); float dr=mist>.5?.75:.28; float kt=(1.-exp(-dr*tl))/dr; float gv=mist>.5?1.2:9.8;
      p=E.xyz+vec3((hash21(iR.xy*77.)-.5)*3.6*st,0.,(iR.x-.5)*1.5)+vec3(cos(an)*sp+.9*(mist+.3),up,sin(an)*sp*.5)*kt; p.y-=.5*gv*tl*kt; float life=mist>.5?5.2:2.8*pow(st,.4); al=(mist>.5?.075:.40)*smoothstep(0.,.10,tl)*smoothstep(life,life*.35,tl)*smoothstep(-.4,.15,p.y); sz=(mist>.5?mix(.8,2.4,iR.z)*(.55+tl*.42):mix(.10,.42,iR.z*iR.z)*(1.+tl*.55))*pow(st,.4); al*=min(st,1.); } }
  if(al<.004){ gl_Position=vec4(3.,3.,3.,1.); vA=0.; vD=0.; return; } vA=al; vD=length(p-EYE); float rt=iR.y*6.28+uT*.1*(iR.x-.5); vec2 c=vec2(cos(rt)*position.x-sin(rt)*position.y,sin(rt)*position.x+cos(rt)*position.y)*sz; gl_Position=project(p+vec3(c,0.)); }`;
export const PUF_F = COMMON + /* glsl */`in vec2 vQ; in float vA; in float vS2; in float vD; uniform vec2 uRes; out vec4 fragColor;
void main(){ float r=length(vQ); if(r>1.) discard; vec2 uv=gl_FragCoord.xy/uRes; float n=texture(tTile,vQ*.10+vS2*7.).g*.65+texture(tTile,vQ*.045+vS2*3.).b*.6; float a=vA*sat((1.-r)*1.7)*smoothstep(.22+.45*r,.85,n+.25); float d=texture(tDep,uv).r; d=60.*d/max(1.-d,.01); a*=1.-texture(tRock,uv).a*smoothstep(.8,2.2,vD-d); vec3 c=vec3(.66,.705,.74)*(.82+.3*n)*(.9+.18*vQ.y); fragColor=vec4(c*a,a); }`;
export const TILE = /* glsl */`vec2 hp(vec2 i,float P){ return hash22(mod(i,P)+3.1); }
float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hash21(mod(i,P)),hash21(mod(i+vec2(1,0),P)),f.x),mix(hash21(mod(i+vec2(0,1),P)),hash21(mod(i+vec2(1,1),P)),f.x),f.y); }
float fb(vec2 u,float P,int o){ float s=0.,a=.5,w=0.; for(int i=0;i<o;i++){ s+=a*vn(u*P+float(i)*17.,P); w+=a; a*=.52; P*=2.; } return s/w; }
float cell(vec2 u,float P){ vec2 p=u*P,n=floor(p),f=fract(p); float a=8.,b=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+hp(n+g,P)-f; float d=length(r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return b-a; }
void main(){ vec2 u=vUv; vec2 w=u+.045*(vec2(fb(u+.2,5.,4),fb(u+.7,5.,4))-.5)*2.+.012*(vec2(fb(u+.4,18.,3),fb(u+.9,18.,3))-.5)*2.; float hol=fb(u+.13,4.,5);
  float l=max(1.-smoothstep(.0,.36,cell(w,9.)),.82*(1.-smoothstep(0.,.42,cell(w+.31,21.)))); l=max(l,.66*(1.-smoothstep(0.,.5,cell(w+.57,47.)))); l=mix(l,1.,smoothstep(.56,.80,hol)*.6); l*=.55+.75*smoothstep(.28,.68,hol);
  float gr=.55*fb(u,64.,4)+.45*(1.-sat(cell(w,72.)*1.2)); fragColor=vec4(sat(l),sat((gr-.32)*1.9),sat((fb(u,6.,6)-.5)*1.75+.5),1.); }`;
