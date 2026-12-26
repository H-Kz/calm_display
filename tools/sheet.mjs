// node tools/sheet.mjs out.png a.webp b.webp ... : contact sheet, 2 columns, 960x540 cells
import sharp from 'sharp';
const [out,...f]=process.argv.slice(2);
const c=await Promise.all(f.map(async(p,k)=>({input:await sharp(p).resize(960,540).png().toBuffer(),left:(k%2)*960,top:(k>>1)*540})));
await sharp({create:{width:1920,height:Math.ceil(f.length/2)*540,channels:3,background:'#000'}}).composite(c).png().toFile(out);
