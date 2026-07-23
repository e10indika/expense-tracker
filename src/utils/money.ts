const normalizePrecision = (precision: number): number =>
  precision < 0 ? 0 : Math.trunc(precision);

// Rounds to `precision` decimals, half away from zero, correcting binary
// floating-point representation error via a significant-digit round-trip.
export const roundMoney = (value: number, precision = 2): number => {
  if (!Number.isFinite(value)) return 0;
  const p = normalizePrecision(precision);
  const factor = 10 ** p;
  const corrected = Number((value * factor).toPrecision(15));
  const sign = corrected < 0 ? -1 : 1;
  const result = (sign * Math.round(Math.abs(corrected))) / factor;
  return Object.is(result, -0) ? 0 : result;
};

// Sums in integer minor units to avoid accumulating floating-point drift.
export const sumMoney = (values: number[], precision = 2): number => {
  const p = normalizePrecision(precision);
  const factor = 10 ** p;
  const totalMinor = values.reduce((acc, v) => acc + Math.round(roundMoney(v, p) * factor), 0);
  return totalMinor / factor;
};
