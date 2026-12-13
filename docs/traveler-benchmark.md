> Actualización: la pareja activa es **2-opt y Kenny Recursive**, ambos heurísticos. Las referencias a Held-Karp de este documento corresponden a la versión anterior. Consulta la [especificación vigente](traveler-two-heuristics.md).

# Laboratorio experimental C++

`traveler_benchmark` enlaza `traveler_core` directamente. No necesita servidor, frontend, navegador, Internet ni base de datos. Solo ejecuta Held-Karp y Kenny Recursive; Held-Karp sigue siendo el predeterminado y la referencia exacta. El código de configuración, escenarios, medición, memoria, estadísticas y exportación está en `backend/src/traveler/benchmark` y no se enlaza al servidor.

## Perfiles separados

| Recurso | Web | Experimental (solo CLI) |
| --- | ---: | ---: |
| Held-Karp | 18 ciudades | 22 ciudades |
| Kenny Recursive / matriz | 200 ciudades | 2000 ciudades |
| Tiempo por ejecución interna | ≤5000 ms | ≤30000 ms |
| Presupuesto de memoria configurado | ≤64 MiB | ≤512 MiB |

Son techos, no promesas de finalización. La API no acepta `profile: experimental`, ni límites superiores, ni genera más de 200 ciudades. El perfil es una enumeración C++ que solo el CLI configura para uso experimental. Los algoritmos son compartidos, sin duplicación.

Antes de generar se estima la matriz; antes de DP se comprueban bits, multiplicaciones, sumas, subconjuntos, estados y bytes. El presupuesto de matriz y el auxiliar se comprueban por separado frente al límite configurado; no se promete que sea un límite de RSS del proceso completo. La tabla de costos usa double y los predecesores int8. Con n=22 hay `2^21*21` entradas: 352321536 bytes DP y 44040192 bytes de predecesores, más rutas/contenedores. Estos son tamaños calculados, no memoria medida.

Fase 2.1 conserva ese presupuesto por componente (`--memory-mib`, `memory_budget_bytes`) y añade `--total-memory-mib`, opcional, con el mismo techo del perfil. Su campo `total_memory_budget_bytes` limita de forma independiente `estimated_total_memory_bytes = input_matrix_memory_bytes + estimated_auxiliary_memory_bytes`. `matrix_memory_bytes` sigue disponible como alias de la entrada. La matriz compartida se cuenta una vez. No se aumenta ningún techo web. Una ejecución puede estar dentro del máximo de ciudades y omitirse por memoria.

## Comandos

En Linux, desde la raíz:

```bash
cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release
cmake --build backend/build --parallel
ctest --test-dir backend/build --output-on-failure
./backend/build/traveler_benchmark --help
./backend/build/traveler_benchmark \
  --algorithms held_karp,kenny_recursive \
  --sizes 5,8,10 --distributions uniform,circular,clusters \
  --seeds 42,43 --repetitions 3 --warmup 1 \
  --timeout-ms 5000 --output results/traveler
```

Presets: `--profile quick` usa el plan pequeño anterior; `standard` usa tamaños 5,8,10,11,12,15,18,50,100,200, cinco semillas, diez repeticiones y dos calentamientos; `extended` añade 20,22,500,1000,2000, diez semillas y veinte repeticiones. Standard/Extended incluyen los siete escenarios y las seis escalas del escenario scaled. **Extended no se ejecuta al compilar ni en CTest.** Los argumentos explícitos reemplazan las listas y parámetros del preset.

Otras opciones: `--execution-profile web|experimental`, `--total-budget-ms`, `--memory-mib`, `--start-index`, `--batch-size`, `--measure-memory`. Límites de planificación: hasta 1000 repeticiones, 100 calentamientos, 100 ejecuciones internas por muestra y dos millones de ejecuciones internas en el plan conservador estimado. Dividir estudios mayores. Las listas vacías, duplicadas, desconocidas y números fuera de rango se rechazan.

Para tamaños fuera del límite de un algoritmo, se guarda `skipped` y su motivo, incluso si otros algoritmos sí ejecutan esa instancia. Los presupuestos globales agotados generan registros omitidos; la generación no se inicia cuando ya no queda presupuesto. La finalización y exportación pueden extender el tiempo de pared por encima del presupuesto cooperativo de trabajo. No se ejecutan algoritmos paralelamente.

Las omisiones usan `termination=not_started`, `started=false`, `internal_executions=0` y tiempo nulo (CSV vacío). `reason_code` identifica ciudad, matriz, auxiliar, total o `experiment_budget`. Los timeouts usan `time_limit`, sin optimalidad; un incumbente válido se conserva. Solo muestras completas válidas forman los estadísticos de tiempo. No se sustituye ausencia por cero.

En el equipo de desarrollo también está disponible la imagen local de herramientas `codex-traveler-checks:local`. Desde PowerShell:

```powershell
docker run --rm --entrypoint sh -v "${PWD}:/workspace" -w /workspace codex-traveler-checks:local -c 'cmake -S backend -B backend/build -DCMAKE_BUILD_TYPE=Release && cmake --build backend/build --parallel && ctest --test-dir backend/build --output-on-failure'
docker run --rm --entrypoint ./backend/build/traveler_benchmark -v "${PWD}:/workspace" -w /workspace codex-traveler-checks:local --profile quick --output results/traveler
```

La imagen es local, no publicada ni una dependencia del repositorio. Fuera de este equipo, instalar CMake y un compilador C++17 en Linux/WSL. Una caché CMake creada bajo `/workspace` no debe reutilizarse desde `/mnt/c/...`: usar otro directorio, por ejemplo `/tmp/traveler-build`. Los binarios Alpine/musl no son intercambiables directamente con Ubuntu/glibc.

## Archivos por experimento

Cada ejecución crea `results/traveler/experiment_<microsegundos>_<nonce>/`, sin sobrescribir otra. Ese directorio se ignora en Git por defecto; no se realizan commits ni pushes.

- `raw_results.csv`: una fila por muestra registrada, incluyendo omitidos, errores y timeouts. Ruta como array JSON escapado correctamente en CSV. Los campos no aplicables quedan vacíos.
- `summary_results.csv`: agrupación por algoritmo, n, distribución y escala; conteos, estadísticas temporales, calidad equilibrada por instancia y tasas de validez/optimalidad.
- `quality_results.csv`: estadísticos por instancia y algoritmo, para separar repetibilidad de variabilidad entre instancias.
- `memory_results.csv`: auxiliar estimada, matriz, pico RSS opcional y estado de esa medición separada.
- `complexity_results.csv`: estados/transiciones DP, candidatos recursivos, n² y log(n²·2ⁿ). La referencia exponencial se guarda logarítmicamente para evitar overflow.
- `instances.json`: ciudades, matriz completa, origen, escenario, escala, semilla y clasificación métrica. Si no se pudo generar por presupuesto, lo indica y conserva parámetros para reconstrucción.
- `configuration.json`, `metadata.json`: configuración completa y entorno observado, sin inventar información ausente.
- `experiment.log`: progreso, calentamientos, estados, motivos e inconsistencias.
- `results.json`: paquete `schemaVersion:1` con configuración, metadatos, todas las filas consolidadas y resumen, para la web.
- `raw_results.jsonl` e `instances.jsonl`: diarios incrementales, vaciados después de cada entrada; permiten recuperar lo ya registrado si se interrumpe el proceso. `completion.json` aparece al finalizar correctamente; `summary.json` facilita inspección automática.

Durante la ejecución, los CSV/JSONL guardan cada muestra inmediatamente. Al finalizar se reproduce el diario para propagar referencias óptimas encontradas después de muestras heurísticas y generar los resúmenes. Antes de completar esa consolidación algunos gaps pueden estar vacíos. Una interrupción abrupta puede dejar la última línea incompleta; preservar las líneas previas válidas. No se declara completado un experimento sin `completion.json`. Una inconsistencia produce además un archivo `inconsistency_<instance_id>.json`.

Los números usan punto decimal; la serialización JSON conserva la precisión necesaria para reconstruir los doubles. El escape CSV admite comillas, comas y saltos de línea. No hay un registro de memoria inventada: las estimaciones se identifican como tales y el RSS no solicitado/no disponible es nulo.

`optimality_gap_status/reason` provienen del módulo numérico compartido: equivalencias dan cero exacto; diferencias inferiores significativas invalidan la referencia. La consolidación revisa exactos e incumbentes heurísticos de todas las repeticiones y conserva evidencia original. Una inconsistencia anula óptimo/gap, marca `quality_valid=false` y excluye distancia, gap y mejora de los agregados de calidad; `inconsistent_results` hace visible el conteo. Los tiempos se conservan para muestras completas válidas.

## Visualización

```bash
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend run dev
node --test frontend/tests/benchmark-import.test.mjs
```

En `/traveler`, abrir **Experimentación** e importar `results.json`, o `raw_results.csv` junto con `configuration.json` y `metadata.json`. La importación funciona sin backend y no sube archivos a ningún servicio. Se validan esquema, tipos, rutas declaradas válidas, estados, referencias y límites de 50 MiB por archivo / 100000 filas. Para archivos mayores, dividir las entradas. No se afirma que importar un CSV pruebe matemáticamente su procedencia o su costo: la validación numérica de la matriz se hizo en C++ y el visor comprueba estructura/coherencia.

Hay filtros de algoritmo, tamaño, distribución, semilla y escala. Las gráficas muestran tiempos reales; gaps conocidos; memoria estimada o RSS medido por separado; conteos con su unidad; y curvas teóricas normalizadas. Por defecto hay solo dos series, conservando sus colores. Los archivos históricos se identifican y se conservan íntegros; al habilitar sus algoritmos retirados se pueden revisar también las gráficas antiguas aplicables. Las curvas discontinuas no son tiempos reales ni predicciones. Los originales se descargan sin cambios. Los ceros no se dibujan en escala logarítmica y se avisa de ello; valores desconocidos no se convierten en cero.

El selector de memoria separa matriz, auxiliar, total estimado y RSS. El importador conserva archivos anteriores: normaliza omisiones antiguas `skipped/finished` a `not_started` y tiempos a nulo, guardando los valores reportados; gaps negativos antiguos se conservan como evidencia pero quedan excluidos de calidad hasta revalidarlos con C++. Los archivos nuevos que afirman un gap válido negativo se rechazan. Se validan alias/suma de memoria y presupuestos combinados de ejecuciones iniciadas.

La suite adicional `traveler_stabilization` cubre gaps, memoria, estados y exportaciones. Su modo `--verify <directorios...> --report <archivo.json>` reconstruye recorridos desde matrices e IDs exportados, comprueba exactos, no empeoramiento histórico de 2-Opt (solo lectura de archivos antiguos), gaps negativos, memoria, estados, coincidencia CSV/JSON y medias/medianas temporales sin invocar el solver, validador de rutas ni estadísticas de producción. La evidencia de esta fase está en `traveler-final-validation.md`.
