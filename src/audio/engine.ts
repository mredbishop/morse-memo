import { timelineFor, type MorseTimeline, type Speed } from '../morse/timing';

export interface PlayOptions extends Speed {
  toneHz: number;
  volume: number;
  /** 0 (clear) to 3 (stormy). */
  staticLevel?: number;
  /** Slow fading, for the radio room. */
  fading?: boolean;
  silent?: boolean;
  vibration?: boolean;
}

export interface Playback {
  timeline: MorseTimeline;
  /** performance.now() when the first tone is heard. */
  startedAt: number;
  /** performance.now() when the last tone ends, as heard. */
  endsAt: number;
  /** Resolves true when it played through, false when stopped. */
  done: Promise<boolean>;
  stop: () => void;
}

const FADE = 0.005;
const LEAD = 0.06;
const STATIC_GAIN = [0, 0.06, 0.14, 0.26];

type Listener = (p: Playback | null) => void;

class AudioEngine {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private active: Playback | null = null;
  private key: { osc: OscillatorNode; gain: GainNode } | null = null;
  private listeners = new Set<Listener>();
  private chimes = new Set<OscillatorNode>();
  /** Goes up with every play or stop, so a sound that was still starting can tell it's been replaced. */
  private turn = 0;

  /** Call from a tap or key press: browsers block sound until then. */
  async unlock(): Promise<boolean> {
    try {
      if (!this.context) {
        // Where Safari supports it, this keeps sound on when an iPhone is set to silent.
        const session = (navigator as { audioSession?: { type: string } }).audioSession;
        if (session) session.type = 'playback';
        this.context = new AudioContext({ latencyHint: 'interactive' });
      }
      if (this.context.state !== 'running') {
        // Some browsers never settle resume() without a gesture.
        await Promise.race([this.context.resume(), new Promise((r) => setTimeout(r, 400))]);
      }
      return this.context.state === 'running';
    } catch {
      return false;
    }
  }

  get ready() {
    return this.context?.state === 'running';
  }

  onPlayback(listener: Listener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async play(text: string, options: PlayOptions): Promise<Playback | null> {
    this.stop();
    const turn = this.turn;
    const timeline = timelineFor(text, options);
    const running = await this.unlock();
    if (turn !== this.turn) return null;
    if (!running && !options.silent) return null;
    this.hush();

    const ctx = this.context;
    const latency = ctx && !options.silent ? ctx.outputLatency || ctx.baseLatency || 0 : 0;
    const startedAt = performance.now() + (LEAD + latency) * 1000;
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];

    if (ctx && running && !options.silent && timeline.tones.length > 0) {
      const t0 = ctx.currentTime + LEAD;
      const master = ctx.createGain();
      master.gain.value = options.volume;
      master.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.frequency.value = options.toneHz;
      const envelope = ctx.createGain();
      envelope.gain.value = 0;
      for (const tone of timeline.tones) {
        const from = t0 + tone.start;
        const to = from + tone.duration;
        envelope.gain.setValueAtTime(0, from);
        envelope.gain.linearRampToValueAtTime(0.8, from + FADE);
        envelope.gain.setValueAtTime(0.8, to - FADE);
        envelope.gain.linearRampToValueAtTime(0, to);
      }
      osc.connect(envelope);
      nodes.push(master, envelope);
      if (options.fading) {
        const fade = ctx.createGain();
        fade.gain.value = 0.75;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.35;
        const depth = ctx.createGain();
        depth.gain.value = 0.25;
        lfo.connect(depth).connect(fade.gain);
        envelope.connect(fade).connect(master);
        lfo.start(t0);
        lfo.stop(t0 + timeline.duration + 0.2);
        sources.push(lfo);
        nodes.push(fade, depth);
      } else envelope.connect(master);
      osc.start(t0);
      osc.stop(t0 + timeline.duration + 0.05);
      sources.push(osc);

      const level = STATIC_GAIN[options.staticLevel ?? 0] ?? 0;
      if (level > 0) {
        const hiss = ctx.createBufferSource();
        hiss.buffer = this.noiseBuffer(ctx);
        hiss.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.5;
        const gain = ctx.createGain();
        const start = ctx.currentTime;
        const end = t0 + timeline.duration;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(level, t0);
        gain.gain.setValueAtTime(level, end + 0.1);
        gain.gain.linearRampToValueAtTime(0, end + 0.35);
        hiss.connect(filter).connect(gain).connect(master);
        hiss.start(start);
        hiss.stop(end + 0.4);
        sources.push(hiss);
        nodes.push(filter, gain);
      }
    }

    if (options.vibration && 'vibrate' in navigator) navigator.vibrate(vibrationPattern(timeline));

    let finish: (completed: boolean) => void = () => {};
    const done = new Promise<boolean>((resolve) => (finish = resolve));
    const endsAt = startedAt + timeline.duration * 1000;
    const cleanup = () => {
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          // Already stopped.
        }
        s.disconnect();
      }
      for (const n of nodes) n.disconnect();
    };
    const release = () => {
      if (this.active !== playback) return;
      this.active = null;
      this.listeners.forEach((l) => l(null));
    };
    // Only notices the end; the tones themselves run on the audio clock.
    const endTimer = setTimeout(() => {
      finish(true);
      release();
    }, endsAt - performance.now());
    const cleanTimer = setTimeout(cleanup, endsAt - performance.now() + 600);

    const playback: Playback = {
      timeline,
      startedAt,
      endsAt,
      done,
      stop: () => {
        clearTimeout(endTimer);
        clearTimeout(cleanTimer);
        cleanup();
        if (options.vibration && 'vibrate' in navigator) navigator.vibrate(0);
        finish(false);
        release();
      },
    };
    this.active = playback;
    this.listeners.forEach((l) => l(playback));
    return playback;
  }

  stop() {
    this.turn++;
    this.active?.stop();
    this.keyUp();
  }

  keyDown(toneHz: number, volume: number) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') {
      void this.unlock();
      return;
    }
    this.keyUp();
    this.hush();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = toneHz;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.8 * volume, ctx.currentTime + FADE);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    this.key = { osc, gain };
  }

  keyUp() {
    const ctx = this.context;
    if (!this.key || !ctx) return;
    const { osc, gain } = this.key;
    this.key = null;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    osc.stop(now + FADE * 2);
    osc.onended = () => gain.disconnect();
  }

  /** Cuts off any chime, so it never runs into Morse. */
  private hush() {
    for (const osc of this.chimes) osc.stop();
    this.chimes.clear();
  }

  /** Soft marimba-like notes, so they never sound like Morse. */
  effect(name: 'correct' | 'missed' | 'complete' | 'fanfare', volume: number) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || volume <= 0 || this.active) return;
    const notes = {
      correct: [784, 1175],
      missed: [233, 196],
      complete: [523, 659, 784, 1047],
      fanfare: [392, 523, 659, 784, 1047, 1319],
    }[name];
    notes.forEach((hz, i) => {
      const at = ctx.currentTime + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.35 * volume, at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.4);
      this.chimes.add(osc);
      osc.onended = () => this.chimes.delete(osc);
    });
  }

  private noiseBuffer(ctx: AudioContext) {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }
}

/** On, off, on… in milliseconds, for navigator.vibrate. */
export function vibrationPattern({ tones }: MorseTimeline): number[] {
  return tones.flatMap((t, i) => {
    const next = tones[i + 1];
    const on = Math.round(t.duration * 1000);
    return next ? [on, Math.round((next.start - t.start - t.duration) * 1000)] : [on];
  });
}

export const engine = new AudioEngine();
