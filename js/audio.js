/** Small synthesized stall: water, paper, and a bell. No audio files. */

export function createAudio() {
  let ctx = null;
  let master = null;
  let ambience = null;
  let muted = false;
  let creakAt = 0;

  function ensure() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      startAmbience();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function startAmbience() {
    const seconds = 2;
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i += 1) {
      brown = (brown + (Math.random() * 2 - 1) * 0.035) * 0.98;
      data[i] = brown * 0.6;
    }
    ambience = ctx.createBufferSource();
    ambience.buffer = buffer;
    ambience.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    const gain = ctx.createGain();
    gain.gain.value = 0.18;
    ambience.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    ambience.start();
  }

  function setMuted(next) {
    muted = next;
    if (master) master.gain.value = next ? 0 : 0.22;
  }

  function tone(freq, dur, type, gainValue, slide) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), ctx.currentTime + dur);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  function noise(dur, gainValue, freq) {
    if (!ensure() || muted) return;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * dur);
    const buffer = ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    ensure,
    setMuted,
    playDip() {
      noise(0.18, 0.16, 500);
    },
    playEmpty() {
      noise(0.12, 0.08, 280);
    },
    playCatch(types) {
      const rank = { grass: 0, koi: 1, telescope: 2, lionhead: 3, lantern: 4 };
      const best = types.reduce((top, type) => Math.max(top, rank[type] ?? 0), 0);
      const root = [523, 587, 659, 784, 880][best];
      tone(root, 0.18, "sine", 0.12);
      tone(root * 1.5, 0.28, "sine", 0.07);
    },
    playTear() {
      noise(0.32, 0.22, 900);
      tone(240, 0.28, "triangle", 0.08, 70);
    },
    playCreak(wetness) {
      if (!ensure() || muted) return;
      const now = ctx.currentTime;
      if (now - creakAt < 0.16) return;
      creakAt = now;
      tone(160 + wetness * 380, 0.09, "sawtooth", 0.03);
    },
  };
}
