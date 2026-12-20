// audio.js — every sound is synthesised with WebAudio: the Kestrel's puttering
// engine, slipstream wind, ring chimes, stall warble and the thud of a bad landing.
// No audio files, nothing loaded over the network.

let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null, muted = false;

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);

  // Engine: two detuned saws through a lowpass, pitch follows throttle and rpm.
  engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 62;
  const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 31;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
  engineOsc.connect(filter); sub.connect(filter); filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub; engineOsc._filter = filter;

  // Wind: looped filtered noise, louder the faster she flies.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  noise.connect(band); band.connect(windGain); windGain.connect(master);
  noise.start();
}

export function updateEngine(throttle, speed, flying) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rpm = flying ? 48 + throttle * 74 + speed * 0.22 : 0;
  engineOsc.frequency.setTargetAtTime(Math.max(30, rpm), t, 0.09);
  engineOsc._sub.frequency.setTargetAtTime(Math.max(15, rpm / 2), t, 0.09);
  engineOsc._filter.frequency.setTargetAtTime(300 + throttle * 750, t, 0.1);
  engineGain.gain.setTargetAtTime(flying ? 0.035 + throttle * 0.075 : 0, t, 0.12);
  windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speed / 620) : 0, t, 0.15);
}

function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function playEvent(name) {
  if (!ctx) return;
  if (name === 'ring') { tone(880, 0.22, 'sine', 0.18); tone(1318, 0.34, 'sine', 0.16, 0.09); tone(1760, 0.4, 'triangle', 0.1, 0.18); }
  else if (name === 'stall') tone(1180, 0.16, 'square', 0.045);
  else if (name === 'scrape') tone(140, 0.3, 'sawtooth', 0.14, 0, 55);
  else if (name === 'fuelout') { tone(520, 0.3, 'triangle', 0.14, 0, 260); tone(390, 0.45, 'triangle', 0.12, 0.28, 195); }
  else if (name === 'landed') { tone(523, 0.25, 'triangle', 0.16); tone(659, 0.25, 'triangle', 0.16, 0.16); tone(784, 0.5, 'triangle', 0.18, 0.32); }
  else if (name === 'crash') { tone(90, 0.8, 'sawtooth', 0.22, 0, 34); tone(55, 1.0, 'square', 0.16, 0.05, 28); }
  else if (name === 'click') tone(740, 0.07, 'triangle', 0.1);
  else if (name === 'gear') { tone(220, 0.12, 'square', 0.07); tone(330, 0.14, 'square', 0.07, 0.13); }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}
