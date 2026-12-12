// Procedural WebAudio sounds: no audio files, nothing to load offline.
// Short synthesized cues make pickups, keys, bombs and the finish land;
// M mutes. The context is created on first use (a user gesture), which
// is what browsers require before any sound may play.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    pickup() { tone(880, 0.12, 'sine', 0.10); tone(1320, 0.16, 'sine', 0.08, 0.06); },
    key() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.07)); },
    hurt() { tone(220, 0.28, 'sawtooth', 0.10, 0, 90); },
    locked() { tone(180, 0.14, 'square', 0.07); tone(150, 0.18, 'square', 0.07, 0.12); },
    bomb() { tone(120, 0.5, 'sawtooth', 0.16, 0, 38); tone(60, 0.6, 'sine', 0.18, 0, 30); },
    clear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, i * 0.11)); },
    over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, i * 0.16)); },
    step() { tone(140 + Math.random() * 40, 0.05, 'sine', 0.025); },
  };
}
