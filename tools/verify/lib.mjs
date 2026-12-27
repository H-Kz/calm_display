// Verifier library: own Chrome launcher, on purpose independent of tools/lib/page.mjs.
// Opens the REAL single html through file:// with the network off, and logs every request that is not file/data/blob.
import puppeteer from 'puppeteer-core'; import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url';
export { sharp, fs, path };
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = path.join(ROOT, 'shots', 'verify');
export const ORDER = 'campfire rainforestglass seaside aurora snow stream city cafe bay aquarium space savanna fjord sahara santorini kyoto venice alps provence bali iceland egypt mongolia jungle'.split(' ');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const raw = process.argv.slice(2); export const opt = {}; for (let i = 0; i < raw.length; i++) if (raw[i].startsWith('--')) { const n = raw[i + 1]; if (n === undefined || n.startsWith('--')) opt[raw[i].slice(2)] = true; else { opt[raw[i].slice(2)] = n; i++; } }
export const HTML = path.resolve(opt.html || process.env.CALM_HTML || 'missing --html'), JOBS = Math.min(3, +(opt.jobs || 3));
if (!fs.existsSync(HTML)) { console.log('give --html <built file> (or CALM_HTML)'); process.exit(2); }
export const present = [...fs.readFileSync(HTML, 'utf8').matchAll(/id="asset:posters\/thumbs\/(\w+)\.webp"/g)].map(m => m[1]).filter(i => ORDER.includes(i));
export const IDS = (typeof opt.ids === 'string' ? opt.ids.split(',') : ORDER).filter(i => present.includes(i));
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const save = (name, data) => { fs.mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, name + '.json'); let old = {}; if (opt.ids && fs.existsSync(f)) try { old = JSON.parse(fs.readFileSync(f)); } catch { } fs.writeFileSync(f, JSON.stringify(Array.isArray(data) ? data : { ...old, ...data }, null, 1)); return f; };

const NOGL = () => { for (const C of [HTMLCanvasElement, window.OffscreenCanvas]) { if (!C) continue; const g = C.prototype.getContext; C.prototype.getContext = function (t, ...a) { return /webgl|webgpu/i.test(t) ? null : g.call(this, t, ...a); }; } };
const PAGE = () => { // helpers used inside the page
  const V = window.V = { cs: {},
    ctx(w, h) { return V.cs[w + 'x' + h] ??= (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); })(); },
    px(w, h) { const x = V.ctx(w, h); x.drawImage(__calm.engine.canvas, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; }, // call right after draw()
    draw() { const E = __calm.engine; E.draw(); },
    step(dt, n = 1) { const E = __calm.engine, fb = E.active?.inst?.feedback; for (let i = 0; i < n; i++) { E.advance(dt); if (fb && i < n - 1) E.active.inst.render(E.f, E.clearHdr()); } },
    async jpg(w = 1920, h = 1080, crop) { const c = document.createElement('canvas'), s = __calm.engine.canvas, r = crop || [0, 0, 1, 1]; c.width = w; c.height = h; c.getContext('2d').drawImage(s, r[0] * s.width, r[1] * s.height, r[2] * s.width, r[3] * s.height, 0, 0, w, h); return c.toDataURL('image/jpeg', .93).split(',')[1]; }, // drawImage happens before the first await
    stat(d) { let s = 0, s2 = 0, lo = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const l = .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; s += l; s2 += l * l; if (l < 6) lo++; } return { mean: +(s / n).toFixed(2), sd: +Math.sqrt(s2 / n - (s / n) ** 2).toFixed(2), black: +(lo / n).toFixed(3) }; },
    lum(d) { let s = 0; for (let i = 0; i < d.length; i += 4) s += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; return s / d.length * 4; },
    diff(a, b, w, h, B = 8) { // mean abs difference (0-255) and the largest 8x8-block difference
      let s = 0; const bw = Math.ceil(w / B), bl = new Float32Array(bw * Math.ceil(h / B)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3; s += v; bl[(y / B | 0) * bw + (x / B | 0)] += v; }
      let m = 0, mi = 0; for (let i = 0; i < bl.length; i++) if (bl[i] > m) { m = bl[i]; mi = i; } return { mean: s / (w * h), block: m / (B * B), at: [(mi % bw + .5) * B / w, ((mi / bw | 0) + .5) * B / h] }; } };
};
export async function open({ boot = null, w = 1920, h = 1080, nogl = false, args = [], init, touch = false, opening = false } = {}, fn) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'calmv-' + process.pid + '-')); let b; const log = [], net = [];
  try {
    b = await puppeteer.launch({ executablePath: CHROME, headless: true, pipe: true, userDataDir: prof, protocolTimeout: 240000, defaultViewport: { width: w, height: h, deviceScaleFactor: 1, hasTouch: touch },
      args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--hide-scrollbars', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--disable-features=CalculateNativeWinOcclusion', ...args] });
    const p = await b.newPage(); await p.setOfflineMode(true);
    p.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) net.push(r.url()); }); p.on('console', m => { if (/error|warn/.test(m.type())) log.push(m.type() + ': ' + m.text().slice(0, 400)); }); p.on('pageerror', e => log.push('pageerror: ' + String(e?.stack || e).slice(0, 400)));
    if (nogl) await p.evaluateOnNewDocument(NOGL); await p.evaluateOnNewDocument(PAGE); if (boot) await p.evaluateOnNewDocument(x => { window.__calmBoot = x; }, boot); if (init) await p.evaluateOnNewDocument(init); if (!opening) await p.evaluateOnNewDocument(() => { try { if (!localStorage.getItem('calm-mode')) localStorage.setItem('calm-mode', '{"opened":true}'); } catch { } }); // the opening has its own check (opening.mjs)
    const go = async () => { await p.goto(pathToFileURL(HTML).href, { waitUntil: 'domcontentloaded', timeout: 90000 }); await p.waitForFunction(() => window.__calm, { timeout: 30000 }); };
    await go(); return await fn(p, { log, net, browser: b, go });
  } finally { try { await Promise.race([b?.close(), wait(5000)]); } catch { } try { b?.process()?.kill(); } catch { } for (let i = 0; i < 10; i++) try { fs.rmSync(prof, { recursive: true, force: true }); break; } catch { await wait(300); } }
}
export const load = (p, id, level) => p.evaluate(async (id, l) => { const E = __calm.engine; if (l != null) E.levels[id] = l; await __calm.show(id); return __calm.info(); }, id, level ?? null);
// spread scenes over JOBS browsers; fn(page, id, ctx) -> result
export async function each(o, fn, ids = IDS) {
  const q = [...ids], res = {}; await Promise.all(Array.from({ length: Math.min(JOBS, q.length) }, async () => { while (q.length) { try { await open(o, async (p, c) => { while (q.length) { const id = q.shift(); c.log.length = 0; const t = Date.now(); try { res[id] = await fn(p, id, c); } catch (e) { res[id] = { crashed: String(e?.stack || e).slice(0, 500) }; } if (c.log.length) res[id].console = [...c.log]; if (c.net.length) res[id].net = [...c.net]; res[id].sec = +((Date.now() - t) / 1000).toFixed(1); if (o.fresh) return; } }); } catch (e) { console.log('browser: ' + e); } } }));
  return Object.fromEntries(ids.map(i => [i, res[i] || { crashed: 'no result' }]));
}
export const jpgBuf = async (p, ...a) => Buffer.from(await p.evaluate(async (...a) => { V.draw(); return V.jpg(...a); }, ...a), 'base64');
// contact sheet: rows of {label, imgs:[Buffer|path]}
export async function sheet(file, rows, cw = 480, ch = 270) {
  const cols = Math.max(...rows.map(r => r.imgs.length)), W = cols * cw, LH = 22, comp = [];
  for (const [y, r] of rows.entries()) { const top = y * (ch + LH); comp.push({ input: Buffer.from(`<svg width="${W}" height="${LH}"><rect width="100%" height="100%" fill="#222"/><text x="6" y="16" font-family="Consolas" font-size="15" fill="#fff">${r.label.replace(/[<&]/g, '')}</text></svg>`), left: 0, top }); for (const [x, im] of r.imgs.entries()) if (im) comp.push({ input: await sharp(im).resize(cw, ch, { fit: 'contain', background: '#400' }).png().toBuffer(), left: x * cw, top: top + LH }); }
  const f = path.join(OUT, file); fs.mkdirSync(path.dirname(f), { recursive: true }); await sharp({ create: { width: W, height: rows.length * (ch + LH), channels: 3, background: '#000' } }).composite(comp).jpeg({ quality: 88 }).toFile(f); return f;
}
export const done = async main => { const t = Date.now(); let c = 0; try { await main(); } catch (e) { console.error('FAILED ' + (e?.stack || e)); c = 1; } console.log(`(${((Date.now() - t) / 1000).toFixed(0)} s)`); process.exit(c); };
