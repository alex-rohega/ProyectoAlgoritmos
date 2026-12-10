export const CANDY_STALL = {
  x: 600,
  y: 375,
  width: 152,
  height: 106,
};

export function classroomDoor(width: number) {
  return { x: width - 58, y: 177 };
}

export function drawClassroom(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  view: { left: number; top: number; width: number; height: number }
) {
  const room = ctx.createLinearGradient(0, 0, 0, height);
  room.addColorStop(0, '#807d68');
  room.addColorStop(0.24, '#c2aa83');
  room.addColorStop(0.26, '#54443b');
  room.addColorStop(1, '#211a21');
  ctx.fillStyle = room;
  ctx.fillRect(view.left, view.top, view.width, view.height);

  const sunlight = ctx.createLinearGradient(120, 85, width * 0.72, height * 0.9);
  sunlight.addColorStop(0, 'rgba(255, 227, 163, 0.28)');
  sunlight.addColorStop(0.62, 'rgba(248, 188, 106, 0.07)');
  sunlight.addColorStop(1, 'transparent');
  ctx.fillStyle = sunlight;
  ctx.beginPath();
  ctx.moveTo(72, 106);
  ctx.lineTo(220, 106);
  ctx.lineTo(width * 0.72, height);
  ctx.lineTo(width * 0.46, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 223, 173, 0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = -width; x < width * 2; x += 104) {
    ctx.moveTo(width / 2 + (x - width / 2) * 0.45, height * 0.255);
    ctx.lineTo(x, height);
  }
  for (const row of [0.31, 0.38, 0.48, 0.62, 0.80]) {
    ctx.moveTo(view.left, height * row);
    ctx.lineTo(view.left + view.width, height * row);
  }
  ctx.stroke();

  // Front wall: window, chalkboard and the classroom rule.
  ctx.fillStyle = '#322d2a';
  ctx.fillRect(66, 36, 160, 106);
  const glass = ctx.createLinearGradient(0, 40, 0, 139);
  glass.addColorStop(0, '#719bb1');
  glass.addColorStop(1, '#f0cd8d');
  ctx.fillStyle = glass;
  ctx.fillRect(72, 42, 148, 94);
  ctx.fillStyle = '#564b3e';
  ctx.fillRect(143, 42, 6, 94);
  ctx.fillRect(72, 87, 148, 5);

  const boardX = (width - 430) / 2;
  ctx.fillStyle = '#392d27';
  ctx.fillRect(boardX, 31, 430, 128);
  ctx.fillStyle = '#263f37';
  ctx.fillRect(boardX + 8, 39, 414, 110);
  ctx.fillStyle = '#e0e5c7';
  ctx.textAlign = 'center';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Laboratorio de algoritmos', width / 2, 80);
  ctx.fillStyle = '#a9bda5';
  ctx.font = '16px monospace';
  ctx.fillText('A → B → C → A', width / 2, 116);
  ctx.fillStyle = '#c1ab80';
  ctx.fillRect(boardX + 312, 144, 29, 4);

  ctx.save();
  ctx.translate(width - 294, 46);
  ctx.rotate(0.038);
  ctx.fillStyle = '#f6ddb0';
  ctx.fillRect(0, 0, 178, 82);
  ctx.fillStyle = '#86413a';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('PROHIBIDO', 89, 34);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('VENDER DULCES', 89, 57);
  ctx.restore();

  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const x = width / 2 + side * (width / 2 - 41);
      const y = 256 + row * 137;
      ctx.fillStyle = 'rgba(9, 7, 13, 0.36)';
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 19, 42, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#453737';
      ctx.fillRect(x - 29, y + 8, 5, 19);
      ctx.fillRect(x + 24, y + 8, 5, 19);
      ctx.fillStyle = '#987452';
      ctx.beginPath();
      ctx.roundRect(x - 35, y - 13, 70, 25, 4);
      ctx.fill();
      ctx.fillStyle = '#d3af78';
      ctx.fillRect(x - 32, y - 12, 64, 3);
      ctx.fillStyle = row % 2 ? '#b2b8a0' : '#c7a28e';
      ctx.fillRect(x - 10, y - 8, 20, 13);
    }
  }

  // The visitors enter through the open door in the back wall.
  const door = classroomDoor(width);
  ctx.fillStyle = '#8b684e';
  ctx.fillRect(door.x - 38, door.y - 132, 76, 132);
  const hallway = ctx.createLinearGradient(door.x - 30, 0, door.x + 30, 0);
  hallway.addColorStop(0, '#302b34');
  hallway.addColorStop(1, '#181822');
  ctx.fillStyle = hallway;
  ctx.fillRect(door.x - 31, door.y - 125, 62, 120);
  ctx.fillStyle = '#ad825a';
  ctx.fillRect(door.x - 38, door.y - 5, 76, 5);
}

export function drawCandyStall(ctx: CanvasRenderingContext2D) {
  const { x, y, width, height } = CANDY_STALL;
  ctx.save();
  ctx.translate(x, y);

  const glow = ctx.createRadialGradient(0, 1, 6, 0, 1, 116);
  glow.addColorStop(0, 'rgba(255, 167, 82, 0.27)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(-116, -115, 232, 232);
  ctx.fillStyle = 'rgba(18, 10, 15, 0.56)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 85, 19, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#482b2c';
  ctx.fillRect(-width / 2 + 8, -height + 16, 7, height - 16);
  ctx.fillRect(width / 2 - 15, -height + 16, 7, height - 16);
  ctx.fillStyle = '#87533e';
  ctx.fillRect(-width / 2 + 5, -38, width - 10, 38);
  ctx.fillStyle = '#b98256';
  ctx.fillRect(-width / 2, -43, width, 7);

  const colors = ['#f87e8c', '#ffce80', '#a8da9a', '#a99eee'];
  for (let i = 0; i < colors.length; i++) {
    const jarX = -49 + i * 32;
    ctx.fillStyle = '#ecd9b3';
    ctx.beginPath();
    ctx.roundRect(jarX - 9, -66, 18, 22, 4);
    ctx.fill();
    ctx.fillStyle = colors[i];
    for (const [dx, dy] of [[-4, 0], [4, 5], [-2, 9]]) {
      ctx.beginPath();
      ctx.arc(jarX + dx, -59 + dy, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#634640';
    ctx.fillRect(jarX - 9, -68, 18, 4);
  }

  // Awning and hand-lettered counter sign.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#f4d9ab' : '#b95057';
    ctx.beginPath();
    ctx.roundRect(-width / 2 + i * 19, -height, 19, 24, [2, 2, 5, 5]);
    ctx.fill();
  }
  ctx.fillStyle = '#edcd9a';
  ctx.fillRect(-45, -29, 90, 23);
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#653638';
  ctx.fillText('DULCES', 0, -13);
  ctx.restore();
}
