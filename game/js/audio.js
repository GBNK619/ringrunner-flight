// RINGRUNNER — audio.js: tiny WebAudio synth (engine hum, ring chime, alarms).
// No audio files: every sound is an oscillator started lazily after the
// pilot's first key press or click, so the page never autoplays.
(function () {
  'use strict';
  var ctx = null, engineOsc = null, engineGain = null, master = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch (e) { ctx = null; return false; }
  }

  function blip(freq, dur, type, vol, when) {
    if (!ensure()) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  window.RRAudio = {
    unlock: ensure,
    // Engine tone follows throttle and airspeed; call every frame.
    engine: function (throttle, speedKt, running) {
      if (!ctx || !engineOsc) return;
      var target = running ? 0.05 + throttle * 0.10 : 0.0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(48 + throttle * 55 + speedKt * 0.22, ctx.currentTime, 0.1);
    },
    ring: function () { blip(880, 0.16, 'sine', 0.25); blip(1318, 0.28, 'sine', 0.22, 0.09); },
    miss: function () { blip(220, 0.25, 'triangle', 0.18); },
    stallWarn: function () { blip(392, 0.12, 'square', 0.10); blip(392, 0.12, 'square', 0.10, 0.16); },
    touchdown: function () { blip(140, 0.2, 'sine', 0.3); blip(90, 0.35, 'sine', 0.25, 0.05); },
    crash: function () {
      if (!ensure()) return;
      var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(160, t);
      o.frequency.exponentialRampToValueAtTime(30, t + 0.7);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.85);
    },
    fanfare: function () {
      var notes = [523, 659, 784, 1046];
      for (var i = 0; i < notes.length; i++) blip(notes[i], 0.3, 'triangle', 0.22, i * 0.13);
    }
  };
})();
