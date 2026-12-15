// Procedural sound: no files, no network, no samples. A single AudioContext is created lazily on the
// first pointer or key gesture (browsers require that), then every cue is a short oscillator with a
// gain envelope. Muting silences the master gain without tearing anything down.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return null;
    try {
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
    } catch {
      context = null;
      master = null;
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function note(freq, at, duration, options = {}) {
    const { type = 'sine', gain = 0.5, endFreq = null } = options;
    if (context === null || master === null) return;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), at);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), at + duration);
    }
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env);
    env.connect(master);
    osc.start(at);
    osc.stop(at + duration + 0.03);
  }

  function play(name) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.01;

    if (name === 'find') {
      // Rising two-note chime: the small reward for spotting a change.
      note(659.25, t, 0.16, { type: 'triangle', gain: 0.5 });
      note(987.77, t + 0.1, 0.3, { type: 'triangle', gain: 0.42 });
      note(1318.51, t + 0.2, 0.24, { type: 'sine', gain: 0.18 });
    } else if (name === 'wrong') {
      // Low thud with a short downward slide.
      note(160, t, 0.26, { type: 'sine', gain: 0.55, endFreq: 58 });
      note(90, t + 0.02, 0.3, { type: 'triangle', gain: 0.3, endFreq: 46 });
    } else if (name === 'tick') {
      note(1180, t, 0.045, { type: 'square', gain: 0.09 });
    } else if (name === 'hint') {
      note(880, t, 0.12, { type: 'sine', gain: 0.22 });
      note(1174.66, t + 0.08, 0.16, { type: 'sine', gain: 0.18 });
    } else if (name === 'set-complete') {
      // Four-note fanfare, then a held fifth.
      const steps = [523.25, 659.25, 783.99, 1046.5];
      steps.forEach((freq, index) => {
        note(freq, t + index * 0.11, 0.3, { type: 'triangle', gain: 0.36 });
      });
      note(1567.98, t + 0.46, 0.7, { type: 'sine', gain: 0.2 });
    } else if (name === 'final') {
      const steps = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      steps.forEach((freq, index) => {
        note(freq, t + index * 0.1, 0.42, { type: 'triangle', gain: 0.32 });
      });
      note(783.99, t + 0.55, 0.9, { type: 'sine', gain: 0.16 });
      note(1046.5, t + 0.55, 0.9, { type: 'sine', gain: 0.14 });
    } else if (name === 'time-out') {
      note(392, t, 0.3, { type: 'triangle', gain: 0.32 });
      note(311.13, t + 0.18, 0.36, { type: 'triangle', gain: 0.3 });
      note(233.08, t + 0.38, 0.5, { type: 'sine', gain: 0.26 });
    }
  }

  function toggleMute() {
    muted = !muted;
    if (master !== null) {
      master.gain.setTargetAtTime(muted ? 0 : 0.22, context.currentTime, 0.02);
    }
    return muted;
  }

  return {
    unlock,
    play,
    toggleMute,
    isMuted: () => muted,
  };
}
