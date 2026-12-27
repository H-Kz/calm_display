// loudness of the touch sounds: a finger stroking for 3 s at full strength, next to the same scene untouched
import { open, done } from './lib.mjs';
done(async () => { let bad = 0; await open({ boot: { manual: true, tier: 'low' } }, async p => { for (const id of await p.evaluate(() => __calm.scenes.filter(s => s.touch).map(s => s.id))) {
  const [a, b] = await p.evaluate(async id => [await __calm.audioTest({ id, dur: 9 }), await __calm.audioTest({ id, dur: 9, touch: true })], id); const ok = b.peak < -3 && b.loudestHalfSecond - a.loudestHalfSecond < 14; bad += !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id.padEnd(16)} loudest half second ${a.loudestHalfSecond} -> ${b.loudestHalfSecond}, peak ${a.peak} -> ${b.peak}`); } }); console.log(bad + ' failed'); });
