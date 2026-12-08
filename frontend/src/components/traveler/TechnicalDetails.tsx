import type { Algorithm, Result } from "../../types/traveler";
import { formatNumber } from "./formatNumber";
export function TechnicalDetails({
  result,
  algorithm,
}: {
  result: Result;
  algorithm?: Algorithm;
}) {
  return (
    <>
      <p>
        {algorithm?.name ?? result.algorithm} ·{" "}
        <b>
          {result.status} / {result.termination}
        </b>
      </p>
      <p>{result.reason || "Recorrido validado por el backend C++."}</p>
      <p className="tsp-muted">
        {result.isOptimal
          ? "Óptimo certificado por búsqueda exacta completa, sujeto a precisión numérica."
          : "No se ha demostrado optimalidad global."}
      </p>
      <p>
        Tiempo {algorithm?.timeComplexity} · Espacio auxiliar{" "}
        {algorithm?.spaceComplexity}
      </p>
      <dl>
        {Object.entries({
          inputMatrixMemoryBytes: result.inputMatrixMemoryBytes,
          estimatedAuxiliaryMemoryBytes: result.estimatedAuxiliaryMemoryBytes,
          estimatedTotalMemoryBytes: result.estimatedTotalMemoryBytes,
          memoryBudgetBytes: result.memoryBudgetBytes,
          totalMemoryBudgetBytes: result.totalMemoryBudgetBytes,
          ...result.metrics,
        }).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="tsp-muted">
        Memoria estimada en bytes, no pico RSS. Matriz contabilizada una vez.
        Los tiempos pertenecen a C++, no a la animación.
      </p>
    </>
  );
}
