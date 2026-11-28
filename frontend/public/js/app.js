// Entrada de la herramienta "Verificá tu instalación".
// Las dos pestañas editan el mismo proyecto: al cambiar de pestaña se vuelve a dibujar
// la que se muestra, así "Análisis Técnico" siempre refleja lo cargado en "Mi Instalación".
import { initState } from './state.js';
import { initSimple, renderSimple } from './simple.js';
import { initAnalysis, renderAnalysis } from './main.js';

const TAB_KEY = 'electro-ins:tab';
const views = { simple: renderSimple, analysis: renderAnalysis };

function showTab(tab) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('tab-btn--active', active);
    b.setAttribute('aria-selected', String(active));
  });
  document.getElementById('tab-simple').hidden = tab !== 'simple';
  document.getElementById('tab-analysis').hidden = tab !== 'analysis';
  document.body.dataset.tab = tab;
  try { localStorage.setItem(TAB_KEY, tab); } catch { /* sin almacenamiento */ }
  views[tab]?.();
}

async function start() {
  const saved = (() => { try { return localStorage.getItem(TAB_KEY); } catch { return null; } })();
  const initial = views[saved] ? saved : 'simple';
  document.body.dataset.tab = initial;

  try {
    await initState();
  } catch (err) {
    console.error(err);
    const banner = document.getElementById('simple-banner');
    banner.dataset.tone = 'bad';
    banner.textContent = 'No se pudo cargar la herramienta. Recargá la página; si sigue fallando, escribinos por WhatsApp.';
    banner.hidden = false;
    return;
  }
  initSimple();
  initAnalysis();
  document.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => showTab(btn.dataset.tab)));
  showTab(initial);
}

start();
