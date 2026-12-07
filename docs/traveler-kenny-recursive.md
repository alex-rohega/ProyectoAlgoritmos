# Kenny Recursive — algoritmo propio del proyecto

Implementación C++17 independiente en `backend/src/traveler/algorithms/kenny_recursive.{hpp,cpp}`. Autoría: desarrollo propio de Kenny dentro del proyecto. Integra la estrategia suministrada; no se afirma que el criterio matemático sea nuevo.

La entrada es una matriz de adyacencia y un origen identificado por ID. Se traduce el origen a su índice, se inicializan visitas y ruta y se marca el origen. En cada llamada se examinan los índices no visitados en orden ascendente y se elige únicamente la arista finita no negativa de menor peso, usando `<` estricto. Los empates conservan el primer índice, aunque los IDs no estén ordenados. Se añade ese índice, se llama recursivamente y al retornar se restauran ruta y visitas. No se buscan alternativas ni se hacen intercambios.

La condición de parada es haber visitado todas las ciudades. Se comprueba la arista de regreso y la suma finita, se copia la ruta traducida a IDs y se repite el origen al final. Una selección sin salida o un regreso inexistente producen un resultado inválido sin fabricar recorrido ni distancia. Los errores indican `invalid_input`/`no_valid_route`; un plazo agotado produce `timeout/time_limit`, sin optimalidad. El servicio común mide el tiempo y valida el recorrido fuera del cronómetro del núcleo, como para los otros algoritmos.

## Complejidad y clasificación

En hasta n niveles se examinan n entradas: tiempo **O(n²)**. Vectores, resultado y pila: espacio auxiliar **O(n)**; profundidad **O(n)**. Es una heurística voraz, sin garantía de óptimo global ni factor de aproximación afirmado. `isOptimal` nunca se activa. El gap solo usa la referencia de un exacto completo válido y la política numérica compartida.

El Nearest Neighbor retirado era iterativo, usaba un bitvector y desempataba por ID; se menciona únicamente para explicar la procedencia de la estrategia. Kenny usa recursividad explícita, vector de enteros para visitas y desempate por índice. Ambos comparten el criterio del vecino más cercano y pueden devolver exactamente el mismo recorrido. No se introduce diferenciación artificial. Kenny conserva la acumulación double del código base; el validador común admite las diferencias de redondeo según su tolerancia habitual.

## Integración

- Catálogo REST: `kenny_recursive`, `Kenny Recursive`, `category: heuristic`, `author: project`, `label: Algoritmo propio`. Endpoints solve/compare existentes, comparación de hasta dos IDs distintos.
- Frontend aeroportuario: selector, comparación predeterminada de dos, etiqueta propia, gráficos, mapa y animación existentes. Importador experimental acepta el nuevo ID sin alterar archivos históricos.
- Benchmark: `--algorithms held_karp,kenny_recursive`. Reutiliza exactamente la función C++ del servicio; temporizadores, RSS aislado, exportaciones y estadísticas comunes. Todos los presets nuevos contienen exclusivamente Held-Karp y Kenny Recursive; las configuraciones y resultados históricos guardados no se reescriben.
- Recursos: web hasta 200 ciudades, experimental hasta 2000. Se aplican presupuestos comunes antes de ejecutar. La estimación propia incluye visitas, ruta, salida y una provisión nominal de 128 bytes por nivel recursivo; no es una medición exacta de pila ni RSS, depende del compilador/plataforma. No se cambian límites de los otros algoritmos ni la política numérica.

## Contratos y limitaciones

El núcleo Kenny permite una ciudad y conexiones `+infinito` para las pruebas del código suministrado. La API y el benchmark conservan el contrato de instancia compartido: mínimo dos ciudades, matriz simétrica y valores finitos. Por tanto esos casos se prueban directamente en C++ y no amplían silenciosamente la API. No se usa infinito en JSON. El núcleo rechaza matrices vacías/no cuadradas, NaN, negativos, origen desconocido e IDs duplicados. La profundidad está limitada a 2000, y además al perfil correspondiente; la pila disponible sigue dependiendo del entorno.

## Archivos de esta integración

Nuevos: algoritmo y cabecera Kenny; `backend/tests/traveler/kenny_tests.cpp`; este documento. Modificados: CMake, selector del servicio, catálogo/serialización/comparación JSON, estimación de recursos, configuración y registro de métricas del benchmark; tipos y selector del frontend, tabla/gráficos de comparación e importador/gráficas experimentales. Los cambios visuales de Flight Operations ya estaban pendientes antes de esta fase y se conservan. La lógica de Held-Karp y Kenny Recursive, lobby, personaje, Graph Coloring y estilos globales se conserva.

## Reproducción

```sh
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
./backend/build/traveler_benchmark --algorithms held_karp,kenny_recursive --sizes 5 --distributions uniform --seeds 42 --repetitions 1 --warmup 0 --output results/traveler
npm --prefix frontend run build
node --test frontend/tests/*.test.mjs
```

La suite `traveler_kenny` verifica el caso de cuatro ciudades (0→1→3→2→0, costo 80), otro origen, cinco ciudades, empates por índice con IDs desordenados, matrices inválidas, conexiones inexistentes, una ciudad, plazo agotado y comparación de ambos sobre una misma matriz. Se conservan las suites anteriores.

## Evidencia histórica de validación — 6 de diciembre de 2026 (antes de la simplificación)

Release: **6/6 suites CTest aprobadas**, 0 fallidas en la ejecución final; la suite nueva realizó **19 comprobaciones**. La regresión HTTP detectó inicialmente el cambio de posición del catálogo: se corrigió para conservar Held-Karp primero y los cuatro originales en su orden, con Kenny al final; la prueba anterior permanece intacta. Frontend: TypeScript/Vite y **26 pruebas Node aprobadas**, incluidas importaciones de las exportaciones nuevas mediante `TRAVELER_RESULTS_DIR`.

Benchmark pequeño real: `results/traveler/experiment_1796602880682216_74829191`, cinco algoritmos, n=5, uniforme, semilla 42, una repetición, sin calentamiento. Cinco filas exportadas, sin sobrescribir experimentos previos. Auditoría independiente de CSV/JSON y reconstrucción desde la matriz: **433 comprobaciones, 5 rutas válidas, 0 inválidas, 0 inconsistencias y 0 gaps válidos negativos**. No es un estudio definitivo de rendimiento.

Navegador real: quinta opción propia/heurística, ejecución individual, ruta en mapamundi, posición del avión tras avanzar y comparación con cinco filas/gráficos. En la instancia geográfica inicial, Kenny y NN reportaron 43,436.639043 km, frente a referencia exacta de 40,042.326438 km; ambos mostraron el mismo gap de aproximadamente 8.477%, sin certificar optimalidad heurística. El backend fue reiniciado con el binario nuevo y Vite quedó activo. No se efectuó una campaña de sanitizadores para esta fase ni se probó visualmente la profundidad máxima de 2000; esos tamaños son exclusivos del CLI y sujetos a recursos.

La revisión de diff confirma que no se editaron los cuatro algoritmos originales, el servidor compartido, lobby, Graph Coloring, personaje ni estilos globales. No se realizaron commits ni pushes.
