// shots.js — the four deterministic screenshot poses. A shot is a fixed
// plane state + a fixed camera + a fixed mission moment, always from the
// same seed, so the same shot renders the same pixels on every run.
// ?shot=chase|cockpit|drop|landing&seed=7 — the starter's shots.json
// names the same four files.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  // Each pose: where the plane is, how she flies, what the mission says.
  // Values were picked by flying the canyon and freezing the best frames.
  // Note the landing pose: y sits 1.2m above strip 09's altitude (198 + 1.2
  // ground clearance + ~1.2 gear), so the wheels read as touching down.
  var POSES = {
    chase: {
      // Banking through the canyon with a glowing gate dead ahead and the
      // mesa strip far down the valley. The cover: everything in one frame.
      // Plane sits over the river (centreX(-560) ~ -61) at 105m, banking
      // LEFT toward gate 2 at (-125, 117, -645) — roll matches the turn.
      flight: { x: -61, y: 105, z: -560, heading: 0.15, pitch: 0.02, roll: -0.38, speed: 58, throttle: 0.72, fuel: 62, temp: 58, hull: 100, gearDown: false },
      mission: { index: 0, ringIndex: 1, ringTimer: 18, score: 150 },
      objective: 'Gate 2/8 — 18s left',
      camera: 'chase',
      frames: 40,
    },
    cockpit: {
      // On final for strip 05: runway lights ahead, windsock, dashboard lit.
      // 180m out, 16m above the strip — the runway reads in the windscreen.
      flight: { x: 60, y: 206, z: 140, heading: 0.02, pitch: -0.06, roll: 0.02, speed: 38, throttle: 0.3, fuel: 41, temp: 64, hull: 100, gearDown: true },
      mission: { index: 2, scan: 100, score: 1250 },
      objective: 'Land on a mesa strip — gear down, flare gentle, sink under 4.5 m/s',
      camera: 'cockpit',
      frames: 40,
    },
    drop: {
      // Low over the orange smoke, crate just out of the bay on its chute.
      // Over the river now: drop zone is (257, 380), plane approaches from
      // the south at 95m — 45m above the valley floor, under the 55m cap.
      flight: { x: 257, y: 95, z: 460, heading: 0.0, pitch: 0.0, roll: -0.12, speed: 38, throttle: 0.34, fuel: 55, temp: 61, hull: 100, gearDown: false },
      mission: { index: 1, score: 700 },
      objective: 'Drop zone 12m — slow under 42 m/s, low under 55m, press SPACE',
      crate: { x: 248, y: 90, z: 446, vy: 6 }, // left of the nose, clear of the attitude ball
      camera: 'chaseLow',
      frames: 40,
    },
    landing: {
      // Wheels just kissed strip 09: dust, flaps, SMOOTH LANDING banner.
      flight: { x: -560, y: 200.4, z: -700, heading: 0.5, pitch: 0.03, roll: 0, speed: 26, throttle: 0.12, fuel: 38, temp: 44, hull: 96, gearDown: true, landed: true },
      mission: { index: 2, scan: 100, score: 2100 },
      objective: 'Land on a mesa strip — gear down, flare gentle, sink under 4.5 m/s',
      flash: { big: 'SMOOTH LANDING — STRIP 09', sub: '+750 — fuel +35%, hull patched, engine cool. Sortie 2 is go.' },
      camera: 'chaseSide',
      frames: 40,
    },
  };

  function getPose(name) {
    return POSES[name] || null;
  }

  // Apply a pose to a fresh flight + mission state. Returns the camera mode.
  function applyPose(name, flight, missions) {
    var pose = getPose(name);
    if (!pose) return null;
    var f = pose.flight;
    flight.x = f.x;
    flight.y = f.y;
    flight.z = f.z;
    flight.heading = f.heading;
    flight.pitch = f.pitch;
    flight.roll = f.roll;
    flight.speed = f.speed;
    flight.throttle = f.throttle;
    flight.fuel = f.fuel;
    flight.temp = f.temp;
    flight.hull = f.hull;
    flight.gearDown = f.gearDown;
    flight.landed = !!f.landed;
    flight.verticalSpeed = -0.8;
    var m = pose.mission;
    missions.index = m.index;
    if (m.ringIndex !== undefined) missions.ringIndex = m.ringIndex;
    if (m.ringTimer !== undefined) missions.ringTimer = m.ringTimer;
    if (m.scan !== undefined) missions.scan = m.scan;
    missions.score = m.score;
    if (pose.crate) missions.crate = { x: pose.crate.x, y: pose.crate.y, z: pose.crate.z, vy: pose.crate.vy };
    if (pose.objective) missions.objective = pose.objective;
    if (pose.flash && K.Hud) {
      var el = document.getElementById('flash');
      if (el) {
        el.querySelector('.flash-big').textContent = pose.flash.big;
        el.querySelector('.flash-sub').textContent = pose.flash.sub;
        el.classList.add('show-static'); // no animation: identical every run
      }
    }
    return { camera: pose.camera, frames: pose.frames };
  }

  K.getShotPose = getPose;
  K.applyShotPose = applyPose;
})();
