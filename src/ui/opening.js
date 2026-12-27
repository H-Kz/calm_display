// First-launch opening: one ember in a warm night, the title it lights, and a quiet hint.
// Every idle motion is a compositor animation (opacity / transform) on pictures painted once, so the ember keeps
// breathing even while the main thread is busy preparing the first scene. No WebGL: the same code serves both modes.

const BREATH = 5600, BREATHS = 8;      // the breathing loop repeats after 8 slightly different breaths
const REVEAL = 2200, TEXT_OUT = 400;
const MAX_WAIT = 10000;                // after a tap, never keep people longer than this
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- painting (float maths, then dithered to 8 bit so the dark falloffs do not band) ----
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let lattice = null;
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (a, b) => lattice[(a & 63) + (b & 63) * 64];
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
}
const fbm = (x, y, n) => { let s = 0, a = .5; while (n--) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };

function paint(cls, w, h, shade) { // shade(x, y in -1..1, out) fills out = [r, g, b, alpha], colours 0-255, alpha 0-1
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = cls;
  const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data, o = [0, 0, 0, 1];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    shade((x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1, o);
    const n = Math.random() + Math.random() - 1, solid = o[3] === 1, m = solid ? n : 0;
    d[i] = o[0] + m; d[i + 1] = o[1] + m; d[i + 2] = o[2] + m;
    d[i + 3] = solid ? 255 : o[3] > 0 ? o[3] * 255 + n : 0;
  }
  g.putImageData(img, 0, 0);
  return c;
}
// light around a small source: steep near it, long quiet tail, exactly zero at the edge of the picture
const falloff = (r, core) => { if (r >= 1) return 0; const w = 1 - r * r; return w * w / (1 + (r / core) ** 2); };

const night = () => paint('cm-op-base', 960, 540, (x, y, o) => {
  const d = Math.hypot(x * .82, (y + .16) * .74), v = Math.exp(-d * d * 1.9), top = smooth(.5 - y * .7);
  o[0] = 4.2 + 12 * v; o[1] = 3.8 + 6.4 * v + top * .8; o[2] = 5.2 + 3.4 * v + top * 2.4; o[3] = 1;
});
const haze = (cls, ox) => paint(cls, 480, 270, (x, y, o) => {
  const wx = x * 2.1 + ox, wy = y * 1.9 + ox * .7, warp = fbm(wx * .8 + 5, wy * .8, 3);
  const f = smooth((fbm(wx + warp * 1.6, wy * 1.5 + warp, 4) - .36) / .36), lit = Math.exp(-(x * x * 2.3 + (y + .2) ** 2 * 2.6)), edge = smooth((1 - Math.abs(x)) * 4) * smooth((1 - Math.abs(y)) * 4);
  o[0] = 158; o[1] = 88; o[2] = 54; o[3] = Math.min(.99, f * edge * (.02 + .115 * lit));
});
const glow = (cls, size, core, inner, outer, gain) => paint(cls, size, size, (x, y, o) => {
  const r = Math.hypot(x, y), a = falloff(r, core), t = smooth(r * 2.4);
  for (let i = 0; i < 3; i++) o[i] = mix(inner[i], outer[i], t);
  o[3] = Math.min(.99, a * gain);
});
// the ember itself: an uneven piece of heat with darker, cooler flecks and no outline
const ember = (cls, heat) => paint(cls, 192, 192, (x, y, o) => {
  const u = x * .94 + y * .34, v = y * 1.1 - x * .37, wx = noise(u * 2.7 + 40.3, v * 2.7 + 22.7) - .5, wy = noise(u * 2.7 + 51.4, v * 2.7 + 5.9) - .5;
  const r = Math.hypot(u * .94 + wx * .24 + .02, v * 1.04 + wy * .22 - .02), grain = fbm(u * 6.3 + 11.2, v * 6.3 + 4.6, 4), body = smooth((.6 - r) / .56), t = Math.min(1, body * (.52 + heat * .42) + (grain - .46) * (1.15 - heat * .55) * body);
  o[0] = 255 * Math.min(1, .5 + t * .85); o[1] = mix(28, 222, smooth(t * 1.02) ** 1.25); o[2] = mix(6, 158, smooth((t - .34) / .7) ** 1.6);
  o[3] = Math.min(.99, smooth(body * 1.1) * Math.min(1, .25 + t));
});
const ringArt = () => paint('cm-op-ring', 512, 512, (x, y, o) => {
  const r = Math.hypot(x, y), line = Math.exp(-(((r - .9) / .0085) ** 2)), soft = Math.exp(-(((r - .885) / (r < .885 ? .1 : .035)) ** 2));
  o[0] = 255; o[1] = 196; o[2] = 142; o[3] = Math.min(.99, (line * .8 + soft * .2) * smooth((1 - r) / .05));
});

// the night with a soft round opening, for the reveal: solid from IRIS outwards, clear inside .28 IRIS. Only ever scaled, so the compositor moves it alone
const IRIS = .2, HOLE = [[0, 0], [.28, 0], [.38, .1], [.5, .32], [.66, .66], [.82, .9], [1, 1], [9, 1]];
const irisArt = () => paint('cm-op-iris', 640, 640, (x, y, o) => {
  const q = Math.hypot(x, y) / IRIS, i = HOLE.findIndex((h, k) => k && q <= h[0]), [a, b] = [HOLE[i - 1], HOLE[i]], v = Math.exp(-q * q * .12);
  o[0] = 4.2 + 12 * v; o[1] = 3.8 + 6.4 * v; o[2] = 5.2 + 3.4 * v; o[3] = mix(a[1], b[1], (q - a[0]) / (b[0] - a[0]));
});

// ---- motion ----
const inhale = p => (p < .44 ? smooth(p / .44) : 1 - smooth((p - .44) / .56));
function breathing(value) { // samples value(breath 0-1, warmth flicker -1..1) over the whole loop
  const n = BREATHS * 20, frames = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, w = k * Math.PI * 2, depth = 1 - .09 * (1 + Math.sin(w * 3 + 1)) / 2;
    frames.push(value(inhale((k * BREATHS) % 1) * depth, .5 * Math.sin(w * 13) + .3 * Math.sin(w * 29 + 2) + .2 * Math.sin(w * 47 + 4)));
  }
  return frames;
}
const LOOP = { duration: BREATH * BREATHS, iterations: Infinity, easing: 'linear' };

export function createOpening({ root, onWake, onEnter, onDone }) {
  lattice = Float32Array.from({ length: 4096 }, rand);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'cm-opening';
  el.setAttribute('aria-label', 'Calm Mode、タップしてはじめる');
  const box = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; };

  const fogA = haze('cm-op-haze', 3.1), fogB = haze('cm-op-haze', 21.7);
  const wide = glow('cm-op-wide', 512, .17, [255, 122, 46], [150, 40, 16], .3), halo = glow('cm-op-halo', 384, .13, [255, 158, 78], [214, 66, 20], .74);
  const cool = ember('cm-op-ember', .3), hot = ember('cm-op-ember', 1), more = glow('cm-op-more', 384, .2, [255, 190, 116], [226, 84, 30], .95);
  const rings = still ? [ringArt()] : [ringArt(), ringArt()];
  const dark = box('cm-op-dark', night(), fogA, fogB), light = box('cm-op-light', wide, halo, cool, hot, more), sparks = box('cm-op-sparks');
  lattice = null;
  const title = box('cm-op-title'), hint = box('cm-op-hint');
  title.lang = 'en'; title.textContent = 'Calm Mode'; hint.textContent = 'タップしてはじめる';
  const spot = glow('cm-op-touch', 192, .42, [255, 190, 130], [255, 120, 55], .62); // painted now: making it under the finger costs 0.15 s
  const words = box('cm-op-words', title, hint), marks = box('cm-op-marks', ...rings);
  const iris = still ? '' : irisArt();
  el.append(iris, dark, sparks, marks, light, words, spot);
  root.append(el);

  const at = s => `translate(-50%, -50%) scale(${s.toFixed(4)})`;
  const loop = (node, value) => node.animate(breathing(value), LOOP);
  const size = still ? () => 1 : (a, b) => a + (1 - a) * b;
  const warm = still ? 0 : 1;
  loop(wide, (b, f) => ({ opacity: .5 + .46 * b + .02 * f * warm, transform: at(size(.93, b)) }));
  loop(halo, (b, f) => ({ opacity: .46 + .46 * b + .05 * f * warm, transform: at(size(.88, b)) }));
  loop(cool, b => ({ opacity: 1, transform: at(size(.96, b)) }));
  loop(hot, (b, f) => ({ opacity: Math.max(0, .1 + .8 * b + .08 * f * warm), transform: at(size(.96, b)) }));
  loop(title.appendChild(Object.assign(document.createElement('span'), { textContent: title.firstChild.data })), b => ({ opacity: .74 + .26 * b }));
  title.firstChild.remove();
  if (still) loop(rings[0], b => ({ opacity: .12 + .3 * b, transform: at(.72) }));
  else {
    fogA.animate([{ transform: 'translate(-4%, 2%) scale(1.25)' }, { transform: 'translate(5%, -3%) scale(1.32)' }], { duration: 47000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    fogB.animate([{ transform: 'translate(5%, 3%) scale(1.4)' }, { transform: 'translate(-5%, -2%) scale(1.28)' }], { duration: 61000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    rings.forEach((r, i) => { // leaves the ember as the breath peaks, gone before it reaches the title
      const top = i ? .24 : .85, k = [];
      for (let j = 0; j <= 24; j++) { const p = j / 24; k.push({ offset: p * .68, transform: at(.14 + .86 * (1 - (1 - p) ** 2.1)), opacity: top * smooth(p / .14) * (1 - smooth((p - .2) / .8)) }); }
      r.animate([...k, { offset: 1, transform: at(1), opacity: 0 }], { duration: BREATH, delay: BREATH * .36 + i * 620, iterations: Infinity, fill: 'backwards' });
    });
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('i'), x = (rand() - .5) * 60, drift = (rand() - .5) * 190, rise = 190 + rand() * 260, k = [];
      for (let j = 0; j <= 10; j++) { const p = j / 10; k.push({ offset: p * .45, transform: `translate(calc(${(x + drift * p + 14 * Math.sin(p * 7 + i)).toFixed(1)} * var(--u)), calc(${(-rise * p).toFixed(1)} * var(--u)))`, opacity: .55 * smooth(p / .1) * (1 - smooth((p - .25) / .75)) }); }
      s.animate([...k, { offset: 1, transform: k.at(-1).transform, opacity: 0 }], { duration: 11000 + rand() * 9000, delay: 2500 + i * 2300, iterations: Infinity, fill: 'backwards' });
      sparks.append(s);
    }
  }

  let ready = false, tapped = false, leaving = false, gone = false, pressed = null, limit = 0, touch = null;

  // touch point: a small warm light under the finger, at once
  const press = (x, y) => {
    onWake();
    touch = spot; touch.style.left = `${x}px`; touch.style.top = `${y}px`;
    touch.animate(still ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: at(.5) }, { opacity: 1, transform: at(1) }], { duration: 140, easing: 'ease-out', fill: 'both' });
  };
  const lift = () => { const t = touch; touch = null; if (!t) return; t.animate(still ? { opacity: 0 } : { opacity: 0, transform: at(1.9) }, { duration: 620, easing: 'ease-out', fill: 'forwards' }); };

  const tap = () => {
    if (tapped) return;
    tapped = true; onEnter();
    words.animate({ opacity: 0 }, { duration: TEXT_OUT, easing: 'ease-out', fill: 'forwards' });
    marks.animate({ opacity: 0 }, { duration: 500, easing: 'ease-out', fill: 'forwards' });
    if (ready) return leave();
    more.animate([{ opacity: 0, transform: at(.7) }, { opacity: 1, transform: at(still ? .7 : 1.05) }], { duration: 3200, easing: 'ease-out', fill: 'forwards' }); // still preparing: the ember gathers heat
    limit = setTimeout(leave, MAX_WAIT);
  };
  const leave = () => {
    if (leaving) return;
    leaving = true; clearTimeout(limit);
    if (still) { el.animate({ opacity: 0 }, { duration: 800, easing: 'ease-in-out', fill: 'forwards' }).onfinish = finish; return; }
    const now = getComputedStyle(more);
    more.animate([{ opacity: now.opacity, transform: now.transform }, { opacity: 1, transform: at(1.3), offset: .4 }, { opacity: .9, transform: at(1.6) }], { duration: REVEAL, easing: 'ease-out', fill: 'forwards' });
    light.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 1, offset: .22 }, { transform: 'scale(3.6)', opacity: .72, offset: .55 }, { transform: 'scale(6.5)', opacity: 0 }], { duration: REVEAL, easing: 'cubic-bezier(.45, 0, .5, 1)', fill: 'forwards' });
    sparks.animate({ opacity: 0 }, { duration: 700, fill: 'forwards' });
    const y = light.offsetTop, far = Math.hypot(innerWidth / 2, Math.max(y, innerHeight - y)) * 3.6, unit = IRIS * Math.max(innerWidth, innerHeight), T = REVEAL - 260, open = [];
    // the night opens from the ember outwards, with a very wide soft edge: first it thins over the smallest opening, then the opening grows
    const from = Math.min(.5, (unit / far) ** (1 / 1.8));
    for (let k = 0; k <= 30; k++) { const p = mix(from, 1, k / 30); open.push({ offset: k / 30, transform: at(far * p ** 1.8 / unit) }); }
    dark.animate({ opacity: 0 }, { duration: T * from, delay: 260, easing: 'ease-in', fill: 'forwards' });
    iris.animate(open, { duration: T * (1 - from), delay: 260 + T * from, fill: 'forwards' }).onfinish = finish;
  };
  const finish = () => {
    if (gone) return;
    gone = true;
    removeEventListener('keydown', key, true);
    // a finger still resting on a removed element would never report its release, so wait for it
    if (pressed === null) el.remove(); else el.style.visibility = 'hidden';
    onDone();
  };

  el.addEventListener('pointerdown', e => { if (pressed !== null || e.button !== 0) return; pressed = e.pointerId; if (!tapped) press(e.clientX, e.clientY); });
  const release = e => { if (e.pointerId !== pressed) return; pressed = null; lift(); if (e.type === 'pointerup') tap(); if (gone) setTimeout(() => el.remove()); };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('click', e => { if (!e.detail) { onWake(); tap(); } }); // assistive technology
  const key = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); if (tapped || e.repeat) return;
    press(innerWidth / 2, light.offsetTop); lift(); tap();
  };
  addEventListener('keydown', key, true);
  el.focus({ preventScroll: true });

  return { ready() { if (ready) return; ready = true; if (tapped) leave(); } };
}
