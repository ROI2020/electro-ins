// Regulatory tables, loaded once from data/tables.json.
// tables.json is generated from the reference workbook by tools/extract_tables.py;
// each table records the workbook range it was read from (tables.source.ranges).
// Works in Node (API and tests) and in the browser (the web page runs the engine
// itself, so the site can be hosted as static files on Netlify).
const TABLES_URL = new URL('../data/tables.json', import.meta.url);

async function loadTables() {
  if (typeof process !== 'undefined' && process.versions?.node) {
    const { readFileSync } = await import('node:fs');
    return JSON.parse(readFileSync(TABLES_URL, 'utf8'));
  }
  const res = await fetch(TABLES_URL);
  if (!res.ok) throw new Error(`No se pudieron cargar las tablas (${res.status})`);
  return res.json();
}

export const tables = await loadTables();

export const circuitTypeByCode = new Map(tables.circuitTypes.map((t) => [t.code, t]));
export const gradeByCode = new Map(tables.grades.map((g) => [g.code, g]));
export const roomTypeByCode = new Map(tables.roomTypes.map((r) => [r.code, r]));
export const coverageCodes = tables.coverageOptions.map((c) => c.code);

export const minPointsByKey = new Map(
  tables.minPoints.map((row) => [`${row.code}|${row.grade}`, row]),
);

// Conductors (Tabla 771.16.I + 771.19.IV). k2s2 = k² · S² (Tablas!E80:E91).
export const conductors = tables.conductors.map((c) => ({
  ...c,
  k2s2: tables.k ** 2 * c.section ** 2,
}));
export const sections = conductors.map((c) => c.section);
export const conductorBySection = new Map(conductors.map((c) => [c.section, c]));

export const temperatureFactorByTemp = new Map(
  tables.temperatureFactors.map((t) => [t.temp, t.factor]),
);
export const groupingFactorByCount = new Map(
  tables.groupingFactors.map((g) => [g.circuits, g.factor]),
);
export const curves = Object.keys(tables.letThroughEnergy[0].upTo16);
