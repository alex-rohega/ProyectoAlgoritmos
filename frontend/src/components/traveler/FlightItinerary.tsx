import type { City, Result } from "../../types/traveler";
import type { FlightProgress } from "./WorldMap";
import { formatNumber } from "./formatNumber";
export function FlightItinerary({
  result,
  cities,
  distances,
  unit,
  progress,
  selected,
  onSelect,
}: {
  result: Result | null;
  cities: City[];
  distances: number[][];
  unit: string;
  progress: FlightProgress;
  selected: number | null;
  onSelect: (leg: number) => void;
}) {
  const indices = new Map(cities.map((c, i) => [c.id, i]));
  const name = (id: number) =>
    cities[indices.get(id) ?? -1]?.name ?? String(id);
  return (
    <details className="flight-itinerary">
      <summary>
        <span>
          PLAN DE VUELO <b>/ ITINERARIO</b>
        </span>
        <span>
          {result?.isValid
            ? `${result.route.length - 1} VUELOS · VER MÁS`
            : "SIN RUTA ASIGNADA"}
        </span>
      </summary>
      {result?.isValid ? (
        <div className="tsp-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Vuelo</th>
                <th>Origen</th>
                <th>Destino</th>
                <th>Distancia {unit}</th>
                <th>Simulación</th>
              </tr>
            </thead>
            <tbody>
              {result.route.slice(1).map((id, i) => (
                <tr key={i} className={selected === i ? "selected" : ""}>
                  <td>
                    <button onClick={() => onSelect(i)}>
                      TV{String(i + 1).padStart(3, "0")}
                    </button>
                  </td>
                  <td>{name(result.route[i])}</td>
                  <td>{name(id)}</td>
                  <td>
                    {formatNumber(
                      distances[indices.get(result.route[i]) ?? -1]?.[
                        indices.get(id) ?? -1
                      ],
                    )}
                  </td>
                  <td>
                    {progress.finished || i < progress.leg
                      ? "COMPLETADO"
                      : progress.playing && i === progress.leg
                        ? "EN VUELO"
                        : "PENDIENTE"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="tsp-muted">
          Genera destinos y despega para recibir tu itinerario.
        </p>
      )}
    </details>
  );
}
