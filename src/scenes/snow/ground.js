// terrain height, shared by the offline plate and the live fox track. x right, y = -distance
export const HF = /* glsl */`
float ground(vec2 p){ float d=-p.y; float h=.55*fbm(p*.055+3.,4)+.16*fbm(p*.21+9.,4); h+=.5*exp(-pow((p.x+3.8-.12*d)/3.2,2.))*smoothstep(4.,12.,d)*smoothstep(34.,18.,d); h-=.42*exp(-pow((p.x-.8-2.2*sin(d*.11+.5))/1.7,2.))*smoothstep(2.,8.,d);
 h+=smoothstep(8.,26.,abs(p.x))*1.7+smoothstep(30.,80.,d)*2.6; h+=.035*snoise(vec2(p.x*.9+.6*p.y,p.y*.35))*(.5+.5*snoise(p*.13)); return h*smoothstep(-3.,6.,d)+(-.05); }`;
