# Complejidad del código implementado

Las expresiones siguientes describen búsquedas que completan su trabajo, no ejecuciones truncadas por presupuesto. Excluyen la matriz compartida Θ(n²) y validación externa. Un mínimo/máximo de tiempo observado no constituye un mejor/peor caso teórico.

| Algoritmo | Mejor caso temporal | Peor caso / general | Espacio auxiliar |
| --- | --- | --- | --- |
| Brute Force sin podas | Θ(n!) | Θ(n!) | Θ(n) |
| Held-Karp | Θ(n² 2ⁿ) | Θ(n² 2ⁿ) | Θ(n 2ⁿ) |
| Nearest Neighbor | Θ(n²) | Θ(n²) | Θ(n) |
| NN + 2-Opt | Θ(n²) | O((k+1)n²) | O(n) |

## Justificación sobre los bucles

Fuerza bruta fija el origen, enumera las (n−1)! permutaciones con `next_permutation` y calcula n aristas por tour. No poda ni aprovecha simetría para omitir rutas. Una matriz favorable no reduce las permutaciones necesarias para certificar optimalidad. Se registra el total teórico mediante uint64: el máximo experimental 12! cabe sin desbordamiento.

Held-Karp excluye el origen de la máscara. Con m=n−1, reserva `m*2^m` posiciones, visita `m*2^(m−1)` estados válidos y considera predecesores en los subconjuntos anteriores. Los ciclos anidados y la suma de transiciones producen Θ(m² 2^m). La reconstrucción es O(n) y no cambia esa cota. Los pesos no hacen que se omitan estados; mejor y peor caso asintóticos coinciden en la búsqueda completa. Es la recurrencia de programación dinámica de [Held y Karp](https://research.ibm.com/publications/a-dynamic-programming-approach-to-sequencing-problems), aplicada aquí con tablas planas.

NN evalúa exactamente (n−1)+(n−2)+…+1 candidatos no visitados, independientemente de su calidad final. Las comprobaciones del vector de visitados y el bucle exterior también dan Θ(n²). Encontrar por casualidad un óptimo no reduce esa complejidad.

2-Opt empieza con NN Θ(n²), explora pares de aristas no adyacentes y evalúa cada delta con cuatro distancias O(1). Una pasada completa inspecciona Θ(n²) pares, incluso cuando no hay mejora. Después de elegir un movimiento se copia/invierte/verifica O(n) una sola vez; no se hace una suma O(n) por candidato. Si k es el número de pasadas exploradas (incluida la última sin mejora), el enfoque completo es O((k+1)n²). Con un máximo de pasadas fijado como constante, la versión limitada es O(n²) respecto a n, pero eso no describe 2-Opt sin límite ni garantiza convergencia global.

Las mejoras de IDs reducen validación, suma de rutas y preparación de 2-Opt a O(n) **esperado** mediante hash, con O(n) almacenamiento; `unordered_map` no garantiza O(1) en el peor caso de colisiones. No introduce mapas ni búsquedas por ID dentro de la evaluación de candidatos: allí se usan índices ya preparados. Los cuatro órdenes principales de complejidad no cambian.

## Representación y gráficas

Los contadores no son operaciones equivalentes: estados DP, transiciones DP, permutaciones, candidatos NN e intercambios 2-Opt tienen unidades diferentes. El CSV los mantiene en columnas distintas y el visor permite seleccionar su unidad.

Para comparar crecimiento con tiempo se normaliza una función teórica al primer punto positivo de cada serie. Se usa aritmética logarítmica para n! y n²2ⁿ; no se calcula un factorial entero de n=2000 ni se produce infinito en JSON. Para 2-Opt se incluyen las pasadas observadas. Una curva normalizada es una referencia de forma, no una medición ni una predicción calibrada del tiempo.

El TSP de optimización es NP-hard y su versión de decisión es NP-completa. Este proyecto no aporta un algoritmo polinómico exacto general ni una resolución de P=NP. NN y 2-Opt son heurísticas que producen soluciones aproximadas en sentido práctico; no se declara una razón constante general de aproximación para cualquier matriz simétrica.

Referencias primarias adicionales: [Croes, A Method for Solving Traveling-Salesman Problems (1958)](https://pubsonline.informs.org/doi/10.1287/opre.6.6.791), y [Karp, Reducibility among Combinatorial Problems (1972)](https://doi.org/10.1007/978-1-4684-2001-2_9). La reducción desde ciclo hamiltoniano puede verse directamente asignando costo 1 a aristas presentes y 2 a ausentes en un grafo completo: existe un tour de costo ≤n si y solo si existe un ciclo hamiltoniano. Verificar un certificado de tour con costos racionales codificados requiere tiempo polinómico. Las cotas específicas de nuestros bucles se derivan arriba; no se atribuyen sus constantes o mediciones a esas publicaciones.
