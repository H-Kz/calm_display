// Offline plate renderer (not bundled): loads CC0 models in headless Chrome, accumulates hundreds of shadowed
// sun/sky samples into a float image and saves raw layers. usage: node run.mjs <recipe.js> <outDir> [--w 1920 --h 1080 --n 200]
import esbuild from 'esbuild'; import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const [, , recipe, out, ...rest] = process.argv, o = {}; for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = isNaN(+rest[i + 1]) ? rest[i + 1] : +rest[i + 1];
const DL = 'D:/calm-mode/.dl', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plate-')); fs.mkdirSync(out, { recursive: true });
const js = await esbuild.build({ stdin: { contents: `import recipe from ${JSON.stringify(path.resolve(recipe).replace(/\\/g, '/'))}; import { run } from ${JSON.stringify(path.resolve(path.dirname(process.argv[1]), 'render.js').replace(/\\/g, '/'))}; window.go=o=>run(recipe,o);`, resolveDir: 'D:/calm-mode' }, bundle: true, write: false, format: 'iife', logLevel: 'error', nodePaths: ['D:/calm-mode/node_modules'] });
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (q.method === 'POST') { const f = fs.createWriteStream(path.join(out, path.basename(u))); q.pipe(f).on('finish', () => r.end('ok')); return; }
  if (u === '/') return r.end('<script src="/app.js"></script>'); if (u === '/app.js') { r.setHeader('content-type', 'text/javascript'); return r.end(js.outputFiles[0].contents); }
  const f = path.join(DL, u); if (!path.resolve(f).startsWith(path.resolve(DL)) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } fs.createReadStream(f).pipe(r); });
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, pipe: true, userDataDir: dir, protocolTimeout: 1800000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run'] });
try { const p = await b.newPage(); p.on('console', m => console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack || e)); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.go', { timeout: 20000 }); console.log(JSON.stringify(await p.evaluate(o => window.go(o), o))); }
finally { await b.close(); srv.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); }
