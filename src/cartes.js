// Les cartes du site, dessinées au trait plutôt que chargées : nettes à toute taille.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matiere } from './encre.js';

export const ENSEIGNES = {
  pique: 'M50 4C38 24 8 40 8 62c0 14 10 22 21 22 7 0 13-3 17-8-1 9-5 15-12 20h32c-7-5-11-11-12-20 4 5 10 8 17 8 11 0 21-8 21-22C92 40 62 24 50 4Z',
  coeur: 'M50 94C40 78 6 58 6 32 6 17 17 7 29 7c10 0 17 6 21 15C54 13 61 7 71 7c12 0 23 10 23 25 0 26-34 46-44 62Z',
  carreau: 'M50 2C58 20 72 38 88 50 72 62 58 80 50 98 42 80 28 62 12 50 28 38 42 20 50 2Z',
  trefle: 'M50 5c13 0 22 9 22 21 0 6-2 11-6 15 3-1 6-2 9-2 12 0 20 9 20 21S86 82 75 82c-9 0-16-5-20-12 0 11 4 19 12 25H33c8-6 12-14 12-25-4 7-11 12-20 12C14 82 5 72 5 60s8-21 20-21c3 0 6 1 9 2-4-4-6-9-6-15C28 14 37 5 50 5Z',
};
const ROUGE = '#d5232b', NOIR = '#000';
export const teinteDe = (e) => (e === 'coeur' || e === 'carreau' ? ROUGE : NOIR);
export const CL = 0.063, CH = 0.09;
const L = 504, H = 720;

function toile(dessine) {
  const c = document.createElement('canvas'); c.width = L * 0.7; c.height = H * 0.7; const x = c.getContext('2d'); x.scale(0.7, 0.7);
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, L, H, 34); x.fill(); dessine(x);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function signe(x, e, cx, cy, t, couleur) { x.save(); x.translate(cx - t / 2, cy - t / 2); x.scale(t / 100, t / 100); x.fillStyle = couleur; x.fill(new Path2D(ENSEIGNES[e])); x.restore(); }

const faces = {};
/** Chaque face n'est dessinée qu'une fois, puis gardée. */
export const face = (valeur, e) => (faces[valeur + e] ??= dessinerFace(valeur, e));
function dessinerFace(valeur, e) {
  const c = teinteDe(e);
  return toile((x) => {
    x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    signe(x, e, L / 2, H / 2 + 6, 380, c);
    x.fillStyle = '#fff'; x.font = '210px "Dela Gothic One"';
    const m = x.measureText(valeur), l = Math.min(1, 200 / m.width);
    x.save(); x.translate(L / 2, H / 2 + (e === 'pique' ? 102 : e === 'trefle' ? 96 : 78)); x.scale(l, 1); x.fillText(valeur, 0, 0); x.restore();
    for (const r of [0, 1]) {
      x.save(); if (r) { x.translate(L, H); x.rotate(Math.PI); }
      x.fillStyle = c; x.font = '92px "Dela Gothic One"'; x.fillText(valeur, 66, 104, 100); signe(x, e, 66, 150, 58, c); x.restore();
    }
  });
}
export function dos() {
  return toile((x) => {
    x.fillStyle = '#1b2183'; x.beginPath(); x.roundRect(26, 26, L - 52, H - 52, 18); x.fill(); x.save(); x.clip();
    x.fillStyle = '#ffc11f'; const p = 74;
    for (let j = 0; j <= H / p + 1; j++) for (let i = 0; i <= L / p + 1; i++) { x.save(); x.translate(i * p + (j % 2 ? p / 2 : 0) - 3, j * p); x.scale(0.62, 0.86); x.rotate(Math.PI / 4); x.fillRect(-20, -20, 40, 40); x.restore(); }
    x.restore(); x.fillStyle = '#fff'; x.beginPath(); x.arc(L / 2, H / 2, 112, 0, 7); x.fill();
    x.fillStyle = '#d5232b'; x.font = '190px "Dela Gothic One"'; x.textAlign = 'center'; x.fillText('8', L / 2, H / 2 + 68);
  });
}
const geo = new THREE.PlaneGeometry(CL, CH);
let _dos;
/** Une carte à deux faces, face vers +Z, haut vers +Y. */
export function carte(valeur, e) {
  _dos ??= dos();
  const g = new THREE.Group();
  const o = { side: THREE.FrontSide, vertexColors: false, part: 0.8 };
  if (valeur) { const f = new THREE.Mesh(geo, matiere('IMAGE', { ...o, image: face(valeur, e) })); f.position.z = 0.0004; g.add(f); }
  const b = new THREE.Mesh(geo, matiere('IMAGE', { ...o, image: _dos })); b.rotation.y = Math.PI; g.add(b);
  if (!valeur) { const f = new THREE.Mesh(geo, b.material); f.position.z = 0.0004; g.add(f); }
  return g;
}

/** Des cartes de dos en un seul envoi. places : une Matrix4 par carte. */
export function paquet(places) {
  _dos ??= dos();
  const g = mergeGeometries(places.map((m, i) => { const c = geo.clone().applyMatrix4(m); c.setAttribute('aInfo', new THREE.Float32BufferAttribute(Array(4).fill([(200 + i % 40) / 255, 0.8, 0]).flat(), 3)); return c; }));
  const mat = matiere('IMAGE', { vertexColors: false, image: _dos }); mat.defines.FUSION = ''; return new THREE.Mesh(g, mat);
}
