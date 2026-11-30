// Build para Netlify (o cualquier hosting estático): genera dist/ con
//   - frontend/public/ con plantillas e includes aplicados (frontend/site.mjs);
//   - el motor de cálculo (api/src) en dist/calc/, que corre en el navegador.
// Variables (en Netlify: Site configuration › Environment variables):
//   SITE_URL  dominio final, ej. https://electroins.com.ar. Si no está, usa la URL que da
//             Netlify (URL en producción, DEPLOY_PRIME_URL en previews).
//   GA4_ID    G-XXXXXXX (opcional). Sin él no se carga Google Analytics.
// Los deploys que no son de producción salen con noindex y robots.txt cerrado.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRenderer, PUBLIC_DIR, ENGINE_DIR } from '../frontend/site.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIST = join(ROOT, 'dist');
const { CONTEXT, URL: NETLIFY_URL, DEPLOY_PRIME_URL, SITE_URL, GA4_ID } = process.env;

const isProduction = !CONTEXT || CONTEXT === 'production';
const siteUrl = SITE_URL || (isProduction ? NETLIFY_URL : DEPLOY_PRIME_URL) || NETLIFY_URL || 'http://localhost:5173';
const render = createRenderer({ siteUrl, ga4Id: GA4_ID, noindex: !isProduction });

rmSync(DIST, { recursive: true, force: true });

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

let count = 0;
for (const file of walk(PUBLIC_DIR)) {
  const out = join(DIST, relative(PUBLIC_DIR, file));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, render(readFileSync(file), extname(file).toLowerCase(), out));
  count++;
}
for (const part of ['engine', 'data', 'validation.js', 'reference.js']) {
  cpSync(join(ENGINE_DIR, part), join(DIST, 'calc', part), { recursive: true });
}

const left = walk(DIST).filter((f) => /\.(html|txt|xml|webmanifest|js)$/.test(f) && /%(SITE_URL|WA_[A-Z]+|AREA|HOURS|BARRIOS|PAYMENT)%/.test(readFileSync(f, 'utf8')));
if (left.length) {
  console.error('[build] Quedaron marcadores sin reemplazar en:', left.map((f) => relative(DIST, f)));
  process.exit(1);
}
console.log(`[build] ${count} archivos + motor de cálculo en dist/ · SITE_URL=${siteUrl}${GA4_ID ? ` · GA4=${GA4_ID}` : ''}${isProduction ? '' : ' · noindex (preview)'}`);
