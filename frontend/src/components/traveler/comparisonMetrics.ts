import type { Comparison, Result } from "../../types/traveler";
export type ComparisonMetric = "time" | "distance" | "gap" | "memory";
export function comparisonValue(
  result: Result,
  metric: ComparisonMetric,
  comparison: Comparison,
): number | null {
  let value: number | null | undefined;
  if (metric === "time")
    value =
      result.status === "completed" && result.isValid
        ? result.executionTimeMs
        : null;
  else if (metric === "distance")
    value = result.isValid ? result.totalDistance : null;
  else if (metric === "gap")
    value =
      result.isValid &&
      !comparison.experimentalInconsistency &&
      comparison.optimalDistance !== null
        ? result.errorPercent
        : null;
  else value = result.estimatedTotalMemoryBytes;
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}
export function comparisonBarFraction(
  value: number | null,
  maximum: number,
): number | null {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isFinite(maximum) ||
    maximum < 0
  )
    return null;
  return maximum === 0 ? 0 : Math.min(1, value / maximum);
}

export function comparisonMemoryScale(comparison: Comparison) {
  const mib = 1024 * 1024;
  return comparison.results.some(
    (result) => (comparisonValue(result, "memory", comparison) ?? 0) >= mib,
  )
    ? { divisor: mib, unit: "MiB" }
    : { divisor: 1024, unit: "KiB" };
}
