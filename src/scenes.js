import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { matiere, U } from './encre.js';
import { carte, paquet } from './cartes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Personne } from './gens.js';
import TOGO from './togo.json';

const chargeur = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const lus = {};
const lire = (nom) => (lus[nom] ??= chargeur.loadAsync(`modeles/${nom}.glb`));
const tau = Math.PI * 2, rad = THREE.MathUtils.degToRad;
export const TAPIS = 0.366;

/** Range un objet immobile dans un lot : tout le décor part ensuite en un seul envoi à la carte graphique. */
let identite = 8;
function ranger(lot, objet, part, eclat = 0, garde = null) {
  objet.updateWorldMatrix(true, true);
  objet.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry, n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Float32Array(n * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
    identite = 8 + ((identite - 7) % 180); const c = g.attributes.color;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3);
      if (c) { C[i * 3] = c.getX(i); C[i * 3 + 1] = c.getY(i); C[i * 3 + 2] = c.getZ(i); } else C.fill(1, i * 3, i * 3 + 3);
      I[i * 3] = identite / 255; I[i * 3 + 1] = part; I[i * 3 + 2] = eclat;
    }
    const f = new THREE.BufferGeometry(); for (const [k, t] of [['position', P], ['normal', N], ['color', C], ['aInfo', I]]) f.setAttribute(k, new THREE.BufferAttribute(t, 3));
    const idx = g.index ? Array.from(g.index.array) : [...Array(n).keys()];
    f.setIndex(garde ? idx.filter((_, i) => garde(c, idx[i - (i % 3)])) : idx); lot.push(f);
  });
}
function fondre(lot, genre) { const m = matiere(genre); m.defines.FUSION = ''; const o = new THREE.Mesh(mergeGeometries(lot), m); o.frustumCulled = false; return o; }

/** Le titre du jeu, dressé en volume derrière la table. */
function lettres(police, texte, taille) {
  const g = new THREE.Group(); let x = 0;
  const lots = [];
  for (const ch of texte) {
    const l = police[ch], p = new THREE.ShapePath();
    for (const [op, ...v] of l.traits) op === 'm' ? p.moveTo(...v) : op === 'l' ? p.lineTo(...v) : op === 'q' ? p.quadraticCurveTo(...v) : p.currentPath.closePath();
    if (l.traits.length) {
      const geo = new THREE.ExtrudeGeometry(p.toShapes(true), { depth: 0.16, bevelEnabled: false, curveSegments: 6 }), z = geo.attributes.normal, C = [];
      for (let i = 0; i < z.count; i++) C.push(...(Math.abs(z.getZ(i)) > 0.5 ? [1, 1, 1] : [0.66, 0.017, 0.024]));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.Mesh(geo); m.position.x = x; g.add(m);
    }
    x += l.avance;
  }
  g.children.forEach((m) => { m.position.x -= x / 2; }); g.scale.setScalar(taille); ranger(lots, g, 0, 0.55);
  const boite = fondre(lots, ''); boite.add(new THREE.Mesh(boite.geometry, matiere('OMBRE_PORTEE'))); return boite;
}

/** Le modèle de la table porte des cartes peintes : ici on joue avec de vraies cartes, on les ôte. */
const sansCartes = (c, v) => { const r = c.getX(v), b = c.getY(v); return !(r > 0.35 && (b < 0.12 || b > 0.45)); };

const doux = (t) => t * t * (3 - 2 * t);

export class Table {
  constructor() { this.scene = new THREE.Scene(); this.vols = []; this.tas = []; this.feux = []; this.gens = []; this.regard = new THREE.Vector3(0, 0.4, 2); this.taille = 1; }
  async charger(pause) {
    const S = this.scene;
    const [decor, police, ...gens] = await Promise.all([lire('decor'), fetch('modeles/lettres.json').then((r) => r.json()), ...['rahima', 'ayite', 'efoua', 'kossi'].map(lire)]);
    const piece = (nom) => decor.scene.getObjectByName('d_' + nom).clone(true);
    const loin = [], pres = [], ombres = [];
    const poser = (nom, x, z, tour = 0, taille = 1, lot = loin, part = 1, y = 0, haut = taille) => {
      const g = new THREE.Group(); g.add(piece(nom)); g.position.set(x, y, z); g.rotation.y = rad(tour); g.scale.set(taille, haut, taille);
      const n = lot.length; ranger(lot, g, part, 0, nom === 'table_de_jeu' ? sansCartes : null); if (!y) ombres.push(...lot.slice(n));
    };
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), matiere('SOL', { vertexColors: false, id: 3 / 255 })); sol.rotation.x = -Math.PI / 2; S.add(sol);
    poser('table_de_jeu', 0, 0, 0, 1, pres);
    const lampe = []; poser('lampe_tempete', -0.17, -0.27, 0, 0.8, lampe, 1, TAPIS); S.add(fondre(lampe, 'LAMPE'));
    U.uLampePos.value.set(-0.17, TAPIS + 0.22, -0.27);
    poser('cathedrale', 0, -10.5, 0, 1.25);
    poser('maison_coloniale', -5.6, -7.6, 28, 1.15); poser('immeuble_jaune', 5.7, -8.2, -26, 1.1);
    poser('immeuble_blanc', -9.4, -9.4, 34, 1.2); poser('immeuble_blanc', 9.6, -9.6, -34, 1.2);
    poser('cocotier_a', -2.95, -3.4, 200, 0.95); poser('cocotier_b', 3.3, -3.0, -20, 0.95); poser('cocotier_b', 5.2, -5.4, 140, 1.1);
    poser('coin_efoua', -3.5, -2.3, 32, 0.75, loin, 0.55); poser('etal_fruits', 3.45, -2.3, -30, 0.8, loin, 0.55);
    poser('taxi', 4.4, -3.9, 62, 0.85, loin, 0.6);
    await pause();
    // Les quatre adversaires, sur leurs tabourets : mêmes places que dans le jeu.
    const R = 0.66 + 0.17;
    for (const [i, g] of gens.entries()) {
      const a = rad(-66 + 44 * i), x = Math.sin(a) * R, z = -Math.cos(a) * R + 0.06;
      poser('tabouret_taille', x, z, 0, 1, pres, 1, 0, 0.30 / 0.17);
      const p = new Personne(g, ['rahima', 'ayite', 'efoua', 'kossi'][i], { cartes: [5, 4, 5, 3][i], pose: 'table' });
      p.objet.position.set(x, 0.30, z); p.objet.rotation.y = Math.atan2(-x, 0.75 - z); S.add(p.objet); this.gens.push(p); await pause();
    }
    S.add(fondre(loin, 'DECOR'), fondre(pres, ''), new THREE.Mesh(mergeGeometries(ombres), matiere('OMBRE_PORTEE')));
    await pause();
    this.titreLarge = lettres(police, '8 Américain', 0.62); this.titreLarge.position.set(0, 0.80, -1.75);
    await pause();
    this.titreHaut = new THREE.Group(); const huit = lettres(police, '8', 0.62), reste = lettres(police, 'Américain', 0.335);
    huit.position.y = 0.32; this.titreHaut.add(huit, reste); this.titreHaut.position.set(0, 1.05, -1.2);
    S.add(this.titreLarge, this.titreHaut);
    this.pioche = paquet(Array.from({ length: 9 }, (_, i) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.PI / 2, 0, (i % 5 - 2) * 0.012)).setPosition(0, 0.004 + i * 0.0028, 0))); this.pioche.position.set(-0.13, TAPIS, 0.05); S.add(this.pioche);
    // Le sens du jeu, au centre du tapis : ne se montre qu'à la règle du 10.
    this.sens = new THREE.Group(); const blanc = matiere('', { vertexColors: false, teinte: '#ffffff', glow: 0.8 });
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.235, 0.262, 24, 1, (i * tau) / 3, tau / 3 - 0.75), blanc);
      const t = new THREE.Shape([[-0.038, 0], [0.038, 0], [0, 0.07]].map((p) => new THREE.Vector2(...p))), fleche = new THREE.Mesh(new THREE.ShapeGeometry(t), blanc);
      const fin = (i * tau) / 3 + tau / 3 - 0.75; fleche.position.set(Math.cos(fin) * 0.2485, Math.sin(fin) * 0.2485, 0); fleche.rotation.z = fin; this.sens.add(arc, fleche);
    }
    const plat = new THREE.Group(); plat.rotation.x = -Math.PI / 2; plat.position.set(-0.02, TAPIS + 0.004, 0.03); plat.add(this.sens); S.add(plat); this.sens.visible = false; this.tour = 1;
    // Un feu par siège : des flammes en trois tons plats autour de la personne sanctionnée.
    const flamme = (h, r) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-r * 1.5, 0, -r * 1.3, h * 0.42, -r * 0.35, h * 0.58); s.quadraticCurveTo(-r * 0.1, h * 0.8, r * 0.25, h); s.bezierCurveTo(r * 0.1, h * 0.7, r * 1.7, h * 0.5, r * 1.05, h * 0.14); s.quadraticCurveTo(r * 0.8, 0, 0, 0); return new THREE.ShapeGeometry(s, 6); };
    const tons = ['#e8231c', '#ff8a12', '#ffe14a'].map((c) => matiere('', { vertexColors: false, teinte: c, glow: 1, flamme: 1 }));
    this.gens.forEach((p) => {
      const f = new THREE.Group();
      // Hautes derrière, basses devant : le feu brûle la personne sans la cacher. [x, z, hauteur]
      for (const [x, z, h] of [[-0.30, -0.10, 0.62], [-0.15, -0.16, 0.86], [0.02, -0.18, 0.98], [0.17, -0.15, 0.80], [0.31, -0.09, 0.66], [-0.23, 0.10, 0.36], [0.24, 0.11, 0.38], [-0.08, 0.16, 0.24], [0.10, 0.17, 0.27]])
        [1, 0.70, 0.42].forEach((k, j) => { const m = new THREE.Mesh(flamme(h * k, 0.115 * k), tons[j]); m.position.set(x, 0, z + j * 0.012); m.scale.x = x < 0 ? -1 : 1; f.add(m); });
      f.position.copy(p.objet.position).setY(0.02); f.scale.setScalar(0.001); f.visible = false; S.add(f); this.feux.push(f);
    });
    this.feuCible = -1; this.jouer('5', 'carreau', true);
  }
  /** Pose une carte sur le tas ; `d` = qui la joue (-1 : la personne qui visite). */
  /** Des cartes plus grandes sur le tapis, pour qu'on les lise pendant la manche. */
  grossir(k) { this.taille = k; this.pioche.scale.set(k, 1, k); this.pioche.position.x = -0.13 - (k - 1) * 0.02; this.tas.forEach((c) => c.scale.setScalar(k)); }
  vider() { this.vols.forEach((v) => v.fini()); this.vols = []; this.tas.forEach((c) => this.scene.remove(c)); this.tas = []; }
  jouer(valeur, enseigne, sec = false, d = -1, sous = false) {
    const c = carte(valeur, enseigne), n = this.tas.length;
    const but = new THREE.Vector3(0.09 + ((n * 37) % 7 - 3) * 0.0022, TAPIS + 0.004 + Math.min(n, 5) * 0.0022, 0.05 + ((n * 53) % 7 - 3) * 0.0022);
    const de = d < 0 ? new THREE.Vector3(0.5, 0.42, 1.25) : this.gens[d].objet.position.clone().add(new THREE.Vector3(0, 0.3, 0)).lerp(but, 0.3);
    const tour = (((n * 29) % 11) - 5) * 0.035;
    if (sous && n) { but.x += 0.030 * this.taille; but.z -= 0.012; but.y = TAPIS + 0.0032; }      // un Joker se glisse sous le tas
    this.scene.add(c); if (sous && n) this.tas.splice(-1, 0, c); else this.tas.push(c);
    if (this.tas.length > 6) { const v = this.tas.shift(); this.scene.remove(v); this.tas.forEach((k, i) => { if (!k.userData.vole) k.position.y = TAPIS + 0.004 + i * 0.0022; }); if (!sous) but.y = TAPIS + 0.004 + 5 * 0.0022; }
    if (sec) { c.scale.setScalar(this.taille); c.position.copy(but); c.rotation.set(-Math.PI / 2, 0, tour); return Promise.resolve(); }
    c.userData.vole = true;
    return new Promise((fini) => this.vols.push({ c, de, but, tour, t: 0, fini }));
  }
  feu(i) { this.feuCible = i; if (i >= 0) this.gens[i].geste('table-rage', 'surprise', 2.6); }
  /** 1 = dressé, 0 = rentré dans le sol. */
  dresser(k) { this.titreLarge.position.y = 0.80 - (1 - k) * 1.5; this.titreHaut.position.y = 1.0 - (1 - k) * 2.2; }
  avancer(dt, oeil) {
    U.uTemps.value += dt;
    for (const v of this.vols) {
      v.t = Math.min(1, v.t + dt / 0.5); const k = doux(v.t);
      v.c.position.lerpVectors(v.de, v.but, k); v.c.position.y += Math.sin(k * Math.PI) * 0.16;
      v.c.rotation.set(-0.35 - (Math.PI / 2 - 0.35) * k, 0, v.tour + (1 - k) * 1.1); v.c.scale.setScalar(this.taille * (1 + (1 - k) * 0.7));
      if (v.t === 1) { v.c.userData.vole = false; v.fini(); }
    }
    this.vols = this.vols.filter((v) => v.t < 1);
    this.sens.rotation.z += dt * 0.9 * this.tour; this.sens.scale.y = this.tour > 0 ? 1 : -1;
    this.feux.forEach((f, i) => { const s = f.scale.x + ((i === this.feuCible ? 1 : 0.001) - f.scale.x) * Math.min(1, dt * 7); f.scale.setScalar(s); f.visible = s > 0.02; f.rotation.y = Math.atan2(oeil.x - f.position.x, oeil.z - f.position.z); });
    for (const p of this.gens) p.avancer(dt, this.regard);
  }
}

/** Le Togo en relief, du golfe à la frontière nord, avec la personne à battre dans chaque ville. */
export class Route {
  constructor() { this.scene = new THREE.Scene(); this.gens = []; this.villes = ['lome', 'kpalime', 'atakpame', 'sokode', 'kara', 'dapaong']; }
  async charger(pause) {
    const qui = ['efoua', 'kossi', 'napo', 'rahima', 'essowe', 'huitieme'];
    const [carteTogo, ...gens] = await Promise.all([lire('togo'), ...qui.map(lire)]);
    const o = carteTogo.scene; this.scene.add(o);
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), matiere('CIEL', { vertexColors: false })); fond.rotation.x = -Math.PI / 2; fond.position.y = -0.02; this.scene.add(fond);
    this.fait = []; this.reste = []; const poses = [];
    o.traverse((m) => {
      if (!m.isMesh) return;
      const n = m.name;
      m.material = n.startsWith('fait') ? matiere('', { teinte: '#ffffff', glow: 1, vertexColors: false }) : n.startsWith('reste') ? matiere('', { teinte: '#000000', glow: 1, vertexColors: false }) : n === 'socle' ? matiere('CIEL', { vertexColors: false }) : matiere('DECOR', { part: n === 'relief' ? 0.35 : n === 'mer' ? 0.5 : 0.2 });
      const v = TOGO.villes[n];      // la petite maquette de chaque ville, posée à côté de sa personne
      if (v) { const g = new THREE.Group(); g.position.set(v[0] + 0.42, v[1], v[2] - 0.12); poses.push([g, m]); }
      if (n.startsWith('fait')) this.fait[+n.slice(5)] = m; if (n.startsWith('reste')) this.reste[+n.slice(6)] = m;
    });
    for (const [g, m] of poses) { this.scene.add(g); g.add(m); }
    for (const [i, g] of gens.entries()) {
      await pause(); const p = new Personne(g, qui[i], { ombre: false }), v = TOGO.villes[this.villes[i]];
      p.objet.position.set(v[0] + 0.02, v[1] + 0.02, v[2] - 0.05); p.objet.scale.setScalar(1.05); this.scene.add(p.objet); this.gens.push(p);
    }
  }
  lieu(i) { return new THREE.Vector3(...TOGO.villes[this.villes[i]]); }
  avancer(dt, ici, cible) {
    this.fait.forEach((m, i) => { m.visible = i < ici; this.reste[i].visible = i >= ici; });
    this.gens.forEach((p, i) => { p.objet.visible = i - ici < 2.2 && i - ici > -0.55; if (p.objet.visible) p.avancer(dt, cible); });
  }
}
