import { useEffect, useMemo, useState } from "react";
import {
  describe,
  parseExperiment,
  currentExperimentRows,
  isCurrentAlgorithm,
} from "./importResults";
import type { ExperimentData, ExperimentRow } from "./importResults";
import { ExperimentCharts } from "./ExperimentCharts";
import { formatNumber } from "../formatNumber";
const fmt = (v: unknown) =>
  typeof v === "number" ? formatNumber(v) : v == null ? "—" : String(v);
export function ExperimentLab() {
  const [data, setData] = useState<ExperimentData | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const [showHistorical, setShowHistorical] = useState(false);
  const [originals, setOriginals] = useState<File[]>([]),
    [links, setLinks] = useState<{ name: string; url: string }[]>([]);
  const [filters, setFilters] = useState({
      algorithm: "all",
      city_count: "all",
      distribution: "all",
      seed: "all",
      scale: "all",
    }),
    [page, setPage] = useState(0);
  useEffect(() => {
    const next = originals.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }));
    setLinks(next);
    return () => next.forEach((link) => URL.revokeObjectURL(link.url));
  }, [originals]);
  const rows = useMemo(
    () =>
      (data ? currentExperimentRows(data.rows, showHistorical) : []).filter((row) =>
        Object.entries(filters).every(
          ([key, value]) => value === "all" || String(row[key]) === value,
        ),
      ),
    [data, filters, showHistorical],
  );
  const summary = useMemo(() => {
    const groups = new Map<string, ExperimentRow[]>();
    for (const row of rows) {
      const key = `${row.algorithm}/${row.city_count}/${row.distribution}/${row.scale}`;
      const list = groups.get(key) ?? [];
      list.push(row);
      groups.set(key, list);
    }
    return [...groups.values()].map((group) => {
      const done = group.filter((r) => r.status === "completed" && r.is_valid),
        times = describe(done.map((r) => r.execution_time_ms!));
      const instanceMeans = new Map<string, number[]>();
      for (const row of done)
        if (
          row.optimality_gap_percent !== null &&
          row.experimental_inconsistency !== true &&
          row.quality_valid !== false
        ) {
          const key = row.experiment_id + row.instance_id;
          const list = instanceMeans.get(key) ?? [];
          list.push(row.optimality_gap_percent);
          instanceMeans.set(key, list);
        }
      return {
        first: group[0],
        total: group.length,
        done: done.length,
        skipped: group.filter((r) => r.status === "skipped").length,
        timeouts: group.filter((r) => r.status === "timeout").length,
        errors: group.filter((r) => r.status === "error").length,
        times,
        gap: describe([...instanceMeans.values()].map((v) => describe(v).mean!))
          .mean,
      };
    });
  }, [rows]);
  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setLoading(true);
    setError("");
    try {
      const input = Array.from(files);
      if (
        input.some((f) => f.size > 50 * 1024 * 1024) ||
        input.reduce((s, f) => s + f.size, 0) > 60 * 1024 * 1024
      )
        throw new Error("Máximo 50 MiB por archivo y 60 MiB por selección.");
      const main =
        input.find((f) => f.name === "results.json") ??
        input.find((f) => f.name.toLowerCase().endsWith(".csv")) ??
        input[0];
      const parsed = parseExperiment(await main.text(), main.name);
      for (const [filename, key] of [
        ["configuration.json", "configuration"],
        ["metadata.json", "metadata"],
      ] as const) {
        const extra = input.find((f) => f.name === filename);
        if (extra) {
          const value: unknown = JSON.parse(await extra.text());
          if (!value || typeof value !== "object" || Array.isArray(value))
            throw new Error(`${filename} inválido.`);
          parsed[key] = value as Record<string, unknown>;
        }
      }
      setData(parsed);
      setShowHistorical(false);
      setOriginals(input);
      setFilters({
        algorithm: "all",
        city_count: "all",
        distribution: "all",
        seed: "all",
        scale: "all",
      });
      setPage(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Importación inválida.");
    } finally {
      setLoading(false);
    }
  };
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / 50) - 1),
  );
  return (
    <section className="tsp-experiment">
      <div className="tsp-panel">
        <h2>Experimentación</h2>
        <p>
          Ejecuta <code>traveler_benchmark</code> localmente en Release. Importa{" "}
          <code>results.json</code> o <code>raw_results.csv</code>; con CSV
          puedes seleccionar también configuration.json y metadata.json.
        </p>
        <p className="tsp-muted">
          Los perfiles experimentales se ejecutan exclusivamente mediante CLI.
          Este visor no ejecuta algoritmos ni envía los archivos al servidor.
        </p>
        <label>
          Importar resultados C++
          <input
            type="file"
            accept=".csv,.json"
            multiple
            disabled={loading}
            onChange={(e) => void importFiles(e.target.files)}
          />
        </label>
        {loading && <p role="status">Validando archivos…</p>}
        {error && (
          <p className="tsp-error" role="alert">
            {error}
          </p>
        )}
        {links.length > 0 && (
          <div className="tsp-buttons">
            {links.map((link) => (
              <a key={link.url} href={link.url} download={link.name}>
                Descargar original: {link.name}
              </a>
            ))}
          </div>
        )}
      </div>
      {data && (
        <>
          {data.rows.some((row) => !isCurrentAlgorithm(row.algorithm)) && (
            <p className="tsp-muted" role="status">
              Experimento histórico. Por defecto se muestran Held-Karp y Kenny Recursive;
              los datos originales se conservan completos.{" "}
              <label>
                <input
                  type="checkbox"
                  checked={showHistorical}
                  onChange={(e) => {
                    setShowHistorical(e.target.checked);
                    setFilters({ ...filters, algorithm: "all" });
                    setPage(0);
                  }}
                />{" "}
                Mostrar algoritmos retirados (histórico)
              </label>
            </p>
          )}
          <div
            className="flight-result-strip"
            aria-label="Resumen experimental"
          >
            <div>
              <span>OBSERVACIONES</span>
              <strong>{rows.length}</strong>
            </div>
            <div>
              <span>COMPLETAS</span>
              <strong>
                {rows.filter((r) => r.status === "completed").length}
              </strong>
            </div>
            <div>
              <span>TIMEOUTS / OMITIDAS</span>
              <strong>
                {rows.filter((r) => r.status === "timeout").length} /{" "}
                {rows.filter((r) => r.status === "skipped").length}
              </strong>
            </div>
            <div>
              <span>ERRORES / INCONSISTENCIAS</span>
              <strong>
                {rows.filter((r) => r.status === "error").length} /{" "}
                {
                  rows.filter((r) => r.experimental_inconsistency === true)
                    .length
                }
              </strong>
            </div>
          </div>
          <details className="tsp-panel">
            <summary>Filtros de observaciones</summary>
            <div className="tsp-experiment-filters">
              {Object.entries(filters).map(([key, value]) => (
                <label key={key}>
                  {
                    (
                      {
                        algorithm: "Algoritmo",
                        city_count: "Ciudades",
                        distribution: "Distribución",
                        seed: "Semilla",
                        scale: "Escala numérica",
                      } as Record<string, string>
                    )[key]
                  }
                  <select
                    value={value}
                    onChange={(e) => {
                      setFilters({ ...filters, [key]: e.target.value });
                      setPage(0);
                    }}
                  >
                    <option value="all">Todos</option>
                    {[...new Set(currentExperimentRows(data.rows,showHistorical).map((r) => String(r[key])))]
                      .sort((a, b) =>
                        key === "city_count" ||
                        key === "seed" ||
                        key === "scale"
                          ? Number(a) - Number(b)
                          : a.localeCompare(b),
                      )
                      .map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
              ))}
              <p>
                {rows.length} ejecuciones filtradas ·{" "}
                {rows.filter((r) => r.status === "completed").length} completas
                · {rows.filter((r) => r.status === "timeout").length} timeouts ·{" "}
                {rows.filter((r) => r.status === "skipped").length} omitidas ·{" "}
                {rows.filter((r) => r.status === "error").length} errores
                {" · "}
                {
                  rows.filter((r) => r.experimental_inconsistency === true)
                    .length
                }{" "}
                inconsistencias
              </p>
              {rows.some(
                (r) =>
                  r.experimental_inconsistency === true ||
                  r.quality_valid === false,
              ) && (
                <p className="tsp-error">
                  Hay referencias inconsistentes o datos de calidad no
                  aplicables. Se conservan las observaciones originales y se
                  excluyen de los promedios y gráficas de calidad.
                </p>
              )}
            </div>
          </details>
          <div className="tsp-panel">
            <h3>Configuración y equipo</h3>
            <details>
              <summary>Configuración del experimento</summary>
              <pre>
                {data.configuration
                  ? JSON.stringify(data.configuration, null, 2)
                  : "No incluida en el CSV; importa configuration.json junto al archivo."}
              </pre>
            </details>
            <details>
              <summary>Información del entorno</summary>
              <pre>
                {data.metadata
                  ? JSON.stringify(data.metadata, null, 2)
                  : "No incluida en el CSV; importa metadata.json junto al archivo."}
              </pre>
            </details>
          </div>
          <details className="tsp-panel">
            <summary>Estadísticas verificables</summary>
            <p className="tsp-muted">
              Tiempos: solo ejecuciones completas válidas. Desviación estándar
              muestral; p95 por rango más próximo. Calidad: cada instancia pesa
              lo mismo. El CSV quality_results separa la variabilidad dentro de
              una instancia. Las escalas numéricas se agrupan por separado en
              esta tabla.
            </p>
            <div className="tsp-table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Algoritmo",
                      "n",
                      "Distribución",
                      "Escala",
                      "Total",
                      "Completas",
                      "Omitidas",
                      "Timeouts",
                      "Errores",
                      "Media ms",
                      "Mediana ms",
                      "DE ms",
                      "p95 ms",
                      "Error medio %",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.map((s, i) => (
                    <tr key={i}>
                      {[
                        s.first.algorithm,
                        s.first.city_count,
                        s.first.distribution,
                        s.first.scale,
                        s.total,
                        s.done,
                        s.skipped,
                        s.timeouts,
                        s.errors,
                        s.times.mean,
                        s.times.median,
                        s.times.stddev,
                        s.times.p95,
                        s.gap,
                      ].map((v, j) => (
                        <td key={j}>{fmt(v)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="tsp-muted">
            Las gráficas agrupan las filas filtradas; selecciona una
            distribución/semilla para aislar instancias. Para escalabilidad
            numérica, consulta la escala en la tabla. Los datos ausentes
            permanecen ausentes.
          </p>
          <ExperimentCharts rows={rows} />
          <details className="tsp-panel">
            <summary>Ejecuciones originales</summary>
            <div className="tsp-buttons">
              <button
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Anterior
              </button>
              <span>
                Página {currentPage + 1} /{" "}
                {Math.max(1, Math.ceil(rows.length / 50))}
              </span>
              <button
                disabled={(currentPage + 1) * 50 >= rows.length}
                onClick={() => setPage(currentPage + 1)}
              >
                Siguiente
              </button>
            </div>
            <div className="tsp-table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Instancia",
                      "Algoritmo",
                      "n",
                      "Distribución",
                      "Semilla",
                      "Repetición",
                      "ms",
                      "Distancia",
                      "Error %",
                      "Estado",
                      "Terminación",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows
                    .slice(currentPage * 50, currentPage * 50 + 50)
                    .map((r, i) => (
                      <tr key={i}>
                        {[
                          r.instance_id,
                          r.algorithm,
                          r.city_count,
                          r.distribution,
                          r.seed,
                          r.repetition,
                          r.execution_time_ms,
                          r.total_distance,
                          r.optimality_gap_percent,
                          r.status,
                          r.termination,
                        ].map((v, j) => (
                          <td key={j}>{fmt(v)}</td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
