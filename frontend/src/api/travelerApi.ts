import {
  Algorithm,
  AlgorithmId,
  Comparison,
  Generated,
  Generation,
  Instance,
  Limits,
  Result,
} from "../types/traveler";
import { PortalStatusResponse } from "../types/lobby";

async function request<T>(
  path: string,
  body?: unknown,
  timeoutMs = 5000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`/api/traveler/${path}`, {
      method: body === undefined ? "GET" : "POST",
      signal: controller.signal,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => {
      throw new Error(
        `El backend no devolvió JSON válido (HTTP ${response.status}). Comprueba el servidor C++.`,
      );
    });
    if (!response.ok) throw new Error(data.error ?? `HTTP ${response.status}`);
    return data as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw new Error(
        "La solicitud superó su tiempo de espera. Comprueba el backend C++.",
      );
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}
export const travelerApi = {
  status: () => request<PortalStatusResponse>("status"),
  algorithms: () => request<Algorithm[]>("algorithms"),
  generate: (parameters: Generation) =>
    request<Generated>("generate", parameters),
  solve: (instance: Instance, algorithm: AlgorithmId, limits: Limits) =>
    request<Result>(
      "solve",
      { ...instance, algorithm, limits },
      limits.timeBudgetMs + 10000,
    ),
  compare: (instance: Instance, algorithms: AlgorithmId[], limits: Limits) =>
    request<Comparison>(
      "compare",
      { ...instance, algorithms, limits },
      algorithms.length * limits.timeBudgetMs + 10000,
    ),
};
