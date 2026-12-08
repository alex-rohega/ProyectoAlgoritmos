import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";
const source = await readFile(
  new URL("../src/components/traveler/geography.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const {
  haversine,
  geographicMatrix,
  selectAirports,
  project,
  greatCircle,
  flightPaths,
  EARTH_RADIUS_KM,
  createScenarioGuard,
  nearestAirport,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const catalog = JSON.parse(
  await readFile(
    new URL("../src/assets/traveler/airports.json", import.meta.url),
    "utf8",
  ),
);
const airport = (code) => catalog.find((a) => a.iata === code);
test("overlapping marker hit targets select the geographically nearest airport", () => {
  const [x, y] = project(airport("MIA"));
  assert.equal(nearestAirport(catalog, x, y)?.iata, "MIA");
  assert.equal(nearestAirport(catalog, 600, 590), undefined);
});
test("Haversine: identity, quarter circumference and antipodes", () => {
  const origin = { latitude: 0, longitude: 0 };
  assert.equal(haversine(origin, origin), 0);
  assert.ok(
    Math.abs(
      haversine(origin, { latitude: 0, longitude: 90 }) -
        (Math.PI * EARTH_RADIUS_KM) / 2,
    ) < 1e-8,
  );
  assert.ok(
    Math.abs(
      haversine(origin, { latitude: 0, longitude: 180 }) -
        Math.PI * EARTH_RADIUS_KM,
    ) < 1e-8,
  );
  assert.ok(
    haversine(airport("JFK"), airport("LHR")) > 5500 &&
      haversine(airport("JFK"), airport("LHR")) < 5600,
  );
});
test("local source: unique IDs/IATA, required airports and valid geographic coordinates", () => {
  assert.equal(catalog.length, 320);
  assert.equal(new Set(catalog.map((a) => a.id)).size, 320);
  assert.equal(new Set(catalog.map((a) => a.iata)).size, 320);
  for (const code of [
    "SAP",
    "MIA",
    "JFK",
    "LHR",
    "CDG",
    "MAD",
    "DXB",
    "HND",
    "SIN",
    "SYD",
  ])
    assert.ok(airport(code));
  for (const a of catalog) {
    assert.ok(Number.isInteger(a.id));
    assert.ok(Math.abs(a.latitude) <= 90 && Math.abs(a.longitude) <= 180);
    assert.match(a.iata, /^[A-Z]{3}$/);
  }
});
test("matrix is exactly symmetric, diagonal zero and uses array order instead of IDs", () => {
  const selected = [airport("SYD"), airport("SAP"), airport("JFK")];
  const matrix = geographicMatrix(selected);
  for (let i = 0; i < 3; i++) {
    assert.equal(matrix[i][i], 0);
    for (let j = 0; j < 3; j++) {
      assert.equal(matrix[i][j], matrix[j][i]);
      assert.equal(matrix[i][j], haversine(selected[i], selected[j]));
    }
  }
});
test("seeded selection is reproducible, bounded, unique and anchored at SAP", () => {
  const a = selectAirports(catalog, 200, 42);
  assert.deepEqual(a, selectAirports(catalog, 200, 42));
  assert.notDeepEqual(a, selectAirports(catalog, 200, 43));
  assert.equal(a[0].iata, "SAP");
  assert.equal(new Set(a.map((x) => x.id)).size, 200);
  for (const count of [0, 1, 201, NaN])
    assert.throws(() => selectAirports(catalog, count, 42));
  assert.throws(() => selectAirports(catalog, 10, -1));
});
test("projection and great circles preserve endpoints, including return leg", () => {
  assert.deepEqual(project({ longitude: 0, latitude: 0 }), [600, 300]);
  const a = airport("SAP"),
    b = airport("SYD");
  for (const [x, y, t] of [
    [a, b, 0],
    [a, b, 1],
    [b, a, 1],
  ]) {
    const p = greatCircle(x, y, t);
    const expected = t === 0 ? x : y;
    assert.ok(haversine(p, expected) < 1e-8);
  }
});
test("antimeridian crossings are split at the map edges with no centre-spanning line", () => {
  const paths = flightPaths(
    { longitude: 170, latitude: 10 },
    { longitude: -170, latitude: 20 },
  );
  assert.equal(paths.length, 2);
  for (const path of paths) {
    const points = [...path.matchAll(/[ML]([\d.-]+),([\d.-]+)/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    for (let i = 1; i < points.length; i++)
      assert.ok(Math.abs(points[i][0] - points[i - 1][0]) < 600);
  }
  assert.ok(
    greatCircle(
      { longitude: 0, latitude: 0 },
      { longitude: 180, latitude: 0 },
      0.5,
    ).latitude <= 90,
  );
});
test("scenario edits, newer requests and cleanup reject stale responses", () => {
  const guard = createScenarioGuard();
  const old = guard.next();
  assert.equal(guard.current(old), true);
  guard.next();
  assert.equal(guard.current(old), false);
  const current = guard.next();
  assert.equal(guard.current(current), true);
  guard.next();
  assert.equal(guard.current(current), false);
});
