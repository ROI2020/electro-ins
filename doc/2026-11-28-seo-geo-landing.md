# Electro Ins — SEO, GEO y mejoras de la landing (28/11/2026)

> **Actualización:** las mejoras M01–M14 se aplicaron en `2026-11-28-mejoras-landing.md` (Netlify, cálculo en el navegador, páginas nuevas). Las URLs de esta tanda cambiaron: la herramienta ahora es `/verificar-instalacion/`.

Revisado por Claude contra `checklist-seo.md` (versión 18/11/2026, copia de ROIPOS). Landing de un solo cliente (Mariano, electricista registrado en CABA): sin base de datos, todo en archivos estáticos servidos por `frontend/server.js`.
Numeración de esta tanda: `E##`.

## Cómo se configura en producción

`frontend/server.js` reemplaza `%SITE_URL%` en todos los `.html`, `.txt`, `.xml` y `.webmanifest` al servirlos. **Es el único lugar donde se define el dominio.**

| Variable | Ejemplo | Para qué |
|---|---|---|
| `SITE_URL` | `https://electroins.com.ar` (sin barra final) | canónicas, `og:url`, `og:image`, sitemap, robots, JSON-LD, llms.txt |
| `GA4_ID` | `G-XXXXXXXXXX` | si está, inyecta gtag en todas las páginas; si no, no carga nada |
| `HOST` | `0.0.0.0` | para escuchar fuera de la PC (hoy por defecto `127.0.0.1`) |
| `API_URL` | `https://api.electroins.com.ar` | URL pública de la API |

Si algún día se sirve como estático (Netlify), reemplazar `%SITE_URL%` con un `sed` en el build.

---

## Hecho en esta tanda

### E01 — robots.txt
`public/robots.txt`: todo permitido salvo `/config.js`. Grupo explícito para buscadores y bots de IA (Googlebot, Bingbot, Google-Extended, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Applebot, Applebot-Extended, meta-externalagent) con las **mismas** reglas que `*` (un grupo propio reemplaza al `*`). Declara el sitemap.

### E02 — sitemap.xml
`public/sitemap.xml`: home (con imagen OG) y `/app.html`. Sin páginas noindex.

### E03 — Canónicas y URL única
Cada página con su canónica absoluta (`/` y `/app.html`). `/index.html` → **301** a `/`. `og:url` = canónica = URL del sitemap.

### E04 — Títulos y descripciones
- Home: `Electricista registrado en CABA · Norma AEA | Electro Ins` (57) / descripción de 156.
- Herramienta: `Verificá tu instalación eléctrica gratis | Electro Ins` (54) / descripción de 151.
- `lang="es-AR"`, un solo H1 por página, `meta robots` con `max-image-preview:large`, `geo.region AR-C`.

### E05 — Open Graph / Twitter
`og:type`, `og:locale es_AR`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` (PNG 1200×630, absoluta) + `og:image:alt`, `twitter:card summary_large_image`. Imagen nueva: `public/og-image.png`.

### E06 — Íconos y manifest
`favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest`. La herramienta usaba otro favicon (ámbar): ahora las dos páginas usan el rojo de la marca.

### E07 — Datos estructurados (JSON-LD)
- Home: `@graph` con `Electrician` (LocalBusiness: nombre, teléfono, CABA, `areaServed`, `contactPoint`, `knowsAbout`, `hasOfferCatalog` con los 4 servicios), `WebSite`, `WebPage` y `FAQPage`.
- Herramienta: `WebApplication` (gratis, `isAccessibleForFree`, `offers` 0 ARS, `provider` → el negocio) y `BreadcrumbList`.
- Sin `openingHoursSpecification`, `streetAddress`, `geo` ni `sameAs`: faltan los datos (ver Pendientes). No inventarlos.

### E08 — Preguntas frecuentes (SEO + GEO)
Sección nueva `#preguntas` en la home (8 preguntas, `<details>`), link en el menú y el pie. **El texto visible, el `FAQPage` y `llms.txt` dicen lo mismo**: si se cambia una respuesta, cambiarla en los tres.

### E09 — GEO: llms.txt y contenido citable
`public/llms.txt`: resumen del negocio en formato llms.txt (qué es, zona, norma, servicios, herramienta, páginas, FAQ). Enlazado desde el `<head>` (`rel="alternate"`). Pie con NAP (nombre, zona, WhatsApp) en texto, para que buscadores e IA lo lean sin JS.

### E10 — 404 real
URL inexistente → **404** con `public/404.html` (`noindex` + `X-Robots-Tag: noindex`) y links a inicio y herramienta. Antes devolvía texto plano.

### E11 — Medición (GA4)
- gtag se inyecta solo si hay `GA4_ID` válido (`/^G-[A-Z0-9]+$/`).
- `public/js/analytics.js`: eventos por `data-track` → `generate_lead` (todos los botones de WhatsApp: landing, pie, herramienta) y `open_tool` (botones a la herramienta). Marcar `generate_lead` como **evento clave** en GA4.
- Sin aviso de cookies ni píxel de Meta: no hace falta Consent Mode por ahora.

### E12 — Servidor
MIME para `.txt`, `.xml`, `.webmanifest`, `.jpg`, `.webp`, `.md`; cabeceras `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`; imágenes con caché de 7 días; `/config.js` con `noindex`; `Allow` en el 405.

### E13 — Accesibilidad
SVG decorativos con `aria-hidden`, `<main>` y `aria-label` en el menú.

**Prueba hecha (28/11):** server con `SITE_URL=https://ejemplo.com.ar GA4_ID=G-TEST123` → `/` 200, `/index.html` 301, `/app.html` 200, `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/site.webmanifest`, `/og-image.png` 200 con su tipo, `/nada` 404 HTML; 0 `%SITE_URL%` sin reemplazar; JSON-LD parsea en las dos páginas; 8/8 respuestas del FAQPage visibles en la página.

---

## Pendientes de datos (ROI / cliente)
- [ ] **Dominio** definitivo (con o sin `www`) → `SITE_URL`, y redirección 301 del otro.
- [ ] **GA4**: crear propiedad → `GA4_ID`; marcar `generate_lead` como evento clave.
- [ ] **Search Console**: verificar por DNS, enviar `sitemap.xml`, Inspección de URL de `/` y `/app.html`. También Bing Webmaster Tools (lo usa ChatGPT para buscar).
- [ ] **Perfil de Empresa de Google** (ficha de "área de servicio", sin dirección pública): es lo que más pesa para "electricista cerca" / "electricista CABA". Cuando exista, su URL va a `sameAs` del JSON-LD.
- [ ] Nombre completo y **número de registro/matrícula** → visible en la página y en el JSON-LD (`founder`/`employee` + `hasCredential`).
- [ ] **Zona exacta** (¿solo CABA o también GBA? barrios) y **horarios** → `areaServed` y `openingHoursSpecification`.
- [ ] Redes (Instagram, Facebook) → `sameAs`.
- [ ] Confirmar textos: "registrado" vs "matriculado" (la landing dice registrado; la herramienta dice "profesional matriculado") y el alcance "hasta 10.000 VA".
- [ ] Después de publicar: Rich Results Test (home y herramienta), Facebook Sharing Debugger y pegar el link en WhatsApp.

---

## Opciones de mejora (no aplicadas, a decidir)

### Conversión y confianza
- **M01** Credenciales visibles en el hero o en una sección "Quién soy": nombre, foto, número de registro. Hoy la confianza descansa solo en el texto "registrado".
- **M02** Prueba social: 3–6 fotos de obras (tableros, antes/después) con `alt` descriptivo y reseñas de Google cuando exista el perfil.
- **M03** Alcance coherente: la landing ofrece diseño para comercios y oficinas, pero la herramienta solo verifica **viviendas** (el README dice que las tablas de oficinas y locales no se calculan). Aclarar en el copy de la herramienta: "Verificá tu casa o departamento".
- **M04** Botón flotante de WhatsApp en mobile (en mobile el menú solo muestra la herramienta).
- **M05** Zona y horarios visibles en el pie.

### SEO de contenido (opcional, más tráfico)
- **M06** Páginas por intención de búsqueda, cada una con su canónica, FAQ y JSON-LD `Service`: certificado de instalación eléctrica, revisión de tablero / disyuntor que salta, instalación para aire acondicionado, puesta a tierra. Se suman al sitemap.
- **M07** URL limpia para la herramienta (`/verificar-instalacion`) con 301 desde `/app.html`.

### Herramienta y técnica
- **M08** La pestaña "Análisis Técnico" está en inglés (Load sample, Clear all, títulos de secciones, pie). Pasarla a castellano.
- **M09** Dos identidades visuales: landing roja/navy con Inter; herramienta ámbar/navy con Segoe UI. Unificar colores y tipografía.
- **M10** Inter desde Google Fonts: autohospedarla o usar fuente del sistema (un pedido menos a terceros, mejor LCP).
- **M11** Compresión gzip/brotli en `server.js` (`node:zlib`, sin dependencias): la home pesa ~36 KB sin comprimir.
- **M12** El número de WhatsApp está escrito en 5 lugares (`index.html` ×3, `app.html`, `simple.js`): pasarlo a `config.js` o a una constante.
- **M13** Producción: `HOST=0.0.0.0`, `API_URL` público, `CORS_ORIGIN` = dominio (hoy `*`), HTTPS.
- **M14** Contraste: textos `rgba(255,255,255,.55)` del hero (franja de confianza) quedan bajos; subir a `.7`.
