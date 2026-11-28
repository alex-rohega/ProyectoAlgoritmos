import React, { useEffect, useRef } from 'react';
import { Direction, LobbyConfig, PortalInfo, Vec2 } from '../types/lobby';
import { drawCharacter } from './characterRenderer';
import { drawPortal } from './portalRenderer';

interface LobbyCanvasProps {
  config: LobbyConfig;
  initialFromPortal?: string;
  requestedTargetPortal: PortalInfo | null;
  onConsumeTargetPortal: () => void;
  onNearbyPortalChange: (portal: PortalInfo | null) => void;
  onEnterPortal: (portal: PortalInfo) => void;
}

interface ClickRipple {
  x: number;
  y: number;
  createdAt: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

const CHARACTER_SPEED = 270; // logical units/sec
const NEARBY_RADIUS = 128;
const CORE_ENTER_RADIUS = 48;
const WARP_DURATION_SEC = 0.42;

const BOUNDS = {
  minX: 70,
  maxX: 1130,
  minY: 165,
  maxY: 625,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export const LobbyCanvas: React.FC<LobbyCanvasProps> = ({
  config,
  initialFromPortal,
  requestedTargetPortal,
  onConsumeTargetPortal,
  onNearbyPortalChange,
  onEnterPortal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const onNearbyChangeRef = useRef(onNearbyPortalChange);
  const onEnterPortalRef = useRef(onEnterPortal);
  onNearbyChangeRef.current = onNearbyPortalChange;
  onEnterPortalRef.current = onEnterPortal;

  // Compute safe spawn position (offset below portal if returning from one)
  const getInitialSpawn = (): Vec2 => {
    if (initialFromPortal) {
      const portal = config.portals.find((p) => p.id === initialFromPortal);
      if (portal) {
        return {
          x: portal.x,
          y: clamp(portal.y + 170, BOUNDS.minY, BOUNDS.maxY),
        };
      }
    }
    return { ...config.spawn };
  };

  const stateRef = useRef<{
    pos: Vec2;
    direction: Direction;
    walkPhase: number;
    isMoving: boolean;
    clickTarget: Vec2 | null;
    pendingPortal: PortalInfo | null;
    keys: Set<string>;
    ripples: ClickRipple[];
    hoveredPortalId: string | null;
    nearbyPortalId: string | null;
    warpPortal: PortalInfo | null;
    warpProgress: number;
    hasLeftPortalGrace: boolean;
    motes: AmbientMote[];
  }>({
    pos: getInitialSpawn(),
    direction: 'down',
    walkPhase: 0,
    isMoving: false,
    clickTarget: null,
    pendingPortal: null,
    keys: new Set<string>(),
    ripples: [],
    hoveredPortalId: null,
    nearbyPortalId: null,
    warpPortal: null,
    warpProgress: 0,
    hasLeftPortalGrace: !initialFromPortal,
    motes: Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 197) % config.world.width),
      y: ((i * 113) % config.world.height),
      vx: ((i % 2 === 0 ? 1 : -1) * (8 + (i % 5) * 3)),
      vy: -6 - (i % 4) * 3,
      radius: 1.2 + (i % 3) * 0.7,
      alpha: 0.16 + (i % 4) * 0.08,
    })),
  });

  // React to portal card click from HUD
  useEffect(() => {
    if (!requestedTargetPortal) return;
    const st = stateRef.current;
    if (!st.warpPortal) {
      st.clickTarget = {
        x: requestedTargetPortal.x,
        y: requestedTargetPortal.y + 30,
      };
      st.pendingPortal = requestedTargetPortal;
      st.ripples.push({
        x: requestedTargetPortal.x,
        y: requestedTargetPortal.y + 30,
        createdAt: performance.now() / 1000,
      });
    }
    onConsumeTargetPortal();
  }, [requestedTargetPortal, onConsumeTargetPortal]);

  useEffect(() => {
    const startWarp = (portal: PortalInfo) => {
      const st = stateRef.current;
      if (st.warpPortal) return;
      st.warpPortal = portal;
      st.warpProgress = 0.001;
      st.clickTarget = null;
      st.pendingPortal = null;
      st.isMoving = false;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        [
          'w',
          'a',
          's',
          'd',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
        ].includes(key)
      ) {
        if (key.startsWith('arrow')) {
          e.preventDefault();
        }
        const st = stateRef.current;
        st.keys.add(key);
        st.clickTarget = null;
        st.pendingPortal = null;
      } else if (key === 'e' || key === 'enter') {
        const st = stateRef.current;
        if (st.nearbyPortalId && !st.warpPortal) {
          const portal = config.portals.find((p) => p.id === st.nearbyPortalId);
          if (portal) {
            e.preventDefault();
            startWarp(portal);
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      stateRef.current.keys.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      stateRef.current.keys.clear();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [config]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let logicalScale = 1;
    let offsetX = 0;
    let offsetY = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));

      const scaleX = rect.width / config.world.width;
      const scaleY = rect.height / config.world.height;
      logicalScale = Math.min(scaleX, scaleY);
      offsetX = (rect.width - config.world.width * logicalScale) / 2;
      offsetY = (rect.height - config.world.height * logicalScale) / 2;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const toWorldCoords = (clientX: number, clientY: number): Vec2 => {
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      return {
        x: (localX - offsetX) / logicalScale,
        y: (localY - offsetY) / logicalScale,
      };
    };

    const findPortalAt = (pt: Vec2): PortalInfo | null => {
      for (const p of config.portals) {
        if (Math.hypot(pt.x - p.x, pt.y - (p.y - 10)) <= 92) {
          return p;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const worldPt = toWorldCoords(e.clientX, e.clientY);
      const hovered = findPortalAt(worldPt);
      stateRef.current.hoveredPortalId = hovered ? hovered.id : null;
      canvas.style.cursor = hovered ? 'pointer' : 'crosshair';
    };

    const handlePointerDown = (e: PointerEvent) => {
      const st = stateRef.current;
      if (st.warpPortal) return;

      const worldPt = toWorldCoords(e.clientX, e.clientY);
      const clickedPortal = findPortalAt(worldPt);

      if (clickedPortal) {
        const portalEntryPt = {
          x: clickedPortal.x,
          y: clickedPortal.y + 30,
        };
        // If already standing right inside proximity, warp right away!
        if (dist(st.pos, portalEntryPt) <= 78) {
          st.warpPortal = clickedPortal;
          st.warpProgress = 0.001;
          st.clickTarget = null;
          st.pendingPortal = null;
          return;
        }
        st.clickTarget = portalEntryPt;
        st.pendingPortal = clickedPortal;
        st.ripples.push({
          x: portalEntryPt.x,
          y: portalEntryPt.y,
          createdAt: performance.now() / 1000,
        });
        return;
      }

      const clampedTarget = {
        x: clamp(worldPt.x, BOUNDS.minX, BOUNDS.maxX),
        y: clamp(worldPt.y, BOUNDS.minY, BOUNDS.maxY),
      };
      st.clickTarget = clampedTarget;
      st.pendingPortal = null;
      st.ripples.push({
        x: clampedTarget.x,
        y: clampedTarget.y,
        createdAt: performance.now() / 1000,
      });
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);

    const drawEnvironment = (timeSec: number) => {
      const { width, height } = config.world;

      // Deep observatory arena backdrop
      const bgGrad = ctx.createRadialGradient(
        width / 2,
        height * 0.42,
        80,
        width / 2,
        height * 0.5,
        width * 0.72
      );
      bgGrad.addColorStop(0, '#131d3b');
      bgGrad.addColorStop(0.55, '#0d1429');
      bgGrad.addColorStop(1, '#080c1a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle architectural perimeter frame
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(38, 92, width - 76, height - 132, 28);
      ctx.stroke();

      // Floor geometric grid inside arena
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(40, 94, width - 80, height - 136, 26);
      ctx.clip();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx <= width - 40; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 94);
        ctx.lineTo(gx, height - 42);
        ctx.stroke();
      }
      for (let gy = 94; gy <= height - 42; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(40, gy);
        ctx.lineTo(width - 40, gy);
        ctx.stroke();
      }

      // Illuminated walkways from spawn plaza to each portal
      const spawn = config.spawn;
      for (const portal of config.portals) {
        const pathGrad = ctx.createLinearGradient(
          spawn.x,
          spawn.y,
          portal.x,
          portal.y + 38
        );
        pathGrad.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
        pathGrad.addColorStop(1, `${portal.accentColor}44`);

        ctx.strokeStyle = pathGrad;
        ctx.lineWidth = 26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(spawn.x, spawn.y);
        ctx.quadraticCurveTo(
          (spawn.x + portal.x) / 2,
          spawn.y - 35,
          portal.x,
          portal.y + 38
        );
        ctx.stroke();

        // Dashed center guide line
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -timeSec * 16;
        ctx.beginPath();
        ctx.moveTo(spawn.x, spawn.y);
        ctx.quadraticCurveTo(
          (spawn.x + portal.x) / 2,
          spawn.y - 35,
          portal.x,
          portal.y + 38
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Central Spawn Plaza emblem
      ctx.save();
      ctx.translate(spawn.x, spawn.y);
      ctx.scale(1, 0.56);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.65)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.textAlign = 'center';
      ctx.fillText('PLAZA CENTRAL · /home', spawn.x, spawn.y + 68);

      // Ambient drifting motes
      for (const mote of stateRef.current.motes) {
        ctx.fillStyle = `rgba(148, 197, 255, ${mote.alpha})`;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const timeSec = now / 1000;

      const st = stateRef.current;

      // Update ambient motes
      for (const mote of st.motes) {
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        if (mote.x < 40) mote.x = config.world.width - 40;
        if (mote.x > config.world.width - 40) mote.x = 40;
        if (mote.y < 95) mote.y = config.world.height - 45;
      }

      // Prune expired ripples
      st.ripples = st.ripples.filter((r) => timeSec - r.createdAt < 0.65);

      if (st.warpPortal) {
        st.warpProgress += dt / WARP_DURATION_SEC;
        if (st.warpProgress >= 1) {
          const dest = st.warpPortal;
          st.warpProgress = 1;
          onEnterPortalRef.current(dest);
          return;
        }
      } else {
        // Movement input (keyboard takes priority)
        let dx = 0;
        let dy = 0;
        if (st.keys.has('a') || st.keys.has('arrowleft')) dx -= 1;
        if (st.keys.has('d') || st.keys.has('arrowright')) dx += 1;
        if (st.keys.has('w') || st.keys.has('arrowup')) dy -= 1;
        if (st.keys.has('s') || st.keys.has('arrowdown')) dy += 1;

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy);
          dx /= len;
          dy /= len;
          st.pos.x = clamp(
            st.pos.x + dx * CHARACTER_SPEED * dt,
            BOUNDS.minX,
            BOUNDS.maxX
          );
          st.pos.y = clamp(
            st.pos.y + dy * CHARACTER_SPEED * dt,
            BOUNDS.minY,
            BOUNDS.maxY
          );
          st.isMoving = true;
          st.walkPhase += dt * 11;
          if (Math.abs(dx) >= Math.abs(dy)) {
            st.direction = dx > 0 ? 'right' : 'left';
          } else {
            st.direction = dy > 0 ? 'down' : 'up';
          }
        } else if (st.clickTarget) {
          const tx = st.clickTarget.x - st.pos.x;
          const ty = st.clickTarget.y - st.pos.y;
          const d = Math.hypot(tx, ty);
          if (d <= 6) {
            st.pos.x = st.clickTarget.x;
            st.pos.y = st.clickTarget.y;
            st.clickTarget = null;
            st.isMoving = false;
            if (st.pendingPortal) {
              st.warpPortal = st.pendingPortal;
              st.warpProgress = 0.001;
              st.pendingPortal = null;
            }
          } else {
            const step = Math.min(d, CHARACTER_SPEED * dt);
            const ux = tx / d;
            const uy = ty / d;
            st.pos.x = clamp(st.pos.x + ux * step, BOUNDS.minX, BOUNDS.maxX);
            st.pos.y = clamp(st.pos.y + uy * step, BOUNDS.minY, BOUNDS.maxY);
            st.isMoving = true;
            st.walkPhase += dt * 11;
            if (Math.abs(ux) >= Math.abs(uy)) {
              st.direction = ux > 0 ? 'right' : 'left';
            } else {
              st.direction = uy > 0 ? 'down' : 'up';
            }
          }
        } else {
          st.isMoving = false;
        }

        // Check portal proximity & core entry
        let nearest: PortalInfo | null = null;
        let nearestDist = Infinity;
        for (const p of config.portals) {
          const d = dist(st.pos, { x: p.x, y: p.y + 30 });
          if (d < nearestDist) {
            nearestDist = d;
            nearest = p;
          }
        }

        const nearbyPortal =
          nearest && nearestDist <= NEARBY_RADIUS ? nearest : null;
        const nextNearbyId = nearbyPortal ? nearbyPortal.id : null;
        if (nextNearbyId !== st.nearbyPortalId) {
          st.nearbyPortalId = nextNearbyId;
          onNearbyChangeRef.current(nearbyPortal);
        }

        if (!st.hasLeftPortalGrace && nearestDist > NEARBY_RADIUS + 20) {
          st.hasLeftPortalGrace = true;
        }

        if (
          st.hasLeftPortalGrace &&
          nearest &&
          nearestDist <= CORE_ENTER_RADIUS
        ) {
          st.warpPortal = nearest;
          st.warpProgress = 0.001;
          st.clickTarget = null;
          st.pendingPortal = null;
          st.isMoving = false;
        }
      }

      // Render frame
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#080c1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.setTransform(
        logicalScale * dpr,
        0,
        0,
        logicalScale * dpr,
        offsetX * dpr,
        offsetY * dpr
      );

      drawEnvironment(timeSec);

      // Click target ripples
      for (const r of st.ripples) {
        const age = (timeSec - r.createdAt) / 0.65;
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - age) * 0.75})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 8 + age * 26, 4 + age * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Depth-sort portals and character by ground Y coordinate
      const renderables: Array<{ y: number; draw: () => void }> = [
        ...config.portals.map((portal) => ({
          y: portal.y + 38,
          draw: () =>
            drawPortal(ctx, {
              portal,
              timeSec,
              isNearby: st.nearbyPortalId === portal.id,
              isHovered: st.hoveredPortalId === portal.id,
              warpProgress:
                st.warpPortal?.id === portal.id ? st.warpProgress : 0,
            }),
        })),
        {
          y: st.pos.y,
          draw: () => {
            if (st.warpPortal) {
              ctx.save();
              ctx.globalAlpha = Math.max(0, 1 - st.warpProgress * 1.15);
              drawCharacter(ctx, {
                x: st.pos.x,
                y: st.pos.y,
                direction: st.direction,
                walkPhase: st.walkPhase,
                isMoving: st.isMoving,
                timeSec,
                scale: 1 - st.warpProgress * 0.35,
              });
              ctx.restore();
            } else {
              drawCharacter(ctx, {
                x: st.pos.x,
                y: st.pos.y,
                direction: st.direction,
                walkPhase: st.walkPhase,
                isMoving: st.isMoving,
                timeSec,
              });
            }
          },
        },
      ];

      renderables.sort((a, b) => a.y - b.y);
      for (const item of renderables) {
        item.draw();
      }

      // Full-screen warp fade overlay
      if (st.warpPortal) {
        ctx.fillStyle = `rgba(8, 12, 26, ${Math.min(1, st.warpProgress * 0.85)})`;
        ctx.fillRect(0, 0, config.world.width, config.world.height);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [config]);

  return (
    <div ref={containerRef} className="lobby-canvas-container">
      <canvas ref={canvasRef} className="lobby-canvas" />
    </div>
  );
};
