// Little Navigator: a pretend turn-by-turn navigation screen for a small
// child. Everything hangs off one global, LN. The files in src/ are joined
// in name order by build.sh into dist/game.js.
"use strict";
var LN = {};
(function (LN) {
  var PI = Math.PI, TAU = PI * 2;
  LN.TAU = TAU;
  LN.clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  LN.lerp = function (a, b, t) { return a + (b - a) * t; };
  // Signed difference b - a between two angles, in (-PI, PI].
  LN.angDiff = function (a, b) {
    var d = (b - a) % TAU;
    if (d > PI) d -= TAU;
    if (d <= -PI) d += TAU;
    return d;
  };
  LN.ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
  // A small seeded random number generator, so the town is the same town
  // every time it is built.
  LN.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  LN.$ = function (id) { return document.getElementById(id); };

  // How the town's size is reported. The town is drawn small so that a ride
  // takes a couple of minutes, and signed big so that it reads like a real
  // one: every metre of road counts as DIST metres on the screen's numbers.
  LN.DIST = 2;
  // Road metres per second for each mile an hour on the speedometer.
  LN.MPH = 0.44;
  LN.FT = 3.28084;      // feet in a metre
  LN.MILE = 1609.344;   // metres in a mile

  // Switches in the page's address, for testing (see README).
  var query;
  try { query = new URLSearchParams(location.search); } catch (e) { query = null; }
  LN.q = {
    has: function (k) { return !!query && query.has(k); },
    get: function (k) { return query ? query.get(k) : null; },
    num: function (k, d) {
      var v = query ? parseFloat(query.get(k)) : NaN;
      return isFinite(v) ? v : d;
    },
  };
  LN.debug = LN.q.has("debug");
  // With debug=1 the game narrates what it does to the console, which is
  // what tools/drive.mjs waits on.
  LN.log = function () {
    if (!LN.debug) return;
    var a = ["NAV"];
    for (var i = 0; i < arguments.length; i++) a.push(arguments[i]);
    console.log(a.join(" "));
  };
})(LN);
