import { useEffect, useRef, useState } from "react";
import "./comparison-charts.css";
import type {
  Algorithm,
  AlgorithmId,
  Comparison,
  Result,
} from "../../types/traveler";
import {
  comparisonBarFraction,
  comparisonMemoryScale,
  comparisonValue,
  bestFoundDistance,
} from "./comparisonMetrics";
import type { ComparisonMetric } from "./comparisonMetrics";
import { formatNumber } from "./formatNumber";
const colors: Record<AlgorithmId, string> = {
  two_opt: "#facc15",
  kenny_recursive: '#fb923c',
};
function Bars({
  title,
  note,
  unit,
  rows,
  onSelect,
  log = false,
  highlighted,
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
  highlighted: boolean;
}) {
  const values = rows.flatMap((row) =>
      row.value !== null && (!log || row.value > 0) ? [row.value] : [],
    ),
    maximum = Math.max(0, ...values),
    minimum = Math.min(...values);
  const logMin = values.length ? Math.floor(Math.log10(minimum)) - 1 : 0,
    logMax = values.length ? Math.ceil(Math.log10(maximum)) : 1;
  return (
    <section
      className={`flight-comparison-chart${highlighted ? " is-highlighted" : ""}`}
      aria-label={title}
      aria-current={highlighted ? "step" : undefined}
    >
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
  highlightedMetric,
}: {
  comparison: Comparison;
  algorithms: Algorithm[];
  unit: string;
  onSelect: (result: Result) => void;
  highlightedMetric?: ComparisonMetric;
}) {
  const [log, setLog] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!highlightedMetric) return;
    const frame = requestAnimationFrame(() => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      grid.current?.querySelector(".is-highlighted")?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: reduceMotion ? "instant" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightedMetric]);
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
            ? bestFoundDistance(comparison) === 0 && result.isValid && (result.totalDistance ?? 0) > 0
              ? "La mejor distancia es cero: el porcentaje no está definido."
              : "Se necesita un recorrido válido y una mejor distancia de referencia."
            : "Dato no disponible.",
    }));
  const { divisor, unit: memoryUnit } = comparisonMemoryScale(comparison);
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
      <div className="flight-comparison-grid" ref={grid}>
        <Bars
          highlighted={highlightedMetric === "time"}
          title="Tiempo de cálculo"
          unit="ms"
          note="Menor es mejor · solo ejecuciones completas y válidas."
          rows={rows("time")}
          log={log}
          onSelect={onSelect}
        />
        <Bars
          highlighted={highlightedMetric === "distance"}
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
          highlighted={highlightedMetric === "gap"}
          title="Diferencia respecto a la mejor ruta"
          unit="%"
          note="0 % identifica la mejor distancia encontrada en esta comparación; no garantiza el óptimo global."
          rows={rows("gap")}
          onSelect={onSelect}
        />
        <Bars
          highlighted={highlightedMetric === "memory"}
          title="Memoria total estimada"
          unit={memoryUnit}
          note="Matriz + auxiliar; incluye estimaciones previas de algoritmos omitidos. No es RSS."
          rows={rows("memory").map((row) => ({
            ...row,
            value: row.value === null ? null : row.value / divisor,
          }))}
          onSelect={onSelect}
        />
      </div>
      <p className="tsp-muted">
        Cada gráfico tiene su propia escala. Haz clic en un algoritmo para ver
        su resultado en el mapa. «—» indica un dato no aplicable; no equivale a
        cero.
      </p>
    </div>
  );
}
