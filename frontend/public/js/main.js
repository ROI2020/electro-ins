// Pestaña "Análisis Técnico": cálculo completo (parámetros, protecciones, secciones,
// caída de tensión). Comparte el proyecto con "Mi Instalación" (ver state.js).
import { h, $, replace, numberInput, textInput, selectInput, field, chip } from './dom.js';
import { num, plain, plural, DASH, roomStatus, LINE_STATUS, CHECK, MIN_CIRCUIT_LABEL, describePath, translateMessage } from './format.js';
import { blankProject, sampleProject, newRoom, newCircuit, newProtection } from './store.js';
import { app, changed, replaceProject, onCalculated } from './state.js';

// ------------------------------------------------------------------ helpers

const circuitLabel = (index) => `C${index + 1}`;
const roomLabel = (room, index) => room.name || `Habitación ${index + 1}`;
const catalogRatings = () =>
  [...new Set(app.project.protections.catalog.map((p) => p.rating).filter((r) => r !== null))].sort((a, b) => a - b);

function showBanner(tone, title, items = []) {
  const banner = $('#banner');
  banner.dataset.tone = tone;
  replace(
    banner,
    h('strong', null, title),
    items.length ? h('ul', null, items.map((item) => h('li', null, item))) : null,
  );
  banner.hidden = false;
}

function hideBanner() {
  $('#banner').hidden = true;
}

function setStale(stale) {
  $('#kpis').dataset.stale = String(stale);
}

// ------------------------------------------------------------ 1. parameters

function renderGeneral() {
  const g = app.project.general;
  const d = app.ref.defaults.general;
  replace(
    $('#general'),
    field(
      'Tensión monofásica (V)',
      numberInput({
        value: g.voltageSinglePhase,
        label: 'Tensión monofásica',
        placeholder: String(d.voltageSinglePhase),
        onValue: (v) => { g.voltageSinglePhase = v; changed(); },
      }),
    ),
    field(
      'Tensión trifásica (V)',
      numberInput({
        value: g.voltageThreePhase,
        label: 'Tensión trifásica',
        placeholder: String(d.voltageThreePhase),
        onValue: (v) => { g.voltageThreePhase = v; changed(); },
      }),
    ),
    field(
      'Temperatura ambiente',
      selectInput({
        value: g.ambientTemp,
        label: 'Temperatura ambiente',
        options: app.ref.temperatures.map((t) => ({ value: t.temp, label: `${t.temp} °C  (factor ${num(t.factor, 2)})` })),
        onValue: (v) => { g.ambientTemp = v; changed(); },
      }),
      'Para la corriente admisible de los conductores · Tabla 771.16.II.a',
    ),
    field(
      'Coeficiente de simultaneidad',
      selectInput({
        value: g.applySimultaneity,
        label: 'Coeficiente de simultaneidad',
        options: [
          { value: false, label: 'No aplicar' },
          { value: true, label: 'Aplicar' },
        ],
        onValue: (v) => { g.applySimultaneity = v; changed(); },
      }),
      'Tabla 771.9.II',
    ),
    field(
      'Grado de electrificación',
      selectInput({
        value: g.forcedGrade,
        label: 'Grado de electrificación',
        options: [
          { value: null, label: 'Automático (calculado)' },
          ...app.ref.grades.map((grade) => ({ value: grade.code, label: `Forzar: ${grade.nameEs}` })),
        ],
        onValue: (v) => { g.forcedGrade = v; changed(); },
      }),
      'El mayor entre el grado por superficie y el grado por demanda',
    ),
  );
}

// ------------------------------------------------------------------ 2. rooms

function renderRooms() {
  const typeOptions = [
    { value: null, label: 'Elegí el tipo…' },
    ...app.ref.roomTypes.map((t) => ({ value: t.code, label: t.nameEs, title: t.includesEs })),
  ];
  const coverageOptions = app.ref.coverageOptions.map((c) => ({ value: c.code, label: c.nameEs }));

  const head = h('thead', null, h('tr', null,
    h('th', null, '#'),
    h('th', null, 'Nombre'),
    h('th', null, 'Tipo de ambiente'),
    h('th', null, 'Cubierta / semicubierta'),
    h('th', { class: 'num' }, 'Largo (m)'),
    h('th', { class: 'num' }, 'Ancho (m)'),
    h('th', { class: 'num' }, 'Superficie (m²)'),
    h('th', { class: 'center' }, 'Mín. IUG'),
    h('th', { class: 'center' }, 'Mín. TUG'),
    h('th', { class: 'center' }, 'Mín. TUE'),
    h('th', null, 'Estado'),
    h('th', null, ''),
  ));

  const rows = app.project.rooms.map((room, index) => {
    const calcCell = (col, cls = 'center') => h('td', { class: `calc ${cls}`, dataset: { room: room.id, col } }, DASH);
    return h('tr', null,
      h('td', { class: 'idx' }, index + 1),
      h('td', { class: 'w-name' }, textInput({
        value: room.name,
        label: `Nombre de la habitación ${index + 1}`,
        placeholder: `Habitación ${index + 1}`,
        onValue: (v) => { room.name = v; changed(); },
        onCommit: renderOutlets,
      })),
      h('td', { class: 'w-type' }, selectInput({
        value: room.type,
        label: `Tipo de la habitación ${index + 1}`,
        options: typeOptions,
        onValue: (v) => { room.type = v; changed(); },
      })),
      h('td', { class: 'w-cov' }, selectInput({
        value: room.coverage,
        label: `Cobertura de la habitación ${index + 1}`,
        options: coverageOptions,
        onValue: (v) => { room.coverage = v; changed(); },
      })),
      h('td', { class: 'w-num' }, numberInput({
        value: room.length,
        label: `Largo de la habitación ${index + 1} en metros`,
        onValue: (v) => { room.length = v; changed(); },
      })),
      h('td', { class: 'w-num' }, numberInput({
        value: room.width,
        label: `Ancho de la habitación ${index + 1} en metros`,
        onValue: (v) => { room.width = v; changed(); },
      })),
      calcCell('area', 'num'),
      calcCell('iug'),
      calcCell('tug'),
      calcCell('tue'),
      h('td', { class: 'calc', dataset: { room: room.id, col: 'status' } }, DASH),
      h('td', null, h('button', {
        type: 'button',
        class: 'btn-icon',
        title: 'Quitar habitación',
        'aria-label': `Quitar habitación ${index + 1}`,
        onClick: () => {
          app.project.rooms.splice(index, 1);
          renderRooms();
          renderOutlets();
          changed();
        },
      }, '×')),
    );
  });

  const body = h('tbody', null, rows.length
    ? rows
    : h('tr', null, h('td', { class: 'empty', colSpan: 12 }, 'Todavía no hay habitaciones. Agregá la primera (o cargalas en Mi Instalación).')));
  replace($('#rooms'), head, body);
}

// ------------------------------------------------- 3. thermomagnetic protections

function renderProtectionSettings() {
  const p = app.project.protections;
  replace(
    $('#protection-settings'),
    field(
      'Curva de disparo',
      selectInput({
        value: p.curve,
        label: 'Curva de disparo',
        options: app.ref.curves.map((c) => ({ value: c, label: `Curva ${c}` })),
        onValue: (v) => { p.curve = v; changed(); },
      }),
    ),
    field(
      'Corriente de cortocircuito máxima, Icc (A)',
      numberInput({ value: p.iccMax, label: 'Corriente de cortocircuito máxima', onValue: (v) => { p.iccMax = v; changed(); } }),
      'Los valores menores a 100 se toman como kA.',
    ),
    h('div', { class: 'field' },
      h('span', null, 'Poder de corte mínimo de las protecciones'),
      h('div', { class: 'readout', id: 'breaking-capacity' }, DASH),
      h('small', null, '771.19.2.2'),
    ),
  );
}

/** Drops forced ratings that are no longer in the list, then refreshes the circuit table. */
function catalogChanged() {
  const ratings = new Set(catalogRatings());
  for (const line of [...app.project.circuits, app.project.sectionalLine]) {
    if (line.forcedRating !== null && !ratings.has(line.forcedRating)) line.forcedRating = null;
  }
  renderCircuits();
}

function renderCatalog({ focusLast = false } = {}) {
  const head = h('thead', null, h('tr', null,
    h('th', { class: 'num' }, 'Calibre In (A)'),
    h('th', null, 'Marca'),
    h('th', null, 'Origen'),
    h('th', null, 'Modelo de referencia'),
    h('th', null, 'Usada por'),
    h('th', null, ''),
  ));

  const rows = app.project.protections.catalog.map((item, index) => h('tr', null,
    h('td', { class: 'w-num' }, numberInput({
      value: item.rating,
      label: `Calibre de la protección ${index + 1} en amperes`,
      onValue: (v) => { item.rating = v; changed(); },
      onCommit: catalogChanged,
    })),
    h('td', null, textInput({ value: item.brand, label: `Marca de la protección ${index + 1}`, onValue: (v) => { item.brand = v; changed(); } })),
    h('td', null, textInput({ value: item.origin, label: `Origen de la protección ${index + 1}`, onValue: (v) => { item.origin = v; changed(); } })),
    h('td', null, textInput({ value: item.model, label: `Modelo de la protección ${index + 1}`, onValue: (v) => { item.model = v; changed(); } })),
    h('td', { class: 'calc', dataset: { protection: item.key } }, DASH),
    h('td', null, h('button', {
      type: 'button',
      class: 'btn-icon',
      title: 'Quitar protección',
      'aria-label': `Quitar protección ${index + 1}`,
      onClick: () => {
        app.project.protections.catalog.splice(index, 1);
        renderCatalog();
        catalogChanged();
        changed();
      },
    }, '×')),
  ));

  const body = h('tbody', null, rows.length
    ? rows
    : h('tr', null, h('td', { class: 'empty', colSpan: 6 }, 'La lista está vacía. Agregá al menos una protección.')));
  replace($('#catalog'), head, body);
  if (focusLast) $('#catalog tbody tr:last-child input')?.focus();
}

// --------------------------------------------------------------- 4. circuits

function lineCells(line, label) {
  const sectionOptions = [{ value: null, label: 'Auto' }, ...app.ref.sections.map((s) => ({ value: s, label: `${plain(s)} mm²` }))];
  const ratingOptions = [{ value: null, label: 'Auto' }, ...catalogRatings().map((r) => ({ value: r, label: `${r} A` }))];
  return {
    phases: h('td', { class: 'w-phase' }, selectInput({
      value: line.phases,
      label: `Fases de ${label}`,
      options: [
        { value: 1, label: 'Monofásica' },
        { value: 3, label: 'Trifásica' },
      ],
      onValue: (v) => { line.phases = v; changed(); },
    })),
    length: h('td', { class: 'w-num' }, numberInput({
      value: line.length,
      label: `Largo de ${label} en metros`,
      onValue: (v) => { line.length = v; changed(); },
    })),
    conduit: h('td', null, selectInput({
      value: line.circuitsInConduit ?? app.ref.groupingFactors[0].circuits,
      label: `Circuitos en el mismo caño que ${label}`,
      options: app.ref.groupingFactors.map((g) => ({ value: g.circuits, label: `${g.circuits}  (factor ${num(g.factor, 2)})` })),
      onValue: (v) => { line.circuitsInConduit = v; changed(); },
    })),
    section: h('td', { class: 'w-opt' }, selectInput({
      value: line.forcedSection,
      label: `Sección forzada de ${label}`,
      options: sectionOptions,
      onValue: (v) => { line.forcedSection = v; changed(); },
    })),
    rating: h('td', { class: 'w-opt' }, selectInput({
      value: line.forcedRating,
      label: `Calibre forzado de ${label}`,
      options: ratingOptions,
      onValue: (v) => { line.forcedRating = v; changed(); },
    })),
  };
}

function renderCircuits({ focusLast = false } = {}) {
  const typeOptions = app.ref.circuitTypes.map((t) => ({
    value: t.code,
    label: `${t.code} · ${t.designationEs}`,
  }));

  const head = h('thead', null, h('tr', null,
    h('th', null, 'Circuito'),
    h('th', null, 'Destino', h('small', null, 'Tabla 771.7.I')),
    h('th', null, 'Fases'),
    h('th', { class: 'num' }, 'Largo (m)'),
    h('th', { class: 'num' }, 'Carga conocida (VA)'),
    h('th', null, 'Circuitos en el mismo caño'),
    h('th', null, 'Sección L, N', h('small', null, 'Auto o forzada')),
    h('th', null, 'Protección In', h('small', null, 'Auto o forzada')),
    h('th', null, ''),
  ));

  const rows = app.project.circuits.map((circuit, index) => {
    const label = circuitLabel(index);
    const cells = lineCells(circuit, `el circuito ${label}`);
    return h('tr', null,
      h('td', null, h('strong', null, label)),
      h('td', { class: 'w-type' }, selectInput({
        value: circuit.type,
        label: `Destino del circuito ${label}`,
        options: typeOptions,
        onValue: (v) => { circuit.type = v; renderOutlets(); changed(); },
      })),
      cells.phases,
      cells.length,
      h('td', { class: 'w-num' }, numberInput({
        value: circuit.knownLoadVA,
        label: `Carga conocida del circuito ${label} en VA`,
        onValue: (v) => { circuit.knownLoadVA = v; changed(); },
      })),
      cells.conduit,
      cells.section,
      cells.rating,
      h('td', null, h('button', {
        type: 'button',
        class: 'btn-icon',
        title: 'Quitar circuito',
        'aria-label': `Quitar circuito ${label}`,
        onClick: () => {
          app.project.circuits.splice(index, 1);
          for (const room of app.project.rooms) delete room.outlets[circuit.id];
          renderCircuits();
          renderOutlets();
          changed();
        },
      }, '×')),
    );
  });

  const sectional = lineCells(app.project.sectionalLine, 'la línea seccional');
  const sectionalRow = h('tr', { class: 'is-sectional' },
    h('td', null, h('strong', null, 'Línea seccional')),
    h('td', null, 'Alimenta el tablero seccional'),
    sectional.phases,
    sectional.length,
    h('td', { class: 'calc num', id: 'sectional-load', title: 'Carga total del proyecto' }, DASH),
    sectional.conduit,
    sectional.section,
    sectional.rating,
    h('td', null, ''),
  );

  replace($('#circuits'), head, h('tbody', null, rows, sectionalRow));
  if (focusLast) $('#circuits tbody tr:nth-last-child(2) select')?.focus();
  if (app.results) paintInputTables();
}

// ------------------------------------------------- 5. outlets per room / circuit

function renderOutlets() {
  const table = $('#outlets');
  if (app.project.rooms.length === 0 || app.project.circuits.length === 0) {
    replace(table, h('tbody', null, h('tr', null, h('td', { class: 'empty' },
      'Agregá al menos una habitación y un circuito para distribuir las bocas.'))));
    return;
  }

  const head = h('thead', null, h('tr', null,
    h('th', null, 'Habitación'),
    app.project.circuits.map((c, i) => h('th', { class: 'num' }, circuitLabel(i), h('small', null, c.type))),
    h('th', { class: 'center' }, 'IUG', h('small', null, 'proyectadas / mín.')),
    h('th', { class: 'center' }, 'TUG', h('small', null, 'proyectadas / mín.')),
    h('th', { class: 'center' }, 'TUE', h('small', null, 'proyectadas / mín.')),
  ));

  const rows = app.project.rooms.map((room, index) => h('tr', null,
    h('td', null, roomLabel(room, index)),
    app.project.circuits.map((c, i) => h('td', { class: 'w-sm' }, numberInput({
      value: room.outlets[c.id] || null,
      label: `Bocas del circuito ${circuitLabel(i)} en ${roomLabel(room, index)}`,
      step: 1,
      placeholder: '0',
      onValue: (v) => {
        if (v) room.outlets[c.id] = v;
        else delete room.outlets[c.id];
        changed();
      },
    }))),
    ['iug', 'tug', 'tue'].map((col) => h('td', { class: 'calc center', dataset: { room: room.id, col: `${col}-ratio` } }, DASH)),
  ));

  const foot = h('tfoot', null, h('tr', null,
    h('td', null, 'Bocas por circuito', h('span', { class: 'sub' }, 'proyectadas / máximo')),
    app.project.circuits.map((c) => h('td', { class: 'num', dataset: { circuitTotal: c.id } }, DASH)),
    h('td', { colSpan: 3 }, ''),
  ));

  replace(table, head, h('tbody', null, rows), foot);
  if (app.results) paintInputTables();
}

// ------------------------------------------------------------------ results

function ratio(projected, minimum) {
  if (minimum === null || minimum === undefined) return h('span', { class: 'ratio' }, `${projected} / ${DASH}`);
  return h('span', { class: 'ratio', dataset: { tone: projected >= minimum ? 'ok' : 'warn' } }, `${projected} / ${minimum}`);
}

/** Fills the calculated cells that live inside the input tables. */
function paintInputTables() {
  const cell = (selector) => document.querySelector(selector);
  const set = (selector, ...content) => {
    const el = cell(selector);
    if (el) replace(el, ...content);
  };

  // Rooms
  const liveRooms = new Set(app.project.rooms.map((r) => r.id));
  for (const room of app.results.rooms) {
    if (!liveRooms.has(room.id)) continue;
    const at = (col) => `[data-room="${room.id}"][data-col="${col}"]`;
    const status = roomStatus(room.status);
    set(at('area'), num(room.area, 2));
    set(at('iug'), room.iug.min ?? DASH);
    set(at('tug'), room.tug.min ?? DASH,
      room.extraKitchenSockets ? h('span', { class: 'sub', title: 'Tomas adicionales para artefactos fijos; pueden compartir boca con los demás' }, `+ ${room.extraKitchenSockets} tomas`) : null);
    set(at('tue'), room.tue.min ?? DASH);
    const statusCell = cell(at('status'));
    if (statusCell) {
      statusCell.title = room.rule
        ? `${room.rule.roomEs}\nIUG: ${room.rule.iugEs}\nTUG: ${room.rule.tugEs}\nTUE: ${room.rule.tueEs}`
        : '';
      replace(statusCell, chip(status.text, status.tone));
    }
    set(at('iug-ratio'), ratio(room.iug.projected, room.iug.min));
    set(at('tug-ratio'), ratio(room.tug.projected, room.tug.min));
    set(at('tue-ratio'), ratio(room.tue.projected, room.tue.min));
  }
  const s = app.results.summary;
  $('#rooms-note').textContent =
    `Cubierta ${num(s.coveredArea)} m² · Semicubierta ${num(s.semiCoveredArea)} m² · Superficie límite ${num(s.limitArea)} m²` +
    noticeText('FORM_ROOM_LIMIT', 'habitaciones', app.project.rooms.length);

  // Circuits
  for (const c of app.results.circuits) {
    const el = cell(`[data-circuit-total="${c.id}"]`);
    if (!el) continue;
    const tone = c.checks.outlets === 'OK' ? null : 'bad';
    replace(el, h('span', { class: 'ratio', dataset: tone ? { tone } : {} }, `${c.outlets} / ${c.maxOutlets ?? DASH}`));
  }
  set('#sectional-load', num(s.totalLoadVA, 0));
  $('#circuits-note').textContent = noticeText('FORM_CIRCUIT_LIMIT', 'circuitos', app.project.circuits.length).replace(/^ · /, '');

  // Protections
  $('#breaking-capacity').textContent =
    s.minBreakingCapacity === null
      ? `Más de ${num(s.maxTabulatedBreakingCapacity, 0)} A (fuera de tabla)`
      : `${num(s.minBreakingCapacity, 0)} A`;
  const usedByRating = new Map(app.results.protectionsUsed.map((p) => [p.rating, p]));
  const seen = new Set();
  for (const item of app.project.protections.catalog) {
    const el = cell(`[data-protection="${item.key}"]`);
    if (!el) continue;
    if (item.rating === null) { el.textContent = 'Cargá el calibre'; continue; }
    if (seen.has(item.rating)) { el.textContent = 'Calibre repetido'; continue; }
    seen.add(item.rating);
    const used = usedByRating.get(item.rating);
    el.textContent = used ? usedByText(used) : DASH;
  }
}

function noticeText(code, what, count) {
  const notice = app.results.notices.find((n) => n.code === code);
  return notice ? ` · El formulario FR 17 admite ${notice.limit} ${what}; este proyecto tiene ${count}.` : '';
}

function usedByText(p) {
  return [...p.circuits, p.usedBySectionalLine ? 'línea seccional' : null].filter(Boolean).join(', ');
}

function paintKpis() {
  const s = app.results.summary;
  const kpi = (label, value, sub, tone) => h('div', { class: 'kpi', dataset: tone ? { tone } : {} },
    h('div', { class: 'kpi__label' }, label),
    h('div', { class: 'kpi__value' }, value),
    h('div', { class: 'kpi__sub' }, sub),
  );
  let supply;
  if (s.supply.threePhaseRecommended) {
    supply = `Se recomienda suministro trifásico (más de ${num(s.supply.thresholdVA, 0)} VA o ${s.supply.thresholdA} A)`;
  } else {
    supply = `Suministro ${s.supply.phases === 3 ? 'trifásico' : 'monofásico'} aceptable`;
  }
  replace(
    $('#kpis'),
    kpi(
      'Grado de electrificación',
      s.gradeAdopted.nameEs,
      s.gradeForced
        ? `Forzado · calculado: ${s.gradeCalculated.nameEs}`
        : `Por superficie: ${s.gradeBySurface.nameEs} · por demanda: ${s.gradeByDemand.nameEs}`,
    ),
    kpi('Superficie límite', `${num(s.limitArea)} m²`, `Cubierta ${num(s.coveredArea)} · semicubierta ${num(s.semiCoveredArea)}`),
    kpi(
      'Carga total',
      `${num(s.totalLoadVA, 0)} VA`,
      `General + especial ${num(s.demandGeneralSpecialWithCoefVA, 0)} · específica ${num(s.demandSpecificVA, 0)} · coef. ${num(s.simultaneityCoef, 2)}`,
    ),
    kpi('Corriente total', `${num(s.totalCurrentA)} A`, supply, s.supply.threePhaseRecommended ? 'warn' : null),
    kpi(
      'Estado general',
      s.compliant ? 'Cumple' : 'Revisar',
      s.compliant ? 'Sin observaciones' : `${plural(s.observations, 'observación', 'observaciones')} para revisar`,
      s.compliant ? 'ok' : 'warn',
    ),
  );
}

function paintMinCircuits() {
  const head = h('thead', null, h('tr', null,
    h('th', null, 'Tipo'),
    h('th', { class: 'num' }, 'Proyectados'),
    h('th', { class: 'num' }, 'Mínimo'),
    h('th', null, 'Estado'),
  ));
  const rows = app.results.minCircuits.map((m) => h('tr', null,
    h('td', null, MIN_CIRCUIT_LABEL[m.key]),
    h('td', { class: 'num' }, m.projected),
    h('td', { class: 'num' }, m.minimum),
    h('td', null, m.ok ? chip('OK', 'ok') : chip(`Faltan ${m.missing}`, 'warn')),
  ));
  replace($('#min-circuits'), head, h('tbody', null, rows));
}

function checkChip(code, title) {
  const c = CHECK[code];
  return chip(c.text, c.tone, title);
}

function lineRow(line, { label, type, isSectional }) {
  const maxCatalogRating = Math.max(...catalogRatings(), 0);
  const status = LINE_STATUS[line.status];
  const criteria =
    `Sección por tipo de circuito: ${plain(line.minSectionByType)} · por corriente admisible: ${plain(line.sectionByIz)} · ` +
    `por caída de tensión: ${plain(line.sectionByVoltageDrop)} · por cortocircuito: ${plain(line.sectionByShortCircuit)} mm²`;
  return h('tr', { class: isSectional ? 'is-sectional' : null },
    h('td', null, h('strong', null, label)),
    h('td', null, type),
    h('td', { class: 'num' }, isSectional ? line.outlets : `${line.outlets} / ${line.maxOutlets ?? DASH}`),
    h('td', { class: 'num', title: isSectional ? 'Carga total del proyecto' : `Mínimo de la norma: ${num(line.minDemandVA, 0)} VA` }, num(line.demandVA, 0)),
    h('td', { class: 'num' }, num(line.currentA)),
    h('td', { class: 'num', title: `Sugerido: ${line.suggestedRating === null ? `más de ${maxCatalogRating} A` : `${line.suggestedRating} A`}` },
      line.rating === null ? `> ${maxCatalogRating}` : plain(line.rating),
      line.ratingForced ? h('span', { class: 'tag' }, 'forzado') : null),
    h('td', { class: 'num', title: criteria },
      line.section === null ? 'Fuera de tabla' : plain(line.section),
      line.sectionForced ? h('span', { class: 'tag' }, 'forzado') : null),
    h('td', { class: 'num' }, plain(line.peSection)),
    h('td', { class: 'num', title: `Factor de corrección (temperatura × agrupamiento): ${num(line.correctionFactor, 3)}` }, num(line.izCorrected)),
    h('td', { class: 'num', title: `Límite: ${num(line.voltageDropLimitPct, 1)} %` }, num(line.voltageDropPct)),
    h('td', { class: 'num' }, num(line.totalVoltageDropPct)),
    h('td', { class: 'center' }, checkChip(line.checks.outlets, isSectional ? '' : `Máximo para este tipo: ${line.maxOutlets ?? 'sin límite'}`)),
    h('td', { class: 'center' }, checkChip(line.checks.currents, 'Ib ≤ In ≤ Iz')),
    h('td', { class: 'center' }, checkChip(line.checks.maxRating, isSectional ? '' : `Calibre máximo para este tipo: ${line.maxRating ?? 'sin límite'} A`)),
    h('td', { class: 'center' }, checkChip(line.checks.voltageDrop, `Límite: ${num(line.voltageDropLimitPct, 1)} %`)),
    h('td', { class: 'center' }, checkChip(line.checks.shortCircuit,
      line.i2t === null ? 'Sin I²t tabulado para esta protección' : `k²S² = ${num(line.k2s2, 0)} A²s · I²t = ${num(line.i2t, 0)} A²s`)),
    h('td', null, chip(status.text, status.tone)),
  );
}

function paintCircuitResults() {
  const head = h('thead', null, h('tr', null,
    h('th', null, 'Circuito'),
    h('th', null, 'Tipo'),
    h('th', { class: 'num' }, 'Bocas', h('small', null, 'proy. / máx.')),
    h('th', { class: 'num' }, 'Demanda (VA)'),
    h('th', { class: 'num' }, 'Ib (A)'),
    h('th', { class: 'num' }, 'In (A)'),
    h('th', { class: 'num' }, 'Sección L, N (mm²)'),
    h('th', { class: 'num' }, 'PE (mm²)'),
    h('th', { class: 'num' }, 'Iz corregida (A)'),
    h('th', { class: 'num' }, 'ΔU (%)'),
    h('th', { class: 'num' }, 'ΔU total (%)'),
    h('th', { class: 'center' }, 'Bocas'),
    h('th', { class: 'center' }, 'Ib ≤ In ≤ Iz'),
    h('th', { class: 'center' }, 'In máx.'),
    h('th', { class: 'center' }, 'Caída de tensión'),
    h('th', { class: 'center' }, 'Cortocircuito'),
    h('th', null, 'Estado'),
  ));
  const rows = app.results.circuits.map((c) => lineRow(c, { label: c.label, type: c.type, isSectional: false }));
  rows.push(lineRow(app.results.sectionalLine, { label: 'Línea seccional', type: DASH, isSectional: true }));
  replace($('#circuit-results'), head, h('tbody', null, rows));
}

function paintProtectionsUsed() {
  const s = app.results.summary;
  const head = h('thead', null, h('tr', null,
    h('th', { class: 'num' }, 'In (A)'),
    h('th', { class: 'center' }, 'Polos'),
    h('th', null, 'Usada por'),
    h('th', null, 'Características'),
    h('th', null, 'Marca'),
    h('th', null, 'Origen'),
    h('th', null, 'Modelo de referencia'),
  ));
  const rows = app.results.protectionsUsed.map((p) => h('tr', null,
    h('td', { class: 'num' }, h('strong', null, plain(p.rating))),
    h('td', { class: 'center' }, p.poles.join(' y ')),
    h('td', { class: 'wrap' }, usedByText(p)),
    h('td', { class: 'wrap' },
      `${p.standard} · curva ${p.curve} · poder de corte ` +
      (p.breakingCapacity === null ? `más de ${num(s.maxTabulatedBreakingCapacity, 0)} A` : `${num(p.breakingCapacity, 0)} A`) +
      ` · clase ${p.limitationClass}`),
    h('td', null, p.brand || DASH),
    h('td', null, p.origin || DASH),
    h('td', null, p.model || DASH),
  ));
  const body = h('tbody', null, rows.length
    ? rows
    : h('tr', null, h('td', { class: 'empty', colSpan: 7 }, 'Todavía no hay protecciones elegidas.')));
  replace($('#protections-used'), head, body);
}

function paintResults() {
  paintKpis();
  paintInputTables();
  paintMinCircuits();
  paintCircuitResults();
  paintProtectionsUsed();
}

// --------------------------------------------------------------------- setup

function paintCalculation() {
  if (app.error) {
    setStale(true);
    showBanner(
      'warn',
      'Hay datos para revisar: los resultados de abajo son del último cálculo válido.',
      app.error.details.map(
        (d) => `${describePath(d.path, { catalogRowOf: (i) => app.error.catalogRows[i] ?? i + 1 })}: ${translateMessage(d.message)}`,
      ),
    );
  } else {
    hideBanner();
    setStale(false);
  }
  if (app.results) paintResults();
}

/** Dibuja toda la pestaña con el proyecto actual (se llama al mostrarla). */
export function renderAnalysis() {
  if (!app.ref) return;
  renderGeneral();
  renderRooms();
  renderProtectionSettings();
  renderCatalog();
  renderCircuits();
  renderOutlets();
  paintCalculation();
}

export function initAnalysis() {
  $('#source-note').textContent = `Tablas de la norma tomadas de la planilla de referencia "${app.ref.source.workbook}".`;
  onCalculated(() => {
    if (!$('#tab-analysis').hidden) paintCalculation();
  });

  $('#btn-add-room').addEventListener('click', () => {
    app.project.rooms.push(newRoom());
    renderRooms();
    renderOutlets();
    $('#rooms tbody tr:last-child input')?.focus();
    changed();
  });

  $('#btn-add-protection').addEventListener('click', () => {
    app.project.protections.catalog.push(newProtection());
    renderCatalog({ focusLast: true });
    changed();
  });

  $('#btn-reset-catalog').addEventListener('click', () => {
    app.project.protections.catalog = app.ref.defaults.protections.catalog.map((item) => newProtection(item));
    renderCatalog();
    catalogChanged();
    changed();
  });

  $('#btn-add-circuit').addEventListener('click', () => {
    app.project.circuits.push(newCircuit(app.ref.circuitTypes[0].code));
    renderCircuits({ focusLast: true });
    renderOutlets();
    changed();
  });

  $('#btn-sample').addEventListener('click', () => {
    if (window.confirm('¿Reemplazar todo lo cargado (también en Mi Instalación) por el ejemplo de la planilla?')) {
      replaceProject(sampleProject(app.ref));
      renderAnalysis();
    }
  });

  $('#btn-clear').addEventListener('click', () => {
    if (window.confirm('¿Borrar todas las habitaciones y circuitos (también en Mi Instalación) y volver a los parámetros por defecto?')) {
      replaceProject(blankProject(app.ref));
      renderAnalysis();
    }
  });
}
