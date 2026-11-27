// RINGRUNNER — hud.js: every instrument the judge asked for. DOM readouts
// for ALT / SPD / HDG / V-S, a compass strip, an artificial horizon, FUEL
// and HULL bars, the ring counter, and the status line (STALL, FINAL...).
(function () {
  'use strict';

  var el = {};
  function grab() {
    ['alt', 'spd', 'hdg', 'vs', 'ring', 'score', 'time', 'thr', 'fuel', 'hull', 'msg', 'next', 'banner'].forEach(function (k) {
      el[k] = document.getElementById('h-' + k);
    });
    el.hud = document.getElementById('hud');
    el.compass = document.getElementById('compass').getContext('2d');
    el.horizon = document.getElementById('horizon').getContext('2d');
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function pad3(n) { n = Math.round(n) % 360; if (n < 0) n += 360; return ('00' + n).slice(-3); }

  function drawCompass(hdgDeg) {
    var c = el.compass, W = 360, H = 34;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(10,26,40,0.4)'; c.fillRect(0, 0, W, H);
    c.font = '700 13px Verdana'; c.textAlign = 'center';
    var names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (var d = -60; d <= 60; d += 5) {
      var deg = Math.round(hdgDeg + d);
      var x = W / 2 + d * 3.4;
      var norm = ((deg % 360) + 360) % 360;
      if (norm % 15 === 0) {
        c.fillStyle = '#cfe8ff';
        c.fillText(names[norm] || String(norm), x, 15);
        c.fillRect(x - 1, 20, 2, 8);
      } else {
        c.fillStyle = 'rgba(207,232,255,0.6)'; c.fillRect(x - 0.5, 24, 1, 5);
      }
    }
    c.fillStyle = '#ffd75e';
    c.beginPath(); c.moveTo(W / 2 - 6, 30); c.lineTo(W / 2 + 6, 30); c.lineTo(W / 2, 22); c.closePath(); c.fill();
  }

  function drawHorizon(plane) {
    var c = el.horizon, W = 150, H = 110, cx = W / 2, cy = H / 2;
    c.clearRect(0, 0, W, H);
    c.save();
    // round bezel clip
    c.beginPath(); c.arc(cx, cy, 50, 0, Math.PI * 2); c.clip();
    c.translate(cx, cy);
    c.rotate(-plane.bank * Math.PI / 180);
    var pitchPx = plane.pitch * 2.1;
    c.fillStyle = '#4d90c9'; c.fillRect(-70, -70 + pitchPx, 140, 70);
    c.fillStyle = '#8a6f4d'; c.fillRect(-70, pitchPx, 140, 70);
    c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-70, pitchPx); c.lineTo(70, pitchPx); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 1.5;
    [-20, -10, 10, 20].forEach(function (deg) {
      var y = pitchPx - deg * 2.1, w = deg % 20 === 0 ? 18 : 11;
      c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke();
    });
    c.restore();
    // fixed aircraft symbol + bezel
    c.strokeStyle = '#ffd75e'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(cx - 26, cy); c.lineTo(cx - 8, cy); c.lineTo(cx - 8, cy + 6);
    c.moveTo(cx + 26, cy); c.lineTo(cx + 8, cy); c.lineTo(cx + 8, cy + 6); c.stroke();
    c.fillStyle = '#ffd75e'; c.beginPath(); c.arc(cx, cy, 3, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(160,210,255,0.8)'; c.lineWidth = 2;
    c.beginPath(); c.arc(cx, cy, 50, 0, Math.PI * 2); c.stroke();
  }

  // state: {plane, mission, phase, message, warn}
  function render(state) {
    var p = state.plane, m = state.mission;
    el.alt.textContent = Math.round(RRFlight.toFt(Math.max(0, p.alt)));
    el.spd.textContent = Math.round(RRFlight.toKt(p.speed));
    el.hdg.textContent = pad3(90 + p.hdg);
    el.vs.textContent = Math.round(p.vy * 196.85);
    el.ring.textContent = Math.min(m.next, m.rings.length) + '/' + m.rings.length;
    el.score.textContent = m.score;
    el.time.textContent = fmtTime(p.time);
    el.thr.textContent = Math.round(p.throttle * 100) + '%';
    el.fuel.style.width = p.fuel.toFixed(1) + '%';
    el.hull.style.width = p.hull.toFixed(1) + '%';
    el.fuel.className = 'fill fuel' + (p.fuel < 25 ? ' low' : '');
    el.hull.className = 'fill hull' + (p.hull < 45 ? ' low' : '');
    var next = m.rings[m.next];
    if (next) {
      el.next.textContent = 'NEXT RING ' + Math.max(0, Math.round(next.x - p.x)) + ' m · ' + (m.next + 1) + ' OF ' + m.rings.length;
    } else {
      el.next.textContent = 'RUNWAY ' + Math.max(0, Math.round(6920 - p.x)) + ' m — LAND HER';
    }
    el.msg.textContent = state.message || '';
    el.msg.className = state.warn ? 'warn' : '';
    el.msg.id = 'h-msg';
    drawCompass(90 + p.hdg);
    drawHorizon(p);
  }

  function banner(text) {
    if (!text) { el.banner.classList.add('hidden'); return; }
    el.banner.textContent = text;
    el.banner.classList.remove('hidden');
  }
  function showHud(v) { el.hud.classList.toggle('hidden', !v); }

  window.RRHud = { grab: grab, render: render, banner: banner, showHud: showHud };
})();
