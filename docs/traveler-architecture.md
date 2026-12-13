> Actualización: la pareja activa es **2-opt y Kenny Recursive**, ambos heurísticos. Las referencias a Held-Karp de este documento corresponden a la versión anterior. Consulta la [especificación vigente](traveler-two-heuristics.md).

# Traveler: arquitectura

El TSP de optimización es NP-hard; su versión de decisión es NP-completa. El proyecto conserva C++17, CMake, el servidor HTTP POSIX y React/TypeScript/Vite. No se agregan algoritmos de resolución, bases de datos ni servicios externos.

## Módulo compartido

`traveler_core` incluye modelos, dos algoritmos, generación, validación, recursos, política numérica y adaptación JSON. Los algoritmos no dependen de HTTP. `TspInstance.cities` define el orden de la matriz; las rutas y el origen usan IDs, no posiciones consecutivas. `city_index` construye un hash ID→índice reutilizable, con O(n) memoria y acceso O(1) esperado.

El servicio valida entradas antes del cronómetro, ejecuta el algoritmo con steady_clock y valida después la ruta de forma independiente. El tiempo incluye asignaciones internas, cálculo, contadores y reconstrucción; excluye validación externa, generación, matriz, HTTP/JSON, exportación y visualización. La matriz es simétrica, completa, no negativa; en modo manual no se exige desigualdad triangular.

- `algorithms/`: Held-Karp (programación dinámica exacta) y Kenny Recursive (implementación propia recursiva de vecino no visitado más cercano; desempate por índice).
- `utils/numeric`: comparación relativa sin piso absoluto, mejora estricta y porcentajes opcionales.
- `utils/resources`: preestimación de matriz, máscaras, estados y buffers con comprobaciones de overflow.
- `utils/validator`: validación de entrada/ruta/costo con precisión sensible a la escala.
- `services/tsp_service`: despacho, medición y validación externa.
- `services/json_api` y `traveler_routes`: contratos web, comparación secuencial y control de excepciones/concurrencia.

La API mantiene un mutex con try_lock para una solicitud de trabajo Traveler a la vez; el resto recibe HTTP 429. Consultas de estado/catálogo permanecen disponibles. Se conservan las cabeceras de hasta 64 KiB y cuerpos de hasta 1 MiB del servidor existente.

## Dos perfiles, mismos algoritmos

El perfil Web mantiene 18 ciudades HK, 200 Kenny Recursive, 5000 ms y 64 MiB. Experimental permite 22 ciudades HK y 2000 Kenny Recursive, hasta 30000 ms y 512 MiB, exclusivamente en el CLI. El generador y el validador reciben un perfil C++ explícito; el adaptador HTTP mantiene límites Web y rechaza solicitudes que intentan habilitar Experimental. No existe un endpoint de benchmarking masivo.

Las distancias siguen siendo finitas en [0,1e12], coordenadas con valor absoluto ≤1e9 e IDs enteros de 32 bits únicos. Los nombres tienen hasta 100 bytes. La diagonal es exactamente cero y se exige simetría exacta. Los límites temporales son cooperativos, con posible exceso por asignación, planificación o E/S fuera del núcleo.

Las estimaciones de memoria distinguen payload de tablas/rutas/contenedores y matriz de entrada. No representan RSS ni un límite global del proceso. Los presupuestos se verifican antes de asignar las estructuras grandes. La medición RSS opcional ocurre en un proceso Linux hijo separado del cronómetro oficial.

## Benchmark independiente

`traveler_benchmark_lib` contiene configuración, escenarios, runner, memoria, estadísticas y exportación; solo `traveler_benchmark` y sus pruebas lo enlazan. El servidor no enlaza el código experimental. El CLI no usa REST. Su presupuesto global impide iniciar más trabajo al agotarse; omisiones quedan registradas. Calentamientos, repeticiones, orden rotado y batching son explícitos.

Se guardan diarios incrementales y CSV/JSON consolidados. Solo Held-Karp completo y válido establece la referencia óptima. Kenny conserva su capacidad y no se omite por el límite de Held-Karp. Un desacuerdo fuera de tolerancia conserva las rutas/matriz y retira la referencia. Calidad agregada usa medias por instancia para equilibrar pesos; timeouts no se tratan como tiempos completos.

## Frontend

`TravelerPortalPage` conserva generación, matriz, rutas, resultados, comparación y Escape hacia `/home`. La nueva pestaña Experimentación importa resultados locales y puede usarse sin backend. No ejecuta TSP ni expone el perfil experimental. Los componentes de importación y SVG viven en `components/traveler/experiment`; no se agregaron dependencias gráficas.

El importador comprueba tipos, estados, coherencia de ruta declarada válida, referencias y tamaño. Admite `results.json` o `raw_results.csv`, con metadatos/configuración opcionales separados. Ofrece filtros y gráficas de rendimiento, calidad, memoria y complejidad, con estimaciones y RSS diferenciados, valores desconocidos ausentes y teoría normalizada identificada. Los archivos con algoritmos retirados se identifican como históricos: conservan todas sus filas y descargas originales, y por defecto solo se muestran Held-Karp y Kenny Recursive. Un filtro explícito permite inspeccionar los datos históricos. No prueba la procedencia matemática de un archivo arbitrario: los costos se validan con la matriz en C++.

## Dependencias y generación

nlohmann/json 3.11.3 está vendorizado con licencia MIT en `backend/third_party/nlohmann`; CMake no necesita descargarlo. SHA-256 de json.hpp: `9bea4c8066ef4a1c206b2be5a36302f8926f7fdc6087af5d20b417d0cf103ea6`. Las dependencias frontend se conservan en el lockfile existente.

El generador geométrico usa mt19937 y conversión explícita `rng()/4294967296.0`, con rango por defecto [0,1000]. Mismos parámetros y semilla reproducen el resultado dentro del entorno registrado; funciones matemáticas pueden variar mínimamente entre plataformas. Las matrices completas exportadas permiten reutilizar exactamente los doubles de una ejecución.

## Compilación y ejecución

```bash
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
./backend/build/proyecto_server --port 8080
# Otra terminal:
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend run dev
```

Abrir http://localhost:5173/traveler. En PowerShell usar npm.cmd si el wrapper npm.ps1 cambia argumentos. El backend requiere Linux o un contenedor Linux; no se alteraron los sockets para Windows.

Si se usa la imagen local de desarrollo, ver los comandos de [benchmark](traveler-benchmark.md). Un servidor puede iniciarse con `docker run --rm --name codex-traveler-server --entrypoint ./backend/build/proyecto_server -v "${PWD}:/workspace" -w /workspace -p 127.0.0.1:8080:8080 codex-traveler-checks:local --port 8080`. Detener la instancia previa antes de reutilizar ese nombre/puerto. Las cachés CMake con rutas /workspace y los binarios Alpine/musl no deben reutilizarse directamente en Ubuntu/glibc; generar allí otro directorio, por ejemplo /tmp/traveler-build.

CTest incluye traveler_unit (regresiones originales), traveler_http (endpoints y perfiles), traveler_benchmark_unit (precisión, escenarios, estadísticas, límites/exportación) y traveler_benchmark_help. Pruebas frontend: `node --test frontend/tests/benchmark-import.test.mjs`; se puede establecer TRAVELER_RESULTS_DIR para comprobar importación de CSV y JSON reales. ASan/UBSan se configuran separadamente; ver [metodología](traveler-experimental-methodology.md).

Documentos complementarios: [API](traveler-api.md), [benchmark](traveler-benchmark.md), [política numérica](traveler-numerical-policy.md), [complejidad](traveler-complexity.md). El informe académico y el estudio extenso definitivo siguen pendientes por decisión de alcance.
