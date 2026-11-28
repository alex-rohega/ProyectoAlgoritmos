import { Direction } from '../types/lobby';

export interface CharacterRenderParams {
  x: number;
  y: number;
  direction: Direction;
  walkPhase: number;
  isMoving: boolean;
  timeSec: number;
  scale?: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  params: CharacterRenderParams
) {
  const { x, y, direction, walkPhase, isMoving, timeSec, scale = 1 } = params;

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const liftLeft = isMoving ? Math.max(0, Math.sin(walkPhase)) * 4.5 : 0;
  const liftRight = isMoving ? Math.max(0, -Math.sin(walkPhase)) * 4.5 : 0;
  const walkBounce = isMoving ? Math.abs(Math.sin(walkPhase)) * 2.5 : 0;
  const idleBob = isMoving ? 0 : Math.sin(timeSec * 2.6) * 1.4;
  const bodyOffsetY = -walkBounce + idleBob;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft ground contact shadow
  ctx.save();
  const shadowScale = 1 - walkBounce * 0.025;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const skin = '#f2c19b';
  const skinShadow = '#dca177';
  const hairDark = '#1c1917';
  const hairHighlight = '#382f2b';
  const shirtMain = '#3b7dd8';
  const shirtDark = '#2960b0';
  const shirtCuff = '#93c5fd';
  const shirtCollar = '#dbeafe';
  const pantsMain = '#1e293b';
  const pantsDark = '#0f172a';
  const shoeMain = '#e2e8f0';
  const shoeSole = '#334155';
  const frameColor = '#111827';

  if (direction === 'left' || direction === 'right') {
    const facing = direction === 'right' ? 1 : -1;
    ctx.save();
    ctx.scale(facing, 1);

    // Back arm (long sleeve)
    ctx.save();
    ctx.translate(0, -40 + bodyOffsetY);
    ctx.rotate(-stride * 0.45);
    ctx.fillStyle = shirtDark;
    drawRoundedRect(ctx, -4, 0, 9, 19, 4);
    ctx.fill();
    // Cuff
    ctx.fillStyle = shirtCuff;
    drawRoundedRect(ctx, -4.2, 16, 9.4, 4, 2);
    ctx.fill();
    // Hand
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.arc(0.5, 22.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Back leg
    ctx.save();
    ctx.translate(-stride * 5.5, -20 + bodyOffsetY * 0.3);
    ctx.fillStyle = pantsDark;
    drawRoundedRect(ctx, -4.5, 0, 9.5, 16 - liftRight * 0.4, 3.5);
    ctx.fill();
    ctx.fillStyle = shoeSole;
    drawRoundedRect(ctx, -4.5, 14 - liftRight * 0.6, 13, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = shoeMain;
    drawRoundedRect(ctx, -4.5, 12.5 - liftRight * 0.6, 12, 3.5, 2);
    ctx.fill();
    ctx.restore();

    // Front leg
    ctx.save();
    ctx.translate(stride * 5.5, -20 + bodyOffsetY * 0.3);
    ctx.fillStyle = pantsMain;
    drawRoundedRect(ctx, -4.5, 0, 10, 16 - liftLeft * 0.4, 3.5);
    ctx.fill();
    ctx.fillStyle = shoeSole;
    drawRoundedRect(ctx, -4.5, 14 - liftLeft * 0.6, 13.5, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = shoeMain;
    drawRoundedRect(ctx, -4.5, 12.5 - liftLeft * 0.6, 12.5, 3.5, 2);
    ctx.fill();
    ctx.restore();

    // Torso (long sleeve shirt body)
    ctx.save();
    ctx.translate(0, bodyOffsetY);
    ctx.fillStyle = shirtMain;
    drawRoundedRect(ctx, -11, -43, 22, 26, 7);
    ctx.fill();
    // Side shirt crease shading
    ctx.fillStyle = shirtDark;
    drawRoundedRect(ctx, -11, -42, 6, 24, 4);
    ctx.fill();
    // Belt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-10.5, -19, 21, 3);
    // Shirt collar
    ctx.fillStyle = shirtCollar;
    ctx.beginPath();
    ctx.moveTo(2, -44);
    ctx.lineTo(10, -41);
    ctx.lineTo(4, -36);
    ctx.closePath();
    ctx.fill();

    // Neck
    ctx.fillStyle = skinShadow;
    drawRoundedRect(ctx, -4, -50, 8, 8, 3);
    ctx.fill();

    // Head (profile/three-quarter)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(1, -59, 13.5, 0, Math.PI * 2);
    ctx.fill();

    // Ear
    ctx.fillStyle = skinShadow;
    ctx.beginPath();
    ctx.arc(-6, -58, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(0, -61.5, 13.8, Math.PI * 0.85, Math.PI * 2.05);
    ctx.quadraticCurveTo(13, -72, 2, -73);
    ctx.quadraticCurveTo(-12, -73, -13, -56);
    ctx.lineTo(-9, -55);
    ctx.lineTo(-8, -62);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairHighlight;
    ctx.beginPath();
    ctx.ellipse(2, -69.5, 7, 2.3, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Eye (visible on profile)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(8.5, -58.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.strokeStyle = '#9a5f42';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(9.5, -52.5, 2.5, 0.2, Math.PI * 0.8);
    ctx.stroke();

    // Eyeglasses (side profile lens + temple arm!)
    ctx.fillStyle = 'rgba(219, 234, 254, 0.45)';
    drawRoundedRect(ctx, 4.5, -62.5, 10, 7.5, 2.2);
    ctx.fill();
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 4.5, -62.5, 10, 7.5, 2.2);
    ctx.stroke();
    // Temple arm from lens to ear
    ctx.beginPath();
    ctx.moveTo(4.5, -59.5);
    ctx.lineTo(-6, -59);
    ctx.stroke();
    // Lens glare
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(6.5, -61);
    ctx.lineTo(9.5, -56.5);
    ctx.stroke();

    // Front arm (full long sleeve + cuff + hand)
    ctx.save();
    ctx.translate(0, -40);
    ctx.rotate(stride * 0.48);
    ctx.fillStyle = shirtMain;
    drawRoundedRect(ctx, -4.5, 0, 9.5, 20, 4.5);
    ctx.fill();
    ctx.strokeStyle = shirtDark;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Cuff
    ctx.fillStyle = shirtCuff;
    drawRoundedRect(ctx, -4.7, 16.5, 9.9, 4.2, 2);
    ctx.fill();
    // Hand
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0.3, 23.2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    ctx.restore();
    ctx.restore();
    return;
  }

  // Front ('down') or Back ('up') view
  const isFront = direction === 'down';

  // Left & Right Legs
  const leftLegY = -20 - liftLeft + bodyOffsetY * 0.25;
  const rightLegY = -20 - liftRight + bodyOffsetY * 0.25;

  // Left Leg
  ctx.fillStyle = pantsMain;
  drawRoundedRect(ctx, -10, leftLegY, 8.5, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = shoeSole;
  drawRoundedRect(ctx, -11, leftLegY + 13.5, 10, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = shoeMain;
  drawRoundedRect(ctx, -10.5, leftLegY + 12, 9.2, 3.6, 2);
  ctx.fill();

  // Right Leg
  ctx.fillStyle = pantsMain;
  drawRoundedRect(ctx, 1.5, rightLegY, 8.5, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = shoeSole;
  drawRoundedRect(ctx, 1, rightLegY + 13.5, 10, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = shoeMain;
  drawRoundedRect(ctx, 1.3, rightLegY + 12, 9.2, 3.6, 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, bodyOffsetY);

  // Left Arm (Long Sleeve Shirt!)
  ctx.save();
  ctx.translate(-14, -40);
  ctx.rotate(stride * 0.35);
  ctx.fillStyle = shirtMain;
  drawRoundedRect(ctx, -4.5, 0, 9, 20, 4.5);
  ctx.fill();
  ctx.fillStyle = shirtCuff;
  drawRoundedRect(ctx, -4.7, 16.5, 9.4, 4.2, 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 23, 3.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Right Arm (Long Sleeve Shirt!)
  ctx.save();
  ctx.translate(14, -40);
  ctx.rotate(-stride * 0.35);
  ctx.fillStyle = shirtMain;
  drawRoundedRect(ctx, -4.5, 0, 9, 20, 4.5);
  ctx.fill();
  ctx.fillStyle = shirtCuff;
  drawRoundedRect(ctx, -4.7, 16.5, 9.4, 4.2, 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 23, 3.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shirt Torso
  ctx.fillStyle = shirtMain;
  drawRoundedRect(ctx, -13, -43, 26, 26, 7);
  ctx.fill();
  // Subtle side shading on torso
  ctx.fillStyle = shirtDark;
  drawRoundedRect(ctx, -13, -42, 4.5, 24, 3);
  ctx.fill();
  drawRoundedRect(ctx, 8.5, -42, 4.5, 24, 3);
  ctx.fill();

  // Belt
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-12, -19, 24, 3);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-2.5, -19.2, 5, 3.4);

  if (isFront) {
    // Shirt collar V & button placket
    ctx.fillStyle = shirtCollar;
    ctx.beginPath();
    ctx.moveTo(-6, -44);
    ctx.lineTo(0, -37);
    ctx.lineTo(-4, -35);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(6, -44);
    ctx.lineTo(0, -37);
    ctx.lineTo(4, -35);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = shirtDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -37);
    ctx.lineTo(0, -21);
    ctx.stroke();

    // Small shirt buttons
    ctx.fillStyle = '#e0f2fe';
    for (const by of [-33, -28, -23]) {
      ctx.beginPath();
      ctx.arc(0, by, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Back collar & shoulder seam
    ctx.fillStyle = shirtDark;
    drawRoundedRect(ctx, -6, -44, 12, 3.5, 1.5);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = skinShadow;
  drawRoundedRect(ctx, -4, -49, 8, 7, 3);
  ctx.fill();

  // Ears
  ctx.fillStyle = skinShadow;
  ctx.beginPath();
  ctx.arc(-13.5, -58.5, 3.2, 0, Math.PI * 2);
  ctx.arc(13.5, -58.5, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -59, 13.5, 0, Math.PI * 2);
  ctx.fill();

  if (isFront) {
    // Hair top + bangs
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(0, -61.5, 14, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(10, -65, 5, -67);
    ctx.quadraticCurveTo(0, -64, -6, -67.5);
    ctx.quadraticCurveTo(-11, -65, -14, -61);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hairHighlight;
    ctx.beginPath();
    ctx.ellipse(-3, -70, 6.5, 2.2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Eyes behind lenses
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-5.2, -58.5, 1.7, 0, Math.PI * 2);
    ctx.arc(5.2, -58.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Friendly smile
    ctx.strokeStyle = '#9a5f42';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -53, 3.5, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Eyeglasses! (Left lens, Right lens, Bridge, Temple tips, Reflections)
    ctx.fillStyle = 'rgba(219, 234, 254, 0.42)';
    drawRoundedRect(ctx, -11, -62.5, 9.6, 7.2, 2.2);
    ctx.fill();
    drawRoundedRect(ctx, 1.4, -62.5, 9.6, 7.2, 2.2);
    ctx.fill();

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -11, -62.5, 9.6, 7.2, 2.2);
    ctx.stroke();
    drawRoundedRect(ctx, 1.4, -62.5, 9.6, 7.2, 2.2);
    ctx.stroke();

    // Nose bridge & temple connectors
    ctx.beginPath();
    ctx.moveTo(-1.4, -59.2);
    ctx.lineTo(1.4, -59.2);
    ctx.moveTo(-11, -59.5);
    ctx.lineTo(-13.5, -59);
    ctx.moveTo(11, -59.5);
    ctx.lineTo(13.5, -59);
    ctx.stroke();

    // Crisp diagonal lens reflections
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-9.2, -61);
    ctx.lineTo(-6.2, -56.8);
    ctx.moveTo(3.2, -61);
    ctx.lineTo(6.2, -56.8);
    ctx.stroke();
  } else {
    // Back of head: full hair + glasses temple tips visible by ears
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.arc(0, -60, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairHighlight;
    ctx.beginPath();
    ctx.ellipse(-2, -68, 7, 2.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Subtle nape hairline
    ctx.fillStyle = skinShadow;
    ctx.fillRect(-5, -49.5, 10, 3);

    // Glasses temple arms wrapping around the ears
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12.5, -59.5);
    ctx.lineTo(-14.2, -58.5);
    ctx.moveTo(12.5, -59.5);
    ctx.lineTo(14.2, -58.5);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}
