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

## 2-Opt

Cada candidato suma las cuatro distancias promovidas a `long double` antes de operar. Se exige una mejora superior a la tolerancia relativa local. Se explora todo el vecindario y se aplica la mejor mejora; los empates conservan el primer candidato del orden determinista. Cada evaluación sigue siendo O(1).

Una vez elegido el movimiento, se conserva la ruta anterior, se invierte el segmento y se verifica el costo completo con sumas en `long double` y conversión final a `double`. Esta comprobación O(n) ocurre una vez por movimiento elegido, fuera del bucle de candidatos O(n²). El costo representado debe disminuir estrictamente. Si no disminuye, se revierte y termina con `numerical_guard`; ese movimiento no incrementa `swapsAccepted`, y `numericalRestorations` aumenta. Por tanto no pueden producirse ciclos de movimientos aceptados con el mismo costo representado.

El control final conserva la garantía de no empeorar NN. Si restaura la ruta inicial, deja `swapsAccepted=0`, registra la restauración y explica el motivo. Los intercambios evaluados y pasadas conservan el trabajo realmente realizado. `improvementAbsolute`, distancia final y ruta se corresponden con la solución retenida.

Terminaciones:

- `local_optimum`: no se detectaron mejoras en el vecindario 2-Opt **con esta política numérica**; no es un óptimo global.
- `iteration_limit`: se agotó el número de pasadas; no se afirma convergencia.
- `time_limit`: se agotó el presupuesto cooperativo; puede conservarse un incumbente válido.
- `numerical_guard`: se revirtió una actualización por falta de descenso del costo completo representado.

## Exactos y validación

Held-Karp y Brute Force mantienen comparaciones estrictas `<` para buscar el menor costo representado; no usan tolerancias para descartar soluciones. Los acumuladores DP/exhaustivos siguen siendo `double`, con la garantía de exactitud sujeta a esa representación. La reconstrucción y el validador suman con intermedios `long double`; la tolerancia con n aristas permite comprobar sus diferencias de redondeo sin un piso absoluto.

`city_index` construye una correspondencia ID→índice mediante `unordered_map`. Convertir y validar una ruta pasa de búsquedas repetidas O(n²) a O(n) esperado con O(n) memoria adicional. La validación externa ocurre después del cronómetro del algoritmo. La preparación de 2-Opt sí forma parte de su tiempo.

## Porcentajes y referencias

`percent(diferencia, referencia)` devuelve un opcional: si la referencia es cero y la diferencia también, devuelve 0; si la referencia es cero con diferencia positiva, devuelve ausencia. También rechaza valores no finitos y porcentajes que no caben en `double`. JSON usa `null` y CSV una celda vacía, nunca NaN/Infinity ni un cero sustituto.

Solo un exacto completo y válido puede establecer `optimalDistance`. Si dos resultados exactos de una misma instancia difieren fuera de la tolerancia con n aristas, la comparación web devuelve `experimentalInconsistency=true` y elimina la referencia. El benchmark registra evidencia con ambas rutas, conserva la matriz en `instances.json`, anula referencias y gaps y deja `is_optimal=false` en los resultados consolidados. El diario original conserva las observaciones sin alterar para auditar el desacuerdo.

La regresión `numerical_guard` combina aristas grandes no modificadas con una mejora local diminuta: el delta detecta descenso pero el costo completo convertido a double no cambia. Se comprueba la reversión explícita y la consistencia de las métricas.
