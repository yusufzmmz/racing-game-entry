// Synthesised sound, no audio files: an engine hum that follows speed, a
// countdown beep, a boost whoosh and a finish fanfare. Everything is guarded:
// headless screenshot runs have no audio and must never throw.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function beep(freq, seconds, when = 0) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }
  return {
    /** Engine hum follows speed 0..1; call every frame, 0 silences it. */
    engine(level) {
      if (!ensure()) return;
      try {
        if (ctx.state === 'suspended') void ctx.resume();
        engine.frequency.value = 55 + level * 190;
        engineGain.gain.value = 0.02 + level * 0.05;
      } catch {
        // Ignore.
      }
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.15);
    },
    boost() {
      beep(220, 0.5);
      beep(330, 0.5, 0.08);
    },
    finish() {
      beep(523, 0.18);
      beep(659, 0.18, 0.16);
      beep(784, 0.4, 0.32);
    },
    click() {
      beep(660, 0.06);
    },
  };
}
