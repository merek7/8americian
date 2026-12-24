// node construire.mjs            → fabrique dist/
// node construire.mjs --serveur  → fabrique puis sert dist/ sur http://localhost:9024
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join } from 'node:path';

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
const nom = (f, ext) => `${ext === 'js' ? 'site' : 'style'}-${createHash('sha256').update(f).digest('hex').slice(0, 8)}.${ext}`;
const sortie = await build({ entryPoints: ['src/main.js', 'src/site.css'], bundle: true, minify: !process.env.CLAIR, format: 'esm', target: 'es2022', write: false, outdir: 'x', external: ['/polices/*', 'polices/*', 'images/*'], legalComments: 'none' });
let page = readFileSync('src/index.html', 'utf8');
for (const f of sortie.outputFiles) { const ext = extname(f.path).slice(1), n = nom(f.contents, ext); writeFileSync(join('dist', n), f.contents); page = page.replace(ext === 'js' ? '%JS%' : '%CSS%', n); console.log(n, Math.round(f.contents.length / 1024), 'Ko'); }
writeFileSync('dist/index.html', page);

if (process.argv.includes('--serveur')) {
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
  createServer((q, r) => { let f = join('dist', decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('\\') || f.endsWith('/')) f += 'index.html'; if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); r.end(readFileSync(f)); }).listen(+(process.env.PORT ?? 9024), '127.0.0.1', () => console.log('http://localhost:9024'));
}
