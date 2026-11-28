import { GraphEdge, GraphNode, GraphPreset } from '../types/coloring';

export interface OrnamentSwatch {
  id: number;
  name: string;
  fill: string;
  highlight: string;
  shadow: string;
}

export const ORNAMENT_PALETTE: OrnamentSwatch[] = [
  { id: 0, name: 'Candy Red', fill: '#ef4444', highlight: '#fca5a5', shadow: '#991b1b' },
  { id: 1, name: 'Pine Green', fill: '#22c55e', highlight: '#86efac', shadow: '#166534' },
  { id: 2, name: 'Star Gold', fill: '#facc15', highlight: '#fef08a', shadow: '#a16207' },
  { id: 3, name: 'Frost Cyan', fill: '#38bdf8', highlight: '#bae6fd', shadow: '#0369a1' },
  { id: 4, name: 'Sugarplum', fill: '#c084fc', highlight: '#e9d5ff', shadow: '#6b21a8' },
  { id: 5, name: 'Gingerbread', fill: '#fb923c', highlight: '#fed7aa', shadow: '#9a3412' },
  { id: 6, name: 'Peppermint', fill: '#f472b6', highlight: '#fbcfe8', shadow: '#9d174d' },
  { id: 7, name: 'Snow Silver', fill: '#e2e8f0', highlight: '#ffffff', shadow: '#64748b' },
];

export function getOrnamentSwatch(colorIndex: number): OrnamentSwatch {
  if (colorIndex < 0) {
    return {
      id: -1,
      name: 'Uncolored',
      fill: '#334155',
      highlight: '#64748b',
      shadow: '#1e293b',
    };
  }
  const base = ORNAMENT_PALETTE[colorIndex % ORNAMENT_PALETTE.length];
  return { ...base, id: colorIndex };
}

export const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: 'christmas_tree',
    name: 'Xmas Tree',
    badge: '10 Nodes · chi=3',
    description: 'Festive pine tree lattice with star topper & cross-tinsel edges.',
    nodes: [
      { id: 0, x: 450, y: 88, label: '0' },
      { id: 1, x: 350, y: 185, label: '1' },
      { id: 2, x: 550, y: 185, label: '2' },
      { id: 3, x: 265, y: 295, label: '3' },
      { id: 4, x: 450, y: 295, label: '4' },
      { id: 5, x: 635, y: 295, label: '5' },
      { id: 6, x: 195, y: 410, label: '6' },
      { id: 7, x: 375, y: 410, label: '7' },
      { id: 8, x: 525, y: 410, label: '8' },
      { id: 9, x: 705, y: 410, label: '9' },
    ],
    edges: [
      [0, 1], [0, 2], [1, 2],
      [1, 3], [1, 4], [2, 4], [2, 5],
      [3, 4], [4, 5],
      [3, 6], [3, 7], [4, 7], [4, 8], [5, 8], [5, 9],
      [6, 7], [7, 8], [8, 9],
    ],
  },
  {
    id: 'snowflake',
    name: 'Snowflake Star',
    badge: '9 Nodes · Wheel',
    description: 'Radial winter wheel with central ice core & crystal rim.',
    nodes: [
      { id: 0, x: 450, y: 270, label: '0' },
      ...Array.from({ length: 8 }, (_, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 8;
        const r = i % 2 === 0 ? 185 : 145;
        return {
          id: i + 1,
          x: Math.round(450 + Math.cos(angle) * r),
          y: Math.round(270 + Math.sin(angle) * r),
          label: String(i + 1),
        };
      }),
    ],
    edges: [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
      [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 1],
      [1, 3], [5, 7],
    ],
  },
  {
    id: 'crown_wreath',
    name: 'Holly Wreath',
    badge: '8 Nodes · chi=2',
    description: 'Bipartite crown graph — tests heuristic vs exact chromaticity.',
    nodes: [
      { id: 0, x: 240, y: 155, label: '0' },
      { id: 1, x: 380, y: 155, label: '1' },
      { id: 2, x: 520, y: 155, label: '2' },
      { id: 3, x: 660, y: 155, label: '3' },
      { id: 4, x: 240, y: 390, label: '4' },
      { id: 5, x: 380, y: 390, label: '5' },
      { id: 6, x: 520, y: 390, label: '6' },
      { id: 7, x: 660, y: 390, label: '7' },
    ],
    edges: [
      [0, 5], [0, 6], [0, 7],
      [1, 4], [1, 6], [1, 7],
      [2, 4], [2, 5], [2, 7],
      [3, 4], [3, 5], [3, 6],
    ],
  },
  {
    id: 'petersen',
    name: 'North Star',
    badge: '10 Nodes · Petersen',
    description: 'Classic 3-regular Petersen star — great showcase for Backtracking.',
    nodes: [
      ...Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        return {
          id: i,
          x: Math.round(450 + Math.cos(a) * 195),
          y: Math.round(280 + Math.sin(a) * 185),
          label: String(i),
        };
      }),
      ...Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        return {
          id: i + 5,
          x: Math.round(450 + Math.cos(a) * 95),
          y: Math.round(280 + Math.sin(a) * 90),
          label: String(i + 5),
        };
      }),
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
      [0, 5], [1, 6], [2, 7], [3, 8], [4, 9],
      [5, 7], [7, 9], [9, 6], [6, 8], [8, 5],
    ],
  },
  {
    id: 'gift_cube',
    name: 'Gift Box Q3',
    badge: '8 Nodes · Cube',
    description: 'Wrapped 3D gift hypercube (Q3) with 12 ribbon edges.',
    nodes: [
      { id: 0, x: 310, y: 155, label: '0' },
      { id: 1, x: 510, y: 155, label: '1' },
      { id: 2, x: 510, y: 345, label: '2' },
      { id: 3, x: 310, y: 345, label: '3' },
      { id: 4, x: 390, y: 215, label: '4' },
      { id: 5, x: 590, y: 215, label: '5' },
      { id: 6, x: 590, y: 405, label: '6' },
      { id: 7, x: 390, y: 405, label: '7' },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ],
  },
];

export function generateRandomWinterGraph(): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const count = 8 + Math.floor(Math.random() * 4); // 8..11
  const nodes: GraphNode[] = [];
  const cx = 450;
  const cy = 275;
  const rx = 260;
  const ry = 165;

  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.18;
    const scale = 0.65 + Math.random() * 0.35;
    nodes.push({
      id: i,
      x: Math.round(cx + Math.cos(angle) * rx * scale),
      y: Math.round(cy + Math.sin(angle) * ry * scale),
      label: String(i),
    });
  }

  const edgeSet = new Set<string>();
  const edges: GraphEdge[] = [];
  const addEdge = (u: number, v: number) => {
    if (u === v) return;
    const a = Math.min(u, v);
    const b = Math.max(u, v);
    const key = `${a}-${b}`;
    if (!edgeSet.has(key)) {
      edgeSet.add(key);
      edges.push([a, b]);
    }
  };

  // Connected spanning ring + random festive cross-chords
  for (let i = 0; i < count; i++) {
    addEdge(i, (i + 1) % count);
  }
  for (let i = 0; i < count; i++) {
    for (let j = i + 2; j < count; j++) {
      if (i === 0 && j === count - 1) continue;
      if (Math.random() < 0.28) {
        addEdge(i, j);
      }
    }
  }

  return { nodes, edges };
}
