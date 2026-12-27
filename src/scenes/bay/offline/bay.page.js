// Offline tracer for the bay (never shipped): suspension bridge, far shore city (same buildings as the city scene), pier. S = lit, W = lamps and windows, sky mask, bridge/pier mask.
import { F as CITY } from '../../city/offline/city.page.js'; import { GLSL } from '../../../core/glsl.js'; import { SKY } from '../common.js';
const post = (name, px, w, h) => fetch(`/?name=${name}&w=${w}&h=${h}`, { method: 'POST', body: px });
const cut = (a, b) => { const i = CITY.indexOf(a), j = CITY.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('cut ' + a + ' / ' + b); return CITY.slice(i, j); };
let lots = cut('uvec3 seed;', 'Hit hit(vec3 o,vec3 d){') + cut('vec3 wcol(', 'vec3 roofLamp('); { const i = lots.indexOf('float cl='), j = lots.indexOf('B.ty=floor'); lots = lots.slice(0, i) + `vec2 wp=rot2(-CA)*c; float az=wp.x/max(wp.y,1.); float e=1.05*exp(-pow((az-.09)/.055,2.))+.75*exp(-pow((az+.13)/.05,2.))+.8*exp(-pow((az+.36)/.09,2.))+.95*exp(-pow((az-.46)/.07,2.))+.30*exp(-pow((az-.27)/.09,2.)); float back=smoothstep(1400.,1750.,wp.y); B.h=11.+20.*a*a+10.*b+back*e*(18.+150.*pow(a,1.6)); B.h=floor(B.h/3.4)*3.4+.9; ` + lots.slice(j); }
const FR = `#version 300 es
precision highp float; precision highp int; uniform int uS; uniform vec2 uRes; uniform int uSeed; layout(location=0) out vec4 oS; layout(location=1) out vec4 oW;
${GLSL}${SKY}
const float CA=.52; float gGlow;
${lots}
const vec2 T1=vec2(-170.,440.), BD=vec2(.40451,.91453); const float SP=568.6; // first tower, bridge direction, main span
float cabY(float s){ if(s<0.){ float k=-s/235.; return mix(124.,49.,k)-10.*4.*k*(1.-k)*.35; } if(s>SP){ float k=(s-SP)/235.; return mix(124.,49.,k)-10.*4.*k*(1.-k)*.35; } float a=664.; return 61.+a*(cosh((s-SP*.5)/a)-1.); } // true catenary, sag 1:9
void cyl(vec3 o,vec3 d,vec3 a,vec3 b,float r,float m,inout Hit h){ float ts=max(dot((a+b)*.5-o,d)-length(b-a),0.); o+=d*ts; vec3 ba=b-a,oc=o-a; float A=dot(ba,ba),B=dot(ba,d),C=dot(ba,oc),k2=A-B*B,k1=A*dot(oc,d)-C*B,k0=A*dot(oc,oc)-C*C-r*r*A; float q=k1*k1-k2*k0; if(q<0.) return; float t=(-k1-sqrt(q))/k2, y=C+t*B; if(t>1e-3&&t+ts<h.t&&y>0.&&y<A){ h.t=t+ts; h.n=normalize((oc+d*t)-ba*y/A); h.m=m; h.roof=0.; } }
// materials: 10 bridge steel, 11 cable, 12 lamp, 13 pier ground, 14 pier building, 15 tree
void bridge(vec3 o0,vec3 d0,inout Hit h){ vec3 q=o0-vec3(T1.x,0.,T1.y); vec3 o=vec3(q.x*BD.y-q.z*BD.x,q.y,q.x*BD.x+q.z*BD.y), d=vec3(d0.x*BD.y-d0.z*BD.x,d0.y,d0.x*BD.x+d0.z*BD.y); float t0=h.t; vec3 inv=1./(d+vec3(1.3e-7,1.7e-7,1.1e-7)); // x across, z along
  for(int i=0;i<2;i++){ float s=float(i)*SP; for(int j=0;j<2;j++){ float x=float(j)*30.-15.; for(int k=0;k<3;k++){ float fk=float(k); float y0=k==0?0.:k==1?52.:90., y1=k==0?52.:k==1?90.:126.; box(o,inv,vec3(x-2.6+.35*fk,y0,s-3.3+.4*fk),vec3(x+2.6-.35*fk,y1,s+3.3-.4*fk),10.,0.,h); } box(o,inv,vec3(x-6.,-1.,s-7.),vec3(x+6.,5.,s+7.),10.,3.,h); box(o,inv,vec3(x-1.3,126.,s-1.6),vec3(x+1.3,128.4,s+1.6),10.,0.,h); }
    box(o,inv,vec3(-15.,40.,s-2.),vec3(15.,43.5,s+2.),10.,0.,h); box(o,inv,vec3(-15.,86.5,s-1.8),vec3(15.,91.,s+1.8),10.,0.,h); box(o,inv,vec3(-15.,119.,s-1.7),vec3(15.,124.,s+1.7),10.,0.,h); 
    for(int k=0;k<3;k++){ float a=k==0?7.:k==1?54.:91., b=k==0?40.:k==1?86.5:119.; cyl(o,d,vec3(-14.,a,s),vec3(14.,b,s),1.05,10.,h); cyl(o,d,vec3(14.,a,s),vec3(-14.,b,s),1.05,10.,h); } }
  box(o,inv,vec3(-14.2,49.4,-235.),vec3(14.2,51.,SP+620.),10.,1.,h); box(o,inv,vec3(-15.,-1.,SP+229.),vec3(15.,49.5,SP+240.),10.,3.,h); box(o,inv,vec3(-12.,46.,SP+252.),vec3(12.,49.4,SP+620.),10.,1.,h); for(int i=0;i<5;i++){ float s=SP+300.+float(i)*52.; box(o,inv,vec3(-3.,-1.,s-1.6),vec3(3.,46.,s+1.6),10.,3.,h); } box(o,inv,vec3(-13.6,43.4,-235.),vec3(13.6,44.1,SP+235.),10.,1.,h);
  for(int i=0;i<2;i++){ float x=float(i)*30.-15.; float t=(x-o.x)*inv.x; if(t>0.&&t<h.t){ vec3 p=o+d*t; if(p.z>-236.&&p.z<SP+236.){ float cy=cabY(p.z), sl=(cabY(p.z+.5)-cabY(p.z-.5)); float dc=abs(p.y-cy)/sqrt(1.+sl*sl); bool hitc=dc<.46; float u=abs(mod(p.z+6.,12.)-6.); if(p.y>51.&&p.y<cy&&u<.085) hitc=true;
        if(p.y>44.&&p.y<49.6){ float v=(p.y-44.)/5.4; float w=mod(p.z,12.)/12.; float zg=abs(abs(w*2.-1.)-v); if(zg<.055||u<.22||p.y>49.1) { h.t=t; h.m=10.; h.roof=2.; h.n=vec3(-sign(d.x),0.,0.); } }
        if(p.y>51.&&p.y<52.5&&(u<.1||abs(p.y-52.4)<.07)) hitc=true;
        if(hitc&&t<h.t){ h.t=t; h.m=11.; h.roof=0.; h.n=vec3(-sign(d.x),0.,0.); }
        float k=floor(p.z/12.+.5)*12.; if(k>-232.&&k<SP+232.) sph(o,d,vec3(x,cabY(k)+.55,k),vec3(.48),12.,h); } } }
  float sm=(-13.4-o.x)*inv.x; for(int i=0;i<2;i++){ float x=float(i)*26.8-13.4; float t=(x-o.x)*inv.x; float z=o.z+d.z*t; for(int j=-1;j<=1;j++){ float k=(floor(z/24.+.5)+float(j))*24.; if(k<-232.||k>SP+600.) continue; cyl(o,d,vec3(x,51.,k),vec3(x,59.3,k),.12,11.,h); sph(o,d,vec3(x*.90,59.2,k),vec3(1.05,.40,.8),12.,h); } }
  for(int i=0;i<2;i++){ float s=float(i)*SP; box(o,inv,vec3(-.6,128.2,s-.6),vec3(.6,128.3,s+.6),10.,0.,h); }
  if(h.t<t0&&h.m>9.5) h.n=vec3(h.n.x*BD.y+h.n.z*BD.x,h.n.y,-h.n.x*BD.x+h.n.z*BD.y); }
float land(vec3 p){ float n=26.*sin(p.x*.0041+1.)+14.*sin(p.x*.013); return p.z-(1330.+n); }
Hit hit(vec3 o,vec3 d){ Hit h; h.t=1e9; h.m=0.; h.n=vec3(0.,1.,0.); h.roof=0.; vec3 inv=1./(d+vec3(1.3e-7,1.7e-7,1.1e-7)); if(o.z<1300.) bridge(o,d,h);
  // pier with the wheel's base and low lit halls
  if(o.z<1300.){ box(o,inv,vec3(112.,-1.,596.),vec3(900.,2.4,770.),13.,0.,h); box(o,inv,vec3(136.,2.4,704.),vec3(176.,11.,736.),14.,1.,h); box(o,inv,vec3(212.,2.4,700.),vec3(268.,9.5,734.),14.,2.,h); box(o,inv,vec3(286.,2.4,692.),vec3(330.,15.,730.),14.,3.,h); box(o,inv,vec3(181.,2.4,630.),vec3(211.,7.4,652.),14.,4.,h);
    for(int i=0;i<15;i++){ float f=float(i); vec2 r=hash22(vec2(f,3.7)); float x=120.+f*17.+r.x*10.; sph(o,d,vec3(x,5.6,599.+2.*r.y),vec3(.30),12.,h); cyl(o,d,vec3(x,2.4,599.+2.*r.y),vec3(x,5.4,599.+2.*r.y),.09,11.,h); vec3 tc=vec3(126.+f*15.5+8.*r.y,5.6,612.+34.*r.x); if(abs(tc.x-196.)>19.) sph(o,d,tc,vec3(3.4+1.5*r.x,3.2+1.6*r.y,3.4),7.,h); } }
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
    if(h.m==1.||h.m==2.){ vec3 lp=p; lp.xz=rot2(CA)*p.xz; Hit g=h; g.n.xz=rot2(CA)*h.n.xz; vec3 ld=d; ld.xz=rot2(CA)*d.xz; gL=lotAt((lp-g.n*.02).xz); if(gL.kind<.5) gB=bld(gL); if(h.m==1.){ Surf s=facade(lp,ld,g); S=s.al*(amb*(.7+.5*max(n.y,0.)+.45*max(-n.x,0.))+vec3(.20,.115,.055)*exp(-p.y/16.)+vec3(.022,.016,.012)); W=s.em*1.7; } else S=vec3(.12)*amb; }
    else if(h.m==12.){ W=WW*(p.z>1200.?9.:7.); }
    else if(h.m==13.){ S=vec3(.10,.095,.09)*(amb*1.4+WW*.10*(.4+.6*vnoise(p.xz*.12))); if(n.z<-.5) S*=.4; if(p.z>1200.) S*=.6; }
    else if(h.m==7.){ S=vec3(.030,.048,.022)*(amb*2.+WW*.35*vnoise(p*.5)); }
    else if(h.m==14.){ S=vec3(.25,.23,.21)*(amb*1.2+WW*.05); if(n.z<-.5||abs(n.x)>.5){ float u=n.z<-.5?p.x:p.z; float fy=(p.y-2.6)/4.2; vec2 c=vec2(floor(u/3.2),floor(fy)); vec2 f=vec2(fract(u/3.2),fract(fy)); if(f.x>.06&&f.x<.94&&f.y>.10&&f.y<.80&&H(c+h.roof*9.,3.)<.78) W=blackbody(2800.+900.*H(c,4.))*(.35+.75*H(c+h.roof,5.))*(.7+.5*f.y); } }
    else { // painted steel, washed by warm lights from the deck up and from the pier heads
      float up=h.m==10.?1.:.45; vec3 al=h.m==10.?vec3(.52,.54,.55):vec3(.38); al*=.86+.2*vnoise(vec3(p.x,p.y*.35,p.z)*.55); vec2 bp=p.xz-T1; float s=dot(bp,BD); bool tow=h.roof<.5&&h.m==10.; float e=0.; if(tow){ float yy=p.y; e=yy>52.?1.05*exp(-(yy-52.)/34.)+.42*exp(-abs(yy-91.)/16.)+.35*exp(-abs(yy-122.)/12.):.55*exp(-(52.-yy)/14.)+.42*exp(-yy/17.); e*=.42+.58*sat(dot(n,normalize(vec3(-.35,.0,-.9)))); } else if(h.roof>2.5) e=.05+.16*exp(-p.y/9.); else if(h.roof>.5&&h.m==10.) e=(n.y>.5?.8:.40)*(.60+.40*cos(s/24.*TAU)); else e=.26*exp(-max(p.y-52.,0.)/12.)+.05; S=al*(amb*(h.roof>2.5?.45:.62+.4*max(n.y,0.))+vec3(1.,.66,.34)*e*1.55); mask=1.; }
    if(h.m==12.&&p.z<1200.||h.m==13.&&p.z<1000.||h.m==14.||h.m==7.&&p.z<1000.) mask=1.; vec3 hc=baySky(normalize(vec3(d.x,.015,d.z)))*.92; S=mix(hc,S,haze); W*=haze; }
  if(!(S.r+S.g+S.b+W.r+W.g+W.b<1e4)){ S=W=vec3(0.); } oS=vec4(S,sky); oW=vec4(W,mask); }`;
window.main = async ({ W, H, N, seed }) => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); return x; }; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FR)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.log('link', gl.getProgramInfoLog(p)); return; } gl.useProgram(p);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); for (let i = 0; i < 2; i++) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); } gl.drawBuffers([0, 1].map(i => gl.COLOR_ATTACHMENT0 + i));
  gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const U = n => gl.getUniformLocation(p, n); gl.uniform2f(U('uRes'), W, H); gl.uniform1i(U('uSeed'), seed); gl.enable(gl.SCISSOR_TEST); const k = Math.ceil(H / 8);
  const t0 = performance.now(); for (let s = 0; s < N; s++) { gl.uniform1i(U('uS'), s); for (let y = 0; y < 8; y++) { gl.scissor(0, y * k, W, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (s % 4 === 3) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); await new Promise(r => setTimeout(r, 0)); } } console.log('traced', Math.round(performance.now() - t0), 'ms', gl.getError());
  for (let i = 0; i < 2; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const px = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); for (let q = 0; q < px.length; q++) px[q] /= N; await post('SW'[i], px, W, H); }
};
