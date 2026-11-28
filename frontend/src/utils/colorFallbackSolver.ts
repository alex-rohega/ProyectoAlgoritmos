import {
  AlgorithmId,
  AlgorithmMeta,
  ColoringResult,
  ColorStep,
  GraphEdge,
  StepAction,
} from '../types/coloring';

export const ALGORITHM_METADATA: AlgorithmMeta[] = [
  {
    id: 'welsh_powell',
    name: 'Welsh-Powell',
    category: 'Heurística Estática',
    timeComplexity: 'O(V log V + E)',
    spaceComplexity: 'O(V + E)',
    description:
      'Ordena los vértices una vez por grado descendente y asigna cada color a tantos vértices no adyacentes como sea posible.',
    pros: 'Muy rápido y determinista; mejora bastante frente al algoritmo voraz en orden aleatorio.',
    cons: 'El orden estático por grado no se adapta tras colocar colores, por lo que no garantiza óptimo.',
  },
  {
    id: 'dsatur',
    name: 'DSATUR',
    category: 'Heurística Dinámica',
    timeComplexity: 'O(V^2)',
    spaceComplexity: 'O(V + E)',
    description:
      'Selecciona dinámicamente el vértice sin color con mayor grado de saturación (colores distintos en vecinos), desempatando por mayor grado.',
    pros: 'Considerado la mejor heurística general; exacto en grafos bipartitos y muchos grafos estructurados.',
    cons: 'Buscar el máximo linealmente toma O(V^2) sin heap y aun así no garantiza óptimo en todos los grafos.',
  },
  {
    id: 'backtracking',
    name: 'Backtracking (Exacto)',
    category: 'Búsqueda Exacta Óptima',
    timeComplexity: 'O(k^V)',
    spaceComplexity: 'O(V + E)',
    description:
      'Prueba k = 1, 2, ... colores con búsqueda en profundidad y retroceso ante conflictos para garantizar el número cromático chi(G).',
    pros: 'Garantiza encontrar la cantidad mínima exacta de colores chi(G).',
    cons: 'Complejidad exponencial O(k^V) en el peor caso; práctico solo en grafos pequeños (límite 18 nodos).',
  },
  {
    id: 'alexgoritmo',
    name: 'Alexgoritmo',
    category: 'Cola de Prioridad',
    timeComplexity: 'O((V + E) log V)',
    spaceComplexity: 'O(V + E)',
    description:
      'Utiliza una cola de prioridad (max-heap) ordenada por (saturación, vecinos libres, grado) para extraer en O(log V) la esfera más restringida y actualizar vecinos.',
    pros: 'Reduce la selección dinámica de O(V^2) a O((V + E) log V) en grafos dispersos manteniendo excelente calidad de coloración.',
    cons: 'Usa actualización perezosa en el heap y, al ser heurístico, tampoco garantiza chi(G) en casos adversos.',
  },
];

const MAX_STEPS = 500;
const MAX_BACKTRACK_STATES = 150000;

interface PqItem {
  sat: number;
  uncoloredDeg: number;
  totalDeg: number;
  id: number;
}

function higherPriority(a: PqItem, b: PqItem): boolean {
  if (a.sat !== b.sat) return a.sat > b.sat;
  if (a.uncoloredDeg !== b.uncoloredDeg) return a.uncoloredDeg > b.uncoloredDeg;
  if (a.totalDeg !== b.totalDeg) return a.totalDeg > b.totalDeg;
  return a.id < b.id;
}

class MaxHeap {
  private heap: PqItem[] = [];

  push(item: PqItem) {
    this.heap.push(item);
    let idx = this.heap.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (higherPriority(this.heap[idx], this.heap[parent])) {
        [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  pop(): PqItem | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      let idx = 0;
      const n = this.heap.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = idx * 2 + 2;
        let best = idx;
        if (left < n && higherPriority(this.heap[left], this.heap[best])) best = left;
        if (right < n && higherPriority(this.heap[right], this.heap[best])) best = right;
        if (best === idx) break;
        [this.heap[idx], this.heap[best]] = [this.heap[best], this.heap[idx]];
        idx = best;
      }
    }
    return top;
  }

  get isEmpty(): boolean {
    return this.heap.length === 0;
  }
}

function buildAdj(nodeCount: number, edges: GraphEdge[]): number[][] {
  const adj: number[][] = Array.from({ length: nodeCount }, () => []);
  const seen = new Set<string>();
  for (const [u, v] of edges) {
    if (u === v || u < 0 || v < 0 || u >= nodeCount || v >= nodeCount) continue;
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    const key = `${a}-${b}`;
    if (!seen.has(key)) {
      seen.add(key);
      adj[a].push(b);
      adj[b].push(a);
    }
  }
  adj.forEach((list) => list.sort((x, y) => x - y));
  return adj;
}

function computeSat(adj: number[][], colors: number[]): number[] {
  return adj.map((neighbors) => {
    const distinct = new Set<number>();
    for (const v of neighbors) {
      if (colors[v] >= 0) distinct.add(colors[v]);
    }
    return distinct.size;
  });
}

function makeStep(
  steps: ColorStep[],
  adj: number[][],
  degrees: number[],
  order: number[],
  action: StepAction,
  node: number,
  candidateColor: number,
  conflictNode: number,
  colors: number[],
  message: string,
  counters: { totalOperations: number; stepsTruncated: boolean }
) {
  counters.totalOperations += 1;
  if (steps.length >= MAX_STEPS) {
    counters.stepsTruncated = true;
    return;
  }
  steps.push({
    stepIndex: steps.length,
    action,
    node,
    candidateColor,
    conflictNode,
    colors: [...colors],
    saturation: computeSat(adj, colors),
    degrees: [...degrees],
    order: [...order],
    message,
  });
}

export function solveLocally(
  algorithm: AlgorithmId,
  nodeCount: number,
  edges: GraphEdge[]
): ColoringResult {
  const t0 = performance.now();
  const adj = buildAdj(nodeCount, edges);
  const degrees = adj.map((n) => n.length);
  const steps: ColorStep[] = [];
  const counters = { totalOperations: 0, stepsTruncated: false };
  let conflictCount = 0;
  let backtrackCount = 0;
  let finalColors = Array(nodeCount).fill(-1);
  let isOptimalGuaranteed = false;

  if (algorithm === 'welsh_powell') {
    const order = Array.from({ length: nodeCount }, (_, i) => i).sort((a, b) =>
      degrees[b] !== degrees[a] ? degrees[b] - degrees[a] : a - b
    );
    const colors = Array(nodeCount).fill(-1);
    makeStep(
      steps,
      adj,
      degrees,
      order,
      'sort',
      -1,
      -1,
      -1,
      colors,
      `Se ordenaron ${nodeCount} esferas por grado descendente: [${order
        .map((u) => `${u}(g=${degrees[u]})`)
        .join(', ')}].`,
      counters
    );

    let colored = 0;
    let c = 0;
    while (colored < nodeCount) {
      for (const u of order) {
        if (colors[u] !== -1) continue;
        const conflictNeighbor = adj[u].find((v) => colors[v] === c) ?? -1;
        if (conflictNeighbor !== -1) {
          conflictCount += 1;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'conflict',
            u,
            c,
            conflictNeighbor,
            colors,
            `Color #${c} bloqueado en la esfera ${u} por su vecina ${conflictNeighbor}.`,
            counters
          );
        } else {
          colors[u] = c;
          colored += 1;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'assign',
            u,
            c,
            -1,
            colors,
            `Se asignó el Color #${c} a la esfera ${u} (grado ${degrees[u]}).`,
            counters
          );
        }
      }
      c += 1;
    }
    finalColors = colors;
  } else if (algorithm === 'dsatur') {
    const colors = Array(nodeCount).fill(-1);
    const order: number[] = [];

    for (let i = 0; i < nodeCount; i++) {
      const sat = computeSat(adj, colors);
      let chosen = -1;
      for (let u = 0; u < nodeCount; u++) {
        if (colors[u] !== -1) continue;
        if (
          chosen === -1 ||
          sat[u] > sat[chosen] ||
          (sat[u] === sat[chosen] && degrees[u] > degrees[chosen]) ||
          (sat[u] === sat[chosen] && degrees[u] === degrees[chosen] && u < chosen)
        ) {
          chosen = u;
        }
      }
      order.push(chosen);
      makeStep(
        steps,
        adj,
        degrees,
        order,
        'inspect',
        chosen,
        -1,
        -1,
        colors,
        `Esfera seleccionada ${chosen} (saturación=${sat[chosen]}, grado=${degrees[chosen]}).`,
        counters
      );

      let candidate = 0;
      while (true) {
        const conflictNeighbor = adj[chosen].find((v) => colors[v] === candidate) ?? -1;
        if (conflictNeighbor !== -1) {
          conflictCount += 1;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'conflict',
            chosen,
            candidate,
            conflictNeighbor,
            colors,
            `El Color #${candidate} en la esfera ${chosen} choca con la vecina ${conflictNeighbor}.`,
            counters
          );
          candidate += 1;
        } else {
          colors[chosen] = candidate;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'assign',
            chosen,
            candidate,
            -1,
            colors,
            `Se asignó el Color #${candidate} (menor disponible) a la esfera ${chosen}.`,
            counters
          );
          break;
        }
      }
    }
    finalColors = colors;
  } else if (algorithm === 'alexgoritmo') {
    const colors = Array(nodeCount).fill(-1);
    const uncoloredDeg = [...degrees];
    const sat = Array(nodeCount).fill(0);
    const neighborColors: Array<Set<number>> = Array.from(
      { length: nodeCount },
      () => new Set<number>()
    );
    const order: number[] = [];
    const pq = new MaxHeap();

    const initOrder = Array.from({ length: nodeCount }, (_, i) => i).sort((a, b) =>
      degrees[b] !== degrees[a] ? degrees[b] - degrees[a] : a - b
    );
    for (let u = 0; u < nodeCount; u++) {
      pq.push({ sat: 0, uncoloredDeg: uncoloredDeg[u], totalDeg: degrees[u], id: u });
    }

    makeStep(
      steps,
      adj,
      degrees,
      initOrder,
      'sort',
      -1,
      -1,
      -1,
      colors,
      `Cola de prioridad inicializada con ${nodeCount} esferas (clave: saturación, vecinos libres, grado). Tope inicial: esfera ${initOrder[0]} (g=${degrees[initOrder[0]]}).`,
      counters
    );

    let colored = 0;
    while (colored < nodeCount && !pq.isEmpty) {
      const top = pq.pop()!;
      const u = top.id;
      if (colors[u] !== -1) continue;
      if (top.sat !== sat[u] || top.uncoloredDeg !== uncoloredDeg[u]) continue;

      order.push(u);
      makeStep(
        steps,
        adj,
        degrees,
        order,
        'inspect',
        u,
        -1,
        -1,
        colors,
        `Extraída esfera ${u} de la cola de prioridad (sat=${sat[u]}, libres=${uncoloredDeg[u]}, grado=${degrees[u]}).`,
        counters
      );

      let candidate = 0;
      while (true) {
        const conflictNeighbor = adj[u].find((v) => colors[v] === candidate) ?? -1;
        if (conflictNeighbor !== -1) {
          conflictCount += 1;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'conflict',
            u,
            candidate,
            conflictNeighbor,
            colors,
            `Color #${candidate} en la esfera ${u} choca con la vecina ${conflictNeighbor}.`,
            counters
          );
          candidate += 1;
        } else {
          colors[u] = candidate;
          colored += 1;
          let reprioritized = 0;
          for (const v of adj[u]) {
            if (colors[v] === -1) {
              uncoloredDeg[v] -= 1;
              if (!neighborColors[v].has(candidate)) {
                neighborColors[v].add(candidate);
                sat[v] = neighborColors[v].size;
              }
              pq.push({
                sat: sat[v],
                uncoloredDeg: uncoloredDeg[v],
                totalDeg: degrees[v],
                id: v,
              });
              reprioritized += 1;
            }
          }
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'assign',
            u,
            candidate,
            -1,
            colors,
            `Asignado Color #${candidate} a la esfera ${u}; ${reprioritized} ${
              reprioritized === 1 ? 'vecina re-priorizada' : 'vecinas re-priorizadas'
            } en el heap.`,
            counters
          );
          break;
        }
      }
    }
    finalColors = colors;
  } else {
    const order = Array.from({ length: nodeCount }, (_, i) => i).sort((a, b) =>
      degrees[b] !== degrees[a] ? degrees[b] - degrees[a] : a - b
    );
    isOptimalGuaranteed = true;
    let states = 0;
    let aborted = false;

    for (let k = 1; k <= nodeCount; k++) {
      const colors = Array(nodeCount).fill(-1);
      makeStep(
        steps,
        adj,
        degrees,
        order,
        'new_k',
        -1,
        k,
        -1,
        colors,
        `Probando coloración exacta con k = ${k} ${k === 1 ? 'color' : 'colores'}.`,
        counters
      );

      const dfs = (idx: number): boolean => {
        if (idx === nodeCount) return true;
        if (states >= MAX_BACKTRACK_STATES) {
          aborted = true;
          return false;
        }
        const u = order[idx];
        const maxC = idx === 0 ? 0 : k - 1;
        for (let c = 0; c <= maxC; c++) {
          states += 1;
          if (states > MAX_BACKTRACK_STATES) {
            aborted = true;
            return false;
          }
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'try_color',
            u,
            c,
            -1,
            colors,
            `[k=${k}] Probando Color #${c} en la esfera ${u}.`,
            counters
          );
          const conflictNeighbor = adj[u].find((v) => colors[v] === c) ?? -1;
          if (conflictNeighbor !== -1) {
            conflictCount += 1;
            makeStep(
              steps,
              adj,
              degrees,
              order,
              'conflict',
              u,
              c,
              conflictNeighbor,
              colors,
              `[k=${k}] El Color #${c} en la esfera ${u} choca con la vecina ${conflictNeighbor}.`,
              counters
            );
            continue;
          }
          colors[u] = c;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'assign',
            u,
            c,
            -1,
            colors,
            `[k=${k}] Color #${c} colocado en la esfera ${u}.`,
            counters
          );
          if (dfs(idx + 1)) return true;
          if (aborted) return false;
          colors[u] = -1;
          backtrackCount += 1;
          makeStep(
            steps,
            adj,
            degrees,
            order,
            'backtrack',
            u,
            c,
            -1,
            colors,
            `[k=${k}] Retrocediendo desde la esfera ${u} (se quita Color #${c}).`,
            counters
          );
        }
        return false;
      };

      if (dfs(0)) {
        finalColors = colors;
        break;
      }
      if (aborted) break;
    }

    if (aborted || finalColors.some((c) => c < 0)) {
      const fb = solveLocally('dsatur', nodeCount, edges);
      finalColors = fb.finalColors;
      isOptimalGuaranteed = false;
    }
  }

  const chromaticCount = Math.max(0, ...finalColors) + 1;
  const meta = ALGORITHM_METADATA.find((m) => m.id === algorithm)!;
  makeStep(
    steps,
    adj,
    degrees,
    steps[steps.length - 1]?.order ?? [],
    'complete',
    -1,
    -1,
    -1,
    finalColors,
    `${meta.name} terminó usando ${chromaticCount} ${
      chromaticCount === 1 ? 'color navideño' : 'colores navideños'
    }.`,
    counters
  );

  const elapsedMicros = Math.max(1, Math.round((performance.now() - t0) * 1000));

  return {
    algorithm,
    name: meta.name,
    category: meta.category,
    timeComplexity: meta.timeComplexity,
    spaceComplexity: meta.spaceComplexity,
    summary: meta.description,
    chromaticCount,
    isOptimalGuaranteed,
    totalOperations: counters.totalOperations,
    conflictCount,
    backtrackCount,
    elapsedMicros,
    stepsTruncated: counters.stepsTruncated,
    finalColors,
    steps,
  };
}
