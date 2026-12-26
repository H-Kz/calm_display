# Engine <-> UI (fixed)
src/main.js (A) : `const engine = await createEngine({canvas, scenes}); createUI({root, engine, scenes, thumbs})`
engine: `{ mode:'webgl'|'canvas', current:id, show(id):Promise, setLevel(id,v), getLevel(id), setBrightness(v 0..1), audio:{ unlock(), setVolume, unlocked }, on(event,fn)->off, setPaused(b) }` events: 'change'(id), 'ready'(id), 'error'
- Engine owns the canvas, crossfade between scenes (~1.4 s, poster of the next scene shows while it bakes), audio unlock on first pointerdown, per-scene bus fades, visibility pause (rendering and sound stop when page hidden), fallback mode.
- Brightness is a black overlay (opacity) between canvas and UI, floor keeps scene visible; UI is not dimmed below legibility.
UI (E) owns: dock with thumbs of 24 scenes (thumbs[id] = data/blob URL 320x180), sliders, clock, clock toggle, fullscreen button, auto-hide, WakeLock (only in fullscreen), localStorage key 'calm-mode' {scene, levels, brightness, clock}. First tap: reveals UI and unlocks audio; a tap that reveals UI must not also hit a control.
UI files: src/ui/index.js exports createUI; src/ui/style.css (inlined by build). No visible words except time and date. All controls have aria-labels in Japanese.
