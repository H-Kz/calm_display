// node src/scenes/provence/bake/near.mjs [width] [sun passes] [sky passes] [density] [quick]
import { runRaster } from '../../fjord/bake/raster.mjs'; import { ROOT } from '../../fjord/bake/lib.mjs'; import { pathToFileURL } from 'node:url';
const [w = 1920, a = 24, b = 40, q = 1, quick] = process.argv.slice(2);
await runRaster(ROOT + '/src/scenes/provence/bake/near_page.js', { w: +w, nSun: +a, nSky: +b, q: +q, quick: !!quick, ph: pathToFileURL(ROOT + '/.dl/ph').href });
