// Plantillas del sitio: lo usan el servidor de desarrollo (server.js) y el build de
// Netlify (tools/build.mjs), así las dos salidas son idénticas.
//
// En .html, .txt, .xml, .webmanifest y .js reemplaza:
//   %SITE_URL%    URL pública sin barra final (canónicas, sitemap, og, JSON-LD, llms.txt)
//   %WA_NUMBER%   5491157555865          %WA_TEL%  +5491157555865
//   %WA_DISPLAY%  11-5755-5865           %WA_INTL% +54 9 11 5755-5865
//   %WA_LINK%     https://wa.me/<número>?text=<mensaje por defecto>
//   %AREA%        zona de trabajo
//   %HOURS%       horarios de atención      %BARRIOS% barrios de preferencia
//   %PAYMENT%     medios de pago
// En .html además:
//   <!--#include nombre -->  -> contenido de frontend/partials/nombre.html
//   gtag de GA4 antes de </head> si hay un ID válido (G-XXXXXXX)
//   noindex en todo si el sitio no es el de producción (previews de Netlify)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const FRONTEND_DIR = fileURLToPath(new URL('./', import.meta.url));
export const PUBLIC_DIR = join(FRONTEND_DIR, 'public');
export const PARTIALS_DIR = join(FRONTEND_DIR, 'partials');
export const ENGINE_DIR = fileURLToPath(new URL('../api/src/', import.meta.url));
export const TEMPLATED = new Set(['.html', '.txt', '.xml', '.webmanifest', '.js', '.md']);

export function loadConfig() {
  return JSON.parse(readFileSync(join(FRONTEND_DIR, 'site.config.json'), 'utf8'));
}

export function createRenderer({ siteUrl, ga4Id = null, noindex = false }) {
  const config = loadConfig();
  const base = String(siteUrl).replace(/\/+$/, '');
  const ga4 = /^G-[A-Z0-9]+$/.test(ga4Id || '') ? ga4Id : null;
  const values = {
    SITE_URL: base,
    WA_NUMBER: config.whatsappNumber,
    WA_TEL: `+${config.whatsappNumber}`,
    WA_DISPLAY: config.whatsappDisplay,
    WA_INTL: config.whatsappIntl,
    WA_LINK: `https://wa.me/${config.whatsappNumber}?text=${encodeURIComponent(config.whatsappText)}`,
    AREA: config.area,
    HOURS: config.hours,
    BARRIOS: config.neighborhoods,
    PAYMENT: config.payment,
  };
  const gtag = ga4
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${ga4}"></script>\n` +
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');</script>\n</head>`
    : null;

  const includePartials = (text, depth = 0) =>
    text.replace(/<!--#include ([\w-]+) -->/g, (_, name) => {
      const partial = readFileSync(join(PARTIALS_DIR, `${name}.html`), 'utf8').trimEnd();
      return depth < 3 ? includePartials(partial, depth + 1) : partial;
    });

  return function render(content, ext, path = '') {
    if (!TEMPLATED.has(ext)) return content;
    let text = content.toString('utf8');
    if (ext === '.html') text = includePartials(text);
    text = text.replace(/%(SITE_URL|WA_NUMBER|WA_TEL|WA_DISPLAY|WA_INTL|WA_LINK|AREA|HOURS|BARRIOS|PAYMENT)%/g, (_, key) => values[key]);
    if (ext === '.html') {
      if (gtag) text = text.replace('</head>', gtag);
      if (noindex) text = text.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">');
    }
    if (noindex && path.endsWith('robots.txt')) text = 'User-agent: *\nDisallow: /\n';
    return Buffer.from(text, 'utf8');
  };
}
