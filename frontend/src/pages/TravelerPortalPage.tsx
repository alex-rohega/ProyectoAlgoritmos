import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { travelerApi } from "../api/travelerApi";
import {
  Algorithm,
  AlgorithmId,
  City,
  Comparison,
  Generation,
  InputMode,
  Limits,
  Result,
} from "../types/traveler";
import { TravelerControls } from "../components/traveler/TravelerControls";
import { AlgorithmSelector } from "../components/traveler/AlgorithmSelector";
import { CityCanvas } from "../components/traveler/CityCanvas";
import { DistanceMatrix } from "../components/traveler/DistanceMatrix";
import { ResultPanel } from "../components/traveler/ResultPanel";
import { ComparisonTable } from "../components/traveler/ComparisonTable";
import { ExperimentLab } from "../components/traveler/experiment/ExperimentLab";
import "../components/traveler/traveler.css";

// Preview of input distances only. All tour algorithms run in C++.
const coordinateMatrix = (cities: City[]) =>
  cities.map((a) => cities.map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
export const TravelerPortalPage = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"interactive" | "experimental">("interactive");
  const [connected, setConnected] = useState(false),
    [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [algorithm, setAlgorithm] = useState<AlgorithmId>("held_karp");
  const [compared, setCompared] = useState<AlgorithmId[]>([
    "held_karp",
    "brute_force",
    "nearest_neighbor",
    "two_opt",
  ]);
  const [generation, setGeneration] = useState<Generation>({
    cityCount: 10,
    seed: 42,
    distribution: "uniform",
    coordinateMin: 0,
    coordinateMax: 1000,
  });
  const [limits, setLimits] = useState<Limits>({
    timeBudgetMs: 5000,
    maxPasses: 100,
  });
  const [cities, setCities] = useState<City[]>([]),
    [distances, setDistances] = useState<number[][]>([]);
  const [mode, setMode] = useState<InputMode>("coordinates"),
    [start, setStart] = useState(0);
  const [result, setResult] = useState<Result | null>(null),
    [comparison, setComparison] = useState<Comparison | null>(null);
  const invalidate = () => {
    setResult(null);
    setComparison(null);
    setError("");
  };
  const back = () => navigate("/home", { state: { fromPortal: "traveler" } });
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const [status, available] = await Promise.all([
          travelerApi.status(),
          travelerApi.algorithms(),
        ]);
        if (alive) {
          setConnected(status.ready);
          setAlgorithms(available);
        }
      } catch {
        if (alive) setConnected(false);
      } finally {
        if (alive) setLoading(false);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape")
        navigate("/home", { state: { fromPortal: "traveler" } });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [navigate]);
  const updateCities = (next: City[]) => {
    invalidate();
    setCities(next);
    if (mode === "coordinates") setDistances(coordinateMatrix(next));
  };
  const addCity = (x = 500, y = 500) => {
    if (cities.length >= 200) return;
    const id = cities.length ? Math.max(...cities.map((c) => c.id)) + 1 : 0;
    if (!Number.isInteger(id) || id > 2147483647) {
      setError("Revisa los identificadores antes de agregar ciudades.");
      return;
    }
    const next = [...cities, { id, name: `C${id}`, x, y }];
    updateCities(next);
    if (!cities.length) setStart(id);
    if (mode === "matrix")
      setDistances([
        ...distances.map((row) => [...row, 0]),
        new Array<number>(next.length).fill(0),
      ]);
  };
  const changeMode = (next: InputMode) => {
    invalidate();
    setMode(next);
    if (next === "coordinates") setDistances(coordinateMatrix(cities));
  };
  const editCity = (i: number, patch: Partial<City>) => {
    const previous = cities[i];
    updateCities(cities.map((c, j) => (j === i ? { ...c, ...patch } : c)));
    if (previous.id === start && patch.id !== undefined) setStart(patch.id);
  };
  const invalid =
    cities.length < 2
      ? "Agrega al menos dos ciudades."
      : cities.some(
            (c) =>
              !Number.isInteger(c.id) ||
              c.id < -2147483648 ||
              c.id > 2147483647 ||
              !Number.isFinite(c.x) ||
              !Number.isFinite(c.y) ||
              Math.abs(c.x) > 1e9 ||
              Math.abs(c.y) > 1e9 ||
              c.name.length > 100,
          )
        ? "Revisa identificadores, nombres y coordenadas."
        : new Set(cities.map((c) => c.id)).size !== cities.length
          ? "Los identificadores deben ser únicos."
          : !cities.some((c) => c.id === start)
            ? "Selecciona un origen existente."
            : distances.some((row) =>
                  row.some((d) => !Number.isFinite(d) || d < 0 || d > 1e12),
                )
              ? "Las distancias deben ser finitas y estar entre 0 y 10¹²."
              : "";
  const run = async (action: "generate" | "solve" | "compare") => {
    if (action !== "generate" && invalid) {
      setError(invalid);
      return;
    }
    if (
      !Number.isFinite(limits.timeBudgetMs) ||
      limits.timeBudgetMs <= 0 ||
      limits.timeBudgetMs > 5000 ||
      !Number.isInteger(limits.maxPasses) ||
      limits.maxPasses < 1 ||
      limits.maxPasses > 10000
    ) {
      setError("Revisa el presupuesto y el límite de pasadas.");
      return;
    }
    setBusy(
      action === "generate"
        ? "Generando ciudades en C++…"
        : action === "compare"
          ? "Comparando secuencialmente en C++…"
          : "Ejecutando algoritmo en C++…",
    );
    setError("");
    setResult(null);
    setComparison(null);
    try {
      if (action === "generate") {
        if (
          ![generation.cityCount, generation.seed].every(Number.isInteger) ||
          generation.cityCount < 2 ||
          generation.cityCount > 200 ||
          generation.seed < 0 ||
          generation.seed > 4294967295 ||
          !Number.isFinite(generation.coordinateMin) ||
          !Number.isFinite(generation.coordinateMax) ||
          generation.coordinateMin >= generation.coordinateMax
        )
          throw new Error("Parámetros de generación inválidos.");
        const data = await travelerApi.generate(generation);
        setCities(data.cities);
        setDistances(data.distances);
        setStart(data.cities[0].id);
      } else {
        const instance = {
          cities,
          distances,
          startCityId: start,
          inputMode: mode,
        };
        if (action === "solve")
          setResult(await travelerApi.solve(instance, algorithm, limits));
        else {
          const data = await travelerApi.compare(instance, compared, limits);
          setComparison(data);
          setResult(data.results.find((r) => r.isValid) ?? data.results[0]);
        }
      }
      setConnected(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo completar la solicitud.",
      );
      try {
        setConnected((await travelerApi.status()).ready);
      } catch {
        setConnected(false);
      }
    } finally {
      setBusy("");
    }
  };
  return (
    <main className="traveler-lab">
      <header className="tsp-header">
        <div>
          <span className="tsp-eyebrow">ANÁLISIS DE ALGORITMOS / TSP</span>
          <h1>
            Traveler <em>Lab.</em>
          </h1>
          <p>Traveling Salesperson Problem</p>
        </div>
        <div>
          <span className={`tsp-connection ${connected ? "online" : ""}`}>
            {loading
              ? "Conectando…"
              : connected
                ? "Backend C++ conectado"
                : "Backend desconectado"}
          </span>
          <button onClick={back}>← Regresar al lobby</button>
          <small>Esc para regresar</small>
        </div>
      </header>
      <p className="tsp-intro">
        Un origen, todas las ciudades, un regreso. Compara búsqueda exacta y
        heurísticas sobre la misma instancia.
      </p>
      <nav className="tsp-tabs" aria-label="Laboratorios Traveler">
        <button
          aria-pressed={tab === "interactive"}
          onClick={() => setTab("interactive")}
        >
          Laboratorio interactivo
        </button>
        <button
          aria-pressed={tab === "experimental"}
          onClick={() => setTab("experimental")}
        >
          Experimentación
        </button>
      </nav>
      <div hidden={tab !== "interactive"}>
        <div role="status" aria-live="polite">
          {busy && <p className="tsp-notice">{busy}</p>}
          {!busy && result && (
            <p className="tsp-notice">
              {result.status === "completed"
                ? "Resultado disponible"
                : result.status === "timeout"
                  ? "Tiempo de ejecución agotado"
                  : result.status === "skipped"
                    ? "Algoritmo omitido por límites"
                    : "Error de ejecución"}
            </p>
          )}
        </div>
        {error && (
          <p className="tsp-error" role="alert">
            {error}
          </p>
        )}
        {!connected && !loading && (
          <p className="tsp-error">
            Inicia el servidor C++ en el puerto 8080. La conexión se reintenta
            automáticamente cada 15 segundos.
          </p>
        )}
        <fieldset className="tsp-workspace" disabled={!!busy || loading}>
          <aside className="tsp-panel">
            <h2>Configurar instancia</h2>
            <AlgorithmSelector
              algorithms={algorithms}
              selected={algorithm}
              compared={compared}
              onSelect={setAlgorithm}
              onCompare={setCompared}
            />
            <TravelerControls
              generation={generation}
              onGeneration={setGeneration}
              mode={mode}
              onMode={changeMode}
              cities={cities}
              start={start}
              onStart={(id) => {
                invalidate();
                setStart(id);
              }}
              limits={limits}
              onLimits={setLimits}
              onGenerate={() => void run("generate")}
              onAdd={() => addCity()}
              onClear={() => {
                invalidate();
                setCities([]);
                setDistances([]);
                setStart(0);
              }}
              onSolve={() => void run("solve")}
              onCompare={() => void run("compare")}
              canRun={connected && !invalid}
              canCompare={connected && !invalid && compared.length > 0}
            />
            {invalid && <p className="tsp-muted">{invalid}</p>}
            <details className="tsp-city-editor">
              <summary>Editar ciudades ({cities.length})</summary>
              <div className="tsp-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Nombre</th>
                      <th>X</th>
                      <th>Y</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {cities.map((c, i) => (
                      <tr key={i}>
                        <td>
                          <input
                            aria-label={`ID ciudad ${i + 1}`}
                            type="number"
                            value={Number.isNaN(c.id) ? "" : c.id}
                            onChange={(e) =>
                              editCity(i, { id: e.target.valueAsNumber })
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Nombre ciudad ${i + 1}`}
                            value={c.name}
                            maxLength={100}
                            onChange={(e) =>
                              editCity(i, { name: e.target.value })
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`X ciudad ${i + 1}`}
                            type="number"
                            step="any"
                            value={Number.isNaN(c.x) ? "" : c.x}
                            disabled={mode === "matrix"}
                            onChange={(e) =>
                              editCity(i, { x: e.target.valueAsNumber })
                            }
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Y ciudad ${i + 1}`}
                            type="number"
                            step="any"
                            value={Number.isNaN(c.y) ? "" : c.y}
                            disabled={mode === "matrix"}
                            onChange={(e) =>
                              editCity(i, { y: e.target.valueAsNumber })
                            }
                          />
                        </td>
                        <td>
                          <button
                            aria-label={`Eliminar ${c.name}`}
                            onClick={() => {
                              const next = cities.filter((_, j) => i !== j);
                              updateCities(next);
                              if (c.id === start) setStart(next[0]?.id ?? 0);
                              if (mode === "matrix")
                                setDistances(
                                  distances
                                    .filter((_, j) => j !== i)
                                    .map((row) =>
                                      row.filter((_, j) => j !== i),
                                    ),
                                );
                            }}
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </aside>
          <div className="tsp-results">
            <CityCanvas
              cities={cities}
              mode={mode}
              start={start}
              result={result}
              disabled={!!busy}
              onAdd={addCity}
            />
            {result && (
              <ResultPanel
                result={result}
                algorithm={algorithms.find((a) => a.id === result.algorithm)}
                cities={cities}
              />
            )}
          </div>
          <div className="tsp-wide">
            <DistanceMatrix
              cities={cities}
              distances={distances}
              mode={mode}
              onEdit={(i, j, value) => {
                invalidate();
                setDistances(
                  distances.map((row, a) =>
                    row.map((d, b) =>
                      (a === i && b === j) || (a === j && b === i) ? value : d,
                    ),
                  ),
                );
              }}
            />
            {comparison && (
              <ComparisonTable
                comparison={comparison}
                algorithms={algorithms}
                onSelect={setResult}
              />
            )}
          </div>
        </fieldset>
      </div>
      <div hidden={tab !== "experimental"}>
        <ExperimentLab />
      </div>
    </main>
  );
};
