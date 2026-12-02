# Metodología de experimentación TSP

Este documento especifica procedimientos y limitaciones de las herramientas. No es el informe académico ni presenta conclusiones generales de rendimiento.

## Diseño reproducible

Cada combinación de n, escenario, semilla y escala genera una sola instancia. Se guarda su matriz completa para reproducir exactamente la entrada, incluyendo matrices no métricas. La matriz compartida no se modifica al resolver. Los calentamientos no se exportan como mediciones. El origen se elige mediante `--start-index` y se guarda como ID; se admiten IDs no consecutivos.

Se ejecutan los cuatro enfoques originales secuencialmente. El orden rota determinísticamente con el número de repetición, incluidos calentamientos. Cada ejecución dispone de un presupuesto independiente, recortado cuando falta tiempo global; los registros conservan el presupuesto efectivo. Los tamaños 12–13 de fuerza bruta y 20–22 de DP son condicionales a recursos; todo tamaño superior a su techo se omite con motivo explícito. Heurísticas pueden llegar a 2000 ciudades en CLI. No se ejecuta Extended automáticamente.

## Escenarios implementados

| Escenario CLI | Construcción | Clasificación / objetivo |
| --- | --- | --- |
| uniform | Generador mt19937 uniforme existente | Euclidiano, comportamiento habitual |
| circular | Circunferencia con fase por semilla | Euclidiano, configuración geométrica favorable posible; no se declara mejor caso teórico |
| clusters | Tres grupos reproducibles | Euclidiano, efecto de decisiones locales |
| equal | Todas las aristas no diagonales valen 1 | Métrico; todas las rutas cuestan n, prueba de empates |
| adversarial | Cadena de aristas 1, otras aristas 2, cierre 0↔n−1 de costo min(100000,n²+10) | No métrico para n≥4; trampa para NN desde índice 0 |
| two_opt_favorable | Misma estructura, cierre min(100000,10n) | No métrico; permite reemplazar un cierre caro mediante intercambio |
| scaled | Matriz de adversarial multiplicada por cada factor | Escalas 1e-15,1e-12,1e-9,1e-6,1,1e6; invariancia relativa aproximada |

En las familias manuales, IDs `10+7i` hacen deterministas los empates y ejercitan la conversión de identificadores. Desde índice 0, NN sigue la cadena porque cada siguiente arista vale 1, y paga el cierre caro. Para n=8 la prueba exacta verifica una brecha mayor al doble y una mejora estricta 2-Opt. Las propiedades adversariales no se presuponen para todos los orígenes; se vuelven a medir con cada origen. Para n<4 no se afirma trampa ni mejora. Las semillas de familias manuales no cambian la matriz: repetir semillas allí no crea instancias estadísticamente independientes. La cota 100000 mantiene la mayor escala dentro del rango de distancias admitido.

La métrica de los escenarios euclidianos se refiere a la construcción matemática; hay redondeo de punto flotante en los valores almacenados. No se comprueba ni se presupone desigualdad triangular para matrices manuales adversariales. No se implementa un quinto algoritmo ni una cota MST en esta fase.

## Tiempo y muestras agrupadas

`steady_clock` mide únicamente el núcleo: asignaciones internas, cálculo, métricas y reconstrucción. Se excluyen generación, matriz, validación externa, JSON/HTTP, exportación y estadísticas. Se guarda resolución del reloj y precisión decimal. El tiempo combinado de 2-Opt incluye NN y optimización; ambos componentes se guardan por separado.

Por defecto cada fila es una ejecución (`internal_executions=1`, `measurement_kind=single`). `--batch-size B` registra una muestra como media de B cronómetros individuales del núcleo, no como un cronómetro externo que incluya validaciones. El conteo de operaciones corresponde a una ejecución representativa, no a la suma de B repeticiones deterministas. Si un grupo no termina, su estado deja de ser completed y no entra en estadísticas de finalización. Es una opción para promediar ruido de núcleos rápidos; no elimina el costo fijo de consultar el reloj. No mezclar grupos e individuales en una conclusión sin identificar el método. En la comprobación pequeña se usa B=1; su resolución observada se conserva en metadatos.

## Estadísticas y calidad

Se guardan todas las observaciones originales. Tiempo mínimo/máximo/media/mediana/desviación/p95 solo usan muestras completas y válidas. Timeouts son observaciones censuradas, no duraciones exactas de resolución; omitidos y errores no se rellenan con cero. La desviación estándar es muestral, denominador n−1, y queda vacía con una sola muestra. Mediana: valor central o media de los dos centrales. p95: rango más próximo, posición ceil(0.95 n) en orden ascendente.

`quality_results.csv` separa cada instancia; `summary_results.csv` combina tamaño/distribución/escala. Para distancia, gap y mejora agregados, primero se promedia por instancia y luego se promedian esas medias, evitando que más repeticiones den mayor peso a una instancia. Los estadísticos temporales agrupados sí describen el conjunto de muestras completadas; pueden mezclar variación del sistema y de las instancias. No interpretarlos automáticamente como variabilidad de repetición de una sola entrada. Las tasas de validez y optimalidad usan todas las muestras planificadas registradas como denominador, incluidos omitidos/timeouts.

Solo exactos completos válidos establecen el óptimo conocido. La función central de gaps normaliza a cero exacto costos equivalentes según la tolerancia relativa; una diferencia inferior significativa invalida la referencia. Para costos superiores calcula `(encontrada−óptima)/óptima*100` con intermedios long double. Sin exacto, el gap es desconocido. Óptimo cero y distancia cero dan 0%; un positivo frente a óptimo cero queda indefinido. Entradas negativas/no finitas se rechazan y magnitudes no representables se identifican explícitamente. JSON usa null y CSV vacío para ausencias.

Desacuerdos entre exactos y heurísticas significativamente mejores que el supuesto óptimo producen evidencia con costos/rutas originales y retiro de referencia para toda la instancia. Las estadísticas de calidad (distancia, gap y mejora) excluyen esa instancia; la tasa de optimalidad no afirma optimalidad para ella. Tiempos completos válidos siguen disponibles con la bandera de inconsistencia visible. La mejora 2-Opt usa su propia ruta NN inicial, que puede existir aun cuando NN no se seleccionó por separado. Los fixtures de regresión con inconsistencias deliberadas no son mediciones experimentales reales.

## Memoria y entorno

La estimación auxiliar se calcula a partir de elementos, reservas y cabeceras de los vectores usados. HK incluye las tablas y rutas; NN incluye el bitvector de visitas; 2-Opt incluye rutas inicial/anterior/actual y una estimación nominal del hash de IDs para libstdc++. Se excluyen bookkeeping del asignador, pila administrativa, HTTP, JSON y matriz. La matriz se registra por separado como doubles y cabeceras de vectores. No se llama a estas estimaciones medición real ni límite del proceso.

`memory_budget_bytes` conserva su límite independiente por matriz y auxiliar. El presupuesto opcional `total_memory_budget_bytes` limita su suma estimada (`estimated_total_memory_bytes`), contando una sola matriz compartida. Se verifican sumas/multiplicaciones y máscaras antes de asignaciones DP. Las omisiones por cualquiera de los límites usan `skipped/not_started`, motivo explícito y tiempo ausente. No entran en promedios de finalización. Timeouts usan `timeout/time_limit`; una ruta válida parcial no demuestra optimalidad. Una restauración numérica 2-Opt termina con `numerical_guard`, y no se presenta como convergencia local demostrada.

`--measure-memory` hace otra ejecución en un hijo Linux y obtiene su pico RSS mediante `wait4` y `ru_maxrss`, convertido de KiB a bytes. Ese pico pertenece al hijo individual, no al máximo histórico del benchmark principal. Incluye páginas heredadas, matriz, biblioteca, estado base y asignaciones del proceso: **no es memoria auxiliar exclusiva**. No se resta una base inventada. Si el hijo falla/no completa o la plataforma no dispone del mecanismo, queda nulo con explicación. Esta ejecución separada no modifica los tiempos oficiales. Véanse los manuales [wait4](https://man7.org/linux/man-pages/man2/wait4.2.html) y [getrusage](https://man7.org/linux/man-pages/man2/getrusage.2.html).

Los metadatos registran fecha UTC, compilador/versión, estándar, modo, arquitectura, sistema, modelo CPU y MemAvailable cuando se pueden leer. El límite de cgroup se registra separadamente si existe; /proc/meminfo puede describir el host. No inferir RAM disponible del contenedor a partir de la del host. Cerrar otras cargas y registrar entorno térmico/energía manualmente antes del estudio final; las pruebas funcionales no controlan esas variables.

## Sanitizadores

```bash
cmake -S backend -B /tmp/traveler-sanitized -DCMAKE_BUILD_TYPE=Debug \
  -DTRAVELER_ENABLE_SANITIZERS=ON -DCMAKE_CXX_FLAGS_DEBUG='-O1 -g1'
cmake --build /tmp/traveler-sanitized --parallel
ctest --test-dir /tmp/traveler-sanitized --output-on-failure
```

ASan y UBSan se habilitan con GCC/Clang mediante una opción explícita; no se usan para mediciones oficiales. La [documentación de instrumentación de GCC](https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html) describe estas comprobaciones. Los tamaños grandes no se prueban automáticamente bajo sanitizadores para evitar convertir CTest en un estudio extenso.
