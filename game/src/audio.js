// audio.js — all sound is synthesised live with WebAudio: engine hum,
// wind, chimes, thuds. No audio files, no network, nothing to load.
// One job: make the canyon sound like a place, not a silent picture.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  var ctx = null;
  var engineOsc = null;
  var engineGain = null;
  var windSrc = null;
  var windGain = null;
  var windFilter = null;
  var started = false;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Engine: two detuned saws through a lowpass, pitch follows RPM.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    var engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 55 * 1.5;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    engineOsc.connect(lp);
    engineOsc2.connect(lp);
    lp.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped noise through a bandpass, loudness follows airspeed.
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var i;
    for (i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 600;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();
    return ctx;
  }

  var Audio = {
    // Call from a user gesture (the START button). Silent until then.
    start: function () {
      if (started) return;
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      engineGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.5);
      started = true;
    },
    // Every frame: engine pitch from throttle, wind from airspeed.
    update: function (f) {
      if (!started || !ctx) return;
      var rpm = 40 + f.throttle * 90 + f.speed * 0.4;
      engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(f.crashed ? 0 : 0.03 + f.throttle * 0.05, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.12, f.speed * 0.0012), ctx.currentTime, 0.1);
      windFilter.frequency.setTargetAtTime(400 + f.speed * 9, ctx.currentTime, 0.1);
    },
    // Short blips: ring chime, drop thud, landing clunk, crash bang.
    blip: function (freq, dur, type, vol) {
      if (!started || !ctx) return;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    },
    chime: function () {
      this.blip(880, 0.5, 'sine', 0.2);
      var self = this;
      setTimeout(function () {
        self.blip(1318, 0.6, 'sine', 0.16);
      }, 90);
    },
    thud: function () {
      this.blip(70, 0.3, 'triangle', 0.3);
    },
    crash: function () {
      this.blip(48, 0.9, 'sawtooth', 0.3);
    },
  };

  K.Audio = Audio;
})();
