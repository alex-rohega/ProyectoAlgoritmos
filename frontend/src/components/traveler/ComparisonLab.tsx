import { useRef, useState } from "react";
import type { Algorithm, Comparison, Result } from "../../types/traveler";
import { ComparisonLabAmbience } from "./ComparisonLabAmbience";
import { ComparisonTable } from "./ComparisonTable";
import { FlightModal } from "./FlightModal";
import {
  comparisonMemoryScale,
  comparisonValue,
  type ComparisonMetric,
} from "./comparisonMetrics";
import { formatNumber } from "./formatNumber";

const metrics = ["time", "distance", "gap", "memory"] as const;
const noValue: Record<ComparisonMetric, string> = {
  time: "Para comparar la velocidad necesitamos ejecuciones completas y válidas.",
  distance: "Todavía no tenemos un recorrido completo y válido para comparar.",
  gap: "Necesitamos una ruta válida y una distancia de referencia que permita calcular el porcentaje.",
  memory: "Esta ejecución no tiene una estimación de memoria disponible.",
};

function explain(
  metric: ComparisonMetric,
  comparison: Comparison,
  algorithms: Algorithm[],
  unit: string,
) {
  const entries = comparison.results.flatMap((result) => {
    const value = comparisonValue(result, metric, comparison);
    return value === null ? [] : [{ value, algorithm: result.algorithm }];
  });
  const [first] = entries.sort((a, b) => a.value - b.value);
  if (!first) return noValue[metric];

  const leaders = entries.filter((entry) => entry.value === first.value);
  const name = (algorithm: Result["algorithm"]) =>
    (algorithms.find(({ id }) => id === algorithm)?.name ?? algorithm) +
    ((metric === "distance" || metric === "gap") && comparison.results.find(result => result.algorithm === algorithm)?.status === "timeout" ? " (ruta parcial)" : "");
  const subject = leaders.map(({ algorithm }) => name(algorithm)).join(" y ");
  const tied = leaders.length > 1;
  const only = entries.length === 1;
  const value = formatNumber(first.value);
  const runnerUp = entries.length === 2 && !tied ? entries[1] : undefined;

  switch (metric) {
    case "time":
      if (runnerUp)
        return `${subject} terminó primero en ${value} ms, frente a ${formatNumber(runnerUp.value)} ms de ${name(runnerUp.algorithm)}.`;
      if (only) return `El único tiempo válido fue de ${subject}: ${value} ms.`;
      return tied
        ? `${subject} tardaron lo mismo: ${value} ms.`
        : `${subject} terminó primero en ${value} ms. Aquí gana la barra más corta.`;
    case "distance":
      if (runnerUp)
        return `${subject} encontró la ruta más corta: ${value} ${unit} frente a ${formatNumber(runnerUp.value)} ${unit} de ${name(runnerUp.algorithm)}.`;
      if (only) return `${subject} registró el único recorrido válido: ${value} ${unit}.`;
      return tied
        ? `${subject} recorrieron la misma distancia: ${value} ${unit}.`
        : `${subject} encontró el recorrido más corto: ${value} ${unit}.`;
    case "gap":
      if (first.value === 0 && runnerUp)
        return `${subject} obtuvo la mejor distancia encontrada (0 %). La ruta de ${name(runnerUp.algorithm)} fue un ${formatNumber(runnerUp.value)} % más larga. Esto no demuestra el óptimo global.`;
      return first.value === 0
        ? `${subject} ${tied ? "igualaron" : "obtuvo"} la mejor distancia encontrada (0 %). La referencia es la menor distancia de esta comparación, sin garantía de óptimo global.`
        : `${subject} ${tied ? "quedaron" : "quedó"} un ${value} % por encima de la mejor distancia encontrada, que puede corresponder a una ruta parcial. No es un error respecto al óptimo global.`;
    case "memory": {
      const { divisor, unit: memoryUnit } = comparisonMemoryScale(comparison);
      const amount = `${formatNumber(first.value / divisor)} ${memoryUnit}`;
      if (runnerUp)
        return `${subject} tuvo la menor estimación: ${amount} frente a ${formatNumber(runnerUp.value / divisor)} ${memoryUnit} de ${name(runnerUp.algorithm)}.`;
      const finding = only
        ? `Solo ${subject} tiene una estimación: ${amount}.`
        : tied
          ? `La menor estimación fue un empate de ${amount}.`
          : `${subject} tuvo la menor estimación: ${amount}.`;
      return `${finding} Incluye la matriz y la memoria auxiliar.`;
    }
  }
}

export function ComparisonLab({
  comparison,
  algorithms,
  unit,
  onClose,
  onSelect,
}: {
  comparison: Comparison;
  algorithms: Algorithm[];
  unit: string;
  onClose: () => void;
  onSelect: (result: Result) => void;
}) {
  const [step, setStep] = useState<number | null>(0);
  const primary = useRef<HTMLButtonElement>(null);
  const metric = step === null ? undefined : metrics[step];
  const line = metric
    ? explain(metric, comparison, algorithms, unit === "u." ? "unidades" : unit)
    : "";

  function goTo(next: number | null) {
    primary.current?.focus();
    setStep(next);
  }

  return (
    <FlightModal
      title="Tablero de salidas"
      className={metric ? "flight-comparison-lab is-guided" : "flight-comparison-lab"}
      onClose={onClose}
      scene={
        <>
          <ComparisonLabAmbience
            speech={metric}
            mouthCycles={Math.ceil(line.split(/\s+/).length * 0.65)}
          />
          <aside className="comparison-lab-dialogue" aria-label="Explicación del ingeniero">
            <div role="status" aria-atomic="true">
              {step !== null && (
                <>
                  <strong>Ing. Miguel Ardón <span>{step + 1}/{metrics.length}</span></strong>
                  <p>{line}</p>
                </>
              )}
            </div>
            <div className="comparison-lab-dialogue-actions">
              {step !== null && (
                <>
                  <button type="button" onClick={() => goTo(null)}>Omitir</button>
                  {step > 0 && (
                    <button type="button" onClick={() => goTo(step - 1)}>Atrás</button>
                  )}
                </>
              )}
              <button
                ref={primary}
                type="button"
                onClick={() =>
                  goTo(step === null ? 0 : step + 1 < metrics.length ? step + 1 : null)
                }
              >
                {step === null
                  ? "Repetir explicación"
                  : step === metrics.length - 1
                    ? "Listo"
                    : "Siguiente"}
              </button>
            </div>
          </aside>
        </>
      }
    >
      <ComparisonTable
        comparison={comparison}
        algorithms={algorithms}
        unit={unit}
        onSelect={onSelect}
        highlightedMetric={metric}
      />
    </FlightModal>
  );
}
