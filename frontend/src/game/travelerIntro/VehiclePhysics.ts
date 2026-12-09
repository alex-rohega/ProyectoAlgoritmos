import { clamp, smooth } from './introConfig';

export interface VehicleMotion { x: number; velocity: number; acceleration: number; distance: number; braking: number; pitch: number; heave: number; ignition: number; departed: boolean }
export const CAR_PARK_X = 760;
export const CAR_STOP = 3.25;
export const CAR_DOOR = { open: 3.45, opened: 4.05, close: 6.9, closed: 7.45 };
// Quartic stop: analytical position, velocity and acceleration agree; end v/a are zero.
export function arrivalMotion(time: number): VehicleMotion {
  const duration = 2.6, p = clamp((time - .65) / duration), distance = 1580;
  const q = 2 * p - 2 * p ** 3 + p ** 4;
  const v = time > .65 && time < CAR_STOP ? distance / duration * (2 - 6 * p ** 2 + 4 * p ** 3) : 0;
  const a = time > .65 && time < CAR_STOP ? distance / duration ** 2 * (-12 * p + 12 * p ** 2) : 0;
  // Normalize q so the end pose lands exactly at the parking mark.
  const x = CAR_PARK_X - distance + distance * q;
  const settle = time > CAR_STOP ? Math.exp(-(time - CAR_STOP) * 6) * Math.sin((time - CAR_STOP) * 14) : 0;
  return { x, velocity: v, acceleration: a, distance: x - (CAR_PARK_X - distance), braking: time > 1.3 && time < 3.5 ? clamp(-a / 700) : 0,
    pitch: clamp(-a / 40000, 0, .018) + settle * .004, heave: clamp(-a / 260, 0, 3) + settle * 1.8, ignition: 1, departed: false };
}
export const DEPARTURES = [0.15, .95, 1.85, 2.8, 3.85, 4.8];
export function departureMotion(time: number, index: number, parkedX: number): VehicleMotion {
  const t = Math.max(0, time - DEPARTURES[index] - .45), acceleration = 480 + index * 38;
  const x = parkedX + .5 * acceleration * t * t;
  return { x, velocity: acceleration * t, acceleration: t > 0 ? acceleration : 0, distance: x - parkedX,
    braking: 0, pitch: -.012 * smooth(t / .25), heave: Math.sin(t * 28) * Math.exp(-t * 1.5),
    ignition: smooth((time - DEPARTURES[index]) / .2), departed: x > 2500 };
}
export function doorOpening(t: number) { return smooth((t - CAR_DOOR.open) / (CAR_DOOR.opened - CAR_DOOR.open)) * (1 - smooth((t - CAR_DOOR.close) / (CAR_DOOR.closed - CAR_DOOR.close))); }
