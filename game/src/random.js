// random.js — tiny seeded RNG so the canyon, the rings and every screenshot
// are the same on every run. No Math.random() anywhere in world building.
(function () {
  'use strict';
  var K = (window.Kestrel = window.Kestrel || {});

  // mulberry32: small, fast, deterministic.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRng(seed) {
    var next = mulberry32(seed);
    return {
      next: next,
      range: function (lo, hi) {
        return lo + (hi - lo) * next();
      },
      int: function (lo, hi) {
        return Math.floor(lo + (hi - lo + 1) * next());
      },
      pick: function (arr) {
        return arr[Math.floor(next() * arr.length)];
      },
    };
  }

  // Smooth value noise in 1D, for ridge lines and river wobble.
  // Deterministic: same seed, same canyon, same screenshots, every time.
  // t is CLAMPED to [0, 1]: callers feed world coordinates that run past
  // the ends, and an unclamped t reads past the table and returns NaN —
  // which silently deletes whole triangles of terrain (the sky showing
  // through the canyon in the first chase screenshots was exactly this).
  function noise1(rng, n) {
    var g = [];
    var i;
    for (i = 0; i < n; i++) g.push(rng.next());
    return function (t) {
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      var x = t * (n - 1);
      var i0 = Math.floor(x);
      var i1 = Math.min(i0 + 1, n - 1);
      var f = x - i0;
      var s = f * f * (3 - 2 * f);
      return g[i0] + (g[i1] - g[i0]) * s;
    };
  }

  K.makeRng = makeRng;
  K.noise1 = noise1;
})();
