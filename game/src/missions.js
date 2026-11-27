// missions.js — the sortie loop: three jobs in a row, then it loops harder.
// Gate Run, Supply Drop, Relay Scan + Touchdown. One job: know what the
// pilot has to do next, and pay them when they do it.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  function createMissions(cfg) {
    return {
      index: 0, // which of the three jobs
      lap: 1, // how many full sorties flown
      score: 0,
      ringIndex: 0,
      ringTimer: cfg.gateSegmentTime,
      dropDone: false,
      crate: null, // falling crate {x,y,z,vy} or null
      scan: 0, // 0..100 around the relay tower
      landedOn: null, // strip id of the last landing
      objective: '',
      done: false,
      events: [], // text log for the debrief screen
    };
  }

  function currentDef(m) {
    return K.MISSIONS[m.index];
  }

  function log(m, text) {
    m.events.push(text);
    if (m.events.length > 8) m.events.shift();
  }

  // The next glowing ring. Rings are pre-built in the world; this only
  // tracks which one is live and whether the plane just threaded it.
  function updateGates(m, f, world, cfg, dt) {
    var ring = world.rings[m.ringIndex];
    if (!ring) return;
    m.ringTimer -= dt;
    m.objective =
      'Gate ' + (m.ringIndex + 1) + '/' + cfg.gateRunRings + ' — ' + Math.ceil(m.ringTimer) + 's left';
    // Passed the ring? Plane within the torus, roughly in its plane.
    var dx = f.x - ring.x;
    var dy = f.y - ring.y;
    var dz = f.z - ring.z;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < cfg.ringRadius + 2) {
      ring.passed = true;
      ring.mesh.material = ring.mesh.material.clone();
      ring.mesh.material.color.setHex(0x38f2af);
      ring.mesh.material.transparent = true;
      ring.mesh.material.opacity = 0.45;
      m.score += cfg.ringBonus;
      K.Hud.flash('GATE ' + (m.ringIndex + 1) + ' CLEAR', '+' + cfg.ringBonus + ' — keep the speed up');
      log(m, 'Gate ' + (m.ringIndex + 1) + ' clear (+' + cfg.ringBonus + ')');
      m.ringIndex++;
      m.ringTimer = cfg.gateSegmentTime;
      if (m.ringIndex >= cfg.gateRunRings) {
        m.index = 1;
        K.Hud.flash('GATE RUN COMPLETE', 'Next job: supply drop over the orange smoke');
        log(m, 'Gate run complete — on to the drop');
      }
    } else if (m.ringTimer <= 0) {
      // Timer out: the gate stays, the clock just resets. No cheap deaths.
      m.ringTimer = cfg.gateSegmentTime;
      K.Hud.flash('SEGMENT TIMER OUT', 'The gate is still there — fly it again');
    }
  }

  function updateDrop(m, f, world, cfg, input, dt) {
    var dz = K.DROP_ZONE;
    var ground = world.groundHeight(f.x, f.z);
    var height = f.y - ground;
    var dist = Math.hypot(f.x - dz.x, f.z - dz.z);
    m.objective =
      'Drop zone ' + Math.round(dist) + 'm — slow under 42 m/s, low under 55m, press SPACE';
    if (input.tapped('drop') && !m.dropDone && !m.crate) {
      if (f.speed <= cfg.dropMaxSpeed && height <= cfg.dropMaxHeight && dist <= dz.radius + 40) {
        m.crate = { x: f.x, y: f.y - 2, z: f.z, vy: 0 };
        K.Hud.flash('CRATE AWAY', 'Parachute out — watch it land');
        log(m, 'Crate dropped over the camp');
      } else {
        K.Hud.flash('DROP REFUSED', 'Too fast, too high, or off the zone — come around again');
      }
    }
    if (m.crate) {
      var c = m.crate;
      c.vy = Math.min(c.vy + 6 * dt, 9); // the chute opens, she floats down
      c.y -= c.vy * dt;
      var cg = world.groundHeight(c.x, c.z);
      if (c.y <= cg + 1) {
        var hit = Math.hypot(c.x - dz.x, c.z - dz.z);
        m.crate = null;
        if (hit <= dz.radius) {
          m.dropDone = true;
          m.score += cfg.dropBonus;
          K.Hud.flash('SUPPLIES DELIVERED', '+' + cfg.dropBonus + ' — the miners wave thanks');
          log(m, 'Supplies delivered (+' + cfg.dropBonus + ')');
          m.index = 2;
        } else {
          K.Hud.flash('CRATE MISSED THE CAMP', 'It landed ' + Math.round(hit) + 'm off — try another pass');
          log(m, 'Crate missed by ' + Math.round(hit) + 'm');
        }
      }
    }
  }

  function updateRelay(m, f, world, cfg, dt) {
    var r = K.RELAY;
    var dist = Math.hypot(f.x - r.x, f.z - r.z);
    var heightBand = f.y > r.y + 20 && f.y < r.y + 160;
    if (m.scan < 100) {
      if (dist < cfg.scanRadius && heightBand) {
        m.scan = Math.min(100, m.scan + (100 / cfg.scanTime) * dt);
      }
      m.objective =
        'Scan the relay tower: ' + Math.round(m.scan) + '% — orbit inside 60m, 20–160m above the mesa';
      if (m.scan >= 100) {
        m.score += cfg.scanBonus;
        K.Hud.flash('RELAY SCANNED 100%', '+' + cfg.scanBonus + ' — now put her down on strip 09');
        log(m, 'Relay scan complete (+' + cfg.scanBonus + ')');
      }
    } else {
      // Land on ANY strip: the strip under the plane decides the reward.
      m.objective = 'Land on a mesa strip — gear down, flare gentle, sink under 4.5 m/s';
      if (f.landed) {
        var strip = nearestStrip(f);
        if (strip && !m.landedOn) {
          m.landedOn = strip.id;
          var smooth = -f.verticalSpeed < 1.6;
          var gain = cfg.landingBonus + (smooth ? cfg.smoothBonus : 0);
          m.score += gain;
          f.fuel = Math.min(100, f.fuel + 35);
          f.hull = Math.min(100, f.hull + 12);
          f.temp = Math.max(15, f.temp - 40);
          K.Hud.flash(
            (smooth ? 'SMOOTH LANDING' : 'LANDING') + ' — STRIP ' + strip.id,
            '+' + gain + ' — fuel +35%, hull patched, engine cool. Sortie ' + (m.lap + 1) + ' is go.'
          );
          log(m, 'Landed strip ' + strip.id + ' (+' + gain + ')');
          // New sortie: harder clock, rings reset to mint.
          m.lap++;
          m.index = 0;
          m.ringIndex = 0;
          m.ringTimer = Math.max(18, cfg.gateSegmentTime - (m.lap - 1) * 3);
          m.dropDone = false;
          m.scan = 0;
          m.landedOn = null;
          world.rings.forEach(function (rg) {
            rg.passed = false;
            rg.mesh.material = rg.mesh.material.clone();
            rg.mesh.material.color.setHex(K.PALETTE.ring);
            rg.mesh.material.opacity = 1;
            rg.mesh.material.transparent = false;
          });
        }
      }
    }
  }

  function nearestStrip(f) {
    var best = null;
    var bestD = 1e9;
    K.STRIPS.forEach(function (s) {
      var d = Math.hypot(f.x - s.x, f.z - s.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    });
    return bestD < 160 ? best : null;
  }

  function updateMissions(m, f, world, input, dt) {
    var cfg = K.CONFIG;
    if (f.crashed) return;
    if (m.index === 0) updateGates(m, f, world, cfg, dt);
    else if (m.index === 1) updateDrop(m, f, world, cfg, input, dt);
    else updateRelay(m, f, world, cfg, dt);
  }

  K.createMissions = createMissions;
  K.updateMissions = updateMissions;
  K.currentMissionDef = currentDef;
})();
