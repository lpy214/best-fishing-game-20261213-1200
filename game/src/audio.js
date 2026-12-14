// Every sound is synthesised with WebAudio — no audio files, no network.
// A soft lake bed (filtered noise), plips, a bite chime, reel clicks, catch jingle.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startLakeBed();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Gentle lapping water: looped noise through a slowly wandering low-pass filter.
function startLakeBed() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 160;
  lfo.connect(lfoGain).connect(filter.frequency);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, vol, type = 'bandpass', delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  castCharge() { tone(180, 0.25, 'triangle', 0.05, 320); },
  castWhoosh() { noiseBurst(0.35, 1400, 0.12); },
  splash(big = false) {
    noiseBurst(big ? 0.5 : 0.28, big ? 700 : 1100, big ? 0.3 : 0.16, 'lowpass');
    tone(big ? 240 : 420, 0.18, 'sine', 0.1, 120);
  },
  nibble() { tone(880, 0.09, 'sine', 0.07, 620); },
  bite() { tone(1320, 0.14, 'triangle', 0.22); tone(1760, 0.2, 'triangle', 0.18, null, 0.07); },
  hook() { noiseBurst(0.15, 900, 0.2); tone(520, 0.16, 'triangle', 0.16, 780); },
  reelClick() { noiseBurst(0.03, 2600, 0.05, 'highpass'); },
  strain() { tone(90, 0.2, 'sawtooth', 0.045, 70); },
  snap() { noiseBurst(0.12, 3200, 0.25, 'highpass'); tone(900, 0.3, 'sine', 0.12, 200); },
  escape() { tone(600, 0.35, 'sine', 0.12, 240); },
  caught(rare = false) {
    const notes = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((f, i) => tone(f, 0.32, 'triangle', 0.18, null, i * 0.11));
  },
  coin() { tone(1568, 0.12, 'square', 0.06); tone(2093, 0.22, 'square', 0.06, null, 0.07); },
  buy() { tone(784, 0.15, 'triangle', 0.14); tone(1175, 0.25, 'triangle', 0.14, null, 0.09); },
  denied() { tone(220, 0.2, 'square', 0.07, 180); },
  uiClick() { tone(700, 0.06, 'triangle', 0.06); },
  dayEnd() { [392, 330, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.22)); },
};
