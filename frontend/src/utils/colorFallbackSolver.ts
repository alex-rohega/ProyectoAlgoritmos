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
    category: 'Static Heuristic',
    timeComplexity: 'O(V log V + E)',
    spaceComplexity: 'O(V + E)',
    description:
      'Sorts vertices once in descending order of degree, then assigns each color across as many uncolored non-adjacent vertices as possible.',
    pros: 'Very fast and deterministic; improves substantially over naive random greedy.',
    cons: 'Static degree order cannot adapt once colors are placed, so it is not guaranteed optimal.',
  },
  {
    id: 'dsatur',
    name: 'DSATUR',
    category: 'Dynamic Heuristic',
    timeComplexity: 'O(V^2)',
    spaceComplexity: 'O(V + E)',
    description:
      'Dynamically picks the uncolored vertex with the highest saturation degree (distinct neighbor colors), breaking ties by highest vertex degree.',
    pros: 'Widely regarded as the strongest general heuristic; exact on bipartite and many structured graphs.',
    cons: 'Scanning saturation degrees takes O(V^2) without a heap and is still not optimal on every graph.',
  },
  {
    id: 'backtracking',
    name: 'Backtracking (Exact)',
    category: 'Exact Optimal Search',
    timeComplexity: 'O(k^V)',
    spaceComplexity: 'O(V + E)',
    description:
      'Tests k = 1, 2, ... colors via depth-first search, backtracking on neighbor conflicts to guarantee the true chromatic number chi(G).',
    pros: 'Guaranteed to find the minimum possible number of colors chi(G).',
    cons: 'Exponential worst-case O(k^V) time; only practical on small graphs (capped at 18 vertices here).',
  },
];

const MAX_STEPS = 500;
const MAX_BACKTRACK_STATES = 150000;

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
      `Sorted ${nodeCount} ornaments by descending degree: [${order
        .map((u) => `${u}(d=${degrees[u]})`)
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
            `Color #${c} blocked on ornament ${u} by neighbor ${conflictNeighbor}.`,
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
            `Assigned Color #${c} to ornament ${u} (degree ${degrees[u]}).`,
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
        `Selected ornament ${chosen} (saturation=${sat[chosen]}, degree=${degrees[chosen]}).`,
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
            `Color #${candidate} on ornament ${chosen} conflicts with neighbor ${conflictNeighbor}.`,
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
            `Assigned lowest valid Color #${candidate} to ornament ${chosen}.`,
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
        `Trying exact coloring with k = ${k} color${k === 1 ? '' : 's'}.`,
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
            `[k=${k}] Trying Color #${c} on ornament ${u}.`,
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
              `[k=${k}] Color #${c} on ornament ${u} conflicts with neighbor ${conflictNeighbor}.`,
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
            `[k=${k}] Placed Color #${c} on ornament ${u}.`,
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
            `[k=${k}] Backtracking from ornament ${u} (unassigned Color #${c}).`,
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
    `${meta.name} finished using ${chromaticCount} festive color${chromaticCount === 1 ? '' : 's'}.`,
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
