import { Direction } from '../types/lobby';

export interface CharacterRenderParams {
  x: number;
  y: number;
  direction: Direction;
  walkPhase: number;
  isMoving: boolean;
  timeSec: number;
  scale?: number;
  look?: 'adult' | 'child';
  startled?: boolean;
}

const JACKET = '#5d5661';
const JACKET_SHADE = '#413a46';
const LAPEL = '#26232b';
const SHIRT = '#f4edec';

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

function drawPlaid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, width, height, radius);
  ctx.clip();
  ctx.fillStyle = '#e3e5de';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = '#7c8da4';
  for (let stripe = x + 3; stripe < x + width; stripe += 7) {
    ctx.fillRect(stripe, y, 1.5, height);
  }
  ctx.fillStyle = 'rgba(67, 83, 107, 0.64)';
  for (let stripe = y + 4; stripe < y + height; stripe += 6) {
    ctx.fillRect(x, stripe, width, 1.4);
  }
  ctx.restore();
}

function drawSleeve(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  skin: string,
  isChild: boolean,
  shaded = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = skin;
  drawRoundedRect(ctx, -3.5, 7, 7, 20, 3.5);
  ctx.fill();
  if (isChild) {
    drawPlaid(ctx, -4.5, 0, 9, 12, 3.5);
  } else {
    ctx.fillStyle = shaded ? JACKET_SHADE : JACKET;
    drawRoundedRect(ctx, -4.5, 0, 9, 20, 4.5);
    ctx.fill();
    ctx.fillStyle = SHIRT;
    drawRoundedRect(ctx, -3.6, 17, 7.2, 3.7, 1.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawJacket(ctx: CanvasRenderingContext2D, width: number) {
  ctx.fillStyle = JACKET;
  drawRoundedRect(ctx, -width / 2, -43, width, 26, 7);
  ctx.fill();
  ctx.fillStyle = JACKET_SHADE;
  drawRoundedRect(ctx, -width / 2, -42, 4.5, 24, 3);
  ctx.fill();
}

function drawFormalShirt(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = SHIRT;
  ctx.beginPath();
  ctx.moveTo(-8, -44);
  ctx.lineTo(8, -44);
  ctx.lineTo(0, -28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = LAPEL;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 9, -43);
    ctx.lineTo(side * 5, -43);
    ctx.lineTo(0, -28);
    ctx.lineTo(side * 7, -34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-4.5, -42);
  ctx.lineTo(0, -40.7);
  ctx.lineTo(4.5, -42);
  ctx.lineTo(4.5, -38.5);
  ctx.lineTo(0, -39.3);
  ctx.lineTo(-4.5, -38.5);
  ctx.closePath();
  ctx.fill();
  for (const y of [-35, -26, -21]) {
    ctx.beginPath();
    ctx.arc(0, y, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#a2aa6e';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(9, -35);
  ctx.lineTo(8, -30.5);
  ctx.stroke();
  ctx.fillStyle = '#fff0d7';
  ctx.beginPath();
  ctx.arc(9, -35.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  params: CharacterRenderParams
) {
  const { x, y, direction, walkPhase, isMoving, timeSec, scale = 1, look = 'adult', startled = false } = params;
  const isChild = look === 'child';
  const lensRadius = isChild ? 2 : 3.5;

  const stride = isMoving ? Math.sin(walkPhase) : 0;
  const liftLeft = isMoving ? Math.max(0, Math.sin(walkPhase)) * 4.5 : 0;
  const liftRight = isMoving ? Math.max(0, -Math.sin(walkPhase)) * 4.5 : 0;
  const walkBounce = isMoving ? Math.abs(Math.sin(walkPhase)) * 2.5 : 0;
  const idleBob = isMoving ? 0 : Math.sin(timeSec * 2.6) * 1.4;
  const bodyOffsetY = -walkBounce + idleBob;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (isChild ? 0.81 : 1), scale * (isChild ? 0.76 : 1));

  // Soft ground contact shadow
  ctx.save();
  const shadowScale = 1 - walkBounce * 0.025;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 22 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const skin = '#e3af88';
  const skinShadow = '#c48865';
  const hairDark = '#211b1c';
  const hairHighlight = '#514141';
  const pantsMain = '#393541';
  const pantsDark = '#292630';
  const shoeMain = '#26242d';
  const shoeSole = '#110f16';
  const frameColor = '#231e24';

  if (direction === 'left' || direction === 'right') {
    const facing = direction === 'right' ? 1 : -1;
    ctx.save();
    ctx.scale(facing, 1);

    drawSleeve(ctx, 0, -40 + bodyOffsetY, -stride * 0.45, skinShadow, isChild, true);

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

    ctx.save();
    ctx.translate(0, bodyOffsetY);
    if (isChild) {
      drawPlaid(ctx, -11, -43, 22, 26, 7);
    } else {
      drawJacket(ctx, 22);
      ctx.fillStyle = LAPEL;
      ctx.beginPath();
      ctx.moveTo(1, -43);
      ctx.lineTo(11, -40);
      ctx.lineTo(8, -28);
      ctx.lineTo(4, -36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = SHIRT;
    ctx.beginPath();
    ctx.moveTo(3, -44);
    ctx.lineTo(10, -42);
    ctx.lineTo(8, -36);
    ctx.closePath();
    ctx.fill();
    if (!isChild) {
      ctx.fillStyle = LAPEL;
      drawRoundedRect(ctx, 6, -42, 4.5, 2.6, 1);
      ctx.fill();
    }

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

    // Side-swept top and close-cut side
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.moveTo(-11, -56);
    ctx.bezierCurveTo(-18, -66, -9, -77, 2, -75);
    ctx.quadraticCurveTo(13, -75, 14, -66);
    ctx.quadraticCurveTo(9, -69, 4, -66);
    ctx.quadraticCurveTo(-3, -64, -7, -66);
    ctx.lineTo(-9, -57);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hairHighlight;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -68);
    ctx.quadraticCurveTo(0, -76, 10, -70);
    ctx.stroke();

    // Eye (visible on profile)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(8.5, -58.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Smile visible below the glasses
    ctx.fillStyle = '#803e38';
    ctx.beginPath();
    ctx.moveTo(6, -53);
    ctx.quadraticCurveTo(10, -52, 13, -54);
    ctx.quadraticCurveTo(11, -47, 6, -53);
    ctx.fill();
    ctx.strokeStyle = '#fff5e8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(7.5, -52.4);
    ctx.quadraticCurveTo(10.1, -51.3, 12, -53);
    ctx.stroke();

    // Eyeglasses (side profile lens + temple arm!)
    ctx.fillStyle = 'rgba(230, 233, 249, 0.18)';
    drawRoundedRect(ctx, 4.5, -62.5, 10, 7.5, lensRadius);
    ctx.fill();
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, 4.5, -62.5, 10, 7.5, lensRadius);
    ctx.stroke();
    // Temple arm from lens to ear
    ctx.beginPath();
    ctx.moveTo(4.5, -59.5);
    ctx.lineTo(-6, -59);
    ctx.stroke();
    // Lens glare
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6.5, -61);
    ctx.lineTo(9.5, -56.5);
    ctx.stroke();

    drawSleeve(ctx, -2.5, -40, stride * 0.48, skin, isChild);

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

  const shoulder = isChild ? 13 : 14;
  drawSleeve(ctx, -shoulder, -40, stride * 0.35, skin, isChild);
  drawSleeve(ctx, shoulder, -40, -stride * 0.35, skin, isChild);
  if (isChild) {
    drawPlaid(ctx, -13, -43, 26, 26, 7);
  } else {
    drawJacket(ctx, 26);
    ctx.fillStyle = JACKET_SHADE;
    drawRoundedRect(ctx, 8.5, -42, 4.5, 24, 3);
    ctx.fill();
  }

  if (isFront && !isChild) {
    drawFormalShirt(ctx);
  } else if (isFront) {
    ctx.fillStyle = SHIRT;
    ctx.beginPath();
    ctx.moveTo(-6, -44);
    ctx.lineTo(6, -44);
    ctx.lineTo(0, -35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d5c8ad';
    for (const buttonY of [-34, -29, -24]) {
      ctx.beginPath();
      ctx.arc(0, buttonY, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (!isChild) {
    ctx.fillStyle = LAPEL;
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
    // Side part above a tapered hairline
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.moveTo(-13, -56.5);
    ctx.bezierCurveTo(-18, -70, -9, -77, 0, -76);
    ctx.bezierCurveTo(11, -76, 17, -70, 13, -57);
    ctx.lineTo(10.5, -60.5);
    ctx.quadraticCurveTo(11, -66, 7, -69);
    ctx.quadraticCurveTo(-1, -63, -10, -65);
    ctx.lineTo(-11, -58);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hairHighlight;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7, -71);
    ctx.quadraticCurveTo(-2, -75, -11, -69);
    ctx.moveTo(5, -69);
    ctx.quadraticCurveTo(-4, -69, -10, -66.5);
    ctx.stroke();

    // Eyes behind lenses
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-5.2, -58.5, 1.7, 0, Math.PI * 2);
    ctx.arc(5.2, -58.5, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Expression visible under the glasses
    ctx.fillStyle = '#803e38';
    ctx.beginPath();
    if (startled) {
      ctx.ellipse(0, -50.3, 2.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#57372e';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-9, -64);
      ctx.lineTo(-4, -65.5);
      ctx.moveTo(4, -65.5);
      ctx.lineTo(9, -64);
      ctx.stroke();
    } else {
      ctx.moveTo(-5.1, -53);
      ctx.quadraticCurveTo(0, -51, 5.1, -53);
      ctx.quadraticCurveTo(0, -44.8, -5.1, -53);
      ctx.fill();
      ctx.strokeStyle = '#fff5e8';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-3.5, -52.1);
      ctx.quadraticCurveTo(0, -50.7, 3.5, -52.1);
      ctx.stroke();
    }

    // Glasses and bridge
    ctx.fillStyle = 'rgba(230, 233, 249, 0.18)';
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 1.8;
    for (const lensX of [-11.7, 1.5]) {
      drawRoundedRect(ctx, lensX, -62.5, 10.2, 7.8, lensRadius);
      ctx.fill();
      ctx.stroke();
    }

    // Nose bridge & temple connectors
    ctx.beginPath();
    ctx.moveTo(-1.4, -59.2);
    ctx.lineTo(1.4, -59.2);
    ctx.moveTo(-11, -59.5);
    ctx.lineTo(-13.5, -59);
    ctx.moveTo(11, -59.5);
    ctx.lineTo(13.5, -59);
    ctx.stroke();

    // Subtle lens reflections
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 0.9;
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
    ctx.ellipse(0, -61, 14, 14.7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hairHighlight;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -68);
    ctx.quadraticCurveTo(1, -75, -9, -69);
    ctx.stroke();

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
