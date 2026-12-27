import puppeteer from 'puppeteer-core';
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const launch = (args = []) => puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--hide-scrollbars', '--lang=ja', ...args] });
export async function seed(b, settings, width = 1920, height = 1080, opt = {}) {
  const p = await b.newPage();
  p.errors = [];
  p.on('pageerror', e => { p.errors.push(e.message); console.log('PAGE ERROR', e.message); });
  await p.setViewport({ width, height, hasTouch: !!opt.touch });
  if (opt.media) await p.emulateMediaFeatures(opt.media);
  await p.goto('file:///D:/calm-mode/tools/ui-mock/index.html');
  await wait(600);
  // the opening is tested on its own (opt.opening); every other test starts as a returning visitor
  if (!opt.opening && (settings === null || typeof settings === 'object')) settings = { opened: true, ...settings };
  await p.evaluate(s => { if (s === null) localStorage.removeItem('calm-mode'); else localStorage.setItem('calm-mode', typeof s === 'string' ? s : JSON.stringify(s)); }, settings);
  if (opt.before) await p.evaluateOnNewDocument(opt.before);
  await p.reload(); await wait(700);
  return p;
}
