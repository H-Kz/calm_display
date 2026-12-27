# Engine notes (as really implemented). Working example: src/scenes/_demo.js
## Rules that bite
- No DOM/WebGL at module top level (the build reads your definition in Node). `import * as THREE from 'three'` and `three/addons/...` are fine. List EVERY file you load in `assets`.
- `renderer.autoClear` is false. The engine clears `target` (black, depth 1) before `render()`. Several draws into `target` stack up (quad, then 3D scene, then sprite). Clear YOUR OWN render targets: `setRenderTarget(rt); renderer.clear()`.
- Always render to the `target` argument, never null or a cached target. During warm-up `renderer.render` only compiles, and `update()` is called once with t=0, dt=0 first.
- Everything is linear HDR. Hex colours in THREE.Color are converted to linear; vec3 in GLSL and `setRGB` are already linear. Never write sRGB or tone map yourself; `toLinear()` / `toSRGB()` exist in GLSL.
- Tone curve: identity up to 0.55, then a soft shoulder. Linear 1.0 shows as about 91% white; a sun needs 5..12. Bright saturated colours ease to white slowly. Bloom starts around `bloomThreshold`. Mid grey in a photo is about 0.18 linear, not 0.5.
- `post.samples` (extra): MSAA for `target`; default 4/4/2 (high/medium/low) for kind '3d', 0 otherwise. Set `samples:4` on a hybrid that has geometry edges, 0 on a 3d scene that is one quad.
- `target` depth cannot be sampled. For soft particles/fog render to `env.target(w,h,{depthTexture:true})`, or write a depth mask in a bake.
- three's Icosahedron/Dodecahedron geometry is non-indexed = faceted normals. For smooth displaced rock: delete normal+uv, `mergeVertices`, displace, set uv, `computeVertexNormals()` (see _demo).
- Long CPU loops in create(): `await env.breathe()` every ~10-20 ms of work, otherwise the crossfade stutters. It also stops on scene switch.
- A thrown error or a shader that does not compile gives the poster fallback plus `SCENE FAILED` in the tools.
- GPU feedback (ping-pong in render()): set `feedback:true` on the instance; the shot tool then renders every pre-roll frame, else only the last 90.
## Orientation
- All textures (`env.texture`, `env.paint`, `env.bake`, targets): top of the picture is v=1. `vUv` = (0,0) bottom left. In paint, ctx y=0 is the top as usual. Fallback `fx` coordinates are y DOWN; sprite `set({y})` is y UP.
- `f.w`,`f.h` = internal pixels (1920x1080, 1600x900, 1280x720). Use `f.t` for motion, never frame counts. It runs for hours: keep noise inputs small with `f.t % N` and declare `wrap: N` (see CONTRACT).
## env
```js
env.rng('trees')            // -> ()=>0..1, seed is any string/number
await env.texture('id/a.webp',{srgb:true,repeat:true,mips:true,aniso,sprite:false}) // normal/rough/height maps: srgb:false
env.paint(512,512,(ctx,w,h)=>{}, {srgb:true,mips:true,repeat:false,sprite:false})   // .redraw(fn?) repaints
const q = env.quad(`uniform float uT; void main(){ fragColor=vec4(vec3(vUv,0.),1.); }`, {uT:{value:0}}, {transparent,blending,depth});
q.uniforms.uT.value = f.t; q.render(target);      // default: opaque, no depth. depth:true = z at the far plane, tests+writes depth
const tex = await env.bake({frag, uniforms, w:1920,h:1080});                 // count 1 -> texture, declare nothing, write fragColor
const [col,gbuf] = await env.bake({frag, count:2});                           // declare layout(location=0) out vec4 a; layout(location=1) out vec4 b;
   // also type:'byte' (0..1 masks only; bands if used for colour), tiles:[8,5] (raise if one tile is over ~10 ms), mips:true, repeat:true
env.target(w,h,{type:'half'|'byte',depth,depthTexture,mips,samples,count,repeat})  // tracked render target (extra)
env.track(x) // material, geometry, texture, target or whole Object3D/Scene (recursive). Scenes drawn with renderer.render are disposed automatically
env.glsl     // the GLSL library as a string, for your own ShaderMaterial (put it after `precision`)
```
Quads are GLSL ES 3.00: `texture()`, not `texture2D`. Precision and vUv/fragColor are declared for you.
## Sprites (rare actors)
```js
const s = env.sprite(tex, {h:.2, anchor:[.5,0], tint:[r,g,b], fog:[r,g,b], fogAmt:.3, rim:[r,g,b], rimDir:[.01,.01], mask:tex, frames:[4,2], additive, soft:0, world:false});
s.set({x:.5,y:.2,h:.2,rot,alpha,flip,frame,tint,fog,fogAmt,rim,soft}); s.render(target); // alpha 0 = skipped
```
- x,y = screen uv of the anchor; h = fraction of screen height; width follows the image aspect (per frame).
- Create the texture with `{sprite:true}` (paint and texture): no dark fringes. Such a texture only looks right in env.sprite.
- tint multiplies LINEAR colour: paint actors in neutral mid tones and match the scene light with tint + fog. rimDir points toward the light, in sprite uv.
- `mask` is sampled in screen uv (.r = visible): use a bake mask to pass behind trees or hills. Frames count from top left.
- `world:true`: add `s.mesh` to your scene, use mesh.position/scale; depth tested, no depth write.
## GLSL helpers
hash11 hash21 hash31 hash22 hash33; vnoise(vec2|3) 0..1; snoise(vec2|3) about -1..1; fbm(p,oct) about -.8 to .8 (signed!); ridged(p,oct) 0..1; voronoi(p).xyz=(F1,F2,id); rot2(a) (p=rot2(a)*p); sdBox/sdCapsule/sdEllipsoid (vec2 and vec3); smin(a,b,k); fresnel(cos,f0); blackbody(K) (hue, max=1); sat; remap(x,a,b,c,d) clamped; luma; skyGradient(h 0..1, horizon, middle, zenith); PI TAU
## Rares
`f.rare.p` 0..1 over dur, `f.rare.seed` 0..1. The actor must be fully faded or off screen at p=0 and p=1. thunder: `f.thunder={t,dur:2.5,seed}`; its sound is `audio.rare('thunder',seed)`, called at the flash (delay it with `when`).
## Audio
Continuous sounds return a voice: `v.set(gain,tc)`, `v.setFreq(hz,tc)`, `.gain .freq .q` (AudioParams), `.node`. All sounds take `to:` (another node, default a.out); osc takes it as 4th argument.
```js
a.noise('pink',{gain,type:'lowpass',freq,q}); a.osc('sine',110,.02); a.wind({gain,freq}); a.water({gain,freq,rate}) /* .rate(v) */; a.rain({gain,freq}) /* .drops AudioParam */; a.crackle({gain,rate})
a.lfo(voiceOrParam,hz,depth,offset?); a.drift(voiceOrParam,depth,rate=1) // drift = irregular slow wander, more natural than lfo. Keep depth < base value
a.every(4,9,when=>a.burst({type:'bandpass',freq,q,dur,gain,pan,attack,decay})) // decay = time constant in s
a.tone({freq,dur,gain,attack,pan,glide:.7,when})  // glide = end/start frequency ratio; when = absolute a.ctx.currentTime + s
const r=a.reverb({dur:3,tone:.4,wet:.5}); a.tone({freq:520,dur:3,gain:.03,to:r})   // tone 0..1 = brightness
const f=a.filter('lowpass',500), g=a.gain(.5); a.noise('brown',{gain:.2,to:f})     // filter()/gain() go to a.out
a.rng()  // 0..1;  a.rng(seed) -> generator
```
RMS at gain .2 (dBFS): noise -28, osc -17, water -30, rain -30, wind -36, crackle -41; doubling the gain adds 6 dB. `level(v)` is called about 10x/s while the slider moves: only use .set()/.setFreq() there.
## Fallback fx (y down, 0..1, colours [r,g,b] 0-255 or css)
glow(x,y,r,color,a) r = fraction of height; light(color,a) soft light over all, a<0 = darken; rain(n,a); snow(n,a); dust(n,color,a); mist(y,h,color,a); shimmer(x,y,w,h,amp) amp ~.001-.004; twinkle(n,yMax); sprite(img | ctx=>draw, x,y,scale,alpha,flip): scale = height as fraction of screen; a draw function gets a ctx where 1 unit = scale, centre at 0,0. Never clearRect in it.
Run `node tools/posters.mjs <id>` first: without a poster the fallback shows only a plain gradient.
## Tools (extras)
shot `--reduced`; `--ui` = the live app. posters `--t 12` (default level). audio `--rare kind --dur 20 --wav f.wav`. perf `--level 1 --n 300`; run again if min is far below median. leak A B (B defaults to _demo). `--t` over 30 pre-rolls only the last 30 s. In the page: `__calm.info()`, `.show(id)`, `.forceRare(kind)`, `.forceThunder()`, `.fastForward(sec)` (scheduler only, returns the event log), `.setTier(t)`, `.loseContext(msUntilRestore?)`.
