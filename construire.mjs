// node construire.mjs            → fabrique dist/
// node construire.mjs --serveur  → fabrique puis sert dist/ sur http://localhost:9024
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';
import QR from 'qrcode';

const SITE = 'https://8americaintg.5.75.167.174.sslip.io/';
const V = JSON.parse(readFileSync('src/version.json', 'utf8'));      // copie de build/publication/version.json du jeu

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
const nom = (f, ext) => `${ext === 'js' ? 'site' : 'style'}-${createHash('sha256').update(f).digest('hex').slice(0, 8)}.${ext}`;
const sortie = await build({ entryPoints: ['src/main.js', 'src/site.css'], bundle: true, minify: !process.env.CLAIR, format: 'esm', target: 'es2022', write: false, outdir: 'x', external: ['/polices/*', 'polices/*', 'images/*'], legalComments: 'none' });
let page = readFileSync('src/index.html', 'utf8');
for (const f of sortie.outputFiles) { const ext = extname(f.path).slice(1), n = nom(f.contents, ext); writeFileSync(join('dist', n), f.contents); page = page.replace(ext === 'js' ? '%JS%' : '%CSS%', n); console.log(n, Math.round(f.contents.length / 1024), 'Ko'); }
const mo = (o) => String(Math.round(o / 1e6));
const fiche = { '@context': 'https://schema.org', '@type': 'VideoGame', name: '8 Américain — Version Togolaise', description: 'Le 8 Américain comme on le joue au Togo, en 3D.', url: SITE, image: SITE + 'images/partage.jpg', inLanguage: 'fr', genre: 'Jeu de cartes', gamePlatform: ['Windows', 'Android'], operatingSystem: 'Windows, Android', applicationCategory: 'GameApplication', softwareVersion: V.version, numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 8 }, offers: { '@type': 'Offer', price: 0, priceCurrency: 'XOF' } };
const code = (await QR.toString(SITE + '#jeu', { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })).replace('<svg ', '<svg aria-hidden="true" ');
for (const [k, v] of Object.entries({ SITE, V: V.version, EXE_MO: mo(V.windows.octets), APK_MO: mo(V.android.octets), EXE_SHA: V.windows.sha256, APK_SHA: V.android.sha256, QR: code, FICHE: JSON.stringify(fiche) })) page = page.replaceAll(`%${k}%`, () => v);
const reste = page.match(/%[A-Z_]{1,8}%/); if (reste) throw new Error('Repère non rempli : ' + reste[0]);
writeFileSync('dist/index.html', page);
writeFileSync('dist/404.html', readFileSync('src/404.html', 'utf8').replaceAll('%CSS%', page.match(/style-\w+\.css/)[0]));
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}</loc></url></urlset>\n`);

if (process.argv.includes('--serveur')) {
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
  createServer((q, r) => { let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('\\') || f.endsWith('/')) f += 'index.html'; if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404, { 'content-type': T['.html'] }); return r.end(readFileSync('dist/404.html')); } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(+(process.env.PORT ?? 9024), '127.0.0.1', () => console.log('http://localhost:9024'));
}
