// Le rendu du jeu, refait pour le web : aplats à deux tons, ombres semées de carreaux, trait d'encre tremblé.
// Chaque matière écrit deux images : la couleur, puis (normale, identité, distance), d'où l'on tire le trait.
import * as THREE from 'three';

// Quatre lieux du Togo, chacun avec un ciel et un sol qui s'opposent : jamais une seule teinte partout.
export const COULEURS = {
  coeur: { ciel: '#9fd3e3', sol: '#c25f48', clair: [1.0, 0.97, 0.92], ombre: [0.43, 0.30, 0.52], voile: 0.10 },    // Lomé, le matin : ciel de lagune, terre rouge
  trefle: { ciel: '#d3ecdf', sol: '#4a9a68', clair: [0.98, 1.0, 0.94], ombre: [0.24, 0.38, 0.46], voile: 0.12 },   // Kpalimé : brume et collines
  carreau: { ciel: '#f6a99a', sol: '#7a4b86', clair: [1.0, 0.90, 0.86], ombre: [0.36, 0.24, 0.52], voile: 0.22 },  // Le soir au bord de la mer
  pique: { ciel: '#2c35a0', sol: '#20267d', clair: [0.60, 0.62, 1.0], ombre: [0.17, 0.17, 0.52], voile: 0.55 },    // La nuit, à la lampe
};

const lin = (h) => new THREE.Color(h);
export const U = {
  uClair: { value: new THREE.Vector3() }, uOmbre: { value: new THREE.Vector3() },
  uCiel: { value: new THREE.Color() }, uSol: { value: new THREE.Color() },
  uVoile: { value: 0 }, uLampe: { value: 0 }, uLampePos: { value: new THREE.Vector3(0, 0.62, 0) },
  uJour: { value: new THREE.Vector3(-0.55, 0.72, 0.62).normalize() }, uTemps: { value: 0 }, uTrame: { value: 9 },
};
export function peindre(nom) {
  const c = COULEURS[nom];
  U.uClair.value.fromArray(c.clair); U.uOmbre.value.fromArray(c.ombre);
  U.uCiel.value.copy(lin(c.ciel)); U.uSol.value.copy(lin(c.sol));
  U.uVoile.value = c.voile; U.uLampe.value = nom === 'pique' ? 1 : 0;
}

const SOMMET = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uFlamme, uTemps;
#ifdef FUSION
  in vec3 aInfo; flat out vec3 vInfo;
#endif
out vec4 vC; out vec2 vUv; out vec3 vN; out vec3 vNv; out vec3 vP; out float vD;
void main() {
  #ifdef USE_COLOR_ALPHA
    vC = color;
  #elif defined(USE_COLOR)
    vC = vec4(color, 1.0);
  #else
    vC = vec4(1.0);
  #endif
  vUv = uv;
  #ifdef FUSION
    vInfo = aInfo;
  #endif
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  transformed.xz += uFlamme * position.y * position.y * vec2(sin(uTemps * 10.0 - position.y * 8.0 + modelMatrix[3].x * 40.0) * 0.16, 0.0);
  transformed.y *= 1.0 + uFlamme * 0.10 * sin(uTemps * 13.0 + modelMatrix[3].x * 60.0);
  vec4 monde = modelMatrix * vec4(transformed, 1.0);
  vP = monde.xyz;
  #ifdef OMBRE_PORTEE
    // L'ombre portée est le modèle lui-même, couché au sol dans l'axe du soleil : un bord franc, comme à l'encre.
    monde.xyz -= vec3(-0.55, 0.72, 0.62) * (monde.y - 0.004) / 0.72;
    vP = monde.xyz;
  #endif
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vNv = normalize(normalMatrix * objectNormal);
  vec4 vue = viewMatrix * monde;
  vD = -vue.z;
  gl_Position = projectionMatrix * vue;
}`;

const FOND = /* glsl */`
precision highp float;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
in vec4 vC; in vec2 vUv; in vec3 vN; in vec3 vNv; in vec3 vP; in float vD;
#ifdef FUSION
  flat in vec3 vInfo;      // plusieurs objets en un seul envoi : identité, part de voile, éclat propre
#endif
uniform vec3 uClair, uOmbre, uCiel, uSol, uJour, uLampePos, uTeinte;
uniform float uVoile, uLampe, uTrame, uId, uPart, uGlow;
uniform vec3 couleurs[16];
uniform sampler2D uCarte;
vec3 ecran(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float carreaux(float taille) { vec2 p = gl_FragCoord.xy / taille; p = abs(fract(p) - 0.5); return step(p.x + p.y * 0.72, 0.17); }
float motif(int m, vec2 uv) {
  vec2 p = fract(uv) - 0.5;
  if (m == 1) { float d = abs(p.x) + abs(p.y); return step(d, 0.42) - step(d, 0.28) + step(d, 0.13); }
  if (m == 2) return step(0.62, fract(uv.x * 2.0));
  if (m == 3) { float r = length(p); return step(r, 0.36) - step(r, 0.22) + step(r, 0.10); }
  if (m == 4) return step(0.5, fract(uv.x)) * step(0.5, fract(uv.y)) + step(0.92, fract(uv.x + 0.25));
  if (m == 5) { vec2 q = vec2(fract(uv.x + 0.5 * floor(uv.y)) - 0.5, fract(uv.y)); return step(0.60, fract(length(q) * 2.4)) * step(length(q), 0.95); }
  return 0.0;
}
// La place : un rond de terre battue, clair, sous la table et ses joueurs.
vec3 terre(vec2 p) { return mix(uSol, vec3(0.93, 0.83, 0.74) * mix(vec3(1.0), uSol * 1.6 + 0.35, 0.35) * mix(1.0, 0.34, step(0.5, uLampe)), step(length(p - vec2(0.0, 0.05)), 1.72)); }
void main() {
  #ifdef CIEL
    o0 = vec4(ecran(uCiel), 1.0); o1 = vec4(0.5, 0.5, 0.0, 400.0); return;
  #endif
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 c = vC.rgb * uTeinte;
  float id = uId, part = uPart, eclat = uGlow;
  #ifdef FUSION
    id = vInfo.x; part = vInfo.y; eclat = vInfo.z;
  #endif
  #ifdef HABIT
    int fente = int(round(vC.r * 15.0)), dessin = int(round(vC.b * 7.0));
    c = couleurs[fente];
    if (dessin > 0) c = mix(c, couleurs[fente == 5 ? 2 : 5], clamp(motif(dessin, vUv), 0.0, 1.0));
    c = max(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.4), 0.0) * mix(0.72, 1.0, smoothstep(0.55, 0.75, vC.g));
  #endif
  #ifdef OMBRE_PORTEE
    vec3 s = terre(vP.xz) * uOmbre;
    s = mix(s, s * 1.55 + 0.01, carreaux(uTrame));
    o0 = vec4(ecran(s), 1.0); o1 = vec4((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy * 0.5 + 0.5, 3.0 / 255.0 + step(length(vP.xz - vec2(0.0, 0.05)), 1.72) * 0.012, vD); return;
  #endif
  #ifdef IMAGE
    vec4 t = texture(uCarte, vUv);
    if (t.a < 0.5) discard;
    o0 = vec4(t.rgb * mix(vec3(1.0), min(uClair * 1.12, 1.0), part), 1.0); o1 = vec4(vNv.xy * 0.5 + 0.5, id, vD); return;
  #endif
  // Le décor se range derrière les gens : il prend la couleur du ciel, d'autant plus qu'il est loin.
  float loin = clamp((vD - 3.0) / 16.0, 0.0, 1.0);
  #ifdef DECOR
    float gris = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(c, mix(uSol, uCiel, 0.4) * (0.35 + 1.25 * gris), uVoile * part);
  #endif
  #ifdef SOL
    c = terre(vP.xz);
    id += step(length(vP.xz - vec2(0.0, 0.05)), 1.72) * 0.012;
  #endif
  float k = smoothstep(0.52, 0.55, dot(n, uJour) * 0.5 + 0.5);
  vec3 sombre = c * uOmbre;
  #ifndef HABIT
    sombre = mix(sombre, sombre * 1.5 + 0.006, carreaux(uTrame) * (1.0 - loin));
  #endif
  vec3 r = mix(sombre, c * uClair, k);
  // La lampe-tempête, qui ne compte vraiment que la nuit.
  vec3 l = uLampePos - vP; float d2 = dot(l, l);
  float g = smoothstep(0.50, 0.56, dot(n, normalize(l)) * 0.5 + 0.5) * smoothstep(3.4, 0.2, d2);
  r += c * vec3(1.35, 0.92, 0.45) * uLampe * smoothstep(0.10, 0.14, g) * mix(0.45, 1.0, smoothstep(0.4, 0.44, g));
  #ifdef DECOR
    r = mix(r, uCiel, loin * 0.5 * part);
  #endif
  #ifdef SOL
    r = mix(r, uCiel, smoothstep(9.0, 26.0, vD));
  #endif
  #ifdef LAMPE
    r = mix(r, vec3(1.0, 0.72, 0.22), step(0.45, min(c.r, min(c.g, c.b))) * step(0.5, uLampe));
  #endif
  r = mix(r, uTeinte * vC.rgb, eclat);
  o0 = vec4(ecran(r), 1.0);
  o1 = vec4(vNv.xy * 0.5 + 0.5, id, vD);
}`;

let numero = 3;
/** @param opts genre: 'HABIT'|'DECOR'|'SOL'|'IMAGE'|'OMBRE_PORTEE'|'' */
export function matiere(genre = '', opts = {}) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: SOMMET, fragmentShader: FOND, defines: genre ? { [genre]: '' } : {},
    side: opts.side ?? THREE.DoubleSide, vertexColors: opts.vertexColors ?? true,
    uniforms: {
      ...U, uId: { value: opts.id ?? ((numero = (numero + 1) % 250) + 4) / 255 }, uTeinte: { value: new THREE.Color(opts.teinte ?? '#ffffff') },
      uPart: { value: opts.part ?? 1 }, uGlow: { value: opts.glow ?? 0 }, uFlamme: { value: opts.flamme ?? 0 },
      couleurs: { value: opts.couleurs ?? Array.from({ length: 16 }, () => new THREE.Vector3(1, 1, 1)) }, uCarte: { value: opts.image ?? null },
    },
  });
  if (genre === 'OMBRE_PORTEE') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -1; }
  return m;
}

const PASSE_S = 'out vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const CIEL_F = /* glsl */`
precision highp float; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; in vec2 v; uniform vec3 uCiel;
vec3 ecran(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() { o0 = vec4(ecran(uCiel), 1.0); o1 = vec4(0.5, 0.5, 0.0, 400.0); }`;
const PLUME_F = /* glsl */`
precision highp float;
out vec4 sortie; in vec2 v;
uniform sampler2D a0, a1, b0, b1, uBruit; uniform vec2 uTaille, uCentre; uniform float uTour, uFront, uTrait, uDouble, uLoin;
float bruit(vec2 p) { return textureLod(uBruit, p / 64.0, 0.0).r; }
vec3 dessin(sampler2D t0, sampler2D t1, vec2 uv) {
  vec2 px = 1.0 / uTaille;
  vec2 q = uv * uTaille / (uTrait * 11.0) + uTour * 17.0;
  vec2 w = uv + (vec2(bruit(q), bruit(q + 31.0)) - 0.5) * px * uTrait * 1.3;      // la main tremble
  float gros = uTrait * mix(1.0, 0.6, smoothstep(2.2, 7.0, texture(t1, w).a * uLoin)) * (0.45 + 0.75 * bruit(uv * uTaille / (uTrait * 34.0) + uTour * 5.0));
  vec4 c = texture(t1, w), x = texture(t1, w + vec2(px.x, 0.0) * gros), y = texture(t1, w + vec2(0.0, px.y) * gros);
  vec4 x2 = texture(t1, w - vec2(px.x, 0.0) * gros * 0.6), y2 = texture(t1, w - vec2(0.0, px.y) * gros * 0.6);
  float pres = min(c.a, min(min(x.a, y.a), min(x2.a, y2.a)));
  // Écart à la pente : un sol vu en rase-mottes est lisse, il ne doit pas prendre d'encre.
  float ecart = max(abs(x.a - c.a + (x2.a - c.a) / 0.6), abs(y.a - c.a + (y2.a - c.a) / 0.6)) / pres;
  float autre = step(0.0025, max(max(abs(x.b - c.b), abs(y.b - c.b)), max(abs(x2.b - c.b), abs(y2.b - c.b))));
  // Le contour porte le dessin ; un pli à l'intérieur d'une forme n'est qu'un trait fin.
  vec4 f1 = texture(t1, w + vec2(px.x, px.y) * uTrait * 0.45);
  float pli = length(f1.xy - c.xy);
  float e = max(max(smoothstep(0.045, 0.08, ecart), smoothstep(0.42, 0.62, pli) * 0.8), autre);
  vec3 col = texture(t0, uv).rgb;
  float loin = smoothstep(5.0, 30.0, pres);
  return mix(col, col * 0.06, e * (1.0 - loin));
}
void main() {
  vec3 c = dessin(a0, a1, v);
  if (uDouble > 0.5) {
    // Le coup de pinceau : le nouveau monde mange l'ancien depuis la carte posée.
    vec2 r = (v - uCentre) * vec2(uTaille.x / uTaille.y, 1.0);
    float an = atan(r.y, r.x);
    float bord = length(r) + (bruit(vec2(an * 5.0, 3.0)) - 0.5) * 0.16 + (bruit(r * 26.0) - 0.5) * 0.05;
    float f = uFront * 2.6;
    if (bord > f) c = dessin(b0, b1, v);
    c = mix(c, vec3(0.0), smoothstep(0.035, 0.02, abs(bord - f)) * step(0.001, uFront) * step(uFront, 0.999));
  }
  sortie = vec4(c, 1.0);
}`;

export class Planche {
  constructor(toile) {
    this.rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' });
    const g = this.rendu.getContext(), x = g.getExtension('WEBGL_debug_renderer_info');
    // Sans vraie carte graphique, une affiche fixe vaut mieux qu'une 3D à deux images par seconde.
    if (x && /swiftshader|llvmpipe|basic render/i.test(g.getParameter(x.UNMASKED_RENDERER_WEBGL))) throw new Error('rendu logiciel');
    this.rendu.debug.checkShaderErrors = false;      // relire les journaux de compilation bloque la page
    this.rendu.outputColorSpace = THREE.LinearSRGBColorSpace; this.rendu.autoClear = false;
    // Couleur sur 8 bits, seule la distance a besoin de précision : quatre fois moins de mémoire à remuer.
    const cible = () => { const c = new THREE.WebGLRenderTarget(4, 4, { count: 2, samples: 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); c.textures[1].type = THREE.HalfFloatType; return c; };
    const grains = new Uint8Array(64 * 64); for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 256;
    const bruit = new THREE.DataTexture(grains, 64, 64, THREE.RedFormat); bruit.wrapS = bruit.wrapT = THREE.RepeatWrapping; bruit.minFilter = bruit.magFilter = THREE.LinearFilter; bruit.needsUpdate = true;
    this.a = cible(); this.b = cible(); this.vus = new Set();
    this.plat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const plein = (f, u) => { const s = new THREE.Scene(), m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PASSE_S, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); return s; };
    this.ciel = plein(CIEL_F, U);
    this.u = { uBruit: { value: bruit }, a0: { value: null }, a1: { value: null }, b0: { value: null }, b1: { value: null }, uTaille: { value: new THREE.Vector2() }, uCentre: { value: new THREE.Vector2(0.5, 0.4) }, uTour: { value: 0 }, uFront: { value: 1 }, uTrait: { value: 2 }, uDouble: { value: 0 }, uLoin: { value: 1 } };
    this.plume = plein(PLUME_F, this.u);
  }
  tailler(l, h, dpr) {
    this.rendu.setPixelRatio(dpr); this.rendu.setSize(l, h, false);
    const L = Math.round(l * dpr), H = Math.round(h * dpr);
    this.a.setSize(L, H); this.b.setSize(L, H); this.u.uTaille.value.set(L, H);
    this.u.uTrait.value = Math.max(1.2, Math.min(2.5, l / 620)) * dpr; U.uTrame.value = 7 * dpr;
  }
  /** Compile tous les programmes de dessin sur des triangles témoins, pendant que les modèles se téléchargent. */
  async amorcer() {
    const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), os = new THREE.Bone(), sq = new THREE.Skeleton([os]);
    // [genre, fusion, squelette, couleurs par sommet (0 : aucune)]
    for (const [genre, fusion, squelette, teintes] of [['SOL', 0, 0, 0], ['DECOR', 1, 0, 3], ['', 1, 0, 3], ['LAMPE', 1, 0, 3], ['OMBRE_PORTEE', 0, 0, 3], ['OMBRE_PORTEE', 0, 0, 4], ['OMBRE_PORTEE', 0, 1, 4], ['HABIT', 0, 1, 4], ['', 0, 0, 4], ['', 0, 0, 0], ['IMAGE', 0, 0, 0], ['IMAGE', 1, 0, 0], ['CIEL', 0, 0, 0], ['DECOR', 0, 0, 4]]) {
      const g = new THREE.BufferGeometry(), at = (n, t) => g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(3 * t), t));
      at('position', 3); at('normal', 3); at('uv', 2); if (teintes) at('color', teintes); if (fusion) at('aInfo', 3);
      if (squelette) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4)); at('skinWeight', 4); }
      const m = matiere(genre, { vertexColors: teintes > 0 && genre !== 'SOL' }); if (fusion) m.defines.FUSION = '';
      const o = squelette ? new THREE.SkinnedMesh(g, m) : new THREE.Mesh(g, m); if (squelette) o.bind(sq); S.add(o);
    }
    await this.preparer(S, cam);
  }
  /** Prépare une scène par petites tranches, sans rien montrer : un programme de dessin par image, jamais tous d'un coup. */
  async preparer(scene, camera) {
    const R = this.rendu, attendre = () => new Promise((f) => requestAnimationFrame(f));
    R.setRenderTarget(this.a); const lots = [R.compileAsync(scene, camera), R.compileAsync(this.ciel, this.plat)];
    R.setRenderTarget(null); await Promise.all([...lots, R.compileAsync(this.plume, this.plat)]);
    const neufs = new Map(), images = new Set();
    scene.traverse((o) => {
      if (!o.isMesh) return; const m = o.material, c = o.geometry.attributes.color;
      const cle = Object.keys(m.defines ?? {}).join() + !!o.isSkinnedMesh + (m.vertexColors ? c?.itemSize ?? 0 : 0); if (!this.vus.has(cle)) neufs.set(cle, o);
      if (m.uniforms?.uCarte.value) images.add(m.uniforms.uCarte.value);
    });
    for (const i of images) { R.initTexture(i); await attendre(); }
    for (const [cle, o] of neufs) {
      const [masque, coupe, cadre] = [o.layers.mask, o.frustumCulled, camera.layers.mask]; o.layers.enable(5); o.frustumCulled = false; camera.layers.set(5);
      R.setRenderTarget(this.b); R.render(scene, camera); R.setRenderTarget(null);
      o.layers.mask = masque; o.frustumCulled = coupe; camera.layers.mask = cadre; this.vus.add(cle); await attendre();
    }
    R.setRenderTarget(this.b); R.render(scene, camera); R.setRenderTarget(null); await attendre();
  }
  _une(cible, vue) {
    peindre(vue.couleur); vue.avant?.();
    this.rendu.setRenderTarget(cible); this.rendu.clear();
    this.rendu.render(this.ciel, this.plat); this.rendu.render(vue.scene, vue.camera);
  }
  /** vue : ce qu'on montre ; ancienne : ce que le coup de pinceau recouvre (front de 0 à 1). */
  dessiner(vue, ancienne, front) {
    this._une(this.a, vue);
    if (ancienne) this._une(this.b, ancienne);
    this.u.a0.value = this.a.textures[0]; this.u.a1.value = this.a.textures[1];
    this.u.b0.value = this.b.textures[0]; this.u.b1.value = this.b.textures[1];
    this.u.uDouble.value = ancienne ? 1 : 0; this.u.uFront.value = front;
    this.rendu.setRenderTarget(null); this.rendu.render(this.plume, this.plat);
  }
}
