import esbuild from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const S = (...p) => path.join(ROOT, 'src', ...p), A = (...p) => path.join(ROOT, 'assets', ...p);
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', bin: 'application/octet-stream' };

export const allIds = () => [...fs.readFileSync(S('scenes', 'index.js'), 'utf8').matchAll(/^import \w+ from '\.\/(\w+)\.js'/gm)].map(m => m[1]);
export const tempDir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'calm-' + process.pid + '-')); return d; };

function plugin({ only, ui, warn, stripGuards }) {
  const reg = allIds(), extra = (only || []).filter(id => !reg.includes(id));
  return { name: 'calm', setup(b) {
    if (stripGuards) b.onLoad({ filter: /[\\/]src[\\/]scenes[\\/].*\.js$/ }, a => ({ loader: 'js', contents: fs.readFileSync(a.path, 'utf8').replace(/(?:env\.)?signal\.throwIfAborted\(\);?/g, '').replace(/if \((?:env\.)?signal\.aborted\) return;/g, '') })); // tools/abort.mjs
    b.onResolve({ filter: /^calm:extra$/ }, () => ({ path: 'extra', namespace: 'calm' }));
    b.onLoad({ filter: /^extra$/, namespace: 'calm' }, () => ({ resolveDir: S('scenes'), contents: extra.map((id, i) => `import s${i} from './${id}.js';`).join('\n') + `\nexport default [${extra.map((_, i) => 's' + i)}];` }));
    b.onResolve({ filter: /^\.\/\w+\.js$/ }, a => { // registry entries: skip missing or unrequested scenes
      if (path.resolve(a.importer) !== S('scenes', 'index.js')) return; const id = a.path.slice(2, -3), miss = !fs.existsSync(S('scenes', id + '.js'));
      if (miss && !only) warn('scene missing, skipped: ' + id);
      if (miss || (only && !only.includes(id))) return { path: id, namespace: 'calm-null' };
    });
    b.onLoad({ filter: /.*/, namespace: 'calm-null' }, () => ({ contents: 'export default null;' }));
    b.onResolve({ filter: /^\.\/ui\/index\.js$/ }, () => { if (ui && fs.existsSync(S('ui', 'index.js'))) return; if (ui) warn('src/ui/index.js missing: running without UI'); return { path: 'ui', namespace: 'calm-ui' }; });
    b.onLoad({ filter: /.*/, namespace: 'calm-ui' }, () => ({ contents: 'export const createUI = null;' }));
  } };
}

// Reads the scene definitions in Node (so scene files must not touch the DOM at module top level).
export async function readDefs(only, tmp, warn = console.warn) {
  const out = path.join(tmp, 'defs-' + Math.random().toString(36).slice(2) + '.mjs');
  await esbuild.build({ entryPoints: [S('scenes', 'index.js')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent', nodePaths: [path.join(ROOT, 'node_modules')], plugins: [plugin({ only, ui: false, warn: () => { } })] });
  return (await import(pathToFileURL(out).href)).scenes;
}

export async function buildHtml({ only = null, ui = true, dev = false, out, warn = m => console.warn('WARN ' + m), banner = '', stripGuards = false }) {
  const tmp = tempDir();
  try {
    if (only) for (const id of only) if (!fs.existsSync(S('scenes', id + '.js'))) throw new Error('no such scene file: src/scenes/' + id + '.js');
    const js = await esbuild.build({ entryPoints: [S('main.js')], bundle: true, format: 'iife', target: 'chrome110', minify: !dev, charset: 'utf8', write: false, legalComments: dev ? 'none' : 'eof', logLevel: 'error', plugins: [plugin({ only, ui, warn, stripGuards })] });
    const defs = await readDefs(only, tmp);
    const tag = name => { if (/(^|\/)(con|prn|aux|nul|com\d|lpt\d)(\.|\/|$)/i.test(name)) throw new Error('reserved Windows device name in asset path, rename it: ' + name); const file = A(...name.split('/')); if (!fs.existsSync(file)) { warn('asset missing: ' + name); return ''; }
      return `<script type="text/plain" id="asset:${name}" data-mime="${MIME[name.split('.').pop()] || MIME.bin}">${fs.readFileSync(file).toString('base64')}</script>`; };
    const names = new Set(), sizes = {}; const posters = [];
    for (const d of defs) { let sum = 0; for (const n of d.assets || []) { names.add(n); if (fs.existsSync(A(...n.split('/')))) sum += fs.statSync(A(...n.split('/'))).size; } sizes[d.id] = Math.round(sum / 1024);
      if (sum > 1.5 * 1048576) warn(`${d.id}: assets ${sizes[d.id]} KB (limit 900, 1500 at most)`);
      for (const p of [`posters/thumbs/${d.id}.webp`, `posters/${d.id}.webp`]) if (fs.existsSync(A(...p.split('/')))) posters.push(p); else if (!dev) warn('poster missing: ' + p); }
    posters.sort((a, b) => b.includes('thumbs') - a.includes('thumbs'));
    const css = ui && fs.existsSync(S('ui', 'style.css')) ? (await esbuild.transform(fs.readFileSync(S('ui', 'style.css'), 'utf8'), { loader: 'css', minify: !dev, charset: 'utf8' })).code : '';
    const code = js.outputFiles[0].text.replace(/<\/script/gi, m => '<\\/' + m.slice(2)).replace(/<!--/g, '\\x3C!--');
    const credits = defs.flatMap(d => (d.credits || []).map(c => `${d.id}: ${c.what} | ${c.source} | ${c.license} | ${c.url}`)).join('\n'), safe = s => s.replace(/-(?=-)/g, '- '); // no "--" inside an HTML comment
    const mit = fs.readFileSync(path.join(ROOT, 'node_modules', 'three', 'LICENSE'), 'utf8').trim();
    const html = fs.readFileSync(S('index.html'), 'utf8')
      .replace('/*%CSS%*/', () => css.replace(/<\/style/gi, '<\\/style')).replace('<!--%POSTERS%-->', () => posters.map(tag).join('\n')).replace('/*%JS%*/', () => code).replace('<!--%ASSETS%-->', () => [...names].map(tag).join('\n'))
      .replace('<html', () => `<!--\nCalm Mode ${banner}\n\nTHIRD-PARTY\n\nthree.js 0.188.0 | https://github.com/mrdoob/three.js\n\n${safe(mit)}\n\nScene materials (scene: what | source | licence | address)\n${safe(credits)}\n-->\n<html`);
    fs.writeFileSync(out, html, { flag: dev ? 'w' : 'wx' }); // wx: never overwrite a delivered file
    return { out, bytes: Buffer.byteLength(html), js: code.length, defs, sizes };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
