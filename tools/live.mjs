// node tools/live.mjs file.html outPrefix id1 id2 ... : open the shipped html, tap, choose scenes in the dock, capture with UI and after auto-hide
import puppeteer from 'puppeteer-core';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [f,out,...ids]=process.argv.slice(2);
const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--use-angle=d3d11','--window-size=1920,1080','--mute-audio']});
try{const p=await b.newPage();await p.setViewport({width:1920,height:1080});p.on('console',m=>['error','warn'].includes(m.type())&&console.log(m.type(),m.text().slice(0,200)));p.on('pageerror',e=>console.log('PAGEERROR',e.message));
await p.goto(pathToFileURL(path.resolve(f)).href);await new Promise(r=>setTimeout(r,4000));
for(const id of ids){await p.evaluate(id=>window.__calm.show(id),id);await new Promise(r=>setTimeout(r,5000));await p.screenshot({path:`${out}-${id}.png`});await p.mouse.click(960,400);await new Promise(r=>setTimeout(r,900));await p.screenshot({path:`${out}-${id}-ui.png`});await new Promise(r=>setTimeout(r,6500));}
}finally{await b.close();}
