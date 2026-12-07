import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { travelerApi } from "../api/travelerApi";
import type {
  Algorithm,
  AlgorithmId,
  City,
  Comparison,
  Generation,
  Limits,
  Result,
} from "../types/traveler";
import airportData from "../assets/traveler/airports.json";
import {
  createScenarioGuard,
  geographicMatrix,
  selectAirports,
} from "../components/traveler/geography";
import type { Airport, OperationMode } from "../components/traveler/geography";
const WorldMap = lazy(() =>
  import("../components/traveler/WorldMap").then((module) => ({
    default: module.WorldMap,
  })),
);
import type { FlightProgress } from "../components/traveler/WorldMap";
import { CityCanvas } from "../components/traveler/CityCanvas";
import { DistanceMatrix } from "../components/traveler/DistanceMatrix";
import { ResultPanel } from "../components/traveler/ResultPanel";
import { TechnicalDetails } from "../components/traveler/TechnicalDetails";
import { ComparisonTable } from "../components/traveler/ComparisonTable";
import { ExperimentLab } from "../components/traveler/experiment/ExperimentLab";
import { FlightModal } from "../components/traveler/FlightModal";
import { FlightItinerary } from "../components/traveler/FlightItinerary";
import "../components/traveler/traveler.css";
const catalog = airportData as Airport[];
const defaultGeneration: Generation = {
  cityCount: 10,
  seed: 42,
  distribution: "uniform",
  coordinateMin: 0,
  coordinateMax: 1000,
};
const defaultLimits: Limits = { timeBudgetMs: 5000, maxPasses: 100 };
const allAlgorithms: AlgorithmId[] = [
  "held_karp",
  "brute_force",
  "nearest_neighbor",
  "two_opt",
  "kenny_recursive",
];
const coordinateMatrix = (cities: City[]) =>
  cities.map((a) => cities.map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
const airportCities = (airports: Airport[]): City[] =>
  airports.map((a) => ({
    id: a.id,
    name: a.iata,
    x: a.longitude,
    y: a.latitude,
  }));
const initial = selectAirports(catalog, 10, 42);
export const TravelerPortalPage = ({ onReplayIntro }: { onReplayIntro?: () => void }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"operations" | "experimental">("operations");
  const [connected, setConnected] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]),
    [algorithm, setAlgorithm] = useState<AlgorithmId>("held_karp"),
    [compared, setCompared] = useState<AlgorithmId[]>(allAlgorithms);
  const [generation, setGeneration] = useState<Generation>(defaultGeneration),
    [limits, setLimits] = useState<Limits>(defaultLimits),
    [mode, setMode] = useState<OperationMode>("airports");
  const [cities, setCities] = useState<City[]>(() => airportCities(initial)),
    [distances, setDistances] = useState<number[][]>(() =>
      geographicMatrix(initial),
    ),
    [start, setStart] = useState(initial[0].id);
  const [result, setResult] = useState<Result | null>(null),
    [comparison, setComparison] = useState<Comparison | null>(null);
  const [modal, setModal] = useState<
      "advanced" | "algorithm" | "technical" | "comparison" | null
    >(null),
    [highlight, setHighlight] = useState<number | null>(null);
  const [flight, setFlight] = useState<FlightProgress>({
    leg: 0,
    playing: false,
    finished: false,
  });
  const progress = useCallback((next: FlightProgress) => setFlight(next), []);
  const guard = useRef(createScenarioGuard());
  const busyRef = useRef(false);
  const chosen = algorithms.find((a) => a.id === algorithm),
    resultAlgorithm = algorithms.find((a) => a.id === result?.algorithm),
    unit = mode === "airports" ? "km" : "u.";
  const selectedAirports =
    mode === "airports"
      ? cities.map((c) => catalog.find((a) => a.id === c.id)!).filter(Boolean)
      : [];
  const invalidate = () => {
    guard.current.next();
    setBusy("");
    busyRef.current = false;
    setResult(null);
    setComparison(null);
    setHighlight(null);
    setFlight({ leg: 0, playing: false, finished: false });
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
    return () => {
      alive = false;
      window.clearInterval(timer);
      guard.current.next();
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !modal) back();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, navigate]);
  const setAirportScenario = (airports: Airport[]) => {
    invalidate();
    setCities(airportCities(airports));
    setDistances(geographicMatrix(airports));
    if (!airports.some((a) => a.id === start)) setStart(airports[0]?.id ?? 0);
  };
  const toggleAirport = (airport: Airport) => {
    if (busy) return;
    if (selectedAirports.some((a) => a.id === airport.id))
      setAirportScenario(selectedAirports.filter((a) => a.id !== airport.id));
    else if (cities.length < 200)
      setAirportScenario([...selectedAirports, airport]);
    else setError("El perfil web admite como máximo 200 destinos.");
  };
  const changeMode = (next: OperationMode) => {
    if (next === mode) return;
    invalidate();
    setMode(next);
    if (mode !== "airports" && next !== "airports") {
      if (next === "coordinates") setDistances(coordinateMatrix(cities));
      return;
    }
    setCities([]);
    setDistances([]);
    setStart(0);
    if (next === "airports") {
      setCities(airportCities(initial));
      setDistances(geographicMatrix(initial));
      setStart(initial[0].id);
    }
  };
  const updateCities = (next: City[]) => {
    invalidate();
    setCities(next);
    if (mode === "coordinates") setDistances(coordinateMatrix(next));
  };
  const addCity = (x = 500, y = 500) => {
    if (cities.length >= 200) return;
    const id = cities.length ? Math.max(...cities.map((c) => c.id)) + 1 : 0;
    if (!Number.isSafeInteger(id) || id > 2147483647) {
      setError("Revisa los identificadores.");
      return;
    }
    const next = [...cities, { id, name: `C${id}`, x, y }];
    updateCities(next);
    if (!cities.length) setStart(id);
    if (mode === "matrix")
      setDistances([
        ...distances.map((row) => [...row, 0]),
        Array(next.length).fill(0),
      ]);
  };
  const removeCity = (i: number) => {
    if (mode === "airports") {
      setAirportScenario(selectedAirports.filter((_, j) => j !== i));
      return;
    }
    const next = cities.filter((_, j) => i !== j);
    updateCities(next);
    if (cities[i].id === start) setStart(next[0]?.id ?? 0);
    if (mode === "matrix")
      setDistances(
        distances
          .filter((_, j) => i !== j)
          .map((row) => row.filter((_, j) => i !== j)),
      );
  };
  const invalid =
    cities.length < 2
      ? "Selecciona al menos dos destinos."
      : new Set(cities.map((c) => c.id)).size !== cities.length
        ? "Los identificadores deben ser únicos."
        : !cities.some((c) => c.id === start)
          ? "Selecciona un origen válido."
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
            ? "Revisa los datos de las ciudades."
            : distances.some((row) =>
                  row.some((d) => !Number.isFinite(d) || d < 0 || d > 1e12),
                )
              ? "Las distancias deben ser finitas y estar entre 0 y 10¹²."
              : "";
  const generate = async () => {
    if (busyRef.current) return;
    invalidate();
    const token = guard.current.next();
    setBusy("Preparando destinos");
    busyRef.current = true;
    try {
      if (mode === "airports")
        setAirportScenario(
          selectAirports(catalog, generation.cityCount, generation.seed),
        );
      else {
        if (
          !Number.isInteger(generation.cityCount) ||
          generation.cityCount < 2 ||
          generation.cityCount > 200 ||
          !Number.isInteger(generation.seed) ||
          generation.seed < 0 ||
          generation.seed > 4294967295 ||
          !Number.isFinite(generation.coordinateMin) ||
          !Number.isFinite(generation.coordinateMax) ||
          generation.coordinateMin >= generation.coordinateMax
        )
          throw new Error("Parámetros de generación inválidos.");
        const data = await travelerApi.generate(generation);
        if (!guard.current.current(token)) return;
        setCities(data.cities);
        setDistances(data.distances);
        setStart(data.cities[0].id);
      }
    } catch (e) {
      if (guard.current.current(token))
        setError(
          e instanceof Error
            ? e.message
            : "No se pudieron preparar los destinos.",
        );
    } finally {
      if (guard.current.current(token) || mode === "airports") {
        setBusy("");
        busyRef.current = false;
      }
    }
  };
  const solve = async (compare = false) => {
    if (busyRef.current || !connected || invalid) return;
    if (
      !Number.isFinite(limits.timeBudgetMs) ||
      limits.timeBudgetMs <= 0 ||
      limits.timeBudgetMs > 5000 ||
      !Number.isInteger(limits.maxPasses) ||
      limits.maxPasses < 1 ||
      limits.maxPasses > 10000
    ) {
      setError("Revisa el presupuesto temporal y las pasadas de 2-Opt.");
      return;
    }
    const token = guard.current.next();
    busyRef.current = true;
    setBusy(compare ? "Comparando rutas en C++" : "Calculando ruta");
    setError("");
    setResult(null);
    setComparison(null);
    setHighlight(null);
    try {
      const instance = {
        cities,
        distances,
        startCityId: start,
        inputMode:
          mode === "coordinates"
            ? ("coordinates" as const)
            : ("matrix" as const),
      };
      if (compare) {
        const data = await travelerApi.compare(instance, compared, limits);
        if (!guard.current.current(token)) return;
        setComparison(data);
        setResult(
          data.results.find((r) => r.algorithm === algorithm && r.isValid) ??
            data.results.find((r) => r.isValid) ??
            data.results[0],
        );
        setModal("comparison");
      } else {
        const data = await travelerApi.solve(instance, algorithm, limits);
        if (guard.current.current(token)) setResult(data);
      }
    } catch (e) {
      if (guard.current.current(token)) {
        setError(
          e instanceof Error ? e.message : "No se pudo completar la operación.",
        );
        try {
          setConnected((await travelerApi.status()).ready);
        } catch {
          setConnected(false);
        }
      }
    } finally {
      if (guard.current.current(token)) {
        setBusy("");
        busyRef.current = false;
      }
    }
  };
  const reset = () => {
    invalidate();
    setGeneration(defaultGeneration);
    setLimits(defaultLimits);
    setAlgorithm("held_karp");
    setCompared(allAlgorithms);
    setMode("airports");
    setCities(airportCities(initial));
    setDistances(geographicMatrix(initial));
    setStart(initial[0].id);
  };
  const status =
    busy ||
    (!connected && !loading
      ? "Torre de control desconectada"
      : result?.status === "skipped"
        ? "Operación no disponible"
        : result?.status === "timeout"
          ? "Límite de cálculo alcanzado"
          : result?.status === "error"
            ? "Error de operación"
            : flight.playing
              ? "En vuelo"
              : flight.finished
                ? "Ruta completada"
                : result?.isValid
                  ? "Ruta autorizada"
                  : cities.length
                    ? "Plan de vuelo preparado"
                    : "Esperando plan de vuelo");
  return (
    <main className="traveler-lab flight-operations">
      <header className="flight-header">
        <button onClick={back} className="flight-lobby">
          ← LOBBY
        </button>
        <div className="flight-brand">
          <h1>
            TRAVELER <span>/ FLIGHT OPERATIONS</span>
          </h1>
          <p>Traveling Salesperson Problem</p>
        </div>
        <span className={`flight-connection ${connected ? "online" : ""}`}>
          <i />
          {loading ? "CONECTANDO" : connected ? "ONLINE" : "OFFLINE"}
        </span>
      </header>
      <nav className="flight-navigation" aria-label="Laboratorios Traveler">
        {onReplayIntro && <button onClick={onReplayIntro} disabled={!!busy}>↻ REPETIR INTRODUCCIÓN</button>}
        <button
          aria-pressed={tab === "operations"}
          onClick={() => setTab("operations")}
        >
          OPERACIONES
        </button>
        <button
          aria-pressed={tab === "experimental"}
          onClick={() => setTab("experimental")}
        >
          EXPERIMENTACIÓN
        </button>
        <span>
          CONTROL DE RUTAS /{" "}
          {mode === "airports" ? "RED GLOBAL" : "LABORATORIO"}
        </span>
      </nav>
      {tab === "operations" ? (
        <>
          <div className="flight-workspace">
            <aside className="flight-control-panel">
              <div className="flight-panel-label">
                <span>PLAN DE VUELO</span>
                <span>01</span>
              </div>
              <fieldset disabled={!!busy}>
                <label>
                  Destinos{" "}
                  <output>{cities.length.toString().padStart(2, "0")}</output>
                  <input
                    aria-label="Cantidad de destinos"
                    type="number"
                    min="2"
                    max="200"
                    value={
                      Number.isNaN(generation.cityCount)
                        ? ""
                        : generation.cityCount
                    }
                    onChange={(e) =>
                      setGeneration({
                        ...generation,
                        cityCount: e.target.valueAsNumber,
                      })
                    }
                  />
                </label>
                <div className="flight-quick-counts">
                  {[5, 10, 15, 20, 50, 100].map((n) => (
                    <button
                      key={n}
                      aria-pressed={generation.cityCount === n}
                      onClick={() =>
                        setGeneration({ ...generation, cityCount: n })
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flight-label-row">
                  <label htmlFor="flight-algorithm">Algoritmo</label>
                  <button
                    aria-label="Información del algoritmo"
                    className="flight-info"
                    onClick={() => setModal("algorithm")}
                  >
                    i
                  </button>
                </div>
                <select
                  id="flight-algorithm"
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value as AlgorithmId)}
                >
                  {algorithms.length ? (
                    algorithms.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} —{" "}
                        {a.author === 'project' ? 'Propio · Heurístico' : a.category === "exact" ? "Exacto" : "Heurístico"}
                      </option>
                    ))
                  ) : (
                    <option value="held_karp">Held-Karp — Exacto</option>
                  )}
                </select>
                {chosen &&
                  Math.max(cities.length, generation.cityCount) >
                    chosen.maxCities && (
                    <div className="flight-warning" role="status">
                      {chosen.name}: máximo {chosen.maxCities} destinos.{" "}
                      {cities.length > chosen.maxCities
                        ? "La operación será omitida."
                        : "La cantidad a generar supera este límite."}
                      <button onClick={() => setAlgorithm("two_opt")}>
                        Usar NN + 2-Opt
                      </button>
                    </div>
                  )}
                <label>
                  Aeropuerto de origen
                  <select
                    aria-label="Aeropuerto de origen"
                    value={start}
                    onChange={(e) => {
                      invalidate();
                      setStart(Number(e.target.value));
                    }}
                  >
                    {!cities.length && <option value={0}>Sin destinos</option>}
                    {cities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {mode === "airports"
                          ? ` · ${catalog.find((a) => a.id === c.id)?.city}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={() => void generate()}
                  className="flight-generate"
                >
                  ↻ Generar destinos
                </button>
                <button
                  className="flight-takeoff"
                  disabled={!connected || !!invalid}
                  onClick={() => void solve()}
                >
                  ✈ DESPEGAR
                </button>
                <button
                  disabled={!connected || !!invalid || !compared.length}
                  onClick={() => void solve(true)}
                >
                  Comparar algoritmos
                </button>
                <button
                  className="flight-text-button flight-advanced-trigger"
                  onClick={() => setModal("advanced")}
                >
                  ⚙ Configuración avanzada
                </button>
              </fieldset>
              <div className="flight-panel-foot">
                <span>ORIGEN</span>
                <strong>
                  {cities.find((c) => c.id === start)?.name ?? "—"}
                </strong>
                <span>
                  {mode === "airports"
                    ? "DISTANCIAS GEOGRÁFICAS / KM"
                    : mode === "coordinates"
                      ? "PLANO CARTESIANO / U."
                      : "MATRIZ MANUAL / U."}
                </span>
              </div>
            </aside>
            <div className="flight-map-area">
              {mode === "airports" ? (
                <Suspense
                  fallback={
                    <div className="flight-map">
                      <p>Cargando espacio aéreo local…</p>
                    </div>
                  }
                >
                  <WorldMap
                    key={`${start}-${result?.algorithm ?? ""}-${result?.executionTimeMs ?? ""}`}
                    catalog={catalog}
                    selected={selectedAirports}
                    start={start}
                    route={result?.isValid ? result.route : []}
                    disabled={!!busy}
                    onToggle={toggleAirport}
                    onProgress={progress}
                    highlight={highlight}
                  />
                </Suspense>
              ) : (
                <CityCanvas
                  cities={cities}
                  mode={mode}
                  start={start}
                  result={result}
                  disabled={!!busy}
                  onAdd={addCity}
                />
              )}
              <div
                className={`flight-status ${error || result?.status === "error" ? "error" : ""}`}
                role="status"
                aria-live="polite"
              >
                <span>
                  <i />
                  {status}
                  {result?.status === "timeout" && result.isValid
                    ? " · Ruta parcial válida, sin óptimo demostrado"
                    : ""}
                </span>
                <span>
                  {mode === "airports"
                    ? "HAZ CLIC PARA AÑADIR O QUITAR AEROPUERTOS"
                    : "VISTA ESQUEMÁTICA"}
                </span>
              </div>
            </div>
          </div>
          {(error || invalid || (!connected && !loading)) && (
            <p className="flight-message" role={error ? "alert" : undefined}>
              {error ||
                (!connected && !loading
                  ? "Torre de control desconectada. Reintentando conexión cada 15 segundos."
                  : invalid)}
            </p>
          )}
          <ResultPanel
            result={result}
            algorithm={resultAlgorithm}
            unit={unit}
            onDetails={() => setModal("technical")}
          />
          <FlightItinerary
            result={result}
            cities={cities}
            distances={distances}
            unit={unit}
            progress={flight}
            selected={highlight}
            onSelect={setHighlight}
          />
          <footer className="flight-footer">
            <span>TRAVELER / OPERATIONS CENTER</span>
            <span>
              {mode === "airports"
                ? "GRAN CÍRCULO · DISTANCIAS APROXIMADAS, NO VUELOS COMERCIALES"
                : "UNIDADES GENÉRICAS · SIN UBICACIÓN GEOGRÁFICA"}
            </span>
            <span>ESC / LOBBY</span>
          </footer>
        </>
      ) : null}
      <div hidden={tab !== "experimental"}>
        <ExperimentLab />
      </div>
      {modal && (
        <FlightModal
          title={
            modal === "advanced"
              ? "Configuración avanzada"
              : modal === "algorithm"
                ? "Ficha del algoritmo"
                : modal === "comparison"
                  ? "Tablero de salidas"
                  : "Detalles técnicos"
          }
          wide={modal === "advanced" || modal === "comparison"}
          onClose={() => setModal(null)}
        >
          {modal === "algorithm" && chosen && (
            <>
              <h3>{chosen.name}</h3>
              <p>{chosen.description}</p>
              <dl>
                {Object.entries({
                  Tiempo: chosen.timeComplexity,
                  "Espacio auxiliar": chosen.spaceComplexity,
                  Garantía: chosen.optimalityGuarantee,
                  "Máximo de ciudades": chosen.maxCities,
                }).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          {modal === "technical" && result && (
            <TechnicalDetails result={result} algorithm={resultAlgorithm} />
          )}
          {modal === "comparison" && comparison && (
            <ComparisonTable
              comparison={comparison}
              algorithms={algorithms}
              unit={unit}
              onSelect={(r) => {
                setResult(r);
                setHighlight(null);
                setModal(null);
              }}
            />
          )}
          {modal === "advanced" && (
            <fieldset disabled={!!busy} className="flight-advanced">
              <div className="tsp-fields">
                <label>
                  Modo de entrada
                  <select
                    value={mode}
                    onChange={(e) =>
                      changeMode(e.target.value as OperationMode)
                    }
                  >
                    <option value="airports">Aeropuertos reales · km</option>
                    <option value="coordinates">
                      Coordenadas cartesianas · unidades
                    </option>
                    <option value="matrix">Matriz manual · unidades</option>
                  </select>
                </label>
                <label>
                  Semilla
                  <input
                    type="number"
                    min="0"
                    max="4294967295"
                    value={generation.seed}
                    onChange={(e) =>
                      setGeneration({
                        ...generation,
                        seed: e.target.valueAsNumber,
                      })
                    }
                  />
                </label>
                <label>
                  Distribución
                  <select
                    disabled={mode === "airports"}
                    value={generation.distribution}
                    onChange={(e) =>
                      setGeneration({
                        ...generation,
                        distribution: e.target
                          .value as Generation["distribution"],
                      })
                    }
                  >
                    <option value="uniform">Uniforme</option>
                    <option value="circular">Circular</option>
                    <option value="clusters">Clusters</option>
                  </select>
                </label>
                {(["coordinateMin", "coordinateMax"] as const).map((key, i) => (
                  <label key={key}>
                    {i ? "Coordenada máxima" : "Coordenada mínima"}
                    <input
                      disabled={mode === "airports"}
                      type="number"
                      value={generation[key]}
                      onChange={(e) =>
                        setGeneration({
                          ...generation,
                          [key]: e.target.valueAsNumber,
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Presupuesto por algoritmo (ms)
                  <input
                    type="number"
                    min="0.000001"
                    max="5000"
                    step="any"
                    value={limits.timeBudgetMs}
                    onChange={(e) =>
                      setLimits({
                        ...limits,
                        timeBudgetMs: e.target.valueAsNumber,
                      })
                    }
                  />
                </label>
                <label>
                  Máximo de pasadas 2-Opt
                  <input
                    type="number"
                    min="1"
                    max="10000"
                    value={limits.maxPasses}
                    onChange={(e) =>
                      setLimits({
                        ...limits,
                        maxPasses: e.target.valueAsNumber,
                      })
                    }
                  />
                </label>
              </div>
              <h3>Algoritmos para comparación</h3>
              <div className="flight-comparison-options">
                {algorithms.map((a) => (
                  <label key={a.id}>
                    <input
                      type="checkbox"
                      checked={compared.includes(a.id)}
                      onChange={(e) =>
                        setCompared(
                          e.target.checked
                            ? [...compared, a.id]
                            : compared.filter((id) => id !== a.id),
                        )
                      }
                    />
                    {a.name}
                  </label>
                ))}
              </div>
              <div className="tsp-buttons">
                {mode !== "airports" && (
                  <button onClick={() => addCity()}>Agregar ciudad</button>
                )}
                <button
                  onClick={() => {
                    invalidate();
                    setCities([]);
                    setDistances([]);
                    setStart(0);
                  }}
                >
                  Limpiar destinos
                </button>
                <button onClick={reset}>
                  Restablecer valores predeterminados
                </button>
              </div>
              {mode === "airports" && (
                <label>
                  Agregar aeropuerto
                  <select
                    aria-label="Agregar aeropuerto"
                    value=""
                    onChange={(e) => {
                      const a = catalog.find(
                        (a) => a.id === Number(e.target.value),
                      );
                      if (a) toggleAirport(a);
                    }}
                  >
                    <option value="">Selecciona código o ciudad</option>
                    {catalog
                      .filter((a) => !cities.some((c) => c.id === a.id))
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.iata} · {a.city}, {a.country}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <details>
                <summary>Editar destinos ({cities.length})</summary>
                <div className="tsp-table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Nombre / IATA</th>
                        <th>X / Longitud</th>
                        <th>Y / Latitud</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {cities.map((c, i) => (
                        <tr key={i}>
                          {(["id", "name", "x", "y"] as const).map((key) => (
                            <td key={key}>
                              <input
                                aria-label={`${key} ciudad ${i + 1}`}
                                disabled={
                                  mode === "airports" ||
                                  (mode === "matrix" &&
                                    (key === "x" || key === "y"))
                                }
                                type={key === "name" ? "text" : "number"}
                                value={Number.isNaN(c[key]) ? "" : c[key]}
                                onChange={(e) => {
                                  const value =
                                    key === "name"
                                      ? e.target.value
                                      : e.target.valueAsNumber;
                                  updateCities(
                                    cities.map((city, j) =>
                                      j === i
                                        ? { ...city, [key]: value }
                                        : city,
                                    ),
                                  );
                                  if (key === "id" && c.id === start)
                                    setStart(Number(value));
                                }}
                              />
                            </td>
                          ))}
                          <td>
                            <button
                              aria-label={`Eliminar ${c.name}`}
                              onClick={() => removeCity(i)}
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              <details>
                <summary>Matriz de distancias · {unit}</summary>
                <DistanceMatrix
                  cities={cities}
                  distances={distances}
                  mode={mode === "matrix" ? "matrix" : "coordinates"}
                  geographic={mode === "airports"}
                  onEdit={(i, j, value) => {
                    invalidate();
                    setDistances(
                      distances.map((row, a) =>
                        row.map((d, b) =>
                          (a === i && b === j) || (a === j && b === i)
                            ? value
                            : d,
                        ),
                      ),
                    );
                  }}
                />
              </details>
              <details>
                <summary>Datos y licencias</summary>
                <p>
                  Mapa: Natural Earth 1:110m, dominio público. Aeropuertos:
                  OurAirports, dominio público / Unlicense. Catálogo local de
                  320 registros. Las coordenadas se conservan de la fuente; no
                  garantizan uso aeronáutico operacional.
                </p>
                <p>
                  Haversine: R = 6371.0088 km. Proyección equirrectangular.
                  Rutas de gran círculo con corte en el antimeridiano. Los modos
                  cartesiano y manual conservan unidades genéricas.
                </p>
              </details>
            </fieldset>
          )}
        </FlightModal>
      )}
    </main>
  );
};
