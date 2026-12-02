import { Algorithm, City, Result } from "../../types/traveler";
import { formatNumber } from "./formatNumber";
export function ResultPanel({
  result,
  algorithm,
  cities,
}: {
  result: Result;
  algorithm?: Algorithm;
  cities: City[];
}) {
  const name = (id: number) =>
    cities.find((c) => c.id === id)?.name ?? String(id);
  return (
    <section className="tsp-panel">
      <h2>{algorithm?.name ?? result.algorithm}</h2>
      <p className="tsp-status">
        {result.status} · {result.termination}
      </p>
      {result.reason && <p>{result.reason}</p>}
      <div className="tsp-stats">
        <div>
          <span>Distancia</span>
          <strong>{formatNumber(result.totalDistance)}</strong>
        </div>
        <div>
          <span>Tiempo C++</span>
          <strong>
            {result.executionTimeMs == null
              ? "—"
              : `${formatNumber(result.executionTimeMs)} ms`}
          </strong>
        </div>
        <div>
          <span>Visitadas</span>
          <strong>{result.isValid ? result.cityCount : 0}</strong>
        </div>
        <div>
          <span>Solución</span>
          <strong>
            {algorithm?.category === "exact" ? "Exacta" : "Heurística"}
          </strong>
        </div>
      </div>
      <p>
        {result.isOptimal
          ? "Óptimo certificado por búsqueda exacta completa (precisión numérica)."
          : "Sin garantía de óptimo global."}{" "}
        {result.isValid ? "Recorrido validado." : "Sin recorrido válido."}
      </p>
      <p className="tsp-muted">
        Tiempo: {algorithm?.timeComplexity} · Espacio auxiliar:{" "}
        {algorithm?.spaceComplexity} (sin matriz)
      </p>
      <p className="tsp-route">
        {result.isValid && result.route.map(name).join(" → ")}
      </p>
      <details>
        <summary>Métricas reales</summary>
        <dl>
          {result.estimatedTotalMemoryBytes != null && (
            <>
              <div>
                <dt>Matriz de entrada (bytes)</dt>
                <dd>{formatNumber(result.inputMatrixMemoryBytes)}</dd>
              </div>
              <div>
                <dt>Auxiliar estimada (bytes)</dt>
                <dd>{formatNumber(result.estimatedAuxiliaryMemoryBytes)}</dd>
              </div>
              <div>
                <dt>Total estimado (bytes)</dt>
                <dd>{formatNumber(result.estimatedTotalMemoryBytes)}</dd>
              </div>
            </>
          )}
          {Object.entries(result.metrics).map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>
                {value?.toLocaleString(undefined, {
                  maximumFractionDigits: 6,
                }) ?? "—"}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
