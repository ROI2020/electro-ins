export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Empty table cell -> 0 (how Excel treats a blank in arithmetic / comparisons). */
export const nz = (v) => (isNum(v) ? v : 0);

/**
 * Removes binary floating-point noise by keeping 15 significant digits, which is
 * the precision Excel works with (e.g. 6 * 3.2 = 19.200000000000003 -> 19.2).
 * Used before comparing against thresholds or rounding up.
 */
export const clean = (x) => (isNum(x) ? Number(x.toPrecision(15)) : x);

/** Excel ROUND(): half away from zero. */
export function round(x, decimals) {
  const f = 10 ** decimals;
  return (Math.sign(x) * Math.round(clean(Math.abs(x) * f))) / f;
}

/** Excel CEILING(a / b, 1). */
export const ceilDiv = (a, b) => Math.ceil(clean(a / b));

/** Number of items that satisfy the predicate (Excel SUMPRODUCT(--(range ...))). */
export const countWhere = (list, predicate) => list.reduce((n, v) => n + (predicate(v) ? 1 : 0), 0);

export const sum = (list) => list.reduce((a, b) => a + b, 0);
