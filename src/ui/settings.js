const KEY = 'calm-mode';
const unit = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;

// Anything unreadable or out of range is dropped field by field, so one bad value never loses the rest.
export function loadSettings(ids) {
  const s = { scene: null, levels: {}, brightness: 1, clock: false, muted: false, opened: false };
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked storage or broken JSON */ }
  if (!raw || typeof raw !== 'object') return s;
  if (ids.includes(raw.scene)) s.scene = raw.scene;
  if (raw.levels && typeof raw.levels === 'object')
    for (const id of ids) if (Object.hasOwn(raw.levels, id) && unit(raw.levels[id])) s.levels[id] = raw.levels[id];
  if (unit(raw.brightness)) s.brightness = raw.brightness;
  if (typeof raw.clock === 'boolean') s.clock = raw.clock;
  if (typeof raw.muted === 'boolean') s.muted = raw.muted;
  if (raw.opened === true) s.opened = true;
  return s;
}

export function createSaver(s) {
  let timer = 0;
  const flush = () => {
    clearTimeout(timer); timer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode or quota: keep running */ }
  };
  return { soon() { if (!timer) timer = setTimeout(flush, 300); }, flush() { if (timer) flush(); } };
}
