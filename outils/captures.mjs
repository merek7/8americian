// node outils/captures.mjs <dossier> <largeur>x<hauteur> <étape,étape…> [couleur]
import puppeteer from 'puppeteer-core';
const [dossier, taille, liste, couleur] = process.argv.slice(2), [w, h] = taille.split('x').map(Number);
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await nav.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 600, hasTouch: w < 600 });
p.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('ERREUR', e.message)); p.on('requestfailed', (r) => console.log('MANQUE', r.url()));
await p.goto(process.env.URL ?? 'http://localhost:9024/', { waitUntil: 'load' });
await p.waitForFunction(() => window.__site?.etat().pret || document.documentElement.classList.contains('sans-3d'), { timeout: 40000 }); await p.evaluate(() => scrollTo(0, 400));
await p.waitForFunction(() => window.__site?.etat().routePrete || document.documentElement.classList.contains('sans-3d'), { timeout: 40000 });
await new Promise((r) => setTimeout(r, 900));
if (couleur) { await p.click(`[data-couleur=${couleur}]`); await new Promise((r) => setTimeout(r, 2400)); }
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
for (const n of liste.split(',')) {
  await p.evaluate((n) => { document.documentElement.style.scrollBehavior = 'auto'; const e = n === 'fin' ? document.querySelector('.fin') : /^[.#]/.test(n) ? document.querySelector(n) : isNaN(n) ? document.querySelector(`[data-plan=${n}]`) : document.querySelector(`[data-ville="${n}"]`); const r = e.getBoundingClientRect(); scrollTo(0, n === 'accueil' ? 0 : r.top + scrollY + Math.min(r.height, innerHeight * 1.2) / 2 - innerHeight / 2); }, n);
  await attendre(1700); await p.screenshot({ path: `${dossier}/${taille}_${couleur ?? ''}${n.replace(/^[.#]/, '')}.png` });
}
console.log(JSON.stringify(await p.evaluate(async () => { let n = 0; const t = performance.now(); await new Promise((f) => { const b = () => (++n < 60 ? requestAnimationFrame(b) : f()); b(); }); return { images_s: Math.round(60000 / (performance.now() - t)), ...window.__site?.etat() }; })));
await nav.close();
