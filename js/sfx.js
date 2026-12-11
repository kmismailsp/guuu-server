/* Sound design: everything is synthesised live with the Web Audio API (no audio files to load).
   Calm by design: soft sine/triangle tones in a pentatonic scale, filtered air for movement, a gentle room reverb. */
(function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master, dry, verb, wet, bed, bedGain, bedLp, noiseBuf;
  var cfg = { enabled: true, volume: 55, reveal: true, scroll: true, ui: true };
  var clips = {}, clipSrc = null;
  var muted = false, voices = 0, last = {}, scrollLevel = 0, hushUntil = 0;
  var SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880]; // D major pentatonic

  function on() { return cfg.enabled && !muted; }
  function level() { return on() ? Math.pow(Math.max(0, Math.min(100, +cfg.volume || 0)) / 100, 1.3) * 1.7 : 0; }
  function ready() { return !!ctx && ctx.state === 'running' && on(); }
  function gate(key, ms) { var n = performance.now(); if (last[key] && n - last[key] < ms) return false; last[key] = n; return true; }

  function impulse(sec) {
    var len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), lp = 0;
      for (var i = 0; i < len; i++) {
        var t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.35 - 0.28 * t); // gets darker as it decays
        d[i] = lp * Math.pow(1 - t, 3.2);
      }
    }
    return b;
  }

  function init() {
    if (ctx || !AC) return !!ctx;
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = null; return false; }
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.connect(master);
    verb = ctx.createConvolver(); verb.buffer = impulse(2.6);
    wet = ctx.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    var nd = noiseBuf.getChannelData(0); for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // low, soft air that follows how fast the page is being scrolled or dragged
    bed = ctx.createBufferSource(); bed.buffer = noiseBuf; bed.loop = true;
    bedLp = ctx.createBiquadFilter(); bedLp.type = 'lowpass'; bedLp.frequency.value = 120; bedLp.Q.value = 0.5;
    bedGain = ctx.createGain(); bedGain.gain.value = 0;
    bed.connect(bedLp); bedLp.connect(bedGain); bedGain.connect(dry); bed.start();
    if (window.__sfxDebug) { window.__sfxAnalyser = ctx.createAnalyser(); master.connect(window.__sfxAnalyser); }
    return true;
  }
  function applyLevel() { if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.25); }

  function env(g, t, peak, att, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function route(node, pan, send) {
    var tail = node;
    if (pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); tail.connect(p); tail = p; }
    tail.connect(dry);
    if (send) { var s = ctx.createGain(); s.gain.value = send; tail.connect(s); s.connect(verb); }
  }
  function track(src, dur) { voices++; src.onended = function () { voices--; }; return voices < 22; }

  /* a soft, rounded note */
  function tone(f, o) {
    if (voices > 20) return;
    var t = ctx.currentTime + (o.at || 0), dur = o.dur || 0.5;
    var osc = ctx.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.lp || 2600;
    var g = ctx.createGain(); env(g, t, (o.gain || 0.03) * 3, o.att || 0.012, dur);
    osc.connect(lp); lp.connect(g); route(g, o.pan, o.send == null ? 0.6 : o.send);
    track(osc); osc.start(t); osc.stop(t + dur + 0.05);
    if (o.bell) {
      var b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = f * 2.005;
      var bg = ctx.createGain(); env(bg, t, (o.gain || 0.03) * 3 * 0.28, o.att || 0.012, dur * 0.55);
      b.connect(bg); route(bg, o.pan, 0.7); track(b); b.start(t); b.stop(t + dur);
    }
  }
  /* filtered air that sweeps, for anything that moves */
  function air(o) {
    if (voices > 20) return;
    var t = ctx.currentTime + (o.at || 0), dur = o.dur || 0.9;
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = o.q || 0.7;
    bp.frequency.setValueAtTime(o.f0, t); bp.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    var g = ctx.createGain(); env(g, t, (o.gain || 0.1) * 3, dur * (o.swell || 0.4), dur);
    s.connect(bp); bp.connect(g); route(g, o.pan, o.send == null ? 0.5 : o.send);
    track(s); s.start(t, Math.random() * 1.8); s.stop(t + dur + 0.05);
  }

  var API = {
    config: function (c) {
      if (c) { for (var k in c) cfg[k] = c[k]; }
      if (ctx) { applyLevel(); }
    },
    setMuted: function (m) { muted = !!m; if (ctx) applyLevel(); if (muted && bedGain) bedGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); },
    isMuted: function () { return muted; },
    isOn: on,
    running: function () { return !!ctx && ctx.state === 'running'; },
    /* while a phrase (the contact words) is playing, other entrances stay soft so nothing piles up */
    hush: function (ms) { hushUntil = Math.max(hushUntil, performance.now() + ms); },
    unlock: function () {
      if (!init()) return Promise.resolve();
      applyLevel();
      if (ctx.state === 'running') return Promise.resolve();
      var p; try { p = ctx.resume(); } catch (e) {}
      return Promise.race([Promise.resolve(p).catch(function () {}), new Promise(function (r) { setTimeout(r, 600); })]);
    },
    suspend: function () { if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} } },

    /* something slides or fades into view. kind = down | up | left | right | fade | char */
    reveal: function (kind, i) {
      if (!ready() || !cfg.reveal) return;
      var hushed = performance.now() < hushUntil;
      if (!gate('rv', hushed ? 700 : 260)) return;
      var pan = kind === 'left' ? -0.35 : kind === 'right' || kind === 'char' ? 0.35 : 0;
      if (kind === 'char') {
        air({ f0: 140, f1: 700, dur: 1.9, gain: 0.16, q: 0.6, swell: 0.55, pan: pan });
        tone(110, { dur: 2.2, gain: 0.05, att: 0.5, lp: 600, send: 0.4 });
        tone(SCALE[5], { at: 0.75, dur: 1.9, gain: 0.03, bell: 1, pan: pan });
        return;
      }
      var up = kind === 'up' ? 1 : kind === 'down' ? -1 : 0;
      if (hushed) { tone(SCALE[(i * 2 + 3) % 6 + 2], { dur: 0.9, gain: 0.012, bell: 1, pan: pan, send: 0.8 }); return; }
      air({ f0: up < 0 ? 900 : 380, f1: up < 0 ? 380 : 900, dur: 1.15, gain: 0.1, pan: pan, swell: 0.42 });
      tone(SCALE[(i * 2 + 1) % 6 + 1] / 2 * (kind === 'fade' ? 2 : 1), { at: 0.12, dur: 1.2, gain: 0.02, bell: 1, pan: pan });
    },
    /* one word of the big contact message */
    word: function (i) {
      if (!ready() || !cfg.reveal) return;
      if (i % 2) return; // every second word, so the phrase breathes instead of rattling
      var k = i >> 1, n = [0, 2, 4, 3, 5, 4, 6, 7][k % 8];
      tone(SCALE[n], { type: 'sine', dur: 0.9, gain: 0.014, att: 0.01, lp: 1700, bell: 1, send: 0.8, pan: ((k % 5) - 2) * 0.08 });
    },
    hover: function () {
      if (!ready() || !cfg.ui || !gate('hv', 90)) return;
      tone(SCALE[4] * 1.5, { dur: 0.22, gain: 0.0075, att: 0.006, lp: 2100, send: 0.7 });
    },
    click: function () {
      if (!ready() || !cfg.ui) return;
      tone(330, { to: 262, dur: 0.22, gain: 0.05, att: 0.004, lp: 1500, send: 0.4 });
      air({ f0: 1400, f1: 500, dur: 0.12, gain: 0.04, q: 1.2, swell: 0.2, send: 0.2 });
    },
    open: function () {
      if (!ready() || !cfg.ui) return;
      air({ f0: 360, f1: 900, dur: 0.9, gain: 0.09, swell: 0.5 });
      tone(SCALE[2], { dur: 1.3, gain: 0.03, bell: 1 });
      tone(SCALE[5], { at: 0.14, dur: 1.7, gain: 0.028, bell: 1 });
    },
    close: function () {
      if (!ready() || !cfg.ui) return;
      air({ f0: 800, f1: 300, dur: 0.6, gain: 0.07, swell: 0.3 });
      tone(SCALE[5], { dur: 0.9, gain: 0.022, bell: 1 });
      tone(SCALE[2], { at: 0.12, dur: 1.2, gain: 0.02, bell: 1 });
    },
    copied: function () {
      if (!ready() || !cfg.ui) return;
      tone(SCALE[5], { dur: 0.8, gain: 0.028, bell: 1 }); tone(SCALE[7], { at: 0.1, dur: 1, gain: 0.022, bell: 1 });
    },
    /* the gunshot of the magic trick: a short crack, a low thump and a dark tail */
    shot: function () {
      if (!ctx || !on()) return;
      if (ctx.state !== 'running') { try { ctx.resume(); } catch (e) {} }
      var t = ctx.currentTime + 0.01;
      function burst(f0, f1, dur, gain, q, type, send) {
        var s = ctx.createBufferSource(); s.buffer = noiseBuf;
        var bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f0, t); bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
        var g = ctx.createGain(); env(g, t, gain, 0.002, dur);
        s.connect(bq); bq.connect(g); route(g, 0, send); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
      }
      burst(6000, 1200, 0.16, 0.9, 0.6, 'highpass', 0.5);   // the crack
      burst(2400, 300, 0.45, 0.7, 0.5, 'lowpass', 0.8);    // the body of the bang
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.3);
      var og = ctx.createGain(); env(og, t, 1.1, 0.003, 0.34); o.connect(og); route(og, 0, 0.25); o.start(t); o.stop(t + 0.4);
      // a faint metallic click of the slide, just after
      tone(1760, { at: 0.2, dur: 0.12, gain: 0.006, att: 0.002, lp: 3000, send: 0.5 });
    },
    /* play a recorded clip (data: URI) through the same audio engine, so it works wherever the other sounds work */
    clip: function (uri, gain) {
      if (!init() || !on()) return Promise.reject(new Error('off'));
      return Promise.resolve(API.unlock()).then(function () {
        if (!clips[uri]) clips[uri] = new Promise(function (res, rej) {
          var b = atob(uri.split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
          var p = ctx.decodeAudioData(a.buffer, res, rej); if (p && p.catch) p.catch(rej);
        });
        return clips[uri];
      }).then(function (buf) {
        API.stopClip();
        var s = ctx.createBufferSource(); s.buffer = buf; var g = ctx.createGain(); g.gain.value = gain || 1;
        s.connect(g); g.connect(master); s.start(); clipSrc = s;
      });
    },
    stopClip: function () { if (clipSrc) { try { clipSrc.stop(); } catch (e) {} clipSrc = null; } },
    tick: function () { // stepping through images
      if (!ready() || !cfg.ui) return;
      tone(SCALE[3], { dur: 0.3, gain: 0.02, lp: 1800 });
    },
    toggle: function (isOn) {
      if (!ctx || muted) return;
      tone(isOn ? SCALE[3] : SCALE[1], { dur: 0.6, gain: 0.03, bell: 1 });
    },
    /* called every frame with how many pixels the page moved: a very low, quiet bed of air */
    scroll: function (v) {
      if (!ctx || !bedGain) return;
      var want = ready() && cfg.scroll ? Math.min(0.06, v * 0.0042) : 0;
      scrollLevel += (want - scrollLevel) * (want > scrollLevel ? 0.14 : 0.06);
      if (scrollLevel < 0.0004 && want === 0) scrollLevel = 0;
      var t = ctx.currentTime;
      bedGain.gain.setTargetAtTime(scrollLevel, t, 0.05);
      bedLp.frequency.setTargetAtTime(90 + Math.min(1, v / 40) * 170, t, 0.08);
    }
  };
  window.SFX = API;
})();
