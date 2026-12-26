import { createEngine } from './core/engine.js';
import { loadThumbs } from './core/assets.js';
import { scenes } from './scenes/index.js';
import * as ui from './ui/index.js';

(async () => {
  const boot = window.__calmBoot || {};
  const engine = await createEngine({ canvas: document.getElementById('view'), scenes, boot });
  if (boot.manual) return;
  if (ui.createUI && boot.ui !== false) {
    try { ui.createUI({ root: document.getElementById('ui'), engine, scenes, thumbs: await loadThumbs(scenes.map(s => s.id)) }); } catch (e) { console.error('ui failed', e); }
  }
  if (!engine.current && scenes.length) { // the UI normally restores the last scene; this covers a missing or failed UI
    let id; try { id = JSON.parse(localStorage.getItem('calm-mode'))?.scene; } catch { }
    engine.show(boot.scene || (scenes.some(s => s.id === id) ? id : scenes[0].id));
  }
})();
