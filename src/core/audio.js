/**
 * Standalone procedural Web Audio API sound effects (zero external assets).
 * Unlocks gracefully on first user interaction and supports instant muting.
 */

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      noiseBuffer = createNoiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx) {
    const sampleRate = audioCtx.sampleRate;
    const len = Math.floor(sampleRate * 0.45);
    const buffer = audioCtx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(next) {
    muted = Boolean(next);
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function playUiClick() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playGrapple() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    // Metallic tether zip
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.14);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Pressurized gas hiss
    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.Q.value = 1.4;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter).connect(ng).connect(c.destination);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  function playSlash(isCrit = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    if (noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(isCrit ? 1200 : 1700, now);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.16);
      const ng = c.createGain();
      ng.gain.setValueAtTime(isCrit ? 0.18 : 0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.22 : 0.14));
      src.connect(filter).connect(ng).connect(c.destination);
      src.start(now);
      src.stop(now + 0.23);
    }

    if (isCrit) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.2);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(g).connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }

  function playHit(kind, isKilled = false) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    const g = c.createGain();
    const isWeak = kind === 'weak';
    osc.type = isWeak ? 'triangle' : kind === 'armored' ? 'square' : 'sine';
    osc.frequency.setValueAtTime(isWeak ? 290 : kind === 'armored' ? 145 : 205, now);
    osc.frequency.exponentialRampToValueAtTime(isKilled ? 38 : 55, now + (isKilled ? 0.36 : 0.14));
    g.gain.setValueAtTime(isWeak ? 0.22 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isKilled ? 0.38 : 0.16));
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + (isKilled ? 0.4 : 0.17));

    if (isKilled && noiseBuffer) {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(filter).connect(ng).connect(c.destination);
      src.start(now);
      src.stop(now + 0.43);
    }
  }

  function playPosture(isHold) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHold ? 420 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(isHold ? 280 : 520, now + 0.11);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  function playOutcome(won) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const notes = won ? [293.66, 369.99, 440, 587.33] : [220, 207.65, 164.81];
    notes.forEach((freq, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.08, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
  }

  return {
    unlock,
    setMuted,
    toggleMute,
    isMuted,
    playUiClick,
    playGrapple,
    playSlash,
    playHit,
    playPosture,
    playOutcome,
  };
}
