// Offline tracer for the bay (never shipped): suspension bridge, far shore city (same buildings as the city scene), pier. S = lit, W = lamps and windows, sky mask, bridge/pier mask.
import { F as CITY } from '../../city/offline/city.page.js'; import { bindTextures } from '../../city/offline/facade.glsl.js'; import { GLSL } from '../../../core/glsl.js'; import { SKY } from '../common.js';
const post = (name, px, w, h) => fetch(`/?name=${name}&w=${w}&h=${h}`, { method: 'POST', body: px });
const cut = (a, b) => { const i = CITY.indexOf(a), j = CITY.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('cut ' + a + ' / ' + b); return CITY.slice(i, j); };
let lots = cut('uvec3 seed;', 'Hit hit(vec3 o,vec3 d){') + cut('vec3 wcol(', 'vec3 roofLamp('); { const i = lots.indexOf('float cl='), j = lots.indexOf('B.ty=floor'); lots = lots.slice(0, i) + `vec2 wp=rot2(-CA)*c; float az=wp.x/max(wp.y,1.); float e=1.05*exp(-pow((az-.09)/.055,2.))+.75*exp(-pow((az+.13)/.05,2.))+.8*exp(-pow((az+.36)/.09,2.))+.95*exp(-pow((az-.46)/.07,2.))+.45*exp(-pow((az-.24)/.06,2.)); float back=smoothstep(1400.,1750.,wp.y); B.h=11.+20.*a*a+10.*b+back*e*(18.+150.*pow(a,1.6)); B.h=floor(B.h/3.4)*3.4+.9; ` + lots.slice(j); }
const FR = `#version 300 es
precision highp float; precision highp int; uniform int uS; uniform vec2 uRes; uniform int uSeed; layout(location=0) out vec4 oS; layout(location=1) out vec4 oW;
${GLSL}${SKY}
const float CA=.52; float gGlow;
${lots}
const vec2 T1=vec2(-107.,560.), BD=vec2(.5263,.8503); const float SP=570., SD=114.; // first tower, bridge direction, main and side span
float rise(float s){ float u=(s-285.)/399.; return 7.*max(1.-u*u,0.); } // the deck is a long shallow arch
float cabY(float s){ if(s<0.||s>SP){ float k=(s<0.?-s:s-SP)/SD; return mix(122.6,69.,k)-13.*k*(1.-k); } float a=800.; return 71.+a*(cosh((s-SP*.5)/a)-1.); } // catenary
// materials: 10 bridge steel, 11 cable, 12 lamp, 13 pier ground, 14 pier building, 15 tree
// Portal tower: two stout, almost upright legs, a deep top beam with a dished crown and an arched soffit, a slim arched strut between deck and water
float bev(vec3 q,float r){ q+=r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float twr(vec3 p){ float y=p.y,k=clamp(y/126.,0.,1.),ax=abs(p.x); float cx=mix(19.2,16.6,k), hw=mix(3.35,2.95,k), hd=mix(4.1,3.3,k), in0=cx-hw;
  vec2 q=vec2(ax-cx,p.z); q=abs(q)-vec2(hw,hd); float leg=max(max(q.x,q.y),(q.x+q.y+1.15)*.7071); // chamfered corners
  float crown=126.-1.9*(1.-min(1.,(ax*ax)/(cx*cx))); float w=clamp(ax/in0,0.,1.), sof=117.4-10.5*(1.-pow(max(1.-pow(w,3.2),0.),.42));
  float rec=smoothstep(-.35,.35,ax-(in0+.2+max(0.,(y-107.)*.20))); float d=min(leg,max(max(ax-cx,(sof-y)*.6),abs(p.z)-hd*.70)); if(y>106.&&ax<cx) d=max(d,min(abs(p.z)-hd*mix(.70,1.,rec),6.));
  float ss=27.8-1.9*(ax/in0)*(ax/in0); d=min(d,max(max(ax-cx,max(y-30.8,ss-y)),abs(p.z)-hd*.42));
  if(y<8.5) d=min(d,max(max(q.x,q.y)-.28,y-8.3)+(.10*step(0.,sin((ax+p.z)*7.)))*step(y,8.2)); return max(d,y-crown); }
void tower(vec3 o,vec3 d,vec3 inv,float s,inout Hit h){ vec3 a=(vec3(-24.,-1.,s-5.2)-o)*inv,b=(vec3(24.,126.5,s+5.2)-o)*inv; vec3 n0=min(a,b),n1=max(a,b); float t=max(n0.x,max(n0.y,max(n0.z,0.))),t1=min(min(n1.x,min(n1.y,n1.z)),h.t); if(t>=t1) return;
  vec3 c=vec3(0.,0.,s); for(int i=0;i<140;i++){ vec3 p=o+d*t-c; float q=twr(p); if(q<.02){ vec2 e=vec2(.05,0.); h.t=t; h.m=10.; h.roof=0.; h.n=normalize(vec3(twr(p+e.xyy)-twr(p-e.xyy),twr(p+e.yxy)-twr(p-e.yxy),twr(p+e.yyx)-twr(p-e.yyx))); return; } t+=max(q*.62,.02); if(t>t1) return; } }
// convex prism in x: anchorage wall whose back follows the cable down to the ground. w = distance outward from the tower-side face
void wedge(vec3 o,vec3 d,float x0,float x1,float m,float e,float len,float top,float slope,float y0,float tag,inout Hit h){ float t0=0.,t1=h.t; vec3 n=vec3(0.); for(int i=0;i<7;i++){ vec4 P=i==0?vec4(1,0,0,x1):i==1?vec4(-1,0,0,-x0):i==2?vec4(0,0,-e,-m*e):i==3?vec4(0,0,e,m*e+len):i==4?vec4(0,-1,0,-y0):i==5?vec4(0.,1.,e*slope,top+m*e*slope):vec4(0,1,0,top); float dn=dot(P.xyz,d), k=P.w-dot(P.xyz,o); if(abs(dn)<1e-7){ if(k<0.) return; continue; } float t=k/dn; if(dn<0.){ if(t>t0){ t0=t; n=P.xyz; } } else t1=min(t1,t); if(t0>=t1) return; } if(t0<=0.) return; h.t=t0; h.m=10.; h.roof=tag; h.n=normalize(n); }
// underside of a deck: the surface y = y0 + rise(z), |x| < hx
void slab(vec3 o,vec3 d,float y0,float hx,float tag,inout Hit h){ float c=7./(399.*399.), z=o.z-285.; float A=c*d.z*d.z, B=d.y+2.*c*z*d.z, C=o.y-y0-7.+c*z*z; float D=B*B-4.*A*C; if(D<0.) return; D=sqrt(D); for(int i=0;i<2;i++){ float t=A<1e-9?-C/B:(-B+(i==0?-D:D))/(2.*A); if(t<=1.||t>=h.t) continue; vec3 p=o+d*t; if(abs(p.x)>hx||p.z<-SD||p.z>SP+SD) continue; h.t=t; h.m=10.; h.roof=tag; h.n=vec3(0.,-sign(d.y),0.); } }
// curved approach: a flat ring sector at deck height on round piers. C = centre, a0/a1 = angle range
void arc(vec3 o,vec3 d,vec2 C,float R,float a0,float a1,inout Hit h){ float am=.5*(a0+a1),ah=.5*(a1-a0); vec2 q=o.xz-C; float A=dot(d.xz,d.xz),B=dot(q,d.xz);
  for(int i=0;i<2;i++){ float r=R+(i==0?11.5:-11.5); float D=B*B-A*(dot(q,q)-r*r); if(D<0.) continue; D=sqrt(D); for(int j=0;j<2;j++){ float t=(-B+(j==0?-D:D))/A; if(t<1.||t>h.t) continue; vec3 p=o+d*t; float y=p.y; if(y<50.6||y>61.4) continue; vec2 e=p.xz-C; float a=atan(e.y,e.x)-am; a-=6.2831853*floor(a/6.2831853+.5); if(abs(a)>ah) continue; bool rail=y>60.4; float al=a*r; if(rail&&y<61.25&&fract(al/3.)>.08) continue; if(y>52.6&&y<57.2) continue; h.t=t; h.m=10.; h.roof=y>57.?1.:5.; vec2 n=e/r*(dot(e,d.xz)>0.?-1.:1.); h.n=vec3(n.x,0.,n.y); } }
  for(int i=0;i<4;i++){ float y=i==0?50.6:i==1?52.6:i==2?57.2:60.4; float t=(y-o.y)/d.y; if(t<1.||t>h.t) continue; vec2 e=o.xz+d.xz*t-C; if(abs(length(e)-R)>11.5) continue; float a=atan(e.y,e.x)-am; a-=6.2831853*floor(a/6.2831853+.5); if(abs(a)>ah) continue; h.t=t; h.m=10.; h.roof=1.; h.n=vec3(0.,-sign(d.y),0.); }
  for(int i=0;i<8;i++){ float a=a0+(a1-a0)*(float(i)+.6)/8.; vec2 e=vec2(cos(a),sin(a)); for(int j=0;j<2;j++){ vec2 c=C+e*(R+(j==0?6.5:-6.5)); cyl(o,d,vec3(c.x,-1.,c.y),vec3(c.x,50.7,c.y),1.5,10.,h); if(h.m==10.&&h.roof==0.&&abs(length((o+d*h.t).xz-c)-1.5)<.05) h.roof=3.; }
    } for(int i=0;i<18;i++){ float a=a0+(a1-a0)*(float(i)+.5)/18.; vec2 c=C+vec2(cos(a),sin(a))*(R+10.); cyl(o,d,vec3(c.x,60.4,c.y),vec3(c.x,69.5,c.y),.13,11.,h); sph(o,d,vec3(c.x,69.6,c.y),vec3(.9,.36,.9),12.,h); } }
void bridge(vec3 o0,vec3 d0,inout Hit h){ vec3 q=o0-vec3(T1.x,0.,T1.y); vec3 o=vec3(q.x*BD.y-q.z*BD.x,q.y,q.x*BD.x+q.z*BD.y), d=vec3(d0.x*BD.y-d0.z*BD.x,d0.y,d0.x*BD.x+d0.z*BD.y); float t0=h.t; vec3 inv=1./(d+vec3(1.3e-7,1.7e-7,1.1e-7)); // x across, z along
  const float A0=-SD, A1=SP+SD, PN=17.2727; // PN = truss panel
  for(int i=0;i<2;i++){ float s=float(i)*SP; tower(o,d,inv,s,h); for(int j=0;j<2;j++){ float x=float(j)*38.4-19.2, q=j==0?-1.:1.; box(o,inv,vec3(x-7.,-1.,s-8.5),vec3(x+7.,4.4,s+8.5),10.,3.,h); box(o,inv,vec3(min(x+q*7.,x+q*10.),-1.,s-6.),vec3(max(x+q*7.,x+q*10.),2.3,s+6.),10.,3.,h); }
    float e=float(i)*2.-1., m=i==0?A0:A1; // anchorage: two clad walls, open between them for the decks, on a wide low base
    for(int j=0;j<2;j++){ float x=float(j)*36.6-18.3; wedge(o,d,x-3.,x+3.,m,e,74.,70.5,.74,7.,4.,h); wedge(o,d,x-3.,x+3.,m+e*46.,e,42.,37.,0.,7.,4.,h); }
    box(o,inv,vec3(-15.4,-1.,min(m+e*3.,m+e*84.)),vec3(15.4,46.,max(m+e*3.,m+e*84.)),10.,4.,h); box(o,inv,vec3(-23.2,5.2,min(m-e*2.2,m+e*90.)),vec3(23.2,7.2,max(m-e*2.2,m+e*90.)),10.,6.,h); box(o,inv,vec3(-22.,-1.,min(m-e*1.2,m+e*89.)),vec3(22.,5.3,max(m-e*1.2,m+e*89.)),10.,3.,h); }
  slab(o,d,58.9,16.6,1.,h); slab(o,d,49.,14.9,5.,h);
  box(o,inv,vec3(-14.8,58.6,A0-40.),vec3(14.8,60.4,A0),10.,1.,h); box(o,inv,vec3(-14.8,58.6,A1),vec3(14.8,60.4,A1+40.),10.,1.,h);
  // stiffening truss: inner and outer skin of each side give the members real thickness; behind them the lower deck's fences
  for(int i=0;i<8;i++){ float sd=(i&1)==0?-1.:1.; int L=i>>1; float x=sd*(L==0?14.6:L==1?13.75:L==2?7.2:16.6); float t=(x-o.x)*inv.x; if(t<=0.||t>=h.t) continue; vec3 p=o+d*t; float s=p.z; if(s<A0||s>A1) continue; float y=p.y-rise(s); if(y<48.8||y>62.) continue; bool on=false; float tag=2.; float jj=mod(s+SD,PN)/PN;
    if(L<2){ float v=(y-50.)/8.2; float zg=abs(abs(jj*2.-1.)-v)*PN*.5*.72; float b0=abs(jj-.5)*PN, b1=min(jj,1.-jj)*PN; bool web=v>0.&&v<1.&&(zg<.50||b0<.30||b1<.30); bool gus=(v<.16&&b0<1.5*(1.-v*3.))||(v>.86&&v<1.08&&b1<1.9); on=web||gus||y<50.05||y>58.&&y<59.3; if(L==1) tag=7.; }
    else if(L==2){ on=(y>50.&&y<51.3)||(y>51.3&&y<56.2&&(abs(mod(s,4.318)-2.159)<.13||abs(y-53.)<.08||abs(y-54.6)<.08||abs(y-56.1)<.12)); tag=8.; }
    else { on=y>58.9&&y<60.35; if(!on&&y>=60.35&&(abs(y-61.5)<.07||abs(y-61.05)<.04||abs(y-60.7)<.04||abs(mod(s,2.6)-1.3)<.06)&&y<61.57){ h.t=t; h.m=11.; h.roof=0.; h.n=vec3(-sign(d.x),0.,0.); continue; } tag=9.; }
    if(on){ h.t=t; h.m=10.; h.roof=tag; h.n=vec3(-sign(d.x),0.,0.); } }
  // floor beams across the bridge under both decks, every half panel
  { float hp=PN*.5; float zs=o.z, ze=o.z+d.z*min(h.t,3000.); float k0=ceil((max(min(zs,ze),A0)-A0)/hp), k1=floor((min(max(zs,ze),A1)-A0)/hp); for(int i=0;i<100;i++){ float k=d.z>0.?k0+float(i):k1-float(i); if(k<k0||k>k1) break; float s=A0+k*hp, t=(s-o.z)*inv.z; if(t<=0.||t>=h.t) break; vec3 p=o+d*t; float y=p.y-rise(s), a=abs(p.x); if(a<16.4&&y<58.95&&y>57.5+max(0.,a-14.)*.55||a<14.6&&y>47.9&&y<49.05){ h.t=t; h.m=10.; h.roof=y>55.?1.:5.; h.n=vec3(0.,0.,-sign(d.z)); break; } } }
  for(int i=0;i<2;i++){ float x=float(i)*30.6-15.3; float t=(x-o.x)*inv.x; if(t>0.){ vec3 p=o+d*t; if(p.z>A0-1.&&p.z<A1+1.){ float cy=cabY(p.z), sl=(cabY(p.z+.5)-cabY(p.z-.5)), rt=sqrt(1.+sl*sl); float ds=(p.y-cy)/rt; const float HP=PN*.5; float kz=abs(mod(p.z-A0+HP*.5,HP)-HP*.5); float R=kz<.42?.62:.40; bool tw=abs(p.z)<3.||abs(p.z-SP)<3.; float tag=0.; vec3 cn=vec3(0.); bool hc=false;
        if(abs(ds)<R){ hc=true; tag=kz<.42?3.:1.; float u=ds/R; cn=vec3(-sign(d.x)*sqrt(1.-u*u),u,0.); } else if(abs(ds-1.25)<.045||ds>0.&&ds<1.25&&kz<.05){ hc=true; tag=0.; cn=vec3(-sign(d.x),0.,0.); } // cable, clamps, hand ropes
        else if(!tw&&p.y>60.+rise(p.z)&&p.y<cy&&abs(kz-.24)<.055){ hc=true; tag=0.; cn=vec3(-sign(d.x),0.,0.); } // paired hanger ropes
        if(hc&&t<h.t){ h.t=t; h.m=11.; h.roof=tag; h.n=cn; }
        float k=A0+floor((p.z-A0)/HP+.5)*HP; if(k>A0+2.&&k<A1-2.&&abs(k)>4.&&abs(k-SP)>4.) sph(o,d,vec3(x,cabY(k)+.75,k),vec3(.34),16.,h); } } }
  // street lamps on the upper deck: tapered mast with a curved arm reaching over the road
  for(int i=0;i<2;i++){ float x=float(i)*32.-16.; float t=(x-o.x)*inv.x; float z=o.z+d.z*t; const float LS=PN*2.; for(int j=-1;j<=1;j++){ float k=A0+(floor((z-A0)/LS)+.5+float(j))*LS; if(k<A0-30.||k>A1+30.) continue; float y=60.4+rise(k), q=-sign(x); cyl(o,d,vec3(x,y,k),vec3(x,y+9.2,k),.12,11.,h); cyl(o,d,vec3(x,y+9.2,k),vec3(x+q*1.1,y+10.1,k),.09,11.,h); cyl(o,d,vec3(x+q*1.1,y+10.1,k),vec3(x+q*3.4,y+10.4,k),.08,11.,h); sph(o,d,vec3(x+q*3.6,y+10.3,k),vec3(.85,.26,.42),12.,h); } }
  for(int i=0;i<2;i++) for(int j=0;j<2;j++){ float x=float(j)*33.2-16.6; cyl(o,d,vec3(x,125.5,float(i)*SP),vec3(x,129.4,float(i)*SP),.09,11.,h); sph(o,d,vec3(x,127.,float(i)*SP),vec3(.42),17.,h); }
  if(h.t<t0&&h.m>9.5) h.n=vec3(h.n.x*BD.y+h.n.z*BD.x,h.n.y,-h.n.x*BD.x+h.n.z*BD.y);
  }
void arcs(vec3 o,vec3 d,inout Hit h){ float f=atan(-BD.x,BD.y); vec2 E=T1+BD*(SP+SD+38.); vec2 n=vec2(BD.y,-BD.x); float a=atan(-n.y,-n.x); arc(o,d,E+n*430.,430.,a-1.25,a,h); E=T1-BD*(SD+38.); n=vec2(-BD.y,BD.x); a=atan(-n.y,-n.x); arc(o,d,E+n*260.,260.,a-1.1,a,h); }
// container crane at a distance: portal, tall frame, boom over the water (raised on some), few lights
void crane(vec3 o,vec3 d,vec3 b,float up,inout Hit h){ float X=o.x+d.x*(b.z-o.z)/d.z; if(abs(X-b.x)>70.) return; for(int i=0;i<2;i++){ float x=b.x+float(i)*18.-9.; for(int j=0;j<2;j++){ float z=b.z+float(j)*24.; cyl(o,d,vec3(x,0.,z),vec3(x,44.,z),.75,18.,h); } cyl(o,d,vec3(x,15.,b.z),vec3(x,15.,b.z+24.),.6,18.,h); cyl(o,d,vec3(x*.5+b.x*.5,44.,b.z+6.),vec3(b.x+(x-b.x)*.3,66.,b.z+8.),.55,18.,h); cyl(o,d,vec3(x,40.,b.z),vec3(x,40.,b.z+24.),.7,18.,h); }
  cyl(o,d,vec3(b.x-9.,15.,b.z),vec3(b.x+9.,15.,b.z),.7,18.,h); cyl(o,d,vec3(b.x-9.,40.,b.z),vec3(b.x+9.,40.,b.z),.8,18.,h); cyl(o,d,vec3(b.x-9.,15.,b.z),vec3(b.x+9.,40.,b.z),.35,18.,h);
  vec3 e=up>.5?b+vec3(-20.,88.,-6.):b+vec3(-52.,42.,-6.); cyl(o,d,b+vec3(26.,41.5,4.),b+vec3(-9.,41.5,-2.),1.,18.,h); cyl(o,d,b+vec3(-9.,41.5,-2.),e,.9,18.,h); cyl(o,d,b+vec3(0.,66.,8.),e*.6+(b+vec3(-9.,41.5,-2.))*.4,.22,18.,h); cyl(o,d,b+vec3(0.,66.,8.),b+vec3(24.,42.,4.),.22,18.,h);
  sph(o,d,b+vec3(0.,67.,8.),vec3(.55),17.,h); sph(o,d,b+vec3(-8.,39.,-1.5),vec3(.7),12.,h); sph(o,d,b+vec3(8.,39.,-1.5),vec3(.6),12.,h); sph(o,d,e+vec3(0.,1.2,0.),vec3(.45),17.,h); }
// moored motor yacht
void yacht(vec3 o,vec3 d,vec3 b,float L,float f,inout Hit h){ vec3 inv=1./(d+vec3(1.3e-7,1.7e-7,1.1e-7)); Hit g=h; sph(o,d,b+vec3(0.,1.9,0.),vec3(L,2.3,1.9),19.,g); if(g.t<h.t&&(o.y+d.y*g.t)<1.9) h=g; box(o,inv,b+vec3(-L*.55,1.8,-1.5),b+vec3(L*.30,3.2,1.5),19.,1.,h); box(o,inv,b+vec3(-L*.35,3.1,-1.2),b+vec3(L*.08,4.3,1.2),19.,2.,h); cyl(o,d,b+vec3(-L*.1,3.,0.),b+vec3(-L*.1,f>.5?13.:7.,0.),.09,11.,h); sph(o,d,b+vec3(-L*.1,f>.5?13.1:7.1,0.),vec3(.22),12.,h); }
float land(vec3 p){ float n=26.*sin(p.x*.0041+1.)+14.*sin(p.x*.013); return p.z-(1330.+n); }
Hit hit(vec3 o,vec3 d){ Hit h; h.t=1e9; h.m=0.; h.n=vec3(0.,1.,0.); h.roof=0.; vec3 inv=1./(d+vec3(1.3e-7,1.7e-7,1.1e-7)); if(o.z<1300.){ bridge(o,d,h); arcs(o,d,h); for(int i=0;i<5;i++) crane(o,d,vec3(-292.+float(i)*66.+(i>2?34.:0.),2.,1262.),i==1||i==4?1.:0.,h); box(o,inv,vec3(-420.,-1.,1255.),vec3(70.,2.6,1330.),13.,0.,h); }
  // pier with the wheel's base and low lit halls
  if(o.z<1300.){ o.x-=42.; for(int i=0;i<9;i++){ float f=float(i); vec2 r=hash22(vec2(f,8.3)); yacht(o,d,vec3(126.+f*27.+9.*r.x,0.,588.-3.*r.y),5.+3.6*r.y,step(.55,r.x),h); } box(o,inv,vec3(112.,1.5,594.5),vec3(900.,2.6,596.),13.,0.,h); box(o,inv,vec3(112.,-1.,596.),vec3(900.,2.4,770.),13.,0.,h); box(o,inv,vec3(136.,2.4,704.),vec3(176.,11.,736.),14.,1.,h); box(o,inv,vec3(212.,2.4,700.),vec3(268.,9.5,734.),14.,2.,h); box(o,inv,vec3(286.,2.4,692.),vec3(330.,15.,730.),14.,3.,h); box(o,inv,vec3(181.,2.4,630.),vec3(211.,7.4,652.),14.,4.,h);
    for(int i=0;i<15;i++){ float f=float(i); vec2 r=hash22(vec2(f,3.7)); float x=120.+f*17.+r.x*10.; sph(o,d,vec3(x,5.6,599.+2.*r.y),vec3(.30),12.,h); cyl(o,d,vec3(x,2.4,599.+2.*r.y),vec3(x,5.4,599.+2.*r.y),.09,11.,h); vec3 tc=vec3(126.+f*15.5+8.*r.y,5.6,612.+34.*r.x); if(abs(tc.x-196.)>19.) sph(o,d,tc,vec3(3.4+1.5*r.x,3.2+1.6*r.y,3.4),7.,h); } o.x+=42.; }
  // far shore
  vec3 o2=o, d2=d; o2.xz=rot2(CA)*o.xz; d2.xz=rot2(CA)*d.xz; Hit g; g.t=h.t; g.m=0.; g.n=h.n; g.roof=0.; vec3 i2=1./(d2+vec3(1.3e-7,1.7e-7,1.1e-7)); float t=o.z<1290.?(d.z>0.?(1290.-o.z)/d.z:1e9):0.; if(t<h.t) for(int i=0;i<230;i++){ vec3 p=o2+d2*(t+1e-3+t*2e-5); if(p.y>200.&&d.y>=0.||t>g.t||t>3400.||p.y<0.) break; Lot L=lotAt(p.xz); vec2 a=(L.b.xy-o2.xz)*i2.xz,b=(L.b.zw-o2.xz)*i2.xz; float te=min(max(a.x,b.x),max(a.y,b.y)); vec2 cw=rot2(-CA)*((L.b.xy+L.b.zw)*.5);
    if(L.kind<.5&&land(vec3(cw.x,0.,cw.y))>34.){ Bld B=bld(L); vec2 lo=L.b.xy+B.mg*.5,hi=L.b.zw-B.mg*.5; vec3 E=vec3(B.ins,0.,B.ins),E2=vec3(B.ins2,0.,B.ins2); float H1=B.h-B.top; if(B.pod>0.) box(o2,i2,vec3(lo.x,0.,lo.y),vec3(hi.x,B.pod,hi.y),1.,0.,g); box(o2,i2,vec3(lo.x,0.,lo.y)+E,vec3(hi.x,H1,hi.y)-E,1.,0.,g); if(B.top>0.) box(o2,i2,vec3(lo.x,H1-1.,lo.y)+E2,vec3(hi.x,B.h,hi.y)-E2,1.,0.,g); }
    t=te; }
  if(g.t<h.t){ h=g; h.n.xz=rot2(-CA)*g.n.xz; }
  if(o.z<1300.){ float tz=(1326.-o.z)*inv.z; vec3 p=o+d*tz; if(tz>0.&&tz<h.t&&p.y<9.){ float k=floor(p.x/31.+.5); for(int j=-1;j<=1;j++){ float c=k+float(j); vec2 r=hash22(vec2(c,9.1)); if(r.x<.22) continue; float x=c*31.+14.*(r.y-.5); vec3 q=vec3(x,5.5+2.5*r.x,1326.); q.z+=-land(vec3(x,0.,1330.))*1.; sph(o,d,q,vec3(.62),12.,h); } } }
  if(d.y<0.){ float tw=-o.y/d.y; if(tw<h.t){ vec3 p=o+d*tw; h.t=tw; h.n=vec3(0.,1.,0.); h.m=land(p)>0.?13.:20.; } }
  return h; }
float hill(float az){ return .012+.016*fbm(vec2(az*4.+3.,1.),5)+.020*exp(-pow((az+.30)/.22,2.))+.010*exp(-pow((az-.42)/.16,2.)); }
void main(){ vec2 px=gl_FragCoord.xy; seed=uvec3(uint(px.x),uint(px.y)*7919u,uint(uS)*104729u+17u); rnd(); rnd(); vec2 j=vec2(rnd()+rnd()-1.,rnd()+rnd()-1.)*.75; vec3 d=bayRay((px+j)/uRes), o=vec3(0.,12.,0.); vec3 S=vec3(0.),W=vec3(0.); float sky=0.,mask=0.; vec3 d0=d; const vec3 WW=vec3(1.,.78,.52);
  Hit h=hit(o,d); vec3 p=o+d*h.t; float haze=1.;
  if(h.m==0.||h.m==20.&&d.y>=-.0002){ float az=atan(d.x,d.z); if(d.y<hill(az)&&d.y>-.001){ vec3 hc=baySky(normalize(vec3(d.x,.02,d.z))); S=mix(vec3(.004,.006,.010),hc,.55); float k=hash21(floor(vec2(az*900.,d.y*1100.))); vec2 f=fract(vec2(az*900.,d.y*1100.))-.5; if(k>.965&&d.y<hill(az)*.75) W+=vec3(1.,.72,.42)*.5*step(length(f),.33); } else sky=1.; }
  else if(h.m==20.){ S=vec3(0.); }
  else { haze=exp(-pow(h.t/5200.,1.3)); vec3 n=h.n; vec3 amb=baySky(vec3(0.,1.,0.))*1.6+vec3(.012,.014,.020);
    if(h.m==1.||h.m==2.){ vec3 lp=p; lp.xz=rot2(CA)*p.xz; Hit g=h; g.n.xz=rot2(CA)*h.n.xz; vec3 ld=d; ld.xz=rot2(CA)*d.xz; gL=lotAt((lp-g.n*.02).xz); if(gL.kind<.5) gB=bld(gL); if(h.m==1.){ gDist=h.t*.55; Surf s=facade(lp,ld,g); if(s.glass){ vec3 rn=s.n; rn.xz=rot2(-CA)*rn.xz; vec3 rr=reflect(d,rn); s.em+=baySky(normalize(vec3(rr.x,abs(rr.y)+.02,rr.z)))*(s.f0+(1.-s.f0)*pow(1.-sat(-dot(d,rn)),5.))*.9; } S=s.al*(amb*(.7+.5*max(n.y,0.)+.45*max(-n.x,0.))+vec3(.20,.115,.055)*exp(-p.y/16.)+vec3(.022,.016,.012)); W=s.em*1.35; } else S=vec3(.12)*amb; }
    else if(h.m==12.){ W=WW*(p.z>1200.?9.:7.); } else if(h.m==16.) W=vec3(.86,.97,1.)*6.; else if(h.m==17.) W=vec3(1.,.10,.05)*1.6;
    else if(h.m==13.){ S=vec3(.10,.095,.09)*(amb*1.4+WW*.10*(.4+.6*vnoise(p.xz*.12))); if(n.z<-.5) S*=.4; if(p.z>1200.) S*=.6; }
    else if(h.m==7.){ S=vec3(.030,.048,.022)*(amb*2.+WW*.35*vnoise(p*.5)); }
    else if(h.m==14.){ S=vec3(.25,.23,.21)*(amb*1.2+WW*.05); if(n.z<-.5||abs(n.x)>.5){ float u=n.z<-.5?p.x:p.z; float fy=(p.y-2.6)/4.2; vec2 c=vec2(floor(u/3.2),floor(fy)); vec2 f=vec2(fract(u/3.2),fract(fy)); if(f.x>.06&&f.x<.94&&f.y>.10&&f.y<.80&&H(c+h.roof*9.,3.)<.78) W=blackbody(2800.+900.*H(c,4.))*(.35+.75*H(c+h.roof,5.))*(.7+.5*f.y); } }
    else { // painted steel, washed by warm lights from the deck up and from the pier heads
      vec2 bp=p.xz-T1; float s=dot(bp,BD); vec3 al=vec3(.62,.64,.65),e=vec3(0.); const vec3 CW=vec3(.86,.96,1.); float yy=p.y; vec3 nb=n;
      const vec3 WT=vec3(1.,.925,.80), DK=vec3(1.,.90,.66); float yr=yy-rise(s);
      if(h.m==11.){ al=vec3(.50); e=h.roof>.5?CW*(.20+.42*sat(.45-n.y*.6))*(h.roof>2.5?1.35:1.):CW*(.07+.26*exp(-max(yr-61.,0.)/15.)); }
      else if(h.m==18.){ al=vec3(.30,.22,.20); e=vec3(1.,.80,.55)*(.16+.55*exp(-yy/14.)+.45*exp(-abs(yy-38.)/9.)); }
      else if(h.m==19.){ al=vec3(.60); e=vec3(1.,.80,.55)*.16; if(h.roof>.5&&n.z<-.5&&fract(p.x*.55)>.16&&fract((yy-1.8)/1.3)>.35) W=vec3(1.,.78,.5)*(h.roof>1.5?.25:.7)*step(.35,hash21(vec2(floor(p.x/9.),h.roof))); }
      else if(h.roof<.5){ // towers: warm white floodlight (the bridge's winter setting) from the deck up and from the footings
        float g=yr>60.?.40+.62*exp(-(yr-60.)/20.)+.16*smoothstep(104.,122.,yy):yr>49.?.24:.20+.66*exp(-max(yy-5.,0.)/14.); float seam=smoothstep(.09,.03,abs(fract(yy/9.2)-.5)*9.2); e=WT*g*(.13+.90*sat(dot(n,normalize(vec3(-.42,.0,-.90)))))*(1.-.07*seam)*(.96+.08*vnoise(vec2(s*.8+p.x*.3,yy*.12))); if(n.y<-.3) e=WT*.62; e+=vec3(1.,.72,.42)*.14*exp(-abs(yr-61.)/5.); }
      else if(h.roof<1.5) e=DK*(n.y<-.5?.17+.09*cos(s/8.636*TAU):.12); // under the upper deck, lit by the lower road
      else if(h.roof<2.5) e=DK*(yr>57.9?.50:yr<50.1?.50:.40+.16*smoothstep(57.,51.,yr))*(.88+.12*cos(s/17.2727*TAU));
      else if(h.roof<3.5){ float c=vnoise(p*vec3(.35,.05,.35)); gDist=h.t; al=vec3(.30,.295,.28)*(.6+.6*c)*mix(.45,1.,smoothstep(.4,1.9,yy)); e=WT*(n.y>.5?.5:.20); }
      else if(h.roof<4.5){ // anchorage: pale cladding in long courses, lit from its base
        float co=dot(p.xz,vec2(n.z,-n.x)); float row=floor(yy/3.9), jx=co/11.+hash11(row*3.7)*.0+.5*mod(row,2.); al=vec3(.60,.605,.60)*(.93+.10*hash21(vec2(row,floor(jx)))); float jy=smoothstep(.16,.04,abs(fract(yy/3.9)-.5-.42)*3.9); float jv=smoothstep(.10,.02,(.5-abs(fract(jx)-.5))*11.); al*=1.-.42*max(jy,jv*.6); float side=abs(dot(n.xz,BD)); e=WT*(.035+.36*exp(-max(yy-7.,0.)/11.)*(.72+.28*cos(co/9.*TAU)))*(side>.5?.62:1.);
        float w=s<0.?-114.-s:s-684.; if(side<.5&&w>=0.&&w<1.5){ al=vec3(.08,.12,.13); e=vec3(.45,.85,.90)*(.20+.4*step(.12,fract(yy/3.9))); } if(side<.5&&w>3.6&&w<5.6&&(abs(yy-44.)<1.4||abs(yy-35.)<1.4)) al*=.12; if(n.y>.4) al=vec3(.38,.31,.26); }
      else if(h.roof<5.5) e=DK*(n.y<-.5?.30+.12*cos(s/8.636*TAU):.17)*(.94+.08*vnoise(vec2(s*.4,1.))); // whole underside is floodlit
      else if(h.roof<6.5){ al=vec3(.55); e=WT*.50; }
      else if(h.roof<7.5) e=DK*.13; else if(h.roof<8.5){ al=vec3(.26); e=DK*(.10+.12*exp(-pow((mod(s,17.2727)-8.6)/3.,2.))); } else e=DK*.46;
      S=al*(amb*(.62+.4*max(n.y,0.))+e*1.42); mask=p.z<1240.?1.:0.; }
    if((h.m==12.||h.m==16.||h.m==17.||h.m==19.)&&p.z<1250.||h.m==13.&&p.z<1000.||h.m==14.||h.m==7.&&p.z<1000.) mask=1.; vec3 hc=baySky(normalize(vec3(d.x,.015,d.z)))*.92; S=mix(hc,S,haze); W*=haze; }
  if(!(S.r+S.g+S.b+W.r+W.g+W.b<1e4)){ S=W=vec3(0.); } oS=vec4(S,sky); oW=vec4(W,mask); }`;
window.main = async ({ W, H, N, seed }) => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); return x; }; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FR)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.log('link', gl.getProgramInfoLog(p)); return; } gl.useProgram(p); await bindTextures(gl, p); gl.activeTexture(gl.TEXTURE7);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); for (let i = 0; i < 2; i++) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); } gl.drawBuffers([0, 1].map(i => gl.COLOR_ATTACHMENT0 + i));
  gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const U = n => gl.getUniformLocation(p, n); gl.uniform2f(U('uRes'), W, H); gl.uniform1i(U('uSeed'), seed); gl.enable(gl.SCISSOR_TEST); const k = Math.ceil(H / 8);
  const t0 = performance.now(); for (let s = 0; s < N; s++) { gl.uniform1i(U('uS'), s); for (let y = 0; y < 8; y++) { gl.scissor(0, y * k, W, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (s % 4 === 3) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); await new Promise(r => setTimeout(r, 0)); } } console.log('traced', Math.round(performance.now() - t0), 'ms', gl.getError());
  for (let i = 0; i < 2; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const px = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); for (let q = 0; q < px.length; q++) px[q] /= N; await post('SW'[i], px, W, H); }
};
