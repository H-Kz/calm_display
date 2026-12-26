// Fullscreen plus screen wake lock. The lock is held only while fullscreen and visible; every failure is silent.
export function createFullscreen(onChange) {
  const active = () => !!document.fullscreenElement;
  let lock = null, asking = false;

  const sync = async () => {
    const want = () => active() && !document.hidden;
    if (!want()) { const l = lock; lock = null; try { await l?.release(); } catch { /* already gone */ } return; }
    if (lock || asking || !navigator.wakeLock) return;
    asking = true;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (!want()) await l.release();
      else { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }
    } catch { /* unsupported, denied or battery saver */ }
    asking = false;
    if (want() !== !!lock && !want()) sync();
  };
  document.addEventListener('fullscreenchange', () => { onChange(active()); sync(); });
  document.addEventListener('visibilitychange', sync);

  return {
    supported: !!document.fullscreenEnabled,
    active,
    retry: sync, // called on input: recovers a lock the system dropped while still fullscreen
    async toggle() {
      try {
        if (active()) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch { /* denied */ }
    },
  };
}
