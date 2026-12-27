// Shared by the offline tracer and the live scene.
export const CAM = { h: 12, hz: .40, th: .3057 }; // eye height (m), horizon in the frame (uv), tan(half vertical fov)
export const WHEEL = { x: 238, z: 640, y: 66, r: 55, yaw: .42 };
export const SKY = `vec3 baySky(vec3 d){ float h=max(d.y,0.); float az=atan(d.x,d.z); float g=exp(-pow((az+.10)/.55,2.)); vec3 hor=mix(vec3(.050,.066,.098),vec3(.135,.112,.112),g), mid=vec3(.018,.034,.074), zen=vec3(.0055,.0115,.030); vec3 c=mix(hor,mid,1.-exp(-h*13.)); c=mix(c,zen,1.-exp(-h*3.6)); float gl=.45+.75*exp(-pow((az-.40)/.22,2.))+.6*exp(-pow((az-.03)/.20,2.))+.5*exp(-pow((az+.32)/.20,2.)); return c+vec3(.120,.066,.036)*gl*exp(-h*19.); }
vec3 bayRay(vec2 uv){ return normalize(vec3((uv.x-.5)*2.*${(.3057 * 16 / 9).toFixed(5)},(uv.y-.40)*2.*.3057,1.)); }`;
// bridge: first tower (x, z), direction, spans, heights in metres (public figures: towers 126 m, spans 114 + 570 + 114 m, two decks). The deck rises by `camber` towards mid-span.
export const BR = { x: -107, z: 560, dx: .5263, dz: .8503, main: 570, side: 114, top: 126, deck: 60.4, low: 49, camber: 7 };
