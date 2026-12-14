// Synthesized WebAudio SFX and a quiet dusk pad — no audio files, all oscillators.
export function createAudio() {
  let ctx = null, master = null, muted = false, padStarted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      startPad();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  function startPad() {
    if (padStarted || !ctx) return;
    padStarted = true;
    const g = ctx.createGain(); g.gain.value = muted ? 0 : 0.035; g.connect(master);
    [110, 164.8, 220, 261.6].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.07 + i * 0.03; lg.gain.value = 0.012;
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); o.start(); lfo.start();
    });
    createAudio._padGain = g;
  }
  return {
    unlock: ensure,
    toggleMute() {
      muted = !muted;
      if (createAudio._padGain) createAudio._padGain.gain.value = muted ? 0 : 0.035;
      return muted;
    },
    get muted() { return muted; },
    select() { tone(660, 0.09, 'triangle', 0.12, 880); },
    move() { noise(0.08, 0.05, 500); tone(220, 0.07, 'sine', 0.05, 180); },
    sword() { noise(0.16, 0.2, 2600); tone(880, 0.14, 'sawtooth', 0.06, 220); },
    bow() { noise(0.12, 0.14, 3400); tone(1200, 0.1, 'triangle', 0.08, 500); },
    magic() { tone(520, 0.35, 'sawtooth', 0.1, 90); noise(0.3, 0.16, 900); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.12, null, i * 0.09)); },
    hurt() { tone(160, 0.18, 'square', 0.1, 80); },
    miss() { noise(0.14, 0.08, 2000); },
    death() { tone(320, 0.5, 'triangle', 0.16, 55); noise(0.4, 0.1, 400); },
    levelup() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.32, 'triangle', 0.14, null, i * 0.1)); },
    turn() { tone(392, 0.22, 'triangle', 0.12); tone(587, 0.3, 'triangle', 0.12, null, 0.14); },
    victory() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.16, null, i * 0.16)); },
    defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, null, i * 0.24)); },
    click() { tone(740, 0.06, 'triangle', 0.09); },
  };
}
