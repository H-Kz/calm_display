// runRaster('path/to/scene_page.js', {files, params}) : the page module default-exports async (api, params) => [{name, data:{sun,sky,aux}}]
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { chrome, GLSL, ROOT } from './lib.mjs';
export async function runRaster(entry, params = {}, { save } = {}) {
  const js = (await esbuild.build({ stdin: { contents: `import * as api from ${JSON.stringify(path.join(ROOT, 'src/scenes/fjord/bake/raster_page.js'))}; import f from ${JSON.stringify(entry)}; window.go=async p=>{ window.out=await f(api,p); return window.out.map(o=>o.name); };`, resolveDir: ROOT }, bundle: true, format: 'iife', write: false, nodePaths: [ROOT + '/node_modules'], plugins: [{ name: 'g', setup(b) { b.onResolve({ filter: /^calm:glsl$/ }, () => ({ path: 'g', namespace: 'g' })); b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'export const GLSL=' + JSON.stringify(GLSL) })); } }] })).outputFiles[0].text;
  const t0 = Date.now();
  await chrome(async page => {
    const names = await page.evaluate(p => window.go(p).catch(e => { console.log('ERR ' + (e.stack || e)); throw e; }), params); console.log('rendered', names.join(' '), Date.now() - t0, 'ms');
    for (let n = 0; n < names.length; n++) for (const k of ['sun', 'sky', 'aux']) { const total = await page.evaluate((n, k) => window.out[n].data[k].length, n, k), C = 12582912, parts = []; for (let o = 0; o < total; o += C) parts.push(Buffer.from(await page.evaluate((n, k, o, C) => window.out[n].data[k].subarray(o, o + C).toBase64(), n, k, o, C), 'base64')); fs.writeFileSync(`${ROOT}/.dl/raw/${names[n]}.${k}.f32`, Buffer.concat(parts)); }
  }, { angle: process.env.ANGLE || 'vulkan', html: '<!doctype html><body><script src="page.js"></script></body>', files: { 'page.js': js } });
}
