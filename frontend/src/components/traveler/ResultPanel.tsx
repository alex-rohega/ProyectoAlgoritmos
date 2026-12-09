import type { Algorithm, Result } from "../../types/traveler";
import { formatNumber } from "./formatNumber";
export function ResultPanel({
  result,
  algorithm,
  unit,
  onDetails,
}: {
  result: Result | null;
  algorithm?: Algorithm;
  unit: string;
  onDetails: () => void;
}) {
  const kind = !result?.isValid
    ? "—"
    : result.status === "timeout"
      ? "Ruta parcial"
      : result.isOptimal
        ? "Ruta óptima"
        : result.completed && result.errorPercent === 0 && result.algorithm === "kenny_recursive"
          ? "Óptimo en esta instancia"
        : algorithm?.category === "heuristic"
          ? "Ruta heurística"
          : "Sin certificar";
  return (
    <section className="flight-result-strip" aria-label="Resultados del vuelo">
      <div>
        <span>
          DISTANCIA TOTAL <small>{unit}</small>
        </span>
        <strong>{formatNumber(result?.totalDistance)}</strong>
      </div>
      <div>
        <span>
          TIEMPO C++ <small>ms</small>
        </span>
        <strong>{formatNumber(result?.executionTimeMs)}</strong>
      </div>
      <div>
        <span>DESTINOS VISITADOS</span>
        <strong>
          {result?.isValid ? String(result.cityCount).padStart(2, "0") : "—"}
        </strong>
      </div>
      <div>
        <span>TIPO DE SOLUCIÓN</span>
        <strong className={result?.isOptimal ? "optimal" : ""}>{kind}</strong>
        {result && (
          <button className="flight-text-button" onClick={onDetails}>
            Detalles técnicos
          </button>
        )}
      </div>
    </section>
  );
}
