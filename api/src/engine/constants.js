// Rule constants that live inside the workbook's FORMULAS (sheet "Cálculo")
// rather than in a table of the "Tablas" sheet. Each one names its source cell.

// Bedroom category by area (Cálculo!C36): < 10 m² -> DOR-A, <= 36 m² -> DOR-B, else DOR-C.
export const BEDROOM_SMALL_BELOW_M2 = 10;
export const BEDROOM_MEDIUM_UP_TO_M2 = 36;

// Semi-covered area weight in the limit surface (Cálculo!B7 = B5 + B6/2, 771.8.1.5 a).
export const SEMI_COVERED_WEIGHT = 1 / 2;

// Icc entered below this value is read as kA and converted to A (Cálculo!B19).
export const ICC_KA_ENTRY_BELOW = 100;

// Let-through energy table bands (Cálculo!AA52, Tablas 771-H.IX / 771-H.X):
// In <= 16 A, 16 < In <= 32 A; above 32 A there is no tabulated value.
export const I2T_FIRST_BAND_MAX_A = 16;
export const I2T_LAST_BAND_MAX_A = 32;

// Protective conductor (Cálculo!W52, Tabla 771.18.III):
// S <= 16 -> PE = S ; 16 < S <= 35 -> PE = 16 ; S > 35 -> PE >= S/2.
export const PE_SAME_UP_TO_MM2 = 16;
export const PE_FIXED_UP_TO_MM2 = 35;
export const PE_FIXED_MM2 = 16;

// Three-phase factor applied to the single-phase voltage-drop table (Cálculo!S52, X52).
export const THREE_PHASE_VOLTAGE_DROP_FACTOR = Math.sqrt(3) / 2;

// Decimals used when comparing Ib against In, and the voltage drop against its limit
// (Cálculo!K52 / AC52: ROUND(J,2); Cálculo!AE52: ROUND(X,3)).
export const CURRENT_DECIMALS = 2;
export const VOLTAGE_DROP_DECIMALS = 3;

// Size of the FR 17 form (Carga!A44: "El formulario FR 17 admite 8 circuitos y 11 ambientes").
export const FORM_MAX_CIRCUITS = 8;
export const FORM_MAX_ROOMS = 11;

// Breaker description used in the materials list (Cálculo!K65).
export const BREAKER_STANDARD = 'IEC 60898';
export const BREAKER_LIMITATION_CLASS = 3;
