// main.js — boots the game, runs the loop, owns the cameras and the screens
// (menu, pause, crash, debrief). The flight model, the world, the plane,
// the HUD and the missions each live in their own file; this one wires them.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});
  var THREE = window.THREE;

  var renderer, scene, camera, world, aircraft, flight, missions;
  var state = 'menu'; // menu | playing | paused | crashed | shot
  var cameraMode = 'chase'; // chase | cockpit
  var shotFrames = 0;
  var shotTotal = 0;
  var shotCamera = 'chase';
  var camPos = null;
  var camLook = null;
  var orbitYaw = 0;
  var orbitPitch = 0;
  var crateMesh = null;
  var time = 0;
  var lastTs = 0;

  function el(id) {
    return document.getElementById(id);
  }

  function show(id, on) {
    var e = el(id);
    if (e) e.style.display = on ? 'flex' : 'none';
  }

  function boot() {
    var params = new URLSearchParams(window.location.search);
    var shotName = params.get('shot');
    var seed = parseInt(params.get('seed') || '7', 10);

    var canvasHolder = el('game');
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    canvasHolder.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe8a87c, 420, 2500);
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 6000);
    camPos = new THREE.Vector3(0, 130, 930);
    camLook = new THREE.Vector3(0, 120, 0);

    // Golden-hour light: a warm low sun + sky bounce.
    var sun = new THREE.DirectionalLight(0xffd9a0, 1.35);
    sun.position.set(-900, 620, -1400);
    scene.add(sun);
    scene.add(new THREE.HemisphereLight(0x8fa3c8, 0x5a3a28, 0.85));
    var amb = new THREE.AmbientLight(0xffe0b8, 0.25);
    scene.add(amb);

    world = K.buildWorld(scene, seed);
    aircraft = K.buildAircraft();
    scene.add(aircraft.group);

    // The supply crate + parachute, shown while a drop is falling.
    crateMesh = new THREE.Group();
    var crate = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.4, 2.4),
      new THREE.MeshLambertMaterial({ color: 0x8a5a2b })
    );
    crateMesh.add(crate);
    var chute = new THREE.Mesh(
      new THREE.ConeGeometry(4.2, 3.2, 10, 1, true),
      new THREE.MeshLambertMaterial({ color: 0xf4f1de, side: THREE.DoubleSide })
    );
    chute.position.y = 5.4;
    crateMesh.add(chute);
    crateMesh.visible = false;
    scene.add(crateMesh);

    flight = K.createFlight(K.CONFIG);
    missions = K.createMissions(K.CONFIG);
    K.Hud.init();
    K.Input.init();

    window.addEventListener('resize', onResize);

    if (shotName) {
      enterShotMode(shotName);
    } else {
      wireMenu();
      show('menu', true);
      show('hud', false);
    }

    lastTs = performance.now();
    requestAnimationFrame(loop);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function wireMenu() {
    var start = el('btn-start');
    if (start) {
      start.addEventListener('click', function () {
        K.Audio.start();
        resetSortie();
        state = 'playing';
        show('menu', false);
        show('hud', true);
        show('cockpit', false);
      });
    }
    var again = el('btn-again');
    if (again) {
      again.addEventListener('click', function () {
        resetSortie();
        state = 'playing';
        show('crash', false);
        show('hud', true);
      });
    }
    var resume = el('btn-resume');
    if (resume) {
      resume.addEventListener('click', function () {
        state = 'playing';
        show('pause', false);
      });
    }
  }

  function resetSortie() {
    flight = K.createFlight(K.CONFIG);
    missions = K.createMissions(K.CONFIG);
    // Start on the valley floor runway, strip 05, facing down the canyon.
    var s05 = K.STRIPS[4];
    flight.x = s05.x;
    flight.z = s05.z - s05.len / 2 + 20;
    flight.y = s05.alt + 1.2;
    flight.heading = s05.heading;
    flight.speed = 0;
    flight.throttle = 0;
    flight.gearDown = true;
    flight.landed = true;
    world.rings.forEach(function (r) {
      r.passed = false;
      r.mesh.material = r.mesh.material.clone();
      r.mesh.material.color.setHex(K.PALETTE.ring);
      r.mesh.material.opacity = 1;
      r.mesh.material.transparent = false;
    });
    cameraMode = 'chase';
    orbitYaw = 0;
    orbitPitch = 0;
    document.body.classList.remove('cockpit-view');
  }

  // Shot mode: fixed pose, fixed frame count, then the loop stops so the
  // pixels are identical on every run. No menu, no audio, no randomness.
  function enterShotMode(name) {
    var applied = K.applyShotPose(name, flight, missions);
    if (!applied) {
      document.title = 'SHOT_UNKNOWN';
      return;
    }
    shotCamera = applied.camera;
    shotTotal = applied.frames;
    shotFrames = 0;
    state = 'shot';
    cameraMode = shotCamera === 'cockpit' ? 'cockpit' : 'chase';
    document.body.classList.toggle('cockpit-view', cameraMode === 'cockpit');
    show('menu', false);
    show('hud', true);
    show('cockpit', cameraMode === 'cockpit');
    // Pose the camera once right now so frame 1 already looks right.
    snapCamera(1 / 60);
    document.title = 'SHOT_' + name.toUpperCase();
  }

  function loop(ts) {
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 1 / 60);
    lastTs = ts;

    if (state === 'playing') {
      time += dt;
      if (K.Input.tapped('pause')) {
        state = 'paused';
        show('pause', true);
      } else if (K.Input.tapped('camera')) {
        cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
        document.body.classList.toggle('cockpit-view', cameraMode === 'cockpit');
        show('cockpit', cameraMode === 'cockpit');
      } else if (K.Input.tapped('restart')) {
        resetSortie();
      }
      if (state === 'playing') {
        var wasFlying = !flight.crashed;
        K.stepFlight(flight, K.Input, world.groundHeight, world.thermals, dt);
        K.updateMissions(missions, flight, world, K.Input, dt);
        K.poseAircraft(aircraft, flight, K.Input, dt, time);
        updateCrate(dt);
        updateCamera(dt);
        var def = K.MISSIONS[missions.index];
        K.Hud.update(flight, { name: def.name, objective: missions.objective }, missions.score);
        K.Audio.update(flight);
        if (wasFlying && flight.crashed) {
          state = 'crashed';
          K.Audio.crash();
          el('crash-cause').textContent = flight.crashCause;
          el('crash-score').textContent = 'Score ' + missions.score + ' — sortie ' + missions.lap;
          show('crash', true);
          show('hud', false);
        }
      }
    } else if (state === 'shot') {
      // Fixed steps, fixed frames: the same shot twice is the same picture.
      var fdt = 1 / 60;
      time += fdt;
      K.stepFlight(flight, K.Input, world.groundHeight, world.thermals, 0);
      K.poseAircraft(aircraft, flight, K.Input, fdt, time);
      updateCrate(fdt);
      snapCamera(fdt);
      var sdef = K.MISSIONS[missions.index];
      K.Hud.update(flight, { name: sdef.name, objective: missions.objective }, missions.score);
      shotFrames++;
      if (shotFrames >= shotTotal) {
        document.title = 'SHOT_READY';
        renderer.render(scene, camera);
        return; // stop the loop: pixels frozen, identical every run
      }
    } else if (state === 'menu') {
      // The menu orbits the parked plane on strip 05 so the title screen
      // already shows the canyon, the plane and the light.
      time += dt;
      if (!flight.landed) resetSortie();
      K.poseAircraft(aircraft, flight, K.Input, dt, time);
      var a = time * 0.08;
      camPos.set(flight.x + Math.sin(a) * 26, flight.y + 9, flight.z + Math.cos(a) * 26);
      camLook.set(flight.x, flight.y + 1, flight.z);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }

    K.Input.endFrame();
    renderer.render(scene, camera);
    if (state !== 'shot' || shotFrames < shotTotal) requestAnimationFrame(loop);
  }

  function updateCrate(dt) {
    if (missions.crate) {
      crateMesh.visible = true;
      crateMesh.position.set(missions.crate.x, missions.crate.y, missions.crate.z);
      crateMesh.rotation.y += dt * 0.6;
    } else {
      crateMesh.visible = false;
    }
  }

  // Chase: behind and above, smoothed, with a mouse-drag orbit offset.
  // Cockpit: at the nose, looking down the valley, dashboard on.
  function updateCamera(dt) {
    var drag = K.Input.dragDelta();
    orbitYaw -= drag.x * 0.003;
    orbitPitch = Math.max(-0.4, Math.min(0.5, orbitPitch + drag.y * 0.003));
    snapCamera(dt);
  }

  function snapCamera(dt) {
    var fw = K.flightForward(flight);
    var cockpit = cameraMode === 'cockpit' || shotCamera === 'cockpit';
    // Solid prop blades would fill the windscreen in cockpit view; the
    // translucent disc stays, reading as the spinning-prop blur.
    aircraft.blades.forEach(function (b) {
      b.visible = !cockpit;
    });
    if (cockpit) {
      // Above the canopy and a touch forward: the runway stays in view,
      // the nose reads as the aircraft at the bottom, and no glass fills
      // the windscreen.
      var cx = flight.x + fw.x * 1.4;
      var cy = flight.y + 2.1;
      var cz = flight.z + fw.z * 1.4;
      camPos.set(cx, cy, cz);
      camLook.set(flight.x + fw.x * 60, flight.y + fw.y * 60 - 2.5, flight.z + fw.z * 60);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      camera.rotation.z += flight.roll * 0.55; // the horizon banks with you
      return;
    }
    var dist = shotCamera === 'chaseLow' ? 13 : shotCamera === 'chaseSide' ? 15 : 17;
    var height = shotCamera === 'chaseLow' ? 3.5 : shotCamera === 'chaseSide' ? 4 : 5.5;
    var side = shotCamera === 'chaseSide' ? 1 : 0;
    var bx = flight.x - fw.x * dist + -fw.z * side * 9;
    var bz = flight.z - fw.z * dist + fw.x * side * 9;
    var by = flight.y + height;
    // Orbit offset from the mouse drag.
    var ox = Math.sin(orbitYaw) * 6;
    var oz = Math.cos(orbitYaw) * 6;
    // In shot mode the first frame teleports: no lerp drift, the plane is
    // exactly where the pose put it, the same on every run.
    var instant = state === 'shot' && shotFrames === 0;
    var k = instant ? 1 : 1 - Math.exp(-dt * 5);
    camPos.x += (bx + ox - camPos.x) * k;
    camPos.y += (by + orbitPitch * 10 - camPos.y) * k;
    camPos.z += (bz + oz - camPos.z) * k;
    camLook.set(flight.x + fw.x * 24, flight.y + fw.y * 24, flight.z + fw.z * 24);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // Boot once the page is parsed (scripts load in order at the end of body).
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
