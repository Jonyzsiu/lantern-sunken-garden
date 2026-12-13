// Tiny original WebAudio voice: drips, chimes and a low garden drone.
let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, type = 'sine', gain = 0.08, delay = 0, slide = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + seconds);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export const sound = {
  step() { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.018); },
  bump() { tone(86, 0.14, 'sine', 0.07, 0, -28); },
  moth() { tone(1174, 0.22, 'sine', 0.06); tone(1568, 0.3, 'sine', 0.045, 0.07); },
  key() { [659, 880, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.07, i * 0.09)); },
  oil() { tone(392, 0.2, 'sine', 0.06, 0, 196); },
  hammer() { tone(64, 0.28, 'square', 0.05, 0, -20); tone(1200, 0.08, 'square', 0.02); },
  pulse() { tone(523, 0.7, 'sine', 0.06, 0, 523); },
  shrine() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.4, 'sine', 0.05, i * 0.06)); },
  locked() { tone(146, 0.2, 'triangle', 0.07); tone(146, 0.2, 'triangle', 0.07, 0.16); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, 'triangle', 0.075, i * 0.12)); },
  tide() { tone(98, 1.1, 'sine', 0.07, 0, -30); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
