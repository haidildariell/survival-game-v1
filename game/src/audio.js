// Emberfall Vale — sound, synthesized live with WebAudio. No audio files,
// no network: every effect is an oscillator or filtered noise burst.
export function createSounds() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A soft looping fire crackle, started once and kept quiet.
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.05;
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      const gain = ctx.createGain(); gain.gain.value = 0.05;
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start();
      crackleTimer = { gain };
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(); osc.stop(c.currentTime + dur);
  }

  function noise(dur, vol, freq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const buffer = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq || 1200;
    const gain = c.createGain(); gain.gain.value = vol || 0.15;
    src.connect(filter); filter.connect(gain); gain.connect(c.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (crackleTimer) crackleTimer.gain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.22, 900); tone(140, 0.08, 'triangle', 0.14, 70); },
    mine() { tone(520, 0.07, 'square', 0.07, 320); noise(0.05, 0.12, 2400); },
    pickup() { tone(660, 0.12, 'sine', 0.12, 990); },
    eat() { tone(300, 0.1, 'triangle', 0.12, 180); tone(420, 0.08, 'triangle', 0.1, 240); },
    swing() { noise(0.12, 0.1, 1800); },
    bite() { tone(110, 0.22, 'sawtooth', 0.16, 55); noise(0.15, 0.14, 500); },
    wolfDown() { tone(220, 0.3, 'sine', 0.12, 60); },
    build() { tone(196, 0.12, 'triangle', 0.14); setTimeout(() => tone(262, 0.14, 'triangle', 0.14), 90); setTimeout(() => tone(330, 0.18, 'triangle', 0.14), 180); },
    deny() { tone(160, 0.16, 'square', 0.07, 120); },
    dawn() { tone(392, 0.25, 'sine', 0.1, 523); setTimeout(() => tone(523, 0.3, 'sine', 0.1, 659), 140); },
    nightfall() { tone(220, 0.4, 'sine', 0.1, 110); },
    gameOver() { tone(330, 0.3, 'sine', 0.12, 220); setTimeout(() => tone(220, 0.5, 'sine', 0.12, 110), 260); },
    victory() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 130)); },
  };
}
