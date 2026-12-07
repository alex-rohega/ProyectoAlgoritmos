export type AlgorithmId =
  "held_karp" | "brute_force" | "nearest_neighbor" | "two_opt" | "kenny_recursive";
export type InputMode = "coordinates" | "matrix";
export interface City {
  id: number;
  name: string;
  x: number;
  y: number;
}
export interface Algorithm {
  id: AlgorithmId;
  name: string;
  description: string;
  category: "exact" | "heuristic";
  author?: string;
  label?: string;
  timeComplexity: string;
  spaceComplexity: string;
  optimalityGuarantee: string;
  maxCities: number;
}
export interface Instance {
  cities: City[];
  distances: number[][];
  startCityId: number;
  inputMode: InputMode;
}
export interface Limits {
  timeBudgetMs: number;
  maxPasses: number;
}
export interface Result {
  algorithm: AlgorithmId;
  status: "completed" | "timeout" | "skipped" | "error";
  completed: boolean;
  reason: string;
  termination: string;
  cityCount: number;
  route: number[];
  totalDistance: number | null;
  executionTimeMs: number | null;
  started?: boolean;
  reasonCode?: string;
  inputMatrixMemoryBytes?: number | null;
  estimatedAuxiliaryMemoryBytes?: number | null;
  estimatedTotalMemoryBytes?: number | null;
  memoryBudgetBytes?: number | null;
  totalMemoryBudgetBytes?: number | null;
  isOptimal: boolean;
  isValid: boolean;
  metrics: Record<string, number | null>;
  errorPercent?: number | null;
  errorPercentReason?: string;
}
export interface Comparison {
  results: Result[];
  fastestAlgorithm: AlgorithmId | null;
  bestAlgorithm: AlgorithmId | null;
  optimalDistance: number | null;
  twoOptImprovementPercent: number | null;
  experimentalInconsistency?: boolean;
}
export interface Generation {
  cityCount: number;
  seed: number;
  distribution: "uniform" | "circular" | "clusters";
  coordinateMin: number;
  coordinateMax: number;
}
export interface Generated {
  cities: City[];
  distances: number[][];
  parameters: Generation;
}
