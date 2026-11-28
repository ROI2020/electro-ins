// Compares the engine with the reference workbook, cell by cell.
// fixtures/workbook-parity.json holds, for each scenario, the inputs (API format)
// and the values of sheet "Cálculo" for those inputs:
//   - scenario 0: the values saved in the workbook as provided;
//   - the others: the workbook recalculated with LibreOffice after typing the
//     scenario's inputs into sheet "Carga".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateProject } from '../src/validation.js';
import { calculate } from '../src/engine/calculate.js';
import { tables } from '../src/engine/tables.js';

const fixtures = JSON.parse(
  readFileSync(new URL('./fixtures/workbook-parity.json', import.meta.url), 'utf8'),
);

const gradeEs = (g) => g.nameEs;
const categoryEs = Object.fromEntries(tables.circuitTypes.map((t) => [t.category, t.categoryEs]));
const blank = (v) => (v === undefined || v === '' ? null : v);

/** Workbook cell -> comparable value: blanks and "not in table" texts become null. */
const cell = (v) => (v === '' || v === undefined || v === 's/tabla' || v === '> 125' ? null : v);

function same(actual, expected, label) {
  const a = blank(actual);
  const e = cell(expected);
  if (typeof a === 'number' && typeof e === 'number') {
    const tolerance = 1e-9 * Math.max(1, Math.abs(e));
    assert.ok(Math.abs(a - e) <= tolerance, `${label}: engine ${a} != workbook ${e}`);
  } else {
    assert.equal(a, e, `${label}: engine ${a} != workbook ${e}`);
  }
}

const voltageDropText = { OK: 'OK', FAIL: 'NO VERIFICA', NO_LENGTH: 'Sin largo', NOT_CALCULATED: 'Sin largo' };
const shortCircuitText = { OK: 'OK', FAIL: 'NO VERIFICA', ASK_MANUFACTURER: 'Consultar fabricante' };
const statusText = { OK: 'OK', REVIEW: 'REVISAR', MISSING_LOAD: 'Falta carga', MISSING_LENGTH: 'Falta largo' };

function compareLine(line, row, label, { isCircuit }) {
  same(line.phases, row.C, `${label} phases (C)`);
  same(line.outlets, row.E, `${label} outlets (E)`);
  same(line.demandVA, row.I, `${label} demand (I)`);
  same(line.currentA, row.J, `${label} Ib (J)`);
  same(line.suggestedRating, row.K, `${label} suggested In (K)`);
  same(line.rating, row.M, `${label} In (M)`);
  same(line.minSectionByType, row.N, `${label} min section by type (N)`);
  same(line.correctionFactor, row.O, `${label} correction factor (O)`);
  same(line.sectionByIz, row.P, `${label} section by Iz (P)`);
  same(line.length, row.Q, `${label} length (Q)`);
  same(line.voltageDropLimitPct, row.R, `${label} voltage drop limit (R)`);
  same(line.sectionByVoltageDrop, row.S, `${label} section by voltage drop (S)`);
  same(line.suggestedSection, row.T, `${label} suggested section (T)`);
  same(line.section, row.U, `${label} section (U)`);
  same(line.izCorrected, row.V, `${label} Iz (V)`);
  same(line.peSection, row.W, `${label} PE (W)`);
  same(line.voltageDropPct, row.X, `${label} voltage drop (X)`);
  same(line.totalVoltageDropPct, row.Y, `${label} total voltage drop (Y)`);
  same(line.k2s2, row.Z, `${label} k2S2 (Z)`);
  same(line.i2t, row.AA, `${label} I2t (AA)`);
  same(line.sectionByShortCircuit, row.AI, `${label} section by short circuit (AI)`);
  same(line.checks.currents === 'OK' ? 'OK' : 'NO VERIFICA', row.AC, `${label} Ib<=In<=Iz (AC)`);
  same(voltageDropText[line.checks.voltageDrop], row.AE, `${label} voltage drop check (AE)`);
  same(shortCircuitText[line.checks.shortCircuit], row.AF, `${label} short-circuit check (AF)`);
  same(statusText[line.status], row.AG, `${label} status (AG)`);
  if (isCircuit) {
    same(line.type, row.B, `${label} type (B)`);
    same(categoryEs[line.category], row.D, `${label} category (D)`);
    same(line.maxOutlets, row.F, `${label} max outlets (F)`);
    same(line.minDemandVA, row.G, `${label} min demand (G)`);
    same(line.knownLoadVA, row.H, `${label} known load (H)`);
    same(line.maxRating, row.L, `${label} max In (L)`);
    same(line.checks.outlets === 'OK' ? 'OK' : `Excede ${line.maxOutlets} bocas`, row.AB, `${label} outlets check (AB)`);
    same(line.checks.maxRating === 'OK' ? 'OK' : `In > ${line.maxRating} A`, row.AD, `${label} max In check (AD)`);
  }
}

function roomStatusText(status) {
  if (status.code === 'OK') return 'OK';
  if (status.code === 'UNDEFINED_TYPE') return 'Definir tipo';
  const m = status.missing;
  return `Faltan:${m.iug ? ` ${m.iug} IUG` : ''}${m.tug ? ` ${m.tug} TUG` : ''}${m.tue ? ` ${m.tue} TUE` : ''}`;
}

for (const fx of fixtures) {
  test(`workbook parity - ${fx.name}`, () => {
    const { project, errors } = validateProject({
      general: fx.general,
      protections: fx.protections,
      rooms: fx.rooms,
      circuits: fx.circuits,
      sectionalLine: fx.sectionalLine,
    });
    assert.deepEqual(errors, []);
    const r = calculate(project);
    const x = fx.expected;
    const s = r.summary;

    // 1. Summary (Cálculo!B5:B23)
    same(s.coveredArea, x.summary.B5, 'covered area (B5)');
    same(s.semiCoveredArea, x.summary.B6, 'semi-covered area (B6)');
    same(s.limitArea, x.summary.B7, 'limit area (B7)');
    same(gradeEs(s.gradeBySurface), x.summary.B8, 'grade by surface (B8)');
    same(s.demandGeneralSpecialVA, x.summary.B9, 'demand general+special (B9)');
    same(gradeEs(s.gradeByDemand), x.summary.B10, 'grade by demand (B10)');
    same(gradeEs(s.gradeCalculated), x.summary.B11, 'grade calculated (B11)');
    same(gradeEs(s.gradeAdopted), x.summary.B12, 'grade adopted (B12)');
    same(s.simultaneityCoef, x.summary.B13, 'simultaneity coefficient (B13)');
    same(s.demandGeneralSpecialWithCoefVA, x.summary.B14, 'demand with coefficient (B14)');
    same(s.demandSpecificVA, x.summary.B15, 'specific demand (B15)');
    same(s.totalLoadVA, x.summary.B16, 'total load (B16)');
    same(s.totalCurrentA, x.summary.B17, 'total current (B17)');
    assert.equal(
      s.supply.threePhaseRecommended,
      String(x.summary.B18).startsWith('Se recomienda suministro TRIFÁSICO'),
      'supply recommendation (B18)',
    );
    same(s.iccA, x.summary.B19, 'Icc (B19)');
    same(s.minBreakingCapacity, x.summary.B20 === '> 10 kA' ? null : x.summary.B20, 'breaking capacity (B20)');
    same(s.temperatureFactor, x.summary.B21, 'temperature factor (B21)');
    same(s.observations, x.summary.B22, 'observations (B22)');
    same(s.compliant ? 'CUMPLE' : `REVISAR: ${s.observations} observación(es)`, x.summary.B23, 'overall status (B23)');

    // 2. Minimum circuits (Cálculo!B28:D32)
    r.minCircuits.forEach((m, i) => {
      same(m.projected, x.minCircuits[i].projected, `min circuits ${m.key} projected`);
      same(m.minimum, x.minCircuits[i].minimum, `min circuits ${m.key} minimum`);
      same(m.ok ? 'OK' : `Faltan ${m.missing}`, x.minCircuits[i].status, `min circuits ${m.key} status`);
    });

    // 3. Rooms (Cálculo rows 36+)
    assert.equal(r.rooms.length, x.rooms.length);
    r.rooms.forEach((room, i) => {
      const row = x.rooms[i];
      const label = `room "${room.name}"`;
      same(room.tableCode, row.C, `${label} table code (C)`);
      same(room.area ?? 0, row.E, `${label} area (E)`);
      same(room.longestSide, row.F, `${label} longest side (F)`);
      same(room.iug.min, row.G, `${label} IUG min (G)`);
      same(room.iug.projected, row.H, `${label} IUG projected (H)`);
      same(room.tug.min, row.I, `${label} TUG min (I)`);
      same(room.tug.projected, row.J, `${label} TUG projected (J)`);
      same(room.tue.min, row.K, `${label} TUE min (K)`);
      same(room.tue.projected, row.L, `${label} TUE projected (L)`);
      same(room.extraKitchenSockets, row.M, `${label} extra kitchen sockets (M)`);
      same(roomStatusText(room.status), row.N, `${label} status (N)`);
    });

    // 4. Circuits and sectional line (Cálculo rows 52-60)
    assert.equal(r.circuits.length, x.circuits.length);
    r.circuits.forEach((c, i) => compareLine(c, x.circuits[i], c.label, { isCircuit: true }));
    compareLine(r.sectionalLine, x.sectionalLine, 'sectional line', { isCircuit: false });

    // 5. Protections used (Cálculo rows 65-76)
    const used = x.protections.filter((p) => p.E === 1);
    assert.deepEqual(r.protectionsUsed.map((p) => p.rating).sort((a, b) => a - b), used.map((p) => p.A).sort((a, b) => a - b), 'ratings used');
    for (const p of r.protectionsUsed) {
      const row = used.find((u) => u.A === p.rating);
      same(p.circuitCount, row.B, `protection ${p.rating} A circuits (B)`);
      same(p.threePhaseCircuits, row.C, `protection ${p.rating} A three-phase circuits (C)`);
      same(p.poles.length === 2 ? '2 y 4' : p.poles[0], row.G, `protection ${p.rating} A poles (G)`);
      const icc = p.breakingCapacity == null ? '> 10 kA' : p.breakingCapacity;
      same(
        `${p.standard}, ${p.rating}A, Curva ${p.curve}, Icc=${icc} A, Clase ${p.limitationClass}`,
        row.K,
        `protection ${p.rating} A description (K)`,
      );
    }
  });
}
