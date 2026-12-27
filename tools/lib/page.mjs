import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { buildHtml, tempDir, ROOT } from './build.mjs';
export { ROOT };
export const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export function args(argv = process.argv.slice(2)) { const o = { _: [] }; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const n = argv[i + 1]; if (n === undefined || n.startsWith('--')) o[a.slice(2)] = true; else { o[a.slice(2)] = n; i++; } } else o._.push(a); } return o; }

const NOGL = () => { for (const C of [HTMLCanvasElement, window.OffscreenCanvas]) { if (!C) continue; const g = C.prototype.getContext; C.prototype.getContext = function (t, ...a) { return /webgl|webgpu/i.test(t) ? null : g.call(this, t, ...a); }; } };

// Builds only the asked scenes into a private temp dir, opens a private Chrome, always cleans both up.
export async function withPage({ ids, ui = false, boot = {}, nogl = false, w = 1920, h = 1080, html = null, chromeArgs = [], quiet = false, build = {} }, fn) {
  const dir = tempDir(); let browser; const errors = [];
  const clean = async () => { try { await Promise.race([browser?.close(), new Promise(r => setTimeout(r, 5000))]); } catch { } try { browser?.process()?.kill(); } catch { } for (let i = 0; i < 8; i++) try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch { await new Promise(r => setTimeout(r, 250)); } };
  const onSig = () => { clean().then(() => process.exit(130)); }; process.once('SIGINT', onSig); process.once('SIGTERM', onSig);
  try {
    let file = html && path.resolve(html); if (!file) { file = path.join(dir, 'dev.html'); await buildHtml({ only: ids, ui, dev: true, out: file, ...build }); }
    browser = await puppeteer.launch({ executablePath: CHROME, headless: true, pipe: true, userDataDir: path.join(dir, 'profile'), defaultViewport: { width: w, height: h, deviceScaleFactor: 1 }, protocolTimeout: 180000,
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--hide-scrollbars', '--no-first-run', '--disable-gpu-shader-disk-cache', '--disable-features=CalculateNativeWinOcclusion', ...chromeArgs] });
    const page = await browser.newPage(); await page.setOfflineMode(true);
    page.on('console', m => { const t = m.type(); if (t === 'error' || t === 'warn') { errors.push({ t, text: m.text() }); if (!quiet) console.log(`[${t}] ${m.text()}`); } });
    page.on('pageerror', e => { errors.push({ t: 'error', text: String(e?.stack || e) }); console.log('[pageerror] ' + (e?.stack || e)); });
    if (nogl) await page.evaluateOnNewDocument(NOGL);
    await page.evaluateOnNewDocument(b => { window.__calmBoot = b; }, boot);
    await page.goto(pathToFileURL(file).href, { waitUntil: 'domcontentloaded', timeout: 120000 }); await page.waitForFunction(() => window.__calm, { timeout: 20000 });
    return await fn(page, { errors, dir, file, browser });
  } finally { process.off('SIGINT', onSig); process.off('SIGTERM', onSig); await clean(); }
}
export const loadScene = (page, id, level) => page.evaluate(async (id, level) => { const c = window.__calm; if (level != null) c.engine.levels[id] = level; await c.show(id); return c.info(); }, id, level ?? null);
export const run = main => main().then(() => process.exit(process.exitCode || 0), e => { console.error('FAILED: ' + (e?.stack || e)); process.exit(1); });
