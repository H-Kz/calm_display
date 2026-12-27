// node tools/ui-mock/shots.mjs [filter] -> shots/ui-*.png
import { launch, seed } from './lib.mjs';
const jobs = [
  ['snow', 1920, 1080, 'snow'], ['dark', 1920, 1080, 'aurora'], ['mid', 1920, 1080, 'savanna'],
  ['snow-stay', 1920, 1080, 'snow', 'stay'], ['dark-stay', 1920, 1080, 'aurora', 'stay'],
  ['720', 1280, 720, 'cafe'], ['1024', 1024, 768, 'fjord'], ['wide', 2560, 1080, 'jungle'], ['phone', 390, 844, 'bay'], ['phone-land', 844, 390, 'bay'],
];
const b = await launch();
try {
  for (const [name, w, h, scene, stay] of jobs) {
    if (process.argv[2] && !name.includes(process.argv[2])) continue;
    const p = await seed(b, { scene, clock: true, muted: name === "dark", brightness: 1, levels: { snow: .35 } }, w, h);
    if (!stay) { await p.mouse.click(w * .7, h * .3); await new Promise(r => setTimeout(r, 900)); }
    await p.screenshot({ path: `D:/calm-mode/shots/ui-${name}.png` });
    await p.close();
  }
} finally { await b.close(); }
