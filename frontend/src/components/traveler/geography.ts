export interface Airport {
  id: number;
  iata: string;
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
}
export type OperationMode = "airports" | "coordinates" | "matrix";
export type GeoPoint = { longitude: number; latitude: number };
// Mean radius (2a+b)/3 for WGS84, 6371.0088 km. Spherical approximation.
export const EARTH_RADIUS_KM = 6371.0088;
const radians = (n: number) => (n * Math.PI) / 180;
export function haversine(a: GeoPoint, b: GeoPoint): number {
  const dLat = radians(b.latitude - a.latitude),
    dLon = radians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) *
      Math.cos(radians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return (
    2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))))
  );
}
export function geographicMatrix(airports: Airport[]): number[][] {
  const matrix = airports.map(() => airports.map(() => 0));
  airports.forEach((a, i) => {
    for (let j = i + 1; j < airports.length; j++)
      matrix[i][j] = matrix[j][i] = haversine(a, airports[j]);
  });
  return matrix;
}
export function selectAirports(
  catalog: Airport[],
  count: number,
  seed: number,
): Airport[] {
  if (
    !Number.isInteger(count) ||
    count < 2 ||
    count > 200 ||
    count > catalog.length ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295
  )
    throw new Error("Usa entre 2 y 200 destinos y una semilla uint32.");
  const base = catalog.find((a) => a.iata === "SAP") ?? catalog[0];
  const pool = catalog.filter((a) => a.id !== base.id);
  let state = seed >>> 0;
  // Deterministic Fisher–Yates; unrelated to the C++ Cartesian generator.
  for (let i = pool.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((state / 4294967296) * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [base, ...pool.slice(0, count - 1)];
}
export const project = (p: GeoPoint): [number, number] => [
  ((p.longitude + 180) / 360) * 1200,
  ((90 - p.latitude) / 180) * 600,
];
export function greatCircle(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const vector = (p: GeoPoint) => [
    Math.cos(radians(p.latitude)) * Math.cos(radians(p.longitude)),
    Math.cos(radians(p.latitude)) * Math.sin(radians(p.longitude)),
    Math.sin(radians(p.latitude)),
  ];
  const u = vector(a),
    v = vector(b),
    dot = Math.max(
      -1,
      Math.min(
        1,
        u.reduce((s, x, i) => s + x * v[i], 0),
      ),
    ),
    angle = Math.acos(dot);
  if (angle < 1e-10) return { ...a };
  let w: number[];
  if (Math.PI - angle < 1e-7) {
    const axis = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0];
    const normal = [
      u[1] * axis[2] - u[2] * axis[1],
      u[2] * axis[0] - u[0] * axis[2],
      u[0] * axis[1] - u[1] * axis[0],
    ];
    const norm = Math.hypot(...normal);
    w = u.map(
      (x, i) =>
        x * Math.cos(angle * t) + (normal[i] / norm) * Math.sin(angle * t),
    );
  } else
    w = u.map(
      (x, i) =>
        (Math.sin((1 - t) * angle) * x + Math.sin(t * angle) * v[i]) /
        Math.sin(angle),
    );
  return {
    longitude: (Math.atan2(w[1], w[0]) * 180) / Math.PI,
    latitude: (Math.atan2(w[2], Math.hypot(w[0], w[1])) * 180) / Math.PI,
  };
}
export function flightPaths(a: GeoPoint, b: GeoPoint): string[] {
  const parts: [number, number][][] = [[]];
  for (let i = 0; i <= 64; i++) {
    const point = project(greatCircle(a, b, i / 64)),
      last = parts[parts.length - 1],
      prev = last[last.length - 1];
    if (prev && Math.abs(point[0] - prev[0]) > 600) {
      const adjusted = point[0] + (point[0] < prev[0] ? 1200 : -1200),
        edge = adjusted > 1200 ? 1200 : 0,
        y =
          prev[1] +
          ((point[1] - prev[1]) * (edge - prev[0])) / (adjusted - prev[0]);
      last.push([edge, y]);
      parts.push([[edge === 0 ? 1200 : 0, y]]);
    }
    parts[parts.length - 1].push(point);
  }
  return parts.map((part) =>
    part
      .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}`)
      .join(" "),
  );
}
// A request token is invalidated by every scenario edit and by newer requests.
export function createScenarioGuard() {
  let version = 0;
  return {
    next: () => ++version,
    current: (token: number) => token === version,
  };
}
export function nearestAirport(
  catalog: Airport[],
  x: number,
  y: number,
  radius = 10,
): Airport | undefined {
  let nearest: Airport | undefined,
    best = radius * radius;
  for (const airport of catalog) {
    const [px, py] = project(airport);
    const squared = (px - x) ** 2 + (py - y) ** 2;
    if (squared < best) {
      nearest = airport;
      best = squared;
    }
  }
  return nearest;
}
