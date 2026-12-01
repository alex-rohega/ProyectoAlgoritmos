# Entrega técnica — Traveler fase 2

Fecha de verificación: 1 de diciembre de 2026. Este documento es una entrega técnica funcional, no el informe académico ni el estudio experimental definitivo.

## 1. Problemas encontrados y correcciones

- Los pisos absolutos de tolerancia ocultaban mejoras de 2-Opt y errores relativos de validación en matrices diminutas. Se sustituyeron por la política relativa centralizada de numeric, con epsilon de double, acumulación según cantidad de sumandos e intermedios long double.
- Una reversión final de ruta podía ser silenciosa. Ahora numerical_guard, numericalRestorations y swapsAccepted explican qué se retuvo; una comprobación completa por movimiento impide ciclos de costo representado constante sin sumar O(n) por candidato.
- Las conversiones repetidas ID→índice se cambiaron por hash reutilizable. Se conservan IDs no consecutivos y distintos orígenes.
- Los límites Web se separaron de los experimentales en la biblioteca compartida; HTTP no puede activar los techos CLI.
- Faltaban escenarios, estadísticas, exportación y visor científico. Se agregaron el ejecutable offline y la pestaña Experimentación con importación local, filtros, tablas, descargas y SVG.
- La estimación de memoria se deriva de payloads, reservas y cabeceras, con supuestos explícitos para hash; se distingue del RSS de una ejecución hija separada.
- Un desacuerdo entre exactos elimina la referencia óptima y conserva evidencia; porcentajes indefinidos permanecen nulos.
- La presentación de costos muy pequeños usa notación científica para no mostrar un positivo como cero por redondeo visual. Las líneas SVG se interrumpen ante puntos ausentes.

## 2. Decisiones y complejidad

No se reemplazaron los cuatro algoritmos ni se añadió un quinto. Held-Karp mantiene comparación estricta del costo y reconstrucción; Brute Force mantiene todas las permutaciones sin podas. El delta 2-Opt sigue O(1), best improvement sigue O(n²) por pasada y el enfoque combinado O((k+1)n²). Copiar/invertir/verificar una ruta O(n) por movimiento no cambia esa cota. La validación y conversión de rutas pasan a O(n) esperado con O(n) almacenamiento de hash; no se colocan búsquedas por ID en los bucles críticos. Las cotas completas y referencias verificables están en traveler-complexity.md y traveler-numerical-policy.md.

El benchmark rota determinísticamente el orden, excluye calentamientos de muestras, conserva la matriz por instancia y mide solo el núcleo. Timeouts no se usan como tiempos completos. Desviación estándar muestral y p95 por rango más próximo; calidad agregada promedia primero cada instancia para equilibrar repeticiones.

## 3. Pruebas reales

| Comprobación | Resultado |
| --- | --- |
| Línea base antes de editar | 2/2 pruebas CTest, 0 fallos |
| Release final | 4/4 pruebas CTest, 0 fallos; 0.29 s en esa ejecución |
| Regresiones originales | 126 comprobaciones C++ aprobadas |
| Benchmark/precisión | 160 comprobaciones C++ aprobadas |
| Integración HTTP | Aprobada, incluidos health/lobby/color y rechazo de perfiles/límites experimentales |
| ASan + UBSan final | 4/4 pruebas CTest, 0 fallos; 0.50 s; sin hallazgos reportados |
| npm ci | Aprobado, 73 paquetes, lockfile conservado |
| TypeScript + Vite Release | Aprobado, 60 módulos |
| Importador/estadísticas frontend | 9/9 pruebas Node, 0 fallos; incluye CSV y JSON reales de C++ |
| Navegador | JSON y CSV con metadatos importados; filtros, log, seis familias de gráficas, descargas disponibles, convivencia de pestañas, comparación interactiva y Escape aprobados |

Las 286 comprobaciones C++ corresponden a 126 originales + 160 nuevas; no se cuentan como si cada aserción HTTP fuera una prueba CTest independiente. El conjunto CTest consta de unitarios originales, benchmark/números, ayuda CLI e integración HTTP. Los tiempos de esta tabla son duraciones del proceso de prueba, no muestras oficiales de resolución.

## 4. Benchmark pequeño de comprobación

Directorio final: `results/traveler/experiment_1796144664000301_70737968/`.

- Cuatro algoritmos, tamaños 5/8/10, distribuciones uniform/circular/clusters, semillas 42/43, tres repeticiones y un calentamiento.
- 18 instancias guardadas exactamente; 216 muestras registradas y 36 grupos de resumen.
- Las 216 muestras terminaron y fueron válidas. Cero timeouts, omitidas, errores o inconsistencias entre exactos en esa comprobación.
- Tiempo de pared del benchmark completo: 796.304961 ms, incluyendo preparación y exportación; no confundir con los tiempos individuales del núcleo guardados en raw_results.csv.
- Entorno observado: GCC 15.2.0, C++17, Release, x86_64, kernel Linux WSL2, CPU Intel Core i5-1145G7. RAM disponible y fecha UTC se conservan en metadata.json; no se infieren límites de contenedor cuando no pudieron leerse.

Archivos: raw_results.csv, summary_results.csv, quality_results.csv, memory_results.csv, complexity_results.csv, instances.json, configuration.json, metadata.json, experiment.log, results.json, raw_results.jsonl, instances.jsonl, summary.json y completion.json. Se consolidaron las referencias óptimas mediante reproducción del diario; los CSV y el paquete JSON se importaron y compararon automáticamente.

Comprobación adicional de memoria: `results/traveler/experiment_1796144664849560_2959136159/`, NN y 2-Opt, n=5, escenario two_opt_favorable, una repetición. Dos muestras completas válidas; ambas mediciones hijas reportaron pico RSS de 1142784 bytes. Las estimaciones auxiliares fueron 168 y 536 bytes, respectivamente, y la matriz 344 bytes. Son métricas distintas: el RSS incluye el estado base del proceso y se obtuvo en otra ejecución, fuera de los tiempos oficiales. Al no ejecutar exactos, el óptimo y sus gaps quedan nulos.

Existe una comprobación preliminar anterior en `experiment_1796143656025675_86670193`; para revisar la implementación final usar los directorios anteriores. Los archivos generados se conservan localmente y se ignoran en Git por defecto.

## 5. Ejecución y visualización

```bash
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
./backend/build/traveler_benchmark --help
./backend/build/traveler_benchmark --profile quick --output results/traveler
```

Para reproducir exactamente el plan de comprobación, usar las listas y valores de configuration.json, o el comando completo de traveler-benchmark.md. El CLI no necesita servidor ni navegador. Los comandos de Docker del entorno local están en ese documento.

Iniciar `./backend/build/proyecto_server --port 8080` en Linux y `npm --prefix frontend run dev` en otra terminal (npm.cmd en PowerShell). Abrir `/traveler` → Experimentación → importar results.json; también se admite raw_results.csv junto a configuration.json y metadata.json. El visor funciona sin backend para importación. Los filtros aíslan algoritmo, tamaño, distribución, semilla y escala. Los archivos originales pueden descargarse sin modificar.

## 6. Limitaciones y entorno

- No se ejecutaron Standard/Extended ni el estudio definitivo del informe, según el alcance solicitado. Los techos de 22/13/2000 ciudades no significan que todas esas ejecuciones hayan sido estresadas o que terminen dentro del presupuesto.
- Los presupuestos son cooperativos; finalización, exportación y planificación del sistema pueden extender el tiempo de pared. La memoria auxiliar estimada no es un límite global del proceso.
- RSS aislado está implementado/verificado en Linux; otras plataformas pueden devolver nulo. Las funciones matemáticas y la precisión de long double pueden variar; las matrices completas y metadatos permiten reproducción en el entorno documentado.
- El visor limita cada archivo a 50 MiB y cada importación a 100000 filas. Para entradas mayores, dividir el resultado. Un archivo externo arbitrario no certifica por sí solo su origen ni su costo matemático.
- El disco C: llegó a cero espacio libre e impidió el primer build instrumentado. Se retiraron únicamente objetos/artifactos de compilación de este trabajo y se usó almacenamiento temporal Linux; las verificaciones finales pasaron. Antes de experimentos grandes se necesita espacio suficiente para las matrices y diarios.
- npm ci inicialmente encontró esbuild bloqueado por Vite; se detuvieron los servidores de desarrollo de este repositorio y la reinstalación/build posterior pasó. Vite quedó nuevamente disponible en 127.0.0.1:5173.
- La compilación nativa de Windows del servidor POSIX no se intentó; se validó en Linux/Docker. No se cambió el servidor para sortear esa restricción.

No quedaron verificaciones funcionales requeridas bloqueadas en el entorno Linux/navegador disponible. La falta inicial de espacio y el bloqueo de esbuild fueron corregidos para completar las pruebas. No se generaron datos de rendimiento simulados ni un informe académico.

## 7. Alcance protegido

Se verificó por diff que no cambiaron el servidor HTTP compartido, las rutas de lobby/color, HomeLobbyPage, ColorPortalPage, LobbyCanvas, characterRenderer, portalRenderer, App ni index.css. Los cambios compartidos de CMake registran las nuevas unidades y la opción de sanitizadores. No hubo commits ni pushes.

## 8. Archivos creados (30)

- `backend/src/traveler/benchmark/benchmark_config.cpp`
- `backend/src/traveler/benchmark/benchmark_config.hpp`
- `backend/src/traveler/benchmark/benchmark_main.cpp`
- `backend/src/traveler/benchmark/benchmark_runner.cpp`
- `backend/src/traveler/benchmark/benchmark_runner.hpp`
- `backend/src/traveler/benchmark/csv_exporter.cpp`
- `backend/src/traveler/benchmark/csv_exporter.hpp`
- `backend/src/traveler/benchmark/experiment_generator.cpp`
- `backend/src/traveler/benchmark/experiment_generator.hpp`
- `backend/src/traveler/benchmark/memory_tracker.cpp`
- `backend/src/traveler/benchmark/memory_tracker.hpp`
- `backend/src/traveler/benchmark/statistics.cpp`
- `backend/src/traveler/benchmark/statistics.hpp`
- `backend/src/traveler/utils/city_index.hpp`
- `backend/src/traveler/utils/numeric.cpp`
- `backend/src/traveler/utils/numeric.hpp`
- `backend/src/traveler/utils/resources.cpp`
- `backend/src/traveler/utils/resources.hpp`
- `backend/tests/traveler/benchmark_tests.cpp`
- `docs/traveler-benchmark.md`
- `docs/traveler-complexity.md`
- `docs/traveler-experimental-methodology.md`
- `docs/traveler-numerical-policy.md`
- `docs/traveler-phase2-verification.md`
- `frontend/src/components/traveler/experiment/ExperimentCharts.tsx`
- `frontend/src/components/traveler/experiment/ExperimentLab.tsx`
- `frontend/src/components/traveler/experiment/importResults.ts`
- `frontend/src/components/traveler/formatNumber.ts`
- `frontend/tests/benchmark-import.test.mjs`
- `results/traveler/.gitignore`

## 9. Archivos modificados (22)

- `README.md`
- `backend/CMakeLists.txt`
- `backend/src/traveler/algorithms/brute_force.cpp`
- `backend/src/traveler/algorithms/common.hpp`
- `backend/src/traveler/algorithms/held_karp.cpp`
- `backend/src/traveler/algorithms/nearest_neighbor.cpp`
- `backend/src/traveler/algorithms/two_opt.cpp`
- `backend/src/traveler/models/tsp.hpp`
- `backend/src/traveler/services/json_api.cpp`
- `backend/src/traveler/services/tsp_service.cpp`
- `backend/src/traveler/utils/generator.cpp`
- `backend/src/traveler/utils/generator.hpp`
- `backend/src/traveler/utils/validator.cpp`
- `backend/src/traveler/utils/validator.hpp`
- `backend/tests/traveler/http_tests.cpp`
- `docs/traveler-api.md`
- `docs/traveler-architecture.md`
- `frontend/src/components/traveler/ComparisonTable.tsx`
- `frontend/src/components/traveler/ResultPanel.tsx`
- `frontend/src/components/traveler/traveler.css`
- `frontend/src/pages/TravelerPortalPage.tsx`
- `frontend/src/types/traveler.ts`
