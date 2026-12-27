// Downloads CC0 Poly Haven assets. usage: node fetch.mjs <outDir> tex:<name>[:2k] model:<name>[:1k] ...
import fs from 'node:fs'; import path from 'node:path';
const [out, ...items] = process.argv.slice(2), H = { headers: { 'User-Agent': 'asset-fetch/1.0' } };
const get = async (url, file) => { if (fs.existsSync(file)) return; fs.mkdirSync(path.dirname(file), { recursive: true }); const r = await fetch(url, H); if (!r.ok) throw new Error(r.status + ' ' + url); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); };
for (const it of items) try { const [k, n, res = '1k'] = it.split(':'), j = await (await fetch('https://api.polyhaven.com/files/' + n, H)).json(), d = path.join(out, n);
  if (k === 'tex') { for (const [m, s] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough'], ['Displacement', 'disp']]) { const f = j[m]?.[res]?.jpg ?? j[m]?.[res]?.png; if (f) await get(f.url, path.join(d, s + '.' + f.url.split('.').pop())); } }
  else { const b = j.gltf[res].gltf; await get(b.url, path.join(d, n + '.gltf')); for (const [p, f] of Object.entries(b.include)) { if (p.includes('..')) continue; await get(f.url, path.join(d, p)); } }
  console.log('ok', n); } catch (e) { console.log('FAIL', it, e.message); }
