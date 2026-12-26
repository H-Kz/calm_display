import { icon } from './icons.js';
const clamp = v => Math.min(1, Math.max(0, v));

// Capsule slider. Dragging is relative: the value moves by the distance travelled, so a touch alone changes nothing.
export function createSlider({ label, iconName, value, onInput }) {
  const el = document.createElement('div');
  el.className = 'cm-slider';
  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-orientation', 'horizontal');
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', '100');
  el.innerHTML = '<div class="cm-track"><div class="cm-fill"></div></div><span class="cm-slider-icon"></span>';
  const track = el.firstChild, fill = track.firstChild, iconBox = el.lastChild;
  let v = 0, drag = null;

  const paint = () => {
    el.style.setProperty('--v', v.toFixed(4));
    const n = Math.round(v * 100);
    el.setAttribute('aria-valuenow', n);
    el.setAttribute('aria-valuetext', `${n}パーセント`);
  };
  const input = next => { next = clamp(next); if (next !== v) { v = next; paint(); onInput(v); } };
  const set = (next, glide) => {
    el.classList.toggle('cm-glide', !!glide);
    v = clamp(next); paint();
  };
  const describe = (text, name) => {
    el.setAttribute('aria-label', text);
    if (iconBox.dataset.icon !== name) { iconBox.dataset.icon = name; iconBox.innerHTML = icon(name); }
  };

  el.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    el.classList.remove('cm-glide');
    // distance the grip can travel: track width minus the fill's resting width
    const rest = parseFloat(getComputedStyle(fill).minWidth) || 0;
    drag = { id: e.pointerId, x: e.clientX, v, span: Math.max(1, track.clientWidth - rest) };
    el.setPointerCapture(e.pointerId);
    el.classList.add('cm-press');
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const raw = drag.v + (e.clientX - drag.x) / drag.span;
    // re-anchor past either end, so reversing direction responds at once
    if (raw < 0 || raw > 1) { drag.x = e.clientX; drag.v = clamp(raw); }
    input(raw);
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null; el.classList.remove('cm-press');
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, end);

  el.addEventListener('keydown', e => {
    const step = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05, PageUp: .1, PageDown: -.1 }[e.key];
    if (e.key === 'Home') input(0);
    else if (e.key === 'End') input(1);
    else if (step) input(Math.round((v + step) * 100) / 100);
    else return;
    e.preventDefault();
  });

  describe(label, iconName);
  set(value);
  return { el, set, describe };
}
