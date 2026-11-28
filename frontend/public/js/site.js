// Electro Ins — script común de todas las páginas (sin módulos, sin dependencias).
// 1) Eventos de GA4 por clic: data-track="generate_lead" (WhatsApp) / "open_tool" (herramienta).
//    Solo actúa si gtag existe (el build lo inyecta cuando hay GA4_ID).
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-track]');
  if (!el || typeof window.gtag !== 'function') return;
  window.gtag('event', el.dataset.track, {
    event_label: el.dataset.trackLabel || el.textContent.trim().slice(0, 60),
    link_url: el.href || undefined,
    transport_type: 'beacon',
  });
});

// 2) Menú móvil.
document.querySelectorAll('[data-nav-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.closest('.nav');
    const open = nav.classList.toggle('nav--open');
    btn.setAttribute('aria-expanded', String(open));
  });
});
