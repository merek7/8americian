// Les personnages du jeu : leurs habits, leurs gestes, leur visage et leurs cartes en main.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { matiere } from './encre.js';
import { paquet, CH } from './cartes.js';
import CHAMPIONS from './brut/champions.json';

// Reprises de game/core/visage.gd : sourcils (hauteur, pente), yeux, sourire, moue, bouche ouverte.
const HUMEURS = {
  calme: [0, 0, 0.96, 0.75, 0, 0], joie: [0.009, -5, 0.86, 0, 0, 1], malin: [0.003, 9, 0.66, 1, 0, 0],
  doute: [0.004, -9, 0.72, 0, 0.8, 0], colere: [-0.008, 20, 0.70, 0, 1.2, 0], surprise: [0.016, -3, 1.06, 0, 0, 0.6],
};
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const borne = THREE.MathUtils.clamp;

export class Personne {
  constructor(gltf, nom, { cartes = 0, pose = 'idle', ombre = true } = {}) {
    this.nom = nom;
    this.objet = clone(gltf.scene);
    const habits = matiere('HABIT', { couleurs: CHAMPIONS[nom].couleurs.map((c) => new THREE.Vector3(...c)) });
    this.os = {}; this.repos = {};
    const maillages = [];
    this.objet.traverse((o) => {
      if (o.isBone) { this.os[o.name] = o; this.repos[o.name] = { p: o.position.clone(), q: o.quaternion.clone() }; }
      if (o.isMesh) maillages.push(o);
    });
    for (const m of maillages) {
      m.frustumCulled = false;
      m.material = m.isSkinnedMesh ? habits : matiere('');
      if (!ombre) continue;
      const s = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, matiere('OMBRE_PORTEE')) : new THREE.Mesh(m.geometry, matiere('OMBRE_PORTEE'));
      if (m.isSkinnedMesh) s.bind(m.skeleton, m.bindMatrix);
      s.frustumCulled = false; s.position.copy(m.position); s.quaternion.copy(m.quaternion); s.scale.copy(m.scale); m.parent.add(s);
    }
    this.mixer = new THREE.AnimationMixer(this.objet);
    this.gestes = Object.fromEntries(gltf.animations.map((a) => [a.name, this.mixer.clipAction(a)]));
    this.pose = this.gestes[pose]; this.pose.play(); this.pose.time = Math.random() * this.pose.getClip().duration;
    this.mixer.timeScale = 0.9 + Math.random() * 0.2;
    this.mixer.addEventListener('finished', (e) => { e.action.fadeOut(0.25); this.pose.reset().fadeIn(0.25).play(); });
    this.etat = [...HUMEURS.calme]; this.voulu = HUMEURS.calme; this.retour = 0; this.clin = Math.random() * 4; this.cou = new THREE.Vector2();
    if (cartes) this._cartes(cartes);
  }
  /** Le nombre de cartes tenues en éventail. */
  tenir(nb) { if (nb !== this.nb) this._cartes(nb); }
  _cartes(nb) {
    const main = this.os.cartes_g; if (!main) return;
    this.nb = nb; if (this.eventail) { main.remove(this.eventail); this.eventail.geometry.dispose(); this.eventail = null; }
    if (!nb) return;
    const pas = THREE.MathUtils.degToRad(Math.min(11, 74 / Math.max(nb - 1, 1)));
    main.add(this.eventail = paquet(Array.from({ length: nb }, (_, i) => {
      const a = (i - (nb - 1) / 2) * pas, p = new THREE.Vector3(0, CH / 2 - 0.009, 0).applyEuler(E.set(0, 0, -a)); p.z += (i - (nb - 1) / 2) * 0.0011;
      return new THREE.Matrix4().makeRotationZ(-a).setPosition(p);
    })));
  }
  geste(nom, humeur, duree = 2.2) {
    const g = this.gestes[nom];
    if (g && g !== this.pose) { g.reset().setLoop(THREE.LoopOnce).fadeIn(0.14).play(); g.clampWhenFinished = true; this.pose.fadeOut(0.14); }
    if (humeur) { this.voulu = HUMEURS[humeur]; this.retour = duree; }
  }
  /** cible : point du monde que la personne regarde, ou null. */
  avancer(dt, cible) {
    const { tete } = this.os;
    tete.quaternion.copy(this.repos.tete.q);
    this.mixer.update(dt);
    if ((this.retour -= dt) < 0) this.voulu = HUMEURS.calme;
    const k = Math.min(1, dt * 9);
    for (let i = 0; i < 6; i++) this.etat[i] += (this.voulu[i] - this.etat[i]) * k;
    let x = 0, y = 0;
    if (cible) {
      this.objet.updateWorldMatrix(true, false);
      V.copy(cible); this.objet.worldToLocal(V); V.y -= 0.5;
      x = borne(Math.atan2(V.x, V.z), -0.8, 0.8); y = borne(-Math.atan2(V.y, Math.hypot(V.x, V.z)), -0.35, 0.4);
    }
    this.cou.x += (x - this.cou.x) * Math.min(1, dt * 4); this.cou.y += (y - this.cou.y) * Math.min(1, dt * 4);
    tete.quaternion.multiply(Q.setFromEuler(E.set(this.cou.y, this.cou.x, 0, 'YXZ')));
    if ((this.clin -= dt) < -0.16) this.clin = 1.8 + Math.random() * 3.7;
    const ferme = Math.sin(borne(-this.clin / 0.16, 0, 1) * Math.PI);
    const [haut, pente, ouvert, sourire, moue, ouverte] = this.etat;
    for (const c of ['_g', '_d']) {
      this.os['paupiere' + c].scale.y = borne(1.06 - ouvert * (1 - ferme), 0.08, 1);
      const s = this.os['sourcil' + c]; s.position.copy(this.repos['sourcil' + c].p); s.position.y += haut - 0.004 * ferme; s.position.z += 0.002;
      s.rotation.set(0, 0, THREE.MathUtils.degToRad(pente * (c === '_g' ? 1 : -1)));
      const p = this.os['pupille' + c]; p.position.copy(this.repos['pupille' + c].p); p.position.x += borne(x - this.cou.x, -0.5, 0.5) * 0.014;
    }
    const o = ouverte > 0.2, m = !o && moue > sourire, r = (v) => Math.max(v, 0.001);
    this.os.bouche_joie.scale.set(r(o || m ? 0 : sourire), r(o || m ? 0 : sourire), 1);
    this.os.bouche_moue.scale.set(r(m ? moue : 0), r(m ? moue : 0), 1);
    this.os.bouche_ouverte.scale.set(o ? 0.75 + 0.35 * ouverte : 0.001, o ? ouverte : 0.001, 1);
  }
}
