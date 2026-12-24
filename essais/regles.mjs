// node essais/regles.mjs [cas.json] : dix mille manches au hasard, et des cas à comparer aux règles du jeu (essais/regles.gd).
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Manche, decider, legale, points, ENS } from '../src/regles.js';
let g = 7; const hasard = () => ((g = (g * 1103515245 + 12345) % 2147483648) / 2147483648);
const cas = [], code = (c) => [c.v, c.s ? ENS.indexOf(c.s) : 4];
let coups = [], gagne = [0, 0, 0, 0, 0];
for (let n = 0; n < 10000; n++) {
  const nb = 2 + (n % 5), m = new Manche(nb, 3 + (n % 6), hasard); let k = 0, derniere;
  const jeu = () => [...m.mains.flat(), ...m.pioche, ...m.tas].map((c) => c.v + (c.s ?? '')).sort().join();
  const complet = jeu();
  while (m.gagnant < 0 && k++ < 3000) {
    const i = m.tour, d = decider(m), main = m.mains[i];
    if (cas.length < 6000 && hasard() < 0.05) cas.push({ ref: code(m.ref), ens: m.enseigne ? ENS.indexOf(m.enseigne) : -1, feu: m.feu && code(m.feu.source), main: main.map(code), ok: main.map((c) => legale(c, m)), choix: d && main.indexOf(d.carte), couleur: d?.carte.v === 8 ? ENS.indexOf(d.choix) : -1, stop: !!m.paireStop(), points: main.map(points) });
    const interdite = main.find((c) => !legale(c, m)); if (interdite) assert.equal(m.poser(interdite), false);
    if (m.paireStop() && hasard() < 0.5) m.stop(hasard() < 0.8); else if (d) m.poser(d.carte, { choix: d.choix, annonce: hasard() < 0.9 }); else m.piocher();
    assert.equal(jeu(), complet, 'aucune carte perdue ni doublée');
    assert.ok(m.tour >= 0 && m.tour < nb); derniere = m.journal.findLast((j) => j.genre === 'pose')?.carte; m.journal.length = 0;
  }
  assert.ok(m.gagnant >= 0, 'la manche finit'); assert.equal(m.mains[m.gagnant].length, 0); assert.notEqual(derniere.v, 7, 'jamais finir sur un 7');
  if (nb === 5) { coups.push(k); gagne[m.gagnant]++; }
}
// Un feu de 2 de pique : quatre, deux, une.
{ const m = new Manche(4, 5, hasard); Object.assign(m, { feu: { source: { v: 2, s: 'pique' }, file: [4, 2, 1] }, tour: 0, sens: 1 }); const a = m.mains.map((x) => x.length); m.piocher(); m.piocher(); m.piocher(); assert.deepEqual(m.mains.map((x, i) => x.length - a[i]), [4, 2, 1, 0]); assert.equal(m.feu, null); }
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(cas));
coups.sort((a, b) => a - b); console.log(`10 000 manches finies. À cinq : ${coups[coups.length >> 1]} coups au milieu, ${coups[Math.floor(coups.length * 0.95)]} au plus long 5 %. Victoires par place ${gagne}. ${cas.length} cas.`);
