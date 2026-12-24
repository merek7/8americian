// La couleur du monde : celle de la dernière enseigne demandée.
const NOMS = { pique: 'pique', coeur: 'cœur', carreau: 'carreau', trefle: 'trèfle' };
export function peindrePage(nom) {
  const r = document.documentElement; r.dataset.couleur = nom;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(r).getPropertyValue('--ciel').trim();
  for (const b of document.querySelectorAll('.main-huit button')) b.setAttribute('aria-pressed', String(b.dataset.couleur === nom));
  document.querySelector('#annonce').textContent = `Enseigne demandée : ${NOMS[nom]}`;
}
