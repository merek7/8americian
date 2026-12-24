// La manche d'essai : la main, l'annonce et le tour de table, par-dessus la scène.
import { Manche, decider, legale, points, lettre, ENS, JOKER } from './regles.js';
import { ENSEIGNES, teinteDe } from './cartes.js';

const NOMS = ['Toi', 'Tante Rahima', 'Ayité', 'Da Efoua', 'Frère Kossi'];
const EN = { coeur: 'cœur', carreau: 'carreau', trefle: 'trèfle', pique: 'pique' };
const dit = (v) => ({ 1: 'un As', 11: 'un Valet', 12: 'une Dame', 13: 'un Roi' })[v] ?? `un ${v}`;
const nb = (n) => (n > 1 ? `${n} cartes` : '1 carte');
const pause = (ms) => new Promise((f) => setTimeout(f, ms));

const boite = document.querySelector('#partie'), $ = (s) => boite.querySelector(s);
const main = $('.mienne'), etat = $('.etat'), tetes = $('.tetes'), choix = $('.choix'), bilan = $('.bilan');
const bPioche = $('.piocher'), bCarte = $('.crier'), bStop = $('.stop');

const signe = (s) => `<path fill="${teinteDe(s)}" d="${ENSEIGNES[s]}"/>`;
function dessin(c) {
  const v = lettre(c.v), s = c.s ?? 'coeur', bas = s === 'pique' ? 70 : s === 'trefle' ? 72 : 64;
  const milieu = c.v === JOKER ? `<text x="50" y="112" font-size="92" fill="#d5232b" text-anchor="middle">★</text><text x="50" y="136" font-size="17" text-anchor="middle">Joker</text>`
    : `<g transform="translate(11 47) scale(.78)">${signe(s)}<text x="50" y="${bas}" font-size="42" fill="#fff" text-anchor="middle" ${v.length > 1 ? 'textLength="42" lengthAdjust="spacingAndGlyphs"' : ''}>${v}</text></g>`;
  return `<svg viewBox="0 0 100 143" aria-hidden="true"><text x="9" y="31" font-size="29" fill="${teinteDe(s)}" ${v.length > 1 ? 'textLength="31" lengthAdjust="spacingAndGlyphs"' : ''}>${v}</text>${c.s ? `<g transform="translate(9 36) scale(.17)">${signe(s)}</g>` : ''}${milieu}</svg>`;
}
const nommer = (c) => (c.v === JOKER ? 'Joker' : `${dit(c.v).replace(/^une? /, '')} de ${EN[c.s]}`);

let m = null, numero = 0, annonce = false, attente = null, neuves = new Set(), monde = null, avant = null, cotes = [];

for (let i = 1; i < 5; i++) { const t = document.createElement('p'); t.innerHTML = `<b>${NOMS[i]}</b><span></span>`; tetes.append(t); }
const etiquette = (i) => tetes.children[i - 1];
const bulle = (i, texte) => { if (!i) return; const e = etiquette(i); e.lastChild.textContent = texte; e.classList.add('parle'); clearTimeout(e.fin); e.fin = setTimeout(() => { e.classList.remove('parle'); compter(); }, 1500); };
const compter = () => { for (let i = 1; i < 5; i++) { const e = etiquette(i), n = m?.mains[i].length ?? 0; if (!e.classList.contains('parle')) e.lastChild.textContent = nb(n); e.classList.toggle('actif', m?.tour === i && m.gagnant < 0); e.classList.toggle('presque', n === 1); monde?.main(i, n); } };

function attendu() {
  if (m.feu) return `Éteins le feu, ou pioche ${nb(m.feu.file[0])}`;
  if (m.enseigne) return `On demande du ${EN[m.enseigne]}`;
  return `Pose ${m.ref.v === 8 ? '' : `${dit(m.ref.v)}, `}${m.ref.v === 8 ? '' : 'un '}${EN[m.ref.s]}${' ou un 8'}`;
}
const dire = (t, feu = false) => { etat.textContent = t; etat.classList.toggle('feu', feu); };

function dessiner() {
  const amoi = m.tour === 0 && m.gagnant < 0 && attente, mienne = [...m.mains[0]].sort((a, b) => ENS.indexOf(a.s) - ENS.indexOf(b.s) || a.v - b.v);
  const tenait = boite.contains(document.activeElement) && document.activeElement !== $('.quitter');
  const l = Math.min(112, Math.max(66, innerWidth * 0.17, innerHeight * 0.13)) * (innerHeight < 480 ? 0.8 : 1), large = Math.min(innerWidth - 36, 940), parRang = Math.max(2, Math.floor((large - l) / 27) + 1);
  const rangs = mienne.length > parRang ? 2 : 1, par = Math.ceil(mienne.length / rangs);
  main.style.setProperty('--l', l + 'px'); main.replaceChildren();
  for (let r = 0; r < rangs; r++) {
    const rang = document.createElement('div'), lot = mienne.slice(r * par, (r + 1) * par);
    const pas = lot.length > 1 ? Math.min(l * 0.86, (large - l) / (lot.length - 1)) : 0;
    lot.forEach((c, k) => {
      const b = document.createElement('button'), ok = amoi && legale(c, m), x = k - (lot.length - 1) / 2;
      b.type = 'button'; b.innerHTML = dessin(c); b.setAttribute('aria-label', nommer(c) + (amoi && !ok ? ', ne passe pas' : ''));
      b.className = amoi ? (ok ? 'ok' : 'non') : ''; b.style.cssText = `--a:${x * Math.min(3.2, 22 / lot.length)}deg;--b:${Math.abs(x) ** 1.6 * 1.6}px;margin-left:${k ? pas - l : 0}px`;
      if (neuves.has(c)) { b.classList.add('neuve'); b.style.animationDelay = [...neuves].indexOf(c) * 70 + 'ms'; }
      b.addEventListener('click', () => toucher(c, b)); rang.append(b);
    });
    main.append(rang);
  }
  neuves.clear();
  bPioche.disabled = !amoi; bPioche.textContent = m.feu && m.tour === 0 ? `Piocher ${nb(m.feu.file[0])}` : 'Piocher';
  bCarte.hidden = !(amoi && m.mains[0].length === 2); bCarte.setAttribute('aria-pressed', String(annonce)); bCarte.textContent = annonce ? '« Carte ! » est dit' : 'Dire « Carte ! »';
  bStop.hidden = !(amoi && m.paireStop());
  $('.dessus').innerHTML = dessin(m.ref);
  if (amoi) {
    const reste = m.jouables().length, deux = m.mains[0].length === 2 && !annonce;
    dire(m.feu ? `Le feu est sur toi. ${attendu()}.` : !reste ? 'À toi. Rien ne passe, pioche.' : deux ? `Deux cartes : dis « Carte ! » avant de poser. ${attendu()}.` : `À toi. ${attendu()}.`, !!m.feu);
    if (tenait) (main.querySelector('.ok') ?? bPioche).focus({ preventScroll: true });
  }
  compter();
}
const agir = (f) => { const a = attente; if (!a) return; attente = null; choix.hidden = true; a(f); };
function toucher(c, b) {
  if (!attente) return;
  choix.hidden = true;
  if (!legale(c, m)) { b.classList.remove('refus'); void b.offsetWidth; b.classList.add('refus'); dire(`${nommer(c)} ne passe pas. ${attendu()}.`, !!m.feu); return; }
  if (c.v !== 8 || m.mains[0].length === 1) { agir(() => m.poser(c, { annonce, choix: c.s })); return; }
  choix.hidden = false; choix.carte = c; dire('Quelle enseigne demandes-tu ?'); choix.querySelector('button').focus({ preventScroll: true });
}
for (const b of choix.querySelectorAll('button')) b.addEventListener('click', () => { const c = choix.carte; agir(() => m.poser(c, { annonce, choix: b.dataset.enseigne })); });
bPioche.addEventListener('click', () => agir(() => m.piocher()));
bCarte.addEventListener('click', () => { annonce = !annonce; if (annonce) dire(`« Carte ! » ${attendu()}.`); dessiner(); });
bStop.addEventListener('click', () => { const dit = annonce; agir(() => m.stop(dit)); });

/** Montre ce qui vient de se passer, dans l'ordre, et laisse le temps de le lire. */
async function raconter(n) {
  const moi = (i, a, b) => (i ? `${NOMS[i]} ${b}` : `Tu ${a}`), vise = () => (m.tour ? NOMS[m.tour] : 'toi');
  let texte = '', temps = 260;
  for (const e of m.journal.splice(0)) {
    const i = e.qui, g = i - 1;
    if (e.genre === 'pose') { await monde?.poser(lettre(e.carte.v), e.carte.s ?? 'coeur', g); if (n !== numero) return; if (i) monde?.geste(g, 'table-poser', 'malin'); }
    if (e.genre === 'pioche') {
      if (!i) m.mains[0].slice(-e.n).forEach((c) => neuves.add(c));
      bulle(i, `pioche ${nb(e.n)}`);
      if (e.cause === 'feu') { monde?.feu(-1); if (i) monde?.geste(g, 'table-rage', 'colere'); texte = moi(i, `prends ${nb(e.n)}`, `prend ${nb(e.n)}`); temps = 1100; }
      if (e.cause === 'oubli') { if (i) monde?.geste(g, 'table-non', 'surprise'); texte = moi(i, 'as oublié « Carte ! » : quatre cartes', 'a oublié « Carte ! » : quatre cartes'); temps = 1700; }
      if (e.cause === 'sept') { texte = 'On ne finit pas sur un 7 : une carte'; temps = 1500; }
    }
    if (e.genre === 'carte') { bulle(i, '« Carte ! »'); if (i) { texte = `${NOMS[i]} dit « Carte ! »`; temps = 900; } }
    if (e.genre === 'feu') { texte = `${moi(i, 'mets', 'met')} le feu : ${nb(e.n)} pour ${vise()}`; temps = 1300; }
    if (e.genre === 'eteint') { monde?.feu(-1); if (i) monde?.geste(g, 'table-joie', 'joie'); texte = moi(i, 'éteins le feu', 'éteint le feu'); temps = 1000; }
    if (e.genre === 'refile') { monde?.feu(-1); texte = `${moi(i, 'refiles', 'refile')} le feu à ${vise()}`; temps = 1300; }
    if (e.genre === 'huit') { texte = `${moi(i, 'demandes', 'demande')} du ${EN[e.enseigne]}`; temps = 1000; monde?.couleur(e.enseigne); }
    if (e.genre === 'sens') { texte = 'On tourne dans l’autre sens'; temps = 1100; monde?.sens(m.sens); }
    if (e.genre === 'saut') { const s = [1, 2].slice(0, e.n).map((k) => (((i + m.sens * k) % 5) + 5) % 5); for (const x of s) { bulle(x, 'passe son tour'); if (x) monde?.geste(x - 1, 'table-non', 'colere'); } texte = s.length > 1 ? 'Deux tours sautés' : moi(s[0], 'passes ton tour', 'passe son tour'); temps = 1100; }
    if (e.genre === 'rejoue') { texte = moi(i, 'rejoues', 'rejoue'); temps = 600; }
  }
  if (texte) dire(texte);
  dessiner(); if (texte) dire(texte);
  if (m.feu && m.tour && m.gagnant < 0) monde?.feu(m.tour - 1);
  await pause(temps);
}

async function tour() {
  const n = ++numero;
  bilan.hidden = choix.hidden = true; attente = null; annonce = false; neuves.clear();
  m = new Manche(5, 5); m.journal.length = 0;
  monde?.neuve(lettre(m.ref.v), m.ref.s, m.sens); m.mains[0].forEach((c) => neuves.add(c)); if (m.ref.v === 8) monde?.couleur(m.ref.s);
  dessiner(); dire('Cinq cartes chacun. La première personne sans carte gagne.'); if (m.feu && m.tour) monde?.feu(m.tour - 1);
  await pause(1900);
  while (n === numero && m.gagnant < 0) {
    if (m.tour === 0) {
      const coup = await new Promise((f) => { attente = f; annonce = false; dessiner(); });
      if (n !== numero) return;
      coup();
    } else {
      dessiner(); dire(m.feu ? `Le feu est sur ${NOMS[m.tour]}` : `${NOMS[m.tour]} réfléchit`);
      monde?.geste(m.tour - 1, m.feu ? 'table-rage' : 'table-reflechir', m.feu ? 'surprise' : 'doute');
      await pause(420 + Math.random() * 380); if (n !== numero) return;
      const d = decider(m); if (d) m.poser(d.carte, { choix: d.choix, annonce: Math.random() < 0.93 }); else m.piocher();
    }
    await raconter(n);
  }
  if (n === numero) finir();
}
function finir() {
  const g = m.gagnant, titre = g ? `${NOMS[g]} gagne la manche` : 'Tu gagnes la manche !';
  monde?.feu(-1); for (let i = 0; i < 4; i++) monde?.geste(i, g === i + 1 ? 'table-joie' : g ? 'table-non' : 'table-rage', g === i + 1 ? 'joie' : 'colere');
  dire(titre); bilan.querySelector('h2').textContent = titre;
  bilan.querySelector('ol').innerHTML = m.mains.map((x, i) => ({ i, p: x.reduce((a, c) => a + points(c), 0) })).sort((a, b) => a.p - b.p || (a.i === g ? -1 : 0)).map(({ i, p }) => `<li${i ? '' : ' class="moi"'}><span>${NOMS[i]}</span><b>${p} point${p > 1 ? 's' : ''}</b></li>`).join('');
  const lien = location.origin + location.pathname + '#partie';
  bilan.querySelector('.defier').href = 'https://wa.me/?text=' + encodeURIComponent(`${g ? `${NOMS[g]} a gagné contre moi au 8 Américain.` : 'J’ai gagné ma manche de 8 Américain contre quatre adversaires.'} À toi d’essayer : ${lien}`);
  bilan.hidden = false; bilan.querySelector('.rejouer').focus({ preventScroll: true });
}

function montrer() {
  if (!boite.hidden) return;
  avant = document.activeElement; boite.hidden = false; document.documentElement.classList.add('en-partie');
  for (const e of document.querySelectorAll('main, .fin, .barre, .fil')) e.inert = true;
  $('.quitter').focus({ preventScroll: true }); dire('On installe la table'); main.replaceChildren();
  const n = ++numero; ouvert.then((w) => { if (n !== numero || boite.hidden) return; monde = w; monde?.ouvrir(); tour(); });
}
function cacher() {
  if (boite.hidden) return;
  numero++; attente = null; boite.hidden = true; monde?.fermer(); document.documentElement.classList.remove('en-partie');
  for (const e of document.querySelectorAll('main, .fin, .barre, .fil')) e.inert = false;
  avant?.focus?.({ preventScroll: true });
}
// La partie a son adresse (#partie) : on peut l'envoyer, et le bouton Retour du téléphone la quitte.
const suivre = () => (location.hash === '#partie' ? montrer() : cacher());
const quitter = (vers = '') => { if (history.state?.partie && !vers) history.back(); else { history.replaceState(null, '', location.pathname + vers); cacher(); if (vers) document.querySelector(vers).scrollIntoView(); } };
addEventListener('popstate', suivre); addEventListener('hashchange', suivre);
addEventListener('click', (e) => { const a = e.target.closest('a[href="#partie"]'); if (!a) return; e.preventDefault(); history.pushState({ partie: 1 }, '', '#partie'); montrer(); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape' || boite.hidden) return; if (!choix.hidden) { choix.hidden = true; dessiner(); } else quitter(); });
$('.quitter').addEventListener('click', () => quitter());
bilan.querySelector('.rejouer').addEventListener('click', tour);
bilan.querySelector('.prendre').addEventListener('click', (e) => { e.preventDefault(); quitter('#jeu'); });
addEventListener('resize', () => !boite.hidden && m && m.gagnant < 0 && dessiner());

let ouvrirAvec; const ouvert = new Promise((f) => { ouvrirAvec = f; });
/** Le décor est prêt (ou null s'il n'y en a pas) : la manche peut commencer. */
export const brancher = (w) => ouvrirAvec(w);
/** Place les noms au-dessus des têtes : [x, y] en points d'écran, pour les quatre personnes. */
export function placer(lieux) { lieux.forEach(([x, y], i) => { if (Math.abs((cotes[i]?.[0] ?? 1e9) - x) + Math.abs((cotes[i]?.[1] ?? 1e9) - y) < 0.6) return; cotes[i] = [x, y]; const l = tetes.children[i].offsetWidth / 2 + 6; x = Math.min(innerWidth - l, Math.max(l, x)); y = Math.max(y, 54); tetes.children[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }); }
export const lancer = suivre;
window.__partie = { etat: () => m, attend: () => !!attente };
