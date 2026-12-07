import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { Airport } from "./geography";
import { flightPaths, greatCircle, nearestAirport, project } from "./geography";
import worldText from "../../assets/traveler/world-map.geojson?raw";
import planeUrl from "../../assets/traveler/airplane.svg";
type Geometry = { type: string; coordinates: number[][][] | number[][][][] };
const world = JSON.parse(worldText) as {
  features: { properties: { name: string }; geometry: Geometry }[];
};
const countryPaths = world.features.map((f) => ({
  name: f.properties.name,
  path: (f.geometry.type === "Polygon"
    ? [f.geometry.coordinates]
    : (f.geometry.coordinates as number[][][][])
  )
    .map((polygon) =>
      (polygon as number[][][])
        .map(
          (ring) =>
            ring
              .map((point, i) => {
                const [x, y] = project({
                  longitude: point[0],
                  latitude: point[1],
                });
                return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(" ") + "Z",
        )
        .join(" "),
    )
    .join(" "),
}));
const Land = memo(function Land() {
  return (
    <g className="flight-land">
      {countryPaths.map((c, i) => (
        <path key={i} d={c.path}>
          <title>{c.name}</title>
        </path>
      ))}
    </g>
  );
});
export interface FlightProgress {
  leg: number;
  playing: boolean;
  finished: boolean;
}
export function WorldMap({
  catalog,
  selected,
  start,
  route,
  disabled,
  onToggle,
  onProgress,
  highlight,
}: {
  catalog: Airport[];
  selected: Airport[];
  start: number;
  route: number[];
  disabled: boolean;
  onToggle: (airport: Airport) => void;
  onProgress: (state: FlightProgress) => void;
  highlight: number | null;
}) {
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 });
  const drag = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
    travel: number;
  } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(false),
    [progress, setProgress] = useState(0),
    [speed, setSpeed] = useState(1);
  const [reduced, setReduced] = useState(false);
  const lastTime = useRef<number | null>(null);
  const selectedIds = new Set(selected.map((a) => a.id));
  const byId = new Map(selected.map((a) => [a.id, a]));
  const legs = Math.max(0, route.length - 1);
  const finished = legs > 0 && progress >= legs,
    leg = Math.min(Math.floor(progress), legs - 1);
  const routeKey = route.join(",");
  const segmentPaths = useMemo(
    () =>
      route.slice(1).map((id, i) => {
        const a = selected.find((a) => a.id === route[i]),
          b = selected.find((a) => a.id === id);
        return a && b ? flightPaths(a, b) : [];
      }),
    [routeKey, selected],
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReduced(media.matches);
      if (media.matches) setPlaying(false);
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    setProgress(0);
    setPlaying(false);
    lastTime.current = null;
  }, [routeKey]);
  useEffect(() => {
    onProgress({ leg: Math.floor(progress), playing, finished });
  }, [Math.floor(progress), playing, finished, onProgress]);
  useEffect(() => {
    if (!playing || !legs || reduced) return;
    let frame = 0;
    lastTime.current = null;
    const tick = (now: number) => {
      const delta =
        lastTime.current === null ? 0 : Math.min(now - lastTime.current, 100);
      lastTime.current = now;
      setProgress((p) => {
        const next = Math.min(legs, p + (delta / 1600) * speed);
        if (next >= legs) setPlaying(false);
        return next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      lastTime.current = null;
    };
  }, [playing, speed, legs, reduced]);
  let airplane: null | { x: number; y: number; angle: number } = null;
  if (
    legs &&
    byId.get(route[Math.max(0, leg)]) &&
    byId.get(route[Math.max(0, leg) + 1])
  ) {
    const a = byId.get(route[leg])!,
      b = byId.get(route[leg + 1])!,
      t = finished ? 1 : progress - leg;
    const [x, y] = project(greatCircle(a, b, t)),
      [nx, ny] = project(greatCircle(a, b, Math.min(1, t + 0.002)));
    let dx = nx - x;
    if (dx > 600) dx -= 1200;
    if (dx < -600) dx += 1200;
    airplane = { x, y, angle: (Math.atan2(ny - y, dx) * 180) / Math.PI };
  }
  const zoom = (factor: number) =>
    setView((v) => ({ ...v, zoom: Math.max(1, Math.min(5, v.zoom * factor)) }));
  return (
    <section className="flight-map" aria-label="Mapa de operaciones aéreas">
      <div className="flight-map-top">
        <span>
          <i /> LIVE AIRSPACE{" "}
          <b> / {selected.length.toString().padStart(2, "0")} DESTINOS</b>
        </span>
        <span>WORLD / WGS84</span>
      </div>
      <svg
        ref={svg}
        viewBox="0 0 1200 600"
        className="flight-world"
        aria-label="Mapamundi interactivo de aeropuertos"
        onWheel={(e) => {
          if (e.ctrlKey) e.preventDefault();
          zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            ox: view.x,
            oy: view.y,
            travel: 0,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !svg.current) return;
          const scale = 1200 / svg.current.getBoundingClientRect().width;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          d.travel = Math.hypot(dx, dy);
          if (d.travel > 4)
            setView((v) => ({
              ...v,
              x: Math.max(-1200, Math.min(1200, d.ox + dx * scale)),
              y: Math.max(-600, Math.min(600, d.oy + dy * scale)),
            }));
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (d && d.travel < 5 && !disabled) {
            const matrix = e.currentTarget.getScreenCTM();
            if (!matrix) return;
            const point = e.currentTarget.createSVGPoint();
            point.x = e.clientX;
            point.y = e.clientY;
            const local = point.matrixTransform(matrix.inverse());
            const a = nearestAirport(
              catalog,
              (local.x - 600 - view.x) / view.zoom + 600,
              (local.y - 300 - view.y) / view.zoom + 300,
            );
            if (a) onToggle(a);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <defs>
          <pattern
            id="flight-grid"
            width="100"
            height="100"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M100 0H0V100"
              fill="none"
              stroke="#304758"
              strokeWidth=".5"
            />
          </pattern>
          <marker
            id="flight-direction"
            viewBox="0 0 6 6"
            markerWidth="4"
            markerHeight="4"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0 0 6 3 0 6" fill="#22d3ee" />
          </marker>
        </defs>
        <rect width="1200" height="600" fill="#0b1928" />
        <g
          transform={`translate(${600 + view.x} ${300 + view.y}) scale(${view.zoom}) translate(-600 -300)`}
        >
          <rect
            x="0"
            y="0"
            width="1200"
            height="600"
            fill="url(#flight-grid)"
            opacity=".45"
          />
          <Land />
          <g className="flight-routes">
            {route.slice(1).map((id, i) => {
              const a = byId.get(route[i]),
                b = byId.get(id);
              return a && b
                ? segmentPaths[i].map((d, k) => (
                    <path
                      key={`${i}-${k}`}
                      d={d}
                      className={highlight === i ? "highlight" : ""}
                      markerEnd="url(#flight-direction)"
                    />
                  ))
                : null;
            })}
          </g>
          {catalog.map((a) => {
            const active = selectedIds.has(a.id),
              origin = active && a.id === start,
              [x, y] = project(a),
              visited =
                active &&
                route.indexOf(a.id) >= 0 &&
                route.indexOf(a.id) < Math.floor(progress) + 1 &&
                progress > 0;
            return (
              <g
                key={a.id}
                data-airport-id={a.id}
                transform={`translate(${x} ${y})`}
                className={`flight-airport ${active ? "selected" : ""} ${origin ? "origin" : ""} ${visited ? "visited" : ""} ${selected.length > 30 && view.zoom < 1.5 ? "compact-label" : ""}`}
                role="button"
                tabIndex={active ? 0 : -1}
                aria-label={`${active ? "Quitar" : "Seleccionar"} ${a.iata} · ${a.city}`}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !disabled) {
                    e.preventDefault();
                    onToggle(a);
                  }
                }}
              >
                <title>{`${a.iata} · ${a.name}\n${a.city}, ${a.country}\n${a.latitude.toFixed(4)}°, ${a.longitude.toFixed(4)}°${origin ? " · BASE PRINCIPAL" : ""}`}</title>
                <circle r="9" fill="transparent" stroke="none" />
                {origin && <circle className="flight-origin-ring" r="8" />}
                <circle className="flight-airport-dot" r={active ? 3.2 : 1.8} />
                {active && (
                  <text x="7" y="-7">
                    {a.iata}
                    {origin ? " / BASE" : ""}
                  </text>
                )}
              </g>
            );
          })}
          {airplane && (
            <g
              className="flight-plane"
              transform={`translate(${airplane.x} ${airplane.y}) rotate(${airplane.angle})`}
            >
              <image href={planeUrl} x="-9" y="-9" width="18" height="18" />
            </g>
          )}
        </g>
      </svg>
      <div className="flight-map-tools">
        <button onClick={() => zoom(1.3)} aria-label="Acercar mapa">
          +
        </button>
        <button onClick={() => zoom(1 / 1.3)} aria-label="Alejar mapa">
          −
        </button>
        <button
          onClick={() => setView({ x: 0, y: 0, zoom: 1 })}
          aria-label="Restablecer vista"
        >
          ⌖
        </button>
      </div>
      <div className="flight-map-bottom">
        <span>
          {playing
            ? "EN VUELO"
            : finished
              ? "RUTA COMPLETADA"
              : legs
                ? "RUTA AUTORIZADA"
                : "SELECCIONA AEROPUERTOS EN EL MAPA"}
        </span>
        <span className="flight-map-legend">
          <i /> BASE <i /> DESTINO
        </span>
      </div>
      {!!legs && (
        <div className="flight-playback">
          <button
            disabled={finished || reduced}
            onClick={() => setPlaying(!playing)}
            title={
              reduced
                ? "Movimiento reducido activo: usa Siguiente vuelo"
                : undefined
            }
          >
            {playing ? "Ⅱ Pausar" : "▶ Reproducir"}
          </button>
          <button
            onClick={() => {
              setProgress(0);
              setPlaying(false);
            }}
          >
            ↻ Reiniciar
          </button>
          <select
            aria-label="Velocidad de animación"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[1, 2, 4].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
          {reduced ? (
            <button
              onClick={() => {
                setPlaying(false);
                setProgress((p) => Math.min(legs, Math.floor(p) + 1));
              }}
            >
              Siguiente vuelo
            </button>
          ) : null}
          <span>
            {Math.min(Math.floor(progress), legs)} / {legs} vuelos
          </span>
          <small>Simulación visual · independiente del tiempo C++</small>
        </div>
      )}
    </section>
  );
}
