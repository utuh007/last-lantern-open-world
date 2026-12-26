// audio-ambience.js — procedural WebAudio: wind, waves, birdsong, footsteps,
// quest chimes and a soft plucked-string motif. No audio assets are loaded.
'use strict';

LL.audio = { ctx: null, master: null, muted: false };
LL.initProceduralAudio = function () {
  if (LL.audio.ctx) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    LL.audio.ctx = ctx; LL.audio.master = master;
    // wind: filtered looping noise, slow LFO on the filter
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 420; windFilter.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0.16;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 190;
    lfo.connect(lfoGain); lfoGain.connect(windFilter.frequency);
    lfo.start();
    LL.audio.windGain = windGain;
    // waves: slower swell on a second noise voice
    const waveSrc = ctx.createBufferSource();
    waveSrc.buffer = noiseBuf; waveSrc.loop = true; waveSrc.playbackRate.value = 0.6;
    const waveFilter = ctx.createBiquadFilter();
    waveFilter.type = 'lowpass'; waveFilter.frequency.value = 520;
    const waveGain = ctx.createGain(); waveGain.gain.value = 0.05;
    waveSrc.connect(waveFilter); waveFilter.connect(waveGain); waveGain.connect(master);
    waveSrc.start();
    const waveLfo = ctx.createOscillator(); waveLfo.frequency.value = 0.11;
    const waveLfoGain = ctx.createGain(); waveLfoGain.gain.value = 0.035;
    waveLfo.connect(waveLfoGain); waveLfoGain.connect(waveGain.gain);
    waveLfo.start();
    LL.audio.waveGain = waveGain;
    LL.scheduleBirdsong();
    LL.schedulePluckedMotif();
  } catch (e) { /* audio unavailable: the isles stay silent */ }
};

LL.playTone = function (freq, dur, type, gain, when) {
  const a = LL.audio;
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime + (when || 0);
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain || 0.16, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  osc.connect(g); g.connect(a.master);
  osc.start(t); osc.stop(t + dur + 0.05);
};
LL.playQuestChime = function () {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => LL.playTone(f, 0.9, 'triangle', 0.17, i * 0.13));
};
LL.playBeaconIgnition = function () {
  [196, 294, 392, 587, 784].forEach((f, i) => LL.playTone(f, 1.7, 'triangle', 0.2, i * 0.18));
  LL.playTone(98, 2.4, 'sine', 0.24, 0);
};
LL.playShardPickup = function () { LL.playTone(1318.5, 0.5, 'sine', 0.13); LL.playTone(1760, 0.7, 'sine', 0.1, 0.08); };
LL.playCoinSound = function () { LL.playTone(987.77, 0.25, 'square', 0.05); LL.playTone(1318.5, 0.4, 'square', 0.045, 0.07); };
LL.playFootstep = function (running) {
  const a = LL.audio;
  if (!a.ctx || a.muted) return;
  const t = a.ctx.currentTime;
  const src = a.ctx.createBufferSource();
  const buf = a.ctx.createBuffer(1, a.ctx.sampleRate * 0.09, a.ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  src.buffer = buf;
  const filter = a.ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = running ? 700 : 480;
  const g = a.ctx.createGain(); g.gain.value = running ? 0.11 : 0.07;
  src.connect(filter); filter.connect(g); g.connect(a.master);
  src.start(t);
};
LL.scheduleBirdsong = function () {
  const chirp = () => {
    if (LL.audio.ctx && !LL.audio.muted && LL.skyState.dayFactor > 0.4) {
      const base = 2200 + Math.random() * 1400;
      for (let i = 0; i < 3; i++) {
        LL.playTone(base + Math.sin(i * 2.1) * 420, 0.16, 'sine', 0.028, i * 0.17);
      }
    }
    setTimeout(chirp, 2600 + Math.random() * 5200);
  };
  setTimeout(chirp, 1800);
};
LL.schedulePluckedMotif = function () {
  const scale = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46];
  const play = () => {
    if (LL.audio.ctx && !LL.audio.muted) {
      let idx = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < 5; i++) {
        LL.playTone(scale[idx], 1.5, 'triangle', 0.055, i * 0.52);
        idx = Math.max(0, Math.min(scale.length - 1, idx + ((Math.random() * 3) | 0) - 1));
      }
    }
    setTimeout(play, 15000 + Math.random() * 14000);
  };
  setTimeout(play, 5000);
};
LL.updateAudioAmbience = function (nearWater) {
  const a = LL.audio;
  if (!a.ctx) return;
  if (a.windGain) a.windGain.gain.value = 0.1 + LL.windStrength * 0.16;
  if (a.waveGain) a.waveGain.gain.value = nearWater ? 0.11 : 0.035;
};
