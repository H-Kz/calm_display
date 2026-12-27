// Shared by the offline tracer and the live scene: camera, avenue layout, sky.
export const CAM = { pos: [-3, 60, 20], pitch: 5.0, yaw: 6.5, fov: 34 }; // metres, looks down the avenue (+z)
export const ROAD = { half: 13, lane: 3.55, med: .9, lampZ: 12, lampStep: 25, lampX: 14.6, lampY: 8.4 }, VIA = { z: 190, y: 13 };
export const SKY_GLSL = `vec3 duskSky(vec3 d){ float h=max(d.y,0.); float az=atan(d.x,d.z); float g=exp(-pow((az-.42)/.75,2.));
  vec3 zen=vec3(.0045,.0105,.034), mid=mix(vec3(.018,.038,.098),vec3(.050,.046,.098),g), low=mix(vec3(.052,.058,.110),vec3(.30,.120,.085),g), hor=mix(vec3(.105,.080,.092),vec3(.62,.245,.075),g); vec3 c=mix(hor,low,1.-exp(-h*26.)); c=mix(c,mid,1.-exp(-h*9.)); c=mix(c,zen,1.-exp(-h*h*22.)); return c; }`;
