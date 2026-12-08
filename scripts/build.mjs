// Tüm simülasyonları derler ve GitHub Pages için site/ klasörünü üretir.
// Kullanım: npm ci && node scripts/build.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site');
const catalog = JSON.parse(readFileSync(path.join(root, 'apps/catalog.json'), 'utf8'));
const only = process.argv[2]; // isteğe bağlı: tek grup/varyant (ör. 1-dairesel-arena/v1-nexusboxlab)

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, 'sims'), { recursive: true });
cpSync(path.join(root, 'hub'), out, { recursive: true });

const vite = path.join(root, 'node_modules/vite/bin/vite.js');
const bridgeTag = '<script src="../bridge.js"></script>';

for (const g of catalog.groups) {
  for (const v of g.variants) {
    const rel = `${g.id}/${v.id}`;
    if (only && !rel.startsWith(only)) continue;
    const dir = path.join(root, 'apps', rel);
    const dist = path.join(root, '.build', rel);
    console.log(`▶ ${rel}`);
    execFileSync(process.execPath, [vite, 'build', '--logLevel', 'error', '--outDir', dist, '--emptyOutDir'], {
      cwd: dir,
      stdio: 'inherit',
    });
    let html = readFileSync(path.join(dist, 'index.html'), 'utf8');
    // Köprü, uygulamanın kendi kodundan ÖNCE çalışmalı
    html = html.replace(/<head>/i, `<head>\n${bridgeTag}`);
    writeFileSync(path.join(out, 'sims', `${g.id}--${v.id}.html`), html);
    v.file = `sims/${g.id}--${v.id}.html`;
    v.thumb = existsSync(path.join(root, 'hub/thumbs', `${g.id}--${v.id}.jpg`)) ? `thumbs/${g.id}--${v.id}.jpg` : null;
  }
}

writeFileSync(path.join(out, 'catalog.json'), JSON.stringify(catalog, null, 2));
writeFileSync(path.join(out, '.nojekyll'), '');
console.log('✔ site/ hazır');
