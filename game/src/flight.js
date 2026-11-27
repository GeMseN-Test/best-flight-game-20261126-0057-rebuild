// flight.js — the flight model. Arcade, but honest: lift needs speed, a
// climb costs speed, a stall drops the nose, and the ground always wins.
// One job: turn pilot input + the world into a new plane state each step.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function createFlight(cfg) {
    return {
      // pose
      x: 0,
      y: 120,
      z: 900,
      heading: 0, // radians, 0 = north (-z)
      pitch: 0, // radians, + = nose up
      roll: 0, // radians, + = bank right
      speed: 42, // m/s along the nose
      throttle: 0.55,
      gearDown: false,
      // resources
      fuel: cfg.fuelCapacity,
      temp: 22, // engine temp, percent
      hull: cfg.hullMax,
      // derived each step
      verticalSpeed: 0,
      stalled: false,
      inThermal: false,
      gliding: false, // true when the tank is dry
      overheat: false,
      crashed: false,
      crashCause: '',
      landed: false,
      time: 0,
    };
  }

  // Forward unit vector from heading/pitch (roll does not change the nose).
  function forwardOf(f) {
    var cp = Math.cos(f.pitch);
    return {
      x: Math.sin(f.heading) * cp,
      y: Math.sin(f.pitch),
      z: -Math.cos(f.heading) * cp,
    };
  }

  // One fixed step of flight. dt is seconds. groundHeight(x, z) is the world.
  function stepFlight(f, input, groundHeight, thermals, dt) {
    var cfg = K.CONFIG;
    if (f.crashed) return f;
    f.time += dt;

    // --- throttle ---
    if (input.held('throttleUp')) f.throttle = clamp(f.throttle + 0.7 * dt, 0, 1);
    if (input.held('throttleDown')) f.throttle = clamp(f.throttle - 0.7 * dt, 0, 1);
    if (input.tapped('gear')) f.gearDown = !f.gearDown;

    // --- fuel ---
    var burn = f.throttle > 0.02 ? cfg.fuelBurn * f.throttle + cfg.fuelBurnIdle : cfg.fuelBurnIdle;
    f.fuel = Math.max(0, f.fuel - burn * dt);
    f.gliding = f.fuel <= 0;

    // --- heat: full throttle + climb cooks the engine; idle and thermals cool it ---
    var climbing = Math.sin(f.pitch) > 0.12;
    var heatIn = f.throttle * cfg.heatRate + (climbing && f.throttle > 0.6 ? 4 : 0);
    var heatOut = cfg.coolRate * (1 - f.throttle * 0.7);
    f.temp = clamp(f.temp + (heatIn - heatOut) * dt, 15, 115);
    f.overheat = f.temp >= cfg.overheatAt;

    // --- thermals: cut the throttle inside a golden column and she lifts you free ---
    f.inThermal = false;
    var i, t;
    for (i = 0; i < thermals.length; i++) {
      t = thermals[i];
      var dx = f.x - t.x;
      var dz = f.z - t.z;
      if (dx * dx + dz * dz < t.radius * t.radius && f.y > t.baseY && f.y < t.topY) {
        f.inThermal = true;
        if (f.throttle <= 0.25) {
          f.temp = Math.max(15, f.temp - cfg.thermalCool * dt);
        }
      }
    }

    // --- controls: roll banks the wing, pitch follows the elevator, bank turns us ---
    var rollIn = (input.held('rollRight') ? 1 : 0) - (input.held('rollLeft') ? 1 : 0);
    var pitchIn = (input.held('pitchUp') ? 1 : 0) - (input.held('pitchDown') ? 1 : 0);
    var rudderIn = (input.held('rudderRight') ? 1 : 0) - (input.held('rudderLeft') ? 1 : 0);
    var authority = clamp(f.speed / 45, 0.25, 1); // slow = mushy controls
    var targetRoll = rollIn * 1.1;
    f.roll += (targetRoll - f.roll) * Math.min(1, 3.2 * dt);
    f.roll = clamp(f.roll, -1.2, 1.2);
    f.pitch += pitchIn * cfg.pitchRate * authority * dt;
    f.pitch = clamp(f.pitch, -0.6, 0.6);
    // Bank turns the nose; a touch of rudder sharpens it.
    f.heading += (-f.roll * cfg.turnRate + rudderIn * 0.25 * authority) * dt;
    // Banked flight bleeds a little lift; level the wings to stop turning.
    if (Math.abs(rollIn) < 0.01) f.roll *= Math.max(0, 1 - 1.4 * dt);

    // --- speed: thrust minus drag, climb costs, dive pays, thermals gift lift ---
    var thrust = f.gliding ? 0 : f.throttle * cfg.maxThrust * (f.overheat ? 0.4 : 1);
    var drag = cfg.drag * f.speed * f.speed * (f.gearDown ? 1 + cfg.gearDrag : 1);
    var slope = -Math.sin(f.pitch); // + when diving
    var accel = thrust - drag + slope * cfg.gravity * (slope > 0 ? cfg.diveGain : cfg.climbBleed);
    f.speed = clamp(f.speed + accel * dt, 0, cfg.maxSpeed);

    // --- stall: below stall speed the wing quits and the nose drops ---
    f.stalled = f.speed < cfg.stallSpeed && f.y > groundHeight(f.x, f.z) + 2;
    if (f.stalled) {
      f.pitch = Math.max(f.pitch - 0.9 * dt, -0.5);
    }

    // --- move ---
    var fw = forwardOf(f);
    var lift = f.inThermal && f.throttle <= 0.25 ? cfg.thermalLift : 0;
    var vy = fw.y * f.speed + lift - (f.stalled ? 12 : 0);
    f.verticalSpeed = vy;
    f.x += fw.x * f.speed * dt;
    f.y += vy * dt;
    f.z += fw.z * f.speed * dt;

    // --- the ground ---
    var g = groundHeight(f.x, f.z);
    if (f.y <= g + 1.2) {
      // Touching down: a gentle kiss is a landing, anything else is damage.
      var vs = -vy;
      f.y = g + 1.2;
      if (vs <= cfg.hardLandingVs && f.speed < 46 && Math.abs(f.pitch) < 0.22) {
        f.landed = true;
        f.speed = Math.max(0, f.speed - 26 * dt); // rollout
      } else if (vs >= cfg.crashVs || f.speed > 60) {
        f.crashed = true;
        f.crashCause =
          vs >= cfg.crashVs
            ? 'Slammed into the canyon floor at ' + Math.round(vs) + ' m/s down.'
            : 'Hit the ground at ' + Math.round(f.speed) + ' m/s. The canyon always wins.';
      } else {
        // Hard landing: it hurts, but she flies on.
        f.hull = Math.max(0, f.hull - (vs - cfg.hardLandingVs) * 9);
        f.landed = true;
        f.speed = Math.max(0, f.speed - 30 * dt);
        if (f.hull <= 0) {
          f.crashed = true;
          f.crashCause = 'The hull gave up after one hard landing too many.';
        }
      }
    } else {
      f.landed = false;
    }

    // --- world edge: a soft wall turns you back, it never kills you ---
    var half = cfg.worldSize / 2;
    if (Math.abs(f.x) > half || Math.abs(f.z) > half) {
      f.heading += Math.PI * dt * 0.5;
    }
    return f;
  }

  K.createFlight = createFlight;
  K.stepFlight = stepFlight;
  K.flightForward = forwardOf;
})();
