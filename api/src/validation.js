// Validates and normalises the body of POST /api/calculate.
// Returns { project, errors }. `errors` is a list of { path, message }.
import {
  tables,
  circuitTypeByCode,
  gradeByCode,
  roomTypeByCode,
  coverageCodes,
  sections,
  temperatureFactorByTemp,
  groupingFactorByCount,
  curves,
} from './engine/tables.js';

const MAX_ROOMS = 200;
const MAX_CIRCUITS = 100;
const MAX_CATALOG = 100;
const MAX_TEXT = 120;

const ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
const RESERVED_IDS = new Set(['__proto__', 'constructor', 'prototype']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isSafeId = (id) => ID_PATTERN.test(id) && !RESERVED_IDS.has(id);
const isBlank = (v) => v === null || v === undefined || v === '';
const list = (values) => values.join(', ');

export function validateProject(body) {
  const errors = [];
  const fail = (path, message) => errors.push({ path, message });

  /** Optional number: blank -> null. */
  const optNumber = (value, path, { min, exclusiveMin, integer, oneOf } = {}) => {
    if (isBlank(value)) return null;
    const n = typeof value === 'string' ? Number(value.trim()) : value;
    if (typeof n !== 'number' || !Number.isFinite(n)) {
      fail(path, 'must be a number');
      return null;
    }
    if (min !== undefined && n < min) fail(path, `must be ${min} or more`);
    if (exclusiveMin !== undefined && n <= exclusiveMin) fail(path, `must be greater than ${exclusiveMin}`);
    if (integer && !Number.isInteger(n)) fail(path, 'must be a whole number');
    if (oneOf && !oneOf.includes(n)) fail(path, `must be one of: ${list(oneOf)}`);
    return n;
  };
  const reqNumber = (value, path, rules) => {
    if (isBlank(value)) {
      fail(path, 'is required');
      return null;
    }
    return optNumber(value, path, rules);
  };
  const optCode = (value, path, allowed) => {
    if (isBlank(value)) return null;
    if (!allowed.includes(value)) {
      fail(path, `must be one of: ${list(allowed)}`);
      return null;
    }
    return value;
  };
  const text = (value, path) => {
    if (isBlank(value)) return '';
    if (typeof value !== 'string') {
      fail(path, 'must be text');
      return '';
    }
    if (value.length > MAX_TEXT) fail(path, `must be ${MAX_TEXT} characters or fewer`);
    return value.trim();
  };

  if (!isObject(body)) {
    return { project: null, errors: [{ path: '', message: 'The request body must be a JSON object' }] };
  }

  // ---- general
  const g = isObject(body.general) ? body.general : {};
  const d = tables.defaults;
  const general = {
    voltageSinglePhase: isBlank(g.voltageSinglePhase)
      ? d.voltageSinglePhase
      : optNumber(g.voltageSinglePhase, 'general.voltageSinglePhase', { exclusiveMin: 0 }),
    voltageThreePhase: isBlank(g.voltageThreePhase)
      ? d.voltageThreePhase
      : optNumber(g.voltageThreePhase, 'general.voltageThreePhase', { exclusiveMin: 0 }),
    ambientTemp: isBlank(g.ambientTemp)
      ? d.ambientTemp
      : optNumber(g.ambientTemp, 'general.ambientTemp', { oneOf: [...temperatureFactorByTemp.keys()] }),
    applySimultaneity: isBlank(g.applySimultaneity) ? d.applySimultaneity : g.applySimultaneity,
    forcedGrade: optCode(g.forcedGrade, 'general.forcedGrade', [...gradeByCode.keys()]),
  };
  if (typeof general.applySimultaneity !== 'boolean') fail('general.applySimultaneity', 'must be true or false');

  // ---- thermomagnetic protections
  const p = isObject(body.protections) ? body.protections : {};
  let catalog = tables.breakerCatalog;
  if (!isBlank(p.catalog)) {
    if (!Array.isArray(p.catalog) || p.catalog.length === 0) {
      fail('protections.catalog', 'must be a list with at least one protection');
    } else if (p.catalog.length > MAX_CATALOG) {
      fail('protections.catalog', `must have ${MAX_CATALOG} protections or fewer`);
    } else {
      const seen = new Set();
      catalog = p.catalog.map((item, i) => {
        const path = `protections.catalog[${i}]`;
        if (!isObject(item)) {
          fail(path, 'must be an object');
          return { rating: null, brand: '', origin: '', model: '' };
        }
        const rating = reqNumber(item.rating, `${path}.rating`, { exclusiveMin: 0 });
        if (rating !== null && seen.has(rating)) fail(`${path}.rating`, `${rating} A is repeated in the catalogue`);
        seen.add(rating);
        return {
          rating,
          brand: text(item.brand, `${path}.brand`),
          origin: text(item.origin, `${path}.origin`),
          model: text(item.model, `${path}.model`),
        };
      });
    }
  }
  const protections = {
    curve: isBlank(p.curve) ? d.curve : optCode(p.curve, 'protections.curve', curves),
    iccMax: isBlank(p.iccMax) ? 0 : optNumber(p.iccMax, 'protections.iccMax', { min: 0 }),
    catalog,
  };
  const ratings = catalog.map((b) => b.rating).filter((r) => r !== null);

  // ---- line inputs shared by circuits and the sectional line
  const lineInputs = (src, path) => ({
    phases: isBlank(src.phases) ? 1 : optNumber(src.phases, `${path}.phases`, { oneOf: [1, 3] }),
    length: optNumber(src.length, `${path}.length`, { exclusiveMin: 0 }),
    circuitsInConduit: optNumber(src.circuitsInConduit, `${path}.circuitsInConduit`, {
      oneOf: [...groupingFactorByCount.keys()],
    }),
    forcedSection: optNumber(src.forcedSection, `${path}.forcedSection`, { oneOf: sections }),
    forcedRating: optNumber(src.forcedRating, `${path}.forcedRating`, { oneOf: ratings }),
  });

  // ---- circuits
  let circuits = [];
  if (!isBlank(body.circuits)) {
    if (!Array.isArray(body.circuits)) fail('circuits', 'must be a list');
    else if (body.circuits.length > MAX_CIRCUITS) fail('circuits', `must have ${MAX_CIRCUITS} circuits or fewer`);
    else {
      const ids = new Set();
      circuits = body.circuits.map((c, i) => {
        const path = `circuits[${i}]`;
        if (!isObject(c)) {
          fail(path, 'must be an object');
          return null;
        }
        const id = isBlank(c.id) ? `c${i + 1}` : String(c.id);
        if (!isSafeId(id)) fail(`${path}.id`, 'must be 1 to 40 letters, digits, "-" or "_"');
        if (ids.has(id)) fail(`${path}.id`, `"${id}" is repeated`);
        ids.add(id);
        if (isBlank(c.type)) fail(`${path}.type`, 'is required');
        return {
          id,
          type: optCode(c.type, `${path}.type`, [...circuitTypeByCode.keys()]),
          ...lineInputs(c, path),
          knownLoadVA: optNumber(c.knownLoadVA, `${path}.knownLoadVA`, { min: 0 }),
        };
      });
    }
  }
  const circuitIds = new Set(circuits.filter(Boolean).map((c) => c.id));

  // ---- rooms
  let rooms = [];
  if (!isBlank(body.rooms)) {
    if (!Array.isArray(body.rooms)) fail('rooms', 'must be a list');
    else if (body.rooms.length > MAX_ROOMS) fail('rooms', `must have ${MAX_ROOMS} rooms or fewer`);
    else {
      const ids = new Set();
      rooms = body.rooms.map((r, i) => {
        const path = `rooms[${i}]`;
        if (!isObject(r)) {
          fail(path, 'must be an object');
          return null;
        }
        const id = isBlank(r.id) ? `r${i + 1}` : String(r.id);
        if (!isSafeId(id)) fail(`${path}.id`, 'must be 1 to 40 letters, digits, "-" or "_"');
        if (ids.has(id)) fail(`${path}.id`, `"${id}" is repeated`);
        ids.add(id);
        const outlets = {};
        if (!isBlank(r.outlets)) {
          if (!isObject(r.outlets)) fail(`${path}.outlets`, 'must be an object of circuit id -> number of outlets');
          else {
            for (const [circuitId, count] of Object.entries(r.outlets)) {
              if (!circuitIds.has(circuitId)) {
                fail(`${path}.outlets.${circuitId}`, 'refers to a circuit that does not exist');
                continue;
              }
              const n = optNumber(count, `${path}.outlets.${circuitId}`, { min: 0, integer: true });
              if (n) outlets[circuitId] = n;
            }
          }
        }
        return {
          id,
          name: text(r.name, `${path}.name`),
          type: optCode(r.type, `${path}.type`, [...roomTypeByCode.keys()]),
          coverage: optCode(r.coverage, `${path}.coverage`, coverageCodes),
          length: optNumber(r.length, `${path}.length`, { min: 0 }),
          width: optNumber(r.width, `${path}.width`, { min: 0 }),
          outlets,
        };
      });
    }
  }

  // ---- sectional line
  const sectionalLine = lineInputs(isObject(body.sectionalLine) ? body.sectionalLine : {}, 'sectionalLine');

  if (errors.length > 0) return { project: null, errors };
  return { project: { general, protections, rooms, circuits, sectionalLine }, errors };
}
