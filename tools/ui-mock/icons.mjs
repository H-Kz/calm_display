import { build } from 'esbuild'; import { launch } from './lib.mjs';
const out = await build({ entryPoints: ['D:/calm-mode/src/ui/icons.js'], bundle: true, write: false, format: 'esm' });
const { icon, iconNames } = await import('data:text/javascript,' + encodeURIComponent(out.outputFiles[0].text));
const b = await launch(), p = await b.newPage(); await p.setViewport({ width: 1320, height: 480 });
await p.setContent(`<style>body{background:#26282d;color:#fff;display:flex;flex-wrap:wrap;gap:22px;margin:24px}svg{width:104px;height:104px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}.cm-knock{stroke:#26282d}i svg{width:28px;height:28px}</style>${iconNames.map(icon).join('')}<i>${iconNames.map(icon).join(' ')}</i>`);
await p.screenshot({ path: 'D:/calm-mode/shots/ui-icons.png' }); await b.close();
