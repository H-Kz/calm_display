import { icon } from './icons.js';
import { loadSettings, createSaver } from './settings.js';
import { createSlider } from './slider.js';
import { createStrip } from './strip.js';
import { createClock } from './clock.js';
import { createFullscreen } from './fullscreen.js';
import { createOpening } from './opening.js';

const IDLE = 5000;  // ms without input before the UI leaves
const INTRO = 1500; // ms from the end of the opening until the dock shows itself once
const WARM = 3000;  // ms the first scene runs behind the opening before it rests
const EDGE = .84;   // on scenes that react to touch, the dock is called from below this height
const GUARD = 500;  // ms after a reveal in which the dock ignores touches (second half of a double tap)

const button = cls => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = `cm-button ${cls}`;
  b.innerHTML = '<span class="cm-face"></span>';
  return b;
};

// Relative luminance behind the clock, read from the scene's own thumbnail: [darker fifth, brighter fifth].
async function cornerLight(src) {
  try {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d', { willReadFrequently: true }), W = img.naturalWidth, H = img.naturalHeight;
    x.drawImage(img, W * .02, H * .03, W * .15, H * .17, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data, lum = [];
    for (let i = 0; i < d.length; i += 4) lum.push(.2126 * (d[i] / 255) ** 2.2 + .7152 * (d[i + 1] / 255) ** 2.2 + .0722 * (d[i + 2] / 255) ** 2.2);
    lum.sort((a, b) => a - b);
    return [lum[12], lum[51]];
  } catch { return [.3, .5]; }
}

export function createUI({ root, engine, scenes, thumbs = {} }) {
  const byId = new Map(scenes.map(s => [s.id, s]));
  const settings = loadSettings([...byId.keys()]);
  const saver = createSaver(settings);
  const html = document.documentElement;
  root.classList.add('cm-ui');

  // restore
  for (const [id, v] of Object.entries(settings.levels)) engine.setLevel(id, v);
  engine.setBrightness(settings.brightness);
  const levelOf = id => settings.levels[id] ?? engine.getLevel?.(id) ?? byId.get(id).slider.def;
  let current = settings.scene || engine.current || scenes[0].id;

  // build
  const clock = createClock();
  const dock = document.createElement('div');
  dock.className = 'cm-dock';
  dock.setAttribute('role', 'group');
  dock.setAttribute('aria-label', '操作');
  const controls = document.createElement('div');
  controls.className = 'cm-controls';

  const level = createSlider({
    label: byId.get(current).slider.name, iconName: byId.get(current).slider.icon, value: levelOf(current),
    onInput(v) { settings.levels[current] = v; engine.setLevel(current, v); saver.soon(); },
  });
  const bright = createSlider({
    label: '画面の明るさ', iconName: 'brightness', value: settings.brightness,
    onInput(v) { settings.brightness = v; engine.setBrightness(v); tintClock(); saver.soon(); },
  });

  const clockBtn = button('cm-clock-button');
  clockBtn.setAttribute('aria-label', '時計を常に表示');
  const paintClock = () => {
    clockBtn.setAttribute('aria-pressed', settings.clock);
    clockBtn.firstChild.innerHTML = icon(settings.clock ? 'clockOn' : 'clock');
    root.classList.toggle('cm-clock-stays', settings.clock);
  };
  clockBtn.addEventListener('click', () => { settings.clock = !settings.clock; paintClock(); saver.soon(); });

  // Mute works on the master volume, so scene changes, rare sounds and pauses cannot undo it. The engine glides to each
  // value (time constant 0.1 s): silent after about 0.3 s; two steps on the way back make it about 0.6 s.
  const muteBtn = button('cm-mute-button');
  muteBtn.setAttribute('aria-label', '消音');
  let rise = 0;
  const applyMute = first => {
    muteBtn.setAttribute('aria-pressed', settings.muted);
    muteBtn.firstChild.innerHTML = icon(settings.muted ? 'muted' : 'sound');
    clearTimeout(rise);
    if (first) { if (settings.muted) engine.audio.setVolume(0); return; }
    engine.audio.setVolume(settings.muted ? 0 : .4);
    if (!settings.muted) rise = setTimeout(() => engine.audio.setVolume(1), 220);
  };
  const toggleMute = () => { settings.muted = !settings.muted; applyMute(); saver.soon(); };
  muteBtn.addEventListener('click', toggleMute);

  const fullBtn = button('cm-full-button');
  const paintFull = on => {
    fullBtn.setAttribute('aria-label', on ? '全画面を終了' : '全画面で表示');
    fullBtn.firstChild.innerHTML = icon(on ? 'exit' : 'fullscreen');
  };
  const full = createFullscreen(paintFull);
  fullBtn.addEventListener('click', full.toggle);
  fullBtn.hidden = !full.supported;

  // White digits with just enough shade for about 4.5:1; dark digits only where white would need a heavy smudge.
  let corner = [.3, .5];
  const tintClock = () => {
    const dim = (1 - .84 * (1 - settings.brightness)) ** 2.2, // the engine dims with a black layer of up to .84
       [lo, hi] = corner.map(l => l * dim), ink = lo > .45;
    clock.classList.toggle('cm-ink', ink);
    clock.style.setProperty('--shade', ink ? 0 : Math.min(.55, Math.max(.1, 1 - (.14 / hi) ** (1 / 2.2))).toFixed(3));
  };

  // scenes
  let pending = null;
  const present = id => {
    if (!byId.has(id)) return;
    const s = byId.get(id), moved = id !== current;
    current = id;
    strip.select(id);
    level.describe(s.slider.name, s.slider.icon);
    level.set(levelOf(id), moved);
    cornerLight(thumbs[id]).then(l => { if (id === current) { corner = l; tintClock(); } });
  };
  const open = async id => {
    pending = id;
    present(id);
    settings.scene = id; saver.soon();
    try { await engine.show(id); } catch { /* the engine reports through 'error' */ }
    if (pending !== id) return;
    pending = null;
    if (engine.current && engine.current !== current) present(engine.current);
  };
  const strip = createStrip({ scenes, thumbs, onSelect(id) { if (id !== current) open(id); strip.centre(true); } });
  engine.on('change', id => { if (!pending) { if (id !== current) present(id); } }); // our own request already shows

  const group = document.createElement('div');
  group.className = 'cm-group';
  group.append(muteBtn, clockBtn, fullBtn);
  controls.append(level.el, bright.el, group);
  dock.append(controls, strip.el);
  const grab = document.createElement('div'); grab.className = 'cm-grab'; // shows where the dock waits, after a touch that went to the picture
  root.append(clock, dock, grab);
  applyMute(true); paintClock(); paintFull(full.active());

  // visibility
  let opening = null, intro = 0;
  let visible = false, idle = 0, guard = 0, mouseDown = false, fingers = 0;
  const held = () => mouseDown || fingers > 0 || !!dock.querySelector(':focus-visible');
  const rest = () => { clearTimeout(idle); if (visible) idle = setTimeout(() => (held() ? rest() : hide()), IDLE); };
  const show = () => {
    clearTimeout(intro);
    if (!visible) {
      visible = true; root.classList.remove('cm-hint');
      root.classList.add('cm-visible', 'cm-guard');
      html.classList.remove('cm-idle');
      strip.centre();
      clearTimeout(guard);
      guard = setTimeout(() => root.classList.remove('cm-guard'), GUARD);
    }
    rest();
  };
  const hide = () => {
    clearTimeout(idle);
    visible = false;
    if (dock.contains(document.activeElement)) document.activeElement.blur();
    root.classList.remove('cm-visible');
    html.classList.add('cm-idle');
  };
  html.classList.add('cm-idle');

  // Touch does not count as a user gesture until the finger lifts, so unlock on release as well as on the engine's pointerdown.
  const unlock = () => { if (!engine.audio?.unlocked) engine.audio?.unlock?.(); };
  const on = (type, fn, opt) => addEventListener(type, fn, { capture: true, passive: true, ...opt });

  let playing = null, grabT = 0;
  const play = (e, phase) => { try { return engine.touch?.(e.clientX, e.clientY, phase); } catch (x) { console.warn('touch', x); } };
  const hint = () => { root.classList.add('cm-hint'); clearTimeout(grabT); grabT = setTimeout(() => root.classList.remove('cm-hint'), 2600); };
  let blocked = false, away = false; // away: the press began on the picture while the dock was up, so a tap puts the dock away
  // blocked: the press began before the dock was ready, so its click must not reach a control
  on('pointerdown', e => {
    blocked = !!opening || !visible || root.classList.contains('cm-guard');
    away = !blocked && !dock.contains(e.target);
    if (e.pointerType === 'mouse') mouseDown = true;
    if (opening) return;
    if (playing != null && playing !== e.pointerId) return; // a second finger while one plays
    if (!visible && engine.touchable && e.clientY < innerHeight * EDGE) { playing = e.pointerId; play(e, 'down'); hint(); if (full.active()) full.retry(); return; }
    const a = document.activeElement;
    if (a && a !== document.body && !a.contains(e.target)) a.blur();
    show();
    if (full.active()) full.retry();
  });
  const endPlay = e => { if (playing === e.pointerId) { play(e, 'up'); playing = null; } };
  on('pointerup', e => { endPlay(e); if (e.pointerType === 'mouse') mouseDown = false; unlock(); rest(); });
  on('click', e => { if (blocked && e.detail && dock.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } else if (away && e.detail && !dock.contains(e.target)) hide(); away = false; }, { passive: false });
  on('pointercancel', e => { endPlay(e); if (e.pointerType === 'mouse') mouseDown = false; rest(); });
  on('blur', e => { if (e.target === window) { mouseDown = false; fingers = 0; playing = null; } });
  // Finger count comes from touch events: pointer events stop (pointercancel) once native scrolling takes over.
  for (const t of ['touchstart', 'touchend', 'touchcancel']) on(t, e => { fingers = e.touches.length; rest(); });
  on('pointermove', e => { if (playing === e.pointerId) { play(e, 'move'); hint(); return; } if (visible && (e.movementX || e.movementY)) rest(); });
  on('wheel', () => { if (visible) rest(); });
  strip.el.addEventListener('scroll', rest, { passive: true });

  on('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(Shift|Control|Alt|Meta|F\d+)$/.test(e.key)) return;
    if (opening) return; // it listens for Enter and Space itself
    unlock();
    if (e.key.toLowerCase() === 'm') { if (!e.repeat) toggleMute(); show(); return; } // the dock appears, so the new state is seen
    if (e.key === 'Escape') { if (visible) hide(); return; }
    const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight', was = visible;
    show();
    if (!was && e.key !== 'Tab') { e.preventDefault(); e.stopPropagation(); }
    if (arrow && !dock.contains(document.activeElement)) { e.preventDefault(); e.stopPropagation(); strip.focusSelected(); }
  }, { passive: false });

  for (const t of ['contextmenu', 'dragstart']) on(t, e => e.preventDefault(), { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { fingers = 0; mouseDown = false; saver.flush(); } });
  addEventListener('pagehide', saver.flush);
  addEventListener('resize', () => strip.centre());

  // first launch
  if (!settings.opened && !window.__calmBoot?.scene && window.__calmBoot?.opening !== false) {
    let woken = false, warm = 0;
    try {
      opening = createOpening({
        root,
        onWake() { woken = true; clearTimeout(warm); engine.setPaused(false); unlock(); },
        onEnter() { settings.opened = true; saver.soon(); },
        onDone() { opening = null; html.classList.add('cm-idle'); intro = setTimeout(show, INTRO); },
      });
      html.classList.remove('cm-idle');
      // once warmed up, the hidden scene stops drawing until the tap
      open(current).then(() => { opening?.ready(); if (!woken) engine.audio?.prepare?.(current); if (!woken) warm = setTimeout(() => engine.setPaused(true), WARM); });
      return { show, hide };
    } catch (e) { console.error('opening failed', e); opening = null; root.querySelector('.cm-opening')?.remove(); }
  }
  open(current);
  return { show, hide };
}
