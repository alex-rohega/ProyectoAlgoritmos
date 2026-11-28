export type AlgorithmId =
  | 'welsh_powell'
  | 'dsatur'
  | 'backtracking'
  | 'alexgoritmo';

export interface AlgorithmMeta {
  id: AlgorithmId;
  name: string;
  category: string;
  timeComplexity: string;
  spaceComplexity: string;
  description: string;
  pros: string;
  cons: string;
}

export interface GraphNode {
  id: number;
  x: number;
  y: number;
  label: string;
}

export type GraphEdge = [number, number];

export interface GraphPreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type StepAction =
  | 'sort'
  | 'inspect'
  | 'try_color'
  | 'assign'
  | 'conflict'
  | 'backtrack'
  | 'new_k'
  | 'complete';

export interface ColorStep {
  stepIndex: number;
  action: StepAction;
  node: number;
  candidateColor: number;
  conflictNode: number;
  colors: number[];
  saturation: number[];
  degrees: number[];
  order: number[];
  message: string;
}

export interface ColoringResult {
  algorithm: AlgorithmId;
  name: string;
  category: string;
  timeComplexity: string;
  spaceComplexity: string;
  summary: string;
  chromaticCount: number;
  isOptimalGuaranteed: boolean;
  totalOperations: number;
  conflictCount: number;
  backtrackCount: number;
  elapsedMicros: number;
  stepsTruncated: boolean;
  finalColors: number[];
  steps: ColorStep[];
}

export interface ComparisonEntry {
  algorithm: AlgorithmId;
  name: string;
  timeComplexity: string;
  chromaticCount: number;
  totalOperations: number;
  conflictCount: number;
  backtrackCount: number;
  elapsedMicros: number;
  isOptimalGuaranteed: boolean;
}

export type EditorTool = 'move' | 'add_node' | 'add_edge' | 'delete';
