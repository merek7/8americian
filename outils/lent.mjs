// Réseau et processeur d'un petit téléphone : node outils/lent.mjs [kbit/s] [ralentissement] → temps des étapes, poids, focus au clavier, sans JavaScript.
import puppeteer from 'puppeteer-core'; import { gzipSync } from 'node:zlib'; import { createServer } from 'node:http';
const [debit = 780, frein = 4] = process.argv.slice(2).map(Number), D = process.env.IMG;
// Le serveur du poste ne compresse pas : on passe par un relais qui compresse comme en ligne.
const relais = createServer(async (q, r) => { const f = await fetch('http://localhost:9024' + q.url), c = Buffer.from(await f.arrayBuffer()), t = f.headers.get('content-type'); const z = /woff2|webp|jpeg/.test(t) ? c : gzipSync(c, { level: 8 }); r.writeHead(f.status, { 'content-type': t, 'cache-control': 'max-age=300', ...(z !== c && { 'content-encoding': 'gzip' }), 'content-length': z.length }); r.end(z); }).listen(9031);
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ouvrir = async (adresse, lent = true) => { const p = await (await nav.createBrowserContext()).newPage(); await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true }); const c = await p.createCDPSession(); await c.send('Network.enable'); p.octets = 0; c.on('Network.loadingFinished', (e) => { p.octets += e.encodedDataLength; });
  if (lent) { await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: debit * 125, uploadThroughput: 40000 }); await c.send('Emulation.setCPUThrottlingRate', { rate: frein }); }
  p.t0 = Date.now(); await p.goto('http://localhost:9031/' + adresse, { waitUntil: 'commit' }).catch(() => p.goto('http://localhost:9031/' + adresse, { waitUntil: 'domcontentloaded' })); return p; };
const quand = async (p, f) => { await p.waitForFunction(f, { timeout: 60000 }); return ((Date.now() - p.t0) / 1000).toFixed(1); };
let p = await ouvrir(''); const r = {};
r.nom_visible = await quand(p, () => document.querySelector('h1')?.getBoundingClientRect().height > 10 && getComputedStyle(document.querySelector('.phrase')).backgroundColor === 'rgb(255, 255, 255)');
r.bouton_jouer_actif = await quand(p, () => !!window.__partie); r.poids_avant_jeu_ko = Math.round(p.octets / 1024); if (D) await p.screenshot({ path: D + '/lent_avant.png' });
r.scene_prete = await quand(p, () => document.documentElement.classList.contains('vivant')); r.poids_scene_ko = Math.round(p.octets / 1024); await p.close();
p = await ouvrir('#partie'); r.partie_premier_tour = await quand(p, () => window.__partie?.attend()); if (D) await p.screenshot({ path: D + '/lent_partie.png' });
r.partie_scene_arrive = await quand(p, () => document.documentElement.classList.contains('vivant')); await new Promise((f) => setTimeout(f, 2500)); if (D) await p.screenshot({ path: D + '/lent_partie_3d.png' }); await p.close();
console.log(r); await nav.close(); relais.close(); process.exit(0);
