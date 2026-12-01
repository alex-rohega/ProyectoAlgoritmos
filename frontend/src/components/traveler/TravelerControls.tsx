import { City, Generation, InputMode, Limits } from "../../types/traveler";
interface Props {
  generation: Generation;
  onGeneration: (g: Generation) => void;
  mode: InputMode;
  onMode: (mode: InputMode) => void;
  cities: City[];
  start: number;
  onStart: (id: number) => void;
  limits: Limits;
  onLimits: (limits: Limits) => void;
  onGenerate: () => void;
  onClear: () => void;
  onAdd: () => void;
  onSolve: () => void;
  onCompare: () => void;
  canRun: boolean;
  canCompare: boolean;
}
export function TravelerControls(p: Props) {
  return (
    <>
      <div className="tsp-fields">
        <label>
          Modo de entrada
          <select
            value={p.mode}
            onChange={(e) => p.onMode(e.target.value as InputMode)}
          >
            <option value="coordinates">Coordenadas</option>
            <option value="matrix">Matriz manual</option>
          </select>
        </label>
        <label>
          Ciudades a generar
          <input
            type="number"
            min="2"
            max="200"
            value={p.generation.cityCount}
            onChange={(e) =>
              p.onGeneration({
                ...p.generation,
                cityCount: e.target.valueAsNumber,
              })
            }
          />
        </label>
        <label>
          Semilla
          <input
            type="number"
            min="0"
            max="4294967295"
            value={p.generation.seed}
            onChange={(e) =>
              p.onGeneration({ ...p.generation, seed: e.target.valueAsNumber })
            }
          />
        </label>
        <label>
          Distribución
          <select
            value={p.generation.distribution}
            onChange={(e) =>
              p.onGeneration({
                ...p.generation,
                distribution: e.target.value as Generation["distribution"],
              })
            }
          >
            <option value="uniform">Uniforme</option>
            <option value="circular">Circular</option>
            <option value="clusters">Clusters</option>
          </select>
        </label>
        <label>
          Coordenada mínima
          <input
            type="number"
            min="-1000000000"
            max="1000000000"
            value={p.generation.coordinateMin}
            onChange={(e) =>
              p.onGeneration({
                ...p.generation,
                coordinateMin: e.target.valueAsNumber,
              })
            }
          />
        </label>
        <label>
          Coordenada máxima
          <input
            type="number"
            min="-1000000000"
            max="1000000000"
            value={p.generation.coordinateMax}
            onChange={(e) =>
              p.onGeneration({
                ...p.generation,
                coordinateMax: e.target.valueAsNumber,
              })
            }
          />
        </label>
        <label>
          Origen
          <select
            value={p.start}
            onChange={(e) => p.onStart(Number(e.target.value))}
          >
            {p.cities.length === 0 && <option value="0">Sin ciudades</option>}
            {p.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (ID {c.id})
              </option>
            ))}
          </select>
        </label>
        <label>
          Presupuesto por algoritmo (ms)
          <input
            type="number"
            min="1"
            max="5000"
            value={p.limits.timeBudgetMs}
            onChange={(e) =>
              p.onLimits({ ...p.limits, timeBudgetMs: e.target.valueAsNumber })
            }
          />
        </label>
        <label>
          Máximo de pasadas 2-Opt
          <input
            type="number"
            min="1"
            max="10000"
            value={p.limits.maxPasses}
            onChange={(e) =>
              p.onLimits({ ...p.limits, maxPasses: e.target.valueAsNumber })
            }
          />
        </label>
      </div>
      <div className="tsp-buttons">
        <button onClick={p.onGenerate}>Generar ciudades</button>
        <button disabled={p.cities.length >= 200} onClick={p.onAdd}>
          Agregar ciudad
        </button>
        <button onClick={p.onClear}>Limpiar</button>
      </div>
      <div className="tsp-buttons">
        <button
          className="tsp-primary"
          disabled={!p.canRun}
          onClick={p.onSolve}
        >
          Ejecutar algoritmo
        </button>
        <button disabled={!p.canCompare} onClick={p.onCompare}>
          Comparar algoritmos
        </button>
      </div>
    </>
  );
}
