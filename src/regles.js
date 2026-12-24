// Les règles du jeu, reprises de game/core (rule_validator, game_manager, effects). Aucun affichage ici.
export const ENS = ['coeur', 'carreau', 'trefle', 'pique'];
export const JOKER = 0, AS = 1, VALET = 11, DAME = 12, ROI = 13;
export const lettre = (v) => ({ 0: '★', 1: 'A', 11: 'V', 12: 'D', 13: 'R' })[v] ?? String(v);

export function points({ v, s }) {
  const pique = s === 'pique';
  if (v === JOKER) return 50;
  if (v === 2 && pique) return 4;
  if (v === 8) return pique ? 64 : 32;
  if (v === VALET) return pique ? 22 : 11;
  return v === AS || v > VALET ? 1 : v;
}
const FEUX = (c) => (c.v === AS ? [1] : c.v === 2 ? (c.s === 'pique' ? [4, 2, 1] : [2, 1]) : null);

/** Peut-on éteindre (ou passer) ce feu avec cette carte ? */
export function eteint(c, source) {
  if (c.v === JOKER) return true;
  const pique = source.s === 'pique';
  if (source.v === AS) return c.v === 8 || (c.v === AS && (!pique || c.s === 'pique'));
  return (c.v === 2 || c.v === 8) && (!pique || c.s === 'pique');
}
export function legale(c, e) {
  if (c.v === JOKER) return true;
  if (e.feu) return eteint(c, e.feu.source);
  if (e.enseigne) return c.s === e.enseigne || c.v === 8;
  return !e.ref || c.s === e.ref.s || c.v === e.ref.v || c.v === 8;
}

export class Manche {
  constructor(nb, donne, hasard = Math.random) {
    Object.assign(this, { hasard, mains: [], annonce: [], feu: null, enseigne: null, ref: null, tas: [], sens: 1, gagnant: -1, journal: [] });
    this.pioche = this.melanger([...ENS.flatMap((s) => Array.from({ length: 13 }, (_, i) => ({ v: i + 1, s }))), { v: 0, s: null }, { v: 0, s: null }]);
    for (let i = 0; i < nb; i++) { this.mains.push(this.pioche.splice(-donne)); this.annonce.push(false); }
    let i = this.pioche.length - 1; while (this.pioche[i].v === JOKER) i--;
    const [c] = this.pioche.splice(i, 1); this.tas.push(c); this.ref = c;
    this.tour = Math.floor(hasard() * nb);
    // La carte retournée agit déjà sur la première personne.
    if (c.v === 8) this.enseigne = c.s;
    if (FEUX(c)) this.feu = { source: c, file: FEUX(c) };
    if (c.v === 10) this.sens = -1;
    if (c.v === VALET) this.tour = this.suivant(c.s === 'pique' ? 2 : 1);
  }
  melanger(t) { for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(this.hasard() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; }
  suivant(n = 1) { const k = this.mains.length; return (((this.tour + this.sens * n) % k) + k) % k; }
  jouables(i = this.tour) { return this.mains[i].filter((c) => legale(c, this)); }
  dire(genre, reste = {}) { this.journal.push({ genre, qui: this.tour, ...reste }); }
  tirer(i, n, cause) {
    let pris = 0;
    for (; pris < n; pris++) {
      if (!this.pioche.length && this.tas.length > 1) { const dessus = this.tas.pop(); this.pioche = this.melanger(this.tas); this.tas = [dessus]; }
      if (!this.pioche.length) break;
      this.mains[i].push(this.pioche.pop());
    }
    this.dire('pioche', { qui: i, n: pris, cause });
  }
  passer(saut = 0) { this.tour = this.suivant(1 + saut); }

  piocher() {
    if (this.gagnant >= 0) return false;
    if (!this.feu) { this.tirer(this.tour, 1); this.passer(); return true; }
    this.tirer(this.tour, this.feu.file[0], 'feu');
    // Un feu refilé par un Joker continue sa route comme un feu ordinaire.
    this.feu = this.feu.file.length > 1 ? { source: this.feu.source, file: this.feu.file.slice(1) } : null;
    this.passer(); return true;
  }
  /** `choix` : enseigne voulue après un 8. `annonce` : a dit « Carte ! ». `stop` : 7 suivi aussitôt de la dernière carte. */
  poser(c, { choix = null, annonce = false, stop = false } = {}) {
    const i = this.tour, main = this.mains[i], k = main.indexOf(c);
    if (this.gagnant >= 0 || k < 0 || !legale(c, this)) return false;
    if (main.length === 2) { this.annonce[i] = annonce; if (annonce) this.dire('carte'); }
    main.splice(k, 1);
    if (c.v === JOKER) this.tas.splice(-1, 0, c); else { this.tas.push(c); this.ref = c; }
    this.dire('pose', { carte: c });
    if (c.v !== 8 && c.v !== JOKER) this.enseigne = null;

    let saut = 0, rejoue = false;
    if (this.feu && FEUX(c)) { this.feu = null; this.dire('eteint'); }
    else if (FEUX(c)) { this.feu = { source: c, file: FEUX(c) }; this.dire('feu', { n: this.feu.file[0] }); }
    else if (c.v === 8) { if (this.feu) this.dire('eteint'); this.feu = null; this.enseigne = choix ?? c.s; this.dire('huit', { enseigne: this.enseigne }); }
    else if (c.v === JOKER && this.feu) this.dire('refile');
    else if (c.v === 7) rejoue = true;
    else if (c.v === 10 && this.mains.length > 2) { this.sens *= -1; this.dire('sens'); }
    else if (c.v === VALET) { saut = c.s === 'pique' ? 2 : 1; this.dire('saut', { n: saut }); }

    if (!main.length) {
      if (c.v === 7) { this.tirer(i, 1, 'sept'); return true; }      // on ne finit pas sur un 7 : une carte, et on garde la main
      this.gagnant = i; this.dire('fin'); return true;
    }
    if (c.v === 7 && main.length === 1 && this.annonce[i] && !stop) this.tirer(i, 1, 'sept');
    if (main.length === 1 && !this.annonce[i]) this.tirer(i, 4, 'oubli');
    if (rejoue) { if (this.jouables().length) { this.dire('rejoue'); return true; } this.tirer(i, 1); this.passer(); return true; }
    this.passer(saut); return true;
  }
  /** « Carte stop » : il reste un 7 et une carte de la même enseigne (ou un Joker), les deux partent ensemble. */
  paireStop(i = this.tour) {
    const m = this.mains[i]; if (m.length !== 2) return null;
    const sept = m.filter((c) => c.v === 7), autre = m.find((c) => c.v !== 7);
    return sept.length === 1 && (autre.v === JOKER || autre.s === sept[0].s) && legale(sept[0], this) ? [sept[0], autre] : null;
  }
  stop(annonce) { const p = this.paireStop(); if (!p) return false; this.poser(p[0], { annonce, stop: true }); if (this.mains[this.tour].includes(p[1])) this.poser(p[1], { stop: true }); return true; }
}

/** L'adversaire « Moyen » du jeu (ai_medium.gd). Rend la carte et l'enseigne voulue, ou null s'il faut piocher. */
export function decider(m) {
  const main = m.mains[m.tour], ok = m.jouables(); if (!ok.length) return null;
  const surs = ok.filter((c) => !(main.length === 1 && c.v === 7));
  const note = (c) => {
    if (m.feu) return c.v === 8 ? (c.s === 'pique' ? 200 : 150) : c.v === 2 ? 180 : c.v === AS ? 160 : 120;
    const pique = c.s === 'pique', n = { 0: -30, 1: 5, 2: -15, 7: 10, 8: pique ? -20 : -10, 10: 0, 11: pique ? 18 : 12 }[c.v] ?? points(c) * 0.5;
    return n + (main.length <= 3 ? points(c) * 0.3 : 0);
  };
  const carte = (surs.length ? surs : ok).reduce((a, b) => (note(b) > note(a) ? b : a));
  const compte = ENS.map((s) => main.filter((c) => c !== carte && c.s === s).length);
  return { carte, choix: ENS[compte.indexOf(Math.max(...compte))] };
}
