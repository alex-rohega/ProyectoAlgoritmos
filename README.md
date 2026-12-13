# ProyectoAlgoritmos

Interactive web application featuring a `/home` lobby where the main character  can walk around and enter two algorithm portals:

- `/color` — Graph Coloring module
- `/traveler` — Traveling Salesperson (TSP) module

## Stack

- **Frontend:** React + TypeScript + Vite + React Router (`frontend/`)
- **Backend:** C++17 + CMake + POSIX Sockets HTTP/REST server (`backend/`)

## Project Structure

```text
ProyectoAlgoritmos/
├── backend/
│   ├── CMakeLists.txt
│   └── src/
│       ├── main.cpp
│       ├── http_server.hpp / .cpp
│       └── routes.hpp / .cpp
└── frontend/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── api/lobbyApi.ts
        ├── components/
        │   ├── LobbyCanvas.tsx
        │   ├── characterRenderer.ts
        │   └── portalRenderer.ts
        ├── pages/
        │   ├── HomeLobbyPage.tsx
        │   ├── ColorPortalPage.tsx
        │   └── TravelerPortalPage.tsx
        └── types/lobby.ts
```

## Build & Run

### 1. Build the C++ Backend

```bash
cmake -S backend -B backend/build
cmake --build backend/build
```

### 2. Install & Run in Development Mode

Terminal 1 (C++ backend on `:8080`):
```bash
./backend/build/proyecto_server --port 8080
```

Terminal 2 (React dev server on `:5173`, proxying `/api` to `:8080`):
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

Open `http://localhost:5173/home`.

### 3. Single-Server Production Mode (C++ Backend Serving Built React App)

```bash
npm --prefix frontend install
npm --prefix frontend run build
./backend/build/proyecto_server --port 8080 --static-dir frontend/dist
```

Open `http://localhost:8080/home`.

## Traveler Lab (TSP)

Current algorithm specification: [Two TSP heuristics](docs/traveler-two-heuristics.md).

`/traveler` compares two heuristics: 2-opt (default; nearest-neighbor construction followed by local edge exchanges)
and Kenny Recursive (our recursive nearest-unvisited-city heuristic), both up to 200 cities. Neither guarantees a global optimum. Both algorithms run
in C++ with real timings, cooperative budgets and independent route validation.
Generate reproducible uniform/circular/clustered cities, click to add coordinates,
edit city IDs/names/origin, or enter a symmetric distance matrix. Compare selected
algorithms and select a result to display its tour. Esc returns to the lobby.

The POSIX backend requires Linux or WSL. Build and test in Release:

```bash
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
npm --prefix frontend ci
npm --prefix frontend run build
```

Start the backend and Vite using the commands above, then open
`http://localhost:5173/traveler`. Traveler endpoints: GET `/api/traveler/status`,
GET `/api/traveler/algorithms`, POST `/api/traveler/generate`,
POST `/api/traveler/solve`, POST `/api/traveler/compare`.

See [Traveler architecture](docs/traveler-architecture.md) for limits, dependencies
and tests, and [API contracts](docs/traveler-api.md) for JSON examples.
JSON uses vendored nlohmann/json 3.11.3 (MIT); frontend dependencies are pinned
by `frontend/package-lock.json`. The academic report remains deferred.

### Offline experimental lab

The C++ `traveler_benchmark` executable uses the same two algorithms with separate
CLI-only experimental limits. It exports real measurements, instances, metadata,
statistics, quality, memory and complexity CSVs plus an importable `results.json`.

```bash
./backend/build/traveler_benchmark --help
./backend/build/traveler_benchmark --profile quick --output results/traveler
```

Open **Experimentación** inside `/traveler` and import `results.json`, or
`raw_results.csv` with optional configuration/metadata files. Filtering, tables
and SVG charts work without a backend connection. Unknown gaps remain unknown;
heuristic distances are never used as mathematical optima. Historical files with retired
algorithms remain importable and unchanged; the viewer defaults to the active pair.

See [benchmark commands and formats](docs/traveler-benchmark.md),
[experimental methodology](docs/traveler-experimental-methodology.md),
[numerical policy](docs/traveler-numerical-policy.md) and
[complexity analysis](docs/traveler-complexity.md). `standard` and `extended`
presets are explicit opt-ins; the extensive final experiment has not been run.

Frontend importer regressions: `node --test frontend/tests/benchmark-import.test.mjs`.
Sanitizers: configure a separate build with `-DTRAVELER_ENABLE_SANITIZERS=ON`;
use Release without instrumentation for performance measurements.
