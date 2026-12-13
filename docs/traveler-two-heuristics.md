# Comparación actual del TSP: dos heurísticas

El problema sigue siendo encontrar un ciclo de distancia mínima que visite cada ciudad exactamente una vez y regrese al origen. Los dos métodos activos buscan buenas soluciones, sin garantizar el óptimo global.

- **2-opt (referencia, predeterminado):** construye una ruta con vecino más cercano y mejora el ciclo invirtiendo segmentos para sustituir dos aristas. Usa primera mejora y repite hasta que no encuentra un intercambio que reduzca el costo o se agota el tiempo. El origen permanece fijo. Completar significa alcanzar un óptimo local respecto de los intercambios considerados, sujeto a la tolerancia numérica.
- **Kenny Recursive (propio):** selecciona recursivamente la ciudad no visitada más cercana. No realiza la mejora 2-opt.

Esta implementación de 2-opt tiene costo O(n² · P + n · V), donde P cuenta las pasadas de búsqueda y V los intercambios candidatos cuya mejora se verifica recalculando el ciclo completo. La cota conservadora es O(n³ · P), porque puede haber O(n²) verificaciones en una pasada. P no se supone constante; no se afirma una cota cuadrática total. Su memoria auxiliar es O(n), además de la matriz compartida O(n²). Kenny Recursive emplea tiempo O(n²) y espacio auxiliar O(n), incluida la pila recursiva.

REST y CLI admiten solamente `two_opt` y `kenny_recursive`. Ambos admiten 200 ciudades en la web y hasta 2000 en el perfil experimental del CLI. Se respetan los presupuestos de tiempo y memoria. Si 2-opt se interrumpe tras construir un ciclo completo, conserva el mejor ciclo válido encontrado con estado `timeout`, sin certificar óptimo.

La comparación muestra distancia, tiempo y memoria. `isOptimal` es falso para ambos; `optimalDistance` y el error porcentual al óptimo quedan sin valor cuando no existe un óptimo conocido. La menor distancia observada no se convierte en referencia exacta.

Las importaciones conservan los experimentos históricos, incluidos los de Held-Karp, con sus identificadores originales. No se reutilizan sus mediciones como resultados de 2-opt. Held-Karp queda como implementación interna de regresión para las pruebas existentes; no se ofrece en REST, CLI ni en la interfaz.

Referencia: [Universidad de Waterloo: heurísticas TSP y búsqueda 2-opt](https://www.math.uwaterloo.ca/tsp/app/diy.html).

Esta especificación sustituye las descripciones anteriores de la pareja Held-Karp/Kenny Recursive. Los informes y mediciones anteriores documentan la versión histórica.

La gráfica y la tabla de comparación muestran la diferencia porcentual respecto a la menor distancia válida encontrada en la misma comparación: `(distancia − mejor distancia) / mejor distancia × 100`. Incluyen ciclos completos conservados al interrumpir una ejecución, identificados como rutas parciales. Un 0 % indica equivalencia con la mejor distancia observada, sin certificar óptimo. Si la referencia vale cero y otra ruta tiene costo positivo, su porcentaje queda sin definir. Los campos de error al óptimo del API y los experimentos históricos conservan su significado original.
