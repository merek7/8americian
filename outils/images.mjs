// Image de partage et image de repli, prises sur le site lui-même : node outils/images.mjs
import puppeteer from 'puppeteer-core'; import sharp from 'sharp';
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [f, w, h, d = 1] of [['partage.jpg', 1200, 630], ['affiche.webp', 1920, 1080], ['affiche-haute.webp', 780, 1688, 2]]) {
  const p = await nav.newPage(); await p.setViewport({ width: w / d, height: h / d, deviceScaleFactor: d }); await p.goto('http://localhost:9024/');
  await p.waitForFunction(() => window.__site?.etat().pret || document.documentElement.classList.contains('sans-3d'), { timeout: 40000 }); await p.evaluate(() => scrollTo(0, 400));
await p.waitForFunction(() => window.__site?.etat().routePrete); await p.addStyleTag({ content: '.barre, main, .fin { visibility: hidden }' + (f === 'partage.jpg' ? 'body::after { content: "Version Togolaise"; position: fixed; left: 50%; bottom: 34px; translate: -50% 0; z-index: 9; background: #000; color: #fff; border-radius: 12px; padding: 14px 26px 17px; font: 44px/1 var(--titre); white-space: nowrap; }' : '') }); await p.evaluate(() => scrollTo(0, 0));
  await new Promise((r) => setTimeout(r, 1200));
  const i = sharp(await p.screenshot()); await (f.endsWith('jpg') ? i.jpeg({ quality: 86 }) : i.webp({ quality: 74 })).toFile('public/images/' + f); await p.close();
}
await nav.close();
