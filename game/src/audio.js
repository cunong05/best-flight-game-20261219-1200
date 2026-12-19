// Procedural WebAudio: engine hum, ring chime, warning beep, cargo whistle
// and landing thud. No audio files, everything is generated in code.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 72;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    updateEngine(throttle, speed, flying) {
      if (!ctx || !engineOsc) return;
      const target = muted || !flying ? 0 : 0.018 + throttle * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(58 + throttle * 86 + speed * 0.22, ctx.currentTime, 0.12);
    },
    playEvent(event) {
      if (!ctx || muted) return;
      if (event === 'ring') {
        tone(880, 0.16, 'sine', 0.18);
        tone(1318, 0.24, 'sine', 0.16, null, 0.09);
      } else if (event === 'stall' || event === 'hard-contact') {
        tone(220, 0.22, 'square', 0.10);
        tone(220, 0.22, 'square', 0.10, null, 0.28);
      } else if (event === 'cargo-drop') {
        tone(1200, 0.7, 'sine', 0.10, 320);
      } else if (event === 'cargo-hit') {
        tone(660, 0.16, 'triangle', 0.18);
        tone(990, 0.28, 'triangle', 0.18, null, 0.11);
      } else if (event === 'cargo-miss') {
        tone(300, 0.35, 'triangle', 0.14, 180);
      } else if (event === 'landed') {
        tone(90, 0.4, 'sine', 0.30, 48);
        tone(523, 0.2, 'triangle', 0.16, null, 0.18);
        tone(659, 0.2, 'triangle', 0.16, null, 0.34);
        tone(784, 0.42, 'triangle', 0.18, null, 0.5);
      } else if (event === 'crash') {
        tone(140, 0.8, 'sawtooth', 0.22, 38);
      }
    },
  };
}
