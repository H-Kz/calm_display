// UI development page: painted placeholder scenes and a fake engine with the UI-API surface. Not shipped.
import { createUI } from '../../src/ui/index.js';
const list = `campfire|焚き火|火の強さ|flame|dark
rainforestglass|雨の森|雨量|rain|mid
seaside|海辺の夕景|波|wave|mid
aurora|星空・オーロラ|オーロラの強さ|aurora|dark
snow|雪の静寂|降雪量|snow|snow
stream|清流・滝|水量|water|mid
city|都会の夜景|車量|car|dark
cafe|夜カフェの窓辺|明かり|lights|dark
bay|ベイエリア夜景|明かり|lights|dark
aquarium|水族館|魚の量|fish|mid
space|宇宙・地球|漂い|drift|dark
savanna|サバンナの夕日|夕日の強さ|sun|mid
fjord|フィヨルド|霧|mist|snow
sahara|サハラの夜|星|star|dark
santorini|サントリーニ|夕日|sun|mid
kyoto|京都・竹林|風|wind|mid
venice|ヴェネツィア運河|明かり|lights|mid
alps|スイス・アルプス鉄道|列車|train|snow
provence|プロヴァンス|風|wind|mid
bali|バリの棚田|霧|mist|mid
iceland|アイスランド黒砂浜|波|wave|dark
egypt|エジプト砂漠|風|wind|mid
mongolia|モンゴル草原|風|wind|snow
jungle|熱帯雨林|霧|mist|mid`.split('\n').map(l => l.split('|'));
const scenes = list.map(([id, name, s, icon]) => ({ id, name, slider: { name: s, icon, def: .6 } }));
const kind = Object.fromEntries(list.map(l => [l[0], l[4]]));

function paint(c, id) {
  const x = c.getContext('2d'), w = c.width, h = c.height, n = list.findIndex(l => l[0] === id), k = kind[id];
  let s = n * 97 + 13; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sky = { snow: ['#ffffff', '#ffffff', '#eef3f8'], dark: ['#04060d', '#0a1122', '#1c2235'], mid: [`hsl(${(n * 47) % 360} 32% 34%)`, `hsl(${(n * 47 + 25) % 360} 45% 52%)`, `hsl(${(n * 47 + 40) % 360} 60% 66%)`] }[k];
  const g = x.createLinearGradient(0, 0, 0, h); sky.forEach((c, i) => g.addColorStop(i / 2, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (k === 'dark') for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${r() * .8})`; const d = (r() * 2 + .6) * w / 1920; x.fillRect(r() * w, r() * h * .7, d, d); }
  if (k === 'mid') { const a = x.createRadialGradient(w * .6, h * .45, 0, w * .6, h * .45, h * .5); a.addColorStop(0, '#fff3cf'); a.addColorStop(.1, '#ffe0a0cc'); a.addColorStop(1, '#ffd08000'); x.fillStyle = a; x.fillRect(0, 0, w, h); }
  for (let L = 0; L < 5; L++) {
    const b = { snow: 97 - L * 1.2, dark: 9 - L * 1.4, mid: 40 - L * 7 }[k];
    x.fillStyle = `hsl(${k === 'snow' ? 212 : (n * 47 + 200) % 360} ${k === 'snow' ? 25 : 28}% ${b}%)`; x.beginPath(); x.moveTo(0, h);
    const f = 1 + r() * 2, q = r() * 9;
    for (let i = 0; i <= 160; i++) { const u = i / 160; x.lineTo(u * w, h * (.52 + L * .1 + .05 * Math.sin(u * f * 6 + q) + .018 * Math.sin(u * 31 + q * 3) + .006 * Math.sin(u * 90 + q))); }
    x.lineTo(w, h); x.fill();
  }
  if (k === 'dark') for (let i = 0; i < 40; i++) { const X = r() * w, Y = h * (.7 + r() * .3), R = (8 + r() * 30) * w / 1920, a = x.createRadialGradient(X, Y, 0, X, Y, R); a.addColorStop(0, 'rgba(255,190,110,.8)'); a.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = a; x.fillRect(X - R, Y - R, 2 * R, 2 * R); }
}
const thumbs = {};
for (const { id } of scenes) { const c = document.createElement('canvas'); c.width = 320; c.height = 180; paint(c, id); thumbs[id] = c.toDataURL('image/webp', .85); }

const canvas = document.querySelector('#stage'), shade = document.querySelector('#shade'), subs = {}, levels = {};
const log = window.__log = { show: [], level: [], bright: [], volume: [], paused: [], unlock: 0 };
const engine = window.__engine = {
  mode: 'webgl', current: null,
  async show(id) { log.show.push(id); this.current = id; canvas.width = 1920; canvas.height = 1080; paint(canvas, id); subs.change?.forEach(f => f(id)); await new Promise(r => setTimeout(r, window.__slow || 300)); subs.ready?.forEach(f => f(id)); },
  setLevel(id, v) { levels[id] = v; log.level.push([id, v]); }, getLevel: id => levels[id] ?? .6,
  setBrightness(v) { log.bright.push(v); shade.style.opacity = (1 - v) * .84; },
  audio: { unlocked: false, unlock() { log.unlock++; this.unlocked = true; }, setVolume(v) { log.volume.push([v, performance.now()]); } },
  on(e, f) { (subs[e] ||= new Set()).add(f); return () => subs[e].delete(f); }, setPaused(b) { log.paused.push(b); },
};
createUI({ root: document.querySelector('#ui'), engine, scenes, thumbs });
