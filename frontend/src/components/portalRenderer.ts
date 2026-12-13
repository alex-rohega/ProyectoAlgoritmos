import { PortalInfo } from '../types/lobby';

export interface PortalRenderParams {
  portal: PortalInfo;
  timeSec: number;
  isNearby: boolean;
  isHovered: boolean;
  warpProgress: number; // 0 when idle, 0..1 during warp transition
}

export function drawPortal(
  ctx: CanvasRenderingContext2D,
  params: PortalRenderParams
) {
  const { portal, timeSec, isNearby, isHovered, warpProgress } = params;
  const { x, y, id, route, title, accentColor, secondaryColor } = portal;

  const isColor = id === 'color';
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.1 + (isColor ? 0 : Math.PI));
  const activeBoost = isNearby ? 1 : isHovered ? 0.55 : 0;
  const warpBoost = warpProgress > 0 ? 1 + warpProgress * 1.4 : 1;

  ctx.save();
  ctx.translate(x, y);

  // Outer proximity ring on the floor
  const ringRadius = 115 + activeBoost * 8 + pulse * 4;
  ctx.save();
  ctx.scale(1, 0.56);
  ctx.beginPath();
  ctx.arc(0, 72, ringRadius, 0, Math.PI * 2);
  ctx.strokeStyle = isNearby
    ? accentColor
    : isHovered
      ? `${accentColor}aa`
      : `${accentColor}44`;
  ctx.lineWidth = isNearby ? 2.8 : 1.5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -timeSec * 28;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Floor radial glow
  const floorGrad = ctx.createRadialGradient(0, 38, 8, 0, 38, 125 * warpBoost);
  floorGrad.addColorStop(0, `${accentColor}${isNearby ? '55' : '33'}`);
  floorGrad.addColorStop(0.55, `${secondaryColor}1e`);
  floorGrad.addColorStop(1, 'rgba(11, 16, 32, 0)');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.ellipse(0, 38, 130 * warpBoost, 68 * warpBoost, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone/tech pedestal base
  ctx.fillStyle = '#162038';
  ctx.strokeStyle = isNearby ? accentColor : '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 42, 74, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(0, 38, 60, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  // Portal arch pillars
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-64, -70, 14, 112, 6);
  ctx.roundRect(50, -70, 14, 112, 6);
  ctx.fill();
  ctx.stroke();

  // Energy vortex center
  const vortexY = -20;
  const vortexR = (50 + activeBoost * 4) * warpBoost;

  const vortexGrad = ctx.createRadialGradient(0, vortexY, 4, 0, vortexY, vortexR);
  vortexGrad.addColorStop(0, '#ffffff');
  vortexGrad.addColorStop(0.28, secondaryColor);
  vortexGrad.addColorStop(0.72, accentColor);
  vortexGrad.addColorStop(1, 'rgba(11, 16, 32, 0.15)');

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, vortexY, vortexR * 0.92, vortexR * 1.15, 0, 0, Math.PI * 2);
  ctx.fillStyle = vortexGrad;
  ctx.globalAlpha = 0.88;
  ctx.fill();
  ctx.restore();

  if (isColor) {
    // Chromatic rotating rings & orbiting graph vertices
    const colors = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#a855f7'];
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(0, vortexY);
      ctx.rotate(timeSec * (0.7 + i * 0.25) * (i % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = colors[(i * 2) % colors.length];
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.ellipse(0, 0, 44 - i * 7, 54 - i * 9, 0.35 * i, 0, Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting colored graph nodes connected by edges
    const nodePositions: Array<{ x: number; y: number; color: string }> = [];
    for (let i = 0; i < 5; i++) {
      const angle = timeSec * 0.9 + (i * Math.PI * 2) / 5;
      nodePositions.push({
        x: Math.cos(angle) * 58,
        y: vortexY + Math.sin(angle) * 66,
        color: colors[i],
      });
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < nodePositions.length; i++) {
      const a = nodePositions[i];
      const b = nodePositions[(i + 2) % nodePositions.length];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const node of nodePositions) {
      ctx.fillStyle = node.color;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Traveler portal: rotating compass rings, route arcs & orbiting waypoint pins
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(0, vortexY);
      ctx.rotate(timeSec * (i === 0 ? 0.55 : -0.85));
      ctx.strokeStyle = i === 0 ? '#f59e0b' : '#2dd4bf';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 48 - i * 10, 56 - i * 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Rotating compass needle inside vortex
    ctx.save();
    ctx.translate(0, vortexY);
    ctx.rotate(Math.sin(timeSec * 1.4) * 0.45 + timeSec * 0.3);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(6, 0);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Orbiting route waypoints
    const waypoints: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < 4; i++) {
      const angle = -timeSec * 0.75 + (i * Math.PI * 2) / 4;
      waypoints.push({
        x: Math.cos(angle) * 60,
        y: vortexY + Math.sin(angle) * 66,
      });
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    waypoints.forEach((wp, idx) => {
      if (idx === 0) ctx.moveTo(wp.x, wp.y);
      else ctx.lineTo(wp.x, wp.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    for (const wp of waypoints) {
      ctx.fillStyle = '#2dd4bf';
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Floating title & route pill above the portal
  const floatY = -104 + Math.sin(timeSec * 2.2 + (isColor ? 0 : 1.5)) * 3;
  ctx.save();
  ctx.translate(0, floatY);

  ctx.font = '700 16px "Space Grotesk", Inter, sans-serif';
  const titleWidth = ctx.measureText(title).width;
  const pillW = Math.max(150, titleWidth + 40);
  const pillH = 44;

  ctx.fillStyle = isNearby ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.82)';
  ctx.strokeStyle = isNearby ? accentColor : 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = isNearby ? 2 : 1.2;
  ctx.beginPath();
  ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(title, 0, -7);

  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillStyle = secondaryColor;
  ctx.fillText(route, 0, 11);
  ctx.restore();

  // Nearby prompt badge
  if (isNearby && warpProgress === 0) {
    const promptY = -152 + Math.sin(timeSec * 5) * 2.5;
    ctx.save();
    ctx.translate(0, promptY);
    const label = `Presiona E o clic para entrar a ${route}`;
    ctx.font = '600 12.5px Inter, sans-serif';
    const w = ctx.measureText(label).width + 24;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -14, w, 28, 999);
    ctx.fill();
    ctx.fillStyle = '#090d16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
  }

  ctx.restore();
}
