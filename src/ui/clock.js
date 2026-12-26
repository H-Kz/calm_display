const timeFmt = new Intl.DateTimeFormat('ja-JP', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
const dateFmt = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'long' });

export function createClock() {
  const el = document.createElement('div');
  el.className = 'cm-clock';
  el.innerHTML = '<div class="cm-shade"></div><time class="cm-now"><span class="cm-time"></span><span class="cm-date"></span></time>';
  const now = el.lastChild, time = now.firstChild, date = now.lastChild;
  let timer = 0, minute = -1;

  const tick = () => {
    clearTimeout(timer);
    const d = new Date(), m = Math.floor(d / 60000);
    if (m !== minute) {
      minute = m;
      const t = timeFmt.format(d), day = dateFmt.format(d).replace(/(日)(?=.曜日)/, '$1 ');
      if (time.textContent !== t) time.textContent = t;
      if (date.textContent !== day) date.textContent = day;
      now.dateTime = d.toISOString();
      // burn-in care: a slow wander of at most 8 px, one small step a minute
      el.style.setProperty('--dx', `${(8 * Math.sin(m * .7)).toFixed(1)}px`);
      el.style.setProperty('--dy', `${(6 * Math.sin(m * .43 + 1)).toFixed(1)}px`);
    }
    // Aim just past the minute, but look at least every 15 s: timers stall in sleep and the system clock can be changed.
    timer = setTimeout(tick, Math.min(15000, 60000 - Date.now() % 60000 + 15));
  };
  const resync = () => { if (!document.hidden) { minute = -1; tick(); } };
  document.addEventListener('visibilitychange', resync);
  addEventListener('pageshow', resync);
  addEventListener('focus', resync);
  tick();
  return el;
}
