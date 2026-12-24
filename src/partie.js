// La manche d'essai : la main, l'annonce et le tour de table, par-dessus la scène.
import { Manche, decider, legale, points, lettre, ENS, JOKER } from './regles.js';
import { ENSEIGNES, teinteDe } from './signes.js';
import { peindrePage } from './couleur.js';

const GENS = ['Tante Rahima', 'Ayité', 'Da Efoua', 'Frère Kossi'];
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

// À trois pour la première manche, à cinq si l'on veut. assis[i] = la personne qui tient la place i + 1.
let assis = [1, 2], graine = 0, invite = false, abime = false, prevenu = false, clavier = false, haut = 0;
const nom = (i) => (i ? GENS[assis[i - 1]] : 'Toi');
let bilanVu = false, coin = null;      // coin : la place du bouton « Quitter »
let m = null, numero = 0, annonce = false, attente = null, neuves = new Set(), monde = null, avant = null, cotes = [];

for (const g of GENS) { const t = document.createElement('p'); t.innerHTML = `<b>${g}</b><span></span>`; tetes.append(t); }
const etiquette = (i) => tetes.children[assis[i - 1]];
// Un tirage qui se répète : avec la même graine, tout le monde reçoit les mêmes cartes.
const tirage = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const bulle = (i, texte) => { if (!i) return; const e = etiquette(i); e.lastChild.textContent = texte; e.classList.add('parle'); clearTimeout(e.fin); e.fin = setTimeout(() => { e.classList.remove('parle'); compter(); }, 1500); };
const compter = () => { for (let i = 1; i <= assis.length; i++) { const e = etiquette(i), n = m?.mains[i].length ?? 0; if (!e.classList.contains('parle')) e.lastChild.textContent = nb(n); e.classList.toggle('actif', m?.tour === i && m.gagnant < 0); e.classList.toggle('presque', n === 1); monde?.main(assis[i - 1], n); } };
const asseoir = () => { [...tetes.children].forEach((t, g) => { t.hidden = !assis.includes(g); if (t.hidden) monde?.main(g, 0); }); };

function attendu() {
  if (m.feu) { const { v, s } = m.feu.source, p = s === 'pique'; return `Pose ${v === 1 ? (p ? 'un 8' : 'un As, un 8') : p ? 'le 8 de pique' : 'un 2, un 8'} ou un Joker, sinon pioche ${nb(m.feu.file[0])}`; }
  if (m.enseigne) return `Pose du ${EN[m.enseigne]}, un 8 ou un Joker`;
  return `Pose ${dit(m.ref.v)}, du ${EN[m.ref.s]}, un 8 ou un Joker`;
}
const dire = (t, feu = false) => { etat.textContent = t; etat.classList.toggle('feu', feu); };

function dessiner() {
  const amoi = m.tour === 0 && m.gagnant < 0 && attente, mienne = [...m.mains[0]].sort((a, b) => ENS.indexOf(a.s) - ENS.indexOf(b.s) || a.v - b.v);
  const l = Math.min(112, Math.max(66, innerWidth * 0.17, innerHeight * 0.13)) * (innerHeight < 480 ? 0.8 : 1), large = Math.min((main.clientWidth || innerWidth) - 14 - l * (innerWidth < 700 ? 0.12 : 0.42), 940), parRang = Math.max(2, Math.floor((large - l) / 30) + 1);
  const rangs = mienne.length > parRang ? 2 : 1, par = Math.ceil(mienne.length / rangs);
  main.style.setProperty('--l', l + 'px'); main.replaceChildren();
  for (let r = 0; r < rangs; r++) {
    const rang = document.createElement('div'), lot = mienne.slice(r * par, (r + 1) * par);
    const pas = lot.length > 1 ? Math.min(l * 0.86, (large - l) / (lot.length - 1)) : 0;
    lot.forEach((c, k) => {
      const b = document.createElement('button'), ok = amoi && legale(c, m), x = k - (lot.length - 1) / 2;
      b.type = 'button'; b.innerHTML = dessin(c); b.setAttribute('aria-label', nommer(c) + (amoi && !ok ? ', ne passe pas' : ''));
      b.className = amoi ? (ok ? 'ok' : 'non') : ''; b.style.cssText = `--a:${x * Math.min(3.2, (innerWidth < 700 ? 12 : 22) / lot.length)}deg;--b:${Math.abs(x) ** 1.6 * 1.6}px;margin-left:${k ? pas - l : 0}px`;
      if (neuves.has(c)) { b.classList.add('neuve'); b.style.animationDelay = [...neuves].indexOf(c) * 70 + 'ms'; }
      b.addEventListener('click', () => toucher(c, b)); rang.append(b);
    });
    main.append(rang);
  }
  neuves.clear(); coin = $('.quitter').getBoundingClientRect();
  bPioche.disabled = !amoi; bPioche.textContent = m.feu && m.tour === 0 ? `Piocher ${nb(m.feu.file[0])}` : 'Piocher';
  bCarte.hidden = !(amoi && m.mains[0].length === 2); bCarte.setAttribute('aria-pressed', String(annonce)); bCarte.textContent = annonce ? '« Carte ! » est dit' : 'Dire « Carte ! »';
  bStop.hidden = !(amoi && m.paireStop());
  $('.dessus').innerHTML = dessin(m.ref) + (m.enseigne ? `<i><svg viewBox="0 0 100 100">${signe(m.enseigne)}</svg></i>` : '');
  if (amoi) {
    const reste = m.jouables().length, deux = m.mains[0].length === 2 && !annonce;
    dire(m.feu ? `Le feu est sur toi. ${attendu()}.` : !reste ? 'À toi. Rien ne passe, pioche.' : deux ? `Dis « Carte ! », puis joue. ${attendu()}.` : `À toi. ${attendu()}.`, !!m.feu);
    if (clavier) (main.querySelector('.ok') ?? bPioche).focus({ preventScroll: true });
  }
  haut = innerHeight - Math.min($('.consigne').getBoundingClientRect().top || 1e9, main.getBoundingClientRect().top) + 10; compter();      // sans les boutons rouges : la caméra ne bouge pas quand ils apparaissent
}
const agir = (f) => { const a = attente; if (!a) return; attente = null; choix.hidden = true; a(f); };
function toucher(c, b) {
  if (!attente) return;
  choix.hidden = true;
  if (!legale(c, m)) { b.classList.remove('refus'); void b.offsetWidth; b.classList.add('refus'); dire(`${nommer(c)} ne passe pas. ${attendu()}.`, !!m.feu); return; }
  if (m.mains[0].length === 2 && !annonce && !prevenu) { prevenu = true; dire('Attends : dis « Carte ! » avant de poser, sinon c’est quatre cartes de plus.'); bCarte.classList.remove('refus'); void bCarte.offsetWidth; bCarte.classList.add('refus'); if (clavier) bCarte.focus(); return; }
  if (c.v !== 8 || m.mains[0].length === 1) { agir(() => m.poser(c, { annonce, choix: c.s })); return; }
  choix.hidden = false; choix.carte = c; dire('Quelle enseigne demandes-tu ?'); choix.querySelector('button').focus({ preventScroll: true });
}
for (const b of choix.querySelectorAll('button')) b.addEventListener('click', () => { const c = choix.carte; agir(() => m.poser(c, { annonce, choix: b.dataset.enseigne })); });
bPioche.addEventListener('click', () => agir(() => m.piocher()));
bCarte.addEventListener('click', () => { annonce = !annonce; if (annonce) dire(`« Carte ! » ${attendu()}.`); dessiner(); });
bStop.addEventListener('click', () => { const dit = annonce; agir(() => m.stop(dit)); });

/** Montre ce qui vient de se passer, dans l'ordre, et laisse le temps de le lire. */
async function raconter(n) {
  const moi = (i, a, b) => (i ? `${nom(i)} ${b}` : `Tu ${a}`), vise = () => (m.tour ? nom(m.tour) : 'toi');
  let texte = '', temps = 200;
  for (const e of m.journal.splice(0)) {
    const i = e.qui, g = i ? assis[i - 1] : -1;
    if (e.genre === 'pose') { await monde?.poser(lettre(e.carte.v), e.carte.s ?? 'coeur', g); if (n !== numero) return; if (i) monde?.geste(g, 'table-poser', 'malin'); }
    if (e.genre === 'pioche') {
      if (!i) m.mains[0].slice(-e.n).forEach((c) => neuves.add(c));
      bulle(i, `pioche ${nb(e.n)}`);
      if (e.cause === 'feu') { monde?.feu(-1); if (i) monde?.geste(g, 'table-rage', 'colere'); texte = moi(i, `prends ${nb(e.n)}`, `prend ${nb(e.n)}`); temps = 950; }
      if (e.cause === 'oubli') { if (i) monde?.geste(g, 'table-non', 'surprise'); texte = moi(i, 'as oublié « Carte ! » : quatre cartes', 'a oublié « Carte ! » : quatre cartes'); temps = 1700; }
      if (e.cause === 'sept') { texte = 'On ne finit pas sur un 7 : une carte'; temps = 1500; }
    }
    if (e.genre === 'carte') { bulle(i, '« Carte ! »'); if (i) { texte = `${nom(i)} dit « Carte ! » : il ne reste qu’une carte à battre`; temps = 1100; } }
    if (e.genre === 'feu') { texte = `${moi(i, 'mets', 'met')} le feu : ${nb(e.n)} pour ${vise()}`; temps = 1150; }
    if (e.genre === 'eteint') { monde?.feu(-1); if (i) monde?.geste(g, 'table-joie', 'joie'); texte = moi(i, 'éteins le feu', 'éteint le feu'); temps = 1000; }
    if (e.genre === 'refile') { monde?.feu(-1); texte = `${moi(i, 'refiles', 'refile')} le feu à ${vise()}`; temps = 1300; }
    if (e.genre === 'huit') { texte = `${moi(i, 'demandes', 'demande')} du ${EN[e.enseigne]}`; temps = 850; monde ? monde.couleur(e.enseigne) : peindrePage(e.enseigne); }
    if (e.genre === 'sens') { texte = 'On tourne dans l’autre sens'; temps = 1100; monde?.sens(m.sens); }
    if (e.genre === 'saut') { const k5 = m.mains.length, s = [1, 2].slice(0, e.n).map((k) => (((i + m.sens * k) % k5) + k5) % k5); for (const x of s) { bulle(x, 'passe son tour'); if (x) monde?.geste(assis[x - 1], 'table-non', 'colere'); } texte = s.length > 1 ? 'Deux tours sautés' : moi(s[0], 'passes ton tour', 'passe son tour'); temps = 1100; }
    if (e.genre === 'rejoue') { texte = moi(i, 'rejoues', 'rejoue'); temps = 600; }
  }
  if (texte) dire(texte);
  dessiner(); if (texte) dire(texte);
  if (m.feu && m.tour && m.gagnant < 0) monde?.feu(assis[m.tour - 1]);
  await pause(assis.length > 2 ? temps * 0.75 : temps);
}

/** Remet la table 3D dans l'état de la manche : au début, à la reprise, ou quand le décor arrive en route. */
function accorder() {
  asseoir(); compter(); if (!monde) return;
  monde.neuve(lettre(m.ref.v), m.ref.s, m.sens); if (m.enseigne) monde.couleur(m.enseigne);
  if (m.feu && m.tour && m.gagnant < 0) monde.feu(assis[m.tour - 1]);
}
function distribuer(combien = assis.length + 1, g = Math.floor(Math.random() * 2 ** 31)) {
  graine = g; assis = combien === 5 ? [0, 1, 2, 3] : [1, 2]; annonce = false; neuves.clear();
  m = new Manche(combien, 5, tirage(graine)); m.journal.length = 0; m.mains[0].forEach((c) => neuves.add(c));
  bilanVu = false; if (!invite) history.replaceState(history.state, '', '#partie');      // la graine ne va que dans le lien envoyé
  derouler(abime ? 'Ce lien est incomplet. Voici une autre donne.' : invite ? 'Tu as les mêmes cartes que la personne qui t’a envoyé ce lien.' : 'Cinq cartes chacun. La première personne sans carte gagne.');
}
async function derouler(bonjour) {
  const n = ++numero; bilan.hidden = choix.hidden = true; attente = null;
  if (m.enseigne && !monde) peindrePage(m.enseigne);
  accorder(); dessiner();
  if (bonjour && m.gagnant < 0) { dire(bonjour); await pause(1700); }
  while (n === numero && m.gagnant < 0) {
    if (m.tour === 0) {
      const coup = await new Promise((f) => { attente = f; annonce = false; dessiner(); });
      if (n !== numero) return;
      coup();
    } else {
      dessiner(); dire(m.feu ? `Le feu est sur ${nom(m.tour)}` : `${nom(m.tour)} réfléchit`);
      monde?.geste(assis[m.tour - 1], m.feu ? 'table-rage' : 'table-reflechir', m.feu ? 'surprise' : 'doute');
      await pause(320 + Math.random() * 280); if (n !== numero) return;
      const d = decider(m); if (d) m.poser(d.carte, { choix: d.choix, annonce: m.hasard() < 0.93 }); else m.piocher();
    }
    await raconter(n);
  }
  if (n === numero) finir();
}
function finir() {
  const g = m.gagnant, titre = g ? `${nom(g)} gagne la manche` : 'Tu gagnes la manche !';
  monde?.feu(-1); assis.forEach((p, i) => monde?.geste(p, g === i + 1 ? 'table-joie' : g ? 'table-non' : 'table-rage', g === i + 1 ? 'joie' : 'colere'));
  dire(titre); bilan.querySelector('h2').textContent = titre;
  bilan.querySelector('ol').innerHTML = m.mains.map((x, i) => ({ i, p: x.reduce((a, c) => a + points(c), 0) })).sort((a, b) => a.p - b.p || (a.i === g ? -1 : 0)).map(({ i, p }) => `<li${i ? '' : ' class="moi"'}><span>${nom(i)}</span><b>${p} point${p > 1 ? 's' : ''}</b></li>`).join('');
  bilan.querySelector('.autre').textContent = assis.length === 2 ? 'Jouer à cinq' : 'Jouer à trois';
  bilan.querySelector('.defier').href = 'https://wa.me/?text=' + encodeURIComponent(`${g ? `${nom(g)} a gagné contre moi au 8 Américain. Tu fais mieux avec les mêmes cartes ?` : 'J’ai gagné ma manche de 8 Américain. Tu fais aussi bien avec les mêmes cartes ?'} ${location.origin}${location.pathname}#partie=${graine.toString(36)}-${m.mains.length}`);
  bilan.hidden = false; bilan.querySelector('.rejouer').focus({ preventScroll: true });
}

const autour = () => document.querySelectorAll('main, .fin, .barre, .fil, .saut');
const ADRESSE = /^#partie(?:=([0-9a-z]{1,7})-([35]))?$/;
function montrer() {
  const lien = ADRESSE.exec(location.hash), g = lien?.[1] ? parseInt(lien[1], 36) : null;
  const nouvelle = !m || (m.gagnant >= 0 && bilanVu) || (g !== null && g !== graine);
  if (!boite.hidden && !nouvelle) return;
  if (boite.hidden) { avant = document.activeElement; boite.hidden = false; document.documentElement.classList.add('en-partie'); for (const e of autour()) e.inert = true; boite.focus({ preventScroll: true }); monde?.ouvrir(); }
  invite = nouvelle && g !== null; abime = !lien;
  if (nouvelle) distribuer(invite ? +lien[2] : undefined, g ?? undefined); else derouler('On reprend où tu en étais.');
}
/** Range la partie sans la perdre : on la retrouve en revenant. */
function cacher() {
  if (boite.hidden) return;
  bilanVu = !bilan.hidden; numero++; attente = null; boite.hidden = true; monde?.fermer(); document.documentElement.classList.remove('en-partie');
  for (const e of autour()) e.inert = false;
  avant?.focus?.({ preventScroll: true });
}
// La partie a son adresse (#partie) : on peut l'envoyer, et le bouton Retour du téléphone la quitte.
const suivre = () => (location.hash.startsWith('#partie') ? montrer() : cacher());
const quitter = (vers = '') => { if (history.state?.partie && !vers) history.back(); else { history.replaceState(null, '', location.pathname + vers); cacher(); if (vers) document.querySelector(vers).scrollIntoView(); } };
addEventListener('popstate', suivre); addEventListener('hashchange', suivre);
addEventListener('click', (e) => { const a = e.target.closest('a[href="#partie"]'); if (!a) return; e.preventDefault(); history.pushState({ partie: 1 }, '', '#partie'); montrer(); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape' || boite.hidden) return; if (!choix.hidden) { choix.hidden = true; dessiner(); } else quitter(); });
$('.quitter').addEventListener('click', () => quitter());
const encore = (k) => { invite = abime = false; distribuer(k); };
bilan.querySelector('.rejouer').addEventListener('click', () => encore());
bilan.querySelector('.autre').addEventListener('click', () => encore(assis.length === 2 ? 5 : 3));
// Qui joue au clavier retrouve sa main à chaque tour ; qui joue au doigt n'a pas besoin de repère.
addEventListener('keydown', () => { clavier = true; }, true); addEventListener('pointerdown', () => { clavier = false; }, true);
bilan.querySelector('.prendre').addEventListener('click', (e) => { e.preventDefault(); quitter('#jeu'); });
addEventListener('resize', () => !boite.hidden && m && m.gagnant < 0 && dessiner());

/** Le décor est prêt : si une manche est en cours, il se peint autour d'elle. */
export function brancher(w) { monde = w; if (boite.hidden || !m) return; monde.ouvrir(); accorder(); }
/** La hauteur que prennent les messages et la main, en points. */
export const basse = () => haut;
/** Place les noms au-dessus des têtes : [x, y] en points d'écran, pour les quatre personnes. Aucun ne couvre un autre ni « Quitter ». */
export function placer(lieux) {
  const pris = coin ? [[coin.left, coin.top, coin.right, coin.bottom]] : [];
  for (const i of [1, 2, 0, 3]) {
    const e = tetes.children[i]; if (e.hidden) continue;
    const w = e.offsetWidth, h = e.offsetHeight, borne = (x) => Math.min(innerWidth - w - 4, Math.max(4, x)), x0 = borne(lieux[i][0] - w / 2), y0 = Math.max(4, lieux[i][1] - h);
    const libre = (x, y) => !pris.some(([a, b, c, d]) => x < c + 3 && x + w > a - 3 && y < d + 3 && y + h > b - 3);
    let mieux = [x0, y0], cout = libre(x0, y0) ? 0 : 1e9;
    if (cout) for (const [a, b, c, d] of pris) for (const [x, y] of [[a - w - 4, y0], [c + 4, y0], [x0, d + 4], [x0, b - h - 4], [c + 4, d + 4], [a - w - 4, d + 4]]) { const k = Math.abs(x - x0) + Math.abs(y - y0); if (k < cout && x === borne(x) && y >= 4 && libre(x, y)) { cout = k; mieux = [x, y]; } }
    const [x, y] = mieux; pris.push([x, y, x + w, y + h]);
    if (Math.abs((cotes[i]?.[0] ?? 1e9) - x) + Math.abs((cotes[i]?.[1] ?? 1e9) - y) > 0.6) { cotes[i] = [x, y]; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
  }
}
export const lancer = suivre;
window.__partie = { etat: () => m, attend: () => !!attente };
