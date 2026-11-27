// RINGRUNNER — main.js: boot, input, the game loop, the render stack and
// the sortie state machine (title -> flying -> landed / crashed), plus the
// ?shot=n staging the screenshots are taken with.
(function () {
  'use strict';

  var canvas = document.getElementById('view');
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  var overlay = document.getElementById('overlay');
  var ovText = document.getElementById('ov-text');
  var ovCta = document.getElementById('ov-cta');
  var ovKeys = document.getElementById('ov-keys');

  var world = RRWorld.build();
  var plane, mission, phase = 'title', lastTs = 0, endInfo = null;
  var keys = {};
  var stallBeepAt = 0;

  function reset() {
    plane = RRFlight.newPlane();
    mission = RRRings.buildMission();
    endInfo = null;
  }
  reset();

  // ---------- input ------------------------------------------------------
  function readInput() {
    var inp = { pitch: 0, bank: 0, thr: 0, brake: false };
    if (keys['KeyW'] || keys['ArrowUp']) inp.pitch += 1;
    if (keys['KeyS'] || keys['ArrowDown']) inp.pitch -= 1;
    if (keys['KeyA'] || keys['ArrowLeft']) inp.bank -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) inp.bank += 1;
    if (keys['ShiftLeft'] || keys['ShiftRight'] || keys['PageUp']) inp.thr += 1;
    if (keys['ControlLeft'] || keys['ControlRight'] || keys['PageDown']) inp.thr -= 1;
    if (keys['Space']) inp.brake = true;
    return inp;
  }
  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    keys[e.code] = true;
    RRAudio.unlock();
    if (e.code === 'KeyR' && (phase === 'landed' || phase === 'crashed' || phase === 'flying')) startSortie();
    if (e.code === 'Enter' && (phase === 'title' || phase === 'landed' || phase === 'crashed')) startSortie();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  overlay.addEventListener('click', function () { RRAudio.unlock(); if (phase !== 'flying') startSortie(); });

  function startSortie() {
    reset();
    phase = 'flying';
    overlay.classList.add('hidden');
    RRHud.showHud(true);
    RRHud.banner('');
  }

  // ---------- status line -------------------------------------------------
  function statusFor() {
    var rw = world.runway;
    if (plane.stalled) return { text: 'STALL', warn: true };
    if (plane.fuel <= 0) return { text: 'FUEL EMPTY — GLIDE HER IN', warn: true };
    if (plane.fuel < 18) return { text: 'FUEL LOW', warn: true };
    if (mission.next >= mission.rings.length) {
      var d = rw.x0 - plane.x;
      if (d < 1500 && d > -200) return { text: 'FINAL APPROACH · GEAR DOWN', warn: false };
      return { text: 'ALL RINGS — HEAD FOR THE RUNWAY', warn: false };
    }
    if (plane.alt < 26) return { text: 'LOW — MIND THE TERRAIN', warn: true };
    return { text: '', warn: false };
  }

  // ---------- endings ------------------------------------------------------
  function finish(kind) {
    phase = (kind === 'landed' || kind === 'landed-rough' || kind === 'landed-water') ? 'landed' : 'crashed';
    var final = RRRings.scoreLanding(mission, plane, kind);
    var ringsGot = mission.rings.filter(function (r) { return r.state === 'passed'; }).length;
    var title, body;
    if (kind === 'landed') { title = 'GREASED IT'; RRAudio.fanfare(); }
    else if (kind === 'landed-rough') { title = 'DOWN — ROUGHLY'; RRAudio.touchdown(); }
    else if (kind === 'landed-water') { title = 'DITCHED, GENTLY'; RRAudio.touchdown(); }
    else if (kind === 'crash-sea') { title = 'IN THE DRINK'; RRAudio.crash(); }
    else if (kind === 'crash-hard') { title = 'SHE\'S BENT'; RRAudio.crash(); }
    else { title = 'INTO THE ISLAND'; RRAudio.crash(); }
    body = 'Rings: ' + ringsGot + ' of ' + mission.rings.length +
      ' · Hull: ' + Math.round(plane.hull) + '% · Fuel left: ' + Math.round(plane.fuel) + '%' +
      '<br><span class="score-big">SCORE ' + final + '</span>';
    endInfo = { title: title, body: body };
    overlay.querySelector('h1').textContent = title;
    ovText.innerHTML = body;
    ovKeys.textContent = '';
    ovCta.textContent = 'Press ENTER or R to fly again';
    overlay.classList.remove('hidden');
    RRHud.banner('');
  }

  // ---------- render -------------------------------------------------------
  function render() {
    var cam = { x: plane.x, y: plane.y, alt: plane.alt, pitchPx: plane.pitch * 2.4 };
    var proj = RRWorld.makeProjector(W, H, cam);
    ctx.save();
    // the whole world rolls a touch with the bank; the plane rolls more
    ctx.translate(W / 2, H * 0.46);
    ctx.rotate(-plane.bank * Math.PI / 180 * 0.38);
    ctx.translate(-W / 2, -H * 0.46);
    RRWorld.drawSkySea(ctx, W, H, cam);
    RRWorld.drawFarLayers(ctx, W, H, cam);
    // far islands first: draw in order of distance from the camera
    var drawList = world.islands.slice().sort(function (a, b) {
      return Math.abs(b.x - cam.x) - Math.abs(a.x - cam.x);
    });
    // clouds behind the action
    world.clouds.forEach(function (cl) { if (cl.x - cam.x > 300) RRWorld.drawCloud(ctx, cl, cam, proj); });
    drawList.forEach(function (isl) { RRWorld.drawIsland(ctx, isl, cam, proj); });
    RRWorld.drawRunway(ctx, world, cam, proj);
    RRRings.drawRunwayBeacon(ctx, world, cam, proj, plane.time);
    mission.rings.forEach(function (r) { RRRings.drawRing(ctx, r, cam, proj, plane.time); });
    world.clouds.forEach(function (cl) { if (cl.x - cam.x <= 300) RRWorld.drawCloud(ctx, cl, cam, proj); });
    ctx.restore();

    RRPlane.drawShadow(ctx, plane, cam, proj);
    RRPlane.draw(ctx, plane, W, H);

    if (phase === 'flying') {
      var st = statusFor();
      RRHud.render({ plane: plane, mission: mission, phase: phase, message: st.text, warn: st.warn });
    }
  }

  // ---------- loop ----------------------------------------------------------
  function frame(ts) {
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    if (phase === 'flying') {
      var prevX = plane.x;
      RRFlight.step(plane, readInput(), dt);
      var ev = RRRings.update(mission, plane, prevX);
      if (ev === 'ring-passed') RRAudio.ring();
      if (ev === 'ring-missed') RRAudio.miss();
      if (plane.stalled && ts - stallBeepAt > 700) { stallBeepAt = ts; RRAudio.stallWarn(); }
      RRAudio.engine(plane.throttle, RRFlight.toKt(plane.speed), true);
      var contact = RRRings.judgeContact(mission, world, plane);
      if (contact !== 'fly') finish(contact);
      if (plane.x > world.courseEnd + 900 && phase === 'flying') finish('crash-sea'); // flew past everything
    } else {
      RRAudio.engine(0, 0, false);
    }
    render();
    requestAnimationFrame(frame);
  }

  // ---------- screenshot staging (?shot=n) ---------------------------------
  // Fixed, deterministic scenes: the same four frames the screenshots show.
  function stage(n) {
    reset();
    phase = 'flying';
    overlay.classList.add('hidden');
    RRHud.showHud(true);
    if (n === 1) {          // cover: chase view, ring ahead, islands below
      plane.x = 420; plane.y = -18; plane.alt = 126; plane.speed = 49; plane.throttle = 0.6; plane.bank = -7; plane.pitch = 3; plane.vy = 2.4;
    } else if (n === 2) {   // low pass over an island, course bending right
      plane.x = 2380; plane.y = 40; plane.alt = 96; plane.speed = 55; plane.throttle = 0.72; plane.bank = 16; plane.pitch = -2; plane.vy = -1.2;
      mission.next = 2; mission.rings[0].state = 'passed'; mission.rings[1].state = 'passed'; mission.score = 1000;
    } else if (n === 3) {   // through the gold: ring filling the windscreen
      plane.x = 3360; plane.y = -48; plane.alt = 92; plane.speed = 52; plane.throttle = 0.65; plane.bank = 5; plane.pitch = 1; plane.vy = 0.8;
      mission.next = 3; mission.rings[0].state = 'passed'; mission.rings[1].state = 'passed'; mission.rings[2].state = 'passed'; mission.score = 1500;
    } else {                // final: runway ahead, gear down, on the glide
      plane.x = 6760; plane.y = 4; plane.alt = 27; plane.speed = 30; plane.throttle = 0.3; plane.bank = 0; plane.pitch = -4; plane.fuel = 41; plane.vy = -2.6;
      mission.next = 7; mission.rings.forEach(function (r) { r.state = 'passed'; }); mission.score = 3500;
    }
    plane.time = [38, 74, 96, 168][n - 1] || 0;
    render();
    RRHud.render({ plane: plane, mission: mission, phase: phase, message: statusFor().text, warn: statusFor().warn });
    if (n === 4) RRHud.banner('FINAL APPROACH');
    window.__shotReady = n;
  }

  RRHud.grab();
  var shotParam = new URLSearchParams(window.location.search).get('shot');
  if (shotParam) {
    stage(parseInt(shotParam, 10) || 1);
  } else {
    RRHud.showHud(false);
    requestAnimationFrame(frame);
  }
  // staged frames still animate gently so a late capture catches the scene
  if (shotParam) { (function idle(ts) { render(); requestAnimationFrame(idle); })(0); }
})();
