// Full project calculation. Mirrors sheet "Cálculo" of the reference workbook:
//   1. project summary        (rows 5-23)
//   2. minimum circuits       (rows 28-32, Tabla 771.8.II)
//   3. minimum points/room    (rows 36-46, Tabla 771.8.III)
//   4. circuits + sectional   (rows 52-60)
//   5. protections used       (rows 65-76)
import { tables, circuitTypeByCode, gradeByCode, temperatureFactorByTemp } from './tables.js';
import {
  SEMI_COVERED_WEIGHT,
  ICC_KA_ENTRY_BELOW,
  FORM_MAX_CIRCUITS,
  FORM_MAX_ROOMS,
  BREAKER_STANDARD,
  BREAKER_LIMITATION_CLASS,
} from './constants.js';
import { nz, clean, sum, countWhere } from './helpers.js';
import { computeRoom, roomArea } from './rooms.js';
import { sizeLine, lineStatus } from './lines.js';

const gradeAt = (index) => tables.grades[index - 1];

/** Minimum demand of a circuit (Tabla 771.9.I, Cálculo!G52). */
function minimumDemandVA(type, outlets) {
  if (type.fixedDemandVA != null) return type.fixedDemandVA;
  if (type.vaPerOutlet != null) return clean(nz(type.outletFactor) * type.vaPerOutlet * outlets);
  return 0;
}

/**
 * @param {object} project validated project (see validation.js)
 * @returns {object} results
 */
export function calculate(project) {
  const { general, protections, rooms, circuits, sectionalLine } = project;
  const params = tables.parameters;

  // ---- Surfaces and grade by surface (Cálculo!B5:B8)
  const areaOf = (coverage) =>
    clean(sum(rooms.filter((r) => r.coverage === coverage).map((r) => nz(roomArea(r)))));
  const coveredArea = areaOf('COVERED');
  const semiCoveredArea = areaOf('SEMI_COVERED');
  const limitArea = clean(coveredArea + semiCoveredArea * SEMI_COVERED_WEIGHT);
  const upperGrades = tables.grades.slice(0, -1); // the last grade has no upper limit
  const gradeBySurface = gradeAt(countWhere(upperGrades, (g) => g.maxArea < limitArea) + 1);

  // ---- Demand per circuit (Cálculo!E52:I59)
  const circuitDemands = circuits.map((c, i) => {
    const type = circuitTypeByCode.get(c.type);
    const outlets = sum(rooms.map((r) => nz(r.outlets?.[c.id])));
    const minDemandVA = minimumDemandVA(type, outlets);
    return {
      id: c.id,
      label: `C${i + 1}`,
      input: c,
      type,
      outlets,
      minDemandVA,
      demandVA: Math.max(minDemandVA, nz(c.knownLoadVA)),
    };
  });
  const demandOf = (category) =>
    sum(circuitDemands.filter((c) => c.type.category === category).map((c) => c.demandVA));

  // ---- Grade by demand, adopted grade, total load (Cálculo!B9:B16)
  const demandGeneralSpecialVA = clean(demandOf('GENERAL') + demandOf('SPECIAL'));
  const gradeByDemand = gradeAt(
    countWhere(upperGrades, (g) => g.maxDemandVA < demandGeneralSpecialVA) + 1,
  );
  const gradeCalculated = gradeAt(Math.max(gradeBySurface.index, gradeByDemand.index));
  const gradeAdopted = general.forcedGrade ? gradeByCode.get(general.forcedGrade) : gradeCalculated;
  const simultaneityCoef = general.applySimultaneity ? gradeAdopted.simultaneityCoef : 1;
  const demandGeneralSpecialWithCoefVA = clean(demandGeneralSpecialVA * simultaneityCoef);
  const demandSpecificVA = clean(demandOf('SPECIFIC'));
  const totalLoadVA = clean(demandGeneralSpecialWithCoefVA + demandSpecificVA);

  // ---- Short circuit and temperature (Cálculo!B19:B21)
  const iccA = nz(protections.iccMax) < ICC_KA_ENTRY_BELOW ? nz(protections.iccMax) * 1000 : protections.iccMax;
  const breakingCapacities = tables.letThroughEnergy.map((r) => r.breakingCapacity);
  const minBreakingCapacity =
    breakingCapacities[countWhere(breakingCapacities, (bc) => bc < iccA)] ?? null;
  const temperatureFactor = temperatureFactorByTemp.get(general.ambientTemp);

  const ratings = [...new Set(protections.catalog.map((b) => b.rating))].sort((a, b) => a - b);
  const ctx = {
    voltageSinglePhase: general.voltageSinglePhase,
    voltageThreePhase: general.voltageThreePhase,
    temperatureFactor,
    ratings,
    curve: protections.curve,
    minBreakingCapacity,
  };

  // ---- Sectional line (Cálculo row 60)
  const sectionalSized = sizeLine(
    {
      phases: sectionalLine.phases,
      demandVA: totalLoadVA,
      length: sectionalLine.length,
      circuitsInConduit: sectionalLine.circuitsInConduit,
      forcedSection: sectionalLine.forcedSection,
      forcedRating: sectionalLine.forcedRating,
      minSectionByType: params.sectionalMinSection,
      voltageDropLimitPct: params.sectionalMaxVoltageDropPct,
    },
    ctx,
  );
  const sectionalChecks = { outlets: 'OK', maxRating: 'OK', ...sectionalSized.checks };
  const sectionalResult = {
    ...sectionalSized,
    outlets: sum(circuitDemands.map((c) => c.outlets)),
    totalVoltageDropPct: sectionalSized.voltageDropPct,
    checks: sectionalChecks,
    status: lineStatus({ isSpecific: false, demandVA: totalLoadVA, checks: sectionalChecks }),
  };

  // ---- Terminal circuits (Cálculo rows 52-59)
  const circuitResults = circuitDemands.map((c) => {
    const sized = sizeLine(
      {
        phases: c.input.phases,
        demandVA: c.demandVA,
        length: c.input.length,
        circuitsInConduit: c.input.circuitsInConduit,
        forcedSection: c.input.forcedSection,
        forcedRating: c.input.forcedRating,
        minSectionByType: c.type.minSection,
        voltageDropLimitPct: c.type.maxVoltageDropPct,
      },
      ctx,
    );
    const outletsOk = c.type.maxOutlets == null || c.outlets <= c.type.maxOutlets; // AB
    const maxRatingOk =
      c.type.maxBreakerRating == null || (sized.rating != null && sized.rating <= c.type.maxBreakerRating); // AD
    const checks = {
      outlets: outletsOk ? 'OK' : 'EXCEEDS',
      maxRating: maxRatingOk ? 'OK' : 'EXCEEDS',
      ...sized.checks,
    };
    return {
      id: c.id,
      label: c.label,
      type: c.type.code,
      category: c.type.category,
      outlets: c.outlets,
      maxOutlets: c.type.maxOutlets,
      minDemandVA: c.minDemandVA,
      knownLoadVA: c.input.knownLoadVA,
      maxRating: c.type.maxBreakerRating,
      ...sized,
      // Y: own drop + sectional line drop
      totalVoltageDropPct:
        sized.voltageDropPct == null ? null : sized.voltageDropPct + nz(sectionalSized.voltageDropPct),
      checks,
      status: lineStatus({
        isSpecific: c.type.category === 'SPECIFIC',
        demandVA: c.demandVA,
        checks,
      }),
    };
  });

  // ---- Minimum number of circuits (Cálculo!B28:D32)
  const countType = (code) => countWhere(circuits, (c) => c.type === code);
  const minCircuitRow = (key, projected, minimum) => ({
    key,
    projected,
    minimum,
    ok: projected >= minimum,
    missing: Math.max(minimum - projected, 0),
  });
  const minCircuits = [
    minCircuitRow('IUG', countType('IUG'), gradeAdopted.minIUG),
    minCircuitRow('TUG', countType('TUG'), gradeAdopted.minTUG),
    minCircuitRow('TUE', countType('TUE'), gradeAdopted.minTUE),
    minCircuitRow(
      'GENERAL_SPECIAL',
      countWhere(circuitDemands, (c) => c.type.category !== 'SPECIFIC'),
      gradeAdopted.minGeneralSpecial,
    ),
    minCircuitRow('TOTAL', circuits.length, gradeAdopted.minTotal),
  ];

  // ---- Minimum points per room (Cálculo rows 36-46)
  const roomResults = rooms.map((r) => computeRoom(r, gradeAdopted.code, circuits));

  // ---- Protections used (Cálculo rows 65-76)
  const catalogByRating = new Map(protections.catalog.map((b) => [b.rating, b]));
  const sectionalPoles = sectionalLine.phases === 3 ? 4 : 2;
  const protectionsUsed = ratings
    .map((rating) => {
      const using = circuitResults.filter((c) => c.rating === rating);
      const threePhase = using.filter((c) => c.phases === 3).length;
      const usedBySectionalLine = sectionalResult.rating === rating;
      let poles;
      if (using.length === 0) poles = [sectionalPoles];
      else if (threePhase === 0) poles = [2];
      else if (threePhase === using.length) poles = [4];
      else poles = [2, 4];
      const item = catalogByRating.get(rating);
      return {
        rating,
        circuits: using.map((c) => c.label),
        circuitCount: using.length,
        threePhaseCircuits: threePhase,
        usedBySectionalLine,
        poles,
        standard: BREAKER_STANDARD,
        curve: protections.curve,
        breakingCapacity: minBreakingCapacity,
        limitationClass: BREAKER_LIMITATION_CLASS,
        brand: item.brand,
        origin: item.origin,
        model: item.model,
      };
    })
    .filter((p) => p.circuitCount > 0 || p.usedBySectionalLine);

  // ---- Supply and overall state (Cálculo!B17:B18, B22:B23)
  const totalCurrentA = sectionalResult.currentA;
  const threePhaseRecommended =
    sectionalLine.phases === 1 &&
    (totalLoadVA > params.threePhaseRecommendedAboveVA || totalCurrentA > params.threePhaseRecommendedAboveA);

  const observations =
    countWhere(minCircuits, (m) => !m.ok) +
    countWhere(roomResults, (r) => r.status.code !== 'OK') +
    countWhere([...circuitResults, sectionalResult], (c) => c.status !== 'OK');

  const notices = [];
  if (circuits.length > FORM_MAX_CIRCUITS) notices.push({ code: 'FORM_CIRCUIT_LIMIT', limit: FORM_MAX_CIRCUITS });
  if (rooms.length > FORM_MAX_ROOMS) notices.push({ code: 'FORM_ROOM_LIMIT', limit: FORM_MAX_ROOMS });

  const gradeRef = (g) => ({ index: g.index, code: g.code, nameEs: g.nameEs, nameEn: g.nameEn });

  return {
    summary: {
      coveredArea,
      semiCoveredArea,
      limitArea,
      gradeBySurface: gradeRef(gradeBySurface),
      demandGeneralSpecialVA,
      gradeByDemand: gradeRef(gradeByDemand),
      gradeCalculated: gradeRef(gradeCalculated),
      gradeAdopted: gradeRef(gradeAdopted),
      gradeForced: Boolean(general.forcedGrade),
      simultaneityCoef,
      demandGeneralSpecialWithCoefVA,
      demandSpecificVA,
      totalLoadVA,
      totalCurrentA,
      supply: {
        phases: sectionalLine.phases,
        threePhaseRecommended,
        thresholdVA: params.threePhaseRecommendedAboveVA,
        thresholdA: params.threePhaseRecommendedAboveA,
      },
      iccA,
      minBreakingCapacity,
      maxTabulatedBreakingCapacity: breakingCapacities[breakingCapacities.length - 1],
      temperatureFactor,
      observations,
      compliant: observations === 0,
    },
    minCircuits,
    rooms: roomResults,
    circuits: circuitResults,
    sectionalLine: sectionalResult,
    protectionsUsed,
    notices,
  };
}
