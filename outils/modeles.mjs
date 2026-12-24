// Prépare les modèles du jeu pour le site : fusion, quantification, compression meshopt.
//   node outils/modeles.mjs        (après tools/site/exporter_champions.gd, qui écrit src/brut/)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, quantize, meshopt, weld, mergeDocuments, unpartition, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const JEU = '../game/assets/';
const DECOR = ['table_de_jeu', 'cathedrale', 'maison_coloniale', 'immeuble_jaune', 'immeuble_blanc', 'cocotier_a', 'cocotier_b', 'parasol_rouge', 'parasol_bleu', 'lampe_tempete', 'tabouret_taille', 'taxi', 'coin_efoua', 'lampadaire', 'manguier', 'etal_fruits', 'bougainvillier'];

const compresser = async (doc, sortie, simplifie = 0) => {
  const suite = [dedup(), weld(), resample(), prune({ keepAttributes: true, keepLeaves: true })];
  if (simplifie) suite.push(simplify({ simplifier: MeshoptSimplifier, ratio: simplifie, error: 0.0015 }));
  suite.push(unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 14 }));
  await doc.transform(...suite);
  await io.write(sortie, doc);
  console.log(sortie, Math.round(statSync(sortie).size / 1024), 'Ko');
};

const sansTangentes = (d) => { for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setAttribute('TANGENT', null); return d; };
const decor = await io.read(`${JEU}togo/${DECOR[0]}.glb`);
for (const nom of DECOR.slice(1)) mergeDocuments(decor, await io.read(`${JEU}togo/${nom}.glb`));
const scenes = decor.getRoot().listScenes();
scenes.forEach((s, i) => {
  const groupe = decor.createNode('d_' + DECOR[i]);
  s.listChildren().forEach((n) => { s.removeChild(n); groupe.addChild(n); });
  scenes[0].addChild(groupe);
  if (i) s.dispose();
});
await compresser(decor, 'public/modeles/decor.glb');
await compresser(await io.read(`${JEU}carte/togo.glb`), 'public/modeles/togo.glb');
for (const f of readdirSync('src/brut').filter((f) => f.endsWith('.glb'))) await compresser(sansTangentes(await io.read(`src/brut/${f}`)), `public/modeles/${f}`);
