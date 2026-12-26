// GLSL ES 3.00 helper library. Prepended to every env.quad / env.bake fragment and exposed as env.glsl.
export const GLSL = /* glsl */`
#define PI 3.14159265359
#define TAU 6.28318530718
float sat(float x){ return clamp(x,0.,1.); }
vec2  sat(vec2 x){ return clamp(x,0.,1.); }
vec3  sat(vec3 x){ return clamp(x,0.,1.); }
float remap(float x,float a,float b,float c,float d){ return c+(d-c)*clamp((x-a)/(b-a),0.,1.); }
float luma(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 toLinear(vec3 c){ return mix(c/12.92,pow(max((c+.055)/1.055,0.),vec3(2.4)),step(.04045,c)); }
vec3 toSRGB(vec3 c){ c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
mat2 rot2(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }

float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hash31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }

// value noise 0..1
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }

// gradient noise, about -1..1
vec2 _g2(vec2 p){ float a=hash21(p)*TAU; return vec2(cos(a),sin(a)); }
vec3 _g3(vec3 p){ vec3 h=hash33(p); float z=h.x*2.-1.,a=h.y*TAU,r=sqrt(max(0.,1.-z*z)); return vec3(r*cos(a),r*sin(a),z); }
float snoise(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  return 1.5*mix(mix(dot(_g2(i),f),dot(_g2(i+vec2(1,0)),f-vec2(1,0)),u.x),
             mix(dot(_g2(i+vec2(0,1)),f-vec2(0,1)),dot(_g2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }
float snoise(vec3 p){ vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  #define _C(o) dot(_g3(i+o),f-o)
  return 1.5*mix(mix(mix(_C(vec3(0,0,0)),_C(vec3(1,0,0)),u.x),mix(_C(vec3(0,1,0)),_C(vec3(1,1,0)),u.x),u.y),
                 mix(mix(_C(vec3(0,0,1)),_C(vec3(1,0,1)),u.x),mix(_C(vec3(0,1,1)),_C(vec3(1,1,1)),u.x),u.y),u.z); }

// fbm: about -1..1 (gradient noise). ridged: 0..1, sharp crests.
float fbm(vec2 p,int oct){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<oct;i++){ s+=a*snoise(p); p=m*p+17.3; a*=.5; } return s; }
float fbm(vec3 p,int oct){ float s=0.,a=.5; mat3 m=mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28); for(int i=0;i<oct;i++){ s+=a*snoise(p); p=m*p+17.3; a*=.5; } return s; }
float ridged(vec2 p,int oct){ float s=0.,a=.5,w=1.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<oct;i++){ float n=1.-abs(snoise(p)); n*=n*w; w=sat(n*1.6); s+=a*n; p=m*p+9.7; a*=.5; } return s; }
float ridged(vec3 p,int oct){ float s=0.,a=.5,w=1.; mat3 m=mat3(0.,1.6,1.2,-1.6,.72,-.96,-1.2,-.96,1.28); for(int i=0;i<oct;i++){ float n=1.-abs(snoise(p)); n*=n*w; w=sat(n*1.6); s+=a*n; p=m*p+9.7; a*=.5; } return s; }

// x=F1 distance, y=F2 distance, z=cell id 0..1
vec3 voronoi(vec2 p){ vec2 n=floor(p),f=fract(p); float a=8.,b=8.,id=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+hash22(n+g)-f; float d=dot(r,r);
    if(d<a){ b=a; a=d; id=hash21(n+g+7.7); } else if(d<b) b=d; }
  return vec3(sqrt(a),sqrt(b),id); }

float sdBox(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float sdBox(vec3 p,vec3 b){ vec3 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.); }
float sdCapsule(vec2 p,vec2 a,vec2 b,float r){ vec2 q=p-a,c=b-a; return length(q-c*sat(dot(q,c)/dot(c,c)))-r; }
float sdCapsule(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,c=b-a; return length(q-c*sat(dot(q,c)/dot(c,c)))-r; }
float sdEllipsoid(vec2 p,vec2 r){ float k0=length(p/r),k1=length(p/(r*r)); return k1<1e-5?-min(r.x,r.y):k0*(k0-1.)/k1; }
float sdEllipsoid(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k1<1e-5?-min(r.x,min(r.y,r.z)):k0*(k0-1.)/k1; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }

float fresnel(float c,float f0){ return f0+(1.-f0)*pow(1.-sat(c),5.); }
// black body hue in linear sRGB, brightest channel = 1. 1000..12000 K
vec3 blackbody(float K){ float t=clamp(K,1000.,12000.)/100.; vec3 c;
  c.r=t<=66.?1.:1.292936*pow(t-60.,-.1332047592);
  c.g=t<=66.?.39008157877*log(t)-.63184144378:1.129890861*pow(t-60.,-.0755148492);
  c.b=t>=66.?1.:t<=19.?0.:.54320678911*log(t-10.)-1.19625408914;
  c=toLinear(sat(c)); return c/max(c.r,max(c.g,c.b)); }
// h = 0 at horizon .. 1 at zenith
vec3 skyGradient(float h,vec3 horizon,vec3 middle,vec3 zenith){ h=sat(h);
  return mix(mix(horizon,middle,1.-exp(-h*7.)),zenith,smoothstep(.12,1.,h)); }
`;

export const QUAD_VERT = /* glsl */`
in vec3 position; out vec2 vUv; uniform float uZ;
void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,uZ,1.); }`;
