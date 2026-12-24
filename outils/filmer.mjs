// Film de l'ouverture : node outils/filmer.mjs <dossier> [largeur hauteur]  → 12 vues horodatées
import puppeteer from 'puppeteer-core'; import sharp from 'sharp';
const [d, w = 1600, h = 900] = process.argv.slice(2).map((x, i) => (i ? +x : x));
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await nav.newPage(); await p.setViewport({ width: w, height: h, isMobile: w < 600, hasTouch: w < 600 }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
const c = await p.createCDPSession(), vues = []; c.on('Page.screencastFrame', (f) => { vues.push([f.metadata.timestamp, f.data]); c.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
await c.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 800, maxHeight: 800 }); const t = Date.now() / 1000;
await p.goto(process.env.URL ?? 'http://localhost:9024/'); await p.waitForFunction(() => document.documentElement.classList.contains('vivant')); const pret = Date.now() / 1000 - t; await new Promise((r) => setTimeout(r, 2300)); await c.send('Page.stopScreencast');
const cibles = [0.45, pret - 0.15, ...[0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.1, 1.3, 1.6, 2.1].map((x) => pret + x)], choix = cibles.map((x) => vues.reduce((a, b) => (Math.abs(b[0] - t - x) < Math.abs(a[0] - t - x) ? b : a)));
const im = await Promise.all(choix.map((v) => sharp(Buffer.from(v[1], 'base64')).resize(w < 600 ? 260 : 533).toBuffer({ resolveWithObject: true }))), W = im[0].info.width, H = im[0].info.height, n = w < 600 ? 6 : 3;
await sharp({ create: { width: W * n, height: H * Math.ceil(12 / n), channels: 3, background: '#000' } }).composite(im.map((x, i) => ({ input: x.data, left: (i % n) * W, top: Math.floor(i / n) * H }))).png().toFile(`${d}/film_${w}.png`);
console.log('prêt', pret.toFixed(2), 's ;', vues.length, 'images ; erreurs', err); await nav.close();
