// Offline baker (not part of the app). Renders heavy shaders once on this PC; the scene ships only the resulting pictures.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import zlib from 'node:zlib'; import { pathToFileURL } from 'node:url';
export const ROOT = path.resolve(import.meta.dirname, '../../../..');
const src = fs.readFileSync(path.join(ROOT, 'src/core/glsl.js'), 'utf8'); export const GLSL = src.slice(src.indexOf('`') + 1, src.indexOf('`;'));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export async function chrome(fn, { angle = 'gl', html = '<!doctype html><body></body>', files = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calmbake-')); let b;
  try {
    fs.writeFileSync(path.join(dir, 'i.html'), html); for (const k in files) fs.writeFileSync(path.join(dir, k), files[k]);
    b = await puppeteer.launch({ executablePath: CHROME, headless: true, pipe: true, userDataDir: path.join(dir, 'p'), protocolTimeout: 900000, args: ['--use-angle=' + angle, '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--disable-gpu-watchdog', '--disable-gpu-compositing', '--no-first-run', '--mute-audio'] });
    const page = await b.newPage(); page.on('console', m => { const t = m.text(); if (!/GPU stall|GL_CLOSE_PATH/.test(t)) console.log('[page]', t.slice(0, 3000)); }); page.on('pageerror', e => console.log('[pageerror]', e.message));
    await page.goto(pathToFileURL(path.join(dir, 'i.html')).href); return await fn(page, dir);
  } finally { try { await b?.close(); } catch { } fs.rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); }
}
export function demRaw(name, nx, nz, q = .5, base = -30) { // -> Float32 height
  const raw = zlib.inflateRawSync(fs.readFileSync(name)), n = nx * nz, v = new Int32Array(n), h = new Float32Array(n);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const z = raw[k] | raw[k + n] << 8, r = z & 1 ? -(z + 1) / 2 : z / 2; v[k] = r + (i ? v[k - 1] : 0) + (j ? v[k - nx] : 0) - (i && j ? v[k - nx - 1] : 0); h[k] = v[k] * q + base; }
  return h;
}
export function demTex(h, nx, nz, cell) { // RGBA32F: height, 0, slope, convexity
  const R = 6, n = nx * nz, blur = new Float32Array(n), tmp = new Float32Array(n), o = new Float32Array(n * 4), c = (v, m) => v < 0 ? 0 : v > m ? m : v;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let d = -R; d <= R; d += 2) s += h[j * nx + c(i + d, nx - 1)]; tmp[j * nx + i] = s / 7; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let s = 0; for (let d = -R; d <= R; d += 2) s += tmp[c(j + d, nz - 1) * nx + i]; blur[j * nx + i] = s / 7; }
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const gx = h[j * nx + c(i + 1, nx - 1)] - h[j * nx + c(i - 1, nx - 1)], gz = h[c(j + 1, nz - 1) * nx + i] - h[c(j - 1, nz - 1) * nx + i]; o[k * 4] = h[k]; o[k * 4 + 2] = Math.hypot(gx, gz) / (2 * cell); o[k * 4 + 3] = (h[k] - blur[k]) / cell; }
  return { w: nx, h: nz, data: o };
}
// jobs: [{out, w, h, spp, region:[x0,y0,x1,y1] in 0..1, count, uniforms}] ; textures: {name:{w,h,data Float32 RGBA, repeat}}. Fragment sees vUv, uSmp, rnd().
export async function bake({ frag, count = 1, textures = {}, jobs, tile = 96, angle }) {
  const files = {}; for (const k in textures) files[k + '.f32'] = Buffer.from(textures[k].data.buffer, textures[k].data.byteOffset, textures[k].data.byteLength);
  const meta = Object.fromEntries(Object.entries(textures).map(([k, t]) => [k, { w: t.w, h: t.h, repeat: !!t.repeat }]));
  await chrome(async page => {
    const err = await page.evaluate(async ({ frag, count, meta, GLSL }) => {
      const c = document.createElement('canvas'), gl = window.gl = c.getContext('webgl2'); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { const l = gl.getShaderInfoLog(o); const m = l.match(/0:(\d+)/); throw l + '\n' + (m ? s.split('\n')[m[1] - 1].slice(0, 600) : ''); } return o; };
      const outs = Array.from({ length: count }, (_, i) => `layout(location=${i}) out vec4 o${i};`).join('\n');
      const F = `#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\nin vec2 vUv0; uniform vec2 uRes; uniform float uSmp; vec2 vUv; float _s;\n${outs}\n${GLSL}\nfloat rnd(){ _s=fract(_s+.61803398875); return fract(_s+hash31(vec3(gl_FragCoord.xy*.7317,_s*61.7+uSmp*3.13))); }\n${frag}\nvoid main(){ _s=hash31(vec3(gl_FragCoord.xy,uSmp+.5)); vUv=vUv0+(vec2(rnd(),rnd())-.5)*1.15/uRes; bakeMain(); }`;
      const p = window.prog = gl.createProgram(); try { gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; out vec2 vUv0; uniform vec4 uR; void main(){ vUv0=mix(uR.xy,uR.zw,a*.5+.5); gl_Position=vec4(a,0,1); }')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, F)); } catch (e) { return String(e); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return gl.getProgramInfoLog(p); gl.useProgram(p); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const L = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L, 2, gl.FLOAT, false, 0, 0);
      let u = 0; for (const k in meta) { const d = new Float32Array(await (await fetch(k + '.f32')).arrayBuffer()); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, meta[k].w, meta[k].h, 0, gl.RGBA, gl.FLOAT, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const W = meta[k].repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, W); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, W); gl.uniform1i(gl.getUniformLocation(p, k), u++); } window.units = u; return null;
    }, { frag, count, meta, GLSL });
    if (err) throw new Error('shader: ' + err);
    for (const j of jobs) {
      const t0 = Date.now(), [x0, y0, x1, y1] = j.region || [0, 0, 1, 1];
      const n = await page.evaluate(async ({ j, count, tile, R }) => {
        const gl = window.gl, p = window.prog, T = []; const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.activeTexture(gl.TEXTURE0 + window.units);
        for (let i = 0; i < count; i++) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, j.w, j.h); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); T.push(t); } gl.drawBuffers(T.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.viewport(0, 0, j.w, j.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        const U = n => gl.getUniformLocation(p, n); gl.uniform4f(U('uR'), ...R); gl.uniform2f(U('uRes'), j.w / (R[2] - R[0]), j.h / (R[3] - R[1])); for (const k in j.uniforms || {}) { const v = j.uniforms[k]; if (Array.isArray(v)) gl['uniform' + v.length + 'f'](U(k), ...v); else gl.uniform1f(U(k), v); }
        let nd = 0; const mc = new MessageChannel(), tick = () => new Promise(r => { mc.port1.onmessage = r; mc.port2.postMessage(0); }); const sync = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await tick(); gl.deleteSync(f); }; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
        for (let s = 0; s < j.spp; s++) { gl.uniform1f(U('uSmp'), s % 977); for (let y = 0; y < j.h; y += tile) { for (let x = 0; x < j.w; x += tile) { gl.scissor(x, y, tile, tile); gl.drawArrays(gl.TRIANGLES, 0, 3); if (++nd % 4 === 0) await sync(); } } await sync(); if (gl.isContextLost()) return 'lost'; }
        gl.disable(gl.SCISSOR_TEST); window.res = T.map((_, i) => { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); const d = new Float32Array(j.w * j.h * 4); gl.readPixels(0, 0, j.w, j.h, gl.RGBA, gl.FLOAT, d); for (let k = 0; k < d.length; k++) d[k] /= j.spp; return new Uint8Array(d.buffer); }); T.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(fb); return gl.getError();
      }, { j, count, tile, R: [x0, y0, x1, y1] });
      if (n) throw new Error('GL ' + n);
      for (let i = 0; i < count; i++) { const parts = []; const total = j.w * j.h * 16, C = 12582912; for (let o = 0; o < total; o += C) parts.push(Buffer.from(await page.evaluate((i, o, C) => { const b = window.res[i].subarray(o, o + C); if (b.toBase64) return b.toBase64(); let s = ''; for (let k = 0; k < b.length; k += 32766) s += btoa(String.fromCharCode.apply(null, b.subarray(k, k + 32766))); return s; }, i, o, C), 'base64')); fs.writeFileSync(j.out + (count > 1 ? '.' + i : '') + '.f32', Buffer.concat(parts)); } // rows bottom to top
      console.log(`${path.basename(j.out)} ${j.w}x${j.h} spp ${j.spp}: ${Date.now() - t0} ms`);
    }
  }, { angle, files });
}
