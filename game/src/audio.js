// Synthesized sound: no audio files, every noise is made with WebAudio.
// One job: footsteps, chalk, brass, gates, and the finish fanfare.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq, delay) {
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain || 0.05, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  step() { noiseBurst(0.05, 0.025, 620); },
  bump() { tone(92, 0.09, 'triangle', 0.06, 64); },
  chalk() { noiseBurst(0.16, 0.05, 3400); tone(2100, 0.08, 'sine', 0.012, 1500); },
  key() {
    tone(1318, 0.14, 'triangle', 0.09);
    tone(1760, 0.2, 'triangle', 0.09, null, 0.09);
    tone(2637, 0.26, 'sine', 0.05, null, 0.18);
  },
  gate() {
    noiseBurst(0.5, 0.07, 420);
    tone(196, 0.45, 'sawtooth', 0.035, 147);
    tone(784, 0.3, 'triangle', 0.07, null, 0.32);
  },
  locked() { tone(220, 0.12, 'square', 0.04, 185); tone(220, 0.12, 'square', 0.04, 185, 0.15); },
  oil() { tone(523, 0.16, 'sine', 0.08, 784); tone(1046, 0.22, 'sine', 0.06, null, 0.12); },
  deadEnd() { tone(330, 0.22, 'triangle', 0.07, 247); },
  tick() { tone(1568, 0.05, 'square', 0.025); },
  win() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, 0.34, 'triangle', 0.1, null, i * 0.13));
    noiseBurst(0.7, 0.03, 5200, 0.55);
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.2));
  },
};
