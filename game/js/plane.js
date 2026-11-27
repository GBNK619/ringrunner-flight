// RINGRUNNER — plane.js: draws the courier seaplane from canvas paths —
// fuselage, wing, tail, a spinning prop, floats — banked and pitched with
// the airframe, plus the shadow that tells you how high you really are.
(function () {
  'use strict';

  function drawShadow(ctx, plane, cam, proj) {
    // project the point on the surface directly beneath the aircraft
    var p = proj(4, plane.y - cam.y, 0 - cam.alt);
    var shrink = Math.max(0.25, 1 - plane.alt / 420);
    ctx.fillStyle = 'rgba(10,40,50,' + (0.30 * shrink).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 44 * shrink * Math.min(p.s, 2.4), 9 * shrink * Math.min(p.s, 2.4), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlane(ctx, plane, W, H) {
    var cx = W / 2, cy = H * 0.60;
    var bankRad = plane.bank * Math.PI / 180;
    var pitchLift = -plane.pitch * 1.1; // nose up rides a little higher
    ctx.save();
    ctx.translate(cx, cy + pitchLift);
    ctx.rotate(bankRad * 0.82);
    var s = 1.0; // aircraft scale on screen

    // tail feathers (behind the wing line)
    ctx.fillStyle = '#d8542e';
    ctx.beginPath();
    ctx.moveTo(-6 * s, -34 * s); ctx.lineTo(0, -52 * s); ctx.lineTo(6 * s, -34 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath();
    ctx.moveTo(-30 * s, -30 * s); ctx.lineTo(30 * s, -30 * s); ctx.lineTo(22 * s, -20 * s); ctx.lineTo(-22 * s, -20 * s);
    ctx.closePath(); ctx.fill();

    // main wing
    var wingGrad = ctx.createLinearGradient(-95 * s, 0, 95 * s, 0);
    wingGrad.addColorStop(0, '#c33d20'); wingGrad.addColorStop(0.5, '#f06438'); wingGrad.addColorStop(1, '#c33d20');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-98 * s, 2 * s); ctx.lineTo(98 * s, 2 * s); ctx.lineTo(84 * s, 15 * s); ctx.lineTo(-84 * s, 15 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.fillRect(-98 * s, 2 * s, 14 * s, 5 * s); ctx.fillRect(84 * s, 2 * s, 14 * s, 5 * s);

    // fuselage, seen from behind and slightly above
    var body = ctx.createLinearGradient(0, -38 * s, 0, 26 * s);
    body.addColorStop(0, '#fdfbf5'); body.addColorStop(0.6, '#e8e4da'); body.addColorStop(1, '#b9b2a2');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -40 * s);
    ctx.bezierCurveTo(13 * s, -30 * s, 15 * s, -2 * s, 11 * s, 16 * s);
    ctx.bezierCurveTo(8 * s, 26 * s, -8 * s, 26 * s, -11 * s, 16 * s);
    ctx.bezierCurveTo(-15 * s, -2 * s, -13 * s, -30 * s, 0, -40 * s);
    ctx.fill();

    // canopy
    ctx.fillStyle = '#274b63';
    ctx.beginPath();
    ctx.ellipse(0, -16 * s, 7.5 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-2.5 * s, -20 * s, 3 * s, 6 * s, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // floats on struts (she is a seaplane; the sea is her other runway)
    ctx.strokeStyle = '#6d675c'; ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(-10 * s, 18 * s); ctx.lineTo(-20 * s, 32 * s);
    ctx.moveTo(10 * s, 18 * s); ctx.lineTo(20 * s, 32 * s);
    ctx.stroke();
    ctx.fillStyle = '#d8542e';
    roundRect(ctx, -34 * s, 30 * s, 28 * s, 8 * s, 4 * s); ctx.fill();
    roundRect(ctx, 6 * s, 30 * s, 28 * s, 8 * s, 4 * s); ctx.fill();

    // propeller: a blurred disc with two blade streaks, phase from physics
    var ph = plane.propPhase % (Math.PI * 2);
    ctx.fillStyle = 'rgba(230,230,220,0.20)';
    ctx.beginPath(); ctx.ellipse(0, 24 * s, 26 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,40,0.55)'; ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ph) * -24 * s, 24 * s + Math.sin(ph) * 6 * s);
    ctx.lineTo(Math.cos(ph) * 24 * s, 24 * s - Math.sin(ph) * 6 * s);
    ctx.stroke();

    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  window.RRPlane = { draw: drawPlane, drawShadow: drawShadow };
})();
