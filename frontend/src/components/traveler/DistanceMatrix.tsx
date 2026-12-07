import { useState } from "react";
import { City, InputMode } from "../../types/traveler";
interface Props {
  cities: City[];
  distances: number[][];
  mode: InputMode;
  geographic?: boolean;
  onEdit: (i: number, j: number, value: number) => void;
}
export function DistanceMatrix({
  cities,
  distances,
  mode,
  onEdit,
  geographic = false,
}: Props) {
  const [rowPage, setRowPage] = useState(0);
  const [columnPage, setColumnPage] = useState(0);
  const pages = Math.max(1, Math.ceil(cities.length / 20));
  const rowStart = Math.min(rowPage, pages - 1) * 20;
  const columnStart = Math.min(columnPage, pages - 1) * 20;
  const indexed = cities.map((city, index) => ({ city, index }));
  const rows = indexed.slice(rowStart, rowStart + 20);
  const columns = indexed.slice(columnStart, columnStart + 20);
  return (
    <section className="tsp-panel">
      <h2>Matriz de distancias</h2>
      <p className="tsp-muted">
        {geographic
          ? "Distancias geográficas aproximadas en km. Matriz de solo lectura."
          : "Unidades genéricas. La diagonal es cero; editar una celda actualiza su simétrica."}{" "}
        {cities.length > 20 && "Vista paginada en bloques de 20 ciudades."}
      </p>
      {pages > 1 && (
        <div className="tsp-fields">
          <label>
            Bloque de filas
            <select
              value={Math.min(rowPage, pages - 1)}
              onChange={(e) => setRowPage(Number(e.target.value))}
            >
              {Array.from({ length: pages }, (_, i) => (
                <option key={i} value={i}>
                  {i * 20 + 1}–{Math.min((i + 1) * 20, cities.length)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bloque de columnas
            <select
              value={Math.min(columnPage, pages - 1)}
              onChange={(e) => setColumnPage(Number(e.target.value))}
            >
              {Array.from({ length: pages }, (_, i) => (
                <option key={i} value={i}>
                  {i * 20 + 1}–{Math.min((i + 1) * 20, cities.length)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="tsp-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Ciudad</th>
              {columns.map(({ city: c }) => (
                <th key={c.id}>{c.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ city: c, index: i }) => (
              <tr key={c.id}>
                <th>{c.name}</th>
                {columns.map(({ city: d, index: j }) => (
                  <td key={d.id}>
                    {mode === "matrix" && i !== j ? (
                      <input
                        aria-label={`Distancia ${c.name} a ${d.name}`}
                        type="number"
                        min="0"
                        max="1000000000000"
                        step="any"
                        value={
                          Number.isNaN(distances[i]?.[j])
                            ? ""
                            : (distances[i]?.[j] ?? 0)
                        }
                        onChange={(e) => onEdit(i, j, e.target.valueAsNumber)}
                      />
                    ) : (
                      (distances[i]?.[j] ?? 0).toLocaleString(undefined, {
                        maximumFractionDigits: 3,
                      })
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
