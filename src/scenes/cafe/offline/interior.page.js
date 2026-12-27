// Offline path tracer for the cafe counter (never shipped). Layers: A = lit by the pendant and the room, B = lit by the street through the window,
// M = 1 where interior covers the window, R = what the pane mirrors.
import { GLSL } from '../../../core/glsl.js';
const post = (name, px, w, h) => fetch(`/?name=${name}&w=${w}&h=${h}`, { method: 'POST', body: px });
const F = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D tWood; uniform int uS; uniform vec2 uRes; uniform vec2 uOff;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB; layout(location=2) out vec4 oR;
${GLSL}
uvec3 seed; float rnd(){ seed=seed*1664525u+1013904223u; seed.x+=seed.y*seed.z; seed.y+=seed.z*seed.x; seed.z+=seed.x*seed.y; seed^=seed>>16u; seed.x+=seed.y*seed.z; return float(seed.x>>8u)/16777216.; }
const vec3 MUG=vec3(-9.5,.85,21.), LP=vec3(5.,43.,27.); const float LR=6.5;
float cap2(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,c=b-a; return length(q-c*sat(dot(q,c)/dot(c,c))); }
vec2 un(vec2 a,vec2 b){ return a.x<b.x?a:b; }
vec3 bookL(vec3 p){ p-=vec3(13.8,1.45,14.); p.xz=rot2(.42)*p.xz; return p; }
vec2 map(vec3 p){
  vec2 r=vec2(p.y+.0,1.);
  r=un(r,vec2(sdBox(p-vec3(0,.55,-4.3),vec3(200.,.95,1.5))-.12,8.));
  vec3 q=p-MUG; float R=length(q.xz);
  if(R<11.&&p.y<13.){
    float wall=cap2(vec2(R,q.y),vec2(3.55,1.1),vec2(3.98,8.9))-.21; wall=smin(wall,cap2(vec2(R,q.y),vec2(0,.42),vec2(3.0,.42))-.36,1.5);
    vec2 hd=normalize(vec2(.93,.36)); float hx=dot(q.xz,hd), hs=dot(q.xz,vec2(-hd.y,hd.x)); vec2 e=vec2(hx-4.35,q.y-5.0)/vec2(2.35,2.75+.25*sat((hx-4.)*.3)); float kd=(length(e)-1.)*2.35; float hn=length(vec2(kd*1.45,hs*.86))-.55; hn*=.62; hn=max(hn,3.75-R); wall=smin(wall,hn,.55); r=un(r,vec2(wall,2.));
    r=un(r,vec2(max(q.y-8.12-.10*smoothstep(3.3,3.75,R),R-3.45-.045*q.y),3.));
    vec2 s=vec2(R,q.y+.85); float sc=smin(cap2(s,vec2(0,.42),vec2(3.9,.42))-.20,cap2(s,vec2(4.2,.5),vec2(7.5,1.62))-.20,1.1); sc=min(sc,length(vec2(R-3.6,s.y-.2))-.22); sc=smin(sc,max(length(vec2(R-3.35,s.y-.62))-.16,0.)+.02,.25); r=un(r,vec2(sc*.9,4.));
    // spoon resting on the saucer
    vec3 t=p-(MUG+vec3(-.6,.62,6.0)); t.xz=rot2(-.33)*t.xz; t.y-=.055*t.x*0.+.012*t.x*t.x*.35; float hd2=sdBox(t-vec3(2.6,.12,0),vec3(4.0,.03,.10+.17*smoothstep(1.,6.5,t.x)))-.06; vec3 bw=t-vec3(-2.6,.0,0); float bl=sdEllipsoid(bw,vec3(1.75,.52,1.12)); bl=max(bl,-sdEllipsoid(bw-vec3(0,.16,0),vec3(1.66,.52,1.03))); bl=max(bl,bw.y-.10); r=un(r,vec2(smin(hd2,bl,.25)*.8,5.));
  } else r=un(r,vec2(length(max(vec2(R-10.,p.y-12.),0.))+.15,2.));
  vec3 b=bookL(p); float bb=sdBox(b,vec3(8.2,2.,11.2));
  if(bb<1.){ float hinge=.10*exp(-pow((b.x+6.3)/.22,2.)); float puff=.06*(1.-b.x*b.x/60.)*(1.-b.z*b.z/130.);
    float top=sdBox(b-vec3(.15,1.27+puff-hinge*sign(b.y),0),vec3(7.15,.10,10.3))-.07, bot=sdBox(b-vec3(.15,-1.27,0),vec3(7.15,.10,10.3))-.07;
    vec2 sq=vec2((b.x+6.75)*1.0,b.y); float spine=max(abs(length(vec2(sq.x*1.55,sq.y))-1.33)-.09,sq.x+.05); spine=max(spine,abs(b.z)-10.3)-.05; r=un(r,vec2(smin(min(top,bot),spine*.75,.12)*.9,6.));
    float wob=.02*sin(b.y*9.+b.z*.6); float pg=max(sdBox(b-vec3(.05,0,0),vec3(6.75+wob,1.2,9.95+wob*.7)),-(length(vec2((b.x+6.75)*1.6,b.y))-1.15)*-1.*step(9.,b.x)); r=un(r,vec2(pg*.9,7.)); } else r=un(r,vec2(bb-.4,6.));
  return r; }
vec3 nrm(vec3 p){ vec2 e=vec2(.004,0); return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)); }
const float WZ=-4.2;
// returns t, id. id 0 = window plane, -1 = room
vec2 trace(vec3 o,vec3 d,float tmax){ float t=.01; for(int i=0;i<150;i++){ vec3 p=o+d*t; if(p.y>14.&&d.y>=0.) break; if(p.y>14.){ t+=max((p.y-13.9)/-d.y,.02); if(t>tmax) return vec2(tmax,-2.); continue; } vec2 h=map(p); if(h.x<.0012+t*2e-5) return vec2(t,h.y); t+=h.x*.92; if(t>tmax) break; if(p.z<WZ-1.||p.z>300.||abs(p.x)>200.) break; }
  return vec2(tmax,-2.); }
vec3 room(vec3 o,vec3 d){ // dim interior behind the viewer: far wall, warm lamps, a lit shelf
  vec3 c=vec3(.020,.0125,.0075)*(1.-.5*abs(d.y)); if(d.y>.0) c+=vec3(.05,.030,.016)*exp(-pow((d.y-.75)/.35,2.));
  if(d.z>0.){ float t=(420.-o.z)/d.z; vec3 p=o+d*t; vec2 u=p.xy; float sh=smoothstep(3.,0.,abs(mod(u.y-35.,42.)-2.))*step(20.,u.y)*step(u.y,130.)*step(60.,abs(u.x-40.))*step(abs(u.x-40.),230.); float cell=floor(u.x/11.); c+=vec3(.55,.30,.12)*.18*sh; float bt=step(.35,hash21(vec2(cell,floor((u.y-35.)/42.)))); float my=mod(u.y-35.,42.); c+=bt*step(4.,my)*step(my,16.+14.*hash11(cell))*step(20.,u.y)*step(u.y,130.)*step(60.,abs(u.x-40.))*step(abs(u.x-40.),230.)*mix(vec3(.10,.045,.012),vec3(.03,.05,.03),hash11(cell+3.))*(.4+smoothstep(.3,.5,abs(fract(u.x/11.)-.5)+.1)*0.+.6*hash11(cell+9.)); }
  for(int i=0;i<5;i++){ float fi=float(i); vec3 L=vec3(-150.+75.*fi+18.*sin(fi*5.),62.+9.*sin(fi*3.),190.+60.*sin(fi*2.2+1.)); vec3 q=L-o; float b=dot(q,d); if(b>0.){ float m=length(q-d*b); c+=vec3(1.,.62,.27)*(5.*smoothstep(8.5,7.5,m)+.10*exp(-m*.05)); } }
  return c; }
vec3 street(vec3 o,vec3 d){ // broad glow of the wet street for lighting only
  vec3 c=mix(vec3(.05,.06,.085),vec3(.025,.03,.05),sat(d.y*2.)); float a=atan(d.x,-d.z); c+=vec3(1.,.62,.30)*.75*exp(-pow((a+.55)/.16,2.)-pow((d.y-.05)/.10,2.))+vec3(1.,.70,.42)*.55*exp(-pow((a-.35)/.22,2.)-pow((d.y-.02)/.08,2.))+vec3(.55,.75,1.)*.35*exp(-pow((a-.85)/.14,2.)-pow((d.y-.10)/.12,2.)); return c; }
vec3 cosH(vec3 n){ float a=rnd()*TAU,z=rnd()*2.-1.; return normalize(n+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)*.9999); }
struct Mat{ vec3 al; float f0,ro,metal; };
Mat mat(vec3 p,float id,inout vec3 n){ Mat m; m.al=vec3(.5); m.f0=.04; m.ro=.4; m.metal=0.;
  if(id<1.5){ float zz=p.z+3.; float bd=floor(zz/13.5), fz=fract(zz/13.5); vec2 u=vec2(p.x+37.*hash11(bd+2.),(p.z+29.*hash11(bd+5.))*.8)/66.; if(hash11(bd)>.5) u.x=-u.x; vec3 w=textureLod(tWood,u,0.).rgb; float l=luma(w); vec3 mn=textureLod(tWood,u,11.).rgb; m.al=min(vec3(.165,.084,.045)*mix(vec3(luma(w)/luma(mn)),w/mn,.6),vec3(.6))*(.72+.5*hash11(bd+1.)); float seam=smoothstep(.007,.002,min(fz,1.-fz)); m.al*=1.-.8*seam;
    vec2 e=vec2(1./900.,0); float hx=luma(textureLod(tWood,u+e.xy,0.).rgb)-l,hz=luma(textureLod(tWood,u+e.yx,0.).rgb)-l; n=normalize(n-vec3(hx,0,hz)*.10+vec3(snoise(p.xz*.11),0,snoise(p.xz*.11+9.))*.004); m.ro=.20+.16*(1.-l)+.10*sat(fbm(p.xz*.07,4)+.3); m.f0=.045; }
  else if(id<2.5||id>3.5&&id<4.5){ vec3 q=p-MUG; float h=q.y; float sp=smoothstep(.17,.10,voronoi(vec2(atan(q.z,q.x)*9.,(id<3.?q.y*2.2:length(q.xz)*2.4))).x)*step(.72,hash21(floor(vec2(atan(q.z,q.x)*9.,q.y*2.2)))); vec3 gl=mix(vec3(.62,.575,.50),vec3(.52,.47,.39),sat(fbm(q*.35,4)+.35)); m.al=mix(gl,vec3(.16,.10,.06),sp*.75);
    if(id<3.){ float bare=smoothstep(1.55,1.3,h+.12*sin(atan(q.z,q.x)*3.)+.06*sin(atan(q.z,q.x)*8.)); m.al=mix(m.al,vec3(.30,.20,.13)*(.85+.3*vnoise(q*9.)),bare); m.ro=mix(.10,.65,bare); m.f0=.05; float lip=smoothstep(8.82,9.04,h); m.al=mix(m.al,vec3(.30,.19,.11),lip*.7); } else { m.ro=.11; float e=smoothstep(7.35,7.6,length(q.xz)); m.al=mix(m.al,vec3(.30,.19,.11),e*.7); }
    n=normalize(n+.006*vec3(snoise(q*.9),snoise(q*.9+5.),snoise(q*.9+11.))); }
  else if(id<3.5){ vec3 q=p-MUG; float R=length(q.xz); m.al=mix(vec3(.030,.012,.004),vec3(.22,.11,.045),smoothstep(3.35,3.75,R)*.8+.25*smoothstep(.3,.7,fbm(q.xz*1.2,4))); m.ro=.03; m.f0=.025; n=vec3(0,1,0); }
  else if(id<5.5){ m.al=vec3(.62,.59,.55); m.metal=1.; m.ro=.16; }
  else if(id<6.5){ vec3 b=bookL(p); vec2 u=abs(n.y)>.6?b.xz:b.zy; vec2 w=u*21.; float a=sin(w.x*PI)*sin(w.y*PI), th=.5+.5*a*sign(sin((w.x+w.y)*PI*.5)); float slub=fbm(vec2(u.x*2.,u.y*30.),3)*.5+fbm(vec2(u.x*30.,u.y*2.),3)*.5; m.al=vec3(.030,.066,.070)*(.75+.5*th+.55*slub); float ed=smoothstep(.0,.5,max(abs(b.x)-6.9,abs(b.z)-10.)); m.al=mix(m.al,vec3(.12,.14,.13),ed*.25*sat(.5+slub)); m.ro=.8; m.f0=.03; n=normalize(n+.10*vec3(cos(w.x*PI)*.7,0,cos(w.y*PI)*.7)); }
  else if(id<7.5){ vec3 b=bookL(p); float l=vnoise(vec2(b.y*46.,b.z*.12+b.x*.15)); m.al=vec3(.60,.52,.40)*(.60+.5*l)*(.86+.2*vnoise(vec2(b.y*9.,b.x*.05))); m.ro=.9; m.f0=.02; n=normalize(n+vec3(0,(l-.5)*.7,0)); }
  else { m.al=vec3(.020,.019,.018)*(.8+.4*vnoise(p*3.)); m.ro=.36; m.f0=.04; }
  return m; }
vec3 lampE(vec3 fromL){ float c=-fromL.y; return vec3(1.,.63,.31)*mix(.05,1.,smoothstep(.52,.80,c)); } // shade cuts the cone
void path(vec3 o,vec3 d,out vec3 A,out vec3 B,out float a,out vec3 Rf){ A=B=Rf=vec3(0); a=1.; vec3 th=vec3(1); bool spec=true, mir=false;
  for(int k=0;k<6;k++){ vec2 h=trace(o,d,260.);
    float tw=(d.z<0.)?(WZ-o.z)/d.z:1e9; float tl=(d.y>0.)?(LP.y-o.y)/d.y:1e9;
    if(tw<h.x&&o.y+d.y*tw>1.55){ if(k==0){ a=0.; mir=true; o=o+d*tw; d.z=-d.z; o.z+=.02; continue; } B+=th*street(o,d); vec3 q=o+d*tw; A+=th*fresnel(abs(d.z),.04)*room(q,vec3(d.xy,-d.z)); break; }
    if(h.y<-1.){ vec3 c=vec3(0); if(tl<1e8){ vec3 q=o+d*tl; if(length(q.xz-LP.xz)<LR){ if(spec) c=lampE(-d)*55.; A+=th*c; break; } } A+=th*room(o,d); break; }
    vec3 p=o+d*h.x,n=nrm(p); if(dot(n,d)>0.) n=-n; vec3 gn=n; Mat m=mat(p,h.y,n); p+=gn*.006; float cv=sat(-dot(n,d));
    float F=mix(m.f0,1.,pow(1.-cv,5.)*(1.-m.ro*.6)); if(m.metal>.5) F=1.; float ps=clamp(F,.12,1.);
    if(m.metal>.5||rnd()<ps){ if(m.metal<.5) th*=F/ps; else th*=m.al; float a2=m.ro*m.ro; float u1=rnd(),u2=rnd()*TAU; float ct=sqrt((1.-u1)/(1.+(a2*a2-1.)*u1)), st=sqrt(max(0.,1.-ct*ct)); vec3 T=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),Bt=cross(n,T); vec3 hh=normalize(T*st*cos(u2)+Bt*st*sin(u2)+n*ct); d=reflect(d,hh); if(dot(d,gn)<=0.) break; spec=true; }
    else { th*=m.al*(1.-F)/(1.-ps); float an=rnd()*TAU,rr=LR*sqrt(rnd()); vec3 lp=LP+vec3(cos(an)*rr,0,sin(an)*rr); vec3 l=lp-p; float dl=length(l); l/=dl; float nl=dot(n,l); if(nl>0.&&dot(gn,l)>0.&&trace(p,l,dl-.05).y<-1.) A+=th*lampE(-l)*55.*nl*l.y*(LR*LR)/(dl*dl); d=cosH(n); if(dot(d,gn)<=0.) break; spec=false; }
    o=p; float q=max(th.r,max(th.g,th.b)); if(k>2){ if(rnd()>q) break; th/=q; } }
  if(mir){ Rf=A; A=vec3(0); B=vec3(0); } }
void main(){ vec2 px=gl_FragCoord.xy; seed=uvec3(uint(px.x)+uint(uOff.x),uint(px.y)*7919u,uint(uS)*104729u+17u); rnd(); rnd();
  vec2 j=vec2(rnd()+rnd()-1.,rnd()+rnd()-1.)*.75; vec2 q=((px+j)/uRes*2.-1.)*vec2(16./9.,1.)*tan(radians(15.6));
  vec3 ro=vec3(0,18.5,76.), f=normalize(vec3(0,8.3,-2.)-ro), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f); vec3 rd=normalize(f+q.x*r+q.y*u);
  float fd=dot(vec3(MUG.x+2.,5.,MUG.z+3.)-ro,f); vec3 fp=ro+rd*(fd/dot(rd,f)); float an=rnd()*TAU,rr=.42*sqrt(rnd()); ro+=(r*cos(an)+u*sin(an))*rr; rd=normalize(fp-ro);
  vec3 A,B,R; float a; path(ro,rd,A,B,a,R); A=min(A,vec3(6.)); B=min(B,vec3(4.)); R=min(R,vec3(8.)); if(!(A.r+A.g+A.b+B.r+B.g+B.b+R.r+R.g+R.b<1e5)){ A=B=R=vec3(0); } oA=vec4(A,a); oB=vec4(B,1); oR=vec4(R,1); }`;
window.main = async ({ W, H, N, wood }) => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); return x; }; const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0,1); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.log('link', gl.getProgramInfoLog(p)); return; } gl.useProgram(p);
  const im = await createImageBitmap(await (await fetch(wood)).blob()), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.activeTexture(gl.TEXTURE1); for (let i = 0; i < 3; i++) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); } gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i));
  gl.viewport(0, 0, W, H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const U = n => gl.getUniformLocation(p, n); gl.uniform1i(U('tWood'), 0); gl.uniform2f(U('uRes'), W, H); gl.enable(gl.SCISSOR_TEST);
  const t0 = performance.now(); for (let s = 0; s < N; s++) { gl.uniform1i(U('uS'), s); for (let y = 0; y < 4; y++) { gl.scissor(0, y * H / 4, W, H / 4); gl.drawArrays(gl.TRIANGLES, 0, 3); } if (s % 4 === 3) { gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); await new Promise(r => setTimeout(r, 0)); } } console.log('traced', Math.round(performance.now() - t0), 'ms', gl.getError());
  for (let i = 0; i < 3; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const px = new Float32Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, px); for (let k = 0; k < px.length; k++) px[k] /= N; await post('ABR'[i], px, W, H); }
};
