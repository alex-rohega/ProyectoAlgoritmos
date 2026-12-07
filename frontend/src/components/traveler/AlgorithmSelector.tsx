import { Algorithm, AlgorithmId } from "../../types/traveler";
interface Props {
  algorithms: Algorithm[];
  selected: AlgorithmId;
  compared: AlgorithmId[];
  onSelect: (id: AlgorithmId) => void;
  onCompare: (ids: AlgorithmId[]) => void;
}
export function AlgorithmSelector({
  algorithms,
  selected,
  compared,
  onSelect,
  onCompare,
}: Props) {
  const active = algorithms.find((a) => a.id === selected);
  return (
    <div className="tsp-algorithms">
      <label>
        Algoritmo
        <select
          value={selected}
          onChange={(e) => onSelect(e.target.value as AlgorithmId)}
        >
          {algorithms.length === 0 && (
            <option value="held_karp">
              Held-Karp · esperando catálogo C++
            </option>
          )}
          {algorithms.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.author === "project" ? "Algoritmo propio · Recursividad · Heurístico" : "Referencia · Programación dinámica · Exacto"} · máx. {a.maxCities}
            </option>
          ))}
        </select>
      </label>
      {active && (
        <p className="tsp-muted">
          {active.description}
          <br />
          {active.timeComplexity} tiempo · {active.spaceComplexity} espacio
          <br />
          {active.optimalityGuarantee}
        </p>
      )}
      <span>Incluir en comparación</span>
      <div className="tsp-checks">
        {algorithms.map((a) => (
          <label key={a.id}>
            <input
              type="checkbox"
              checked={compared.includes(a.id)}
              onChange={(e) =>
                onCompare(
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
    </div>
  );
}
