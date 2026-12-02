# API Traveler

Todas las rutas usan el servidor C++ existente en `http://localhost:8080`. Vite reenvía `/api`. JSON UTF-8; distancias en unidades genéricas y tiempos en milisegundos decimales reales.

## GET /api/traveler/status

Compatible con `PortalStatusResponse`:

```json
{"portal":"traveler","title":"Traveler (TSP)","ready":true,"message":"Traveler C++ algorithms available"}
```

## GET /api/traveler/algorithms

Devuelve un array ordenado Held-Karp, Brute Force, Nearest Neighbor, NN + 2-Opt. Cada elemento contiene `id`, `name`, `description`, `category` (`exact` o `heuristic`), `timeComplexity`, `spaceComplexity`, `optimalityGuarantee`, `maxCities`.

## POST /api/traveler/generate

```json
{"cityCount":10,"seed":42,"distribution":"uniform","coordinateMin":0,"coordinateMax":1000}
```

Todos esos parámetros tienen los valores predeterminados del ejemplo. `seed` es un entero sin signo de 32 bits; `distribution` admite `uniform`, `circular`, `clusters`. El rango debe ser finito, creciente y contenido en [-1e9, 1e9]. Devuelve `{ "cities": [...], "distances": [...], "parameters": {...} }`; las ciudades tienen `id`, `name`, `x`, `y`. La matriz sigue el orden de las ciudades devueltas.

## POST /api/traveler/solve

Coordenadas:

```json
{
  "algorithm":"held_karp",
  "inputMode":"coordinates",
  "startCityId":10,
  "cities":[
    {"id":10,"name":"A","x":0,"y":0},
    {"id":30,"name":"B","x":10,"y":0},
    {"id":80,"name":"C","x":10,"y":10},
    {"id":99,"name":"D","x":0,"y":10}
  ],
  "limits":{"timeBudgetMs":5000,"maxPasses":100}
}
```

Matriz manual:

```json
{
  "algorithm":"held_karp",
  "inputMode":"matrix",
  "startCityId":10,
  "cities":[{"id":10,"name":"A"},{"id":30,"name":"B"},{"id":80,"name":"C"},{"id":99,"name":"D"}],
  "distances":[[0,10,15,20],[10,0,35,25],[15,35,0,30],[20,25,30,0]]
}
```

`id` y `startCityId` son enteros C++ de 32 bits, únicos/existente respectivamente. `name` es opcional (por defecto, ID como texto); `x`,`y` son obligatorios en modo coordenadas y opcionales en matriz. `distances` es obligatoria solo en modo matriz. No se requiere desigualdad triangular.

Opciones `limits`, todas opcionales: `heldKarpCities` (2–18, defecto 18), `bruteForceCities` (2–11, defecto 11), `timeBudgetMs` (>0 y ≤5000, defecto 5000), `maxPasses` (1–10000, defecto 100), `memoryBudgetBytes` (1–67108864, defecto 67108864) y `totalMemoryBudgetBytes` (1–67108864, sin límite combinado por defecto). Se conserva la semántica previa: `memoryBudgetBytes` limita por separado matriz y memoria auxiliar estimada. El nuevo presupuesto opcional limita su suma, sin contar dos veces la matriz compartida. Los requisitos se comprueban antes de reservar DP; no son límites de RSS físico del proceso.

Respuesta: `algorithm`, `status`, `completed`, `reason`, `termination`, `cityCount`, `route` (IDs, origen repetido al final), `totalDistance` (número o null si no existe ruta válida), `executionTimeMs`, `isOptimal`, `isValid`, `metrics`. Estados: `completed`, `timeout`, `skipped`, `error`. Un algoritmo que exceda su tamaño/memoria se devuelve como `skipped` con HTTP 200. Un timeout es HTTP 200 y puede incluir la mejor ruta válida encontrada, sin optimalidad. No se muestra una ruta inválida como solución.

Métricas:

- Held-Karp: `statesEvaluated` (estados válidos visitados, incluidos los iniciales).
- Brute Force: `permutationsEvaluated` (tours completos evaluados).
- NN: `candidateEvaluations` (candidatos no visitados evaluados).
- 2-Opt: las de NN y `passes`, `swapsEvaluated`, `swapsAccepted`, `initialDistance`, `initialTimeMs`, `optimizationTimeMs`, `improvementPercent`, `improvementAbsolute`, `numericalRestorations`. `executionTimeMs` incluye el enfoque completo. `termination` distingue `local_optimum`, `iteration_limit`, `time_limit` y `numerical_guard`. El óptimo local se refiere únicamente al vecindario 2-Opt y la tolerancia numérica documentada; no es un óptimo global. Una reversión numérica conserva métricas y ruta consistentes.

Los tiempos y conteos se obtienen de la ejecución; no se fijan valores ilustrativos como respuestas.

Extensiones aditivas de fase 2.1: `started`, `reasonCode`, `inputMatrixMemoryBytes`, `estimatedAuxiliaryMemoryBytes`, `estimatedTotalMemoryBytes`, `memoryBudgetBytes`, `totalMemoryBudgetBytes` (opcionales/nulos cuando no aplican). El total suma matriz y auxiliar estimadas; no se mide RSS en la API. Una omisión devuelve `status:skipped`, `termination:not_started`, `started:false`, `executionTimeMs:null`, sin optimalidad. `reasonCode` distingue `city_limit`, `matrix_memory_limit`, `auxiliary_memory_limit`, `total_memory_limit`. Un timeout usa `time_limit` y puede conservar ruta válida sin prueba de optimalidad. `completed` usa `finished`, `local_optimum`, `iteration_limit` o `numerical_guard`; esta última conserva la ruta anterior a una actualización numéricamente no descendente.

## POST /api/traveler/compare

Mismo contrato de instancia y límites que solve; sustituir `algorithm` por `algorithms`, array de 1 a 4 IDs distintos:

```json
{"algorithms":["held_karp","brute_force","nearest_neighbor","two_opt"],"inputMode":"matrix","startCityId":7,"cities":[{"id":7},{"id":42}],"distances":[[0,5],[5,0]]}
```

Devuelve `results` con resultados individuales y campo adicional `errorPercent`, `fastestAlgorithm` entre ejecuciones completas válidas, `bestAlgorithm` entre rutas válidas encontradas, `optimalDistance` (solo si un exacto completó) y `twoOptImprovementPercent` respecto a la ruta NN inicial del enfoque combinado. Sin óptimo conocido, `optimalDistance` y cada `errorPercent` son `null`. Si el óptimo vale cero, el error solo se define como cero para rutas de costo cero. Los algoritmos se ejecutan secuencialmente sobre exactamente la misma matriz. Cada algoritmo dispone de su propio presupuesto; cuatro algoritmos pueden consumir aproximadamente 20 segundos más transporte.

`experimentalInconsistency` se activa si exactos completos discrepan o una ruta válida tiene costo significativamente inferior al óptimo afirmado. Se retiran la referencia y los porcentajes; `referenceDistance` conserva la referencia retirada, y los resultados mantienen rutas/costos y `reportedIsOptimal` como evidencia. `errorPercentStatus` y `errorPercentReason` distinguen `valid`, `equivalent` (exactamente cero), `unknown_optimum`, `zero_reference`, `invalid_input`, `unrepresentable`, `no_valid_route` e `inconsistent_reference`. Se usa la función central de gaps con tolerancia relativa; no se ocultan inconsistencias mediante un clamp.

El perfil web conserva estrictamente sus techos de 18/11/200 ciudades, 5000 ms y 64 MiB. `profile: "experimental"` en la raíz o en `limits` no puede habilitar recursos experimentales y se rechaza cuando corresponde al contrato. Los límites superiores experimentales solo están disponibles en `traveler_benchmark`; no se crean endpoints nuevos para ejecutarlo. La importación de resultados en la pestaña Experimentación es local al navegador.

## Errores y concurrencia

HTTP 400 con `{ "status":"error", "error":"..." }`: JSON incorrecto, tipos inválidos, IDs duplicados, origen ausente, matriz asimétrica, fuera de rango, etc. HTTP 429 si ya se procesa otra solicitud Traveler de trabajo; se debe reintentar después. HTTP 500 ante una excepción interna. El frontend permite 10 segundos adicionales de transporte al presupuesto total y no reutiliza el timeout de dos segundos del lobby. No hay datos ficticios cuando falta el backend.

Los errores 400 añaden `termination:invalid_input` y `reasonCode:invalid_input`; los 500 usan `internal_error`. Un recorrido fallido tras la validación del núcleo usa `error/numerical_error` con `reasonCode:invalid_route`. HTTP 429 sigue siendo un rechazo de solicitud por concurrencia, sin ejecución algorítmica.

Prueba rápida:

```bash
curl http://localhost:8080/api/traveler/algorithms
curl -H 'Content-Type: application/json' -d '{"cityCount":8,"seed":42,"distribution":"clusters"}' http://localhost:8080/api/traveler/generate
ctest --test-dir backend/build --output-on-failure
```
