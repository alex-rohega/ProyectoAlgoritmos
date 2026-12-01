// Preserve visibility of nonzero values at tiny/large scales without changing data.
export function formatNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const magnitude = Math.abs(value);
  if (magnitude !== 0 && (magnitude < 1e-4 || magnitude >= 1e9))
    return value.toExponential(6);
  return value.toLocaleString(undefined, { maximumFractionDigits: 6 });
}
