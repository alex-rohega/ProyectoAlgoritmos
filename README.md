# ProyectoAlgoritmos

Interactive web application featuring a `/home` lobby where the main character (wearing eyeglasses and a long sleeve shirt) can walk around and enter two algorithm portals:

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
