export interface ExperimentRow {
  experiment_id: string;
  instance_id: string;
  algorithm: string;
  city_count: number;
  distribution: string;
  scale: number;
  seed: number;
  repetition: number;
  start_city_id: number | null;
  execution_time_ms: number | null;
  total_distance: number | null;
  optimal_distance: number | null;
  optimality_gap_percent: number | null;
  improvement_percent: number | null;
  initial_distance: number | null;
  estimated_auxiliary_memory_bytes: number | null;
  peak_process_memory_bytes: number | null;
  status: "completed" | "skipped" | "timeout" | "error";
  termination: string;
  is_valid: boolean;
  is_optimal: boolean;
  route: number[];
  [key: string]: unknown;
}
export interface ExperimentData {
  rows: ExperimentRow[];
  configuration: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
}
const algorithms = ["held_karp", "brute_force", "nearest_neighbor", "two_opt", "kenny_recursive"];
// Retired identifiers remain valid only for reading historical files.
export function isCurrentAlgorithm(id:string){return id==="held_karp"||id==="kenny_recursive";}
export function currentExperimentRows(rows:ExperimentRow[],includeHistorical=false){
  return includeHistorical?rows:rows.filter(row=>isCurrentAlgorithm(row.algorithm));
}
const numericFields = [
  "city_count",
  "scale",
  "seed",
  "start_city_id",
  "repetition",
  "execution_time_ms",
  "total_distance",
  "optimal_distance",
  "optimality_gap_percent",
  "initial_distance",
  "improvement_absolute",
  "improvement_percent",
  "states_evaluated",
  "transitions_evaluated",
  "subsets",
  "dp_table_bytes",
  "predecessor_table_bytes",
  "permutations_evaluated",
  "theoretical_permutations",
  "exploration_percent",
  "candidate_evaluations",
  "passes",
  "swaps_evaluated",
  "swaps_accepted",
  "numerical_restorations",
  "estimated_auxiliary_memory_bytes",
  "matrix_memory_bytes",
  "input_matrix_memory_bytes",
  "estimated_total_memory_bytes",
  "total_memory_budget_bytes",
  "reference_distance",
  "peak_process_memory_bytes",
  "time_budget_ms",
  "memory_budget_bytes",
  "internal_executions",
  "nearest_neighbor_time_ms",
  "optimization_time_ms",
];
export function parseCsv(source: string): Record<string, unknown>[] {
  const records: string[][] = [];
  let record: string[] = [],
    field = "",
    quoted = false,
    afterQuote = false;
  const text = source.replace(/^\uFEFF/, "");
  const finishField = () => {
    record.push(field);
    field = "";
    afterQuote = false;
  };
  const finishRecord = () => {
    finishField();
    if (record.some((v) => v !== "")) records.push(record);
    record = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          afterQuote = true;
        }
      } else field += c;
    } else if (c === '"') {
      if (field || afterQuote) throw new Error("Comillas CSV inválidas.");
      quoted = true;
    } else if (c === ",") finishField();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      finishRecord();
    } else {
      if (afterQuote)
        throw new Error("Texto después de comillas de cierre CSV.");
      field += c;
    }
  }
  if (quoted) throw new Error("Campo CSV sin comillas de cierre.");
  if (field || record.length || afterQuote) finishRecord();
  const header = records.shift();
  if (
    !header ||
    new Set(header).size !== header.length ||
    header.some(
      (k) => !k || ["__proto__", "constructor", "prototype"].includes(k),
    )
  )
    throw new Error("Cabeceras CSV inválidas.");
  if (records.length > 100000)
    throw new Error("Máximo 100 000 filas por importación.");
  return records.map((values, i) => {
    if (values.length !== header.length)
      throw new Error(`Cantidad de columnas inválida en fila ${i + 2}.`);
    const row: Record<string, unknown> = {};
    header.forEach((key, j) => {
      const value = values[j];
      if (numericFields.includes(key)) {
        if (
          value !== "" &&
          (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
            !Number.isFinite(Number(value)))
        )
          throw new Error(`Número inválido: ${key}, fila ${i + 2}.`);
        row[key] = value === "" ? null : Number(value);
      } else if (
        [
          "is_valid",
          "is_optimal",
          "experimental_inconsistency",
          "quality_valid",
          "started",
          "reported_is_optimal",
        ].includes(key)
      ) {
        if (value !== "" && value !== "true" && value !== "false")
          throw new Error(`Booleano inválido: ${key}.`);
        row[key] = value === "" ? null : value === "true";
      } else if (key === "route") {
        try {
          row[key] = JSON.parse(value);
        } catch {
          throw new Error("Ruta JSON inválida en CSV.");
        }
      } else row[key] = value;
    });
    return row;
  });
}
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
export function validateRows(input: unknown): ExperimentRow[] {
  const seen = new Set<string>();
  if (!Array.isArray(input) || !input.length || input.length > 100000)
    throw new Error("Se requieren entre 1 y 100 000 ejecuciones.");
  return input.map((item, index) => {
    const fail = (message: string): never => {
      throw new Error(`Fila ${index + 1}: ${message}`);
    };
    if (!object(item)) return fail("objeto inválido.");
    for (const key of [
      "experiment_id",
      "instance_id",
      "algorithm",
      "distribution",
      "status",
      "termination",
    ])
      if (typeof item[key] !== "string" || !(item[key] as string).length)
        fail(`falta ${key}.`);
    if (
      !algorithms.includes(String(item.algorithm)) ||
      !["completed", "timeout", "skipped", "error"].includes(
        String(item.status),
      )
    )
      fail("algoritmo o estado desconocido.");
    for (const key of numericFields)
      if (
        item[key] !== null &&
        item[key] !== undefined &&
        (typeof item[key] !== "number" || !Number.isFinite(item[key]))
      )
        fail(`${key} debe ser finito o nulo.`);
    for (const key of [
      "states_evaluated",
      "transitions_evaluated",
      "subsets",
      "dp_table_bytes",
      "predecessor_table_bytes",
      "permutations_evaluated",
      "theoretical_permutations",
      "candidate_evaluations",
      "passes",
      "swaps_evaluated",
      "swaps_accepted",
      "numerical_restorations",
      "estimated_auxiliary_memory_bytes",
      "matrix_memory_bytes",
      "input_matrix_memory_bytes",
      "estimated_total_memory_bytes",
      "total_memory_budget_bytes",
      "peak_process_memory_bytes",
      "internal_executions",
    ]) {
      if (
        item[key] != null &&
        (!Number.isSafeInteger(item[key]) || Number(item[key]) < 0)
      )
        fail(`${key} debe ser un entero no negativo representable.`);
    }
    for (const [key, low, high] of [
      ["city_count", 2, 2000],
      ["seed", 0, 4294967295],
      ["repetition", 0, 999],
    ] as const)
      if (
        !Number.isInteger(item[key]) ||
        Number(item[key]) < low ||
        Number(item[key]) > high
      )
        fail(`${key} fuera de rango.`);
    if (typeof item.scale !== "number" || item.scale <= 0)
      fail("escala inválida.");
    const sampleKey = [
      item.experiment_id,
      item.instance_id,
      item.algorithm,
      item.repetition,
    ].join("\0");
    if (seen.has(sampleKey)) fail("ejecución duplicada.");
    seen.add(sampleKey);
    for (const key of [
      "execution_time_ms",
      "total_distance",
      "optimal_distance",
      "initial_distance",
      "estimated_auxiliary_memory_bytes",
      "peak_process_memory_bytes",
    ]) {
      if (!(key in item)) item[key] = null;
      if (item[key] !== null && Number(item[key]) < 0) fail(`${key} negativo.`);
    }
    if (
      typeof item.is_valid !== "boolean" ||
      typeof item.is_optimal !== "boolean"
    )
      fail("banderas inválidas.");
    if (
      !Array.isArray(item.route) ||
      item.route.some(
        (id) => !Number.isInteger(id) || id < -2147483648 || id > 2147483647,
      )
    )
      fail("ruta inválida.");
    if (item.is_valid) {
      const route = item.route as number[];
      if (
        item.total_distance === null ||
        route.length !== Number(item.city_count) + 1 ||
        route[0] !== item.start_city_id ||
        route[route.length - 1] !== item.start_city_id ||
        new Set(route.slice(0, -1)).size !== Number(item.city_count)
      )
        fail("ruta y validez inconsistentes.");
    }
    if (
      item.status === "completed" &&
      (!item.is_valid || item.execution_time_ms === null)
    )
      fail("ejecución completa sin solución/tiempo válido.");
    // Legacy imports remain readable; contradictory omitted timings are never
    // treated as real executions. Original files remain available unchanged.
    if (item.status === "skipped") {
      if (item.termination === "finished") {
        item.reported_termination = item.termination;
        item.termination = "not_started";
      }
      if (
        item.termination !== "not_started" ||
        item.is_valid ||
        (item.route as number[]).length
      )
        fail("omisión con estado o ruta contradictorios.");
      if (item.execution_time_ms !== null)
        item.reported_execution_time_ms = item.execution_time_ms;
      item.execution_time_ms = null;
      item.started = false;
    }
    if (item.status === "timeout" && item.termination !== "time_limit")
      fail("timeout sin time_limit.");
    if (
      item.status === "completed" &&
      ![
        "finished",
        "local_optimum",
        "iteration_limit",
        "numerical_guard",
      ].includes(String(item.termination))
    )
      fail("terminación incompatible con completed.");
    if (item.status === "error" && item.termination === "finished") {
      item.reported_termination = item.termination;
      item.termination = "internal_error";
    }
    if (item.started != null && typeof item.started !== "boolean")
      fail("started debe ser booleano.");
    if (
      item.input_matrix_memory_bytes != null &&
      item.matrix_memory_bytes != null &&
      item.input_matrix_memory_bytes !== item.matrix_memory_bytes
    )
      fail("alias de memoria de matriz inconsistentes.");
    if (
      item.estimated_total_memory_bytes != null &&
      item.input_matrix_memory_bytes != null &&
      item.estimated_auxiliary_memory_bytes != null &&
      item.estimated_total_memory_bytes !==
        Number(item.input_matrix_memory_bytes) +
          Number(item.estimated_auxiliary_memory_bytes)
    )
      fail("total estimado inconsistente.");
    if (
      item.started === true &&
      item.total_memory_budget_bytes != null &&
      Number(item.estimated_total_memory_bytes) >
        Number(item.total_memory_budget_bytes)
    )
      fail("ejecución iniciada fuera del presupuesto total estimado.");
    if (
      item.is_optimal &&
      (!item.is_valid ||
        item.status !== "completed" ||
        !["held_karp", "brute_force"].includes(String(item.algorithm)))
    )
      fail("optimalidad no demostrada.");
    if (item.optimality_gap_percent != null && item.optimal_distance == null)
      fail("error al óptimo sin referencia exacta.");
    if (item.quality_valid != null && typeof item.quality_valid !== "boolean")
      fail("quality_valid debe ser booleano.");
    if (item.experimental_inconsistency === true) {
      if (item.optimal_distance != null || item.optimality_gap_percent != null)
        fail("referencia inconsistente usada para calidad.");
      item.quality_valid = false;
    }
    if (
      typeof item.optimality_gap_percent === "number" &&
      item.optimality_gap_percent < 0
    ) {
      if (["valid", "equivalent"].includes(String(item.optimality_gap_status)))
        fail("gap válido negativo.");
      item.quality_valid = false;
      item.optimality_gap_status = "legacy_negative_gap";
      item.optimality_gap_reason =
        "Gap negativo de archivo anterior: excluido de calidad; revalidar con C++ actualizado.";
    }
    for (const key of [
      "optimality_gap_percent",
      "improvement_percent",
      "initial_distance",
      "estimated_auxiliary_memory_bytes",
      "peak_process_memory_bytes",
    ])
      if (!(key in item)) item[key] = null;
    return item as unknown as ExperimentRow;
  });
}
export function parseExperiment(
  text: string,
  filename: string,
): ExperimentData {
  if (text.length > 50 * 1024 * 1024)
    throw new Error("Archivo demasiado grande; máximo 50 MiB.");
  if (filename.toLowerCase().endsWith(".csv"))
    return {
      rows: validateRows(parseCsv(text)),
      configuration: null,
      metadata: null,
    };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("JSON inválido. Importa results.json o raw_results.csv.");
  }
  if (
    !object(data) ||
    data.schemaVersion !== 1 ||
    !object(data.configuration) ||
    !object(data.metadata)
  )
    throw new Error("Paquete incompatible (schemaVersion 1).");
  return {
    rows: validateRows(data.results),
    configuration: data.configuration,
    metadata: data.metadata,
  };
}
export function describe(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b),
    n = sorted.length;
  if (!n)
    return {
      count: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
      stddev: null,
      p95: null,
    };
  const mean = sorted.reduce((sum, x) => sum + x / n, 0);
  return {
    count: n,
    mean,
    median:
      n % 2
        ? sorted[Math.floor(n / 2)]
        : sorted[n / 2 - 1] / 2 + sorted[n / 2] / 2,
    min: sorted[0],
    max: sorted[n - 1],
    stddev:
      n > 1
        ? Math.sqrt(
            sorted.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (n - 1),
          )
        : null,
    p95: sorted[Math.ceil(n * 0.95) - 1],
  };
}
