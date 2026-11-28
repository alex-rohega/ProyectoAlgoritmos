import React, { useEffect, useRef } from 'react';
import {
  ColorStep,
  EditorTool,
  GraphEdge,
  GraphNode,
} from '../types/coloring';
import { getOrnamentSwatch } from '../utils/colorPresets';

interface ColorGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  currentStep: ColorStep | null;
  tool: EditorTool;
  pendingEdgeFrom: number | null;
  onMoveNode: (id: number, x: number, y: number) => void;
  onAddNode: (x: number, y: number) => void;
  onSelectEdgeNode: (id: number) => void;
  onDeleteNode: (id: number) => void;
  onDeleteEdge: (u: number, v: number) => void;
}

const LOGICAL_W = 900;
const LOGICAL_H = 540;
const NODE_RADIUS = 23;

interface Snowflake {
  x: number;
  y: number;
  size: number;
  vy: number;
  vx: number;
  alpha: number;
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const ColorGraphCanvas: React.FC<ColorGraphCanvasProps> = ({
  nodes,
  edges,
  currentStep,
  tool,
  pendingEdgeFrom,
  onMoveNode,
  onAddNode,
  onSelectEdgeNode,
  onDeleteNode,
  onDeleteEdge,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    nodes,
    edges,
    currentStep,
    tool,
    pendingEdgeFrom,
    onMoveNode,
    onAddNode,
    onSelectEdgeNode,
    onDeleteNode,
    onDeleteEdge,
  });
  propsRef.current = {
    nodes,
    edges,
    currentStep,
    tool,
    pendingEdgeFrom,
    onMoveNode,
    onAddNode,
    onSelectEdgeNode,
    onDeleteNode,
    onDeleteEdge,
  };

  const uiStateRef = useRef<{
    dragNodeId: number | null;
    hoveredNodeId: number | null;
    snow: Snowflake[];
    stars: Array<{ x: number; y: number; phase: number; size: number }>;
  }>({
    dragNodeId: null,
    hoveredNodeId: null,
    snow: Array.from({ length: 58 }, (_, i) => ({
      x: (i * 157) % LOGICAL_W,
      y: (i * 89) % LOGICAL_H,
      size: i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
      vy: 18 + (i % 5) * 8,
      vx: ((i % 3) - 1) * 7,
      alpha: 0.35 + (i % 4) * 0.14,
    })),
    stars: Array.from({ length: 32 }, (_, i) => ({
      x: 24 + ((i * 173) % (LOGICAL_W - 48)),
      y: 26 + ((i * 71) % 210),
      phase: i * 0.7,
      size: i % 4 === 0 ? 3 : 2,
    })),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));

      scale = Math.min(rect.width / LOGICAL_W, rect.height / LOGICAL_H);
      offsetX = (rect.width - LOGICAL_W * scale) / 2;
      offsetY = (rect.height - LOGICAL_H * scale) / 2;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const toLogical = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(36, Math.min(LOGICAL_W - 36, (clientX - rect.left - offsetX) / scale)),
        y: Math.max(54, Math.min(LOGICAL_H - 46, (clientY - rect.top - offsetY) / scale)),
      };
    };

    const findNodeAt = (x: number, y: number): GraphNode | null => {
      const list = propsRef.current.nodes;
      for (let i = list.length - 1; i >= 0; i--) {
        if (Math.hypot(x - list[i].x, y - list[i].y) <= NODE_RADIUS + 5) {
          return list[i];
        }
      }
      return null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const { x, y } = toLogical(e.clientX, e.clientY);
      const p = propsRef.current;
      const hitNode = findNodeAt(x, y);

      if (p.tool === 'move') {
        if (hitNode) {
          uiStateRef.current.dragNodeId = hitNode.id;
          canvas.setPointerCapture(e.pointerId);
        }
      } else if (p.tool === 'add_node') {
        if (!hitNode) {
          p.onAddNode(Math.round(x), Math.round(y));
        }
      } else if (p.tool === 'add_edge') {
        if (hitNode) {
          p.onSelectEdgeNode(hitNode.id);
        }
      } else if (p.tool === 'delete') {
        if (hitNode) {
          p.onDeleteNode(hitNode.id);
          return;
        }
        // Check edge click
        const nodeMap = new Map(p.nodes.map((n) => [n.id, n]));
        for (const [u, v] of p.edges) {
          const nu = nodeMap.get(u);
          const nv = nodeMap.get(v);
          if (!nu || !nv) continue;
          if (pointToSegmentDist(x, y, nu.x, nu.y, nv.x, nv.y) <= 10) {
            p.onDeleteEdge(u, v);
            return;
          }
        }
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const { x, y } = toLogical(e.clientX, e.clientY);
      const p = propsRef.current;
      if (uiStateRef.current.dragNodeId !== null && p.tool === 'move') {
        p.onMoveNode(uiStateRef.current.dragNodeId, Math.round(x), Math.round(y));
        return;
      }
      const hitNode = findNodeAt(x, y);
      uiStateRef.current.hoveredNodeId = hitNode ? hitNode.id : null;
      if (p.tool === 'add_node') {
        canvas.style.cursor = hitNode ? 'not-allowed' : 'crosshair';
      } else if (p.tool === 'delete') {
        canvas.style.cursor = 'pointer';
      } else {
        canvas.style.cursor = hitNode ? 'grab' : 'default';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (uiStateRef.current.dragNodeId !== null) {
        uiStateRef.current.dragNodeId = null;
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);

    const drawStage = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now / 1000;

      const { nodes: nodeList, edges: edgeList, currentStep: step, pendingEdgeFrom: edgeFrom } =
        propsRef.current;
      const st = uiStateRef.current;

      // Update pixel snow
      for (const flake of st.snow) {
        flake.y += flake.vy * dt;
        flake.x += flake.vx * dt;
        if (flake.y > LOGICAL_H) {
          flake.y = -4;
          flake.x = (flake.x + 113) % LOGICAL_W;
        }
        if (flake.x < 0) flake.x = LOGICAL_W;
        if (flake.x > LOGICAL_W) flake.x = 0;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#071122';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, offsetX * dpr, offsetY * dpr);

      // Winter night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
      sky.addColorStop(0, '#071226');
      sky.addColorStop(0.7, '#0d1f3a');
      sky.addColorStop(1, '#122845');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle retro pixel grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= LOGICAL_W; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= LOGICAL_H; gy += 30) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_W, gy);
        ctx.stroke();
      }

      // Twinkling pixel stars
      for (const star of st.stars) {
        const blink = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + star.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${blink.toFixed(2)})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }

      // Pixel crescent moon in top-right sky
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(824, 52, 22, 22);
      ctx.fillStyle = '#071226';
      ctx.fillRect(832, 48, 18, 18);

      // Snowy hills silhouette at bottom
      ctx.fillStyle = '#16304f';
      for (let hx = 0; hx < LOGICAL_W; hx += 18) {
        const hillH = 26 + Math.round(Math.sin(hx * 0.015) * 14 + Math.cos(hx * 0.03) * 8);
        ctx.fillRect(hx, LOGICAL_H - hillH, 18, hillH);
      }
      ctx.fillStyle = '#e2e8f0';
      for (let hx = 0; hx < LOGICAL_W; hx += 18) {
        const hillH = 26 + Math.round(Math.sin(hx * 0.015) * 14 + Math.cos(hx * 0.03) * 8);
        ctx.fillRect(hx, LOGICAL_H - hillH, 18, 4);
      }

      // Top fairy-light Christmas garland
      const bulbColors = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let bx = 0; bx <= LOGICAL_W; bx += 20) {
        const sag = 10 + Math.abs(Math.sin((bx / LOGICAL_W) * Math.PI * 5)) * 12;
        if (bx === 0) ctx.moveTo(bx, sag);
        else ctx.lineTo(bx, sag);
      }
      ctx.stroke();

      for (let i = 0; i < 25; i++) {
        const bx = 18 + i * 36;
        const by = 10 + Math.abs(Math.sin((bx / LOGICAL_W) * Math.PI * 5)) * 12;
        const lit = Math.sin(t * 4.5 + i * 0.9) > -0.25;
        const col = bulbColors[i % bulbColors.length];
        ctx.fillStyle = lit ? col : '#334155';
        ctx.fillRect(bx - 3, by + 2, 6, 8);
        if (lit) {
          ctx.fillStyle = `${col}44`;
          ctx.fillRect(bx - 6, by, 12, 12);
        }
      }

      // Falling pixel snow
      for (const flake of st.snow) {
        ctx.fillStyle = `rgba(241, 245, 249, ${flake.alpha})`;
        ctx.fillRect(Math.round(flake.x), Math.round(flake.y), flake.size, flake.size);
      }

      // Build quick node map & adjacency highlight info
      const nodeMap = new Map(nodeList.map((n) => [n.id, n]));
      const activeNode = step?.node ?? -1;
      const conflictNode = step?.conflictNode ?? -1;

      // Draw Garland Edges
      for (const [u, v] of edgeList) {
        const nu = nodeMap.get(u);
        const nv = nodeMap.get(v);
        if (!nu || !nv) continue;

        const isConflictEdge =
          step?.action === 'conflict' &&
          ((u === activeNode && v === conflictNode) ||
            (v === activeNode && u === conflictNode));

        const isActiveNeighborEdge =
          activeNode !== -1 && (u === activeNode || v === activeNode);

        if (isConflictEdge) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(nu.x, nu.y);
          ctx.lineTo(nv.x, nv.y);
          ctx.stroke();

          // Pixel conflict sparks along midpoint
          const mx = (nu.x + nv.x) / 2;
          const my = (nu.y + nv.y) / 2;
          const jitter = Math.sin(t * 28) * 4;
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(mx - 6 + jitter, my - 6, 4, 4);
          ctx.fillRect(mx + 3 - jitter, my + 2, 4, 4);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(mx - 2, my - 2, 5, 5);
        } else {
          // Evergreen garland wire
          ctx.strokeStyle = isActiveNeighborEdge ? '#fbbf24' : '#1e5631';
          ctx.lineWidth = isActiveNeighborEdge ? 4 : 3.5;
          ctx.beginPath();
          ctx.moveTo(nu.x, nu.y);
          ctx.lineTo(nv.x, nv.y);
          ctx.stroke();

          // Inner festive tinsel highlight
          ctx.strokeStyle = isActiveNeighborEdge
            ? 'rgba(254, 240, 138, 0.85)'
            : 'rgba(134, 239, 172, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(nu.x, nu.y);
          ctx.lineTo(nv.x, nv.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Compute degree map from current edges for fallback when step is null
      const liveDegrees = new Map<number, number>();
      nodeList.forEach((n) => liveDegrees.set(n.id, 0));
      edgeList.forEach(([u, v]) => {
        liveDegrees.set(u, (liveDegrees.get(u) ?? 0) + 1);
        liveDegrees.set(v, (liveDegrees.get(v) ?? 0) + 1);
      });

      // Draw Ornament Vertices
      for (let idx = 0; idx < nodeList.length; idx++) {
        const node = nodeList[idx];
        const colorIdx = step?.colors[node.id] ?? -1;
        const swatch = getOrnamentSwatch(colorIdx);
        const isActive = step?.node === node.id;
        const isConflictTarget =
          step?.action === 'conflict' && step?.conflictNode === node.id;
        const isEdgePending = edgeFrom === node.id;
        const isHovered = st.hoveredNodeId === node.id;

        ctx.save();
        ctx.translate(node.x, node.y);

        // Selection / Status Arcade Ring
        if (isActive || isConflictTarget || isEdgePending || isHovered) {
          const pulse = 2 + Math.sin(t * 10) * 2;
          ctx.strokeStyle =
            step?.action === 'conflict' && (isActive || isConflictTarget)
              ? '#ef4444'
              : step?.action === 'backtrack' && isActive
                ? '#fb7185'
                : isEdgePending
                  ? '#38bdf8'
                  : '#facc15';
          ctx.lineWidth = 3;
          ctx.strokeRect(
            -NODE_RADIUS - 6 - pulse * 0.4,
            -NODE_RADIUS - 8 - pulse * 0.4,
            (NODE_RADIUS + 6 + pulse * 0.4) * 2,
            (NODE_RADIUS + 7 + pulse * 0.4) * 2
          );
        }

        // Gold ornament hook & cap on top
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -NODE_RADIUS - 7, 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#eab308';
        ctx.fillRect(-7, -NODE_RADIUS - 4, 14, 6);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-5, -NODE_RADIUS - 3, 4, 4);

        // Ornament bauble body (pixel-styled circle + rim)
        ctx.beginPath();
        ctx.arc(0, 0, NODE_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = swatch.fill;
        ctx.fill();

        // Bottom crescent shadow
        ctx.beginPath();
        ctx.arc(0, 0, NODE_RADIUS - 2, 0.2, Math.PI - 0.15);
        ctx.strokeStyle = swatch.shadow;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Outer crisp pixel border
        ctx.beginPath();
        ctx.arc(0, 0, NODE_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = colorIdx >= 0 ? '#f8fafc' : '#94a3b8';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Retro stepped pixel highlight
        ctx.fillStyle = swatch.highlight;
        ctx.fillRect(-11, -11, 6, 6);
        ctx.fillRect(-13, -5, 3, 3);

        // Node index label
        ctx.font = '700 13px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#090d16';
        ctx.fillText(node.label, 1.5, 2.5);
        ctx.fillStyle = colorIdx === 2 || colorIdx === 7 ? '#0f172a' : '#ffffff';
        ctx.fillText(node.label, 0, 1);

        // Telemetry pill underneath: D (degree) & S (saturation)
        const deg = step?.degrees[node.id] ?? liveDegrees.get(node.id) ?? 0;
        const sat = step?.saturation[node.id] ?? 0;
        const tag = `D:${deg} S:${sat}`;
        ctx.font = '600 11px "JetBrains Mono", monospace';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = 'rgba(7, 17, 34, 0.86)';
        ctx.fillRect(-tw / 2, NODE_RADIUS + 4, tw, 15);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-tw / 2, NODE_RADIUS + 4, tw, 15);
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(tag, 0, NODE_RADIUS + 12);

        ctx.restore();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(drawStage);
    };

    rafId = window.requestAnimationFrame(drawStage);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  return (
    <div ref={containerRef} className="retro-canvas-wrap">
      <canvas ref={canvasRef} className="retro-canvas" />
    </div>
  );
};
