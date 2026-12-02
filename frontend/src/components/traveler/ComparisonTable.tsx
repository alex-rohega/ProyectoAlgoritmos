import { Algorithm, Comparison, Result } from "../../types/traveler";
import { formatNumber } from "./formatNumber";
export function ComparisonTable({
  comparison,
  algorithms,
  onSelect,
}: {
  comparison: Comparison;
  algorithms: Algorithm[];
  onSelect: (r: Result) => void;
}) {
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
        Óptimo conocido:{" "}
        {comparison.optimalDistance?.toLocaleString() ?? "No disponible"} ·
        Mejora 2-Opt sobre su ruta inicial NN:{" "}
        {comparison.twoOptImprovementPercent?.toFixed(3) ?? "—"} %
      </p>
      <div className="tsp-table-scroll">
        <table>
          <thead>
            <tr>
              {[
                "Algoritmo",
                "Tipo",
                "Distancia",
                "Tiempo (ms)",
                "Error al óptimo",
                "Optimalidad",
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
                  <button disabled={!r.isValid} onClick={() => onSelect(r)}>
                    {name(r.algorithm)}
                  </button>
                </td>
                <td>
                  {algorithms.find((a) => a.id === r.algorithm)?.category}
                </td>
                <td>{formatNumber(r.totalDistance)}</td>
                <td>
                  {r.executionTimeMs == null
                    ? "—"
                    : formatNumber(r.executionTimeMs)}
                </td>
                <td>
                  {r.errorPercent == null
                    ? "—"
                    : `${r.errorPercent.toFixed(3)} %`}
                </td>
                <td>{r.isOptimal ? "Óptimo" : "No garantizado"}</td>
                <td title={r.reason}>
                  {r.status}
                  {r.reason && <small>{r.reason}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
