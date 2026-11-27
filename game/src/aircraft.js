// aircraft.js — the Kestrel-09 herself: a twin-boom prop plane built from
// primitives, with ailerons, elevator, rudder and a spinning prop that all
// move with the flight state. One job: look built, and show what she does.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});
  var THREE = window.THREE;

  function buildAircraft() {
    var pal = K.PALETTE;
    var body = new THREE.MeshLambertMaterial({ color: pal.planeBody });
    var accent = new THREE.MeshLambertMaterial({ color: pal.planeAccent });
    var dark = new THREE.MeshLambertMaterial({ color: 0x33302e });
    var glass = new THREE.MeshLambertMaterial({
      color: pal.canopy,
      transparent: true,
      opacity: 0.32,
    }); // real glass: the pilot — and the cockpit camera — see through it

    var plane = new THREE.Group();

    // Fuselage: a tapered pod with a glass canopy and a yellow nose band.
    var fus = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.8, 7.4, 10), body);
    fus.rotation.x = Math.PI / 2;
    plane.add(fus);
    var nose = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.15, 1.6, 10), accent);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = -4.4;
    plane.add(nose);
    var canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8), glass);
    canopy.scale.set(0.9, 0.62, 1.7);
    canopy.position.set(0, 0.85, -1.2);
    plane.add(canopy);
    // Spinner + prop disc (spins with throttle).
    var spinner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 10), accent);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.z = -5.7;
    plane.add(spinner);
    var prop = new THREE.Group();
    var bladeMat = new THREE.MeshLambertMaterial({ color: 0x222222 });
    var b1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.1), bladeMat);
    var b2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.32, 0.1), bladeMat);
    prop.add(b1);
    prop.add(b2);
    // The translucent disc is the spinning-prop blur; the solid blades are
    // hidden in cockpit view, where they would fill the windscreen.
    var disc = new THREE.Mesh(
      new THREE.CircleGeometry(2.5, 24),
      new THREE.MeshBasicMaterial({
        color: 0xcccccc,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    prop.add(disc);
    prop.position.z = -5.5;
    plane.add(prop);

    // Main wing: long, slightly swept, yellow tips. Ailerons hinge at the back.
    var wing = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.28, 2.6), body);
    wing.position.set(0, 0.1, 0.6);
    plane.add(wing);
    var tipL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 2.6), accent);
    tipL.position.set(-7.6, 0.1, 0.6);
    plane.add(tipL);
    var tipR = tipL.clone();
    tipR.position.x = 7.6;
    plane.add(tipR);
    function makeAileron(side) {
      var a = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.9), accent);
      a.position.set(side * 5.4, 0.08, 2.3);
      a.geometry.translate(0, 0, -0.45); // hinge at the leading edge
      a.position.z = 2.3;
      plane.add(a);
      return a;
    }
    var ailL = makeAileron(-1);
    var ailR = makeAileron(1);

    // Twin booms + tailplane + twin fins. The Kestrel's signature silhouette.
    var boomGeo = new THREE.CylinderGeometry(0.42, 0.3, 6.4, 8);
    [-4.4, 4.4].forEach(function (bx) {
      var boom = new THREE.Mesh(boomGeo, body);
      boom.rotation.x = Math.PI / 2;
      boom.position.set(bx, 0.25, 3.4);
      plane.add(boom);
      var fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 2.2), accent);
      fin.position.set(bx, 1.5, 6.2);
      plane.add(fin);
      var rudder = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 0.9), dark);
      rudder.geometry.translate(0, 0, -0.45);
      rudder.position.set(bx, 1.5, 7.2);
      plane.add(rudder);
      if (bx < 0) plane.userData.rudderL = rudder;
      else plane.userData.rudderR = rudder;
    });
    var tailplane = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 1.9), body);
    tailplane.position.set(0, 0.5, 6.4);
    plane.add(tailplane);
    var elevator = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 0.8), accent);
    elevator.geometry.translate(0, 0, -0.4);
    elevator.position.set(0, 0.5, 7.35);
    plane.add(elevator);

    // Nav lights: red left, green right, white tail — they read at dusk.
    var lamps = [];
    function lamp(color, x, y, z) {
      var l = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 6),
        new THREE.MeshBasicMaterial({ color: color })
      );
      l.position.set(x, y, z);
      plane.add(l);
      lamps.push(l);
      return l;
    }
    lamp(0xff2a2a, -7.9, 0.15, 0.6);
    lamp(0x2aff66, 7.9, 0.15, 0.6);
    lamp(0xffffff, 0, 0.6, 6.9);
    // Exhaust glow under the nose.
    var exhaust = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff8c1a })
    );
    exhaust.position.set(0.7, -0.9, -4.2);
    plane.add(exhaust);

    // Landing gear: fixed, with wheels that show when she is low.
    var gear = new THREE.Group();
    [-2.6, 2.6].forEach(function (gx) {
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.7, 6), dark);
      leg.position.set(gx, -1.1, -0.6);
      gear.add(leg);
      var wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(gx, -1.9, -0.6);
      gear.add(wheel);
    });
    plane.add(gear);

    return {
      group: plane,
      prop: prop,
      blades: [b1, b2],
      ailL: ailL,
      ailR: ailR,
      elevator: elevator,
      gear: gear,
      lamps: lamps,
    };
  }

  // Pose the plane from the flight state: position, bank, pitch, heading,
  // and every control surface follows the pilot's hands.
  function poseAircraft(ac, f, input, dt, time) {
    var g = ac.group;
    g.position.set(f.x, f.y, f.z);
    g.rotation.set(0, 0, 0);
    g.rotation.y = f.heading;
    g.rotateX(-f.pitch);
    g.rotateZ(f.roll);
    // Prop spins faster with throttle; the disc fades in with RPM.
    var rpm = 4 + f.throttle * 42 + f.speed * 0.12;
    ac.prop.rotation.z += rpm * dt;
    // Ailerons oppose each other; elevator follows pitch input; rudder follows.
    var rollIn = (input.held('rollRight') ? 1 : 0) - (input.held('rollLeft') ? 1 : 0);
    var pitchIn = (input.held('pitchUp') ? 1 : 0) - (input.held('pitchDown') ? 1 : 0);
    var rudderIn = (input.held('rudderRight') ? 1 : 0) - (input.held('rudderLeft') ? 1 : 0);
    ac.ailL.rotation.x = -rollIn * 0.5;
    ac.ailR.rotation.x = rollIn * 0.5;
    ac.elevator.rotation.x = -pitchIn * 0.45;
    g.userData.rudderL.rotation.y = -rudderIn * 0.4;
    g.userData.rudderR.rotation.y = -rudderIn * 0.4;
    // Gear shows when down or when she is low and slow.
    ac.gear.visible = f.gearDown || f.y < 60;
    // Nav lights blink gently; exhaust glows with throttle.
    var blink = 0.6 + 0.4 * Math.sin(time * 4);
    ac.lamps.forEach(function (l) {
      l.material.transparent = true;
      l.material.opacity = blink;
    });
  }

  K.buildAircraft = buildAircraft;
  K.poseAircraft = poseAircraft;
})();
