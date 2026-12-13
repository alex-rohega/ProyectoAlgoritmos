import { Algorithm, Comparison, Result } from "../../types/traveler";
import { formatNumber } from "./formatNumber";
import { ComparisonCharts } from "./ComparisonCharts";
import { bestFoundDistance, comparisonValue, type ComparisonMetric } from "./comparisonMetrics";
import { lazy, Suspense, useState } from "react";
import "./algorithm-source.css";
const AlgorithmSourceModal = lazy(() => import("./AlgorithmSourceModal"));
export function ComparisonTable({
  comparison,
  algorithms,
  onSelect,
  unit = "u.",
  highlightedMetric,
}: {
  comparison: Comparison;
  algorithms: Algorithm[];
  onSelect: (r: Result) => void;
  unit?: string;
  highlightedMetric?: ComparisonMetric;
}) {
  const [sourceAlgorithm, setSourceAlgorithm] = useState<Algorithm | null>(
    null,
  );
  const name = (id: string | null) =>
    algorithms.find((a) => a.id === id)?.name ?? "—";
  return (
    <section className="tsp-panel">
      <h2>Comparación</h2>
      {comparison.experimentalInconsistency && (
        <p className="tsp-error">
          Se detectaron costos inconsistentes con la referencia exacta. Se
          retiró la referencia óptima; revisa la matriz y ambas rutas.
        </p>
      )}
      <p className="tsp-muted">
        Más rápido (completados): {name(comparison.fastestAlgorithm)} · Menor
        distancia encontrada: {name(comparison.bestAlgorithm)}
      </p>
      <p>
        Mejor distancia encontrada:{" "}
        {formatNumber(bestFoundDistance(comparison))} {unit}. Es una referencia de esta comparación, no un óptimo demostrado.
      </p>
      <ComparisonCharts
        comparison={comparison}
        algorithms={algorithms}
        unit={unit}
        onSelect={onSelect}
        highlightedMetric={highlightedMetric}
      />
      <details className="flight-comparison-table" open>
        <summary>Resultados numéricos y estados</summary>
        <div className="tsp-table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Algoritmo",
                  `Distancia (${unit})`,
                  "Tiempo (ms)",
                  "Diferencia vs. mejor ruta (%)",
                  "Estado",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.results.map((r) => (
                <tr key={r.algorithm}>
                  <td>
                    <button onClick={() => onSelect(r)}>
                      {name(r.algorithm)}
                      {r.algorithm === "kenny_recursive" && (
                        <span className="flight-kicker">
                          {" "}
                          · Algoritmo propio
                        </span>
                      )}
                    </button>
                    <button
                      className="flight-source-eye"
                      title="Ver código fuente"
                      aria-label={`Ver código fuente de ${name(r.algorithm)}`}
                      onClick={() => {
                        const entry = algorithms.find(
                          (a) => a.id === r.algorithm,
                        );
                        if (entry) setSourceAlgorithm(entry);
                      }}
                    >
                      <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                        <circle
                          cx="12"
                          cy="12"
                          r="3"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                      </svg>
                    </button>
                    <small>
                      {r.algorithm === "kenny_recursive"
                        ? "Proyecto · "
                        : "Referencia · "}
                      {r.isOptimal
                        ? "Óptimo demostrado"
                        : algorithms.find((a) => a.id === r.algorithm)
                              ?.category === "exact"
                          ? "Exacto · sin certificación"
                          : r.completed && r.isValid && r.errorPercent === 0 && comparison.optimalDistance !== null
                            ? "Heurístico · alcanzó el óptimo en esta instancia"
                            : "Heurístico"}
                    </small>
                  </td>
                  <td>{formatNumber(r.totalDistance)}</td>
                  <td>
                    {r.executionTimeMs == null
                      ? "—"
                      : formatNumber(r.executionTimeMs)}
                  </td>
                  <td>
                    {comparisonValue(r, "gap", comparison) == null
                      ? "—"
                      : `${formatNumber(comparisonValue(r, "gap", comparison))} %`}
                  </td>
                  <td title={r.reason}>
                    {r.status}
                    {r.reason && <small>{r.reason}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {sourceAlgorithm && (
        <Suspense fallback={<p role="status">Cargando código fuente…</p>}>
          <AlgorithmSourceModal
            algorithm={sourceAlgorithm}
            onClose={() => setSourceAlgorithm(null)}
          />
        </Suspense>
      )}
    </section>
  );
}
