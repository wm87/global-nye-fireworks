/**
 * Feuerwerks-Sound per Web Audio API, komplett synthetisch (keine Audiodateien).
 * Ein gemeinsamer Rausch-Puffer und ein Kompressor halten es günstig und verhindern Übersteuern.
 */

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let enabled = true;
let lastBoom = 0;
let lastCrackle = 0;

function ensureContext(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 6;
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    const length = Math.floor(ctx.sampleRate * 1.5);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function output(c: AudioContext, pan: number): AudioNode {
  const dest = master as GainNode;
  if (typeof c.createStereoPanner !== 'function') return dest;
  const panner = c.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  panner.connect(dest);
  return panner;
}

interface NoiseOpts {
  when: number;
  dur: number;
  type: BiquadFilterType;
  from: number;
  to?: number;
  vol: number;
  attack?: number;
}

function noise(c: AudioContext, dst: AudioNode, o: NoiseOpts): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = o.type;
  filter.frequency.setValueAtTime(o.from, o.when);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, o.when + o.dur);
  const gain = c.createGain();
  if (o.attack) {
    gain.gain.setValueAtTime(0.0001, o.when);
    gain.gain.exponentialRampToValueAtTime(o.vol, o.when + o.attack);
  } else {
    gain.gain.setValueAtTime(o.vol, o.when);
  }
  gain.gain.exponentialRampToValueAtTime(0.001, o.when + o.dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dst);
  src.start(o.when, Math.random() * 0.9, o.dur + 0.05);
}

export const sound = {
  /** Dumpfer Knall mit Druckwelle und Nachknistern. `pan`: -1 (links) bis 1 (rechts). */
  playBoom(volume = 0.25, pan = 0): void {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    if (now - lastBoom < 0.03) return;
    lastBoom = now;
    const dst = output(c, pan);

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.5);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(dst);
    osc.start(now);
    osc.stop(now + 0.65);

    noise(c, dst, { when: now, dur: 0.45, type: 'lowpass', from: 800, to: 110, vol: volume * 0.9 });
    noise(c, dst, { when: now + 0.04, dur: 0.9, type: 'bandpass', from: 2000 + Math.random() * 1500, vol: volume * 0.22, attack: 0.05 });
  },

  playCrackle(volume = 0.04, pan = 0): void {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    if (now - lastCrackle < 0.035) return;
    lastCrackle = now;
    noise(c, output(c, pan), { when: now, dur: 0.07, type: 'highpass', from: 3200 + Math.random() * 2500, vol: volume });
  },

  setEnabled(on: boolean): void {
    enabled = on;
    if (!on && ctx) void ctx.suspend().catch(() => undefined);
  },

  isEnabled: (): boolean => enabled,
};
