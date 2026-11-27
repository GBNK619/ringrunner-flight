// RINGRUNNER — rings.js: the mission. Seven golden rings in a fixed order
// over the island chain, then the runway on the last island. Owns ring
// pass/miss detection, the landing judge, and every way a sortie can end.
(function () {
  'use strict';

  var RING_R = 17; // metres of forgiving gold

  function buildMission() {
    return [
      { x: 900, y: 0, alt: 128 },
      { x: 1750, y: -150, alt: 104 },
      { x: 2600, y: 130, alt: 148 },
      { x: 3450, y: -60, alt: 88 },
      { x: 4350, y: 170, alt: 132 },
      { x: 5200, y: -140, alt: 98 },
      { x: 6050, y: 40, alt: 116 }
    ].map(function (r, i) {
      return { x: r.x, y: r.y, alt: r.alt, r: RING_R, idx: i, state: 'waiting' };
    });
  }

  // Advance the mission against the plane's new position. prevX lets us
  // catch the exact crossing frame and judge where the plane pierced the
  // ring's plane. Returns an event string or null.
  function update(mission, plane, prevX) {
    var ring = mission.rings[mission.next];
    if (!ring) return null;
    if (prevX < ring.x && plane.x >= ring.x) {
      var t = (ring.x - prevX) / Math.max(1, plane.x - prevX);
      var yAt = plane.y; // lateral/vertical move little inside one frame
      var altAt = plane.alt;
      var dy = yAt - ring.y, dz = altAt - ring.alt;
      if (Math.sqrt(dy * dy + dz * dz) <= ring.r) {
        ring.state = 'passed';
        mission.next++; mission.score += 500;
        return 'ring-passed';
      }
      ring.state = 'missed';
      mission.next++;
      return 'ring-missed';
    }
    return null;
  }

  // Where does this frame leave the flight? 'fly', 'landed', 'crash-sea',
  // 'crash-land', 'crash-hard' (survived, but the hull paid for it).
  function judgeContact(mission, world, plane) {
    var rw = world.runway;
    var ground = RRWorld.groundHeight(world, plane.x, plane.y);
    var onRunwayStrip = plane.x >= rw.x0 && plane.x <= rw.x1 && Math.abs(plane.y - rw.y) <= rw.halfWidth;
    if (onRunwayStrip) ground = rw.alt;
    if (plane.alt > ground + 0.6) return 'fly';

    if (onRunwayStrip && plane.alt <= rw.alt + 0.6) {
      // touchdown on the strip: judge the arrival, not the intention
      if (plane.vy < -8.5 || plane.speed > 52) return 'crash-hard';
      if (plane.vy < -4.5 || plane.speed > 40) {
        plane.hull = Math.max(5, plane.hull - 26);
        return 'landed-rough';
      }
      return 'landed';
    }
    if (ground <= 0.2) { // the sea
      if (plane.vy < -6 || plane.speed > 44) return 'crash-sea';
      plane.hull = Math.max(5, plane.hull - 18);   // a seaplane may ditch, gently
      return 'landed-water';
    }
    return 'crash-land'; // an island plateau is not a runway
  }

  function scoreLanding(mission, plane, kind) {
    var bonus = 0;
    if (kind === 'landed') bonus = 900 + Math.max(0, 300 - Math.abs(plane.vy) * 80);
    if (kind === 'landed-rough') bonus = 350;
    if (kind === 'landed-water') bonus = 150;
    var timeBonus = Math.max(0, 600 - Math.floor(plane.time) * 3);
    var fuelBonus = Math.round(plane.fuel * 4);
    mission.score += Math.round(bonus) + (kind === 'landed' || kind === 'landed-rough' ? timeBonus + fuelBonus : 0);
    return mission.score;
  }

  function drawRing(ctx, ring, cam, proj, pulse) {
    var dx = ring.x - cam.x;
    if (dx < -30 || dx > 3600) return;
    var c = proj(dx, ring.y - cam.y, ring.alt - cam.alt);
    var rPx = ring.r * c.s;
    if (rPx < 2) return;
    var color = ring.state === 'passed' ? '#57e389' : (ring.state === 'missed' ? '#8b98a5' : '#ffcf3f');
    var isNext = ring.state === 'waiting';
    ctx.save();
    if (isNext) {
      var glow = 0.55 + 0.45 * Math.sin(pulse * 5);
      ctx.strokeStyle = 'rgba(255,207,63,' + (0.35 * glow).toFixed(3) + ')';
      ctx.lineWidth = rPx * 0.34 + 6;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, rPx, rPx * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.5, rPx * 0.13);
    ctx.beginPath(); ctx.ellipse(c.x, c.y, rPx, rPx * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(c.x, c.y - rPx - 8, Math.max(2, rPx * 0.09), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // A tall marker beam over the runway island so the destination reads
  // from halfway down the course.
  function drawRunwayBeacon(ctx, world, cam, proj, pulse) {
    var rw = world.runway;
    var dx = (rw.x0 + rw.x1) / 2 - cam.x;
    if (dx < 420 || dx > 7000) return; // up close the strip itself is the guide
    var base = proj(dx, rw.y - cam.y, rw.alt - cam.alt);
    var top = proj(dx, rw.y - cam.y, rw.alt + 200 - cam.alt);
    ctx.strokeStyle = 'rgba(255,215,94,' + (0.30 + 0.18 * Math.sin(pulse * 3)).toFixed(3) + ')';
    ctx.lineWidth = Math.max(2, base.s * 2.4);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  }

  window.RRRings = {
    buildMission: function () { return { rings: buildMission(), next: 0, score: 0 }; },
    update: update,
    judgeContact: judgeContact,
    scoreLanding: scoreLanding,
    drawRing: drawRing,
    drawRunwayBeacon: drawRunwayBeacon,
    RING_R: RING_R
  };
})();
