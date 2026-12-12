'use strict';
/* Sound, all synthesised: water noise that swells with the tide, boot
   splashes, the grind of a sluice wheel, the lock gate's chime. Starts on
   the first key or click, as browsers require; M mutes. */
window.TIDELOCK = window.TIDELOCK || {};

function makeAudio() {
  return { ctx: null, master: null, waterGain: null, muted: false, started: false };
}

function startAudio(audio) {
  if (audio.started) return;
  audio.started = true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.55;
    audio.master.connect(audio.ctx.destination);
    startWaterLoop(audio);
  } catch (err) {
    audio.ctx = null; // A silent lock is still a playable lock.
  }
}

function startWaterLoop(audio) {
  const ctx = audio.ctx;
  const seconds = 2;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Brown-ish noise: lapping water, not static.
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  audio.waterGain = ctx.createGain();
  audio.waterGain.gain.value = 0.015;
  source.connect(filter).connect(audio.waterGain).connect(audio.master);
  source.start();
}

/* The water gets louder as more of the maze goes under. */
function setWaterLevel(audio, fraction) {
  if (!audio.ctx || !audio.waterGain) return;
  const target = 0.015 + fraction * 0.11;
  audio.waterGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.4);
}

function tone(audio, freq, seconds, type, gain, slideTo) {
  if (!audio.ctx) return;
  const ctx = audio.ctx;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  env.gain.setValueAtTime(gain, ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(env).connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + seconds + 0.02);
}

function splashStep(audio, wet) {
  tone(audio, wet ? 300 : 180, 0.09, 'sine', wet ? 0.10 : 0.035, wet ? 140 : 120);
}
function sluiceGrind(audio) {
  tone(audio, 82, 0.7, 'sawtooth', 0.10, 55);
  tone(audio, 164, 0.7, 'triangle', 0.06, 110);
}
function gateChime(audio) {
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    setTimeout(() => tone(audio, freq, 0.55, 'triangle', 0.14), i * 110);
  });
}
function drownedCue(audio) {
  tone(audio, 220, 1.1, 'sine', 0.16, 55);
}
function warningCue(audio) {
  tone(audio, 880, 0.12, 'square', 0.045);
}

function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.55;
}

window.TIDELOCK.audio = {
  makeAudio, startAudio, setWaterLevel, splashStep,
  sluiceGrind, gateChime, drownedCue, warningCue, setMuted,
};
