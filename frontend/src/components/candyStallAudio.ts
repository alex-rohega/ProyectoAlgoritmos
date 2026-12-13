export function playMiguelCrying(audio: AudioContext) {
  if (audio.state !== 'running') return;

  const start = audio.currentTime;
  const output = audio.createGain();
  output.gain.value = 0.16;
  output.connect(audio.destination);

  // Two vowel resonances and a trembling pitch create short, broken sobs.
  const formants = [750, 1350].map(frequency => {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 3;
    filter.connect(output);
    return filter;
  });
  const tremble = audio.createOscillator();
  const depth = audio.createGain();
  tremble.frequency.value = 7;
  depth.gain.value = 24;
  tremble.connect(depth);

  const sobs = [0.15, 0.65, 1.25, 1.9, 2.55, 3.2];
  let remaining = sobs.length;
  for (const [index, offset] of sobs.entries()) {
    const at = start + offset;
    const voice = audio.createOscillator();
    const volume = audio.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(420 + index % 2 * 60, at);
    voice.frequency.linearRampToValueAtTime(650, at + 0.12);
    voice.frequency.exponentialRampToValueAtTime(310, at + 0.52);
    depth.connect(voice.frequency);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(1, at + 0.06);
    volume.gain.linearRampToValueAtTime(0.7, at + 0.2);
    volume.gain.linearRampToValueAtTime(0, at + 0.55);
    voice.connect(volume);
    for (const filter of formants) volume.connect(filter);
    voice.addEventListener('ended', () => {
      depth.disconnect(voice.frequency);
      voice.disconnect();
      volume.disconnect();
      if (--remaining === 0) {
        for (const filter of formants) filter.disconnect();
        output.disconnect();
      }
    }, { once: true });
    voice.start(at);
    voice.stop(at + 0.55);
  }
  tremble.addEventListener('ended', () => {
    tremble.disconnect();
    depth.disconnect();
  }, { once: true });
  tremble.start(start);
  tremble.stop(start + 3.8);
}

export function playLawyerTakeover(audio: AudioContext) {
  if (audio.state !== 'running') return;

  const start = audio.currentTime;
  const output = audio.createDynamicsCompressor();
  output.threshold.value = -12;
  output.knee.value = 12;
  output.ratio.value = 5;
  output.attack.value = 0.005;
  output.release.value = 0.25;
  output.connect(audio.destination);

  const strings = audio.createBiquadFilter();
  strings.type = 'lowpass';
  strings.frequency.value = 1500;
  strings.Q.value = 0.6;
  strings.connect(output);

  let activeSources = 0;
  const schedule = (source: AudioScheduledSourceNode, at: number, end: number, nodes: AudioNode[]) => {
    activeSources++;
    source.addEventListener('ended', () => {
      source.disconnect();
      for (const node of nodes) node.disconnect();
      if (--activeSources === 0) {
        strings.disconnect();
        output.disconnect();
      }
    }, { once: true });
    source.start(at);
    source.stop(end);
  };

  // Layer a sharp crack over rolling low-frequency noise for three thunderclaps.
  const thunderDuration = 3.2;
  const thunder = audio.createBuffer(1, Math.ceil(audio.sampleRate * thunderDuration), audio.sampleRate);
  const samples = thunder.getChannelData(0);
  let rumble = 0;
  for (let i = 0; i < samples.length; i++) {
    const time = i / audio.sampleRate;
    const noise = Math.random() * 2 - 1;
    rumble = (rumble + noise * 0.035) / 1.035;
    const rolling = 0.65 + 0.2 * Math.sin(time * 23) + 0.15 * Math.sin(time * 41);
    samples[i] = rumble * 3.5 * rolling + noise * 0.5 * Math.exp(-time * 26);
  }
  for (const [index, offset] of [0, 3.1, 6.3].entries()) {
    const at = start + offset;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const volume = audio.createGain();
    const pan = audio.createStereoPanner();
    source.buffer = thunder;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(4200, at);
    filter.frequency.exponentialRampToValueAtTime(160, at + thunderDuration);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(1, at + 0.012);
    volume.gain.exponentialRampToValueAtTime(0.45, at + 0.18);
    volume.gain.linearRampToValueAtTime(0.65, at + 0.4);
    volume.gain.exponentialRampToValueAtTime(0.001, at + thunderDuration);
    pan.pan.value = index === 1 ? 0.3 : -0.3;
    source.connect(filter);
    filter.connect(volume);
    volume.connect(pan);
    pan.connect(output);
    schedule(source, at, at + thunderDuration, [filter, volume, pan]);
  }

  const note = (pitch: number, offset: number, duration: number, gain: number, type: OscillatorType) => {
    const at = start + offset;
    const end = at + duration;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(gain, at + 0.04);
    volume.gain.linearRampToValueAtTime(gain * 0.65, at + 0.14);
    volume.gain.setValueAtTime(gain * 0.65, end - 0.18);
    volume.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(volume);
    volume.connect(strings);
    schedule(oscillator, at, end, [volume]);
  };

  // Low minor chords, a pulsing bass and a descending harmonic-minor villain motif.
  const chords = [
    [36, 48, 51, 55],
    [32, 44, 48, 51],
    [29, 41, 44, 48],
    [31, 43, 47, 50],
    [36, 48, 51, 55],
  ];
  const melody = [72, 71, 68, 67, 63, 62, 59, 60];
  for (const [bar, chord] of chords.entries()) {
    const offset = bar * 2.2;
    for (const pitch of chord.slice(1)) note(pitch, offset, bar === 4 ? 2.8 : 2.1, 0.075, 'sawtooth');
    for (let beat = 0; beat < 4; beat++) note(chord[0], offset + beat * 0.55, 0.5, 0.16, 'triangle');
    if (bar < 4) {
      note(melody[bar * 2], offset + 0.55, 0.85, 0.1, 'sawtooth');
      note(melody[bar * 2 + 1], offset + 1.65, 0.5, 0.1, 'sawtooth');
    }
  }
}
