import { City, InputMode, Result } from "../../types/traveler";
interface Props {
  cities: City[];
  mode: InputMode;
  start: number;
  result: Result | null;
  disabled: boolean;
  onAdd: (x: number, y: number) => void;
}
export function CityCanvas({
  cities,
  mode,
  start,
  result,
  disabled,
  onAdd,
}: Props) {
  const schematic = mode === "matrix";
  const lowX = Math.min(
      0,
      ...cities.map((c) => (Number.isFinite(c.x) ? c.x : 0)),
    ),
    highX = Math.max(
      1000,
      ...cities.map((c) => (Number.isFinite(c.x) ? c.x : 0)),
    );
  const lowY = Math.min(
      0,
      ...cities.map((c) => (Number.isFinite(c.y) ? c.y : 0)),
    ),
    highY = Math.max(
      1000,
      ...cities.map((c) => (Number.isFinite(c.y) ? c.y : 0)),
    );
  const span = Math.max(highX - lowX, highY - lowY);
  const points = cities.map((c, i) => ({
    ...c,
    px: schematic
      ? 500 + 380 * Math.cos((2 * Math.PI * i) / cities.length)
      : 60 + (((Number.isFinite(c.x) ? c.x : 0) - lowX) / span) * 880,
    py: schematic
      ? 500 + 380 * Math.sin((2 * Math.PI * i) / cities.length)
      : 940 - (((Number.isFinite(c.y) ? c.y : 0) - lowY) / span) * 880,
  }));
  const byId = new Map(points.map((c) => [c.id, c]));
  const route = result?.isValid
    ? result.route
        .map((id) => byId.get(id))
        .filter((c): c is (typeof points)[number] => c !== undefined)
    : [];
  return (
    <section className="tsp-panel">
      <div className="tsp-section-title">
        <h2>Recorrido</h2>
        <span>{cities.length} / 200 ciudades</span>
      </div>
      <p className="tsp-muted">
        {schematic
          ? "Vista circular esquemática: la geometría no representa las distancias manuales."
          : "Haz clic para agregar ciudades. Coordenadas cartesianas; escala uniforme en ambos ejes."}
      </p>
      <svg
        className="tsp-canvas"
        viewBox="0 0 1000 1000"
        aria-label="Visualizador de ciudades y ruta"
        onClick={(e) => {
          if (disabled || schematic || cities.length >= 200) return;
          const svg = e.currentTarget,
            matrix = svg.getScreenCTM();
          if (!matrix) return;
          const point = svg.createSVGPoint();
          point.x = e.clientX;
          point.y = e.clientY;
          const local = point.matrixTransform(matrix.inverse());
          if (local.x < 60 || local.x > 940 || local.y < 60 || local.y > 940)
            return;
          onAdd(
            lowX + ((local.x - 60) / 880) * span,
            lowY + ((940 - local.y) / 880) * span,
          );
        }}
      >
        <defs>
          <pattern
            id="tsp-grid"
            width="88"
            height="88"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 88 0 L 0 0 0 88"
              fill="none"
              stroke="#20313b"
              strokeWidth="1"
            />
          </pattern>
          <marker
            id="tsp-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6" fill="#2dd4bf" />
          </marker>
        </defs>
        <rect x="60" y="60" width="880" height="880" fill="url(#tsp-grid)" />
        {route.slice(1).map((c, i) => (
          <line
            key={i}
            x1={route[i].px}
            y1={route[i].py}
            x2={c.px}
            y2={c.py}
            stroke="#2dd4bf"
            strokeWidth="3"
            markerEnd="url(#tsp-arrow)"
          />
        ))}
        {points.map((c) => {
          const order = result?.isValid ? result.route.indexOf(c.id) : -1;
          return (
            <g key={c.id}>
              <title>
                {c.name}: ({c.x.toFixed(2)}, {c.y.toFixed(2)})
                {order >= 0 ? ` · paso ${order + 1}` : ""}
              </title>
              <circle
                cx={c.px}
                cy={c.py}
                r={c.id === start ? 12 : 8}
                fill={c.id === start ? "#f59e0b" : "#2dd4bf"}
                stroke="#08131b"
                strokeWidth="3"
              />
              <text x={c.px + 15} y={c.py - 12} fill="#dce8ec" fontSize="17">
                {c.name}
                {order >= 0 ? ` · ${order + 1}` : ""}
              </text>
            </g>
          );
        })}
        {!cities.length && (
          <text
            x="500"
            y="500"
            textAnchor="middle"
            fill="#94aab5"
            fontSize="24"
          >
            Genera o agrega ciudades para comenzar
          </text>
        )}
      </svg>
    </section>
  );
}
