import { useState } from "react";
import { describe } from "./importResults";
import type { ExperimentRow } from "./importResults";
type Point = { x: number; y: number | null };
type Series = { name: string; points: Point[]; dashed?: boolean; color?:string };
const palette = [
  "#f59e0b",
  "#38bdf8",
  "#2dd4bf",
  "#c4a5ff",
  "#fb7185",
  "#a3e635",
  "#ffffff",
  "#f472b6",
];
const names: Record<string, string> = {
  held_karp: "Held-Karp",
  brute_force: "Brute Force",
  nearest_neighbor: "Nearest Neighbor",
  two_opt: "2-opt",
  kenny_recursive: 'Kenny Recursive',
};
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const label = (value: number) =>
  value === 0
    ? "0"
    : Math.abs(value) >= 1e5 || Math.abs(value) < 0.001
      ? value.toExponential(1)
      : value.toLocaleString(undefined, { maximumFractionDigits: 3 });
export function Plot({
  title,
  unit,
  series,
  log = false,
}: {
  title: string;
  unit: string;
  series: Series[];
  log?: boolean;
}) {
  const valid = series.flatMap((s) =>
    s.points.filter((p) => finite(p.y) && (!log || p.y > 0)),
  );
  const xs = valid.map((p) => p.x),
    ys = valid.map((p) => (log ? Math.log10(p.y!) : p.y!));
  const minX = Math.min(...xs, 0),
    maxX = Math.max(...xs, 1);
  const minY = Math.min(...ys, 0),
    maxY = Math.max(...ys, minY);
  const spanY = maxY - minY || 1;
  const x = (n: number) => 85 + ((n - minX) / (maxX - minX || 1)) * 620;
  const y = (n: number) =>
    250 - (((log ? Math.log10(n) : n) - minY) / spanY) * 205;
  return (
    <section className="tsp-panel tsp-chart">
      <h3>{title}</h3>
      <p className="tsp-muted">
        X: ciudades · Y: {unit}
        {log ? " · log₁₀ (se omiten ceros)" : ""}
      </p>
      {valid.length ? (
        <svg viewBox="0 0 760 300" role="img" aria-label={title}>
          <line x1="85" y1="250" x2="705" y2="250" stroke="#708894" />
          <line x1="85" y1="45" x2="85" y2="250" stroke="#708894" />
          {Array.from({ length: 5 }, (_, i) => {
            const value = minY + (i / 4) * spanY,
              yy = 250 - (i / 4) * 205;
            return (
              <g key={i}>
                <line x1="85" y1={yy} x2="705" y2={yy} stroke="#243743" />
                <text
                  x="77"
                  y={yy + 4}
                  textAnchor="end"
                  fill="#9cb0bc"
                  fontSize="11"
                >
                  {label(log ? 10 ** value : value)}
                </text>
              </g>
            );
          })}
          {[...new Set(xs)]
            .sort((a, b) => a - b)
            .filter(
              (_, i, all) =>
                all.length < 12 || i % Math.ceil(all.length / 10) === 0,
            )
            .map((n) => (
              <text
                key={n}
                x={x(n)}
                y="274"
                textAnchor="middle"
                fill="#9cb0bc"
                fontSize="11"
              >
                {n}
              </text>
            ))}
          {series.map((s, i) => {
            const points = s.points.filter(
              (p) => finite(p.y) && (!log || p.y > 0),
            );
            const segments: Point[][] = [[]];
            for (const point of s.points) {
              if (finite(point.y) && (!log || point.y > 0))
                segments[segments.length - 1].push(point);
              else if (segments[segments.length - 1].length) segments.push([]);
            }
            return (
              <g key={s.name}>
                {segments
                  .filter((segment) => segment.length)
                  .map((segment, index) => (
                    <polyline
                      key={index}
                      fill="none"
                      stroke={s.color ?? palette[i % palette.length]}
                      strokeWidth="2"
                      strokeDasharray={s.dashed ? "6 4" : undefined}
                      points={segment
                        .map((p) => `${x(p.x)},${y(p.y!)}`)
                        .join(" ")}
                    />
                  ))}
                {points.map((p) => (
                  <circle
                    key={p.x}
                    cx={x(p.x)}
                    cy={y(p.y!)}
                    r="3.5"
                    fill={s.color ?? palette[i % palette.length]}
                  >
                    <title>
                      {s.name}: n={p.x}, {p.y} {unit}
                    </title>
                  </circle>
                ))}
              </g>
            );
          })}
        </svg>
      ) : (
        <p className="tsp-muted">
          Sin mediciones aplicables. Los valores desconocidos no se sustituyen
          por cero.
        </p>
      )}
      <div className="tsp-chart-legend">
        {series.map((s, i) => (
          <span key={s.name} style={{ color: s.color ?? palette[i % palette.length] }}>
            {s.dashed ? "┄" : "●"} {s.name}
          </span>
        ))}
      </div>
    </section>
  );
}
export function ExperimentCharts({ rows }: { rows: ExperimentRow[] }) {
  const [family, setFamily] = useState("performance");
  const [log, setLog] = useState(false),
    [stat, setStat] = useState<"median" | "mean">("median");
  const [memory, setMemory] = useState("estimated_auxiliary_memory_bytes"),
    [operation, setOperation] = useState("states_evaluated");
  const [theory, setTheory] = useState("expected");
  const completed = rows.filter((r) => r.status === "completed" && r.is_valid);
  const indexed = new Map<string, ExperimentRow[]>();
  for (const row of completed) {
    const key = `${row.algorithm}/${row.city_count}`;
    const group = indexed.get(key) ?? [];
    group.push(row);
    indexed.set(key, group);
  }
  const groupFor = (id: string, n: number) => indexed.get(`${id}/${n}`) ?? [];
  const ids = [...new Set(rows.map((r) => r.algorithm))],
    sizes = [...new Set(rows.map((r) => r.city_count))].sort((a, b) => a - b);
  const aggregate = (
    input: ExperimentRow[],
    field: string,
    balanced = false,
  ): number | null => {
    if (
      [
        "total_distance",
        "initial_distance",
        "optimality_gap_percent",
        "improvement_percent",
      ].includes(field)
    )
      input = input.filter(
        (row) =>
          row.experimental_inconsistency !== true &&
          row.quality_valid !== false,
      );
    if (!balanced)
      return describe(input.map((r) => r[field]).filter(finite))[stat];
    const instances = new Map<string, number[]>();
    for (const r of input)
      if (finite(r[field])) {
        const key = `${r.experiment_id}\0${r.instance_id}`;
        const list = instances.get(key) ?? [];
        list.push(r[field] as number);
        instances.set(key, list);
      }
    return describe(
      [...instances.values()].map((v) => describe(v).mean!).filter(finite),
    ).mean;
  };
  const make = (field: string, selected = ids, balanced = false): Series[] =>
    selected.map((id) => ({
      name: names[id] ?? id,
      color:(id==="two_opt"||id==="held_karp")?"#facc15":id==="kenny_recursive"?"#fb923c":undefined,
      points: sizes.map((n) => ({
        x: n,
        y: aggregate(groupFor(id, n), field, balanced),
      })),
    }));
  const times = make("execution_time_ms");
  const growth = (n: number, id: string, group: ExperimentRow[]) => {
    const chosen =
      theory === "expected"
        ? id === "held_karp"
          ? "dp"
          : id === "brute_force"
            ? "factorial"
            : id === "two_opt"
              ? "passes"
              : "n2"
        : theory;
    if (chosen === "dp") return 2 * Math.log(n) + n * Math.log(2);
    if (chosen === "factorial") {
      let sum = 0;
      for (let k = 2; k <= n; k++) sum += Math.log(k);
      return sum;
    }
    if (chosen === "passes")
      return 2 * Math.log(n) + Math.log((aggregate(group, "passes") ?? 0) + 1);
    return 2 * Math.log(n);
  };
  const theoretical: Series[] = times.map((s, i) => {
    const anchor = s.points.find((p) => finite(p.y) && p.y > 0);
    const id = ids[i];
    return {
      name: `${names[id]} · teoría normalizada`,
      color:s.color,
      dashed: true,
      points: s.points.map((p) => {
        if (!anchor || p.y === null) return { x: p.x, y: null };
        const value = Math.exp(
          Math.log(anchor.y!) +
            growth(p.x, id, groupFor(id, p.x)) -
            growth(anchor.x, id, groupFor(id, anchor.x)),
        );
        return { x: p.x, y: Number.isFinite(value) ? value : null };
      }),
    };
  });
  const units: Record<string, string> = {
    states_evaluated: "estados DP",
    transitions_evaluated: "transiciones DP",
    candidate_evaluations: "candidatos del vecino más cercano recursivo",
    ...(ids.includes("brute_force")?{permutations_evaluated:"permutaciones históricas"}:{}),
    ...(ids.includes("two_opt")?{swaps_evaluated:"intercambios 2-opt"}:{}),
  };
  return (
    <>
      <nav className="flight-chart-tabs" aria-label="Gráficas experimentales">
        {Object.entries({
          performance: "Rendimiento",
          quality: "Calidad",
          memory: "Memoria",
          complexity: "Complejidad",
        }).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={family === id}
            onClick={() => setFamily(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="tsp-panel tsp-fields">
        <label>
          Estadístico de tiempo
          <select
            value={stat}
            onChange={(e) => setStat(e.target.value as "median" | "mean")}
          >
            <option value="median">Mediana</option>
            <option value="mean">Promedio</option>
          </select>
        </label>
        <label>
          Escala temporal
          <select
            value={String(log)}
            onChange={(e) => setLog(e.target.value === "true")}
          >
            <option value="false">Lineal</option>
            <option value="true">Logarítmica</option>
          </select>
        </label>
      </div>
      <div className="tsp-experiment-charts">
        <section hidden={family !== "performance"}>
          <Plot
            title="1 · Tiempo de ejecución"
            unit="ms reales (solo completados válidos)"
            series={times}
            log={log}
          />
        </section>
        <section hidden={family !== "quality"}>
          <Plot
            title="2 · Calidad de las soluciones"
            unit="% de error al óptimo; media por instancia"
            series={make(
              "optimality_gap_percent",
              ids,
              true,
            )}
          />
        </section>
        <section hidden={family !== "memory"}>
          <label>
            Medida de memoria
            <select value={memory} onChange={(e) => setMemory(e.target.value)}>
              <option value="estimated_auxiliary_memory_bytes">
                Auxiliar estimada
              </option>
              <option value="input_matrix_memory_bytes">
                Matriz de entrada estimada
              </option>
              <option value="estimated_total_memory_bytes">
                Total estimado: matriz + auxiliar
              </option>
              <option value="peak_process_memory_bytes">
                Pico RSS medido del proceso (otra ejecución)
              </option>
            </select>
          </label>
          <Plot
            title="3 · Consumo de memoria"
            unit={
              memory === "peak_process_memory_bytes"
                ? "bytes RSS del proceso, incluye base"
                : memory === "estimated_total_memory_bytes"
                  ? "bytes totales estimados; matriz contabilizada una vez"
                  : memory === "input_matrix_memory_bytes"
                    ? "bytes estimados de la matriz compartida"
                    : "bytes auxiliares estimados, excluye matriz"
            }
            series={make(memory)}
          />
        </section>
        {ids.includes("two_opt")&&<section hidden={family !== "quality"}>
          <Plot
            title="4 · Mejora de 2-Opt: distancias"
            unit="unidades de distancia; media por instancia"
            series={[
              {
                ...make("initial_distance", ["two_opt"], true)[0],
                name: "Distancia inicial NN",
              },
              {
                ...make("total_distance", ["two_opt"], true)[0],
                name: "Distancia final 2-Opt",
              },
            ]}
          />
          <Plot
            title="4b · Reducción relativa de 2-Opt"
            unit="% de mejora; media por instancia"
            series={make("improvement_percent", ["two_opt"], true)}
          />
        </section>}
        <section hidden={family !== "complexity"}>
          <label>
            Unidad de operación
            <select
              value={operation}
              onChange={(e) => setOperation(e.target.value)}
            >
              {Object.entries(units).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <Plot
            title="5 · Operaciones algorítmicas"
            unit={units[operation]}
            series={make(operation).filter((s) =>
              s.points.some((p) => p.y !== null),
            )}
          />
        </section>
        <section hidden={family !== "complexity"}>
          <label>
            Función teórica
            <select value={theory} onChange={(e) => setTheory(e.target.value)}>
              <option value="expected">
                Propia de cada algoritmo
              </option>
              <option value="n2">n²</option>
              <option value="dp">n² · 2ⁿ</option>
              {ids.includes("brute_force")&&<option value="factorial">n! (histórico)</option>}
            </select>
          </label>
          <Plot
            title="6 · Teoría normalizada frente a medición"
            unit="ms medidos y referencia normalizada al primer punto positivo"
            series={[...times, ...theoretical]}
            log={log}
          />
          <p className="tsp-muted">
            Líneas discontinuas: funciones de crecimiento, no tiempos reales ni
            predicciones.
          </p>
        </section>
      </div>
    </>
  );
}
