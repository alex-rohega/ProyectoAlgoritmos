let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'square',
  gainPeak = 0.045,
  delaySec = 0
) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio errors
  }
}

const SCALE_NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];

export function playAssignSound(colorIndex: number) {
  const freq = SCALE_NOTES[Math.max(0, colorIndex) % SCALE_NOTES.length];
  playTone(freq, 0.09, 'square', 0.04);
}

export function playConflictSound() {
  playTone(170, 0.09, 'sawtooth', 0.035);
}

export function playBacktrackSound() {
  playTone(392, 0.07, 'triangle', 0.045, 0);
  playTone(293.66, 0.09, 'triangle', 0.04, 0.06);
}

export function playVictoryFanfare() {
  // Festive Jingle Bells arcade motif!
  playTone(659.25, 0.1, 'square', 0.04, 0);
  playTone(659.25, 0.1, 'square', 0.04, 0.11);
  playTone(659.25, 0.18, 'square', 0.045, 0.22);
  playTone(783.99, 0.12, 'square', 0.04, 0.42);
  playTone(1046.5, 0.24, 'square', 0.05, 0.56);
}
