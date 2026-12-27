# CONTRACT (fixed API — do not change; ask the coordinator)
Plain ES modules, no TS. three@0.188.0 pinned, bundled by esbuild into ONE html that must work from file:// offline.
Ownership: A = src/core, tools, build. E = src/ui. Scene agents = only src/scenes/<own id>.js (+ optional src/scenes/<id>/*) and assets/<own id>/*. Never edit outside your area; report needs instead.

## Display model
- ONE visible canvas. Never stack a WebGL canvas over a 2D canvas. Canvas2D art enters WebGL as a texture (env.paint). So nothing can hide what is below.
- Scenes are ALWAYS composed at 16:9. Engine sizes the canvas to *cover* the viewport and crops centrally. Keep main subjects in the central 76% width / 84% height. Never handle aspect in a scene. The lower ~22% may be under the dock while UI is visible.
- Tiers: high 1920x1080, medium 1600x900, low 1280x720 internal. Auto-tier drops on sustained slow frames.
- Engine owns renderer, RTs, tone mapping, bloom, dither, final output. Scenes output LINEAR HDR into the target given.

## Scene module: src/scenes/<id>.js
```js
export default {
  id:'campfire', name:'焚き火',            // name is only used for aria-label
  kind:'3d'|'hybrid'|'canvas', why:'判定理由(平易な日本語1文)',
  slider:{ name:'火の強さ', icon:'flame', def:0.6 },  // icon: flame|rain|wave|aurora|snow|water|lights|car|fish|drift|sun|wind|mist|star|train
  assets:['campfire/bark.webp'],          // files below assets/, bundled
  credits:[{what,source,license,url}],
  post:{ exposure:1, bloom:0.25, bloomThreshold:1, vignette:0.25 },
  async create(env){ return instance },
  audio(a){ return { level(v){}, rare(kind,seed){} } },   // both optional
  rares:[{ kind:'cat', dur:10, weight:1 }],               // dur<=10; second entry with small weight allowed (snow santa)
  thunder:false,                                          // rainforestglass only: engine drives f.thunder on its own 45-90s clock, rares:[]
  wrap:3600,                                              // optional, see below
  fallback:{ draw(fx,f){} }                               // no-WebGL mode, see below
}
```
instance: `{ update(f), render(f, target), resize(w,h)?, setTier(tier)?, dispose()? }`
- update(f): time step, no GPU draw. Must be deterministic for a given sequence of f (use env.rng, never Math.random).
- render(f,target): draw linear HDR colour into `target` (HalfFloat RT with depth). For a plain three scene: `env.renderer.setRenderTarget(target); env.renderer.render(scene,camera)`.
f: `{ t, dt, level, rare, thunder, w, h, tier, reduced }`
- t seconds since scene start; dt clamped <=0.05; level = smoothed slider 0..1; the scene must look good and keep its main subject at 0, .5 and 1.
- rare = null or `{kind, p:0..1, t, dur, seed}`; thunder = null or `{t, dur, seed}`. Rares fade/enter/leave smoothly; no pop.
- reduced = prefers-reduced-motion: slow or shrink large motion.

env:
- THREE, renderer, tier, rng(seed)->()=>0..1, track(x) (anything with dispose(); all disposed on scene exit), signal (AbortSignal: check after awaits)
- await env.texture(name,{srgb:true,repeat:true,mips:true}); await env.image(name)->ImageBitmap; await env.json(name); await env.buffer(name)
- env.paint(w,h,(ctx,w,h)=>{}, {srgb:true,mips:true}) -> CanvasTexture (tracked), .redraw() to repaint
- env.quad(fragmentGLSL, uniforms, opts) -> {uniforms, render(target)}: full-frame GLSL3 pass; `in vec2 vUv;` `out vec4 fragColor;` and all GLSL helpers already prepended; opts {transparent, blending, depth}
- await env.bake({w,h,frag,uniforms,count:1,type:'half'|'byte',tiles:[8,5]}) -> texture(s). Runs an expensive fragment ONCE, tile by tile over several frames so no driver timeout. Use for ray-marched terrain, rocks, sky, buildings: output colour + a G-buffer (depth, masks, normals) with count>1 (layout(location=n)). Bake at 1920x1080 for all tiers unless you downscale yourself.
- env.sprite(texture,opts) -> tinted, lit, alpha-blended plane/quad for rare actors, positioned in screen uv or in a three scene.
- GLSL helpers: hash11/hash21/hash22/hash33, vnoise(vec2|vec3), snoise(vec2|vec3), fbm(p,oct), ridged(p,oct), voronoi(vec2)->vec3(F1,F2,id), rot2(a), sdBox/sdCapsule/sdEllipsoid, smin, fresnel(cos,f0), blackbody(K), sat(x), remap(x,a,b,c,d), skyGradient.

audio(a): a = `{ctx, out, rng, noise('white'|'pink'|'brown',{gain,type,freq,q}), osc(type,freq,gain), filter(type,freq,q), gain(v), lfo(target,freq,depth,offset), every(min,max,fn), burst({type,freq,q,dur,gain,pan,decay}), tone({freq,dur,gain,type,attack,pan,glide}), wind({gain,freq}), water({gain,freq,rate}), rain({gain}), track(node)}`
- Everything made through `a` is stopped and disconnected on scene exit. Never use setTimeout/setInterval (use a.every). Engine sets loudness: aim −30..−22 dBFS RMS at level .5, peaks < −8. No sudden loud sound.

fallback.draw(fx,f): fx = `{ctx, w, h, poster (image already drawn cover), glow(x,y,r,color,a), rain(n), snow(n), dust(n,color), mist(y,h,color,a), shimmer(x,y,w,h,amp), twinkle(n,yMax), sprite(imageOrPaintFn,x,y,scale,alpha,flip), light(color,a) }`, coordinates 0..1. The poster (a still captured from the real scene) already shows everything; add gentle life linked to f.level plus the rare actor. Keep <4ms at 1280x720.

## wrap (time restart)
A scene that folds its time (`f.t % N`, accumulators) declares `wrap: N` seconds of f.t. At every multiple of N the engine freezes the last frame and dissolves it into the restarted scene over 4 s; sound is untouched and no rare or thunder runs across it (their waits are moved, still inside 2-5 min and 45-90 s).
All periods in the scene must divide N and be folded from f.t itself: `(f.t % N) * speed`, not `(f.t * speed) % N`. Reset dt accumulators when `Math.floor(f.t / N)` changes. Loops with no seam (sin of a whole period, `fract`) need no wrap. f.t itself keeps counting. Not used in fallback mode.

## Budgets (measured on this machine, RTX 5070, 1920x1080 high)
GPU ≤1.0 ms/frame median incl. post (hard stop 1.6), low tier ≤0.45 ms. JS ≤2 ms/frame. Draw calls ≤150, particles ≤6000. Create+bake ≤2.5 s. Assets per scene ≤900 KB (WebP; up to 1.5 MB if clearly worth it).
Any assets must be CC0 / public domain / MIT (Poly Haven, ambientCG, NASA). Resize and convert to WebP with sharp. Record in credits. No NASA logo, no brand marks.

## Tools
- `node tools/shot.mjs <id> [--t 12] [--level .5] [--rare kind --p .5] [--thunder .1] [--tier high] [--nogl] [--ui] [--w 1920 --h 1080] [--out file.png]` -> real Chrome + real GPU screenshot in shots/, prints console errors
- `node tools/perf.mjs <id> [--tier high]` -> GPU ms (timer query), JS ms, draw calls, create ms
- `node tools/audio.mjs <id> [--level .5]` -> offline render, RMS / peak dBFS, live nodes after stop
- `node tools/leak.mjs <idA> <idB>` -> renderer.info.memory and audio nodes before/after switching
- `node tools/build.mjs` -> dist html;  `node tools/posters.mjs [ids]` -> assets/posters/<id>.webp + thumbs
Each tool opens its own headless Chrome and must close it (also on error). Several agents run these at once: use random ports and own profile dirs.

## Touch (nine scenes only)
`touch: true` in the definition and `inst.touch(p, f)`: p = {x, y (0..1, y up), phase 'down'|'move'|'up'}; return a strength 0..1, 0 = nothing there. `audio()` may return `touch(p, s)` for a soft sound. The UI sends touches above the lowest 16% of the screen while the dock is hidden; without WebGL the scene is not touchable. For plants use `shared/brush.js` (lean, spring back). Check with `node tools/touch.mjs <id> --x --y [--x2 --y2] --after`.

## Quality loop (scene agents)
Build → shot → LOOK at the PNG with the Read tool → list what looks fake → fix. At least 4 rounds per scene, including level 0/.5/1, mid-rare and two different t. Compare against what a photograph of the place looks like: light direction, aerial perspective, value structure, natural irregularity, edge softness, material response. Repetition, uniform noise, hard vector edges, flat fills, plastic highlights and symmetric layouts are defects.
