// RINGRUNNER — world.js: the archipelago. Seeded island chain, drifting
// clouds, and all background/terrain rendering (sky, sun, sea, islands).
// The course runs along +X (metres). Lateral offset is Y, height is ALT.
(function () {
  'use strict';

  // Deterministic RNG so every pilot (and every screenshot) sees one world.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var COURSE_END = 7800;          // metres; runway island sits near the end
  var RUNWAY = { x0: 6920, x1: 7560, y: 0, alt: 14, halfWidth: 24 };

  function buildWorld() {
    var rnd = mulberry32(20261126);
    var islands = [];
    // Hand-placed hero islands along the course, then scattered fillers.
    var heroes = [
      { x: 500, y: -420, r: 300, h: 26 }, { x: 1250, y: 380, r: 340, h: 34 },
      { x: 2100, y: -300, r: 280, h: 22 }, { x: 2950, y: 300, r: 380, h: 40 },
      { x: 3850, y: -460, r: 320, h: 30 }, { x: 4700, y: 260, r: 300, h: 26 },
      { x: 5550, y: -280, r: 360, h: 36 }, { x: 6350, y: 420, r: 300, h: 24 },
      { x: RUNWAY.x0 + 320, y: 0, r: 560, h: RUNWAY.alt } // runway island
    ];
    for (var i = 0; i < heroes.length; i++) islands.push(heroes[i]);
    for (var j = 0; j < 26; j++) {
      islands.push({
        x: rnd() * (COURSE_END + 1600) - 600,
        y: (rnd() * 2 - 1) * 1500,
        r: 120 + rnd() * 260,
        h: 10 + rnd() * 30
      });
    }
    var clouds = [];
    for (var k = 0; k < 46; k++) {
      clouds.push({
        x: rnd() * (COURSE_END + 2400) - 800,
        y: (rnd() * 2 - 1) * 1300,
        alt: 150 + rnd() * 190,
        s: 0.6 + rnd() * 1.5
      });
    }
    return { islands: islands, clouds: clouds, runway: RUNWAY, courseEnd: COURSE_END };
  }

  // Height of the ground under a point: island plateau height, else sea (0).
  function groundHeight(world, x, y) {
    var g = 0;
    for (var i = 0; i < world.islands.length; i++) {
      var isl = world.islands[i];
      var dx = x - isl.x, dy = y - isl.y;
      if (dx * dx + dy * dy < isl.r * isl.r && isl.h > g) g = isl.h;
    }
    return g;
  }

  // ---- rendering -------------------------------------------------------
  // project(): world offset (ahead dx, lateral dy, up dz) -> screen point.
  function makeProjector(W, H, cam) {
    var cx = W / 2, horizon = H * 0.46 + cam.pitchPx, F = W * 0.92;
    return function (dx, dy, dz) {
      var d = Math.max(dx, 2);
      return { x: cx + (dy / d) * F, y: horizon - (dz / d) * F, s: F / d };
    };
  }

  function drawSkySea(ctx, W, H, cam) {
    var horizon = H * 0.46 + cam.pitchPx;
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#3f74b8'); sky.addColorStop(0.7, '#79a6d8'); sky.addColorStop(1, '#cfe6f7');
    ctx.fillStyle = sky; ctx.fillRect(-W * 0.4, -H * 0.4, W * 1.8, horizon + H * 0.4);
    // sun, fixed to the sky, drifting slowly against the course
    var sunX = W * 0.78 - (cam.x * 0.004 % (W * 0.3));
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(sunX, H * 0.14, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,176,0.35)';
    ctx.beginPath(); ctx.arc(sunX, H * 0.14, 48, 0, Math.PI * 2); ctx.fill();
    var sea = ctx.createLinearGradient(0, horizon, 0, H * 1.4);
    sea.addColorStop(0, '#7fc4c9'); sea.addColorStop(0.25, '#3d8fa8'); sea.addColorStop(1, '#175d7d');
    ctx.fillStyle = sea; ctx.fillRect(-W * 0.4, horizon, W * 1.8, H * 1.4 - horizon);
    // moving sparkle bands sell the forward speed
    ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2;
    for (var i = 0; i < 7; i++) {
      var t = ((cam.x * 0.9 + i * 173) % 900) / 900;
      var y = horizon + 14 + t * t * (H - horizon) * 1.15;
      var wdt = 30 + t * 190;
      ctx.beginPath(); ctx.moveTo(W * 0.5 - wdt / 2 + Math.sin(i * 7.3) * 90, y);
      ctx.lineTo(W * 0.5 + wdt / 2 + Math.sin(i * 7.3) * 90, y); ctx.stroke();
    }
  }

  function drawIsland(ctx, isl, cam, proj) {
    var dx = isl.x - cam.x; if (dx < -isl.r - 100 || dx > 4200) return;
    var base = [], top = [], N = 14, i, a, px, py;
    for (i = 0; i <= N; i++) {
      a = (i / N) * Math.PI * 2;
      px = isl.x + Math.cos(a) * isl.r; py = isl.y + Math.sin(a) * isl.r * 0.92;
      base.push(proj(px - cam.x, py - cam.y, 0 - cam.alt));
      top.push(proj(px - cam.x, py - cam.y, isl.h - cam.alt));
    }
    // skirt (cliff side) then plateau
    ctx.fillStyle = '#8a6f4d';
    ctx.beginPath();
    ctx.moveTo(base[0].x, base[0].y);
    for (i = 1; i < base.length; i++) ctx.lineTo(base[i].x, base[i].y);
    for (i = top.length - 1; i >= 0; i--) ctx.lineTo(top[i].x, top[i].y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d9e5f';
    ctx.beginPath();
    ctx.moveTo(top[0].x, top[0].y);
    for (i = 1; i < top.length; i++) ctx.lineTo(top[i].x, top[i].y);
    ctx.closePath(); ctx.fill();
    // a lighter meadow patch so plateaus read as land, not blobs
    var c = proj(dx, isl.y - cam.y, isl.h - cam.alt);
    ctx.fillStyle = 'rgba(146,199,110,0.55)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, isl.r * 0.34 * c.s, isl.r * 0.12 * c.s, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawRunway(ctx, world, cam, proj) {
    var rw = world.runway;
    var corners = [
      proj(rw.x0 - cam.x, -rw.halfWidth - cam.y, rw.alt - cam.alt),
      proj(rw.x1 - cam.x, -rw.halfWidth - cam.y, rw.alt - cam.alt),
      proj(rw.x1 - cam.x, rw.halfWidth - cam.y, rw.alt - cam.alt),
      proj(rw.x0 - cam.x, rw.halfWidth - cam.y, rw.alt - cam.alt)
    ];
    if (rw.x1 - cam.x < 0) return;
    ctx.fillStyle = '#4c5257';
    ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y);
    for (var i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath(); ctx.fill();
    // centreline dashes + threshold bars
    ctx.strokeStyle = '#f5f7f8'; ctx.lineWidth = Math.max(1, corners[0].s * 1.4);
    ctx.setLineDash([18 * corners[0].s * 0.14 + 4, 14]);
    var a = proj((rw.x0 + 60) - cam.x, -cam.y, rw.alt - cam.alt);
    var b = proj((rw.x1 - 60) - cam.x, -cam.y, rw.alt - cam.alt);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd75e';
    var t = proj(rw.x0 + 26 - cam.x, -cam.y, rw.alt - cam.alt);
    ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(2, t.s * 3.2), 0, Math.PI * 2); ctx.fill();
  }

  function drawCloud(ctx, cl, cam, proj) {
    var dx = cl.x - cam.x; if (dx < -80 || dx > 3800) return;
    var p = proj(dx, cl.y - cam.y, cl.alt - cam.alt);
    var r = 38 * cl.s * Math.min(p.s, 2.2);
    if (r < 3) return;
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.7, r * 0.52, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.7, p.y + r * 0.1, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.75, p.y + r * 0.08, r * 1.0, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far silhouettes: two ridge layers scrolling at parallax rates.
  function drawFarLayers(ctx, W, H, cam) {
    var horizon = H * 0.46 + cam.pitchPx;
    ridge(ctx, W, horizon, cam.x * 0.06, 60, '#5b84b4');
    ridge(ctx, W, horizon, cam.x * 0.14, 34, '#49749f');
  }
  function ridge(ctx, W, horizon, off, amp, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-W * 0.4, horizon + 2);
    for (var sx = -W * 0.4; sx <= W * 1.4; sx += 26) {
      var y = horizon - 6 - (Math.sin((sx + off) * 0.011) * 0.5 + 0.5) * amp - Math.sin((sx + off) * 0.0031) * amp * 0.6;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W * 1.4, horizon + 2); ctx.closePath(); ctx.fill();
  }

  window.RRWorld = {
    build: buildWorld,
    groundHeight: groundHeight,
    makeProjector: makeProjector,
    drawSkySea: drawSkySea,
    drawFarLayers: drawFarLayers,
    drawIsland: drawIsland,
    drawRunway: drawRunway,
    drawCloud: drawCloud
  };
})();
