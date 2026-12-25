// node construire.mjs            → fabrique dist/
// node construire.mjs --serveur  → fabrique puis sert dist/ sur http://localhost:9024
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';
import QR from 'qrcode';
import { ENSEIGNES } from './src/signes.js';

const SITE = 'https://8americaintg.5.75.167.174.sslip.io/';

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
const V = JSON.parse(readFileSync('src/version.json', 'utf8'));      // copie de build/publication/version.json du jeu
const empreinte = (f) => createHash('sha256').update(f).digest('hex').slice(0, 8);
const compiler = async (entree, prefixe, ext) => {
  const { outputFiles: [f] } = await build({ entryPoints: [entree], bundle: true, minify: !process.env.CLAIR, format: 'esm', target: 'es2022', write: false, outdir: 'x', external: ['polices/*', 'images/*'], legalComments: 'none' });
  const n = `${prefixe}-${empreinte(f.contents)}.${ext}`; writeFileSync(join('dist', n), f.contents); console.log(n, Math.round(f.contents.length / 1024), 'Ko'); return n;
};
const mo = (o) => String(Math.round(o / 1e6));
const fiche = { '@context': 'https://schema.org', '@type': 'VideoGame', name: '8 Américain — Version Togolaise', description: 'Le 8 Américain comme on le joue au Togo, en 3D.', url: SITE, image: SITE + 'images/partage.jpg', inLanguage: 'fr', genre: 'Jeu de cartes', gamePlatform: ['Windows', 'Android'], operatingSystem: 'Windows, Android', applicationCategory: 'GameApplication', softwareVersion: V.version, numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 8 }, offers: { '@type': 'Offer', price: 0, priceCurrency: 'XOF' } };
const code = (await QR.toString(SITE + '#jeu', { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })).replace('<svg ', '<svg aria-hidden="true" ');
const valeurs = { SITE, V: V.version, V_EXE: V.windows.version ?? V.version, V_APK: V.android.version ?? V.version, EXE_MO: mo(V.windows.octets), APK_MO: mo(V.android.octets), EXE_SHA: V.windows.sha256, APK_SHA: V.android.sha256, EXE_URL: V.windows.url, APK_URL: V.android.url, QR: code, FICHE: JSON.stringify(fiche),
  CSS: await compiler('src/site.css', 'style', 'css'), JS: await compiler('src/main.js', 'site', 'js'), FOND: await compiler('src/fond.js', 'fond', 'js') };
for (const f of ['index.html', '404.html', 'mentions.html']) {
  let page = readFileSync('src/' + f, 'utf8').replace(/<i data-signe="(\w+)"><\/i>/g, (_, s) => `<i><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="${ENSEIGNES[s]}"/></svg></i>`);
  for (const [k, v] of Object.entries(valeurs)) page = page.replaceAll(`%${k}%`, () => v);
  const reste = page.match(/%[A-Z_]{1,8}%/); if (reste) throw new Error(`${f} : repère non rempli ${reste[0]}`);
  const texte = page.match(/data-nouveautes="([^"]+)"/); if (texte && texte[1] !== V.version) throw new Error(`Les nouveautés décrivent la version ${texte[1]}, le jeu est en ${V.version}`);
  writeFileSync('dist/' + f, page);
}
const lire = (f) => readFileSync(f, 'utf8').replaceAll('\r\n', '\n').trim();
const textes = [['three.js', 'node_modules/three/LICENSE'], ['meshoptimizer', 'node_modules/meshoptimizer/LICENSE.md'], ['Dela Gothic One', 'public/polices/OFL-dela-gothic-one.txt'], ['Andika', 'public/polices/OFL-andika.txt']].map(([n, f]) => `== ${n} ==\n\n${lire(f)}\n`).join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;');
writeFileSync('dist/licences.html', `<!doctype html><html lang="fr" data-couleur="pique"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Licences, 8 Américain</title><link rel="stylesheet" href="${valeurs.CSS}"></head><body class="perdue"><main class="carte"><h1>Licences</h1><pre>${textes}</pre><a class="bouton" href="./">Revenir à la table</a></main></body></html>`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url></urlset>\n`);

if (process.argv.includes('--serveur')) {
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg' };
  // Les mêmes en-têtes de sécurité qu'en ligne : ce qu'ils bloquent se voit dès le poste.
  const entetes = Object.fromEntries([...readFileSync('securite.conf', 'utf8').matchAll(/^add_header (\S+) "([^"]+)"/gm)].map((m) => [m[1], m[2]]));
  createServer((q, r) => { for (const [k, v] of Object.entries(entetes)) if (k !== 'Strict-Transport-Security') r.setHeader(k, v); let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('\\') || f.endsWith('/')) f += 'index.html'; if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404, { 'content-type': T['.html'] }); return r.end(readFileSync('dist/404.html')); } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(+(process.env.PORT ?? 9024), '127.0.0.1', () => console.log('http://localhost:9024'));
}
