// Electro Ins — servidor de desarrollo (sin dependencias). En producción el sitio es
// estático en Netlify (ver tools/build.mjs y netlify.toml); este servidor imita lo mismo:
//   - plantillas e includes (site.mjs), carpetas con index.html, 404 real;
//   - /calc/* = motor de cálculo (api/src), que corre en el navegador;
//   - redirecciones 301 iguales a netlify.toml; gzip para texto.
//   PORT      puerto                       (5173)
//   HOST      interfaz                     (127.0.0.1)
//   SITE_URL  URL pública para canónicas   (http://localhost:PORT)
//   GA4_ID    G-XXXXXXX para probar GA4    (opcional)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createRenderer, PUBLIC_DIR, ENGINE_DIR } from './site.mjs';

const PORT = Number(process.env.PORT) || 5173;
const HOST = process.env.HOST || '127.0.0.1';
const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const render = createRenderer({ siteUrl: SITE_URL, ga4Id: process.env.GA4_ID });

const REDIRECTS = { '/index.html': '/', '/app.html': '/verificar-instalacion/' };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.txt', '.md', '.xml', '.webmanifest', '.svg']);
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

/** Ruta dentro de una carpeta permitida, o null si intenta salir de ella. */
function safeJoin(root, relative) {
  const base = root.endsWith(sep) ? root : root + sep;
  const full = join(base, relative);
  return full === base || full.startsWith(base) ? full : null;
}

async function isDir(path) {
  try { return (await stat(path)).isDirectory(); } catch { return false; }
}

function send(req, res, status, body, ext, extra = {}) {
  const headers = { ...HEADERS, 'Content-Type': MIME[ext] || 'application/octet-stream', ...extra };
  if (body && COMPRESSIBLE.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    body = gzipSync(body);
    headers['Content-Encoding'] = 'gzip';
    headers.Vary = 'Accept-Encoding';
  }
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...HEADERS, Allow: 'GET, HEAD' });
    res.end('Method not allowed');
    return;
  }
  if (REDIRECTS[pathname]) {
    res.writeHead(301, { ...HEADERS, Location: REDIRECTS[pathname] });
    res.end();
    return;
  }

  let relative;
  try {
    relative = normalize(decodeURIComponent(pathname)).replace(/\\/g, '/').replace(/^\/+/, '');
  } catch {
    relative = null;
  }
  let root = PUBLIC_DIR;
  if (relative !== null && relative.startsWith('calc/')) {
    root = ENGINE_DIR;
    relative = relative.slice('calc/'.length);
  }
  let filePath = relative === null ? null : safeJoin(root, relative);
  if (!filePath) {
    res.writeHead(400, HEADERS);
    res.end('Bad request');
    return;
  }

  if (await isDir(filePath)) {
    if (!pathname.endsWith('/')) {
      res.writeHead(301, { ...HEADERS, Location: `${pathname}/` });
      res.end();
      return;
    }
    filePath = join(filePath, 'index.html');
  }

  const ext = extname(filePath).toLowerCase();
  try {
    const content = render(await readFile(filePath), ext, filePath);
    send(req, res, 200, content, ext, { 'Cache-Control': 'no-cache' });
  } catch {
    let body = Buffer.from('Not found');
    try { body = render(await readFile(join(PUBLIC_DIR, '404.html')), '.html'); } catch { /* texto plano */ }
    send(req, res, 404, body, '.html', { 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' });
  }
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `[web] El puerto ${PORT} está en uso. Usá otro con PORT.` : err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`[web] Electro Ins en http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}  (SITE_URL: ${SITE_URL})`);
});
