// RINGRUNNER — flight.js: the aeroplane's physics. Arcade handling over a
// real model: thrust vs drag, lift that quits below the stall, banked turns
// that bleed speed, fuel that burns with throttle, a hull that remembers
// every hard arrival.
(function () {
  'use strict';

  var STALL_MS = 26;        // ~51 kt: below this the wing stops helping
  var MAX_MS = 80;          // ~155 kt at full throttle, sea level
  var CRUISE_BURN = 0.34;   // % of tank per second at cruise throttle
  var FULL_BURN = 0.62;     // % of tank per second wide open

  function newPlane() {
    return {
      x: 0, y: 0, alt: 128,          // metres along course, lateral, height
      speed: 47,                     // m/s (~91 kt) — already airborne
      pitch: 2,                      // degrees, + climbs
      bank: 0,                       // degrees, + banks right
      hdg: 0,                        // degrees off course axis (+ right)
      vy: 0,                         // m/s vertical speed, + up
      throttle: 0.55,
      fuel: 100, hull: 100,
      stalled: false, onGround: false,
      propPhase: 0, time: 0
    };
  }

  // input: {pitch: -1..1 (+ = nose up), bank: -1..1 (+ = right), thr: -1..1, brake: bool}
  function step(p, input, dt) {
    p.time += dt;
    // throttle lever eases toward the pilot's demand
    if (input.thr) p.throttle = clamp(p.throttle + input.thr * dt * 0.55, 0, 1);

    // pitch and bank ease toward stick position — controls answer, but the
    // airframe has weight, and it answers slower when the air is thin/slow.
    var authority = clamp(p.speed / 42, 0.35, 1.15);
    var pitchTarget = input.pitch * 17;
    var bankTarget = input.bank * 52;
    p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 3.2 * authority);
    p.bank += (bankTarget - p.bank) * Math.min(1, dt * 3.4 * authority);

    // thrust vs drag, plus the climb tax and the turn tax
    var thrust = p.throttle * 15.5;
    var drag = 2.1 + p.speed * p.speed * 0.00235;
    var climbTax = Math.sin(rad(p.pitch)) * 9.8 * 0.62;
    var turnTax = Math.abs(Math.sin(rad(p.bank))) * p.speed * 0.028;
    var brakeDrag = input.brake ? 4.4 : 0;
    p.speed += (thrust - drag - climbTax - turnTax - brakeDrag) * dt;
    p.speed = clamp(p.speed, 6, MAX_MS + 14);

    // heading follows the bank; a stalled wing will not turn you
    var turnRate = Math.sin(rad(p.bank)) * 34 * clamp(p.speed / 40, 0.3, 1.25);
    if (p.stalled) turnRate *= 0.4;
    p.hdg = clamp(p.hdg + turnRate * dt, -68, 68);

    // vertical: pitch through the air, minus the stall sink
    p.stalled = p.speed < STALL_MS && !p.onGround;
    var vy = Math.sin(rad(p.pitch)) * p.speed;
    if (p.stalled) {
      vy -= (STALL_MS - p.speed) * 0.55;             // the nose drops away
      p.pitch += (-13 - p.pitch) * Math.min(1, dt * 1.6);
    }
    p.vy = vy;
    p.alt += vy * dt;

    // travel along and across the course
    var fwd = p.speed * Math.cos(rad(p.hdg));
    var lat = p.speed * Math.sin(rad(p.hdg));
    p.x += fwd * dt;
    p.y += lat * dt;
    p.y = clamp(p.y, -2400, 2400);

    // fuel: the gauge is a decision, not a decoration
    var burn = CRUISE_BURN + (FULL_BURN - CRUISE_BURN) * p.throttle;
    if (p.throttle > 0.02) p.fuel = Math.max(0, p.fuel - burn * p.throttle * dt * 2.2);
    if (p.fuel <= 0) { p.throttle = Math.max(0, p.throttle - dt * 0.8); } // engine starves

    p.propPhase += dt * (4 + p.throttle * 26 + p.speed * 0.12);
    return p;
  }

  function rad(d) { return d * Math.PI / 180; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  window.RRFlight = {
    newPlane: newPlane,
    step: step,
    STALL_MS: STALL_MS,
    toKt: function (ms) { return ms * 1.94384; },
    toFt: function (m) { return m * 3.28084; },
    clamp: clamp,
    rad: rad
  };
})();
