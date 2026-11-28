# Electro Ins — mejoras M01–M14 (28/11/2026, segunda tanda)

Sigue a `2026-11-28-seo-geo-landing.md`. Decisiones de ROI: Netlify gratis, sin dominio ni GA4 por ahora, zona CABA, "registrado" (no "matriculado"), alcance "hasta 10.000 VA" confirmado, el cliente no expone su nombre.

## Cambio de arquitectura (por Netlify)
- El motor de cálculo (`api/src`) ahora **corre en el navegador**. `api/src/engine/tables.js` carga `tables.json` con `fs` en Node y con `fetch` en el navegador (tests: 15/15 OK). `frontend/public/js/api.js` llama al motor local con el mismo contrato que la API (errores 400 con `details`).
- Build: `tools/build.mjs` genera `dist/` (páginas con plantillas + motor en `dist/calc/`). `netlify.toml`: build, 301 de `/app.html` y `/index.html`, cabeceras, caché de fuentes.
- Plantillas (`frontend/site.mjs`): `%SITE_URL%` (si no hay `SITE_URL`, usa la URL de Netlify), `%WA_…%`, `%AREA%`, `<!--#include … -->`, GA4 si hay `GA4_ID`, `noindex` en vistas previas.
- La API REST sigue disponible (`npm run start:api`) pero la web no la usa.

## Estado de las mejoras
| # | Qué | Estado |
|---|---|---|
| M01 | Credenciales visibles | **No** por pedido del cliente. Se quitó "Hola Mariano" del mensaje de WhatsApp |
| M02 | Fotos de obras | Pendiente: marcador `<!-- Trabajos realizados (M2) -->` en la home. Cuando esté el primer tablero: 3–6 fotos con `alt` descriptivo |
| M03 | Alcance coherente | Hecho: la herramienta dice "casa o departamento", aclara que es para viviendas y FAQ nueva sobre locales/oficinas |
| M04 | WhatsApp flotante en celular | Hecho (`partials/wa-float.html`); en la herramienta queda el botón que ya manda el resumen |
| M05 | Zona | Hecho: CABA en pie, FAQ, JSON-LD y llms.txt (`site.config.json` › `area`). Sin horarios |
| M06 | Páginas por intención | Hecho: `/certificado-instalacion-electrica/`, `/revision-tablero-electrico/`, `/instalacion-aire-acondicionado/`, `/puesta-a-tierra/` (cada una con canónica, `Service`, `FAQPage`, `BreadcrumbList`); enlazadas desde servicios, la sección "¿Qué te está pasando?" y el pie |
| M07 | URL limpia | Hecho: `/verificar-instalacion/`, 301 desde `/app.html` |
| M08 | Análisis Técnico en castellano y sincronizado | Hecho: todo traducido (incluidos los mensajes de validación) y **un solo proyecto** para las dos pestañas (`js/state.js`, clave `electro-ins:project:v2`; migra lo cargado con la versión anterior de Mi Instalación). Al cambiar de pestaña se redibuja la otra |
| M09 | Estilo de la landing en la herramienta + volver | Hecho: mismo menú con "Volver al inicio", Inter, rojo/azul; `css/app.css` sobre `css/site.css` |
| M10 | Fuentes | Inter autohospedada (`/fonts`, woff2 con subconjunto latino, 4 pesos ~100 KB), sin Google Fonts |
| M11 | Compresión | Netlify comprime solo; el servidor de desarrollo usa gzip (home 30 KB → 6 KB) |
| M12 | WhatsApp en un solo lugar | Hecho: `frontend/site.config.json` (HTML, llms.txt, JSON-LD y `js/site-config.js`) |
| M13 | Producción | Netlify (ver README › Publicar en Netlify) |
| M14 | Contraste y rojo | Rojo nuevo `#dc2626` en botones (AA con texto blanco) y `#ff4d3d` sobre fondos oscuros; textos del hero más claros; imagen OG e íconos regenerados |

## Arreglo de paso
- **Mi Instalación:** al salir del campo "Nombre" se volvían a dibujar las tarjetas y se perdía lo que se escribía en el campo siguiente (largo). Ahora solo se actualiza el título.
- "observaciónes" → "observaciones".

## Prueba hecha (28/11)
Servidor de desarrollo + navegador: carga 2 habitaciones y 2 circuitos en Mi Instalación → aparecen en Análisis Técnico (superficie 19,50 m², KPIs en castellano); renombrar y agregar en Análisis Técnico → aparece en Mi Instalación; recargar mantiene los datos; sin errores de consola. Build: 6 páginas con 1 H1, JSON-LD válido, FAQ visibles = FAQPage, sin marcadores sin reemplazar; vista previa → `noindex` y robots cerrado; `GA4_ID` → gtag en todas las páginas.

## Pendiente
- Dominio → `SITE_URL` en Netlify (y agregarlo como dominio principal; Netlify redirige el `.netlify.app`).
- GA4 → `GA4_ID`; marcar `generate_lead` como evento clave.
- Search Console + Bing Webmaster Tools; enviar `sitemap.xml`.
- Perfil de Empresa de Google (área de servicio, sin dirección) → `sameAs`.
- Fotos de obras (M02).
