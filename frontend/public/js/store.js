// Proyecto guardado en el navegador (localStorage), compartido por las dos pestañas
// de la herramienta: "Mi Instalación" y "Análisis Técnico" editan el mismo proyecto.
const STORAGE_KEY = 'electro-ins:project:v2';
const LEGACY_SIMPLE_KEY = 'electro-ins:simple:v1'; // estado viejo de "Mi Instalación"

let counter = 0;
export const newId = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

const clone = (value) => JSON.parse(JSON.stringify(value));

export const emptyLine = () => ({
  phases: 1,
  length: null,
  circuitsInConduit: null,
  forcedSection: null,
  forcedRating: null,
});

export const newRoom = (data = {}) => ({
  id: newId('r'),
  name: '',
  type: null,
  coverage: 'COVERED',
  length: null,
  width: null,
  outlets: {},
  ...data,
});

export const newCircuit = (type, data = {}) => ({ id: newId('c'), type, knownLoadVA: null, ...emptyLine(), ...data });

export const newProtection = (data = {}) => ({
  key: newId('p'),
  rating: null,
  brand: '',
  origin: '',
  model: '',
  ...data,
});

/** Proyecto con los valores por defecto de la planilla y sin habitaciones ni circuitos. */
export function blankProject(reference) {
  const d = reference.defaults;
  return {
    general: clone(d.general),
    protections: {
      curve: d.protections.curve,
      iccMax: d.protections.iccMax,
      catalog: d.protections.catalog.map((item) => newProtection(item)),
    },
    rooms: [],
    circuits: [],
    sectionalLine: clone(d.sectionalLine),
  };
}

/** Proyecto vacío + las habitaciones de ejemplo de la planilla. */
export function sampleProject(reference) {
  const project = blankProject(reference);
  project.rooms = reference.sampleRooms.map((room) => newRoom(room));
  return project;
}

function isProject(saved) {
  return Boolean(
    saved &&
      saved.general &&
      saved.protections &&
      Array.isArray(saved.protections.catalog) &&
      Array.isArray(saved.rooms) &&
      Array.isArray(saved.circuits) &&
      saved.sectionalLine,
  );
}

/** Proyecto guardado; si no hay, trae lo cargado con la versión anterior de "Mi Instalación". */
export function loadSaved(reference) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (isProject(saved)) return saved;
  } catch { /* sigue */ }
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_SIMPLE_KEY));
    if (legacy && Array.isArray(legacy.rooms) && Array.isArray(legacy.circuits) && legacy.rooms.length) {
      const project = blankProject(reference);
      project.circuits = legacy.circuits.map((c) => newCircuit(c.type, { id: c.id }));
      project.rooms = legacy.rooms.map((r) => newRoom({ ...r, outlets: { ...(r.outlets || {}) } }));
      return project;
    }
  } catch { /* sigue */ }
  return null;
}

export function save(project) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    /* sin almacenamiento: la herramienta funciona igual, solo no recuerda */
  }
}

/**
 * Datos para el cálculo.
 * - las protecciones sin calibre (filas a medio cargar) se dejan afuera;
 * - un In forzado que ya no está en la lista se descarta;
 * - las bocas de circuitos borrados se descartan.
 * Devuelve { payload, catalogRows }: catalogRows[i] es el número de fila en pantalla
 * de payload.protections.catalog[i].
 */
export function toPayload(project) {
  const catalogRows = [];
  const catalog = [];
  project.protections.catalog.forEach((item, index) => {
    if (item.rating === null) return;
    catalogRows.push(index + 1);
    catalog.push({ rating: item.rating, brand: item.brand, origin: item.origin, model: item.model });
  });
  const ratings = new Set(catalog.map((item) => item.rating));
  const line = (src) => ({
    phases: src.phases,
    length: src.length,
    circuitsInConduit: src.circuitsInConduit,
    forcedSection: src.forcedSection,
    forcedRating: ratings.has(src.forcedRating) ? src.forcedRating : null,
  });
  const circuitIds = new Set(project.circuits.map((c) => c.id));

  const payload = {
    general: project.general,
    protections: { curve: project.protections.curve, iccMax: project.protections.iccMax, catalog },
    rooms: project.rooms.map((room) => ({
      id: room.id,
      name: room.name,
      type: room.type,
      coverage: room.coverage,
      length: room.length,
      width: room.width,
      outlets: Object.fromEntries(
        Object.entries(room.outlets || {}).filter(([id, n]) => circuitIds.has(id) && n > 0),
      ),
    })),
    circuits: project.circuits.map((c) => ({ id: c.id, type: c.type, knownLoadVA: c.knownLoadVA, ...line(c) })),
    sectionalLine: line(project.sectionalLine),
  };
  return { payload, catalogRows };
}
