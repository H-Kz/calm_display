// Offline picture maker (not part of the app): bundles a page script, runs it in a private headless Chrome on the real GPU,
// serves D:/calm-mode read-only on a random local port, and gives raw RGBA8 pixels back to node.
import esbuild from 'esbuild'; import puppeteer from 'puppeteer-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
export async function offline(entry, arg, onImage, angle = 'd3d11') {
  const js = (await esbuild.build({ entryPoints: [entry], bundle: true, format: 'iife', write: false, logLevel: 'error', nodePaths: [path.join(ROOT, 'node_modules')] })).outputFiles[0].text;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calmoff-')); let browser; const jobs = [];
  const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); if (q.method !== 'POST' && u.pathname === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><body></body><script src="/main.js"></script>'); }
    if (u.pathname === '/main.js') return r.end(js);
    if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { jobs.push(Promise.resolve(onImage(u.searchParams.get('name'), Buffer.concat(b), +u.searchParams.get('w'), +u.searchParams.get('h')))); r.end('ok'); }); return; }
    const f = path.resolve(ROOT, '.' + decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  try {
    browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, pipe: true, userDataDir: path.join(dir, 'p'), protocolTimeout: 1500000, args: ['--use-angle=' + angle, '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=8000', '--disable-gpu-watchdog'] });
    const page = await browser.newPage(); page.on('console', m => console.log('[page]', m.text().slice(0, 1500))); page.on('pageerror', e => console.log('[pageerror]', e.stack || e));
    await page.goto(`http://127.0.0.1:${srv.address().port}/`); await page.evaluate(a => window.main(a), arg); await Promise.all(jobs);
  } finally { try { await browser?.close(); } catch { } srv.close(); srv.closeAllConnections?.(); for (let i = 0; i < 6; i++) try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
}
