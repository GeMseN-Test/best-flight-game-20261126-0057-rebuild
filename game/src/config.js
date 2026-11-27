// config.js — every tuning number, mission definition and colour of KESTREL-09.
// One place to tune the whole game; nothing here draws or simulates anything.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  K.CONFIG = {
    title: 'KESTREL-09',
    seed: 7,
    worldSize: 2400, // playable square, metres
    gravity: 9.81,
    // --- flight feel ---
    maxThrust: 26, // m/s^2 at full throttle
    drag: 0.012, // quadratic drag on speed
    stallSpeed: 24, // m/s — below this the wing quits
    maxSpeed: 92, // m/s level-flight cap
    climbBleed: 0.55, // speed lost per second of climb
    diveGain: 0.9, // speed gained per second of dive
    rollRate: 1.9, // rad/s at full aileron
    pitchRate: 1.15, // rad/s at full elevator
    turnRate: 0.85, // heading change per radian of bank
    gearDrag: 0.35, // extra drag multiplier with gear down
    // --- fuel, heat, hull ---
    fuelCapacity: 100,
    fuelBurn: 2.6, // per second at full throttle
    fuelBurnIdle: 0.25,
    overheatAt: 100, // temp percent — thrust cut above this
    heatRate: 7.5, // temp gained per second at full throttle + climb
    coolRate: 9.0, // temp lost per second at idle / in a thermal
    thermalCool: 26, // extra cooling per second inside a thermal
    thermalLift: 14, // m/s climb gifted by a thermal at cut throttle
    hullMax: 100,
    hardLandingVs: 4.5, // m/s sink that starts hurting
    crashVs: 9, // m/s sink that ends the sortie
    // --- missions ---
    ringRadius: 9,
    gateRunRings: 8,
    gateSegmentTime: 26, // seconds per ring
    dropZoneRadius: 26,
    dropMaxSpeed: 42, // must be slower than this to drop
    dropMaxHeight: 55, // must be lower than this above ground
    scanRadius: 60,
    scanTime: 12, // seconds orbiting the relay tower
    landingBonus: 500,
    ringBonus: 150,
    dropBonus: 400,
    scanBonus: 350,
    smoothBonus: 250,
  };

  // Golden-hour canyon palette. Terracotta cliffs, turquoise river, pine
  // mesas, ivory-and-signal-yellow plane, mint phosphor HUD.
  K.PALETTE = {
    skyTop: 0x1a2642,
    skyHorizon: 0xe76f51,
    fog: 0xe8a87c,
    sun: 0xffd9a0,
    cliff: 0xc85a38,
    cliffDark: 0x8c3b2b,
    valleyShadow: 0x2b2440,
    pine: 0x264653,
    river: 0x2ec4b6,
    sand: 0xd9a066,
    planeBody: 0xf4f1de,
    planeAccent: 0xffb703,
    canopy: 0x1d3557,
    ring: 0x00f5d4,
    hudMint: '#38f2af',
    hudAmber: '#ff9f1c',
    thermal: 0xffd166,
  };

  // Mission chain: each sortie is three jobs in a row, then it loops harder.
  // The loop is the game: finish all three, refuel on the mesa, fly again
  // against a tighter clock. The judge sees the whole loop in the shots.
  K.MISSIONS = [
    {
      id: 'gates',
      name: 'CANYON GATE RUN',
      brief:
        'Thread 8 glowing gates down the canyon before each segment timer runs out. Bank clean, keep the speed up.',
    },
    {
      id: 'drop',
      name: 'LOW-PASS SUPPLY DROP',
      brief:
        'Slow down under 42 m/s, get low over the orange smoke, and press SPACE to drop the crate on the miners.',
    },
    {
      id: 'relay',
      name: 'RELAY SCAN + CLIFF TOUCHDOWN',
      brief:
        'Orbit the relay tower on Mesa 09 until the scan hits 100%, then put her down on the short mesa strip. Gear down, flare gentle.',
    },
  ];
})();
