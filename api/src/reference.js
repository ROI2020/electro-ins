// Data the front end needs to build its forms: option lists, defaults and the
// sample project stored in the reference workbook.
import { tables, sections, curves } from './engine/tables.js';
import { FORM_MAX_CIRCUITS, FORM_MAX_ROOMS } from './engine/constants.js';

export function getReference() {
  const d = tables.defaults;
  return {
    source: tables.source,
    roomTypes: tables.roomTypes,
    coverageOptions: tables.coverageOptions,
    circuitTypes: tables.circuitTypes,
    grades: tables.grades,
    temperatures: tables.temperatureFactors,
    groupingFactors: tables.groupingFactors,
    sections,
    curves,
    breakingCapacities: tables.letThroughEnergy.map((r) => r.breakingCapacity),
    parameters: tables.parameters,
    formLimits: { circuits: FORM_MAX_CIRCUITS, rooms: FORM_MAX_ROOMS },
    defaults: {
      general: {
        voltageSinglePhase: d.voltageSinglePhase,
        voltageThreePhase: d.voltageThreePhase,
        ambientTemp: d.ambientTemp,
        applySimultaneity: d.applySimultaneity,
        forcedGrade: d.forcedGrade,
      },
      protections: {
        curve: d.curve,
        iccMax: d.iccMax,
        catalog: tables.breakerCatalog,
      },
      sectionalLine: { phases: 1, length: null, circuitsInConduit: null, forcedSection: null, forcedRating: null },
    },
    sampleRooms: tables.sampleRooms,
  };
}
