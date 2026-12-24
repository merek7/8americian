// Fluidité d'un défilement complet en 12 s, puis d'un 8 posé : INTEL=1 node outils/defiler.mjs [largeur hauteur]
import puppeteer from 'puppeteer-core';
setTimeout(() => { console.log('trop long'); process.exit(1); }, 45000);
const [w = 1920, h = 1000] = process.argv.slice(2).map(Number);
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', ...(process.env.INTEL ? ['--force_low_power_gpu'] : [])] });
const p = await nav.newPage(); await p.setViewport({ width: w, height: h }); await p.goto(process.env.URL ?? 'http://localhost:9024/'); await p.waitForFunction(() => window.__site?.etat().pret, { timeout: 20000 }); await p.evaluate(() => scrollTo(0, 400)); await p.waitForFunction(() => __site.etat().routePrete, { timeout: 20000 });
const r = await p.evaluate(async () => {
  document.documentElement.style.scrollBehavior = 'auto'; const fin = document.querySelector('#jeu').offsetTop, ts = [], ou = [], g = document.querySelector('#scene').getContext('webgl2'), px = new Uint8Array(4), carte = g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL).slice(0, 40);
  const suivre = (ms, f) => new Promise((ok) => { const t0 = performance.now(); let a = t0; const b = () => { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); /* attend la carte graphique : sans cela on ne mesure que le processeur */ const t = performance.now(); ts.push(t - a); ou.push(Math.round(scrollY / innerHeight * 10) / 10); a = t; f?.((t - t0) / ms); t - t0 < ms ? requestAnimationFrame(b) : ok(); }; requestAnimationFrame(b); });
  await suivre(12000, (k) => scrollTo(0, Math.min(1, k) * fin)); const n = ts.length; scrollTo(0, 0); await new Promise((r) => setTimeout(r, 700));
  document.querySelector('[data-couleur=trefle]:not(html)').click(); await suivre(2200);
  const bilan = (l) => { const s = [...l].sort((x, y) => x - y); return { images_s: Math.round(1000 * l.length / l.reduce((x, y) => x + y)), p95: Math.round(s[Math.floor(s.length * 0.95)]), pire: Math.round(s.at(-1)) }; };
  return { carte, defilement: bilan(ts.slice(2, n)), vague: bilan(ts.slice(n + 2)), accrocs: ts.map((t, i) => [Math.round(t), ou[i]]).filter((x) => x[0] > 60), points: __site.etat().points };
});
console.log(JSON.stringify(r)); await Promise.race([nav.close(), new Promise((r) => setTimeout(r, 3000))]); process.exit(0);
