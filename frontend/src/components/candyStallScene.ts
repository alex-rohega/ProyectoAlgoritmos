import { CANDY_STALL, classroomDoor } from './classroomRenderer';

export const YOUNG_MIGUEL = {
  x: CANDY_STALL.x + CANDY_STALL.width / 2 + 24,
  y: CANDY_STALL.y + 13,
};

export type LawyerChoice = 'yes' | 'no';
export const POLICE_ARRIVAL_AT = 14.3;
export const POLICE_SIREN_DURATION = 5;
export const LAWYER_DECISION_AT = POLICE_ARRIVAL_AT + POLICE_SIREN_DURATION + 0.2;

const ENTER_AT = 1.3;
const ARRIVE_AT = 5;
const BUY_AT = 6.4;
const LEAVE_AT = 7.9;
const EXIT_AT = 11.3;
const RETURN_AT = 12.4;
const APPROACH_AT = 18.5;
const FRIGHT_AT = POLICE_ARRIVAL_AT + 0.85;
const LAWYER_ARRIVAL = 3.7;
const ESCORT_START = 11.6;
const ESCORT_END = 15.3;
const SECOND_SALE_START = ESCORT_END + 1.35;
const SECOND_SALE_END = ESCORT_END + 2.1;
const STUDENT_LEAVE_AT = SECOND_SALE_END + 0.45;
const STUDENT_EXIT_AT = STUDENT_LEAVE_AT + 3.7;
const LAWYER_COUNTER = { x: CANDY_STALL.x, y: CANDY_STALL.y - 9 };
const SECOND_PURCHASE = { x: CANDY_STALL.x + 56, y: CANDY_STALL.y + 44 };

type Point = { x: number; y: number };
type Actor = Point & { direction: -1 | 1; moving: boolean };
type SceneLine = { actor: Point; text: string };

function progress(time: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (time - start) / (end - start)));
}

function throughDoor(door: Point, destination: Point, fraction: number, exiting = false): Actor {
  const position = exiting ? 1 - fraction : fraction;
  const aisle = door.x - 18;
  const fromDoor = Math.min(position / 0.52, 1);
  const alongCounter = Math.max((position - 0.52) / 0.48, 0);
  return {
    x: door.x + (aisle - door.x) * fromDoor + (destination.x - aisle) * alongCounter,
    y: door.y + (destination.y - door.y) * fromDoor,
    direction: exiting ? 1 : -1,
    moving: fraction < 1,
  };
}

export function getCandyStallScene(time: number, width: number, choice: LawyerChoice | null = null) {
  const door = classroomDoor(width);
  const counter = { x: YOUNG_MIGUEL.x + 52, y: CANDY_STALL.y + 36 };
  const witness = { x: counter.x + 76, y: counter.y + 25 };
  const police = { x: counter.x + 8, y: counter.y - 5 };
  const attorney = { x: counter.x + 62, y: counter.y - 12 };

  let student: Actor | null = null;
  let officer: Actor | null = null;
  let lawyer: Actor | null = null;
  let miguel: Actor | null = { ...YOUNG_MIGUEL, direction: 1, moving: false };
  let line: SceneLine | null = null;
  let lawyerExchange: number | null = null;
  let lawyerTakeover = false;
  let arrestingMiguel = false;

  if (time >= ENTER_AT && time < EXIT_AT) {
    const leaving = time >= LEAVE_AT;
    student = throughDoor(
      door, counter,
      leaving ? progress(time, LEAVE_AT, EXIT_AT) : progress(time, ENTER_AT, ARRIVE_AT),
      leaving,
    );
    if (time >= ARRIVE_AT - 1.6 && time < BUY_AT) {
      line = { actor: student, text: '¡Hola! Me llamo Omar. ¿Me vendés un dulce?' };
    } else if (time >= BUY_AT + 0.75 && time < LEAVE_AT + 0.65) {
      line = { actor: student, text: '¡Gracias, Miguelito!' };
    }
  } else if (time >= RETURN_AT) {
    // The student waits by the doorway to report the sale, then leads the officer in.
    const reportProgress = 0.24 * progress(time, RETURN_AT, RETURN_AT + 0.8);
    const followProgress = 0.76 * progress(time, POLICE_ARRIVAL_AT, APPROACH_AT);
    student = throughDoor(door, witness, reportProgress + followProgress);
    student.moving = time < RETURN_AT + 0.8 ||
      (time >= POLICE_ARRIVAL_AT && time < APPROACH_AT);
    if (time >= RETURN_AT + 0.8 && time < FRIGHT_AT) {
      line = { actor: student, text: 'Oficial, Miguelito está vendiendo dulces.' };
    }
    if (time >= POLICE_ARRIVAL_AT) {
      officer = throughDoor(door, police, progress(time, POLICE_ARRIVAL_AT, APPROACH_AT));
    }
  }

  const frightAge = Math.max(0, time - FRIGHT_AT);
  if (officer && time >= FRIGHT_AT && frightAge < 1.45) {
    line = { actor: YOUNG_MIGUEL, text: '¡Ay, la policía!' };
  }

  if (time >= LAWYER_DECISION_AT && choice === 'yes') {
    const afterChoice = time - LAWYER_DECISION_AT;
    lawyer = throughDoor(door, attorney, progress(afterChoice, 0, LAWYER_ARRIVAL));
    if (afterChoice >= LAWYER_ARRIVAL && afterChoice < 6) {
      line = { actor: lawyer, text: 'Oficial, ¿qué pasó aquí?' };
    } else if (officer && afterChoice >= 6 && afterChoice < 9) {
      line = { actor: officer, text: 'Este niño está vendiendo dulces.' };
    } else if (afterChoice >= 9 && afterChoice < ESCORT_START) {
      line = { actor: lawyer, text: 'Caíste, Miguelito.' };
    }

    if (afterChoice >= ESCORT_START) {
      arrestingMiguel = afterChoice < ESCORT_END + 0.3;
      // The officer escorts Miguel out through the same doorway.
      const walkOut = progress(afterChoice, ESCORT_START, ESCORT_END);
      const following = progress(afterChoice, ESCORT_START + 0.3, ESCORT_END + 0.3);
      officer = walkOut < 1 ? throughDoor(door, police, walkOut, true) : null;
      miguel = following < 1 ? throughDoor(door, { x: YOUNG_MIGUEL.x - 9, y: YOUNG_MIGUEL.y }, following, true) : null;
      if (officer && afterChoice < ESCORT_START + 1.75) {
        line = { actor: officer, text: 'Miguelito, quedás arrestado.' };
      }

      const takeover = progress(afterChoice, ESCORT_END - 1.4, ESCORT_END + 0.65);
      lawyer = {
        x: attorney.x + (LAWYER_COUNTER.x - attorney.x) * takeover,
        y: attorney.y + (LAWYER_COUNTER.y - attorney.y) * takeover,
        direction: -1,
        moving: takeover > 0 && takeover < 1,
      };
      const customerWalk = progress(afterChoice, ESCORT_END - 0.25, SECOND_SALE_START);
      student = {
        x: witness.x + (SECOND_PURCHASE.x - witness.x) * customerWalk,
        y: witness.y + (SECOND_PURCHASE.y - witness.y) * customerWalk,
        direction: -1,
        moving: customerWalk > 0 && customerWalk < 1,
      };
      if (afterChoice >= SECOND_SALE_START && afterChoice < SECOND_SALE_END) {
        lawyerExchange = progress(afterChoice, SECOND_SALE_START, SECOND_SALE_END);
      }
      if (takeover === 1) {
        lawyerTakeover = true;
        line = { actor: lawyer, text: 'Me quedé con el negocio 😈' };
      }
      if (afterChoice >= STUDENT_LEAVE_AT) {
        const exit = progress(afterChoice, STUDENT_LEAVE_AT, STUDENT_EXIT_AT);
        student = exit < 1 ? throughDoor(door, SECOND_PURCHASE, exit, true) : null;
      }
    }
  } else if (time >= LAWYER_DECISION_AT && choice === 'no') {
    const afterChoice = time - LAWYER_DECISION_AT;
    if (officer && afterChoice < 2.7) {
      line = { actor: officer, text: 'Está bien. Guardá los dulces, Miguelito.' };
    } else {
      const exit = progress(afterChoice, 2.7, 6.3);
      officer = exit < 1 ? throughDoor(door, police, exit, true) : null;
      student = exit < 1 ? throughDoor(door, witness, exit, true) : null;
    }
  }

  const exchange = time >= BUY_AT && time < BUY_AT + 0.75
    ? progress(time, BUY_AT, BUY_AT + 0.75)
    : null;

  return {
    student, officer, lawyer, miguel, exchange, lawyerExchange, lawyerTakeover, arrestingMiguel, line, frightAge,
    startled: officer !== null && time >= FRIGHT_AT,
    awaitingDecision: time >= LAWYER_DECISION_AT && choice === null,
  };
}

export function drawCandyVisitor(
  ctx: CanvasRenderingContext2D,
  actor: Actor,
  time: number,
  role: 'student' | 'officer' | 'lawyer'
) {
  const stride = actor.moving ? Math.sin(time * 11) : 0;
  const bounce = actor.moving ? Math.abs(stride) * 2 : 0;
  const isOfficer = role === 'officer';
  const isLawyer = role === 'lawyer';
  const skin = isLawyer ? '#f0c7a7' : '#d5ae8b';

  ctx.save();
  ctx.translate(actor.x, actor.y);
  ctx.scale(actor.direction, 1);
  ctx.fillStyle = 'rgba(12, 9, 15, 0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    const x = side * 5 + side * stride * 5;
    const lift = Math.max(0, side * stride) * 4;
    ctx.fillStyle = isOfficer ? '#172334' : isLawyer ? '#44334c' : '#426286';
    ctx.beginPath();
    ctx.roundRect(x - 4, -24 - lift, 8, 21, 3);
    ctx.fill();
    ctx.fillStyle = role === 'student' ? '#c4c4bd' : '#111820';
    ctx.beginPath();
    ctx.roundRect(x - 4, -7 - lift, 12, 6, 2.5);
    ctx.fill();
  }

  ctx.translate(0, -bounce);
  ctx.fillStyle = isOfficer ? '#253c55' : isLawyer ? '#694b72' : '#25292f';
  ctx.beginPath();
  ctx.roundRect(-13, -50, 25, 30, 6);
  ctx.fill();
  ctx.strokeStyle = isOfficer ? '#112739' : '#12161b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(5, -46);
  ctx.lineTo(5, -22);
  ctx.stroke();

  if (isOfficer) {
    ctx.fillStyle = '#111a25';
    ctx.fillRect(-12, -26, 23, 4);
    ctx.fillStyle = '#edca74';
    ctx.fillRect(5, -44, 4, 5);
    ctx.fillRect(3, -26, 4, 4);
  } else if (isLawyer) {
    ctx.fillStyle = '#ffefdf';
    ctx.beginPath();
    ctx.moveTo(0, -49);
    ctx.lineTo(10, -48);
    ctx.lineTo(6, -34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dfb678';
    ctx.fillRect(7, -41, 3, 3);
  }

  ctx.save();
  ctx.translate(-6, -46);
  ctx.rotate(stride * 0.37);
  ctx.fillStyle = isOfficer ? '#1a2d44' : isLawyer ? '#493453' : '#171b21';
  ctx.beginPath();
  ctx.roundRect(-5, 0, 10, 20, 4);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(1, 20, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = isLawyer ? '#16141b' : '#202026';
  ctx.beginPath();
  ctx.ellipse(-3, isLawyer ? -58 : -62, 16, isLawyer ? 23 : 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(3, -62, 12, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isOfficer) {
    ctx.fillStyle = '#162637';
    ctx.beginPath();
    ctx.roundRect(-16, -80, 30, 13, [5, 5, 1, 1]);
    ctx.fill();
    ctx.fillRect(-12, -70, 31, 4);
    ctx.fillStyle = '#edca74';
    ctx.fillRect(5, -78, 5, 6);
  } else if (isLawyer) {
    ctx.fillStyle = '#241e29';
    ctx.beginPath();
    ctx.ellipse(-3, -73, 16, 7, -0.32, 0, Math.PI * 2);
    ctx.ellipse(-9, -58, 6, 16, -0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfb678';
    ctx.beginPath();
    ctx.arc(-1, -55, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#202026';
    for (const [x, y, w, h] of [[-10, -72, 8, 7], [-2, -74, 10, 8], [6, -72, 8, 6], [11, -68, 6, 5], [-13, -65, 4, 8]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, -0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#1e2025';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(4, -66, 12, 7, 2);
    ctx.moveTo(4, -63);
    ctx.lineTo(-6, -64);
    ctx.stroke();
  }
  ctx.fillStyle = '#342625';
  ctx.fillRect(10, -63, 2, 2);
  ctx.restore();
}

export function drawCandySale(ctx: CanvasRenderingContext2D, step: number, fromLawyer = false) {
  const y = CANDY_STALL.y - 15 - Math.sin(step * Math.PI) * 23;
  const seller = fromLawyer ? LAWYER_COUNTER.x : YOUNG_MIGUEL.x;
  const distance = fromLawyer ? SECOND_PURCHASE.x - seller : 52;
  const x = seller + step * distance;
  ctx.save();
  ctx.fillStyle = '#f4c85c';
  ctx.beginPath();
  ctx.arc(seller + (1 - step) * distance, y - 8, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8b9f';
  ctx.fillRect(x - 5, y, 10, 6);
  ctx.fillStyle = '#ffdbb2';
  ctx.fillRect(x - 7, y + 1, 3, 4);
  ctx.fillRect(x + 4, y + 1, 3, 4);
  ctx.restore();
}

export function drawCandySceneLine(ctx: CanvasRenderingContext2D, actor: Point, text: string, worldWidth: number) {
  const y = actor.y - 109;
  ctx.save();
  ctx.font = '700 16px system-ui, sans-serif';
  const width = ctx.measureText(text).width + 24;
  const x = Math.min(worldWidth - width / 2 - 12, Math.max(width / 2 + 12, actor.x));
  ctx.fillStyle = '#fff1d2';
  ctx.strokeStyle = '#482c29';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y, width, 29, 9);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  const tail = Math.min(x + width / 2 - 13, Math.max(x - width / 2 + 13, actor.x));
  ctx.moveTo(tail + 5, y + 27);
  ctx.lineTo(actor.x - 2, y + 37);
  ctx.lineTo(tail - 8, y + 27);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#482c29';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 20);
  ctx.restore();
}
