// node tools/ui-mock/build.mjs -> tools/ui-mock/index.html (single file, opens from file://)
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL(p, import.meta.url);
const out = await build({ entryPoints: [new URL('mock.js', import.meta.url).pathname.slice(1)], bundle: true, write: false, format: 'iife', charset: 'utf8', target: 'chrome110' });
writeFileSync(at('index.html'), `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><title>UI mock</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#stage{position:fixed;inset:0;width:100%;height:100%;object-fit:cover}#shade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none}
${readFileSync(at('../../src/ui/style.css'), 'utf8')}</style><canvas id="stage"></canvas><div id="shade"></div><div id="ui"></div><script>${out.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></html>`);
