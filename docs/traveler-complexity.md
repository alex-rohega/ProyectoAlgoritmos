> Actualización: la pareja activa es **2-opt y Kenny Recursive**, ambos heurísticos. Las referencias a Held-Karp de este documento corresponden a la versión anterior. Consulta la [especificación vigente](traveler-two-heuristics.md).

# Complejidad de los dos algoritmos actuales

Este documento describe el código conservado, no el informe académico definitivo ni una conclusión de rendimiento. Las cotas corresponden a ejecuciones completas; un timeout no constituye un mejor caso teórico.

| Algoritmo | Mejor caso temporal | Peor caso temporal | Espacio auxiliar |
| --- | --- | --- | --- |
| Held-Karp | Θ(n² · 2ⁿ) | Θ(n² · 2ⁿ) | Θ(n · 2ⁿ) |
| Kenny Recursive | Θ(n²) | Θ(n²) | Θ(n) |

La matriz compartida requiere Θ(n²) y se contabiliza por separado. No se incluye en memoria auxiliar ni se duplica al comparar algoritmos. El RSS del proceso es una medición diferente, que incluye la matriz y el estado base.

## Held-Karp

Se seleccionó como referencia exacta reconocida por su programación dinámica mediante subconjuntos y su mejor crecimiento asintótico frente a enumerar todos los recorridos. Eso no significa que sea universalmente el algoritmo más rápido para TSP ni que sea práctico para cualquier tamaño. La publicación primaria de [Held y Karp, A dynamic programming approach to sequencing problems](https://research.ibm.com/publications/a-dynamic-programming-approach-to-sequencing-problems) presenta este enfoque de programación dinámica.

El código excluye el origen de la máscara. Con m=n−1 reserva m·2ᵐ posiciones, visita m·2ᵐ⁻¹ estados válidos y examina predecesores en los subconjuntos anteriores. La suma de transiciones da Θ(m²·2ᵐ), equivalente a Θ(n²·2ⁿ). Los pesos no podan estados: mejor y peor caso coinciden para ejecuciones completas. Las tablas de costos y predecesores requieren Θ(n·2ⁿ); reconstruir O(n) no cambia esas cotas. La garantía de óptimo se aplica cuando completa y valida correctamente, sujeta a la representación de punto flotante existente.

## Kenny Recursive

Es nuestra implementación recursiva de una estrategia voraz conocida: elegir únicamente el vecino no visitado más cercano. No se afirma una novedad matemática. No depende de una implementación iterativa retirada ni explora alternativas.

Cada nivel recursivo recorre n posiciones para comprobar visitas y elegir el siguiente índice; hay n niveles. La validación inicial de dimensiones, pesos e IDs también recorre Θ(n²). Por eso mejor y peor caso completos son Θ(n²), incluso si encuentra por casualidad una ruta óptima. Visitas, ruta, salida y pila requieren Θ(n); la profundidad recursiva es Θ(n). Se conserva el desempate por índice y la acumulación double originales.

Kenny nunca garantiza el óptimo global. Si completa Held-Karp, el error usa ((Kenny−Held-Karp)/Held-Karp)·100 con la política numérica común. Igualar su distancia significa alcanzar el óptimo en esa instancia particular. Si Held-Karp se omite o no completa, óptimo y error permanecen desconocidos; Kenny puede ejecutarse dentro de sus propios límites.

## Mediciones e interpretación

Los estados/transiciones DP y los candidatos recursivos tienen unidades diferentes. Las gráficas permiten elegir unidades y conservan valores ausentes. Las curvas teóricas se normalizan al primer tiempo positivo: son referencias de crecimiento, no tiempos reales ni predicciones. Los límites siguen en 18/22 ciudades para Held-Karp y 200/2000 para Kenny (web/CLI experimental), con los mismos presupuestos temporales y de memoria.

Los CSV/JSON anteriores se conservan. El importador reconoce los identificadores retirados únicamente como datos históricos y muestra inicialmente los dos algoritmos actuales. Las verificaciones antiguas describen su versión original; no son el catálogo vigente.
