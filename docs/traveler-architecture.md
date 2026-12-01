# Traveler: arquitectura y uso

El TSP de optimización es NP-hard. Su versión de decisión (¿existe un recorrido de costo como máximo B?) es NP-completa. Este módulo resuelve instancias simétricas completas de 2 a 200 ciudades con distancias no negativas. Las matrices manuales no necesitan satisfacer la desigualdad triangular.

## Separación de responsabilidades

`backend/src/traveler/models/tsp.hpp` contiene ciudades, instancia, límites, métricas y resultados sin dependencias HTTP ni JSON. El orden de `cities` determina los índices de `distances`; las rutas y el origen usan IDs enteros únicos, que pueden ser negativos o no consecutivos.

`algorithms/` implementa los cuatro algoritmos por separado. `services/tsp_service` valida entradas, mide con `steady_clock`, despacha el algoritmo y valida independientemente su recorrido. `utils/` contiene generación, matriz euclidiana y validación. `services/json_api` adapta JSON al servicio y realiza comparaciones secuenciales. `traveler_routes` registra rutas en el servidor POSIX existente, contiene excepciones y admite una solicitud Traveler de trabajo a la vez mediante mutex con `try_lock`; solicitudes concurrentes reciben HTTP 429. Las consultas de estado y catálogo no adquieren ese mutex.

La biblioteca interna `traveler_core` se enlaza al servidor y a los ejecutables CTest. Los algoritmos no conocen HTTP ni JSON. Las validaciones, construcción de matriz, parseo, serialización y comparación quedan fuera de los tiempos individuales. Se mide desde antes de las estructuras internas hasta finalizar la reconstrucción. No se informa memoria medida.

El frontend conserva React, TypeScript y las rutas existentes. `TravelerPortalPage` integra componentes independientes, API y tipos propios. La matriz euclidiana del navegador es una vista previa de las entradas; el backend vuelve a construirla con `std::hypot`. Ningún algoritmo de recorridos se ejecuta en el navegador. Cambiar ciudades, matriz, modo u origen invalida todos los resultados. Las respuestas de una comparación corresponden a una única matriz C++. Esc y el botón de regreso mantienen el estado `fromPortal: traveler` del lobby.

## Algoritmos

| ID | Método | Tiempo | Espacio auxiliar | Garantía |
| --- | --- | --- | --- | --- |
| held_karp | DP por subconjuntos, origen excluido de la máscara, predecesores int8 | O(n² 2ⁿ) | O(n 2ⁿ) | Óptimo al completar, sujeto a precisión double |
| brute_force | Todas las (n−1)! permutaciones; sin podas | O(n (n−1)!) = O(n!) | O(n) | Óptimo al completar |
| nearest_neighbor | Ciudad no visitada más cercana, empate por menor ID | O(n²) | O(n) | Sin garantía global |
| two_opt | NN y mejor intercambio de aristas no adyacentes por pasada | O(n² + k n²) | O(n) | Sin garantía global |

La matriz de entrada ocupa O(n²), adicional al espacio auxiliar indicado. Held-Karp reserva `2^(n−1) (n−1)` entradas de costo y predecesor; comprueba límites antes de desplazar bits o reservar. Brute Force contabiliza cada permutación completa. 2-Opt evalúa el delta con cuatro aristas, acepta mejoras mayores a `1e-12 * max(1, costo agregado, costo eliminado)`, fija el origen y recalcula el costo final; si por redondeo excede el costo inicial, restaura la ruta NN. Su resultado distingue `local_optimum`, `iteration_limit` y `time_limit`. Alcanzar el límite de pasadas produce una ruta válida con estado `completed`, sin afirmar convergencia local. Un timeout puede conservar un incumbente válido, pero nunca certifica optimalidad.

## Límites y precisión

- General: 200 ciudades. Coordenadas finitas con valor absoluto ≤ 1e9; distancias finitas entre 0 y 1e12; nombres de hasta 100 bytes.
- Held-Karp: 18 ciudades; Brute Force: 11. Pueden reducirse por solicitud, sin superar los topes de seguridad.
- Presupuesto: 5000 ms por algoritmo por defecto; configurable en (0, 5000]. Las comprobaciones son cooperativas; no constituyen una garantía de tiempo real y puede haber un pequeño exceso por asignación o planificación del sistema.
- Memoria DP: presupuesto configurable hasta 64 MiB (por defecto). Se comprueba el tamaño de los buffers, sin pretender medir el uso real del proceso.
- 2-Opt: 100 pasadas por defecto; intervalo permitido [1, 10000].
- Se exige diagonal exactamente cero y simetría exacta. Se permite distancia cero entre ciudades distintas. Se valida la suma de ruta con tolerancia relativa 1e-9 y escala mínima 1.
- El servidor compartido conserva sus límites originales de 64 KiB de cabecera y 1 MiB de cuerpo.
- La comparación solo usa búsquedas exactas completas como óptimo conocido. Sin ellas, error porcentual `null`. Una referencia óptima cero produce error cero cuando la ruta también vale cero; en otro caso `null`.

## Dependencia JSON reproducible

nlohmann/json **3.11.3**, cabecera vendorizada y licencia MIT en `backend/third_party/nlohmann/`. No se descarga durante CMake. Fuente: https://github.com/nlohmann/json/tree/v3.11.3

SHA-256 de `json.hpp`: `9bea4c8066ef4a1c206b2be5a36302f8926f7fdc6087af5d20b417d0cf103ea6`.

## Generación reproducible

Se usa `std::mt19937(seed)` con conversión explícita `rng()/4294967296.0`. Distribuciones: uniforme, circular con fase dependiente de la semilla y tres clusters. Rango predeterminado [0, 1000]. Mismos parámetros y semilla reproducen la instancia dentro del mismo entorno de biblioteca matemática/compilador; `sin`, `cos` e `hypot` pueden diferir mínimamente entre plataformas. La generación no se incluye en el tiempo de resolución.

## Compilación, ejecución y pruebas

En Linux o Ubuntu WSL (no sustituir el servidor POSIX por un servidor Windows):

```bash
sudo apt-get update
sudo apt-get install -y build-essential cmake
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
./backend/build/proyecto_server --port 8080
```

En otra terminal desde la raíz (Node se utiliza únicamente para herramientas frontend):

```bash
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend run dev
```

Abrir http://localhost:5173/traveler. En PowerShell puede usarse `npm.cmd --prefix frontend ...` para evitar wrappers del entorno. En WSL acceder al repositorio bajo `/mnt/c/Users/Latitude/OneDrive/Escritorio/Personal/WebYaiego/ProyectoAlgoritmos`.

`traveler_unit` comprueba óptimos conocidos, exactos con múltiples semillas, mejoras heurísticas, validación, reproducción y límites. `traveler_http` inicia el binario real en un puerto libre, prueba todos los endpoints y comprueba las rutas health/lobby/color existentes; detiene el proceso al finalizar.

No se incluye aún benchmarking agregado, exportación CSV, medición de memoria real ni informe académico.

## Verificación en este equipo

El 1 de diciembre de 2026 se compiló en Release sobre Linux Alpine 3.24.4,
GCC 15.2.0 y CMake 4.2.3 dentro de un contenedor Docker temporal. La instalación
directa de las herramientas en Ubuntu WSL no pudo completarse por errores de
espejo y tiempos de espera de descarga; no se modificó el servidor POSIX.

Resultados reales: CTest aprobó **2/2 suites**, cero fallos (0.38 s en esa
ejecución). `traveler_unit` aprobó **126 comprobaciones**. `traveler_http`
comprobó los cinco endpoints Traveler, entrada manual, JSON inválido, límites,
respuesta 429 ante concurrencia y continuidad de health/lobby/color. `npm ci`
y `npm run build` finalizaron correctamente. La comprobación en navegador cubrió
generación, Held-Karp, comparación de los cuatro algoritmos, selección de ruta,
invalidación al cambiar el origen, matriz manual (dos ciudades a distancia 5,
tour de costo 10), simetría automática, desconexión y regreso mediante Escape.
Estas son pruebas funcionales, no un estudio de rendimiento.

Para reutilizar el entorno **local** que quedó preparado, desde PowerShell en
la raíz del repositorio:

```powershell
# Compilar y probar con las herramientas de la imagen local creada en este equipo.
docker run --rm --entrypoint sh -v "${PWD}:/workspace" -w /workspace codex-traveler-checks:local -c 'cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release && cmake --build backend/build --parallel && ctest --test-dir backend/build --output-on-failure'

# Si el servidor de esta sesión sigue ejecutándose, detenerlo antes de reiniciar.
docker stop codex-traveler-server
docker run --rm --name codex-traveler-server --entrypoint ./backend/build/proyecto_server -v "${PWD}:/workspace" -w /workspace -p 127.0.0.1:8080:8080 codex-traveler-checks:local --port 8080
```

En otra terminal:

```powershell
npm.cmd --prefix frontend run dev
```

La imagen `codex-traveler-checks:local` contiene las herramientas y no se publicó.
La compilación actual usa rutas `/workspace` y binarios para musl/Alpine; no se
debe reutilizar su caché CMake ni su ejecutable directamente en Ubuntu/glibc.
Para compilar posteriormente en Ubuntu WSL, usar un directorio distinto, por
ejemplo `cmake -S backend -B /tmp/traveler-build -DCMAKE_BUILD_TYPE=Release`,
`cmake --build /tmp/traveler-build --parallel`,
`ctest --test-dir /tmp/traveler-build --output-on-failure`, y ejecutar
`/tmp/traveler-build/proyecto_server --port 8080`.
