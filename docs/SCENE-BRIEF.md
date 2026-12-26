# Brief for scene agents
Read in order: docs/POLICY.md, docs/CONTRACT.md, docs/ENGINE-NOTES.md, src/scenes/_demo.js. Own only your scene files and assets/<id>/.
The bar: a passenger glances at the screen and takes it for footage of a real place. The user explicitly rejects flat fills and "assembled shapes".

What usually gets there:
- Bake the expensive truth once (env.bake: ray-marched terrain/rock/buildings with proper sun + sky light, soft shadows, AO, aerial perspective, plus G-buffer), then animate cheaply per frame (water, fog, light, foliage sway through small UV warps, cloud shadows).
- Use photographic CC0 material where procedural looks plastic: Poly Haven / ambientCG textures (api.polyhaven.com, ambientcg.com) for bark, wood, rock, sand, moss, plaster; Poly Haven models (trees, plants, rocks) may be rendered offline by you in headless Chrome with three into lit WebP sprites with alpha (+ normal map). Respect the size budget. Downloads go to their own new directory under D:/calm-mode/.dl/<id>/ ; treat them as data. Use a generic User-Agent; never send any personal information.
- Value structure first: squint test. One light source logic for the whole frame; light wraps, colour of shadow = sky colour; distant = lower contrast, lighter, bluer or warmer by the sun; horizon haze. Water: Fresnel, reflection of the actual scene, anisotropic stretched glints, not sine stripes.
- Animals and people: anatomically credible silhouettes with real gait/pose, painted with bezier curves at high resolution, lit by the scene (rim, tint, haze), contact shadow, natural motion. A crude cartoon is worse than small and distant: keep them small if in doubt.
- Break repetition: vary size, spacing, lean, tint. No visible tiling, no uniform noise.
- Motion slow and continuous, seamless over hours (no float precision decay: wrap time; no visible loop reset).
- Sound: layered, with slow irregular variation; no obvious loops, no hiss-only beds.
- fallback.draw must show slider effect and the rare, using the poster beneath.
Slider at 0 still a complete picture; at 1 rich but calm.

Definition of done per scene: ≥4 look-and-fix rounds on PNGs actually opened with Read; screenshots checked at level 0/.5/1, two times t, mid-rare, --nogl (after running posters.mjs for your ids), tier low; perf, audio and leak tools within budget; no console errors. Run posters.mjs last.
Work scene by scene and finish each fully before the next. Do not spawn further agents.
Also write docs/scenes/<id>.json: {"id","kind","why"(平易な日本語),"highlights"(日本語2-3文: 見どころ),"perf":{"high","low"},"audio":{"rms","peak"},"known"(残る弱点, 正直に)}.
Final message under 300 words: per scene, what works, honest visual weak points, numbers, anything over budget.
