// Pestaña "Mi Instalación": versión simple para quien quiere saber si su casa
// cumple los mínimos de la norma. Comparte el proyecto con "Análisis Técnico" (state.js).
import { h, $, replace, numberInput, textInput, selectInput, field } from './dom.js';
import { newRoom, newCircuit } from './store.js';
import { app, changed, onCalculated } from './state.js';
import { whatsappUrl } from './site-config.js';

const ROOM_TYPE_LABELS = {
  'SALA': 'Living / Comedor / Estudio',
  'DOR': 'Dormitorio',
  'COC': 'Cocina',
  'BAN': 'Baño',
  'VES': 'Vestíbulo / Hall / Garage / Galería',
  'PAS': 'Pasillo / Balcón',
  'LAV': 'Lavadero',
  'OTRO': 'Otro (sin mínimo)',
};

const COVERAGE_LABELS = {
  'COVERED': 'Cubierto (techado)',
  'SEMI_COVERED': 'Semicubierto (galería, balcón)',
};

const CIRCUIT_TYPE_INFO = {
  'IUG': { label: 'Iluminación', icon: '💡', desc: 'Luces de techo, pared, apliques', cls: 'iug' },
  'TUG': { label: 'Tomacorrientes generales', icon: '🔌', desc: 'Enchufes comunes (TV, cargadores, etc.)', cls: 'tug' },
  'IUE': { label: 'Iluminación especial', icon: '💡', desc: 'Iluminación de uso especial', cls: 'iug' },
  'TUE': { label: 'Tomacorrientes especiales', icon: '⚡', desc: 'Electrodomésticos grandes (horno, lavarropas)', cls: 'tue' },
  'MBTF': { label: 'Muy baja tensión funcional', icon: '⚙️', desc: 'Fuentes de muy baja tensión', cls: 'other' },
  'APM': { label: 'Pequeños motores', icon: '⚙️', desc: 'Alimentación de pequeños motores', cls: 'other' },
  'ATE': { label: 'Tensión estabilizada', icon: '⚙️', desc: 'Alimentación tensión estabilizada', cls: 'other' },
  'MBTS': { label: 'Muy baja tensión s/tierra', icon: '⚙️', desc: 'Circuito sin puesta a tierra', cls: 'other' },
  'ACU': { label: 'Carga única', icon: '⚙️', desc: 'Alimentación de carga única', cls: 'other' },
  'ITE': { label: 'Iluminación trifásica', icon: '💡', desc: 'Iluminación trifásica específica', cls: 'other' },
  'OCE': { label: 'Otro circuito específico', icon: '⚙️', desc: 'Otros circuitos específicos', cls: 'other' },
};

// ---- Rooms

function renderRooms() {
  const container = $('#simple-rooms-container');
  if (!container || !app.ref) return;

  const typeOptions = [
    { value: null, label: 'Elegí el tipo...' },
    ...app.ref.roomTypes.map((t) => ({ value: t.code, label: ROOM_TYPE_LABELS[t.code] || t.nameEs || t.nameEn })),
  ];
  const coverageOptions = app.ref.coverageOptions.map((c) => ({
    value: c.code, label: COVERAGE_LABELS[c.code] || c.nameEs || c.nameEn,
  }));

  const cards = app.project.rooms.map((room, index) => {
    // El título se actualiza solo: volver a dibujar las tarjetas al salir del campo
    // le sacaba el foco al campo siguiente y se perdía lo que se escribía.
    const title = h('strong', null, room.name || `Habitación ${index + 1}`);
    const card = h('div', { class: 'simple-room' },
      h('div', { class: 'simple-room__head' },
        h('span', { class: 'simple-room__num' }, index + 1),
        title,
      ),
      h('button', {
        type: 'button', class: 'simple-room__remove', title: 'Quitar habitación',
        'aria-label': `Quitar habitación ${index + 1}`,
        onClick: () => { app.project.rooms.splice(index, 1); renderRooms(); renderOutlets(); changed(); },
      }, '×'),
      h('div', { class: 'simple-room__fields' },
        field('Nombre', textInput({
          value: room.name, label: `Nombre de habitación ${index + 1}`,
          placeholder: 'Ej: Dormitorio principal',
          onValue: (v) => { room.name = v; title.textContent = v || `Habitación ${index + 1}`; changed(); },
          onCommit: renderOutlets,
        })),
        field('Tipo de ambiente', selectInput({
          value: room.type, label: `Tipo de habitación ${index + 1}`, options: typeOptions,
          onValue: (v) => { room.type = v; changed(); },
        })),
        field('Largo (metros)', numberInput({
          value: room.length, label: `Largo en metros`, placeholder: 'Ej: 4.5',
          onValue: (v) => { room.length = v; changed(); },
        })),
        field('Ancho (metros)', numberInput({
          value: room.width, label: `Ancho en metros`, placeholder: 'Ej: 3.2',
          onValue: (v) => { room.width = v; changed(); },
        })),
      ),
      h('div', { class: 'simple-room__fields', style: 'margin-top: 10px; max-width: 320px;' },
        field('Cobertura', selectInput({
          value: room.coverage, label: `Cobertura de habitación ${index + 1}`, options: coverageOptions,
          onValue: (v) => { room.coverage = v; changed(); },
        })),
      ),
    );
    return card;
  });

  if (cards.length === 0) {
    replace(container, h('p', { class: 'empty', style: 'text-align:center; color: var(--muted); padding: 18px;' },
      'Todavía no agregaste habitaciones. Usá el botón de abajo para empezar.'));
  } else {
    replace(container, ...cards);
  }
}

// ---- Circuits

function renderCircuits() {
  const container = $('#simple-circuits-container');
  if (!container || !app.ref) return;

  const typeOptions = app.ref.circuitTypes.map((t) => {
    const info = CIRCUIT_TYPE_INFO[t.code];
    return { value: t.code, label: info ? `${info.icon} ${info.label}` : t.designationEs || t.designationEn };
  });

  const cards = app.project.circuits.map((circuit, index) => {
    const info = CIRCUIT_TYPE_INFO[circuit.type] || { label: circuit.type, icon: '⚙️', desc: '', cls: 'other' };
    return h('div', { class: 'simple-circuit' },
      h('div', { class: 'simple-circuit__head' },
        h('span', { class: `simple-circuit__icon simple-circuit__icon--${info.cls}` }, info.icon),
        h('strong', null, `C${index + 1}: ${info.label}`),
        h('small', { style: 'color: var(--muted); margin-left: 4px;' }, info.desc),
      ),
      h('button', {
        type: 'button', class: 'simple-circuit__remove', title: 'Quitar circuito',
        'aria-label': `Quitar circuito ${index + 1}`,
        onClick: () => {
          const id = circuit.id;
          app.project.circuits.splice(index, 1);
          for (const room of app.project.rooms) delete room.outlets[id];
          renderCircuits(); renderOutlets(); changed();
        },
      }, '×'),
      h('div', { class: 'simple-circuit__fields' },
        field('Tipo de circuito', selectInput({
          value: circuit.type, label: `Tipo de circuito ${index + 1}`, options: typeOptions,
          onValue: (v) => { circuit.type = v; renderCircuits(); renderOutlets(); changed(); },
        })),
      ),
    );
  });

  if (cards.length === 0) {
    replace(container, h('p', { class: 'empty', style: 'text-align:center; color: var(--muted); padding: 18px;' },
      'Todavía no agregaste circuitos. Cada térmica de tu tablero es un circuito.'));
  } else {
    replace(container, ...cards);
  }
}

// ---- Outlets

function renderOutlets() {
  const table = $('#simple-outlets');
  if (!table) return;

  if (app.project.rooms.length === 0 || app.project.circuits.length === 0) {
    replace(table, h('tbody', null, h('tr', null, h('td', { class: 'empty', style: 'text-align:center; padding: 18px;' },
      'Agregá al menos una habitación y un circuito para distribuir las bocas.'))));
    return;
  }

  const circuitLabel = (c, i) => {
    const info = CIRCUIT_TYPE_INFO[c.type];
    return info ? `C${i + 1} ${info.icon}` : `C${i + 1}`;
  };
  const circuitSub = (c) => {
    const info = CIRCUIT_TYPE_INFO[c.type];
    return info ? info.label : c.type;
  };

  const head = h('thead', null, h('tr', null,
    h('th', null, 'Habitación'),
    ...app.project.circuits.map((c, i) => h('th', { class: 'num' }, circuitLabel(c, i), h('small', null, circuitSub(c)))),
    h('th', { class: 'center' }, 'Estado'),
  ));

  const rows = app.project.rooms.map((room, ri) => {
    const roomName = room.name || `Hab. ${ri + 1}`;
    return h('tr', null,
      h('td', null, roomName),
      ...app.project.circuits.map((c, ci) => h('td', { class: 'w-sm' }, numberInput({
        value: room.outlets[c.id] || null,
        label: `Bocas de circuito ${ci + 1} en ${roomName}`,
        step: 1, placeholder: '0', min: 0,
        onValue: (v) => {
          if (v && v > 0) room.outlets[c.id] = v;
          else delete room.outlets[c.id];
          changed();
        },
      }))),
      h('td', { class: 'center room-status', dataset: { simpleRoomStatus: room.id } }, '–'),
    );
  });

  replace(table, head, h('tbody', null, rows));
  if (app.results) paintOutletStatuses();
}

function paintOutletStatuses() {
  if (!app.results) return;
  for (const rr of app.results.rooms) {
    const cell = document.querySelector(`[data-simple-room-status="${rr.id}"]`);
    if (!cell) continue;
    if (!rr.status) { cell.textContent = '–'; continue; }
    if (rr.status.code === 'OK') {
      replace(cell, h('span', { class: 'chip', dataset: { tone: 'ok' } }, '✓ OK'));
    } else if (rr.status.code === 'UNDEFINED_TYPE') {
      replace(cell, h('span', { class: 'chip' }, 'Elegí tipo'));
    } else {
      const m = rr.status.missing;
      const parts = [];
      if (m.iug) parts.push(`${m.iug} luz`);
      if (m.tug) parts.push(`${m.tug} enc.`);
      if (m.tue) parts.push(`${m.tue} esp.`);
      replace(cell, h('span', { class: 'chip', dataset: { tone: 'warn' } }, `Faltan: ${parts.join(', ')}`));
    }
  }
}

// ---- Results

function renderResults() {
  const section = $('#simple-results');
  const content = $('#simple-results-content');
  if (!section || !content) return;

  if (!app.results || app.project.rooms.length === 0 || app.project.circuits.length === 0) {
    section.hidden = true;
    updateWhatsAppLink();
    return;
  }
  section.hidden = false;

  const items = [];
  const s = app.results.summary;

  // Overall
  if (s.compliant) {
    items.push(summaryItem('ok',
      '✓ Tu instalación cumple con los requisitos mínimos de la norma AEA.',
      'Esto no reemplaza la revisión de un electricista registrado, pero es una buena señal.'));
  } else {
    items.push(summaryItem('warn',
      `⚠ Hay ${s.observations} ${s.observations > 1 ? 'observaciones' : 'observación'} para revisar`,
      'Revisá los puntos de abajo. Te recomendamos consultar con un electricista.'));
  }

  // Grade info
  items.push(resultItem('info', 'Grado de electrificación',
    `Tu vivienda es de grado "${s.gradeAdopted.nameEs}" (superficie útil: ${fmtNum(s.limitArea)} m²).`));

  // Min circuits check
  for (const mc of app.results.minCircuits) {
    if (!mc.ok) {
      const labels = {
        IUG: 'iluminación', TUG: 'tomacorrientes generales', TUE: 'tomacorrientes especiales',
        GENERAL_SPECIAL: 'uso general + especial', TOTAL: 'totales',
      };
      items.push(resultItem('warn', `Faltan circuitos de ${labels[mc.key] || mc.key}`,
        `Tenés ${mc.projected} pero el mínimo es ${mc.minimum}. Faltan ${mc.missing}.`));
    }
  }

  // Room checks
  for (const room of app.results.rooms) {
    if (room.status.code === 'UNDEFINED_TYPE') {
      items.push(resultItem('warn', `"${room.name || 'Habitación'}" sin tipo`,
        'Elegí el tipo de ambiente para que podamos verificar las bocas mínimas.'));
    } else if (room.status.code === 'MISSING') {
      const m = room.status.missing;
      const parts = [];
      if (m.iug) parts.push(`${m.iug} de iluminación`);
      if (m.tug) parts.push(`${m.tug} de tomacorrientes`);
      if (m.tue) parts.push(`${m.tue} de toma especial`);
      items.push(resultItem('warn', `"${room.name || 'Habitación'}" necesita más bocas`,
        `Faltan: ${parts.join(', ')}. Mínimos: ${room.iug.min} luz, ${room.tug.min} enc., ${room.tue.min} esp.`));
    } else if (room.status.code === 'OK') {
      items.push(resultItem('ok', `"${room.name || 'Habitación'}" ✓`,
        `Bocas mínimas cubiertas (${room.iug.min} luz, ${room.tug.min} enc., ${room.tue.min} esp.).`));
    }
  }

  // Circuit checks
  for (const c of app.results.circuits) {
    if (c.checks.outlets !== 'OK') {
      items.push(resultItem('bad', `Circuito ${c.label} tiene demasiadas bocas`,
        `Tiene ${c.outlets} bocas pero el máximo es ${c.maxOutlets}.`));
    }
  }

  // Three phase warning
  if (s.supply.threePhaseRecommended) {
    items.push(resultItem('warn', 'Se recomienda alimentación trifásica',
      `La carga total (${fmtNum(s.totalLoadVA, 0)} VA) supera el umbral para monofásica.`));
  }

  // Observaciones que vienen de datos técnicos (largos, cargas, protecciones forzadas)
  const listed = items.filter((el) => el.querySelector?.('.result-icon--warn, .result-icon--bad')).length;
  if (!s.compliant && s.observations > listed) {
    items.push(resultItem('info', 'Hay observaciones técnicas',
      'Algunas observaciones vienen de los datos técnicos (largos, cargas o protecciones). Miralas en la pestaña Análisis Técnico.'));
  }

  replace(content, ...items);
  paintOutletStatuses();
  updateWhatsAppLink();
}

function summaryItem(tone, title, sub) {
  const icon = tone === 'ok' ? '✓' : tone === 'warn' ? '!' : '✗';
  return h('div', { class: `result-summary result-summary--${tone}` },
    h('span', { style: 'font-size: 22px;' }, tone === 'ok' ? '✅' : '⚠️'),
    h('div', null,
      h('div', null, title),
      h('small', { style: `color: ${tone === 'ok' ? 'var(--ok)' : 'var(--warn)'}; font-weight: 400;` }, sub),
    ),
  );
}

function resultItem(tone, title, detail) {
  const icons = { ok: '✓', warn: '!', bad: '✗', info: 'i' };
  return h('div', { class: 'result-item' },
    h('span', { class: `result-icon result-icon--${tone}` }, icons[tone]),
    h('div', { class: 'result-text' },
      h('strong', null, title),
      h('small', null, detail),
    ),
  );
}

function fmtNum(v, dec = 2) {
  return typeof v === 'number' && Number.isFinite(v) ? v.toFixed(dec).replace('.', ',') : '–';
}

function updateWhatsAppLink() {
  const link = document.querySelector('.whatsapp-btn');
  if (!link) return;

  const lines = ['Hola, quiero consultar sobre mi instalación eléctrica.', ''];

  if (app.project.rooms.length > 0) {
    lines.push(`*Habitaciones (${app.project.rooms.length}):*`);
    for (const [i, room] of app.project.rooms.entries()) {
      const name = room.name || `Habitación ${i + 1}`;
      const type = ROOM_TYPE_LABELS[room.type] || '';
      const dims = room.length && room.width ? ` ${fmtNum(room.length, 1)}×${fmtNum(room.width, 1)} m` : '';
      lines.push(`- ${name}${type ? ` (${type})` : ''}${dims}`);
    }
    lines.push('');
  }

  if (app.project.circuits.length > 0) {
    lines.push(`*Circuitos (${app.project.circuits.length}):*`);
    for (const [i, c] of app.project.circuits.entries()) {
      const info = CIRCUIT_TYPE_INFO[c.type];
      lines.push(`- C${i + 1}: ${info ? info.label : c.type}`);
    }
    lines.push('');
  }

  if (app.project.rooms.length > 0 && app.project.circuits.length > 0) {
    const roomsWithOutlets = app.project.rooms.filter((r) =>
      app.project.circuits.some((c) => r.outlets[c.id] > 0));
    if (roomsWithOutlets.length > 0) {
      lines.push('*Bocas:*');
      for (const [i, room] of app.project.rooms.entries()) {
        const parts = [];
        for (const [ci, c] of app.project.circuits.entries()) {
          const n = room.outlets[c.id];
          if (n > 0) {
            const info = CIRCUIT_TYPE_INFO[c.type];
            parts.push(`${n} ${info ? info.label.toLowerCase() : `C${ci + 1}`}`);
          }
        }
        if (parts.length > 0) {
          lines.push(`- ${room.name || `Hab. ${i + 1}`}: ${parts.join(', ')}`);
        }
      }
      lines.push('');
    }
  }

  if (app.results) {
    const s = app.results.summary;
    if (s.compliant) {
      lines.push('*Resultado: ✓ Cumple* con los mínimos de la norma AEA.');
    } else {
      lines.push(`*Resultado: ⚠ ${s.observations} ${s.observations > 1 ? 'observaciones' : 'observación'}*`);
      for (const mc of app.results.minCircuits) {
        if (!mc.ok) {
          const labels = { IUG: 'iluminación', TUG: 'tomacorrientes generales', TUE: 'tomacorrientes especiales', GENERAL_SPECIAL: 'uso general+especial', TOTAL: 'totales' };
          lines.push(`- Faltan circuitos de ${labels[mc.key] || mc.key} (tengo ${mc.projected}, mínimo ${mc.minimum})`);
        }
      }
      for (const room of app.results.rooms) {
        if (room.status.code === 'MISSING') {
          const m = room.status.missing;
          const parts = [];
          if (m.iug) parts.push(`${m.iug} luz`);
          if (m.tug) parts.push(`${m.tug} enc.`);
          if (m.tue) parts.push(`${m.tue} esp.`);
          lines.push(`- ${room.name || 'Habitación'}: faltan ${parts.join(', ')}`);
        }
      }
    }
    lines.push('');
    lines.push(`Grado: ${s.gradeAdopted.nameEs} · Superficie: ${fmtNum(s.limitArea)} m²`);
  }

  link.href = whatsappUrl(lines.join('\n'));
}

// ---- Init

/** Dibuja toda la pestaña con el proyecto actual (se llama al mostrarla). */
export function renderSimple() {
  renderRooms();
  renderCircuits();
  renderOutlets();
  renderResults();
}

export function initSimple() {
  document.querySelectorAll('.info-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const box = document.getElementById(`simple-info-${btn.dataset.info}`);
      if (box) {
        box.hidden = !box.hidden;
        btn.setAttribute('aria-expanded', String(!box.hidden));
      }
    });
  });

  onCalculated(() => {
    if (!$('#tab-simple').hidden) renderResults();
  });

  $('#btn-simple-add-room').addEventListener('click', () => {
    app.project.rooms.push(newRoom());
    renderRooms();
    renderOutlets();
    changed();
  });

  $('#btn-simple-add-circuit').addEventListener('click', () => {
    const usedTypes = new Set(app.project.circuits.map((c) => c.type));
    let defaultType = 'IUG';
    if (usedTypes.has('IUG') && !usedTypes.has('TUG')) defaultType = 'TUG';
    else if (usedTypes.has('IUG') && usedTypes.has('TUG') && !usedTypes.has('TUE')) defaultType = 'TUE';
    else if (usedTypes.has('IUG') && usedTypes.has('TUG') && usedTypes.has('TUE')) defaultType = 'TUG';

    app.project.circuits.push(newCircuit(defaultType));
    renderCircuits();
    renderOutlets();
    changed();
  });
}
