// La page elle-même : légère, elle marche tout de suite. La 3D arrive après, dans son propre fichier.
import { peindrePage } from './couleur.js';
import { brancher, placer, basse, lancer } from './partie.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const racine = document.documentElement;

// Où l'on en est dans la page, avec ou sans 3D.
const fil = new IntersectionObserver((vus) => { for (const v of vus) {
  const lien = $(`.fil a[href="#${v.target.id}"]`);
  if (v.isIntersecting) { $$('.fil a').forEach((a) => (a === lien ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); $$('.fil div').forEach((d) => d.classList.toggle('ici', d === lien.parentNode)); } else if (lien.hasAttribute('aria-current')) { lien.removeAttribute('aria-current'); lien.parentNode.classList.remove('ici'); }
} }, { rootMargin: '-50% 0px -50% 0px' });
$$('.regles article, .route article').forEach((a) => fil.observe(a));
racine.dataset.appareil = /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'iphone' : 'ordinateur';

const decor = {};
for (const b of $$('.main-huit button')) b.addEventListener('click', () => (decor.demander ?? peindrePage)(b.dataset.couleur));
lancer();
const sans3d = (e) => { console.warn('3D indisponible', e); racine.classList.add('sans-3d'); };
// « Voici pourquoi » ouvre l'explication, au lieu de mener à une ligne fermée.
addEventListener('click', (e) => { if (e.target.closest('a[href="#avertissement"]')) $('#avertissement').open = true; });
// Qui économise ses données garde l'image fixe : la manche marche pareil, un mégaoctet de moins.
if (navigator.connection?.saveData) sans3d('économiseur de données');
else import(new URL($('#fond').href)).then((f) => f.lancerFond({ decor, brancher, placer, basse, sans3d })).catch(sans3d);
