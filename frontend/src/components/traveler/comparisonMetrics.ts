import type { Comparison, Result } from "../../types/traveler";
export type ComparisonMetric = "time" | "distance" | "gap" | "memory";
export function bestFoundDistance(comparison: Comparison): number | null {
  const distances = comparison.results.flatMap((result) => {
    const distance = result.totalDistance;
    return result.isValid && (result.status === "completed" || result.status === "timeout") &&
      typeof distance === "number" && Number.isFinite(distance) && distance >= 0
      ? [distance] : [];
  });
  return distances.length ? Math.min(...distances) : null;
}

export function differenceFromBest(result: Result, comparison: Comparison): number | null {
  const best = bestFoundDistance(comparison);
  const distance = result.totalDistance;
  if (best === null || !result.isValid ||
    (result.status !== "completed" && result.status !== "timeout") ||
    typeof distance !== "number" || !Number.isFinite(distance) || distance < 0) return null;
  const tolerance = 32 * Number.EPSILON * Math.max(best, distance) * Math.max(1, result.cityCount || 1);
  if (Math.abs(distance - best) <= tolerance) return 0;
  if (best === 0) return null;
  const percent = ((distance - best) / best) * 100;
  return Number.isFinite(percent) && percent >= 0 ? percent : null;
}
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
    value = differenceFromBest(result, comparison);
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
