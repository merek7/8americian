// node essais/robot.mjs [secondes] : un robot joue vite et mal, quitte, revient, tourne l'écran. Une manche qui n'avance plus = échec.
// 3D=1 avec la scène, sinon la manche seule. Le site doit tourner sur http://localhost:9024.
import puppeteer from 'puppeteer-core';
const duree = +(process.argv[2] ?? 45), avec3d = process.env['3D'];
const nav = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: avec3d ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--disable-gpu', '--disable-3d-apis'] });
const p = await nav.newPage(), tailles = [[360, 640], [640, 360], [1366, 650], [844, 390], [320, 568], [2560, 1300]]; const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/WebGL/.test(m.text()) && erreurs.push(m.text().slice(0, 200)));
await p.evaluateOnNewDocument((k) => { const s = window.setTimeout.bind(window); window.setTimeout = (f, ms = 0, ...a) => s(f, ms / k, ...a); }, avec3d ? 6 : 40);
await p.setViewport({ width: 390, height: 844 }); await p.goto('http://localhost:9024/#partie');
const compte = { gestes: 0, manches: 0, sorties: 0, main: 0, caches: [] }; let vu = '', depuis = Date.now();
const hasard = (n) => Math.floor(Math.random() * n), fin = Date.now() + duree * 1000;
while (Date.now() < fin && erreurs.length < 5) try {
  const e = await p.evaluate(() => { const m = __partie.etat(), b = document.querySelector('.bilan'); return { cle: m && [m.tour, m.pioche.length, m.tas.length, m.gagnant, m.mains.map((x) => x.length)].join(), attend: __partie.attend(), bilan: !b.hidden, main: m?.mains[0].length, ouvert: !document.querySelector('#partie').hidden }; });
  if (e.cle !== vu || e.attend || e.bilan) { vu = e.cle; depuis = Date.now(); } else if (Date.now() - depuis > 9000) { erreurs.push('BLOQUÉ ' + JSON.stringify(e)); break; }
  if (!e.ouvert) { await p.evaluate(() => { location.hash = '#partie'; }); continue; }
  if (hasard(40) === 0) { compte.sorties++; await p.evaluate((k) => (k ? document.querySelector('.quitter').click() : history.back()), hasard(2)); await new Promise((r) => setTimeout(r, 30)); if (!/localhost/.test(p.url())) await p.goto('http://localhost:9024/#partie'); continue; }
  if (hasard(60) === 0) { const [width, height] = tailles[hasard(tailles.length)]; await p.setViewport({ width, height }); }
  if (e.bilan) { compte.manches++; await p.evaluate((k) => document.querySelector(k ? '.rejouer' : '.autre').click(), hasard(3)); continue; }
  if (!e.attend) { await new Promise((r) => setTimeout(r, 8)); continue; }
  compte.gestes++; compte.main = Math.max(compte.main, e.main);
  // Les boutons utiles doivent être dans l'écran.
  if (compte.gestes % 9 === 0) { const h = await p.evaluate(() => [...document.querySelectorAll('.piocher, .crier, .dessus, .etat, .mienne button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.left < -12 || r.right > innerWidth + 12 || r.top < 0 || r.top > innerHeight - 30); }).map((b) => `${b.className || b.tagName} ${innerWidth}x${innerHeight} main ${__partie.etat().mains[0].length}`)); if (h.length) compte.caches.push(h[0]); }
  await p.evaluate((k) => { const l = [...document.querySelectorAll('.mienne button')], c = document.querySelector('.choix'); if (k === 0) document.querySelector('.crier:not([hidden])')?.click(); if (k === 1) document.querySelector('.stop:not([hidden])')?.click(); if (k < 7) l[Math.floor(Math.random() * l.length)]?.click(); if (k > 6) { const b = document.querySelector('.piocher'); b.click(); b.click(); } if (!c.hidden) c.children[Math.floor(Math.random() * 4)].click(); }, hasard(9));
} catch (e) { if (!/navigation|destroyed|detached/.test(e.message)) throw e; await new Promise((r) => setTimeout(r, 300)); if (!/localhost/.test(p.url())) await p.goto('http://localhost:9024/#partie'); }      // le bouton Retour a quitté la page
compte.caches = [...new Set(compte.caches)].slice(0, 6); console.log(JSON.stringify({ avec3d: !!avec3d, ...compte, erreurs })); await nav.close(); process.exit(erreurs.length || compte.caches.length ? 1 : 0);
