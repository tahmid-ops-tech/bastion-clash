(function () {
  window.BC = window.BC || {};

  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'sine', vol = 0.08, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.06, filterFreq = 800, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  const SFX = {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    click: () => tone(520, 620, 0.05, 'triangle', 0.05),
    place: () => {
      tone(190, 95, 0.12, 'triangle', 0.12);
      noise(0.08, 0.05, 500);
    },
    collectGold: () => {
      tone(880, 1175, 0.09, 'sine', 0.08);
      tone(1320, 1760, 0.14, 'sine', 0.07, 0.06);
    },
    collectElixir: () => {
      tone(660, 990, 0.11, 'triangle', 0.08);
      tone(990, 1480, 0.14, 'sine', 0.06, 0.05);
    },
    gem: () => {
      tone(1046, 1046, 0.08, 'sine', 0.07, 0);
      tone(1318, 1318, 0.08, 'sine', 0.07, 0.05);
      tone(1568, 1568, 0.11, 'sine', 0.08, 0.1);
      tone(2093, 2200, 0.22, 'triangle', 0.07, 0.15);
    },
    deploy: () => tone(340, 520, 0.08, 'triangle', 0.07),
    cannon: () => {
      tone(150, 42, 0.18, 'sawtooth', 0.06);
      noise(0.14, 0.07, 450);
    },
    arrow: () => tone(1100, 450, 0.05, 'triangle', 0.03),
    mortar: () => {
      tone(110, 34, 0.28, 'sine', 0.09);
      noise(0.24, 0.09, 320);
    },
    arcane: () => tone(680, 1240, 0.1, 'sine', 0.05),
    destroy: () => {
      noise(0.26, 0.1, 600);
      tone(130, 36, 0.24, 'sawtooth', 0.06);
    },
    victory: () => {
      [523, 659, 784, 1046].forEach((n, i) => {
        tone(n, n, 0.25, 'triangle', 0.08, i * 0.09);
      });
    },
    thunder: () => {
      noise(0.35, 0.14, 700);
      tone(220, 45, 0.3, 'sawtooth', 0.08);
    },
    heal: () => {
      tone(660, 1180, 0.28, 'sine', 0.07);
      tone(880, 1480, 0.32, 'triangle', 0.05, 0.05);
    },
    rage: () => {
      tone(260, 520, 0.25, 'sawtooth', 0.07);
      tone(390, 780, 0.25, 'triangle', 0.06, 0.06);
    },
    error: () => tone(180, 130, 0.14, 'sawtooth', 0.06),
  };

  window.BC.SFX = SFX;
})();
