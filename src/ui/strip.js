// Horizontal scene strip. Touch uses native scrolling (momentum, tap suppression); mouse drag and wheel are added here.
const DRAG = 8; // px of mouse travel that turns a click into a drag

export function createStrip({ scenes, thumbs, onSelect }) {
  const el = document.createElement('div');
  el.className = 'cm-strip';
  el.setAttribute('role', 'listbox');
  el.setAttribute('aria-orientation', 'horizontal');
  el.setAttribute('aria-label', 'シーン');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const items = scenes.map(s => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cm-thumb';
    b.tabIndex = -1;
    b.dataset.id = s.id;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', s.name);
    b.innerHTML = '<span class="cm-pic"></span>';
    const src = thumbs?.[s.id];
    if (src) {
      const img = new Image();
      img.alt = ''; img.draggable = false; img.decoding = 'async';
      img.onerror = () => img.remove();
      img.src = src;
      b.firstChild.append(img);
    }
    el.append(b);
    return b;
  });

  let raf = 0, goal = null, speed = 0, last = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; goal = null; speed = 0; };
  const max = () => el.scrollWidth - el.clientWidth;
  let pos = 0; // scrollLeft may round, so keep the exact position while animating
  const frame = now => {
    const dt = Math.min(50, now - last); last = now;
    if (goal != null) {
      pos += (goal - pos) * (1 - Math.exp(-dt / 90));
      if (Math.abs(goal - pos) < .5) { el.scrollLeft = goal; return stop(); }
    } else {
      pos += speed * dt;
      speed *= Math.exp(-dt / 325);
      if (Math.abs(speed) < .02 || pos <= 0 || pos >= max()) return stop();
    }
    el.scrollLeft = pos;
    raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf) { pos = el.scrollLeft; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const glideTo = x => {
    x = Math.min(max(), Math.max(0, x));
    if (still.matches) { stop(); el.scrollLeft = x; } else { speed = 0; goal = x; run(); }
  };
  const centreOf = b => b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2;

  // mouse drag
  let drag = null, dragged = false;
  el.addEventListener('pointerdown', e => {
    stop();
    dragged = false;
    if (e.pointerType === 'mouse' && e.button === 0) drag = { id: e.pointerId, x: e.clientX, left: el.scrollLeft, trail: [] };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!dragged && Math.abs(dx) > DRAG) { dragged = true; el.classList.add('cm-dragging'); }
    if (!dragged) return;
    el.scrollLeft = drag.left - dx;
    drag.trail.push([e.timeStamp, e.clientX]);
    if (drag.trail.length > 6) drag.trail.shift();
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const [a] = drag.trail, b = drag.trail.at(-1);
    if (e.type === 'pointerup' && dragged && a && b[0] > a[0] && e.timeStamp - b[0] < 60 && !still.matches) {
      speed = -(b[1] - a[1]) / (b[0] - a[0]); goal = null; run();
    }
    drag = null;
    el.classList.remove('cm-dragging');
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  el.addEventListener('click', e => {
    const b = e.target.closest('.cm-thumb');
    if (b && !(dragged && e.detail)) onSelect(b.dataset.id); // detail 0 = keyboard or assistive click
    dragged = false;
  });
  el.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault();
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 40 : 1);
    glideTo((goal ?? el.scrollLeft) + d);
  }, { passive: false });

  el.addEventListener('keydown', e => {
    const i = items.indexOf(document.activeElement);
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (n == null) return;
    e.preventDefault();
    focus(items[Math.min(items.length - 1, Math.max(0, n))]);
  });
  const focus = b => {
    for (const x of items) x.tabIndex = x === b ? 0 : -1;
    b.focus({ preventScroll: true, focusVisible: true });
    glideTo(centreOf(b));
  };

  let selected = null;
  return {
    el,
    select(id) {
      selected = items.find(b => b.dataset.id === id) || selected;
      for (const b of items) { b.setAttribute('aria-selected', b === selected); b.tabIndex = b === selected ? 0 : -1; }
    },
    centre(smooth) { if (selected) smooth ? glideTo(centreOf(selected)) : (stop(), el.scrollLeft = centreOf(selected)); },
    focusSelected() { if (selected) focus(selected); },
  };
}
