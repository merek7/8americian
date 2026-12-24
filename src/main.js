import * as THREE from 'three';
import { Planche, COULEURS } from './encre.js';
import { ENSEIGNES, face } from './cartes.js';
import { Table, Route, TAPIS } from './scenes.js';
import { brancher, placer, lancer } from './partie.js';

const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const doigt = matchMedia('(pointer: coarse)').matches;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const racine = document.documentElement;
const NOMS = { pique: 'pique', coeur: 'cœur', carreau: 'carreau', trefle: 'trèfle' };

for (const e of $$('[data-signe]')) e.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="${ENSEIGNES[e.dataset.signe]}"/></svg>` + e.innerHTML;

const doux = (t) => t * t * (3 - 2 * t);

let couleur = 'coeur';
function peindrePage(nom) {
  racine.dataset.couleur = nom;
  $('meta[name=theme-color]').content = COULEURS[nom].ciel;
  for (const b of $$('.main-huit button')) b.setAttribute('aria-pressed', String(b.dataset.couleur === nom));
  $('#annonce').textContent = `Couleur demandée : ${NOMS[nom]}`;
}

// ── Les plans : ce que la caméra montre à chaque étape. l/h = largeur et hauteur à faire tenir, en mètres.
const plan = (cx, cy, cz, az, el, l, h, ox = 0, oy = 0) => ({ cx, cy, cz, az, el, l, h, ox, oy });
const PLANS = {
  accueil: [plan(0, 0.80, -0.3, 0, 12, 3.6, 1.9, 0, -0.055), plan(0, 0.98, -0.3, 0, 12, 1.98, 2.2, 0, -0.165)],
  base: [plan(0, 0.45, -0.25, -10, 34, 2.1, 1.5, 0.19)],
  huit: [plan(0.04, TAPIS, 0.02, 8, 56, 0.72, 0.5, 0.19)],
  feu: [plan(-0.12, 0.62, -0.5, 6, 15, 2.0, 1.2, 0.19)],
  sept: [plan(0.04, TAPIS, 0.02, -14, 50, 0.95, 0.62, 0.19)],
  dix: [plan(-0.02, TAPIS, 0, 0, 64, 1.25, 0.86, 0.19)],
  valet: [plan(0, 0.62, -0.5, -20, 18, 2.0, 1.15, 0.19)],
  joker: [plan(0.05, 0.62, -0.5, 14, 16, 2.0, 1.2, 0.19)],
  annonce: [plan(0.30, 0.68, -0.6, -16, 11, 1.35, 0.84, 0.20)],
  ensemble: [plan(0, 0.55, -0.1, 36, 17, 2.7, 1.5, -0.19)],
  jeu: [plan(0, 0.60, -0.2, 0, 17, 2.4, 2.35, 0, -0.21), plan(0, 0.60, -0.2, 0, 17, 1.98, 2.0, 0, -0.17)],
};
// La manche d'essai : la table devant soi, de la place en bas pour sa main.
const PARTIE = [plan(0, 0.56, -0.30, 0, 27, 2.35, 1.72, 0, -0.12), plan(0, 0.54, -0.30, 0, 30, 1.84, 1.9, 0, -0.13)];
const TETES = [0.82, 0.90, 0.96, 0.90];      // hauteur des noms : au-dessus du bandeau, de la casquette, de la couronne, du chapeau
const etapes = $$('[data-plan]').map((el) => ({ el, nom: el.dataset.plan, ville: el.dataset.ville === undefined ? -1 : +el.dataset.ville }));

// Les cartes que les règles vont poser : dessinées d'avance.
const DISTRIBUEES = [['8', 'pique'], ['8', 'coeur'], ['8', 'trefle'], ['8', 'carreau'], ['9', 'carreau'], ['9', 'coeur'], ['2', 'pique'], ['7', 'trefle'], ['4', 'trefle'], ['10', 'trefle'], ['V', 'coeur'], ['6', 'coeur'], ['★', 'coeur']];
const jeu = {}; let vuPlan = -1;
function lancerFond() {
  const toile = $('#scene');
  const planche = new Planche(toile);
  const camT = new THREE.PerspectiveCamera(30, 1, 0.05, 80), camR = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const table = new Table(), route = new Route();
  let L = 1, H = 1, haut = false, budget = doigt ? 0.75e6 : 1.7e6, pret = false, routePrete = false, encours = null, bouge = 0;

  const tailler = () => {
    L = innerWidth; H = toile.clientHeight || innerHeight; haut = L / H < 0.85;
    planche.tailler(L, H, Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(budget / (L * H))));
    for (const c of [camT, camR]) { c.aspect = L / H; c.updateProjectionMatrix(); }
    if (table.titreLarge) { table.titreLarge.visible = !haut; table.titreHaut.visible = haut; }
  };
  const viser = (cam, p) => {
    const t = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), d = Math.max(p.h / t, p.l / (t * cam.aspect));
    const a = THREE.MathUtils.degToRad(p.az), e = THREE.MathUtils.degToRad(p.el);
    cam.position.set(p.cx + Math.sin(a) * Math.cos(e) * d, p.cy + Math.sin(e) * d, p.cz + Math.cos(a) * Math.cos(e) * d);
    cam.lookAt(p.cx, p.cy, p.cz);
    cam.setViewOffset(L, H, -p.ox * L, -p.oy * H, L, H); cam.updateMatrixWorld();
  };
  const planDe = (e) => {
    if (e.ville >= 0) {
      const v = route.lieu(e.ville), g = e.ville % 2 ? 1 : -1;
      return haut ? plan(v.x + 0.18, v.y + 0.36, v.z, 10 * g, 20, 1.5, 1.7, 0, -0.17) : plan(v.x, v.y + 0.40, v.z, 16 * g, 19, 2.6, 1.45, 0.17 * -g, 0);
    }
    const [p, m] = PLANS[e.nom];
    if (!haut) return p;
    if (m) return m;
    return { ...p, l: p.l * 0.62, h: p.h * 1.5, ox: 0, oy: -0.2 };
  };
  const meler = (a, b, k) => Object.fromEntries(Object.keys(a).map((c) => [c, a[c] + (b[c] - a[c]) * k]));

  // ── Ce qui se passe sur la table à chaque règle.
  let minuteries = [], souhait = null, enPartie = false, pp = 0;
  const plusTard = (ms, f) => minuteries.push(setTimeout(f, ms));
  const REGLES = {
    base: () => { table.jouer('9', 'carreau'); plusTard(900, () => { table.jouer('9', 'coeur', false, 1); table.gens[1].geste('table-poser', 'malin'); }); },
    huit: () => table.jouer('8', couleur),
    feu: () => { table.jouer('2', 'pique'); plusTard(520, () => table.feu(1)); },
    sept: () => { table.jouer('7', 'trefle'); plusTard(650, () => table.jouer('4', 'trefle')); },
    dix: () => { table.sens.visible = true; table.tour = 1; plusTard(500, () => table.jouer('10', 'trefle')); plusTard(1000, () => { table.tour = -1; }); },
    valet: () => { table.jouer('V', 'coeur'); plusTard(500, () => table.gens[1].geste('table-non', 'colere')); plusTard(1300, () => { table.gens[2].geste('table-poser', 'malin'); table.jouer('6', 'coeur', false, 2); }); },
    joker: () => { table.feu(1); plusTard(1400, () => { table.gens[1].geste('table-poser', 'malin'); table.jouer('★', 'coeur', false, 1); }); plusTard(2000, () => table.feu(2)); },
    annonce: () => { table.gens[2].geste('table-joie', 'joie', 3); },
    ensemble: () => { table.gens.forEach((p, i) => plusTard(i * 260, () => p.geste(i % 2 ? 'table-joie' : 'table-reflechir', i % 2 ? 'joie' : 'malin', 3))); },
    jeu: () => table.gens.forEach((p, i) => plusTard(i * 140, () => p.geste('table-joie', 'joie', 3))),
  };
  const entrer = (i) => {
    if (i === vuPlan) return;
    vuPlan = i; minuteries.forEach(clearTimeout); minuteries = []; table.feu(-1); table.sens.visible = false;
    REGLES[etapes[i].nom]?.();
    if (etapes[i].ville >= 0 && routePrete) route.gens[etapes[i].ville].geste('victoire', 'malin', 2.5);
  };

  // ── Le coup de pinceau : il part toujours de la carte posée.
  const vide = new THREE.Scene();
  const centrer = () => { const c = new THREE.Vector3(0.09, TAPIS, 0.05).project(camT); planche.u.uCentre.value.set(c.x * 0.5 + 0.5, c.y * 0.5 + 0.5); };
  jeu.demander = async (nom) => {
    if (encours) { souhait = nom; return; }      // le dernier 8 posé gagne, dès que la vague en cours est finie
    table.gens.forEach((p, i) => i !== 1 && p.geste(['table-oui', '', 'table-joie', 'table-reflechir'][i], ['joie', '', 'joie', 'doute'][i]));
    encours = { attente: true };
    await table.jouer('8', nom, calme);
    centrer();
    encours = { ancienne: couleur, t: calme ? 1 : 0 }; couleur = nom; peindrePage(nom);
  };
  const oublier = () => { minuteries.forEach(clearTimeout); minuteries = []; table.feu(-1); table.sens.visible = false; souhait = null; };
  const monde = {
    ouvrir() { enPartie = true; oublier(); table.grossir(1.75); },
    fermer() { enPartie = false; vuPlan = -1; oublier(); table.grossir(1); table.gens.forEach((p, i) => p.tenir([5, 4, 5, 3][i])); },
    neuve(v, e, sens) { oublier(); table.vider(); table.jouer(v, e, true); table.tour = -sens; },
    poser: (v, e, d) => table.jouer(v, e, calme, d, v === '★'),
    geste: (i, nom, humeur) => table.gens[i].geste(nom, humeur, 1.6),
    main: (i, n) => table.gens[i - 1].tenir(Math.min(n, 12)),
    feu: (i) => table.feu(i),
    sens(s) { table.sens.visible = true; table.tour = -s; plusTard(1700, () => { table.sens.visible = false; }); },
    couleur(nom) {
      if (nom === couleur) return;
      if (encours) { souhait = nom; return; }
      centrer(); encours = { ancienne: couleur, t: calme ? 1 : 0 }; couleur = nom; peindrePage(nom);
    },
  };
  jeu.pret = () => pret;

  const souris = new THREE.Vector2(0, 0), rayon = new THREE.Raycaster();
  addEventListener('pointermove', (e) => souris.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), { passive: true });

  let lisse = null, avant = performance.now(), images = 0, somme = 0, hauteur = -1; const finie = $('.fin'), images3 = $('.vrai');
  const couverte = () => { if (finie.getBoundingClientRect().top < 0) return true; const r = images3.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; };
  // À l'ouverture, le titre sort du sol et dépasse un peu avant de se poser.
  const lever = () => { if (!encours?.ouverture) return 1; const x = THREE.MathUtils.clamp((encours.t - 0.22) / 0.62, 0, 1) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; };
  const marche = (t) => {
    requestAnimationFrame(marche);
    if (!pret || document.hidden) { avant = t; return; }
    // Sur téléphone, trente images par seconde suffisent à des gens assis ; plein régime dès qu'on défile ou qu'une carte vole.
    if (scrollY !== hauteur) { hauteur = scrollY; bouge = t; }
    const vif = t - bouge < 500 || table.vols.length > 0 || !!encours || (pp > 0 && pp < 1);
    if (t - avant < (vif || !doigt ? 12 : 31) || (!enPartie && couverte())) return;
    const dt = Math.min(0.05, (t - avant) / 1000); somme += Math.min((t - avant) / (vif || !doigt ? 20.5 : 50), 2); avant = t;
    // Sur une machine lente, on dessine moins de points plutôt que moins d'images. Un à-coup isolé ne compte que double.
    if (++images === 24) { if (somme > 24 && budget > 0.35e6) { budget *= 0.7; tailler(); } images = somme = 0; }
    const milieu = scrollY + innerHeight / 2;
    let i = 0; while (i < etapes.length - 1 && etapes[i + 1].c <= milieu) i++;
    const a = etapes[i], b = etapes[i + 1];
    let k = b ? THREE.MathUtils.clamp((milieu - a.c) / (b.c - a.c), 0, 1) : 0;
    k = THREE.MathUtils.smoothstep(k, 0.28, 0.78); if (calme) k = Math.round(k);
    if (!enPartie) entrer(k > 0.5 && b ? i + 1 : i);
    const surRoute = (e) => e.ville >= 0;
    const change = b && surRoute(a) !== surRoute(b);
    const ici = a.ville < 0 ? (b?.ville === 0 && k > 0 ? 0 : a.ville) : a.ville + (b && b.ville >= 0 ? k : 0);
    pp = THREE.MathUtils.clamp(pp + (enPartie ? 1 : -1) * (calme ? 1 : dt / 0.9), 0, 1); const jeuK = doux(pp);
    table.dresser((i === 0 ? 1 - k : 0) * lever() * (1 - jeuK));
    table.avancer(calme && lisse && !table.vols.length ? 0.0001 : dt, camT.position);
    rayon.setFromCamera(souris, camT); rayon.ray.at(1.2, table.regard);
    const vueT = { scene: table.scene, camera: camT, couleur }, vueR = { scene: route.scene, camera: camR, couleur };
    let versPlan = change ? null : b ? meler(planDe(a), planDe(b), k) : planDe(a);
    if (change) { viser(surRoute(a) ? camR : camT, planDe(a)); viser(surRoute(b) ? camR : camT, planDe(b)); }
    else viser(surRoute(a) ? camR : camT, versPlan);
    if (pp > 0) {      // la caméra vient s'asseoir à la table, d'où qu'elle parte
      const loin = surRoute(k > 0.5 && b ? b : a), assise = PARTIE[haut ? 1 : 0];
      viser(camT, loin ? assise : meler(versPlan ?? planDe(k > 0.5 && b ? b : a), assise, jeuK));
      if (enPartie) placer(table.gens.map((p, i) => { const q = new THREE.Vector3(p.objet.position.x, TETES[i], p.objet.position.z).project(camT); return [(q.x * 0.5 + 0.5) * L, (0.5 - q.y * 0.5) * H]; }));
      if (loin && pp < 1 && routePrete) { planche.u.uCentre.value.set(0.5, 0.42); planche.dessiner(vueT, vueR, jeuK); return; }
    }
    if (!pp && routePrete && (surRoute(a) || (b && surRoute(b)))) route.avancer(calme ? 0.0001 : dt, Math.max(0, ici), camR.position);
    if (!pp && change && k > 0 && k < 1 && routePrete) {
      planche.u.uCentre.value.set(0.5, 0.42); planche.dessiner(surRoute(b) ? vueR : vueT, surRoute(b) ? vueT : vueR, k); return;
    }
    const vue = (!pp && surRoute(change && k === 1 ? b : a) && routePrete) ? vueR : vueT;
    if (encours && !encours.attente) {
      encours.t = Math.min(1, encours.t + dt / (encours.ouverture ? 1.5 : 1.15));
      if (encours.t < 1) { planche.dessiner(vue, encours.ouverture ? { ...vue, scene: vide } : { ...vue, couleur: encours.ancienne }, 1 - (1 - encours.t) ** 1.8); return; }
      encours = null;
      if (souhait && souhait !== couleur) (enPartie ? monde.couleur : jeu.demander)(souhait);
      souhait = null;
    }
    planche.dessiner(vue, null, 1);
    lisse = true;
  };
  const mesurer = () => { for (const e of etapes) { const r = e.el.getBoundingClientRect(); e.c = r.top + scrollY + Math.min(r.height, innerHeight * 1.2) / 2; } if (etapes[0]) etapes[0].c = innerHeight / 2; };
  const tout = () => { tailler(); mesurer(); };
  new ResizeObserver(mesurer).observe(document.body); addEventListener('resize', tout);
  // La page s'ouvre sur la couleur du ciel. Tout se prépare sans se montrer, puis le coup de pinceau peint la scène :
  // rien n'est remplacé, donc aucune cassure.
  const pause = (ms = 0) => new Promise((f) => setTimeout(f, ms));
  tailler(); const amorce = planche.amorcer();
  document.fonts.load('40px "Dela Gothic One"', '8').then(() => table.charger(pause)).then(async () => {
    for (const [v, e] of DISTRIBUEES) { face(v, e); await pause(); }
    await amorce; tout(); viser(camT, planDe(etapes[0])); table.avancer(0, camT.position); await planche.preparer(table.scene, camT);
    centrer(); encours = { ouverture: true, t: calme ? 1 : 0 };
    planche.dessiner({ scene: table.scene, camera: camT, couleur }, { scene: vide, camera: camT, couleur }, 0);
    pret = true; racine.classList.add('vivant'); setTimeout(() => brancher(monde), calme ? 0 : 700);
    table.gens.forEach((p, i) => setTimeout(() => p.geste(i % 2 ? 'table-joie' : 'table-poser', 'joie', 2.4), 500 + i * 170));
    await pause(2600);
    await route.charger(pause); viser(camR, planDe(etapes.find((e) => e.ville === 0))); await planche.preparer(route.scene, camR); routePrete = true;
  }).catch((e) => { console.error(e); if (!pret) { racine.classList.add('sans-3d'); brancher(null); } });
  requestAnimationFrame(marche);
  window.__site = { table, route, camT, camR, etat: () => ({ pret, routePrete, points: Math.round(planche.a.width * planche.a.height / 1e4) / 100, vuPlan, appels: planche.rendu.info.render }) };
}

// Où l'on en est dans la page, avec ou sans 3D.
const fil = new IntersectionObserver((vus) => { for (const v of vus) {
  const lien = $(`.fil a[href="#${v.target.id}"]`);
  if (v.isIntersecting) { $$('.fil a').forEach((a) => (a === lien ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); $$('.fil div').forEach((d) => d.classList.toggle('ici', d === lien.parentNode)); } else if (lien.hasAttribute('aria-current')) { lien.removeAttribute('aria-current'); lien.parentNode.classList.remove('ici'); }
} }, { rootMargin: '-50% 0px -50% 0px' });
$$('.regles article, .route article').forEach((a) => fil.observe(a));
racine.dataset.appareil = /Android/i.test(navigator.userAgent) ? 'android' : /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'iphone' : 'ordinateur';

for (const b of $$('.main-huit button')) b.addEventListener('click', () => (jeu.pret?.() ? jeu.demander(b.dataset.couleur) : (couleur = b.dataset.couleur, peindrePage(couleur))));
try { lancerFond(); } catch (e) { console.warn('3D indisponible', e); racine.classList.add('sans-3d'); brancher(null); }
lancer();
