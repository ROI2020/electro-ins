// Minimum points of use per room - Tabla 771.8.III (sheet "Cálculo", section 3).
import { minPointsByKey } from './tables.js';
import { BEDROOM_SMALL_BELOW_M2, BEDROOM_MEDIUM_UP_TO_M2 } from './constants.js';
import { isNum, nz, clean, ceilDiv } from './helpers.js';

/** Area in m² when both sides are given, otherwise null (Carga!N32). */
export function roomArea(room) {
  return isNum(room.length) && isNum(room.width) ? clean(room.length * room.width) : null;
}

/** Row code of Tabla 771.8.III; bedrooms are split by area (Cálculo!C36). */
function tableCode(type, area) {
  if (type !== 'DOR') return type;
  if (area < BEDROOM_SMALL_BELOW_M2) return 'DOR-A';
  if (area <= BEDROOM_MEDIUM_UP_TO_M2) return 'DOR-B';
  return 'DOR-C';
}

/** Outlets of this room on circuits of the given type (Cálculo!H36 / J36 / L36). */
function projectedOutlets(room, circuits, type) {
  return circuits
    .filter((c) => c.type === type)
    .reduce((n, c) => n + nz(room.outlets?.[c.id]), 0);
}

export function computeRoom(room, gradeCode, circuits) {
  const areaOrNull = roomArea(room);
  const area = nz(areaOrNull); // Cálculo!E36: no dimensions -> 0
  const longestSide = Math.max(nz(room.length), nz(room.width)); // Cálculo!F36

  const projected = {
    iug: projectedOutlets(room, circuits, 'IUG'),
    tug: projectedOutlets(room, circuits, 'TUG'),
    tue: projectedOutlets(room, circuits, 'TUE'),
  };

  const base = {
    id: room.id,
    name: room.name,
    type: room.type,
    coverage: room.coverage,
    length: room.length,
    width: room.width,
    area: areaOrNull,
    longestSide,
  };

  if (!room.type) {
    return {
      ...base,
      tableCode: null,
      iug: { min: null, projected: projected.iug },
      tug: { min: null, projected: projected.tug },
      tue: { min: null, projected: projected.tue },
      extraKitchenSockets: null,
      rule: null,
      status: { code: 'UNDEFINED_TYPE', missing: null },
    };
  }

  const code = tableCode(room.type, area);
  const row = minPointsByKey.get(`${code}|${gradeCode}`); // undefined for OTRO (no minimum)

  let iugMin = 0;
  let tugMin = 0;
  let tueMin = 0;
  let extraKitchenSockets = null;

  if (row) {
    // Cálculo!G36
    iugMin = Math.max(
      nz(row.iugFixed),
      nz(row.iugM2PerOutlet) > 0 ? Math.max(ceilDiv(area, row.iugM2PerOutlet), nz(row.iugMin)) : 0,
      nz(row.iugMPerOutlet) > 0 ? Math.max(ceilDiv(longestSide, row.iugMPerOutlet), nz(row.iugMin)) : 0,
    );
    // Cálculo!I36
    tugMin = Math.max(
      nz(row.tugFixed),
      nz(row.tugM2PerOutlet) > 0 ? Math.max(ceilDiv(area, row.tugM2PerOutlet), nz(row.tugMin)) : 0,
      nz(row.tugMPerOutlet) > 0 && longestSide > nz(row.tugMinLength)
        ? Math.max(ceilDiv(longestSide, row.tugMPerOutlet), nz(row.tugMin))
        : 0,
    );
    // Cálculo!K36
    tueMin = nz(row.tueFixed) + (nz(row.tueAreaThreshold) > 0 && area > row.tueAreaThreshold ? 1 : 0);
    // Cálculo!M36 (informative, not part of the status)
    extraKitchenSockets = nz(row.extraKitchenSockets) > 0 ? row.extraKitchenSockets : null;
  }

  const missing = {
    iug: Math.max(iugMin - projected.iug, 0),
    tug: Math.max(tugMin - projected.tug, 0),
    tue: Math.max(tueMin - projected.tue, 0),
  };
  const ok = missing.iug === 0 && missing.tug === 0 && missing.tue === 0; // Cálculo!N36

  return {
    ...base,
    tableCode: code,
    iug: { min: iugMin, projected: projected.iug },
    tug: { min: tugMin, projected: projected.tug },
    tue: { min: tueMin, projected: projected.tue },
    extraKitchenSockets,
    rule: row
      ? { roomEs: row.roomEs, iugEs: row.iugTextEs, tugEs: row.tugTextEs, tueEs: row.tueTextEs }
      : null,
    status: { code: ok ? 'OK' : 'MISSING', missing: ok ? null : missing },
  };
}
