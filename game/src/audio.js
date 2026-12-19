// All sound is synthesised live with oscillators: a propeller engine hum
// that follows the throttle, a clean chime for threading a slot, a crunch
// for clipping rock. No audio files, nothing fetched.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    // throttle 0..1, boost adds a hard edge, flying=false silences the prop.
    engine(throttle, boost, flying) {
      if (!ctx || !engineGain) return;
      const t = ctx.currentTime;
      const target = muted || !flying ? 0 : 0.018 + throttle * 0.035 + (boost ? 0.02 : 0);
      engineGain.gain.setTargetAtTime(target, t, 0.08);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 58 + (boost ? 26 : 0), t, 0.08);
    },
    pass(streak) {
      tone(660 + Math.min(streak, 6) * 60, 0.16, 'sine', 0.12);
      tone(990 + Math.min(streak, 6) * 60, 0.22, 'sine', 0.08);
    },
    clip() {
      tone(140, 0.28, 'square', 0.16, 55);
      tone(90, 0.34, 'sawtooth', 0.14, 40);
    },
    gust() { tone(300, 0.5, 'triangle', 0.05, 520); },
    touchdown(good) {
      if (good) { tone(523, 0.2, 'sine', 0.12); tone(659, 0.2, 'sine', 0.12); tone(784, 0.4, 'sine', 0.14); }
      else tone(180, 0.5, 'square', 0.14, 60);
    },
    click() { tone(440, 0.06, 'triangle', 0.06); },
  };
}
