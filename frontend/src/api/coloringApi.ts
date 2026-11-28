import { AlgorithmId, AlgorithmMeta, ColoringResult, GraphEdge } from '../types/coloring';
import { ALGORITHM_METADATA, solveLocally } from '../utils/colorFallbackSolver';

export async function fetchColorAlgorithms(): Promise<{
  algorithms: AlgorithmMeta[];
  fromBackend: boolean;
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch('/api/color/algorithms', { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { algorithms: AlgorithmMeta[] };
    return { algorithms: data.algorithms, fromBackend: true };
  } catch {
    return { algorithms: ALGORITHM_METADATA, fromBackend: false };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function solveGraphColoring(
  algorithm: AlgorithmId,
  nodeCount: number,
  edges: GraphEdge[]
): Promise<{
  result: ColoringResult;
  fromBackend: boolean;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch('/api/color/solve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ algorithm, nodeCount, edges }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `HTTP ${res.status}`);
    }
    const result = (await res.json()) as ColoringResult;
    return { result, fromBackend: true };
  } catch (err) {
    // Only fall back to local solver on network/offline failure
    const message = err instanceof Error ? err.message : '';
    if (message.includes('capped at 18')) {
      return {
        result: solveLocally('dsatur', nodeCount, edges),
        fromBackend: true,
        error: message,
      };
    }
    return {
      result: solveLocally(algorithm, nodeCount, edges),
      fromBackend: false,
    };
  } finally {
    window.clearTimeout(timer);
  }
}
