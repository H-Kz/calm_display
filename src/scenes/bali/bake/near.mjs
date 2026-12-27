// node src/scenes/bali/bake/near.mjs [width] [sun passes] [sky passes] : terraces, rice, forest (bali), big palms (balip), water masks (balim)
import { runRaster } from '../../fjord/bake/raster.mjs'; import { ROOT } from '../../fjord/bake/lib.mjs';
const [w = 1920, a = 36, b = 60] = process.argv.slice(2);
await runRaster(ROOT + '/src/scenes/bali/bake/near_page.js', { w: +w, nSun: +a, nSky: +b, palms: [[3, -9.6, 24, 14.2, 2.2, .7], [8, -15.5, 36, 17, 2.4, 2.4], [5, 27, 66, 17, 3.0, 2.9]] });
