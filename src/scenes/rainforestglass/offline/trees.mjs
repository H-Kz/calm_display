import { offline, ROOT } from './harness.mjs'; import sharp from 'sharp'; import path from 'node:path'; import fs from 'node:fs';
const dl = path.join(ROOT, '.dl/rainforestglass'); fs.mkdirSync(path.join(ROOT, 'assets/rainforestglass'), { recursive: true });
await offline(path.join(ROOT, 'src/scenes/rainforestglass/offline/trees.page.js'), { N: +(process.argv[2] || 64), TH: 1024 }, async (name, px, w, h) => {
  const im = sharp(px, { raw: { width: w, height: h, channels: 4 } }).flip(); if (name !== 'forest') return im.removeAlpha().png().toFile(path.join(dl, name + '.png'));
  const rgb = await im.clone().removeAlpha().raw().toBuffer(), a = await im.clone().extractChannel(3).raw().toBuffer();
  await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).png().toFile(path.join(dl, 'forest-rgb.png')); await sharp(a, { raw: { width: w, height: h, channels: 1 } }).png().toFile(path.join(dl, 'forest-d.png'));
  await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile(path.join(ROOT, 'assets/rainforestglass/forest.webp')); await sharp(a, { raw: { width: w, height: h, channels: 1 } }).webp({ quality: 86, effort: 6 }).toFile(path.join(ROOT, 'assets/rainforestglass/depth.webp'));
  console.log('sizes', fs.statSync(path.join(ROOT, 'assets/rainforestglass/forest.webp')).size >> 10, fs.statSync(path.join(ROOT, 'assets/rainforestglass/depth.webp')).size >> 10);
});
