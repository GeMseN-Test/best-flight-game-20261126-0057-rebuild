// terrain.js — the canyon itself: heightfield, river, mesas, airstrips,
// glowing rings, thermals and the relay tower. One job: build the world
// and answer "how high is the ground here?" for the flight model.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});
  var THREE = window.THREE;

  // --- the valley: a winding river canyon cut through high mesas ---
  // Centreline of the river meanders with z; the floor is low, the walls
  // rise to mesa height, and strata steps give the cliffs their layers.
  function makeHeight(seed) {
    var rng = K.makeRng(seed);
    var wobble = K.noise1(K.makeRng(seed + 11), 24);
    var bumps = K.noise1(K.makeRng(seed + 23), 40);
    var strata = [46, 78, 118, 158, 196];

    function centreX(z) {
      return 240 * Math.sin(z * 0.0016) + 130 * Math.sin(z * 0.0007 + 1.7);
    }
    function raw(x, z) {
      var d = Math.abs(x - centreX(z));
      var t = d / 300; // 0 on the river, 1 on the mesa
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var s = t * t * (3 - 2 * t); // smoothstep
      var floor = 42 + 14 * (wobble(z * 0.001 + 0.5) - 0.5);
      var mesa = 196 + 26 * (bumps(x * 0.001 + z * 0.0006) - 0.5);
      var h = floor + (mesa - floor) * s;
      // strata: quantise the cliff band so the walls read as rock layers.
      if (s > 0.12 && s < 0.97) {
        var k = 0;
        var best = 1e9;
        var i;
        for (i = 0; i < strata.length; i++) {
          var dd = Math.abs(h - strata[i]);
          if (dd < best) {
            best = dd;
            k = i;
          }
        }
        h = h * 0.72 + strata[k] * 0.28;
      }
      return h;
    }
    return { raw: raw, centreX: centreX };
  }

  // Mesa airstrips: flat pads carved into the high ground.
  var STRIPS = [
    { id: '09', x: -560, z: -720, alt: 198, heading: 0.5, len: 260 },
    { id: '27', x: 620, z: -180, alt: 202, heading: -0.35, len: 240 },
    { id: '14', x: -420, z: 620, alt: 195, heading: 1.1, len: 220 },
    { id: '32', x: 480, z: 780, alt: 200, heading: -1.2, len: 230 },
    { id: '05', x: 60, z: -60, alt: 190, heading: 0.05, len: 280 },
  ];

  // Golden thermal columns: cut the throttle inside one and ride it up.
  // Their x sits on the river line centreX(z): z=-420 -> -21, z=240 -> 214,
  // z=820 -> 331. A column on the mesa would be buried in rock.
  var THERMALS = [
    { x: -21, z: -420, radius: 55, baseY: 60, topY: 420 },
    { x: 214, z: 240, radius: 60, baseY: 60, topY: 430 },
    { x: 331, z: 820, radius: 50, baseY: 60, topY: 400 },
  ];

  // The drop zone: a mining camp in the valley, marked by orange smoke.
  // x = centreX(380) ~ 257, on the river — not on the mesa.
  var DROP_ZONE = { x: 257, z: 380, radius: 26 };

  // The relay tower stands on the mesa by strip 09.
  var RELAY = { x: -560, z: -820, y: 198 };

  function buildWorld(scene, seed) {
    var cfg = K.CONFIG;
    var pal = K.PALETTE;
    var H = makeHeight(seed);
    var rng = K.makeRng(seed + 5);

    // Ground height the flight model uses: raw canyon, flattened near strips.
    function groundHeight(x, z) {
      var h = H.raw(x, z);
      var i, s;
      for (i = 0; i < STRIPS.length; i++) {
        s = STRIPS[i];
        var dx = x - s.x;
        var dz = z - s.z;
        var d = Math.sqrt(dx * dx + dz * dz);
        var r = 190;
        if (d < r) {
          var w = 0.5 + 0.5 * Math.cos((Math.PI * d) / r);
          h = h * (1 - w) + s.alt * w;
        }
      }
      return h;
    }

    // --- terrain mesh: 200x200 segments, vertex colours by height + slope ---
    var SIZE = cfg.worldSize;
    var SEG = 180;
    var geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var colors = new Float32Array(pos.count * 3);
    var cCliff = new THREE.Color(pal.cliff);
    var cCliffDark = new THREE.Color(pal.cliffDark);
    var cPine = new THREE.Color(pal.pine);
    var cSand = new THREE.Color(pal.sand);
    var cShadow = new THREE.Color(pal.valleyShadow);
    var tmp = new THREE.Color();
    var i, x, z, h, hL, hR, slope;
    for (i = 0; i < pos.count; i++) {
      x = pos.getX(i);
      z = pos.getZ(i);
      h = groundHeight(x, z);
      pos.setY(i, h);
      hL = groundHeight(x - 12, z);
      hR = groundHeight(x + 12, z);
      slope = Math.abs(hR - hL) / 24;
      if (h < 62) tmp.copy(cSand).lerp(cShadow, 0.25);
      else if (slope > 0.55) tmp.copy(cCliff).lerp(cCliffDark, rng.next() * 0.4);
      else if (h > 150) tmp.copy(cPine).lerp(cCliffDark, 0.25);
      else tmp.copy(cCliff).lerp(cSand, 0.35);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var terrain = new THREE.Mesh(
      geo,
      new THREE.MeshLambertMaterial({ vertexColors: true })
    );
    scene.add(terrain);

    // --- river: a turquoise ribbon down the valley floor ---
    var riverPts = [];
    for (z = -SIZE / 2; z <= SIZE / 2; z += 40) {
      riverPts.push(new THREE.Vector3(H.centreX(z), 0, z));
    }
    var riverCurve = new THREE.CatmullRomCurve3(riverPts);
    var riverGeo = new THREE.PlaneGeometry(46, SIZE, 1, 120);
    riverGeo.rotateX(-Math.PI / 2);
    var rp = riverGeo.attributes.position;
    for (i = 0; i < rp.count; i++) {
      var rz = rp.getZ(i);
      var rx = rp.getX(i);
      var cx = H.centreX(rz);
      rp.setX(i, cx + rx * 0.9);
      rp.setY(i, groundHeight(cx + rx * 0.9, rz) + 1.2);
    }
    riverGeo.computeVertexNormals();
    var river = new THREE.Mesh(
      riverGeo,
      new THREE.MeshLambertMaterial({
        color: pal.river,
        transparent: true,
        opacity: 0.9,
      })
    );
    scene.add(river);

    // --- pine forest on the mesas: instanced cones, seeded ---
    var treeGeo = new THREE.ConeGeometry(7, 22, 6);
    var treeMat = new THREE.MeshLambertMaterial({ color: pal.pine });
    var trees = new THREE.InstancedMesh(treeGeo, treeMat, 420);
    var m4 = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    var sc = new THREE.Vector3();
    var placed = 0;
    var guard = 0;
    while (placed < 420 && guard++ < 6000) {
      x = rng.range(-SIZE / 2, SIZE / 2);
      z = rng.range(-SIZE / 2, SIZE / 2);
      h = groundHeight(x, z);
      if (h < 165) continue;
      var nearStrip = false;
      var si;
      for (si = 0; si < STRIPS.length; si++) {
        if (Math.hypot(x - STRIPS[si].x, z - STRIPS[si].z) < 170) nearStrip = true;
      }
      if (nearStrip) continue;
      var s = rng.range(0.7, 1.6);
      sc.set(s, s * rng.range(0.9, 1.4), s);
      m4.compose(new THREE.Vector3(x, h + 9 * sc.y, z), q, sc);
      trees.setMatrixAt(placed++, m4);
    }
    trees.count = placed;
    scene.add(trees);

    // --- boulders: dark rocks scattered on the mesas and valley floor, so
    // the high ground reads as terrain, not a flat orange void ---
    var rockGeo = new THREE.DodecahedronGeometry(2.2, 0);
    var rockMat = new THREE.MeshLambertMaterial({ color: 0x5a2e22 });
    var rocks = new THREE.InstancedMesh(rockGeo, rockMat, 220);
    placed = 0;
    guard = 0;
    while (placed < 220 && guard++ < 4000) {
      x = rng.range(-SIZE / 2, SIZE / 2);
      z = rng.range(-SIZE / 2, SIZE / 2);
      h = groundHeight(x, z);
      var s2 = rng.range(0.5, 2.4);
      sc.set(s2, s2 * rng.range(0.6, 1), s2);
      m4.compose(new THREE.Vector3(x, h + 0.5, z), q, sc);
      rocks.setMatrixAt(placed++, m4);
    }
    rocks.count = placed;
    scene.add(rocks);

    // --- airstrips: dark asphalt pads with white dashes, PAPI lights, windsock ---
    var stripGroup = new THREE.Group();
    var asphalt = new THREE.MeshLambertMaterial({ color: 0x2e2a33 });
    var paint = new THREE.MeshBasicMaterial({ color: 0xf4f1de });
    var papiG = new THREE.MeshBasicMaterial({ color: 0x39ff6a });
    var papiR = new THREE.MeshBasicMaterial({ color: 0xff4040 });
    STRIPS.forEach(function (s) {
      var g = new THREE.Group();
      var pad = new THREE.Mesh(new THREE.BoxGeometry(26, 1.5, s.len), asphalt);
      pad.position.y = 0.8;
      g.add(pad);
      var d;
      for (d = -s.len / 2 + 18; d < s.len / 2 - 10; d += 26) {
        var dash = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 11), paint);
        dash.position.set(0, 1.7, d);
        g.add(dash);
      }
      var p;
      for (p = 0; p < 4; p++) {
        var papi = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.2), p < 2 ? papiR : papiG);
        papi.position.set(p % 2 === 0 ? -16 : 16, 1.2, s.len / 2 - 26 - p * 3);
        g.add(papi);
      }
      // windsock: orange cone on a pole at the strip's edge.
      var pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 12, 6),
        new THREE.MeshLambertMaterial({ color: 0xdddddd })
      );
      pole.position.set(20, 6, -s.len / 2 + 14);
      g.add(pole);
      var sock = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 9, 8),
        new THREE.MeshLambertMaterial({ color: 0xff6b35 })
      );
      sock.rotation.z = Math.PI / 2;
      sock.position.set(15.5, 11.4, -s.len / 2 + 14);
      g.add(sock);
      g.position.set(s.x, s.alt + 0.4, s.z);
      g.rotation.y = s.heading;
      stripGroup.add(g);
    });
    scene.add(stripGroup);

    // --- rings: glowing torus gates the pilot threads ---
    var ringGeo = new THREE.TorusGeometry(K.CONFIG.ringRadius, 0.9, 10, 28);
    var ringMat = new THREE.MeshBasicMaterial({ color: pal.ring });
    var rings = [];
    var ringSpots = buildRingSpots(H);
    ringSpots.forEach(function (rs) {
      var ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(rs.x, rs.y, rs.z);
      ring.rotation.y = rs.yaw;
      scene.add(ring);
      rings.push({ mesh: ring, x: rs.x, y: rs.y, z: rs.z, yaw: rs.yaw, passed: false });
    });

    // --- thermals: golden columns of rising air, visible from far away ---
    var thermals = [];
    THERMALS.forEach(function (th) {
      var col = new THREE.Mesh(
        new THREE.CylinderGeometry(th.radius * 0.55, th.radius, th.topY - th.baseY, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: pal.thermal,
          transparent: true,
          opacity: 0.13,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      col.position.set(th.x, (th.baseY + th.topY) / 2, th.z);
      scene.add(col);
      var core = new THREE.Mesh(
        new THREE.CylinderGeometry(4, 9, th.topY - th.baseY, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfff3c4,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      core.position.copy(col.position);
      scene.add(core);
      thermals.push({ mesh: col, core: core, x: th.x, z: th.z, radius: th.radius, baseY: th.baseY, topY: th.topY });
    });

    // --- relay tower on the mesa by strip 09 + the mining camp drop zone ---
    var tower = new THREE.Group();
    var mast = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 2.4, 46, 8),
      new THREE.MeshLambertMaterial({ color: 0x8a8f98 })
    );
    mast.position.y = 23;
    tower.add(mast);
    var dish = new THREE.Mesh(
      new THREE.SphereGeometry(6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xf4f1de })
    );
    dish.position.y = 47;
    dish.rotation.x = Math.PI / 2.4;
    tower.add(dish);
    var beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4040 })
    );
    beacon.position.y = 50;
    tower.add(beacon);
    tower.position.set(RELAY.x, RELAY.y, RELAY.z);
    scene.add(tower);

    // drop zone: orange smoke column over the mining camp.
    var smoke = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 16, 90, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xff6b35,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    var dzGround = groundHeight(DROP_ZONE.x, DROP_ZONE.z);
    smoke.position.set(DROP_ZONE.x, dzGround + 45, DROP_ZONE.z);
    scene.add(smoke);
    var campRing = new THREE.Mesh(
      new THREE.RingGeometry(DROP_ZONE.radius - 2, DROP_ZONE.radius, 32),
      new THREE.MeshBasicMaterial({ color: 0xff9f1c, side: THREE.DoubleSide })
    );
    campRing.rotation.x = -Math.PI / 2;
    campRing.position.set(DROP_ZONE.x, dzGround + 1.5, DROP_ZONE.z);
    scene.add(campRing);

    // --- sky: gradient dome + low sun + a few flat clouds ---
    var skyGeo = new THREE.SphereGeometry(2800, 24, 14);
    var skyCols = new Float32Array(skyGeo.attributes.position.count * 3);
    var top = new THREE.Color(pal.skyTop);
    var hor = new THREE.Color(pal.skyHorizon);
    var sp = skyGeo.attributes.position;
    for (i = 0; i < sp.count; i++) {
      var ny = sp.getY(i) / 2800;
      var f = ny < 0 ? 0 : ny > 1 ? 1 : ny;
      tmp.copy(hor).lerp(top, Math.pow(f, 0.55));
      skyCols[i * 3] = tmp.r;
      skyCols[i * 3 + 1] = tmp.g;
      skyCols[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
    var sky = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
    );
    scene.add(sky);
    var sun = new THREE.Mesh(
      new THREE.CircleGeometry(90, 24),
      new THREE.MeshBasicMaterial({ color: pal.sun, fog: false })
    );
    sun.position.set(-1400, 420, -2200);
    sun.lookAt(0, 100, 0);
    scene.add(sun);
    var cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffe8d6,
      transparent: true,
      opacity: 0.85,
    });
    for (i = 0; i < 14; i++) {
      var cl = new THREE.Group();
      var puffs = 3 + Math.floor(rng.next() * 3);
      var pi;
      for (pi = 0; pi < puffs; pi++) {
        var puff = new THREE.Mesh(new THREE.SphereGeometry(rng.range(18, 42), 8, 6), cloudMat);
        puff.position.set(pi * rng.range(22, 34) - puffs * 14, rng.range(-4, 6), rng.range(-8, 8));
        puff.scale.y = 0.45;
        cl.add(puff);
      }
      cl.position.set(rng.range(-1100, 1100), rng.range(330, 480), rng.range(-1100, 1100));
      scene.add(cl);
    }

    return {
      groundHeight: groundHeight,
      centreX: H.centreX,
      rings: rings,
      thermals: thermals,
      towerBeacon: beacon,
      smoke: smoke,
    };
  }

  // Gate positions: a slalom down the canyon, alternating sides of the river.
  function buildRingSpots(H) {
    var spots = [];
    var z = -860;
    var side = 1;
    var i;
    for (i = 0; i < K.CONFIG.gateRunRings; i++) {
      var cx = H.centreX(z);
      var x = cx + side * 42;
      var y = 95 + (i % 3) * 22;
      spots.push({ x: x, y: y, z: z, yaw: 0 });
      side = -side;
      z += 215;
    }
    return spots;
  }

  K.buildWorld = buildWorld;
  K.STRIPS = STRIPS;
  K.THERMALS = THERMALS;
  K.DROP_ZONE = DROP_ZONE;
  K.RELAY = RELAY;
})();
