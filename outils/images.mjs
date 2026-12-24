// Image de partage et image de repli, prises sur le site lui-même : node outils/images.mjs
import puppeteer from 'puppeteer-core'; import sharp from 'sharp';
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [f, w, h, titre] of [['partage.jpg', 1200, 630, true], ['table.webp', 1920, 1080, false]]) {
  const p = await nav.newPage(); await p.setViewport({ width: w, height: h }); await p.goto('http://localhost:9024/');
  await p.waitForFunction(() => window.__site?.etat().routePrete); await p.addStyleTag({ content: '.barre, main, .fin { visibility: hidden }' });
  if (!titre) await p.evaluate(() => { __site.table.titreLarge.visible = false; }); await new Promise((r) => setTimeout(r, 1200));
  const i = sharp(await p.screenshot()); await (f.endsWith('jpg') ? i.jpeg({ quality: 86 }) : i.webp({ quality: 80 })).toFile('public/images/' + f); await p.close();
}
await nav.close();
