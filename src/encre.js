// Le rendu du jeu, refait pour le web : aplats à deux tons, ombres semées de carreaux, trait d'encre tremblé.
// Chaque matière écrit deux images : la couleur, puis (normale, identité, distance), d'où l'on tire le trait.
import * as THREE from 'three';

export const COULEURS = {
  carreau: { ciel: '#ffc11f', sol: '#f0912b', clair: [1.0, 0.95, 0.84], ombre: [0.50, 0.28, 0.46], voile: 0.35 },
  coeur: { ciel: '#ff6a55', sol: '#d8403c', clair: [1.0, 0.90, 0.84], ombre: [0.46, 0.17, 0.34], voile: 0.45 },
  trefle: { ciel: '#8fd9a3', sol: '#37a06c', clair: [0.97, 1.0, 0.88], ombre: [0.18, 0.36, 0.42], voile: 0.40 },
  pique: { ciel: '#2c35a0', sol: '#20267d', clair: [0.60, 0.62, 1.0], ombre: [0.17, 0.17, 0.52], voile: 0.55 },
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
  U.uVoile.value = c.voile; U.uLampe.value = nom === 'pique' ? 1 : 0.12;
}

const SOMMET = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform float uFlamme, uTemps;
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
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 c = vC.rgb * uTeinte;
  float id = uId;
  #ifdef HABIT
    int fente = int(round(vC.r * 15.0)), dessin = int(round(vC.b * 7.0));
    c = couleurs[fente];
    if (dessin > 0) c = mix(c, couleurs[fente == 5 ? 2 : 5], clamp(motif(dessin, vUv), 0.0, 1.0));
    c = max(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.4), 0.0) * mix(0.72, 1.0, smoothstep(0.55, 0.75, vC.g));
  #endif
  #ifdef OMBRE_PORTEE
    vec3 s = uSol * uOmbre;
    s = mix(s, s * 1.55 + 0.01, carreaux(uTrame));
    o0 = vec4(ecran(s), 1.0); o1 = vec4((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy * 0.5 + 0.5, 3.0 / 255.0, vD); return;
  #endif
  #ifdef IMAGE
    vec4 t = texture(uCarte, vUv);
    if (t.a < 0.5) discard;
    o0 = vec4(t.rgb * mix(vec3(1.0), min(uClair * 1.12, 1.0), uPart), 1.0); o1 = vec4(vNv.xy * 0.5 + 0.5, id, vD); return;
  #endif
  // Le décor se range derrière les gens : il prend la couleur du ciel, d'autant plus qu'il est loin.
  float loin = clamp((vD - 3.0) / 16.0, 0.0, 1.0);
  #ifdef DECOR
    float gris = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(c, mix(uSol, uCiel, 0.4) * (0.35 + 1.25 * gris), uVoile * uPart);
  #endif
  #ifdef SOL
    c = uSol;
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
    r = mix(r, uCiel, loin * 0.72 * uPart);
  #endif
  #ifdef SOL
    r = mix(r, uCiel, smoothstep(5.0, 22.0, vD));
  #endif
  #ifdef LAMPE
    r = mix(r, vec3(1.0, 0.72, 0.22), step(0.45, min(c.r, min(c.g, c.b))) * step(0.5, uLampe));
  #endif
  r = mix(r, uTeinte * vC.rgb, uGlow);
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
uniform sampler2D a0, a1, b0, b1; uniform vec2 uTaille, uCentre; uniform float uTour, uFront, uTrait, uDouble, uLoin;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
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
    this.rendu.outputColorSpace = THREE.LinearSRGBColorSpace; this.rendu.autoClear = false;
    const cible = () => new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, samples: matchMedia('(pointer: coarse)').matches ? 2 : 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = cible(); this.b = cible();
    this.plat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const plein = (f, u) => { const s = new THREE.Scene(), m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PASSE_S, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); return s; };
    this.ciel = plein(CIEL_F, U);
    this.u = { a0: { value: null }, a1: { value: null }, b0: { value: null }, b1: { value: null }, uTaille: { value: new THREE.Vector2() }, uCentre: { value: new THREE.Vector2(0.5, 0.4) }, uTour: { value: 0 }, uFront: { value: 1 }, uTrait: { value: 2 }, uDouble: { value: 0 }, uLoin: { value: 1 } };
    this.plume = plein(PLUME_F, this.u);
  }
  tailler(l, h, dpr) {
    this.rendu.setPixelRatio(dpr); this.rendu.setSize(l, h, false);
    const L = Math.round(l * dpr), H = Math.round(h * dpr);
    this.a.setSize(L, H); this.b.setSize(L, H); this.u.uTaille.value.set(L, H);
    this.u.uTrait.value = Math.max(1.2, Math.min(2.5, l / 620)) * dpr; U.uTrame.value = 7 * dpr;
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
