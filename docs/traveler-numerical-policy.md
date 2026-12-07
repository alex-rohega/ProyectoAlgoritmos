# Política numérica de Traveler

## Problemas corregidos

La primera versión aplicaba un piso absoluto de 1e-12 a las mejoras 2-Opt y de 1e-9 a la validación de recorridos. Eso podía ocultar mejoras reales o aceptar errores relativos grandes al escalar matrices hacia cero. La utilidad compartida `utils/numeric` elimina esos pisos.

## Comparación sensible a la escala

Para comparar costos `a`, `b`, se usa `scale = max(abs(a), abs(b))` y:

```text
u = numeric_limits<double>::epsilon()
m = número de sumandos considerado + 2
gamma_m = m*u / (1 - m*u)
tolerancia = 8 * gamma_m * scale
```

Se acepta equivalencia si los valores son finitos y la diferencia absoluta no supera esa tolerancia. La igualdad exacta se acepta directamente. Con escala cero, la tolerancia es cero: cero y un positivo diminuto no son equivalentes. La validación pasa n como cantidad de aristas; los deltas de cuatro aristas usan 4. El factor 8 es un margen de ingeniería explícito sobre una cota relativa de acumulación, no una garantía de exactitud real de los datos originales. No hay una constante absoluta en unidades de distancia.

La definición de epsilon está en el [borrador público del estándar C++, numeric_limits](https://eel.is/c++draft/numeric.limits.members). El modelo relativo presupone operaciones normales representables; subnormales, underflow y diferencias inferiores a la precisión representable siguen siendo limitaciones. `long double` puede tener la misma precisión que `double` en otras plataformas; se registra el compilador y se prueban escalas 1e-15, 1e-12, 1e-9, 1e-6, 1 y 1e6. No se afirma estabilidad para cualquier rango imaginable.

## Exactos y validación

Held-Karp mantiene comparaciones estrictas `<` para buscar el menor costo representado; no usa tolerancias para descartar soluciones. Los acumuladores DP siguen siendo `double`, con la garantía de exactitud sujeta a esa representación. La reconstrucción y el validador suman con intermedios `long double`; la tolerancia con n aristas permite comprobar sus diferencias de redondeo sin un piso absoluto.

`city_index` construye una correspondencia ID→índice mediante `unordered_map`. Convertir y validar una ruta pasa de búsquedas repetidas O(n²) a O(n) esperado con O(n) memoria adicional. La validación externa ocurre después del cronómetro del algoritmo.

## Porcentajes y referencias

`calculate_optimality_gap(distancia, óptimo opcional, sumandos)` centraliza el gap en API y consolidación del benchmark (JSON, CSV y estadísticas). Primero rechaza costos negativos o no finitos. Sin referencia devuelve `unknown_optimum`; costos equivalentes según la política relativa devuelven **exactamente 0** (`equivalent`), incluido 0/0. Un costo significativamente inferior devuelve ausencia y `mathematical_inconsistency`, conservando los costos para investigación. Un positivo frente a óptimo cero devuelve `zero_reference`, sin porcentaje. En los demás casos calcula `(distancia−óptimo)/óptimo*100` con intermedios `long double`: `valid`, o `unrepresentable` si no cabe en double. No se aplica un truncamiento indiscriminado a cero. JSON usa `null` y CSV una celda vacía para ausencias.

`percent(diferencia, referencia)` se conserva para porcentajes genéricos, en la lectura de métricas históricas; no sustituye la validación específica de optimalidad.

Solo Held-Karp completo y válido puede establecer `optimalDistance`. Si dos exactos discrepan, o cualquier incumbente válido (incluida una heurística o un timeout) resulta significativamente más barato, se retira la referencia de toda la instancia. La API devuelve `experimentalInconsistency=true`, `referenceDistance` como evidencia y resultados con costos/rutas originales. El benchmark guarda `inconsistency_<instance_id>.json`, la matriz y el diario original; los consolidados anulan óptimo/gap, marcan `quality_valid=false`, conservan `reference_distance` y `reported_is_optimal`, y retiran la optimalidad. Distancia, gap y mejora de esa instancia se excluyen de estadísticas de calidad; sus tiempos completados siguen siendo observaciones temporales identificadas como inconsistentes.

La suite `traveler_stabilization` prueba equivalencia, cero, entradas inválidas, escalas desde 1e-300 hasta 1e6, discrepancias exactas y heurísticas, conservación de evidencia y exclusión de estadísticas. Son fixtures deliberados, separados de los benchmarks reales.
