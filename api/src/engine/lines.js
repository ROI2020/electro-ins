// Sizing and verification of a line (terminal circuit or sectional line):
// current, breaker rating, conductor section, PE, voltage drop and short circuit.
// Mirrors sheet "Cálculo", section 4 (columns J to AI, rows 52 to 60).
import { tables, conductors, sections, conductorBySection, groupingFactorByCount } from './tables.js';
import {
  I2T_FIRST_BAND_MAX_A,
  I2T_LAST_BAND_MAX_A,
  PE_SAME_UP_TO_MM2,
  PE_FIXED_UP_TO_MM2,
  PE_FIXED_MM2,
  THREE_PHASE_VOLTAGE_DROP_FACTOR,
  CURRENT_DECIMALS,
  VOLTAGE_DROP_DECIMALS,
} from './constants.js';
import { isNum, clean, round, countWhere } from './helpers.js';

/**
 * @param {object} line  { phases, demandVA, length, circuitsInConduit, forcedSection,
 *                         forcedRating, minSectionByType, voltageDropLimitPct }
 * @param {object} ctx   { voltageSinglePhase, voltageThreePhase, temperatureFactor,
 *                         ratings (ascending), curve, minBreakingCapacity }
 */
export function sizeLine(line, ctx) {
  const threePhase = line.phases === 3;
  const voltage = threePhase ? ctx.voltageThreePhase : ctx.voltageSinglePhase;
  const dropFactor = threePhase ? THREE_PHASE_VOLTAGE_DROP_FACTOR : 1;
  const izOf = (c) => (threePhase ? c.iz3 : c.iz2);

  // J: design current Ib
  const current = threePhase
    ? line.demandVA / (Math.sqrt(3) * ctx.voltageThreePhase)
    : line.demandVA / ctx.voltageSinglePhase;
  const currentRounded = round(current, CURRENT_DECIMALS);

  // K / M: smallest catalogue rating >= Ib; null when Ib exceeds the largest rating
  const suggestedRating = ctx.ratings[countWhere(ctx.ratings, (r) => r < currentRounded)] ?? null;
  const rating = line.forcedRating ?? suggestedRating;

  // O: correction factor = temperature x grouping
  const groupingFactor = line.circuitsInConduit == null ? 1 : groupingFactorByCount.get(line.circuitsInConduit);
  const correctionFactor = ctx.temperatureFactor * groupingFactor;

  // P: section whose corrected Iz covers In
  const sectionByIz =
    rating == null
      ? null
      : sections[countWhere(conductors, (c) => clean(izOf(c) * correctionFactor) < rating)] ?? null;

  // S: section that keeps the voltage drop within the limit
  let sectionByVoltageDrop;
  if (line.length == null || current === 0) {
    sectionByVoltageDrop = sections[0];
  } else {
    const maxDropPerAmpKm =
      ((line.voltageDropLimitPct / 100) * voltage * 1000) / (current * line.length * dropFactor);
    sectionByVoltageDrop =
      sections[countWhere(conductors, (c) => c.voltageDrop > maxDropPerAmpKm)] ?? null;
  }

  // AA: maximum let-through energy I²t of the breaker (class 3), tabulated up to 32 A
  let i2t = null;
  if (rating != null && rating <= I2T_LAST_BAND_MAX_A && ctx.minBreakingCapacity != null) {
    const row = tables.letThroughEnergy.find((r) => r.breakingCapacity === ctx.minBreakingCapacity);
    const band = rating > I2T_FIRST_BAND_MAX_A ? 'upTo32' : 'upTo16';
    i2t = row?.[band]?.[ctx.curve] ?? null;
  }

  // AI: section whose k²S² withstands that energy
  const sectionByShortCircuit =
    i2t == null ? sections[0] : sections[countWhere(conductors, (c) => c.k2s2 < i2t)] ?? null;

  // T / U: suggested = the largest of the four criteria; adopted = forced or suggested
  const criteria = [line.minSectionByType, sectionByIz, sectionByVoltageDrop, sectionByShortCircuit];
  const suggestedSection = criteria.every(isNum) ? Math.max(...criteria) : null;
  const section = line.forcedSection ?? suggestedSection;
  const conductor = section == null ? null : conductorBySection.get(section) ?? null;

  // V: corrected ampacity Iz
  const izCorrected = conductor ? clean(izOf(conductor) * correctionFactor) : null;

  // W: protective conductor (Tabla 771.18.III), never below the minimum PE section
  let peSection = null;
  if (section != null) {
    let pe;
    if (section <= PE_SAME_UP_TO_MM2) pe = section;
    else if (section <= PE_FIXED_UP_TO_MM2) pe = PE_FIXED_MM2;
    else pe = sections[countWhere(sections, (s) => s < section / 2)] ?? null;
    peSection = pe == null ? null : Math.max(tables.parameters.minPESection, pe);
  }

  // X: own voltage drop [%]
  const voltageDropPct =
    line.length == null || !conductor
      ? null
      : ((conductor.voltageDrop * dropFactor * current * line.length) / 1000 / voltage) * 100;

  // Z: k²S²
  const k2s2 = conductor ? conductor.k2s2 : null;

  // AC: Ib <= In <= Iz
  const currentsOk =
    rating != null && izCorrected != null && currentRounded <= rating && rating <= izCorrected;

  // AE: voltage drop against the limit
  let voltageDropCheck;
  if (voltageDropPct == null) voltageDropCheck = line.length == null ? 'NO_LENGTH' : 'NOT_CALCULATED';
  else voltageDropCheck = round(voltageDropPct, VOLTAGE_DROP_DECIMALS) <= line.voltageDropLimitPct ? 'OK' : 'FAIL';

  // AF: short circuit k²S² >= I²t
  let shortCircuitCheck;
  if (i2t == null || k2s2 == null) shortCircuitCheck = 'ASK_MANUFACTURER';
  else shortCircuitCheck = k2s2 >= i2t ? 'OK' : 'FAIL';

  return {
    phases: line.phases,
    demandVA: line.demandVA,
    currentA: current,
    suggestedRating,
    rating,
    ratingForced: line.forcedRating != null,
    circuitsInConduit: line.circuitsInConduit,
    correctionFactor,
    minSectionByType: line.minSectionByType,
    sectionByIz,
    length: line.length,
    voltageDropLimitPct: line.voltageDropLimitPct,
    sectionByVoltageDrop,
    sectionByShortCircuit,
    suggestedSection,
    section,
    sectionForced: line.forcedSection != null,
    izCorrected,
    peSection,
    voltageDropPct,
    k2s2,
    i2t,
    checks: {
      currents: currentsOk ? 'OK' : 'FAIL',
      voltageDrop: voltageDropCheck,
      shortCircuit: shortCircuitCheck,
    },
  };
}

/** Overall state of a line (Cálculo!AG52). */
export function lineStatus({ isSpecific, demandVA, checks }) {
  if (isSpecific && demandVA === 0) return 'MISSING_LOAD';
  const failed =
    checks.outlets !== 'OK' ||
    checks.currents !== 'OK' ||
    checks.maxRating !== 'OK' ||
    checks.voltageDrop === 'FAIL' ||
    checks.shortCircuit === 'FAIL';
  if (failed) return 'REVIEW';
  if (checks.voltageDrop !== 'OK') return 'MISSING_LENGTH';
  return 'OK';
}
