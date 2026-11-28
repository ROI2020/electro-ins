// Formato de números y textos de la interfaz (castellano, Argentina).
const nf = (decimals) => new Intl.NumberFormat('es-AR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
const formatters = [nf(0), nf(1), nf(2), nf(3)];

export const DASH = '–';

export function num(value, decimals = 2) {
  return typeof value === 'number' && Number.isFinite(value) ? formatters[decimals].format(value) : DASH;
}

/** Secciones y calibres: sin ceros de más (1,5 · 2,5 · 4 · 16). */
export function plain(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value).replace('.', ',') : DASH;
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function roomStatus(status) {
  if (!status) return { text: DASH, tone: null };
  if (status.code === 'OK') return { text: 'OK', tone: 'ok' };
  if (status.code === 'UNDEFINED_TYPE') return { text: 'Elegí el tipo', tone: null };
  const m = status.missing;
  const parts = [];
  if (m.iug) parts.push(`${m.iug} IUG`);
  if (m.tug) parts.push(`${m.tug} TUG`);
  if (m.tue) parts.push(`${m.tue} TUE`);
  return { text: `Faltan: ${parts.join(', ')}`, tone: 'warn' };
}

export const LINE_STATUS = {
  OK: { text: 'OK', tone: 'ok' },
  REVIEW: { text: 'Revisar', tone: 'bad' },
  MISSING_LOAD: { text: 'Falta la carga', tone: 'warn' },
  MISSING_LENGTH: { text: 'Falta el largo', tone: 'warn' },
};

export const CHECK = {
  OK: { text: 'OK', tone: 'ok' },
  FAIL: { text: 'No cumple', tone: 'bad' },
  EXCEEDS: { text: 'Excede', tone: 'bad' },
  NO_LENGTH: { text: 'Sin largo', tone: 'warn' },
  NOT_CALCULATED: { text: 'Sin calcular', tone: 'warn' },
  ASK_MANUFACTURER: { text: 'Consultar fabricante', tone: null },
};

export const MIN_CIRCUIT_LABEL = {
  IUG: 'Iluminación de uso general (IUG)',
  TUG: 'Tomacorrientes de uso general (TUG)',
  TUE: 'Tomacorrientes de uso especial (TUE)',
  GENERAL_SPECIAL: 'Circuitos de uso general + especial',
  TOTAL: 'Circuitos totales (incluye libre elección)',
};

const FIELD_LABEL = {
  voltageSinglePhase: 'tensión monofásica',
  voltageThreePhase: 'tensión trifásica',
  ambientTemp: 'temperatura ambiente',
  applySimultaneity: 'coeficiente de simultaneidad',
  forcedGrade: 'grado forzado',
  curve: 'curva',
  iccMax: 'Icc',
  rating: 'calibre (In)',
  brand: 'marca',
  origin: 'origen',
  model: 'modelo',
  name: 'nombre',
  type: 'tipo',
  coverage: 'cobertura',
  length: 'largo',
  width: 'ancho',
  phases: 'fases',
  knownLoadVA: 'carga conocida',
  circuitsInConduit: 'circuitos en el mismo caño',
  forcedSection: 'sección forzada',
  forcedRating: 'In forzado',
  outlets: 'bocas',
  id: 'identificador',
};

/** "rooms[2].length" -> "Habitación 3 – largo" (si no lo reconoce, devuelve la ruta). */
export function describePath(path, { catalogRowOf } = {}) {
  const raw = path.split('.').pop().replace(/\[\d+\]$/, '');
  const last = FIELD_LABEL[raw] || raw;
  let m;
  if ((m = path.match(/^rooms\[(\d+)\]\.outlets/))) return `Habitación ${Number(m[1]) + 1} – bocas`;
  if ((m = path.match(/^rooms\[(\d+)\]/))) return `Habitación ${Number(m[1]) + 1} – ${last}`;
  if ((m = path.match(/^circuits\[(\d+)\]/))) return `Circuito C${Number(m[1]) + 1} – ${last}`;
  if ((m = path.match(/^protections\.catalog\[(\d+)\]/))) {
    const row = catalogRowOf ? catalogRowOf(Number(m[1])) : Number(m[1]) + 1;
    return `Protección de la fila ${row} – ${last}`;
  }
  if (path === 'protections.catalog') return 'Lista de protecciones';
  if (path === 'rooms') return 'Habitaciones';
  if (path === 'circuits') return 'Circuitos';
  if (path.startsWith('sectionalLine.')) return `Línea seccional – ${last}`;
  if (path.startsWith('general.') || path.startsWith('protections.')) return `${last[0].toUpperCase()}${last.slice(1)}`;
  return path || 'Datos';
}

/** Mensajes del validador (en inglés en la API) pasados a castellano. */
const MESSAGES = [
  [/^must be a number$/, () => 'tiene que ser un número'],
  [/^must be (\S+) or more$/, (m) => `tiene que ser ${m[1]} o más`],
  [/^must be greater than (\S+)$/, (m) => `tiene que ser mayor que ${m[1]}`],
  [/^must be a whole number$/, () => 'tiene que ser un número entero'],
  [/^must be one of: (.*)$/, (m) => `tiene que ser uno de: ${m[1]}`],
  [/^is required$/, () => 'es obligatorio'],
  [/^must be text$/, () => 'tiene que ser texto'],
  [/^must be (\d+) characters or fewer$/, (m) => `tiene que tener ${m[1]} caracteres o menos`],
  [/^must be true or false$/, () => 'tiene que ser sí o no'],
  [/^must be a list with at least one protection$/, () => 'tiene que tener al menos una protección'],
  [/^must have (\d+) (\w+) or fewer$/, (m) => `admite hasta ${m[1]}`],
  [/^(.+) A is repeated in the catalogue$/, (m) => `${m[1]} A está repetido en la lista`],
  [/^refers to a circuit that does not exist$/, () => 'hace referencia a un circuito que no existe'],
  [/^"(.+)" is repeated$/, (m) => `"${m[1]}" está repetido`],
];

export function translateMessage(message) {
  for (const [re, fn] of MESSAGES) {
    const m = String(message).match(re);
    if (m) return fn(m);
  }
  return message;
}
