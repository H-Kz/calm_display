import { withPage, args, run } from './lib/page.mjs'; import fs from 'node:fs';
const a = args(), id = a._[0]; if (!id) { console.log('usage: node tools/audio.mjs <id> [--level .5] [--dur 20] [--rare kind] [--wav out.wav]'); process.exit(2); }
run(() => withPage({ ids: [id], boot: { manual: true, tier: 'low' } }, async page => {
  const r = await page.evaluate(o => window.__calm.audioTest(o), { id, level: +(a.level ?? .5), dur: +(a.dur || 20), rare: a.rare, pcm: !!a.wav });
  console.log(`RMS ${r.rms} dBFS (aim -30..-22 at level .5)   peak ${r.peak} dBFS (< -8)   half-second loudness ${r.quietestHalfSecond}..${r.loudestHalfSecond}\nnodes: start ${r.nodesStart}, max ${r.nodesMax}, end ${r.nodesEnd}, after stop ${r.nodesAfterStop}`);
  if (a.wav) { const pcm = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); fs.writeFileSync(a.wav, Buffer.concat([h, pcm])); console.log(a.wav); }
  const l = await page.evaluate(async id => { const c = window.__calm, w = ms => new Promise(r => setTimeout(r, ms)); await c.unlock(); await c.show(id); await w(2500); const run = c.info().audio; c.engine.audio.stop(); await w(1600); return [run, c.info().audio]; }, id);
  console.log(`live: running ${JSON.stringify(l[0])}\n      stopped ${JSON.stringify(l[1])}`); if (l[1].nodes || r.nodesAfterStop) { console.log('LEAK'); process.exitCode = 1; } if (r.peak >= -8) { console.log('PEAK TOO HIGH'); process.exitCode = 1; }
}));
