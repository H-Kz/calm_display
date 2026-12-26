import { buildHtml, ROOT } from './lib/build.mjs'; import { args, run } from './lib/page.mjs'; import fs from 'node:fs'; import path from 'node:path';
const a = args(); run(async () => {
  const dist = path.join(ROOT, 'dist'); fs.mkdirSync(dist, { recursive: true }); const only = typeof a.scenes === 'string' ? a.scenes.split(',') : null; let out = a.out && path.resolve(a.out), banner = 'dev';
  if (!a.dev) { const n = 1 + Math.max(0, ...fs.readdirSync(dist).map(f => +(f.match(/^calm-mode-v(\d+)-/)?.[1] || 0))), d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; banner = `v${n} ${ymd}`; out ??= path.join(dist, `calm-mode-v${n}-${ymd}.html`); }
  else if (!out) { console.log('--dev needs --out file.html'); process.exitCode = 2; return; }
  const r = await buildHtml({ only, dev: !!a.dev, out, banner }); console.log(`${r.out}\n${(r.bytes / 1048576).toFixed(2)} MB (js ${(r.js / 1024).toFixed(0)} KB), ${r.defs.length} scenes\nassets KB: ${JSON.stringify(r.sizes)}`);
});
