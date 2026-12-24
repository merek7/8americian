// Joue des manches d'essai dans le navigateur : node outils/partie.mjs <dossier> <largeur>x<hauteur> [manches] [images par manche]
// Joue au mieux, essaie aussi les cartes interdites. URL= pour le site en ligne, SANS3D=1 pour l'essai sans carte graphique.
import puppeteer from 'puppeteer-core'; import { decider, legale } from '../src/regles.js';
const [dossier, taille, manches = 1, photos = 6] = process.argv.slice(2), [w, h] = taille.split('x').map(Number), doigt = w < 900 || h < 500;
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: process.env.SANS3D ? ['--disable-gpu', '--disable-3d-apis'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await nav.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: doigt, hasTouch: doigt });
let erreurs = 0; p.on('pageerror', (e) => { erreurs++; console.log('ERREUR', e.message); }); p.on('console', (m) => m.type() === 'error' && !/WebGL/.test(m.text()) && (erreurs++, console.log('CONSOLE', m.text().slice(0, 300))));
const attendre = (ms) => new Promise((r) => setTimeout(r, ms)), photo = (n) => p.screenshot({ path: `${dossier}/partie_${taille}_${n}.png` });
await p.goto((process.env.URL ?? 'http://localhost:9024/') + '#partie'); let n = 0, refus = 0, coups = 0;
for (let k = 0; k < manches; k++) {
  const debut = Date.now();
  for (;;) {
    await p.waitForFunction(() => __partie.attend() || !document.querySelector('.bilan').hidden, { timeout: 60000 });
    if (await p.$eval('.bilan', (b) => !b.hidden)) break;
    const m = await p.evaluate(() => JSON.parse(JSON.stringify(__partie.etat()))); await attendre(450);
    if (n < photos) await photo(n++);
    // Une carte interdite ne doit rien changer.
    const non = await p.$('.mienne .non'); if (non && refus < 6) { refus++; await non.evaluate((b) => b.click()); await attendre(60); if (!(await p.evaluate(() => __partie.attend()))) { erreurs++; console.log('ERREUR : carte interdite acceptée'); } }
    if (m.mains[0].length === 2) await p.$eval('.crier', (b) => b.getAttribute('aria-pressed') === 'false' && b.click());
    const d = decider({ ...m, jouables: () => m.mains[0].filter((c) => legale(c, m)) });
    coups++; if (process.env.SUIVI) console.log(coups, m.mains.map((x) => x.length).join(" "), Math.round((Date.now() - debut) / 1000));
    if (!d) { await p.click('.piocher'); continue; }
    await p.evaluate((c) => { const L = { 0: '★', 1: 'A', 11: 'V', 12: 'D', 13: 'R' }, S = { coeur: 'cœur', trefle: 'trèfle', carreau: 'carreau', pique: 'pique' }, nom = c.v ? `${{ 1: 'As', 11: 'Valet', 12: 'Dame', 13: 'Roi' }[c.v] ?? c.v} de ${S[c.s]}` : 'Joker'; [...document.querySelectorAll('.mienne button')].find((b) => b.getAttribute('aria-label') === nom).click(); }, d.carte);
    if (await p.$eval('.choix', (c) => !c.hidden)) { if (k === 0) await photo('choix'); await p.click(`[data-enseigne=${d.choix}]`); }
  }
  await attendre(500); if (k === 0) await photo('bilan');
  console.log(`manche ${k + 1} : ${await p.$eval('#t-bilan', (e) => e.textContent)} (${Math.round((Date.now() - debut) / 1000)} s)`);
  if (k < manches - 1) await p.click('.rejouer');
}
await p.keyboard.press('Escape'); await attendre(1300); await photo('retour');
console.log({ coups, refus, erreurs, rangee: await p.$eval('#partie', (e) => e.hidden), adresse: await p.evaluate(() => location.hash) }); await nav.close(); process.exit(erreurs ? 1 : 0);
