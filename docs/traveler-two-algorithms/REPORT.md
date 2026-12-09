# Traveler — simplificación académica a dos algoritmos

El catálogo ejecutable queda limitado a **Held-Karp** y **Kenny Recursive**, en ese orden y con Held-Karp predeterminado. Se reutilizan `traveler_core`, el servidor y los componentes existentes. No se rediseña el videojuego ni se realizan commits o pushes.

## Archivos eliminados y dependencias

Se retiraron del árbol activo y de CMake estos seis archivos de `backend/src/traveler/algorithms/`:

- `brute_force.cpp` y `brute_force.hpp`.
- `nearest_neighbor.cpp` y `nearest_neighbor.hpp`.
- `two_opt.cpp` y `two_opt.hpp`.

La inspección confirmó que Kenny tiene su propia selección recursiva y no depende del algoritmo iterativo retirado. Se conservan `common.hpp`, validadores, generación, matriz, política numérica y estimaciones necesarias. Los archivos de Held-Karp y Kenny (`cpp` y `hpp`) y `common.hpp` conservan exactamente sus hashes originales. Las eliminaciones no alteran el historial de Git.

## Backend y API

- `tsp_service.cpp`: despacho únicamente hacia los dos algoritmos; se conserva el cronómetro y la validación independiente de ruta. La estimación compartida de matriz deja de depender del identificador NN retirado.
- `json_api.cpp`: catálogo ordenado con autoría, clasificación, estrategia, complejidades y capacidad reales. Se retiran métricas y opciones exclusivas de los algoritmos descartados.
- `models/tsp.hpp`, `validator.cpp` y `resources.cpp`: se retiran límites/métricas/ramas inactivas, conservando las fórmulas y techos de los algoritmos retenidos.
- `GET /api/traveler/algorithms` devuelve exactamente `held_karp`, `kenny_recursive`.
- `POST /api/traveler/solve` rechaza los tres IDs retirados con HTTP 400 controlado. Los límites retirados `bruteForceCities` y `maxPasses` también se rechazan.
- `POST /api/traveler/compare` conserva su selección de IDs, ahora de uno a dos distintos; la interfaz selecciona ambos por defecto. Cada ejecución usa exactamente la misma instancia y su presupuesto propio. Se conservan los endpoints y el control HTTP 429.
- Se elimina `twoOptImprovementPercent`, que ya no corresponde a ningún algoritmo activo. `metrics` conserva estados DP para Held-Karp y candidatos para Kenny.

Los techos no cambian: Held-Karp 18/22 ciudades y Kenny 200/2000 (web/experimental), 5000/30000 ms y 64/512 MiB. El presupuesto combinado sigue contando la matriz una sola vez. Los plazos siguen siendo cooperativos; asignación y planificación pueden producir exceso de tiempo de pared.

## Optimalidad

Solo Held-Karp completo y válido aporta la referencia. El porcentaje de Kenny usa la función numérica compartida para `(Kenny−Held-Karp)/Held-Karp × 100`, incluyendo equivalencia por redondeo, referencia cero, ausencia e inconsistencias.

Si Held-Karp se omite por ciudad/memoria o agota su tiempo, Kenny conserva sus propios límites y puede completar normalmente. Óptimo y error permanecen `null`, no cero. Igualar la referencia se etiqueta como alcanzar el óptimo **en esa instancia**, sin activar una garantía global de Kenny. El indicador heurístico del backend no cambia.

## Frontend y visor

`types/traveler.ts` define los dos IDs activos. `TravelerPortalPage`, `AlgorithmSelector` y `TravelerControls` retiran las opciones y controles obsoletos, conservando generación, matriz, origen y presupuestos. El selector identifica referencia/programación dinámica/exacto frente a algoritmo propio/recursividad/heurístico. Kenny conserva su etiqueta y color.

`ComparisonTable`, `ComparisonCharts` y `ResultPanel` se adaptan al par: dos filas por defecto, barras dinámicas, distancias/tiempos/gaps/estados reales, selección de ruta y valores desconocidos ausentes. Se retira la tarjeta de mejora 2-Opt. Los colores siguen siendo Held-Karp `#facc15` y Kenny `#fb923c`.

`algorithm-source-plugin.mjs` sincroniza únicamente los dos `cpp`, sus dos `hpp` y `common.hpp`, necesario para ambos. Se conservan resaltado, comentarios, numeración, copia, pantalla completa y recarga automática. Las pruebas comparan cada texto generado con el archivo original.

## Cinemática conservada

Se mantienen las seis escenas, sus duraciones y coreografías. Dentro de la cinemática solo cambian:

- `introConfig.ts`: los dos nombres y los tres textos exactos solicitados. La explicación pasa de seis a siete intervenciones; los otros ocho diálogos originales permanecen iguales.
- `CharacterPerformance.ts`: señales de las frases nuevas, usando poses y presets existentes.
- `CharacterAnimator.ts`: únicamente la línea de señalamiento de la lista, adaptada de cinco a dos posiciones.
- `SceneRenderer.ts`: únicamente las filas/nombres/clasificación de ese holograma y su continuidad en la intervención añadida.
- `MissionTitle.tsx`: “Dos algoritmos. Un mundo de posibilidades.”

No cambian el rig, muecas corregidas, caminata, giros, salida del auto, frenado, prensa, flashes, jet, abordaje, partículas, música, efectos ni movimientos de cámara. No se regeneran gráficos. `verify-scope.py` comprueba los hashes y compara las zonas autorizadas del diff.

## Benchmark e históricos

Todos los presets y `--algorithms` permiten únicamente Held-Karp y Kenny. Se eliminan `--max-passes` y los parámetros exclusivos de los algoritmos retirados. El runner registra estados y candidatos correspondientes; los CSV de complejidad nuevos usan n² y log(n²·2ⁿ). Se conservan exportaciones CSV/JSON, resolución del reloj, batching, estadísticas, memoria separada y calidad por instancia.

El formato general mantiene columnas opcionales antiguas con valor nulo para compatibilidad. El identificador de escenario `two_opt_favorable` se conserva para reproducir matrices históricas; no ejecuta 2-Opt ni registra ese solver.

El importador sigue reconociendo los cinco IDs de los archivos anteriores. `ExperimentLab` identifica el experimento histórico, muestra inicialmente solo el par actual y permite inspeccionar explícitamente las otras filas. Los archivos originales y sus descargas permanecen íntegros. Las gráficas históricas exclusivas aparecen solo al mostrar datos que las necesitan; no dejan espacios en experimentos nuevos. Las unidades de operación permanecen separadas: un contador DP no se mezcla con candidatos recursivos.

## Pruebas del backend

Compilación C++17 Release correcta. `ctest --test-dir /workspace/backend/build --output-on-failure`: **6/6 suites aprobadas** en la ejecución final, incluyendo Kenny, núcleo TSP, HTTP, benchmark, estabilización numérica y ayuda CLI. Evidencia: `backend-tests.txt`.

Se sustituyen únicamente dependencias de los algoritmos retirados. El oráculo por enumeración de instancias pequeñas vive exclusivamente en `backend/tests/traveler/oracle.hpp`: no es un solver registrado ni se compila dentro de `traveler_core` o el servidor. Verifica independientemente los resultados de Held-Karp. Se mantienen validaciones de rutas/distancias, escalas, presupuestos, estados, estadísticas, concurrencia, evidencia de inconsistencias y exportaciones.

## Pruebas del frontend

TypeScript estricto y build Vite correctos. **48/48 pruebas Node aprobadas**, con fuentes C++ autorizadas, importación histórica sin pérdida, filtro actual, geografía, métricas de comparación y regresiones de la cinemática. Evidencia: `frontend-tests.txt`.

Además, **15/15 pruebas de importación** pasaron con CSV/JSON histórico real y **15/15** con las exportaciones nuevas (`historical-import-tests.txt`, `current-import-tests.txt`).

## API real y resultados experimentales reales

El servidor local existente fue reiniciado para activar el binario compilado. `verify-api.mjs` pasó **11 casos reales** en `http://localhost:18080`: resolución individual, rechazo de los tres IDs retirados, comparación con gap positivo, referencia cero, omisión por ciudad, omisión por memoria, timeout de Held-Karp y capacidad web de Kenny de 200 ciudades. Las respuestas completas están en `api-verification.json`. Lobby y Graph Coloring conservaron sus contratos.

El benchmark funcional nuevo usa semilla 42, distribución uniforme, tamaños 5/19/201, una repetición, sin calentamiento, presupuesto de 5 ms y RSS separado. Generó **6 filas reales: 4 completas, 1 timeout, 1 omisión**. No sobrescribe `results/`: se guarda bajo `measurements/experiment_1796675499143505_622817436/`. La tabla exacta de mediciones aparece al final de este reporte.

La auditoría independiente del experimento nuevo y el histórico de cinco algoritmos realizó **945 comprobaciones**, reconstruyó **9 rutas válidas**, detectó **0 rutas inválidas, 0 gaps válidos negativos y 0 inconsistencias**. Dos ejecuciones sin ruta válida corresponden al timeout y a la omisión. Evidencia: `benchmark-audit.json`.

## Validación en navegador

Se abrió realmente `http://localhost:18080/traveler` y se reprodujeron las seis escenas hasta COMENZAR MISIÓN. Se revisaron los tres textos nuevos, el holograma con dos filas y categorías correctas, la despedida, caminata, escaleras, despegue y el título final. La consola no registró errores ni advertencias en la revisión.

Después de la introducción, el selector mostró exactamente dos opciones con Held-Karp predeterminado. La comparación real de diez aeropuertos mostró dos filas completas: Held-Karp **40,042.326438 km** y Kenny **43,436.639043 km**, con error Kenny **8.476812 %**. Los tiempos de esa muestra fueron 0.461263 y 0.013308 ms; son observaciones funcionales de esa instancia, no una conclusión general de rendimiento.

Ambos visores abrieron CPP y HPP; Held-Karp también se probó a pantalla completa. La selección del resultado Kenny inició la animación de ruta en el mapamundi. Se comprobaron controles del mapa y navegación al lobby, que anunció C++ Backend Online.

En Experimentación se importó `results.json` histórico: se mostraron 2 observaciones por defecto, 5 al habilitar el histórico y 2 al deshabilitarlo, sin perder filas. El CSV nuevo con `configuration.json` y `metadata.json` mostró 6 observaciones, 4 completas, un timeout y una omisión. Se revisaron calidad, memoria, complejidad, leyendas y enlaces a los tres originales. La página se deja en Operaciones con los dos algoritmos disponibles.

## Revisión del diff y límites

La comprobación SHA-256 verificó **314 archivos protegidos**, incluidos **206 archivos históricos** y **85 archivos de recursos**: todos conservan su contenido. La lógica de Held-Karp y Kenny y los helpers compartidos no cambia. También permanecen intactos mapamundi, lobby, Graph Coloring, estilos y componentes ajenos. Evidencias: `baseline-hashes.json`, `scope-verification.json` y `verify-scope.py`.

No quedan bloqueos funcionales conocidos en las comprobaciones solicitadas. La ejecución de una repetición por tamaño es una verificación funcional: no sustituye un estudio estadístico, no compara universalmente velocidades y no constituye el informe académico definitivo. No se ejecutó Extended automáticamente. La revisión visual corresponde al navegador integrado; no se declara una matriz completa de dispositivos físicos.

El inventario completo de archivos eliminados/modificados/nuevos está en `changed-files.json`. Las referencias restantes a los tres IDs retirados se limitan a errores controlados, datos/lectura histórica, oráculos y fixtures de prueba, y documentación de versiones anteriores.

## Mediciones nuevas (una muestra funcional por algoritmo y tamaño)

| Algoritmo | n | Estado | Distancia | Tiempo núcleo (ms) | Error % |
| --- | ---: | --- | ---: | ---: | ---: |
| held_karp | 5 | completed | 2118.3182606020173 | 0.007752 | 0.0 |
| kenny_recursive | 5 | completed | 2118.3182606020173 | 0.004571 | 0.0 |
| held_karp | 19 | timeout | — | 36.025855 | — |
| kenny_recursive | 19 | completed | 5132.803897277248 | 0.014892 | — |
| held_karp | 201 | skipped | — | — | — |
| kenny_recursive | 201 | completed | 13003.748535781091 | 0.256186 | — |
