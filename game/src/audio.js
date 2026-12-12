// Tiny synthesized sound effects with WebAudio — no audio files, no network.
let context = null;
let muted = false;

export function unlockAudio() {
  if (!context) {
    try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { context = null; }
  }
  if (context && context.state === 'suspended') context.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const amp = context.createGain();
  const start = context.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(context.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playCue(name) {
  if (!context || muted) return;
  if (name === 'shard') { tone(880, 0, 0.22); tone(1318, 0.09, 0.3); tone(1760, 0.18, 0.36, 'sine', 0.08); }
  else if (name === 'exit') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.42, 'triangle', 0.14)); }
  else if (name === 'caught') { tone(220, 0, 0.4, 'sawtooth', 0.07); tone(155, 0.12, 0.5, 'sawtooth', 0.07); }
  else if (name === 'snare') { tone(340, 0, 0.14, 'square', 0.05); tone(240, 0.08, 0.18, 'square', 0.05); }
  else if (name === 'pulse') { tone(659, 0, 0.3, 'sine', 0.09); tone(988, 0.1, 0.34, 'sine', 0.07); }
  else if (name === 'chalk') { tone(1200, 0, 0.07, 'triangle', 0.06); }
  else if (name === 'click') { tone(740, 0, 0.09, 'triangle', 0.08); }
}
