import { useState } from "react";
import "./comparison-charts.css";
import type {
  Algorithm,
  AlgorithmId,
  Comparison,
  Result,
} from "../../types/traveler";
import { comparisonBarFraction, comparisonValue } from "./comparisonMetrics";
import type { ComparisonMetric } from "./comparisonMetrics";
import { formatNumber } from "./formatNumber";
const colors: Record<AlgorithmId, string> = {
  held_karp: "#facc15",
  brute_force: "#a78bfa",
  nearest_neighbor: "#22d3ee",
  two_opt: "#22c55e",
  kenny_recursive: '#fb923c',
};
function Bars({
  title,
  note,
  unit,
  rows,
  onSelect,
  log = false,
}: {
  title: string;
  note: string;
  unit: string;
  rows: {
    result: Result;
    name: string;
    value: number | null;
    detail?: string;
  }[];
  onSelect: (r: Result) => void;
  log?: boolean;
}) {
  const values = rows.flatMap((row) =>
      row.value !== null && (!log || row.value > 0) ? [row.value] : [],
    ),
    maximum = Math.max(0, ...values),
    minimum = Math.min(...values);
  const logMin = values.length ? Math.floor(Math.log10(minimum)) - 1 : 0,
    logMax = values.length ? Math.ceil(Math.log10(maximum)) : 1;
  return (
    <section className="flight-comparison-chart" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <span>{unit}</span>
      </header>
      <p>{note}</p>
      <div className="flight-comparison-bars">
        {rows.map((row) => {
          const fraction = log
            ? row.value !== null && row.value > 0
              ? (Math.log10(row.value) - logMin) / (logMax - logMin || 1)
              : null
            : comparisonBarFraction(row.value, maximum);
          return (
            <button
              key={row.result.algorithm}
              className="flight-comparison-bar"
              onClick={() => onSelect(row.result)}
              aria-label={`Ver resultado ${row.name}: ${title}`}
            >
              <span className="flight-comparison-bar-label">
                <span>
                  <i style={{ background: colors[row.result.algorithm] }} />
                  {row.name}
                  {row.result.status === "timeout" && row.result.isValid && (
                    <small> · parcial</small>
                  )}
                </span>
                <strong>
                  {formatNumber(row.value)}
                  {row.value !== null ? ` ${unit}` : ""}
                </strong>
              </span>
              <svg
                viewBox="0 0 100 6"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect width="100" height="6" fill="#1c3040" rx="1" />
                {fraction !== null && (
                  <>
                    {fraction > 0 ? (
                      <rect
                        width={Math.max(0, Math.min(100, fraction * 100))}
                        height="6"
                        fill={colors[row.result.algorithm]}
                        rx="1"
                      />
                    ) : (
                      <line
                        x1="0.5"
                        x2="0.5"
                        y1="0"
                        y2="6"
                        stroke={colors[row.result.algorithm]}
                        strokeWidth="1"
                      />
                    )}
                  </>
                )}
              </svg>
              {row.value === null && (
                <small>{row.detail || "Dato no disponible"}</small>
              )}
              {log && row.value === 0 && (
                <small>Cero reportado: fuera de la escala logarítmica.</small>
              )}
            </button>
          );
        })}
      </div>
      <div className="flight-comparison-axis">
        <span>{log && values.length ? formatNumber(10 ** logMin) : "0"}</span>
        <span>
          {values.length
            ? `${formatNumber(log ? 10 ** logMax : maximum)} ${unit}`
            : "Sin valores aplicables"}
        </span>
      </div>
    </section>
  );
}
export function ComparisonCharts({
  comparison,
  algorithms,
  unit,
  onSelect,
}: {
  comparison: Comparison;
  algorithms: Algorithm[];
  unit: string;
  onSelect: (result: Result) => void;
}) {
  const [log, setLog] = useState(false);
  const rows = (metric: ComparisonMetric) =>
    comparison.results.map((result) => ({
      result,
      name:
        algorithms.find((a) => a.id === result.algorithm)?.name ??
        result.algorithm,
      value: comparisonValue(result, metric, comparison),
      detail:
        metric === "time"
          ? result.status === "timeout"
            ? "Límite agotado; no es tiempo de finalización."
            : result.status === "skipped"
              ? "No inició la ejecución."
              : "Sin tiempo de finalización válido."
          : metric === "gap"
            ? comparison.experimentalInconsistency
              ? "Referencia inconsistente; error retirado."
              : result.errorPercentReason ||
                "Sin referencia óptima o porcentaje definido."
            : "Dato no disponible.",
    }));
  const memory = rows("memory"),
    divisor = memory.some(
      (row) => row.value !== null && row.value >= 1024 * 1024,
    )
      ? 1024 * 1024
      : 1024;
  const twoOpt = comparison.results.find(
    (r) => r.algorithm === "two_opt" && r.isValid,
  );
  const initial = twoOpt?.metrics.initialDistance;
  return (
    <div className="flight-comparison-visuals">
      <div className="flight-comparison-chart-heading">
        <div>
          <span className="flight-kicker">ANÁLISIS DE LA MISMA INSTANCIA</span>
          <h3>Una ruta, cuatro perspectivas.</h3>
        </div>
        <label>
          <input
            type="checkbox"
            checked={log}
            onChange={(e) => setLog(e.target.checked)}
          />
          Tiempo en escala logarítmica
        </label>
      </div>
      <div className="flight-comparison-grid">
        <Bars
          title="Tiempo de cálculo"
          unit="ms"
          note="Menor es mejor · solo ejecuciones completas y válidas."
          rows={rows("time")}
          log={log}
          onSelect={onSelect}
        />
        <Bars
          title="Distancia del recorrido"
          unit={unit}
          note={
            comparison.experimentalInconsistency
              ? "Costos originales; referencia óptima retirada por inconsistencia."
              : "Menor es mejor · las rutas parciales se identifican explícitamente."
          }
          rows={rows("distance")}
          onSelect={onSelect}
        />
        <Bars
          title="Error respecto al óptimo"
          unit="%"
          note="Cero significa equivalencia con el óptimo conocido, sin certificar una heurística."
          rows={rows("gap")}
          onSelect={onSelect}
        />
        <Bars
          title="Memoria total estimada"
          unit={divisor === 1024 ? "KiB" : "MiB"}
          note="Matriz + auxiliar; incluye estimaciones previas de algoritmos omitidos. No es RSS."
          rows={memory.map((row) => ({
            ...row,
            value: row.value === null ? null : row.value / divisor,
          }))}
          onSelect={onSelect}
        />
      </div>
      {twoOpt &&
        !comparison.experimentalInconsistency &&
        typeof initial === "number" &&
        Number.isFinite(initial) &&
        initial >= 0 &&
        twoOpt.totalDistance !== null && (
          <div className="flight-comparison-improvement">
            <div>
              <span className="flight-kicker">
                NN + 2-OPT / ANTES Y DESPUÉS
              </span>
              <p>
                De {formatNumber(initial)} a{" "}
                <b>
                  {formatNumber(twoOpt.totalDistance)} {unit}
                </b>
              </p>
            </div>
            <strong>
              {comparison.twoOptImprovementPercent === null
                ? "—"
                : `${formatNumber(comparison.twoOptImprovementPercent)} %`}
              <small>reducción sobre su ruta NN inicial</small>
            </strong>
          </div>
        )}
      <p className="tsp-muted">
        Cada gráfico tiene su propia escala. Haz clic en un algoritmo para ver
        su resultado en el mapa. «—» indica un dato no aplicable; no equivale a
        cero.
      </p>
    </div>
  );
}
