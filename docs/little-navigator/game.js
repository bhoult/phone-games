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

// All the pictures, as SVG written by hand. The same strings are used as
// inline SVG in the page and, rasterised once at startup, as sprites on the
// map. Nothing is loaded from anywhere.
(function (LN) {
  var art = (LN.art = {});

  // ---- places: 64 x 64, full colour ------------------------------------
  var P = {};
  P.home =
    '<rect x="41" y="11" width="8" height="15" rx="1.5" fill="#b5463d"/>' +
    '<path d="M3 33 32 8l29 25-5 5-24-21L8 38z" fill="#e2574c"/>' +
    '<path d="M12 33 32 16l20 17v23H12z" fill="#fff3d6"/>' +
    '<rect x="27" y="39" width="11" height="17" rx="2" fill="#8d5a3b"/>' +
    '<circle cx="35.3" cy="48" r="1.2" fill="#f6d28b"/>' +
    '<rect x="15.5" y="37" width="8" height="8" rx="1.5" fill="#8fd0f7" stroke="#fff" stroke-width="1.6"/>' +
    '<rect x="41.5" y="37" width="8" height="8" rx="1.5" fill="#8fd0f7" stroke="#fff" stroke-width="1.6"/>' +
    '<rect x="6" y="55" width="52" height="5" rx="2.5" fill="#7ccf6b"/>';
  P.icecream =
    '<path d="M19 34h26L32 61z" fill="#e9b872"/>' +
    '<path d="M23 38l14 12M29 36l11 9M41 38 27 50M35 36 24 45" stroke="#c98f45" stroke-width="1.6" stroke-linecap="round" fill="none"/>' +
    '<circle cx="32" cy="28" r="14" fill="#ff9ec4"/>' +
    '<path d="M18 30c3 5 6 4 8 1 2 4 6 5 8 0 3 5 8 4 12-1v4H18z" fill="#ff9ec4"/>' +
    '<circle cx="32" cy="15" r="10.5" fill="#a8e6cf"/>' +
    '<circle cx="27" cy="12" r="1.3" fill="#6b4a2b"/><circle cx="35" cy="17" r="1.3" fill="#6b4a2b"/><circle cx="33" cy="10" r="1.3" fill="#6b4a2b"/>' +
    '<path d="M37 6c2-3 5-4 8-4" stroke="#5d8a3a" stroke-width="1.8" stroke-linecap="round" fill="none"/>' +
    '<circle cx="36" cy="7" r="4" fill="#e23a4e"/>';
  P.zoo =
    '<circle cx="32" cy="33" r="21" fill="none" stroke="#e8912d" stroke-width="13" stroke-dasharray="10 6.5" stroke-linecap="round"/>' +
    '<circle cx="32" cy="33" r="22" fill="#e8912d"/>' +
    '<circle cx="17" cy="17" r="6.5" fill="#f6c453"/><circle cx="47" cy="17" r="6.5" fill="#f6c453"/>' +
    '<circle cx="17" cy="17" r="3" fill="#e79a8a"/><circle cx="47" cy="17" r="3" fill="#e79a8a"/>' +
    '<circle cx="32" cy="34" r="17" fill="#f9d370"/>' +
    '<circle cx="25" cy="30" r="2.6" fill="#3b2a1a"/><circle cx="39" cy="30" r="2.6" fill="#3b2a1a"/>' +
    '<ellipse cx="32" cy="41" rx="8.5" ry="6.5" fill="#fff1c9"/>' +
    '<path d="M28 36.5h8l-4 4.5z" fill="#7a4a2b" stroke="#7a4a2b" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M32 41v2.5m0 0c-1.5 2-4 2-5 .5m5-.5c1.5 2 4 2 5 .5" stroke="#7a4a2b" stroke-width="1.5" stroke-linecap="round" fill="none"/>';
  P.playground =
    '<circle cx="50" cy="13" r="7.5" fill="#ffd54a"/>' +
    '<path d="M27 17c15 2 18 33 33 35v6C43 57 39 26 27 24z" fill="#ef5350"/>' +
    '<path d="M12 18v39M24 18v39M12 27h12M12 36h12M12 45h12" stroke="#4a7bd0" stroke-width="3.2" stroke-linecap="round" fill="none"/>' +
    '<rect x="8" y="13" width="21" height="6" rx="2" fill="#f2b441"/>' +
    '<rect x="2" y="56" width="60" height="5" rx="2.5" fill="#7ccf6b"/>';
  P.firestation =
    '<rect x="8" y="15" width="34" height="7" rx="1.5" fill="#f4f4f4" stroke="#9aa3ad" stroke-width="1.6"/>' +
    '<path d="M15 15v7M22 15v7M29 15v7M36 15v7" stroke="#9aa3ad" stroke-width="1.6"/>' +
    '<rect x="4" y="25" width="43" height="23" rx="3" fill="#e53935"/>' +
    '<path d="M45 29h9l7 9v10H45z" fill="#e53935"/>' +
    '<path d="M48 32h5l4.5 6H48z" fill="#bfe6ff"/>' +
    '<rect x="4" y="36" width="43" height="3.5" fill="#ffd54a"/>' +
    '<rect x="48" y="24" width="6" height="5" rx="2" fill="#42a5f5"/>' +
    '<circle cx="17" cy="49" r="7.5" fill="#2f3440"/><circle cx="17" cy="49" r="3" fill="#c9ced6"/>' +
    '<circle cx="47" cy="49" r="7.5" fill="#2f3440"/><circle cx="47" cy="49" r="3" fill="#c9ced6"/>';
  P.library =
    '<rect x="9" y="14" width="11" height="40" rx="2" fill="#4f8ef7"/><rect x="9" y="22" width="11" height="4" fill="#dbe8ff"/>' +
    '<rect x="21" y="21" width="9" height="33" rx="2" fill="#ef5350"/><rect x="21" y="44" width="9" height="3.5" fill="#ffd0cc"/>' +
    '<rect x="31" y="10" width="12" height="44" rx="2" fill="#43a047"/><rect x="31" y="18" width="12" height="4" fill="#d3f0d4"/><rect x="31" y="25" width="12" height="2" fill="#d3f0d4"/>' +
    '<rect x="45" y="18" width="9" height="37" rx="2" fill="#f9a825" transform="rotate(11 49.5 54)"/>' +
    '<rect x="4" y="54" width="56" height="6" rx="2.5" fill="#8d5a3b"/>';
  P.pizza =
    '<path d="M5 17Q32 1 59 17l-5 9Q32 14 10 26z" fill="#d99a4e"/>' +
    '<path d="M10 26Q32 14 54 26L32 62z" fill="#ffd35a"/>' +
    '<circle cx="25" cy="27" r="5" fill="#d9463b"/><circle cx="39" cy="31" r="4.5" fill="#d9463b"/><circle cx="31" cy="43" r="4.5" fill="#d9463b"/>' +
    '<circle cx="33" cy="22" r="1.8" fill="#5fa55a"/><circle cx="24" cy="37" r="1.8" fill="#5fa55a"/><circle cx="37" cy="40" r="1.8" fill="#5fa55a"/><circle cx="31" cy="52" r="1.8" fill="#5fa55a"/>';
  P.beach =
    '<circle cx="51" cy="12" r="8" fill="#ffd54a"/>' +
    '<path d="M0 40q8-5 16 0t16 0 16 0 16 0v12H0z" fill="#5ab8f0"/>' +
    '<path d="M0 49q32-9 64 0v15H0z" fill="#f3d9a0"/>' +
    '<g transform="rotate(-14 27 30)"><path d="M27 29v27" stroke="#8d5a3b" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M5 31a22 19 0 0 1 44 0z" fill="#ef5350"/>' +
    '<path d="M19.5 31a8 19 0 0 1 15 0z" fill="#fff"/></g>' +
    '<circle cx="50" cy="54" r="5.5" fill="#fff"/><path d="M50 48.5a5.5 5.5 0 0 1 5.5 5.5H50z" fill="#4f8ef7"/><path d="M50 59.5a5.5 5.5 0 0 1-5.5-5.5H50z" fill="#ef5350"/>';
  P.airport =
    '<circle cx="32" cy="32" r="30" fill="#dff1ff"/>' +
    '<g transform="rotate(45 32 32)">' +
    '<path d="M27 25 3 40v6l24-7zM37 25l24 15v6l-24-7z" fill="#4f8ef7"/>' +
    '<path d="M28 50l-9 7v4l9-3zM36 50l9 7v4l-9-3z" fill="#4f8ef7"/>' +
    '<path d="M32 2c4 0 5.5 7 5.5 13v34c0 7-3 11-5.5 11s-5.5-4-5.5-11V15C26.5 9 28 2 32 2z" fill="#f7f9fc" stroke="#b9c4d0" stroke-width="1.5"/>' +
    '<path d="M28.5 11.5c1-4 6-4 7 0z" fill="#56b4f5"/>' +
    '</g>';
  P.grandma =
    '<circle cx="50" cy="6" r="3" fill="#dcdfe4"/><circle cx="55" cy="2.5" r="2.2" fill="#dcdfe4"/>' +
    '<rect x="42" y="10" width="7" height="13" rx="1.5" fill="#7e57c2"/>' +
    '<path d="M3 32 32 8l29 24-5 5-24-20L8 37z" fill="#9b6bd6"/>' +
    '<path d="M12 33 32 16l20 17v23H12z" fill="#ffe9f0"/>' +
    '<path d="M32 34.5c-6-4.3-8.3-6.8-8.3-9.6a4.3 4.3 0 0 1 8.3-1.7 4.3 4.3 0 0 1 8.3 1.7c0 2.8-2.3 5.3-8.3 9.6z" fill="#ff5c8a"/>' +
    '<path d="M27 56V44a5 5 0 0 1 10 0v12z" fill="#c0703e"/>' +
    '<rect x="15" y="40" width="8" height="8" rx="1.5" fill="#bfe6ff" stroke="#fff" stroke-width="1.6"/>' +
    '<rect x="41" y="40" width="8" height="8" rx="1.5" fill="#bfe6ff" stroke="#fff" stroke-width="1.6"/>' +
    '<rect x="4" y="55" width="56" height="5" rx="2.5" fill="#7ccf6b"/>' +
    '<circle cx="9" cy="54" r="2.3" fill="#ffd54a"/><circle cx="16" cy="55" r="2.3" fill="#ff7aa5"/><circle cx="48" cy="55" r="2.3" fill="#ffd54a"/><circle cx="55" cy="54" r="2.3" fill="#ff7aa5"/>';
  P.toystore =
    '<circle cx="15" cy="16" r="9.5" fill="#b97a4a"/><circle cx="49" cy="16" r="9.5" fill="#b97a4a"/>' +
    '<circle cx="15" cy="16" r="4.8" fill="#e7b98a"/><circle cx="49" cy="16" r="4.8" fill="#e7b98a"/>' +
    '<circle cx="32" cy="35" r="23" fill="#c98a56"/>' +
    '<ellipse cx="32" cy="43" rx="11.5" ry="9.5" fill="#f1d2ac"/>' +
    '<ellipse cx="32" cy="38.5" rx="4.3" ry="3.2" fill="#4a2f1d"/>' +
    '<path d="M32 41.5v3m0 0c-1.5 2.5-5 2.5-6 .3m6-.3c1.5 2.5 5 2.5 6 .3" stroke="#4a2f1d" stroke-width="1.7" stroke-linecap="round" fill="none"/>' +
    '<circle cx="23.5" cy="30" r="3.2" fill="#2e1d12"/><circle cx="40.5" cy="30" r="3.2" fill="#2e1d12"/>' +
    '<circle cx="24.5" cy="29" r="1" fill="#fff"/><circle cx="41.5" cy="29" r="1" fill="#fff"/>';
  P.farm =
    '<path d="M46 26a5.5 5.5 0 0 1 11 0v31H46z" fill="#cfd8dc"/><path d="M46 26a5.5 5.5 0 0 1 11 0z" fill="#90a4ae"/>' +
    '<path d="M46 34h11M46 42h11M46 50h11" stroke="#a9b6bd" stroke-width="1.5"/>' +
    '<path d="M6 57V31l8-14h22l8 14v26z" fill="#d9463b"/>' +
    '<path d="M4 32l9-16h24l9 16" stroke="#8a2a22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<rect x="16" y="38" width="18" height="19" fill="#fff"/>' +
    '<path d="M16 38l18 19M34 38 16 57" stroke="#d9463b" stroke-width="2.2"/>' +
    '<rect x="21" y="23" width="8" height="8" rx="1" fill="#fff"/>' +
    '<rect x="2" y="56" width="60" height="5" rx="2.5" fill="#7ccf6b"/>';
  // Landmarks that are on the map but are not places to drive to.
  P.school =
    '<path d="M32 4v12" stroke="#6b7280" stroke-width="2.2" stroke-linecap="round"/><path d="M32 4h11l-3 3.5 3 3.5H32z" fill="#ef5350"/>' +
    '<path d="M8 30 32 15l24 15v26H8z" fill="#ffd978"/>' +
    '<path d="M5 31 32 14l27 17" stroke="#c9862b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<circle cx="32" cy="29" r="5" fill="#fff" stroke="#c9862b" stroke-width="1.6"/><path d="M32 26v3h2.5" stroke="#555" stroke-width="1.5" stroke-linecap="round" fill="none"/>' +
    '<rect x="27" y="41" width="10" height="15" rx="1.5" fill="#8d5a3b"/>' +
    '<rect x="13" y="38" width="8" height="8" rx="1.5" fill="#8fd0f7"/><rect x="43" y="38" width="8" height="8" rx="1.5" fill="#8fd0f7"/>' +
    '<rect x="4" y="55" width="56" height="5" rx="2.5" fill="#7ccf6b"/>';
  P.hospital =
    '<rect x="6" y="6" width="52" height="52" rx="12" fill="#3d7fe0"/>' +
    '<path d="M22 18v28M42 18v28M22 32h20" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>';
  P.gas =
    '<rect x="12" y="10" width="28" height="46" rx="4" fill="#3aa76d"/>' +
    '<rect x="17" y="15" width="18" height="13" rx="2" fill="#e9fff2"/>' +
    '<path d="M40 22h6a4 4 0 0 1 4 4v20a3.5 3.5 0 0 0 7 0V28l-6-7" stroke="#2f3440" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<rect x="8" y="54" width="36" height="5" rx="2.5" fill="#2f3440"/>';
  art.place = P;

  // ---- things to count: 32 x 32 ------------------------------------------
  var I = {};
  I.duck =
    '<ellipse cx="15" cy="21" rx="11" ry="7.5" fill="#ffd54a"/>' +
    '<circle cx="22" cy="11" r="6.5" fill="#ffd54a"/>' +
    '<path d="M27.5 10.5h4.5l-4 3.5z" fill="#f28c28"/>' +
    '<circle cx="23.5" cy="9.5" r="1.2" fill="#2e1d12"/>' +
    '<path d="M8 20c3 3 8 3 11 0" stroke="#e5b62e" stroke-width="1.6" stroke-linecap="round" fill="none"/>';
  I.apple =
    '<path d="M16 9c-5-3-12 0-12 8 0 7 5 12 9 12 1.5 0 2-.8 3-.8s1.5.8 3 .8c4 0 9-5 9-12 0-8-7-11-12-8z" fill="#e53935"/>' +
    '<path d="M16 9c0-3 1-5 3-6" stroke="#6b4a2b" stroke-width="1.8" stroke-linecap="round" fill="none"/>' +
    '<path d="M18 6c3-3 6-2 7-1-1 3-4 4-7 1z" fill="#5fa55a"/>';
  I.star = '<path d="M16 2.5l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L16 23.5l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#ffc83d" stroke="#e79a12" stroke-width="1.2" stroke-linejoin="round"/>';
  I.car =
    '<path d="M3 18c0-2 1-3 3-3.5l3-5.5c.6-1 1.5-1.5 2.6-1.5h9c1.1 0 2 .5 2.6 1.5l3 5.5c2 .5 2.8 1.5 2.8 3.5v4H3z" fill="#4f8ef7"/>' +
    '<path d="M10.5 14 12.5 10h7.5l2 4z" fill="#d7ecff"/>' +
    '<circle cx="9.5" cy="22.5" r="3.6" fill="#2f3440"/><circle cx="22.5" cy="22.5" r="3.6" fill="#2f3440"/>' +
    '<circle cx="9.5" cy="22.5" r="1.4" fill="#c9ced6"/><circle cx="22.5" cy="22.5" r="1.4" fill="#c9ced6"/>';
  I.balloon =
    '<path d="M16 22v8" stroke="#8a8f98" stroke-width="1.2" stroke-linecap="round"/>' +
    '<ellipse cx="16" cy="12" rx="9" ry="10.5" fill="#ef5da8"/>' +
    '<path d="M14 22h4l-2-2.5z" fill="#d04390"/>' +
    '<ellipse cx="12.5" cy="8" rx="2" ry="3" fill="#ffd0ea"/>';
  I.cone =
    '<path d="M10 16h12l-6 14z" fill="#e9b872"/><circle cx="16" cy="11" r="8" fill="#a8e6cf"/>' +
    '<circle cx="18" cy="5" r="2.2" fill="#e23a4e"/>';
  art.item = I;
  art.itemName = { duck: ["duck", "ducks"], apple: ["apple", "apples"], star: ["star", "stars"], car: ["car", "cars"], balloon: ["balloon", "balloons"], cone: ["ice cream", "ice creams"] };

  // ---- turn arrows: 48 x 48, drawn in the text colour ----------------------
  var S = 'fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"';
  var M = {};
  M.straight = '<path d="M24 43V9M12 20 24 8l12 12" ' + S + "/>";
  M.left = '<path d="M33 43V25a7 7 0 0 0-7-7H9M19 7 8 18l11 11" ' + S + "/>";
  M["slight-left"] = '<path d="M30 43V30L13 13M12 27V12h15" ' + S + "/>";
  M["sharp-left"] = '<path d="M33 43V17a4 4 0 0 0-7-2.8L10 31M9 18v14h14" ' + S + "/>";
  M.uturn = '<path d="M36 43V21a10.5 10.5 0 0 0-21 0v13M5 26l10 10 10-10" ' + S + "/>";
  ["left", "slight-left", "sharp-left"].forEach(function (k) {
    M[k.replace("left", "right")] = '<g transform="translate(48 0) scale(-1 1)">' + M[k] + "</g>";
  });
  M.arrive =
    '<path d="M24 45C13 32 9 26 9 19a15 15 0 0 1 30 0c0 7-4 13-15 26z" fill="currentColor"/>' +
    '<circle cx="24" cy="19" r="6" fill="var(--pin-hole, #27336b)"/>';
  art.turn = M;

  // ---- buttons and small signs: 48 x 48 ----------------------------------
  var T = 'fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"';
  var U = {};
  U.sound = '<path d="M8 19v10h7l10 8V11l-10 8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M32 17a9 9 0 0 1 0 14M36.5 11a17 17 0 0 1 0 26" ' + T + "/>";
  U.mute = '<path d="M8 19v10h7l10 8V11l-10 8z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M32 18l11 12M43 18 32 30" ' + T + "/>";
  U.home = '<path d="M7 24 24 9l17 15M12 21v18h9V29h6v10h9V21" ' + T + "/>";
  U.back = '<path d="M28 10 14 24l14 14" ' + T + "/>";
  U.play = '<path d="M16 9.5v29L40 24z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>';
  U.wheel = '<circle cx="24" cy="24" r="17" ' + T + '/><circle cx="24" cy="24" r="4.5" fill="currentColor"/><path d="M7.5 21.5h33M24 28.5V40" ' + T + "/>";
  U.sun = '<circle cx="24" cy="24" r="8" fill="currentColor"/><path d="M24 4v5M24 39v5M4 24h5M39 24h5M9.9 9.9l3.5 3.5M34.6 34.6l3.5 3.5M9.9 38.1l3.5-3.5M34.6 13.4l3.5-3.5" ' + T + "/>";
  U.moon = '<path d="M38 29A16 16 0 0 1 19 10a16 16 0 1 0 19 19z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>';
  U.auto = '<circle cx="24" cy="24" r="15" ' + T + '/><path d="M24 9a15 15 0 0 1 0 30z" fill="currentColor"/>';
  U.star = '<path d="M24 4l6.2 12.6 13.8 2-10 9.8 2.4 13.8L24 35.6l-12.4 6.6L14 28.4l-10-9.8 13.8-2z" fill="currentColor"/>';
  U.overview = '<circle cx="12" cy="37" r="4.5" fill="currentColor"/><circle cx="36" cy="11" r="4.5" fill="currentColor"/><path d="M12 37c0-14 24-12 24-26" ' + T + ' stroke-dasharray="1 8"/>';
  U.center = '<path d="M24 6 39 41 24 33 9 41z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>';
  U.clock = '<circle cx="24" cy="24" r="16" ' + T + '/><path d="M24 14v11l7 4" ' + T + "/>";
  U.flag = '<path d="M13 43V7" ' + T + '/><path d="M13 9h22l-5 8 5 8H13z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>';
  U.math = '<path d="M9 16h12M15 10v12M29 14h10M29 19h10M10 37l10-10M20 37 10 27M29 32h10" ' + T + "/>";
  U.again = '<path d="M10 20v8h6l8 7V13l-8 7z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M31 18a8 8 0 0 1 0 12" ' + T + "/>";
  U.go = '<path d="M15 10v28L39 24z" fill="currentColor" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>';
  U.stop = '<rect x="12" y="12" width="24" height="24" rx="4" fill="currentColor"/>';
  U.puck = '<path d="M24 5 41 42 24 33 7 42z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>';
  art.ui = U;

  var BOX = { place: 64, item: 32, turn: 48, ui: 48 };
  // A whole <svg> for the page. The size comes from CSS.
  art.svg = function (group, name, cls) {
    var b = BOX[group];
    return (
      '<svg class="' + (cls || "ico") + '" viewBox="0 0 ' + b + " " + b + '" aria-hidden="true" focusable="false">' + art[group][name] + "</svg>"
    );
  };

  // The game's own mark: a map tile with a route and the arrow that drives
  // it. Used for the icons (tools/icons.mjs) and the home screen.
  art.mark =
    '<rect width="512" height="512" fill="#eef0e8"/>' +
    '<path d="M-20 300 220 215 330 30 440 -30 560 90 430 130 320 300 60 400z" fill="#cfe8c0"/>' +
    '<path d="M300 512c40-110 160-150 240-160v180z" fill="#a9d3f5"/>' +
    '<path d="M-10 170 540 170M185 -10 185 540M-10 345 540 345M365 -10 365 540" stroke="#fff" stroke-width="44" fill="none"/>' +
    '<path d="M-10 258 540 258" stroke="#f8d978" stroke-width="50" fill="none"/>' +
    '<path d="M185 560V345h180V170" stroke="#1d57c9" stroke-width="54" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<path d="M185 560V345h180V170" stroke="#3b8bff" stroke-width="36" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '<circle cx="365" cy="170" r="54" fill="#fff"/><circle cx="365" cy="170" r="39" fill="#f0503c"/><circle cx="365" cy="170" r="15" fill="#fff"/>' +
    '<circle cx="185" cy="345" r="84" fill="#fff" stroke="#1d3a8a" stroke-opacity=".18" stroke-width="9"/>' +
    '<path d="M185 289 230 390 185 366 140 390z" fill="#2f7df6" stroke="#2f7df6" stroke-width="13" stroke-linejoin="round"/>';

  // ---- sprites for the map ----------------------------------------------
  // An SVG string becomes an <img> through a data: address, and from there a
  // small canvas, so drawing it each frame is a plain copy.
  function raster(svgText, px, done) {
    var img = new Image();
    var c = document.createElement("canvas");
    c.width = c.height = px;
    img.onload = function () {
      try { c.getContext("2d").drawImage(img, 0, 0, px, px); } catch (e) {}
      done();
    };
    img.onerror = done;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText);
    return c;
  }
  art.sprite = {};
  art.load = function (done) {
    var names = Object.keys(P), left = names.length + Object.keys(I).length;
    function one() { if (--left === 0) done(); }
    names.forEach(function (n) {
      art.sprite[n] = raster('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128">' + P[n] + "</svg>", 128, one);
    });
    Object.keys(I).forEach(function (n) {
      art.sprite["item-" + n] = raster('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="64" height="64">' + I[n] + "</svg>", 64, one);
    });
  };
})(LN);

// The town. It is made up: a small grid of numbered streets and tree
// streets, a river with three bridges, a lake with a road round it, and a
// few roads that wander out to the farm, the airport and Grandma's house.
//
// Everything is in metres, x east and y north. Streets are lists of points;
// wherever two streets share a point there is a junction. Out of that comes
// a graph of nodes and edges (for finding routes) and lists of things to
// draw (water, parks, buildings, trees, signs).
(function (LN) {
  var GX = [0, 160, 320, 480, 640, 800, 960, 1120, 1280];
  var GY = [0, 140, 280, 420, 560, 700, 840];
  var HW = { main: 8, street: 5.5, lane: 4.2 }; // half the width of each kind of road

  var streets = [];
  function add(name, cls, speed, pts) {
    streets.push({ name: name, cls: cls, speed: speed, pts: pts });
  }

  // ---- the grid ----------------------------------------------------------
  // Each street lists the stretches it runs for, as [from, to] grid lines.
  // The gaps are what make it a town and not graph paper: the river has
  // only three bridges, and a few blocks are joined into bigger ones.
  [
    ["Shore Road", "street", 25, [[2, 8]]],
    ["Willow Street", "street", 25, [[0, 8]]],
    ["Cherry Street", "street", 25, [[0, 1], [2, 8]]],
    ["Main Street", "main", 35, [[0, 8]]],
    ["Maple Street", "street", 25, [[0, 1], [2, 8]]],
    ["Oak Street", "street", 25, [[0, 8]]],
    ["Pine Street", "street", 25, [[0, 1], [2, 8]]],
  ].forEach(function (r, j) {
    r[3].forEach(function (span) {
      var pts = [];
      for (var i = span[0]; i <= span[1]; i++) pts.push([GX[i], GY[j]]);
      add(r[0], r[1], r[2], pts);
    });
  });
  [
    ["1st Street", "street", 25, [[1, 6]]],
    ["2nd Street", "street", 25, [[1, 6]]],
    ["3rd Street", "street", 25, [[0, 6]]],
    ["4th Street", "street", 25, [[1, 4], [5, 6]]],
    ["Market Street", "main", 35, [[0, 6]]],
    ["5th Street", "street", 25, [[1, 6]]],
    ["6th Street", "street", 25, [[0, 6]]],
    ["7th Street", "street", 25, [[0, 1], [2, 6]]],
    ["8th Street", "street", 25, [[0, 6]]],
  ].forEach(function (c, i) {
    c[3].forEach(function (span) {
      var pts = [];
      for (var j = span[0]; j <= span[1]; j++) pts.push([GX[i], GY[j]]);
      add(c[0], c[1], c[2], pts);
    });
  });

  // ---- the roads that bend --------------------------------------------------
  // A smooth line through the given points, as short straight pieces. Every
  // given point is on the result exactly, so a road can meet the grid there.
  function curve(ctrl, step, closed) {
    var n = ctrl.length, out = [];
    function at(i) {
      if (closed) return ctrl[((i % n) + n) % n];
      return ctrl[i < 0 ? 0 : i >= n ? n - 1 : i];
    }
    var last = closed ? n : n - 1;
    for (var i = 0; i < last; i++) {
      var p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      var len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      var k = Math.max(1, Math.round(len / step));
      for (var s = 0; s < k; s++) {
        var t = s / k, t2 = t * t, t3 = t2 * t;
        if (s === 0) { out.push([p1[0], p1[1]]); continue; }
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    if (!closed) out.push([ctrl[n - 1][0], ctrl[n - 1][1]]);
    return out;
  }

  add("Airport Road", "main", 45, curve([[1280, 420], [1440, 420], [1590, 445], [1720, 520], [1810, 630], [1850, 760]], 34));
  add("Lake Drive", "street", 35, curve([[1280, 0], [1335, -90], [1352, -230], [1300, -370], [1170, -470], [980, -520], [780, -525], [590, -490], [430, -420], [310, -320], [225, -200], [180, -60], [160, 140]], 34));
  add("Honey Lane", "lane", 25, curve([[320, 840], [322, 930], [350, 1020], [420, 1090], [520, 1130], [610, 1140]], 30));
  add("Farm Road", "street", 35, curve([[0, 700], [-140, 705], [-280, 740], [-400, 810], [-480, 910], [-520, 1020], [-530, 1120]], 34));

  // ---- places to go ---------------------------------------------------------
  // `at` is the spot on the road where the trip ends, `poi` is where the
  // place itself stands, a little way off the road.
  var places = [
    { id: "home", name: "Home", say: "home", at: [80, 560], poi: [80, 606], color: "#e2574c" },
    { id: "icecream", name: "Ice Cream", say: "the ice cream shop", at: [880, 280], poi: [880, 234], color: "#f06aa6" },
    { id: "zoo", name: "Zoo", say: "the zoo", at: [1040, 840], poi: [1040, 894], color: "#ee9a22" },
    { id: "playground", name: "Playground", say: "the playground", at: [880, 560], poi: [880, 608], color: "#3aa257" },
    { id: "firestation", name: "Fire Station", say: "the fire station", at: [400, 420], poi: [400, 472], color: "#e53935" },
    { id: "library", name: "Library", say: "the library", at: [640, 630], poi: [692, 630], color: "#4f8ef7" },
    { id: "pizza", name: "Pizza", say: "the pizza place", at: [1120, 350], poi: [1168, 350], color: "#e98a1f" },
    { id: "beach", name: "Beach", say: "the beach", at: [1352, -230], poi: [1296, -238], color: "#21a3dc" },
    { id: "airport", name: "Airport", say: "the airport", at: [1850, 760], poi: [1850, 818], color: "#5b7fd6" },
    { id: "grandma", name: "Grandma's", say: "Grandma's house", at: [610, 1140], poi: [662, 1162], color: "#9b6bd6" },
    { id: "toystore", name: "Toy Store", say: "the toy store", at: [1040, 420], poi: [1040, 370], color: "#b9773f" },
    { id: "farm", name: "Farm", say: "the farm", at: [-530, 1120], poi: [-548, 1182], color: "#d9463b" },
  ];
  var landmarks = [
    { id: "school", name: "School", poi: [480, 612] },
    { id: "hospital", name: "Hospital", poi: [1200, 630] },
    { id: "gas", name: "Gas", poi: [560, 372] },
  ];

  // A place in the middle of a block gets its own point on that street.
  function splice(p) {
    for (var s = 0; s < streets.length; s++) {
      var pts = streets[s].pts;
      for (var i = 0; i + 1 < pts.length; i++) {
        var a = pts[i], b = pts[i + 1];
        if ((a[0] === p[0] && a[1] === p[1]) || (b[0] === p[0] && b[1] === p[1])) return;
        var abx = b[0] - a[0], aby = b[1] - a[1];
        var t = ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby);
        if (t <= 0 || t >= 1) continue;
        if (Math.hypot(a[0] + abx * t - p[0], a[1] + aby * t - p[1]) > 0.5) continue;
        pts.splice(i + 1, 0, [p[0], p[1]]);
        return;
      }
    }
    throw new Error("place is not on a street: " + p);
  }
  places.forEach(function (pl) { splice(pl.at); });

  // ---- nodes and edges -----------------------------------------------------
  var nodes = [], edges = [], byKey = {};
  function key(p) { return Math.round(p[0] * 10) + "|" + Math.round(p[1] * 10); }
  function node(p) {
    var k = key(p);
    if (byKey[k] === undefined) {
      byKey[k] = nodes.length;
      nodes.push({ id: nodes.length, x: p[0], y: p[1], e: [], ctrl: null, phase: 0, hold: -1, place: null, disc: true });
    }
    return byKey[k];
  }
  streets.forEach(function (st, si) {
    for (var i = 0; i + 1 < st.pts.length; i++) {
      var a = node(st.pts[i]), b = node(st.pts[i + 1]);
      var dx = nodes[b].x - nodes[a].x, dy = nodes[b].y - nodes[a].y, len = Math.hypot(dx, dy);
      var e = { id: edges.length, a: a, b: b, len: len, dx: dx / len, dy: dy / len, name: st.name, cls: st.cls, speed: st.speed, hw: HW[st.cls], street: si };
      edges.push(e);
      nodes[a].e.push(e.id);
      nodes[b].e.push(e.id);
    }
  });
  places.forEach(function (pl) {
    pl.node = byKey[key(pl.at)];
    nodes[pl.node].place = pl.id;
  });

  var T = (LN.town = { nodes: nodes, edges: edges, streets: streets, places: places, landmarks: landmarks, HW: HW });
  T.placeById = {};
  places.forEach(function (pl) { T.placeById[pl.id] = pl; });
  T.other = function (e, n) { return e.a === n ? e.b : e.a; };
  // The direction an edge leaves a node in, as an angle.
  T.angFrom = function (e, n) { return e.a === n ? Math.atan2(e.dy, e.dx) : Math.atan2(-e.dy, -e.dx); };
  T.edgeBetween = function (a, b) {
    var list = nodes[a].e;
    for (var i = 0; i < list.length; i++) {
      var e = edges[list[i]];
      if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return e;
    }
    return null;
  };

  // A junction needs a round patch of road drawn on it unless every road
  // that arrives also carries straight on; a bend or a corner would show a
  // notch otherwise.
  nodes.forEach(function (n) {
    var through = n.e.length > 1 && n.e.every(function (id) {
      var a = T.angFrom(edges[id], n.id);
      return n.e.some(function (id2) {
        return id2 !== id && Math.abs(Math.abs(LN.angDiff(a, T.angFrom(edges[id2], n.id))) - Math.PI) < 0.04;
      });
    });
    n.disc = !through;
    n.hw = 0;
    n.cls = {};
    n.e.forEach(function (id) {
      n.hw = Math.max(n.hw, edges[id].hw);
      n.cls[edges[id].cls] = true;
    });
  });

  // ---- stop signs and traffic lights ----------------------------------------
  [[640, 420], [320, 420], [960, 420], [1280, 420], [640, 140], [640, 700], [160, 420]].forEach(function (p) {
    nodes[byKey[key(p)]].ctrl = "light";
  });
  [[320, 700], [960, 560], [160, 560], [960, 140], [480, 280], [1120, 700], [800, 280], [1280, 0], [320, 840], [0, 700], [160, 140]].forEach(function (p) {
    nodes[byKey[key(p)]].ctrl = "allstop";
  });
  // Everywhere else a side street meets a main road, the side street stops.
  nodes.forEach(function (n) {
    if (n.ctrl || n.e.length < 3) return;
    var main = n.e.some(function (id) { return edges[id].cls === "main"; });
    var side = n.e.some(function (id) { return edges[id].cls !== "main"; });
    if (main && side) n.ctrl = "stop";
  });
  // lights do not all change together
  nodes.forEach(function (n) { n.phase = (n.id * 3.7) % 18; });
  // Does a car arriving along this edge have something to stop for?
  T.control = function (n, e) {
    if (n.ctrl === "light") return "light";
    if (n.ctrl === "allstop") return "stop";
    if (n.ctrl === "stop" && e.cls !== "main") return "stop";
    return null;
  };
  T.axis = function (e) { return Math.abs(e.dx) >= Math.abs(e.dy) ? 0 : 1; };
  // Lights run on an 18 second round: one way goes, then the other.
  T.light = function (n, axis, time) {
    if (n.hold >= 0) return n.hold === axis ? "r" : "g";
    var t = (((time + n.phase) % 18) + 18) % 18;
    if (axis === 0) return t < 6.5 ? "g" : t < 8 ? "y" : "r";
    return t < 9 ? "r" : t < 15.5 ? "g" : t < 17 ? "y" : "r";
  };
  // Hold a light red for one way (while a question is up), then let it go
  // green for that way at once.
  T.holdLight = function (n, axis) { n.hold = axis; };
  T.releaseLight = function (n, time) {
    if (n.hold < 0) return;
    n.phase = ((n.hold === 0 ? 0 : 9) - (time % 18) + 36) % 18;
    n.hold = -1;
  };
  // Where the signs stand: on the right of each road that has to stop, just
  // short of the junction.
  var signs = (T.signs = []);
  nodes.forEach(function (n) {
    if (!n.ctrl) return;
    n.e.forEach(function (id) {
      var e = edges[id], kind = T.control(n, e);
      if (!kind) return;
      var a = T.angFrom(e, n.id), ox = Math.cos(a), oy = Math.sin(a);
      var cross = 0;
      n.e.forEach(function (id2) { if (id2 !== id) cross = Math.max(cross, edges[id2].hw); });
      signs.push({
        x: n.x + ox * (cross + 4) - oy * (e.hw + 2.6),
        y: n.y + oy * (cross + 4) + ox * (e.hw + 2.6),
        kind: kind, node: n.id, axis: T.axis(e),
      });
    });
  });

  // ---- water and ground -----------------------------------------------------
  var areas = (T.areas = []);
  function area(kind, pts) {
    var cx = 0, cy = 0, r = 0;
    pts.forEach(function (p) { cx += p[0]; cy += p[1]; });
    cx /= pts.length; cy /= pts.length;
    pts.forEach(function (p) { r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cy)); });
    var a = { kind: kind, pts: pts, cx: cx, cy: cy, r: r };
    areas.push(a);
    return a;
  }
  function rect(kind, x0, y0, x1, y1) { return area(kind, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }
  function inPoly(pts, x, y) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  var lake = area("water", curve([[430, -250], [520, -125], [700, -72], [900, -62], [1080, -82], [1215, -150], [1262, -262], [1205, -378], [1050, -438], [850, -455], [650, -440], [505, -378]], 40, true));
  T.river = { hw: 23, pts: curve([[250, 1500], [236, 1150], [240, 900], [240, 20], [262, -110], [330, -195], [440, -252]], 45) };
  area("sand", curve([[1222, -128], [1300, -112], [1332, -225], [1296, -345], [1214, -392], [1268, -262]], 30, true));
  area("sand", curve([[690, -30], [900, -24], [1080, -36], [1085, -84], [900, -64], [700, -74]], 40, true));
  rect("park", 814, 574, 946, 686);
  T.pond = area("water", curve([[905, 640], [925, 655], [920, 672], [895, 676], [878, 660], [886, 644]], 12, true));
  rect("yard", 334, 574, 626, 686);
  rect("zoo", 896, 856, 1268, 1128);
  area("apron", [[1690, 792], [2050, 792], [2330, 876], [2330, 1130], [1690, 1130]]);
  (function () {
    // the runway, at a slant
    var cx = 2010, cy = 1000, a = 0.26, hl = 320, hw = 24, c = Math.cos(a), s = Math.sin(a);
    area("runway", [[cx - c * hl + s * hw, cy - s * hl - c * hw], [cx + c * hl + s * hw, cy + s * hl - c * hw], [cx + c * hl - s * hw, cy + s * hl + c * hw], [cx - c * hl - s * hw, cy - s * hl + c * hw]]);
    T.runway = { x: cx, y: cy, a: a, hl: hl };
  })();
  area("field", [[-800, 930], [-590, 950], [-600, 1090], [-810, 1080]]);
  area("field2", [[-810, 1094], [-602, 1104], [-640, 1260], [-800, 1250]]);
  area("field2", [[-455, 985], [-300, 930], [-250, 1070], [-430, 1130]]);
  area("field", [[-420, 1150], [-250, 1090], [-230, 1240], [-470, 1270]]);
  // Green along the river and behind the beach.
  rect("park", 268, 154, 306, 406);
  rect("park", 268, 434, 306, 686);
  rect("park", 174, 154, 212, 406);
  rect("park", 174, 434, 212, 686);

  // ---- buildings -------------------------------------------------------------
  var rnd = LN.rng(20261214);
  var buildings = (T.buildings = []);
  var keepOut = places.concat(landmarks).map(function (p) { return p.poi; });
  function building(x, y, w, d, h, tone) {
    buildings.push({ x: x, y: y, w: w, d: d, h: h, tone: tone });
  }
  function tryBuilding(x, y, w, d) {
    for (var i = 0; i < keepOut.length; i++) {
      if (Math.abs(keepOut[i][0] - x) < w / 2 + 24 && Math.abs(keepOut[i][1] - y) < d / 2 + 22) return;
    }
    building(x, y, w, d, 4 + Math.floor(rnd() * 4) * 1.6, Math.floor(rnd() * 3));
  }
  function blockOf(i, j) {
    var x0 = GX[i] + 14, x1 = GX[i + 1] - 14, y0 = GY[j] + 13, y1 = GY[j + 1] - 13;
    // a row of buildings facing each of the two streets, a yard between
    [1, -1].forEach(function (side) {
      var x = x0 + rnd() * 6;
      while (true) {
        var w = 20 + rnd() * 26, d = 22 + rnd() * 14;
        if (x + w > x1) break;
        tryBuilding(x + w / 2, side > 0 ? y0 + d / 2 : y1 - d / 2, w, d);
        x += w + 5 + rnd() * 9;
      }
    });
  }
  for (var bi = 0; bi < 8; bi++) {
    for (var bj = 0; bj < 6; bj++) {
      if (bi === 1) continue; // the river
      if (bi === 0 && bj === 0) continue; // nothing south of Willow on the west side
      if (bj === 4 && (bi === 5 || bi === 2 || bi === 3)) continue; // the park and the school
      blockOf(bi, bj);
    }
  }
  building(480, 652, 96, 34, 9, "school");
  building(1200, 662, 70, 38, 10, "hospital");
  building(1850, 872, 176, 40, 9, "terminal");
  building(-548, 1214, 36, 26, 9, "barn");
  building(-470, 1168, 20, 16, 6, 1);
  building(674, 1178, 24, 20, 7, "cottage");
  building(372, 950, 18, 16, 6, 0);
  building(404, 1048, 18, 16, 6, 2);
  building(290, 1004, 18, 16, 6, 1);
  building(470, 1150, 18, 16, 6, 0);
  building(80, 628, 24, 20, 7, "house");
  building(400, 492, 58, 28, 9, "firehouse");
  building(716, 630, 34, 50, 10, "library");
  building(880, 212, 40, 26, 7, 1);
  building(1192, 350, 32, 40, 7, 2);
  building(1040, 348, 46, 26, 8, 0);
  building(560, 346, 30, 18, 5, 2);

  // ---- trees ------------------------------------------------------------------
  var trees = (T.trees = []);
  function nearRoad(x, y, gap) {
    for (var i = 0; i < edges.length; i++) {
      var e = edges[i], a = nodes[e.a];
      var t = LN.clamp((x - a.x) * e.dx + (y - a.y) * e.dy, 0, e.len);
      if (Math.hypot(a.x + e.dx * t - x, a.y + e.dy * t - y) < e.hw + gap) return true;
    }
    return false;
  }
  function nearRiver(x, y, gap) {
    var p = T.river.pts;
    for (var i = 0; i + 1 < p.length; i++) {
      var dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], l2 = dx * dx + dy * dy;
      var t = LN.clamp(((x - p[i][0]) * dx + (y - p[i][1]) * dy) / l2, 0, 1);
      if (Math.hypot(p[i][0] + dx * t - x, p[i][1] + dy * t - y) < T.river.hw + gap) return true;
    }
    return false;
  }
  function tree(x, y) {
    trees.push({ x: x, y: y, r: 4.2 + rnd() * 2.6, tone: rnd() < 0.5 ? 0 : 1 });
  }
  function scatter(count, x0, y0, x1, y1, ok) {
    for (var i = 0; i < count; i++) {
      var x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
      if (ok && !ok(x, y)) continue;
      tree(x, y);
    }
  }
  scatter(16, 820, 580, 940, 680, function (x, y) { return !inPoly(T.pond.pts, x, y) && Math.hypot(x - 880, y - 608) > 26 && Math.hypot(x - 900, y - 660) > 30; });
  scatter(26, 904, 930, 1260, 1120);
  scatter(8, 340, 580, 620, 600, function (x, y) { return Math.abs(x - 480) > 60; });
  [286, 192].forEach(function (x) {
    for (var y = 170; y < 690; y += 34) if (Math.abs(y - 420) > 26) tree(x + rnd() * 6 - 3, y + rnd() * 10);
  });
  // The country outside the grid: woods, but not on a road, in the water,
  // on the runway or in a field.
  scatter(520, -900, -640, 2400, 1420, function (x, y) {
    if (x > -40 && x < 1320 && y > -30 && y < 880) return false;
    if (nearRoad(x, y, 12) || nearRiver(x, y, 8)) return false;
    for (var i = 0; i < areas.length; i++) {
      var k = areas[i].kind;
      if (k !== "zoo" && Math.hypot(x - areas[i].cx, y - areas[i].cy) < areas[i].r + 10 && inPoly(areas[i].pts, x, y)) return false;
    }
    for (var b = 0; b < buildings.length; b++) {
      if (Math.abs(buildings[b].x - x) < buildings[b].w / 2 + 8 && Math.abs(buildings[b].y - y) < buildings[b].d / 2 + 8) return false;
    }
    for (var p = 0; p < keepOut.length; p++) if (Math.hypot(keepOut[p][0] - x, keepOut[p][1] - y) < 34) return false;
    // thin them out far from anything, thick near the lake and the lanes
    return rnd() < 0.62;
  });
  T.inLake = function (x, y) { return inPoly(lake.pts, x, y); };

  // ---- street names on the map ---------------------------------------------------
  // One name for each stretch of street between junctions that is long
  // enough to hold it.
  var labels = (T.labels = []);
  streets.forEach(function (st) {
    var run = [], len = 0;
    function flush() {
      if (len >= 110 && run.length) {
        var half = len / 2, acc = 0;
        for (var i = 0; i < run.length; i++) {
          var a = run[i][0], b = run[i][1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (acc + l >= half) {
            var t = (half - acc) / l;
            labels.push({ text: st.name.replace(" Street", " St").replace(" Road", " Rd").replace(" Drive", " Dr").replace(" Lane", " Ln"), x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, flip: 1, cls: st.cls });
            break;
          }
          acc += l;
        }
      }
      run = [];
      len = 0;
    }
    for (var i = 0; i + 1 < st.pts.length; i++) {
      run.push([st.pts[i], st.pts[i + 1]]);
      len += Math.hypot(st.pts[i + 1][0] - st.pts[i][0], st.pts[i + 1][1] - st.pts[i][1]);
      if (nodes[byKey[key(st.pts[i + 1])]].e.length !== 2) flush();
    }
    flush();
  });

  // Edges sorted by kind, for drawing a kind at a time.
  T.byClass = { lane: [], street: [], main: [] };
  edges.forEach(function (e) { T.byClass[e.cls].push(e); });
  T.bounds = { x0: -860, y0: -640, x1: 2380, y1: 1440 };
})(LN);

// Finding a way through the town, and turning it into what a navigation
// screen needs: a smooth line to follow, a list of turns with street names,
// where the car has to stop, and how long it will all take.
(function (LN) {
  var T = LN.town, nodes = T.nodes, edges = T.edges;
  var R = (LN.route = {});

  var DECIDE = 12.5; // how far short of a junction the driver's choice is taken
  var STOPLINE = 13; // how far short of it the car waits
  R.DECIDE = DECIDE;

  // Seconds a turn or a stop adds, for choosing between routes.
  function turnCost(d) {
    var a = Math.abs(d);
    if (a < 0.5) return 0;
    if (a > 3) return 12;
    return d > 0 ? 7 : 4;
  }
  function ctrlCost(n, e) {
    var c = T.control(n, e);
    return c === "light" ? 8 : c === "stop" ? 5 : 0;
  }
  function travel(e) { return e.len / (e.speed * LN.MPH); }

  // Shortest time from where the car is to a node. The search runs over
  // "this edge, in this direction", so that turns can cost something and so
  // that the car is never told to spin round in the road: it may only go
  // back the way it came at a dead end.
  //   from: { node }             parked at a node, free to leave either way
  //         { node, via }        must leave `node` towards `via` first
  //         { node, came }       arriving at `node` from `came`
  // Returns the nodes to pass, starting with from.node.
  R.find = function (from, goal) {
    var N = edges.length * 2;
    var dist = new Float64Array(N), prev = new Int32Array(N), done = new Uint8Array(N);
    for (var i = 0; i < N; i++) { dist[i] = Infinity; prev[i] = -1; }
    function head(s) { var e = edges[s >> 1]; return s & 1 ? e.a : e.b; }
    function tail(s) { var e = edges[s >> 1]; return s & 1 ? e.b : e.a; }
    function state(e, fromNode) { return e.id * 2 + (e.a === fromNode ? 0 : 1); }

    if (from.node === goal && from.via === undefined) return [goal];
    nodes[from.node].e.forEach(function (id) {
      var e = edges[id], to = T.other(e, from.node);
      if (from.via !== undefined && to !== from.via) return;
      var cost = travel(e);
      if (from.came !== undefined) {
        if (to === from.came && nodes[from.node].e.length > 1) return;
        var ein = T.edgeBetween(from.came, from.node);
        cost += turnCost(LN.angDiff(T.angFrom(ein, from.came), T.angFrom(e, from.node)));
      }
      dist[state(e, from.node)] = cost;
    });

    var best = -1;
    for (;;) {
      var s = -1, d = Infinity;
      for (var k = 0; k < N; k++) if (!done[k] && dist[k] < d) { d = dist[k]; s = k; }
      if (s < 0) break;
      done[s] = 1;
      var h = head(s);
      if (h === goal) { best = s; break; }
      var t = tail(s), ein = edges[s >> 1], hn = nodes[h];
      var angIn = T.angFrom(ein, t);
      for (var j = 0; j < hn.e.length; j++) {
        var e2 = edges[hn.e[j]], to = T.other(e2, h);
        if (to === t && hn.e.length > 1) continue;
        var s2 = state(e2, h);
        if (done[s2]) continue;
        var c = d + travel(e2) + turnCost(LN.angDiff(angIn, T.angFrom(e2, h))) + ctrlCost(hn, ein);
        if (c < dist[s2]) { dist[s2] = c; prev[s2] = s; }
      }
    }
    if (best < 0) return null;
    var out = [goal];
    for (var p = best; p >= 0; p = prev[p]) out.push(tail(p));
    out.reverse();
    return out;
  };

  // Everything about one route. `start` is where the car is now (it may be
  // part-way along a road); `list` is the nodes to pass, ending at the
  // place; a leading node equal to `start` is fine.
  R.build = function (start, list, place) {
    var pts = [{ x: start.x, y: start.y, n: -1 }];
    list.forEach(function (id, i) {
      var n = nodes[id];
      if (i === 0 && Math.hypot(n.x - start.x, n.y - start.y) < 0.01) { pts[0].n = id; return; }
      pts.push({ x: n.x, y: n.y, n: id });
    });
    var route = { place: place, nodeIds: list.slice(), via: pts, pts: [], cum: [], total: 0, turns: [], stops: [], decisions: [], slow: [] };
    var out = route.pts;
    function push(x, y) {
      var l = out.length;
      if (l && Math.hypot(out[l - 1].x - x, out[l - 1].y - y) < 0.01) return;
      out.push({ x: x, y: y });
      route.cum.push(l ? route.cum[l - 1] + Math.hypot(out[l - 1].x - x, out[l - 1].y - y) : 0);
    }
    function edgeOf(i) {
      // the road between via points i and i+1
      var a = pts[i].n, b = pts[i + 1].n;
      if (a >= 0) return T.edgeBetween(a, b);
      // from the middle of a road: the one that reaches b and lines up
      var best = null, bestD = 1e9;
      nodes[b].e.forEach(function (id) {
        var e = edges[id], o = nodes[T.other(e, b)], nb = nodes[b];
        var t = LN.clamp(((start.x - o.x) * (nb.x - o.x) + (start.y - o.y) * (nb.y - o.y)) / (e.len * e.len), 0, 1);
        var dd = Math.hypot(o.x + (nb.x - o.x) * t - start.x, o.y + (nb.y - o.y) * t - start.y);
        if (dd < bestD) { bestD = dd; best = e; }
      });
      return best;
    }

    // The line to follow: straight along each road, with the corner at each
    // junction rounded off the way a car takes it.
    var at = [0]; // distance along the line at which each via point is passed
    push(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i - 1], v = pts[i], q = pts[i + 1];
      if (!q) { push(v.x, v.y); at.push(route.cum[out.length - 1]); break; }
      var d1 = Math.hypot(v.x - p.x, v.y - p.y), d2 = Math.hypot(q.x - v.x, q.y - v.y);
      var ax = (v.x - p.x) / d1, ay = (v.y - p.y) / d1, bx = (q.x - v.x) / d2, by = (q.y - v.y) / d2;
      var turn = LN.angDiff(Math.atan2(ay, ax), Math.atan2(by, bx)), mag = Math.abs(turn);
      v.turn = turn;
      if (mag < 0.035 || mag > 3.0) {
        // dead straight, or straight back (a dead end): no corner to round
        push(v.x, v.y);
        at.push(route.cum[out.length - 1]);
        if (mag > 3.0) route.slow.push({ at: at[i], v: 0.9, uturn: true });
        continue;
      }
      var t = Math.min(9 * Math.tan(mag / 2), 12, (i === 1 ? Math.max(d1 - 0.3, d1 * 0.5) : d1 * 0.45), d2 * 0.45);
      var sx = v.x - ax * t, sy = v.y - ay * t, ex = v.x + bx * t, ey = v.y + by * t;
      var steps = Math.max(2, Math.ceil(mag / 0.16));
      var bendAt = 0;
      for (var k = 0; k <= steps; k++) {
        var u = k / steps, w = 1 - u;
        push(w * w * sx + 2 * w * u * v.x + u * u * ex, w * w * sy + 2 * w * u * v.y + u * u * ey);
        if (k === 0) bendAt = route.cum[out.length - 1]; // where the bend begins
      }
      at.push((bendAt + route.cum[out.length - 1]) / 2);
      if (mag > 0.35) route.slow.push({ at: bendAt, v: LN.lerp(8.5, 4.6, LN.clamp((mag - 0.35) / 1.2, 0, 1)) });
    }
    route.total = route.cum[out.length - 1];
    route.at = at;

    // Roads along the way, and what each junction asks of the driver.
    var seg = (route.seg = []);
    for (var s = 0; s + 1 < pts.length; s++) seg.push(edgeOf(s));
    for (var j = 1; j + 1 < pts.length; j++) {
      var n = nodes[pts[j].n], ein = seg[j - 1], eout = seg[j], turn2 = pts[j].turn, m = Math.abs(turn2);
      var kind = null;
      if (m > 3.0) kind = "uturn";
      else if (n.e.length === 2 && ein.name === eout.name) kind = null;
      else if (m < 0.49) kind = ein.name !== eout.name ? "straight" : null;
      else kind = (m < 0.96 ? "slight-" : m < 2.18 ? "" : "sharp-") + (turn2 > 0 ? "left" : "right");
      if (kind) route.turns.push({ at: at[j], kind: kind, street: eout.name, via: j, said: 0, saidAt: -99 });

      var ctrl = T.control(n, ein);
      if (ctrl && at[j] - STOPLINE > 1) route.stops.push({ at: at[j] - STOPLINE, kind: ctrl, node: n.id, axis: T.axis(ein), done: false, math: false, asked: false, wait: 0 });
      if (n.e.length >= 3 && at[j] - DECIDE > 0.5) route.decisions.push({ at: at[j] - DECIDE, via: j });
    }
    // The last thing on the list is always arriving.
    var last = pts[pts.length - 1], pl = T.placeById[place], side = "ahead";
    if (pts.length > 1) {
      var bef = out[Math.max(0, out.length - 2)];
      var fx = last.x - bef.x, fy = last.y - bef.y;
      var cross = fx * (pl.poi[1] - last.y) - fy * (pl.poi[0] - last.x);
      var dot = fx * (pl.poi[0] - last.x) + fy * (pl.poi[1] - last.y);
      side = Math.abs(cross) < Math.abs(dot) * 0.5 ? "ahead" : cross > 0 ? "left" : "right";
    }
    route.turns.push({ at: route.total, kind: "arrive", street: pl.name, side: side, via: pts.length - 1, said: 0, saidAt: -99 });

    // How long the trip claims to take, in the seconds the screen counts
    // (speed-limit driving over the signed distance, plus time at stops).
    var secs = [0];
    for (var a2 = 1; a2 < pts.length; a2++) {
      var e = seg[a2 - 1];
      var add = ((at[a2] - at[a2 - 1]) * LN.DIST) / (e.speed * 0.447);
      if (a2 < pts.length - 1) {
        var c = T.control(nodes[pts[a2].n], e);
        add += c === "light" ? 14 : c === "stop" ? 9 : 0;
      }
      secs.push(secs[a2 - 1] + add);
    }
    route.secs = secs;
    return route;
  };

  // Where the line is at distance s along it. `hint` is an index to start
  // looking from (pass the last one back to keep it cheap).
  R.pos = function (route, s, out, hint) {
    var cum = route.cum, pts = route.pts, n = pts.length;
    var i = hint === undefined ? 0 : hint;
    if (i > n - 2) i = n - 2;
    if (i < 0) i = 0;
    while (i > 0 && cum[i] > s) i--;
    while (i < n - 2 && cum[i + 1] <= s) i++;
    var a = pts[i], b = pts[i + 1] || a, l = cum[i + 1] - cum[i];
    var t = l > 0 ? LN.clamp((s - cum[i]) / l, 0, 1) : 0;
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    out.i = i;
    out.a = Math.atan2(b.y - a.y, b.x - a.x);
    return out;
  };
  // Which via point is next at distance s.
  R.nextVia = function (route, s) {
    var at = route.at;
    for (var i = 1; i < at.length; i++) if (s < at[i]) return i;
    return at.length - 1;
  };
  // Seconds (as the screen counts them) still to go.
  R.secsLeft = function (route, s) {
    var i = R.nextVia(route, s), at = route.at, secs = route.secs;
    var span = at[i] - at[i - 1];
    var t = span > 0 ? LN.clamp((s - at[i - 1]) / span, 0, 1) : 1;
    return secs[secs.length - 1] - (secs[i - 1] + (secs[i] - secs[i - 1]) * t);
  };

  // What the driver could do at the junction a decision belongs to: the
  // node each choice leads to, or -1 where there is no such road.
  R.options = function (route, dec) {
    var v = route.via[dec.via], n = nodes[v.n], ein = route.seg[dec.via - 1];
    var cameFrom = route.via[dec.via - 1].n >= 0 ? route.via[dec.via - 1].n : T.other(ein, n.id);
    var inAng = T.angFrom(ein, cameFrom);
    var opt = { left: -1, right: -1, straight: -1, la: 0, ra: 0, sa: 9 };
    n.e.forEach(function (id) {
      var e = edges[id], to = T.other(e, n.id);
      if (to === cameFrom) return;
      var d = LN.angDiff(inAng, T.angFrom(e, n.id));
      if (Math.abs(d) < 0.6) {
        if (Math.abs(d) < opt.sa) { opt.sa = Math.abs(d); opt.straight = to; }
      } else if (d > 0) {
        if (opt.left < 0 || Math.abs(d - 1.57) < Math.abs(opt.la - 1.57)) { opt.left = to; opt.la = d; }
      } else if (opt.right < 0 || Math.abs(-d - 1.57) < Math.abs(-opt.ra - 1.57)) { opt.right = to; opt.ra = d; }
    });
    opt.node = n.id;
    opt.came = cameFrom;
    opt.planned = route.via[dec.via + 1] ? route.via[dec.via + 1].n : -1;
    opt.want = opt.planned === opt.left ? "left" : opt.planned === opt.right ? "right" : "straight";
    return opt;
  };
})(LN);

// Drawing the map. One 2D canvas, redrawn every frame.
//
// The view is the one a navigation screen has: the camera sits behind and
// above the car looking forward and down, so the road ahead runs up the
// screen and narrows with distance. There is no 3D engine here. The ground
// is flat, so a point on it reaches the screen with a few multiplications
// (see `frame` and `px`/`py`), and roads are drawn as four-cornered shapes
// whose corners are worked out that way.
(function (LN) {
  var T = LN.town, nodes = T.nodes, edges = T.edges, art = LN.art;
  var V = (LN.view = {});
  var canvas, ctx;
  var W = 0, H = 0, ratio = 1;

  // x, y: the spot on the ground the camera looks at. hdg: which way is up
  // the screen. pitch: 90 degrees is straight down. dist: how far back the
  // camera is. scale: pixels per metre at that spot. cx, cy: where on the
  // screen that spot is drawn.
  var cam = (V.cam = { x: 0, y: 0, hdg: Math.PI / 2, pitch: Math.PI / 2, dist: 135, scale: 5, cx: 0, cy: 0 });
  V.budget = 1.5e6; // most pixels the canvas may have; lowered if frames are slow

  var THEMES = {
    day: {
      land: "#ece9e1", water: "#a9d4f5", park: "#cde7bd", sand: "#f5e7be", zoo: "#dbeac0", yard: "#e3ebd0", apron: "#dedfe3", runway: "#99a0aa", field: "#d9e7a6", field2: "#f0e2a2",
      road: "#ffffff", roadEdge: "#c9ced6", main: "#fbe08a", mainEdge: "#e0b040",
      route: "#3b8bff", routeEdge: "#1b55c8", arrow: "#ffffff",
      roofs: ["#e7e1d6", "#dedad2", "#ebe4d3", "#f3d98a", "#f4f7fb", "#cfd6e2", "#d9584c", "#a98bdc", "#e2776b", "#e0655a", "#9dbcf0"],
      wallA: "#cbc5b9", wallB: "#b9b3a7",
      tree: ["#8fc878", "#79b866"], treeShade: "rgba(70,100,60,0.22)",
      label: "#566070", halo: "#ffffff", poiText: "#2d3445", fog: "236,240,245",
    },
    night: {
      land: "#1d2532", water: "#0f2a47", park: "#1d3a2c", sand: "#4a4532", zoo: "#24382b", yard: "#273330", apron: "#2a3140", runway: "#4b5566", field: "#2c3b25", field2: "#3b3a24",
      road: "#445066", roadEdge: "#2b3445", main: "#8a7535", mainEdge: "#5f5226",
      route: "#4da0ff", routeEdge: "#1c4fa8", arrow: "#ffffff",
      roofs: ["#2c3545", "#293241", "#303a4b", "#5d5430", "#465163", "#3b4658", "#70332f", "#4f4273", "#6a3b3a", "#6d3531", "#3a4f78"],
      wallA: "#222a38", wallB: "#1a2130",
      tree: ["#2f5a3c", "#284f35"], treeShade: "rgba(0,0,0,0.3)",
      label: "#c5cedd", halo: "#141b27", poiText: "#eef2fa", fog: "16,22,34",
    },
  };
  var ROOF = { school: 3, hospital: 4, terminal: 5, barn: 6, cottage: 7, house: 8, firehouse: 9, library: 10 };
  T.buildings.forEach(function (b) { b.roof = typeof b.tone === "number" ? b.tone : ROOF[b.tone]; });
  var theme = THEMES.day, themeName = "day";
  V.setTheme = function (name) {
    themeName = name === "night" ? "night" : "day";
    theme = THEMES[themeName];
    fogGrad = null;
  };
  V.themeName = function () { return themeName; };

  // ---- the canvas -----------------------------------------------------------
  V.init = function (el) {
    canvas = el;
    ctx = canvas.getContext("2d", { alpha: false });
    makeSprites();
  };
  V.resize = function () {
    W = Math.max(1, window.innerWidth);
    H = Math.max(1, window.innerHeight);
    // No more pixels than the screen has, than a tablet can fill smoothly,
    // or than the budget allows.
    ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(V.budget / (W * H)));
    ratio = Math.max(ratio, 0.6);
    var bw = Math.round(W * ratio), bh = Math.round(H * ratio);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    fogGrad = null;
    V.W = W;
    V.H = H;
  };

  // ---- from the ground to the screen ---------------------------------------
  var fx = 0, fy = 1, rx = 1, ry = 0, sinP = 1, cosP = 0, F = 1, D = 1, vNear = 0, vFar = 0, side = 0;
  function frame() {
    fx = Math.cos(cam.hdg); fy = Math.sin(cam.hdg);
    rx = fy; ry = -fx;
    sinP = Math.sin(cam.pitch); cosP = Math.cos(cam.pitch);
    D = cam.dist;
    F = cam.scale * D;
    // How far behind and ahead of the looked-at spot the screen reaches.
    var below = H + 60 - cam.cy;
    vNear = (-below * D) / (F * sinP + below * cosP);
    var above = cam.cy + 40, den = F * sinP - above * cosP;
    vFar = den > 1e-3 ? Math.min((above * D) / den, 1400) : 1400;
    side = Math.max(cam.cx, W - cam.cx) + 70;
  }
  // Ground coordinates relative to the camera: u to the right, v ahead.
  function gu(x, y) { return (x - cam.x) * rx + (y - cam.y) * ry; }
  function gv(x, y) { return (x - cam.x) * fx + (y - cam.y) * fy; }
  function px(u, v) { return cam.cx + (F * u) / (D + v * cosP); }
  function py(v) { return cam.cy - (F * v * sinP) / (D + v * cosP); }
  // The same for a point h metres above the ground.
  function pxh(u, v, h) { return cam.cx + (F * u) / (D + v * cosP - h * sinP); }
  function pyh(v, h) { return cam.cy - (F * (v * sinP + h * cosP)) / (D + v * cosP - h * sinP); }
  function wide(v) { return (side * (D + v * cosP)) / F; } // how far sideways is still on screen at v
  V.project = function (x, y, out) {
    var u = gu(x, y), v = gv(x, y);
    out.x = px(u, v); out.y = py(v); out.ok = v > vNear;
    return out;
  };

  // One straight piece of road (or river, or route) as a four-cornered
  // shape, hw metres either side of the line from (u1,v1) to (u2,v2).
  function quad(u1, v1, u2, v2, hw) {
    if (v1 < vNear && v2 < vNear) return;
    if (v1 > vFar && v2 > vFar) return;
    var t;
    if (v1 < vNear) { t = (vNear - v1) / (v2 - v1); u1 += (u2 - u1) * t; v1 = vNear; }
    else if (v2 < vNear) { t = (vNear - v2) / (v1 - v2); u2 += (u1 - u2) * t; v2 = vNear; }
    if (v1 > vFar) { t = (vFar - v1) / (v2 - v1); u1 += (u2 - u1) * t; v1 = vFar; }
    else if (v2 > vFar) { t = (vFar - v2) / (v1 - v2); u2 += (u1 - u2) * t; v2 = vFar; }
    var w1 = wide(v1) + hw, w2 = wide(v2) + hw;
    if ((u1 > w1 && u2 > w2) || (u1 < -w1 && u2 < -w2)) return;
    var du = u2 - u1, dv = v2 - v1, l = Math.sqrt(du * du + dv * dv);
    if (l < 1e-4) return;
    var nx = (-dv / l) * hw, ny = (du / l) * hw;
    ctx.moveTo(px(u1 + nx, v1 + ny), py(v1 + ny));
    ctx.lineTo(px(u2 + nx, v2 + ny), py(v2 + ny));
    ctx.lineTo(px(u2 - nx, v2 - ny), py(v2 - ny));
    ctx.lineTo(px(u1 - nx, v1 - ny), py(v1 - ny));
    ctx.closePath();
  }
  // A round patch of ground, for joints and ends.
  function disc(u, v, r) {
    if (v < vNear + r || v > vFar || Math.abs(u) > wide(v) + r) return;
    var z = D + v * cosP, x = px(u, v), y = py(v), rw = (r * F) / z;
    ctx.moveTo(x + rw, y);
    ctx.ellipse(x, y, rw, (rw * D * sinP) / z, 0, 0, LN.TAU);
  }

  // Shapes on the ground. Anything behind the camera is cut off first, or
  // the arithmetic would fold it back onto the screen upside down.
  var clipA = new Float32Array(512), clipB = new Float32Array(512);
  function poly(pts) {
    var n = pts.length, m = 0, i;
    if (n * 2 > clipA.length) { clipA = new Float32Array(n * 4); clipB = new Float32Array(n * 4); }
    var any = false;
    for (i = 0; i < n; i++) {
      var u = gu(pts[i][0], pts[i][1]), v = gv(pts[i][0], pts[i][1]);
      clipA[i * 2] = u; clipA[i * 2 + 1] = v;
      if (v < vNear) any = true;
    }
    var src = clipA;
    m = n;
    if (any) {
      m = 0;
      for (i = 0; i < n; i++) {
        var j = (i + 1) % n;
        var u1 = clipA[i * 2], v1 = clipA[i * 2 + 1], u2 = clipA[j * 2], v2 = clipA[j * 2 + 1];
        var in1 = v1 >= vNear, in2 = v2 >= vNear;
        if (in1) { clipB[m * 2] = u1; clipB[m * 2 + 1] = v1; m++; }
        if (in1 !== in2) {
          var t = (vNear - v1) / (v2 - v1);
          clipB[m * 2] = u1 + (u2 - u1) * t; clipB[m * 2 + 1] = vNear; m++;
        }
      }
      src = clipB;
    }
    if (m < 3) return;
    ctx.moveTo(px(src[0], src[1]), py(src[1]));
    for (i = 1; i < m; i++) ctx.lineTo(px(src[i * 2], src[i * 2 + 1]), py(src[i * 2 + 1]));
    ctx.closePath();
  }
  function areaSeen(a) {
    var u = gu(a.cx, a.cy), v = gv(a.cx, a.cy);
    return v + a.r > vNear && v - a.r < vFar && Math.abs(u) - a.r < wide(Math.min(v + a.r, vFar));
  }

  // ---- sprites: signs, pins, names --------------------------------------------
  var sprites = {};
  function mk(w, h, fn) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    fn(c.getContext("2d"));
    return c;
  }
  function makeSprites() {
    sprites.stop = mk(64, 96, function (g) {
      g.fillStyle = "#8a9099";
      g.fillRect(29, 50, 6, 46);
      g.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = Math.PI / 8 + (i * Math.PI) / 4;
        g.lineTo(32 + Math.cos(a) * 30, 32 + Math.sin(a) * 30);
      }
      g.closePath();
      g.fillStyle = "#fff"; g.fill();
      g.beginPath();
      for (i = 0; i < 8; i++) {
        a = Math.PI / 8 + (i * Math.PI) / 4;
        g.lineTo(32 + Math.cos(a) * 25.5, 32 + Math.sin(a) * 25.5);
      }
      g.closePath();
      g.fillStyle = "#d9342b"; g.fill();
      g.fillStyle = "#fff";
      g.font = "800 15px system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("STOP", 32, 33);
    });
    ["r", "y", "g"].forEach(function (s) {
      sprites["light-" + s] = mk(44, 124, function (g) {
        g.fillStyle = "#8a9099";
        g.fillRect(19, 84, 6, 40);
        g.fillStyle = "#262b33";
        round(g, 4, 2, 36, 88, 10); g.fill();
        [["r", "#ff4a3d", 18], ["y", "#ffcc33", 46], ["g", "#3ddc6a", 74]].forEach(function (l) {
          g.beginPath(); g.arc(22, l[2], 10.5, 0, LN.TAU);
          g.fillStyle = l[0] === s ? l[1] : "#4a505a"; g.fill();
        });
      });
    });
  }
  function round(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  // A place's badge: its picture in a white coin with a coloured rim and a
  // point at the bottom, which sits on the spot.
  function badge(id, color) {
    var k = "badge-" + id;
    if (!sprites[k]) {
      sprites[k] = mk(120, 140, function (g) {
        g.fillStyle = color;
        g.beginPath(); g.moveTo(60, 138); g.lineTo(38, 100); g.lineTo(82, 100); g.closePath(); g.fill();
        g.beginPath(); g.arc(60, 58, 56, 0, LN.TAU); g.fill();
        g.fillStyle = "#fff";
        g.beginPath(); g.arc(60, 58, 48, 0, LN.TAU); g.fill();
        if (art.sprite[id]) g.drawImage(art.sprite[id], 60 - 35, 58 - 35, 70, 70);
      });
    }
    return sprites[k];
  }
  // Words for the map, drawn once each and kept.
  function words(text, kind) {
    var k = themeName + kind + text;
    if (sprites[k]) return sprites[k];
    var font = kind === "poi" ? "800 26px system-ui, -apple-system, Roboto, sans-serif" : "700 30px system-ui, -apple-system, Roboto, sans-serif";
    var probe = document.createElement("canvas").getContext("2d");
    probe.font = font;
    var w = Math.ceil(probe.measureText(text).width) + 16, h = 46;
    sprites[k] = mk(w, h, function (g) {
      g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = theme.halo;
      g.strokeText(text, w / 2, h / 2 + 1);
      g.fillStyle = kind === "poi" ? theme.poiText : theme.label;
      g.fillText(text, w / 2, h / 2 + 1);
    });
    return sprites[k];
  }

  // ---- one frame --------------------------------------------------------------
  var NU = new Float32Array(nodes.length), NV = new Float32Array(nodes.length);
  var fogGrad = null, tmp = { x: 0, y: 0, i: 0, a: 0 }, stand = [];
  var bSeen = [], bXY = new Float32Array(16 * 256);

  // scene: { route, s, car: {x, y, a}, dest, from, overview, time, turn, arrowAt, pulse }
  V.draw = function (scene) {
    var i, e, n, k;
    frame();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = theme.land;
    ctx.fillRect(0, 0, W, H);
    for (i = 0; i < nodes.length; i++) { NU[i] = gu(nodes[i].x, nodes[i].y); NV[i] = gv(nodes[i].x, nodes[i].y); }

    // ground: fields, parks, sand, then water on top of them
    var order = ["field", "field2", "apron", "runway", "yard", "zoo", "park", "sand", "water"];
    for (k = 0; k < order.length; k++) {
      ctx.beginPath();
      for (i = 0; i < T.areas.length; i++) if (T.areas[i].kind === order[k] && areaSeen(T.areas[i])) poly(T.areas[i].pts);
      if (order[k] === "water") {
        var rp = T.river.pts;
        for (i = 0; i + 1 < rp.length; i++) {
          quad(gu(rp[i][0], rp[i][1]), gv(rp[i][0], rp[i][1]), gu(rp[i + 1][0], rp[i + 1][1]), gv(rp[i + 1][0], rp[i + 1][1]), T.river.hw);
          disc(gu(rp[i][0], rp[i][1]), gv(rp[i][0], rp[i][1]), T.river.hw);
        }
      }
      ctx.fillStyle = theme[order[k]];
      ctx.fill();
    }

    // roads: every edge first, a little wider and darker, then the road
    // colour on top, so junctions come out open
    var kinds = ["lane", "street", "main"];
    for (var pass = 0; pass < 2; pass++) {
      for (k = 0; k < 3; k++) {
        var list = T.byClass[kinds[k]], grow = pass ? 0 : kinds[k] === "main" ? 1.5 : 1.2;
        ctx.beginPath();
        for (i = 0; i < list.length; i++) {
          e = list[i];
          quad(NU[e.a], NV[e.a], NU[e.b], NV[e.b], e.hw + grow);
        }
        for (i = 0; i < nodes.length; i++) {
          n = nodes[i];
          if (n.disc && n.cls[kinds[k]]) disc(NU[i], NV[i], T.HW[kinds[k]] + grow);
        }
        ctx.fillStyle = kinds[k] === "main" ? (pass ? theme.main : theme.mainEdge) : pass ? theme.road : theme.roadEdge;
        ctx.fill();
      }
    }

    // the route
    var route = scene.route;
    if (route) {
      var from = scene.overview ? 0 : scene.s, to = scene.overview ? route.total : Math.min(route.total, scene.s + 1200);
      strip(route, from, to, 4.6, theme.routeEdge);
      strip(route, from, to, 3.3, theme.route);
      if (scene.arrowAt >= 0 && !scene.overview) turnArrow(route, scene.arrowAt, scene.s);
      // where it ends
      var endp = route.pts[route.pts.length - 1], eu = gu(endp.x, endp.y), ev = gv(endp.x, endp.y);
      if (ev > vNear + 8 && ev < vFar) {
        ctx.beginPath(); disc(eu, ev, scene.overview ? 9 / cam.scale : 5.4); ctx.fillStyle = "#ffffff"; ctx.fill();
        ctx.beginPath(); disc(eu, ev, scene.overview ? 6 / cam.scale : 3.6); ctx.fillStyle = "#f0503c"; ctx.fill();
      }
    }

    buildingsPass(scene.overview);
    treesPass();

    // things that stand up: signs, lights, place badges. Far ones first.
    stand.length = 0;
    var far = scene.overview ? vFar : Math.min(vFar, 520);
    if (!scene.overview) {
      for (i = 0; i < T.signs.length; i++) {
        var sg = T.signs[i], su = gu(sg.x, sg.y), sv = gv(sg.x, sg.y);
        if (sv < vNear + 4 || sv > 330 || Math.abs(su) > wide(sv)) continue;
        stand.push({ v: sv, u: su, kind: sg.kind === "stop" ? "stop" : "light-" + T.light(nodes[sg.node], sg.axis, scene.time), sign: true });
      }
    }
    var showAll = !scene.overview || cam.scale > 0.42;
    for (i = 0; i < T.places.length + T.landmarks.length; i++) {
      var pl = i < T.places.length ? T.places[i] : T.landmarks[i - T.places.length];
      var isDest = pl.id === scene.dest, isFrom = pl.id === scene.from;
      if (!showAll && !isDest && !isFrom) continue;
      var pu = gu(pl.poi[0], pl.poi[1]), pv = gv(pl.poi[0], pl.poi[1]);
      if (pv < vNear + 2 || pv > far || Math.abs(pu) > wide(pv) + 10) continue;
      stand.push({ v: pv, u: pu, pl: pl, dest: isDest, from: isFrom });
    }
    stand.sort(function (a, b) { return b.v - a.v; });
    for (i = 0; i < stand.length; i++) {
      var st = stand[i], z = D + st.v * cosP, x = px(st.u, st.v), y = py(st.v), m = F / z;
      if (st.sign) {
        var sp = sprites[st.kind], hh = LN.clamp(m * 9, 14, 62), ww = (hh * sp.width) / sp.height;
        ctx.drawImage(sp, x - ww / 2, y - hh, ww, hh);
        continue;
      }
      var size = scene.overview ? (st.dest || st.from ? 46 : 30) : LN.clamp(m * 11, 26, 64) * (st.dest ? 1.22 : 1);
      var lift = st.dest ? Math.abs(Math.sin(scene.time * 3.2)) * size * 0.16 : 0;
      var bs = badge(st.pl.id, st.pl.color || "#6b7280"), bh = (size * 140) / 120;
      ctx.drawImage(bs, x - size / 2, y - bh - lift, size, bh);
      if (st.pl.name && !st.from && (st.dest || size > 34)) {
        var ws = words(st.pl.name, "poi"), wk = LN.clamp(size / 64, 0.42, 0.6);
        ctx.drawImage(ws, x - (ws.width * wk) / 2, y + 1, ws.width * wk, ws.height * wk);
      }
    }

    if (!scene.overview || cam.scale > 1.6) namesPass(scene);

    // distance haze at the top of the tilted view
    if (!scene.overview && cam.pitch < 1.45) {
      var fh = Math.round(H * 0.24);
      if (!fogGrad) {
        fogGrad = ctx.createLinearGradient(0, 0, 0, fh);
        fogGrad.addColorStop(0, "rgba(" + theme.fog + ",0.95)");
        fogGrad.addColorStop(1, "rgba(" + theme.fog + ",0)");
      }
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, W, fh);
    }

    if (scene.car) puck(scene.car, scene.overview);
  };

  // A stretch of the route as a ribbon.
  function strip(route, from, to, hw, color) {
    var pts = route.pts, cum = route.cum;
    LN.route.pos(route, from, tmp, 0);
    var i = tmp.i, u1 = gu(tmp.x, tmp.y), v1 = gv(tmp.x, tmp.y);
    // In the overview the ribbon is drawn by the screen, not by the ground,
    // so that it shows however small the map is.
    if (cam.pitch > 1.5) hw = Math.max(hw, (hw * 1.25) / cam.scale);
    ctx.beginPath();
    disc(u1, v1, hw);
    for (i = i + 1; i < pts.length; i++) {
      var last = cum[i] >= to, x = pts[i].x, y = pts[i].y;
      if (last && cum[i] > to) {
        var t = (to - cum[i - 1]) / (cum[i] - cum[i - 1]);
        x = pts[i - 1].x + (x - pts[i - 1].x) * t;
        y = pts[i - 1].y + (y - pts[i - 1].y) * t;
      }
      var u2 = gu(x, y), v2 = gv(x, y);
      quad(u1, v1, u2, v2, hw);
      disc(u2, v2, hw);
      u1 = u2; v1 = v2;
      if (last) break;
    }
    ctx.fillStyle = color;
    ctx.fill();
  }
  // The white arrow painted on the road at the next turn.
  function turnArrow(route, at, s) {
    // it starts ahead of the car, never underneath it
    var a = Math.max(0, at - 17, s + 5), b = Math.min(route.total, at + 15);
    if (b - a < 8) return;
    strip(route, a, b - 5, 1.25, theme.arrow);
    LN.route.pos(route, b - 5, tmp, 0);
    var u = gu(tmp.x, tmp.y), v = gv(tmp.x, tmp.y);
    if (v < vNear + 6 || v > vFar) return;
    var du = gu(tmp.x + Math.cos(tmp.a), tmp.y + Math.sin(tmp.a)) - u, dv = gv(tmp.x + Math.cos(tmp.a), tmp.y + Math.sin(tmp.a)) - v;
    ctx.beginPath();
    ctx.moveTo(px(u + du * 6.5, v + dv * 6.5), py(v + dv * 6.5));
    ctx.lineTo(px(u - dv * 3.6, v + du * 3.6), py(v + du * 3.6));
    ctx.lineTo(px(u + dv * 3.6, v - du * 3.6), py(v - du * 3.6));
    ctx.closePath();
    ctx.fillStyle = theme.arrow;
    ctx.fill();
  }

  // Buildings: a flat roof lifted off the ground, with walls down to it.
  // All the walls are filled first and all the roofs after, by colour, which
  // is a handful of fills however many buildings are on screen.
  function buildingsPass(flat) {
    var i, c, b, o, count = 0;
    bSeen.length = 0;
    var reach = flat ? vFar : Math.min(vFar, 560);
    for (i = 0; i < T.buildings.length; i++) {
      b = T.buildings[i];
      var u = gu(b.x, b.y), v = gv(b.x, b.y), r = (b.w + b.d) * 0.5;
      if (v - r < vNear || v > reach || Math.abs(u) > wide(v) + r) continue;
      if (count >= 256) break;
      o = count * 16;
      for (c = 0; c < 4; c++) {
        var wx = b.x + (c === 0 || c === 3 ? -b.w / 2 : b.w / 2), wy = b.y + (c < 2 ? -b.d / 2 : b.d / 2);
        var cu = gu(wx, wy), cv = gv(wx, wy);
        bXY[o + c * 2] = px(cu, cv); bXY[o + c * 2 + 1] = py(cv);
        bXY[o + 8 + c * 2] = pxh(cu, cv, b.h); bXY[o + 9 + c * 2] = pyh(cv, b.h);
      }
      bSeen.push(b);
      count++;
    }
    if (!flat) {
      for (var shade = 0; shade < 2; shade++) {
        ctx.beginPath();
        for (i = 0; i < count; i++) {
          o = i * 16;
          for (c = shade; c < 4; c += 2) {
            var d = (c + 1) % 4;
            var x1 = bXY[o + c * 2], y1 = bXY[o + c * 2 + 1], x2 = bXY[o + d * 2], y2 = bXY[o + d * 2 + 1];
            var x3 = bXY[o + 8 + d * 2], y3 = bXY[o + 9 + d * 2], x4 = bXY[o + 8 + c * 2], y4 = bXY[o + 9 + c * 2];
            // all the same way round, or overlapping walls would cancel out
            if ((x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1) < 0) {
              ctx.moveTo(x1, y1); ctx.lineTo(x4, y4); ctx.lineTo(x3, y3); ctx.lineTo(x2, y2);
            } else {
              ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
            }
            ctx.closePath();
          }
        }
        ctx.fillStyle = shade ? theme.wallB : theme.wallA;
        ctx.fill();
      }
    }
    for (var roof = 0; roof < theme.roofs.length; roof++) {
      var some = false;
      for (i = 0; i < count; i++) {
        if (bSeen[i].roof !== roof) continue;
        if (!some) { ctx.beginPath(); some = true; }
        o = i * 16 + (flat ? 0 : 8);
        ctx.moveTo(bXY[o], bXY[o + 1]); ctx.lineTo(bXY[o + 2], bXY[o + 3]); ctx.lineTo(bXY[o + 4], bXY[o + 5]); ctx.lineTo(bXY[o + 6], bXY[o + 7]);
        ctx.closePath();
      }
      if (some) { ctx.fillStyle = theme.roofs[roof]; ctx.fill(); }
    }
  }

  function treesPass() {
    var i, t, u, v, z, reach = Math.min(vFar, 460);
    for (var tone = -1; tone < 2; tone++) {
      ctx.beginPath();
      for (i = 0; i < T.trees.length; i++) {
        t = T.trees[i];
        if (tone >= 0 && t.tone !== tone) continue;
        u = gu(t.x, t.y); v = gv(t.x, t.y);
        if (v < vNear + 6 || v > reach || Math.abs(u) > wide(v) + 6) continue;
        z = D + v * cosP;
        var r = (t.r * F) / z;
        if (r < 1.2) continue;
        if (tone < 0) {
          var x = px(u, v), y = py(v);
          ctx.moveTo(x + r * 1.1, y);
          ctx.ellipse(x, y, r * 1.1, (r * 1.1 * D * sinP) / z, 0, 0, LN.TAU);
        } else {
          var xh = pxh(u, v, t.r * 0.9), yh = pyh(v, t.r * 0.9);
          ctx.moveTo(xh + r, yh);
          ctx.arc(xh, yh, r, 0, LN.TAU);
        }
      }
      ctx.fillStyle = tone < 0 ? theme.treeShade : theme.tree[tone];
      ctx.fill();
    }
  }

  // Street names, lying along their streets. A name is turned to read from
  // the left, with some give so that it does not flip back and forth on the
  // road the car is driving up.
  var named = [];
  function namesPass(scene) {
    var i, lb, u, v;
    named.length = 0;
    var reach = scene.overview ? vFar : Math.min(vFar * 0.82, 300);
    for (i = 0; i < T.labels.length; i++) {
      lb = T.labels[i];
      u = gu(lb.x, lb.y); v = gv(lb.x, lb.y);
      if (v < vNear + 26 || v > reach || Math.abs(u) > wide(v) - 4) continue;
      lb.u = u; lb.v = v;
      named.push(lb);
    }
    named.sort(function (a, b) { return a.v - b.v; });
    // no name under the car, wherever on the screen the car is
    var carX = -1e4, carY = -1e4;
    if (scene.car) {
      var cu = gu(scene.car.x, scene.car.y), cv = gv(scene.car.x, scene.car.y);
      if (cv >= vNear) { carX = px(cu, cv); carY = py(cv); }
    }
    var shown = 0;
    for (i = 0; i < named.length && shown < 9; i++) {
      lb = named[i];
      u = lb.u; v = lb.v;
      var x = px(u, v), y = py(v);
      if (Math.hypot(x - carX, y - carY) < 64) continue;
      var tu = (lb.dx * rx + lb.dy * ry) * lb.flip, tv = (lb.dx * fx + lb.dy * fy) * lb.flip;
      var ex = px(u + tu * 4, v + tv * 4) - x, ey = py(v + tv * 4) - y;
      var el = Math.hypot(ex, ey);
      if (el < 0.5) continue;
      if (ex < -0.3 * el) { lb.flip = -lb.flip; tu = -tu; tv = -tv; ex = -ex; ey = -ey; }
      // The words are turned to run along the street but keep their own
      // shape, a little smaller further away, so they can always be read.
      var sp = words(lb.text, "street");
      var k = LN.clamp(0.5 * Math.sqrt(F / (D + v * cosP) / cam.scale), 0.36, 0.56);
      var c = (ex / el) * k * ratio, s2 = (ey / el) * k * ratio;
      ctx.setTransform(c, s2, -s2, c, ratio * x, ratio * y);
      ctx.drawImage(sp, -sp.width / 2, -sp.height / 2);
      shown++;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  // The car: an arrow in a white coin, lying on the map.
  function puck(car, flat) {
    var u = gu(car.x, car.y), v = gv(car.x, car.y);
    if (v < vNear) return;
    var x = px(u, v), y = py(v);
    var r = flat ? 17 : LN.clamp(cam.scale * 4.3, 17, 30);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flat ? 1 : LN.lerp(1, sinP, 0.8));
    ctx.beginPath(); ctx.arc(0, 0, r * 1.55, 0, LN.TAU);
    ctx.fillStyle = "rgba(47,125,246,0.2)"; ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.12, r * 1.04, 0, LN.TAU);
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, LN.TAU);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.rotate(-(car.a - cam.hdg));
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.66); ctx.lineTo(r * 0.52, r * 0.52); ctx.lineTo(0, r * 0.24); ctx.lineTo(-r * 0.52, r * 0.52);
    ctx.closePath();
    ctx.fillStyle = "#2f7df6"; ctx.lineJoin = "round"; ctx.lineWidth = r * 0.14; ctx.strokeStyle = "#2f7df6";
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---- camera helpers -------------------------------------------------------
  // The tilt that puts `ahead` metres of road between the looked-at spot and
  // the screen row `top`.
  V.pitchFor = function (scale, dist, ahead, cy, top) {
    var want = (cy - top) / (scale * dist), lo = 0.5, hi = Math.PI / 2;
    for (var i = 0; i < 24; i++) {
      var mid = (lo + hi) / 2;
      if ((ahead * Math.sin(mid)) / (dist + ahead * Math.cos(mid)) < want) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  // Straight down, north up, with the given box of ground fitted into the
  // given box of screen.
  V.fit = function (x0, y0, x1, y1, sx0, sy0, sx1, sy1) {
    var s = Math.min((sx1 - sx0) / Math.max(x1 - x0, 1), (sy1 - sy0) / Math.max(y1 - y0, 1));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hdg: Math.PI / 2, pitch: Math.PI / 2, dist: 135, scale: s, cx: (sx0 + sx1) / 2, cy: (sy0 + sy1) / 2 };
  };
  V.mix = function (a, b, t, out) {
    out.x = LN.lerp(a.x, b.x, t); out.y = LN.lerp(a.y, b.y, t);
    out.hdg = a.hdg + LN.angDiff(a.hdg, b.hdg) * t;
    out.pitch = LN.lerp(a.pitch, b.pitch, t);
    out.dist = LN.lerp(a.dist, b.dist, t);
    out.scale = Math.exp(LN.lerp(Math.log(a.scale), Math.log(b.scale), t));
    out.cx = LN.lerp(a.cx, b.cx, t); out.cy = LN.lerp(a.cy, b.cy, t);
    return out;
  };
})(LN);

// The voice and the few sounds. Speech is the browser's own
// (speechSynthesis); where a browser has none, or no voice installed, the
// game is simply quiet. Sounds are made on the spot with WebAudio, so there
// are no sound files.
(function (LN) {
  var V = (LN.voice = { muted: false });
  var synth = null, voice = null, tried = false;
  try { synth = window.speechSynthesis || null; } catch (e) { synth = null; }

  function pickVoice() {
    if (!synth) return;
    var list;
    try { list = synth.getVoices(); } catch (e) { return; }
    if (!list || !list.length) return;
    var best = null, score = -1;
    for (var i = 0; i < list.length; i++) {
      var v = list[i], lang = (v.lang || "").replace("_", "-").toLowerCase(), s = 0;
      if (lang.indexOf("en") !== 0) continue;
      s = 1;
      if (lang === "en-us") s += 2;
      if (v.localService) s += 2; // one that works with no connection
      if (v.default) s += 1;
      if (s > score) { score = s; best = v; }
    }
    voice = best;
  }
  if (synth) {
    pickVoice();
    try { synth.addEventListener("voiceschanged", pickVoice); } catch (e) {}
  }

  var last = "", pending = null, speaking = false, watchdog = 0;
  function start(text) {
    var u;
    try {
      u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || "en-US";
      u.rate = 0.95;
      u.pitch = 1.05;
      u.onend = u.onerror = function () {
        if (last !== text) return;
        speaking = false;
        clearTimeout(watchdog);
        if (pending) { var p = pending; pending = null; start(p); }
      };
      speaking = true;
      last = text;
      // If a browser never reports the end, don't wait on it for ever.
      clearTimeout(watchdog);
      watchdog = setTimeout(function () { speaking = false; if (pending) { var p = pending; pending = null; start(p); } }, 1500 + text.length * 90);
      synth.speak(u);
    } catch (e) { speaking = false; }
  }
  // Say something. A new line waits for the one being spoken to finish and
  // replaces anything already waiting; with now=true it cuts in instead.
  V.say = function (text, now) {
    LN.log("say", text);
    if (V.muted || !synth || !text) return;
    if (!tried) { tried = true; pickVoice(); }
    try {
      if (now || !speaking) {
        if (speaking || synth.speaking || synth.pending) synth.cancel();
        pending = null;
        start(text);
      } else {
        pending = text;
      }
    } catch (e) {}
  };
  V.hush = function () {
    pending = null;
    speaking = false;
    clearTimeout(watchdog);
    try { if (synth) synth.cancel(); } catch (e) {}
  };

  // ---- sounds ---------------------------------------------------------------
  var AC = window.AudioContext || window.webkitAudioContext, ac = null;
  function audio() {
    if (!AC) return null;
    try {
      if (!ac) ac = new AC();
      if (ac.state === "suspended" && !document.hidden) ac.resume();
    } catch (e) { ac = null; }
    return ac;
  }
  // Browsers only start audio from a touch, so the first touch anywhere
  // wakes it.
  V.wake = function () { if (!V.muted) audio(); };
  function tone(freq, at, len, vol, type) {
    var a = audio();
    if (!a || V.muted) return;
    try {
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(a.destination);
      o.start(t); o.stop(t + len + 0.03);
    } catch (e) {}
  }
  var SOUNDS = {
    ding: function () { tone(880, 0, 0.22, 0.16); tone(1318, 0.09, 0.3, 0.13); },
    tap: function () { tone(620, 0, 0.06, 0.09, "triangle"); },
    tick: function () { tone(1500, 0, 0.03, 0.06, "square"); },
    tock: function () { tone(1150, 0, 0.03, 0.06, "square"); },
    yes: function () { tone(659, 0, 0.14, 0.15, "triangle"); tone(784, 0.1, 0.14, 0.15, "triangle"); tone(1047, 0.2, 0.3, 0.16, "triangle"); },
    hmm: function () { tone(392, 0, 0.16, 0.1); tone(330, 0.14, 0.24, 0.1); },
    recalc: function () { tone(523, 0, 0.12, 0.12); tone(440, 0.12, 0.2, 0.12); },
    arrive: function () {
      [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, i * 0.13, i === 5 ? 0.5 : 0.16, 0.15, "triangle"); });
    },
    green: function () { tone(988, 0, 0.12, 0.1); },
  };
  V.play = function (name) { if (!V.muted && SOUNDS[name]) SOUNDS[name](); };

  V.setMuted = function (m) {
    V.muted = !!m;
    if (V.muted) V.hush();
  };
  // Out of sight: stop talking and let the sound system sleep.
  V.pause = function (hidden) {
    if (hidden) V.hush();
    try {
      if (ac && hidden && ac.state === "running") ac.suspend();
      if (ac && !hidden && ac.state === "suspended" && !V.muted) ac.resume();
    } catch (e) {}
  };
  V.available = function () { return !!synth; };
})(LN);

// The sums. A question is always something that can be counted on the
// screen: ducks, apples, or miles of road. That is also the hint: after a
// wrong answer the things are numbered one by one, and the last number is
// the answer.
(function (LN) {
  var M = (LN.math = {});
  var T = LN.town, art = LN.art;
  var turn = 0;
  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  // Three answers to choose from: the right one and two near it, shuffled.
  function choices(ans, top) {
    var set = [ans], tries = 0;
    while (set.length < 3 && tries++ < 200) {
      var c = ans + pick([-3, -2, -1, 1, 2, 3]);
      if (c < 0 || c > top + 3 || set.indexOf(c) >= 0) continue;
      set.push(c);
    }
    for (var n = 1; set.length < 3; n++) if (set.indexOf(ans + n) < 0) set.push(ans + n);
    for (var i = set.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = set[i];
      set[i] = set[j]; set[j] = t;
    }
    return set;
  }

  // level: "easy" (answers up to 10) or "hard" (up to 20)
  M.make = function (level) {
    var hard = level === "hard", top = hard ? 20 : 10;
    var kinds = hard ? ["add", "miles", "left", "count"] : ["count", "add", "miles"];
    var kind = kinds[turn++ % kinds.length];
    var q = { kind: kind, groups: [], minus: 0 }, a, b, it;
    if (kind === "count") {
      a = hard ? ri(9, 20) : ri(3, 10);
      it = pick(["duck", "duck", "car", "balloon", "star"]);
      var names = art.itemName[it];
      q.ans = a;
      q.groups = [{ n: a, item: it }];
      q.text = "How many " + names[1] + "?";
      q.say = it === "duck" ? "Ducks are crossing the road! How many ducks?" : "How many " + names[1] + " can you count?";
    } else if (kind === "add") {
      a = hard ? ri(3, 10) : ri(1, 5);
      b = hard ? ri(3, 10) : ri(1, 5);
      it = pick(["apple", "star", "cone", "balloon", "car"]);
      var nm = art.itemName[it];
      q.ans = a + b;
      q.groups = [{ n: a, item: it }, { n: b, item: it }];
      q.text = a + " + " + b + " = ?";
      q.say = a + " " + nm[a === 1 ? 0 : 1] + ", and " + b + " more. How many " + nm[1] + "?";
    } else if (kind === "miles") {
      a = hard ? ri(3, 10) : ri(1, 5);
      b = hard ? ri(2, 10) : ri(1, 5);
      var p1 = pick(T.places.slice(1)), p2 = pick(T.places.slice(1));
      while (p2 === p1) p2 = pick(T.places.slice(1));
      q.ans = a + b;
      q.groups = [{ n: a, mile: true, place: p1.id }, { n: b, mile: true, place: p2.id }];
      q.text = a + " + " + b + " = ? miles";
      q.say = a + (a === 1 ? " mile to " : " miles to ") + p1.say + ". Then " + b + " more to " + p2.say + ". How many miles?";
    } else {
      var total = ri(8, 20);
      b = ri(2, total - 3);
      q.ans = total - b;
      q.minus = b;
      q.groups = [{ n: total, mile: true, place: pick(T.places.slice(1)).id }];
      q.text = total + " − " + b + " = ? miles";
      q.say = "The trip is " + total + " miles. We drove " + b + ". How many miles are left?";
    }
    q.choices = choices(q.ans, top);
    return q;
  };
  M.praise = function (n) { return pick(["Yes! " + n + "!", "That's right! " + n + "!", "Great job! " + n + "!", "You got it! " + n + "!"]); };
  M.again = function () { return pick(["Almost! Let's count.", "Good try! Count with me.", "Not quite. Let's count them."]); };

  // Draw the things to count into `el`. Each one that counts toward the
  // answer carries a number, hidden until the hint shows it.
  M.picture = function (q, el) {
    var html = "", count = 0, seen = 0;
    q.groups.forEach(function (g, gi) {
      if (gi > 0) html += '<span class="plus">+</span>';
      html += '<span class="group' + (g.mile ? " road" : "") + (g.n > 10 ? " many" : "") + '">';
      for (var i = 0; i < g.n; i++) {
        var gone = g.mile && seen < q.minus;
        seen++;
        if (gone) { html += '<span class="unit mile gone"></span>'; continue; }
        count++;
        html += '<span class="unit' + (g.mile ? " mile" : "") + '" data-i="' + count + '">' + (g.mile ? "" : art.svg("item", g.item)) + '<i class="num">' + count + "</i></span>";
      }
      if (g.mile) html += '<span class="unit stop">' + art.svg("place", g.place) + "</span>";
      html += "</span>";
    });
    el.innerHTML = html;
    el.className = "m-pic" + (q.ans > 10 || q.minus + q.ans > 10 ? " small" : "");
  };
  // Number the things one after another. Returns how long it takes, in
  // milliseconds.
  M.hint = function (el) {
    var units = el.querySelectorAll(".unit[data-i]"), step = units.length > 10 ? 130 : 220;
    for (var i = 0; i < units.length; i++) {
      (function (u, k) {
        u.classList.remove("counted");
        setTimeout(function () { u.classList.add("counted"); }, 250 + k * step);
      })(units[i], i);
    }
    return 250 + units.length * step;
  };
})(LN);

// The game itself: the three screens (where to, the route, on the road),
// the car, the turn-by-turn announcements, and the bits around them.
(function (LN) {
  var $ = LN.$, T = LN.town, R = LN.route, V = LN.view, voice = LN.voice, art = LN.art, M = LN.math;
  var nodes = T.nodes;

  var ACCEL = 2.4, BRAKE = 3.2; // metres per second, per second
  var CAM_DIST = 135;

  // ---- what is kept between visits --------------------------------------------
  var SAVE_KEY = "little-navigator-save-v1";
  // An address with test switches in it never writes to the saved game.
  var testing = ["to", "mode", "speed", "math", "look", "mute", "at", "hq"].some(function (k) { return LN.q.has(k); });
  var save = { at: "home", been: {}, stars: 0, mute: false, math: "easy", look: "auto" };
  (function () {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (s && typeof s === "object") {
        if (T.placeById[s.at]) save.at = s.at;
        if (s.been && typeof s.been === "object") save.been = s.been;
        if (s.stars > 0) save.stars = Math.floor(s.stars);
        save.mute = !!s.mute;
        if (["easy", "hard", "off"].indexOf(s.math) >= 0) save.math = s.math;
        if (["auto", "day", "night"].indexOf(s.look) >= 0) save.look = s.look;
      }
    } catch (e) { /* private mode, or nothing saved yet: start fresh */ }
    if (T.placeById[LN.q.get("at")]) save.at = LN.q.get("at");
    if (LN.q.has("math")) save.math = LN.q.get("math") === "hard" ? "hard" : LN.q.get("math") === "off" ? "off" : "easy";
    if (LN.q.has("look")) save.look = LN.q.get("look") === "night" ? "night" : "day";
    if (LN.q.has("mute")) save.mute = LN.q.get("mute") !== "0";
  })();
  function store() {
    if (testing) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }
  var speedUp = LN.clamp(LN.q.num("speed", 1), 0.25, 40);

  // ---- screens ------------------------------------------------------------------
  var screen = "home", trip = null, preview = null, ready = false;
  var scene = { route: null, s: 0, car: { x: 0, y: 0, a: 0 }, dest: null, from: null, overview: true, time: 0, arrowAt: -1 };
  var focus = { cx: 0, cy: 0, top: 0, scale: 5, wide: false, box: [0, 0, 1, 1] };
  var clock = 0; // seconds the map has been running, for lights and bounces

  function show(name) {
    screen = name;
    $("home").hidden = name !== "home";
    $("preview").hidden = name !== "preview";
    $("nav").hidden = name !== "nav";
    $("map").style.visibility = name === "home" ? "hidden" : "visible";
    LN.log("screen", name);
    layout();
    kick();
  }

  function night() {
    if (save.look === "night") return true;
    if (save.look === "day") return false;
    var h = new Date().getHours();
    return h >= 19 || h < 6;
  }
  function applyLook() {
    var n = night();
    V.setTheme(n ? "night" : "day");
    document.body.classList.toggle("night", n);
  }

  // ---- fitting the screen ----------------------------------------------------------
  // `soft` lets the map glide to its new place instead of jumping there.
  function layout(soft) {
    var w = window.innerWidth, h = window.innerHeight;
    document.documentElement.style.fontSize = LN.clamp(Math.min(w, h) / 37.5, 13, 22).toFixed(2) + "px";
    V.resize();
    focus.wide = w / h >= 1.1;
    focus.scale = LN.clamp(Math.min(w, h) / 104, 3.3, 8.5);
    var rect;
    if (screen === "nav") {
      var bar = $("n-bar").getBoundingClientRect(), ban = $("banner").getBoundingClientRect();
      document.documentElement.style.setProperty("--bar-h", Math.round(h - bar.top) + "px");
      var ctl = $("n-ctl").hidden ? null : $("n-ctl").getBoundingClientRect();
      if (focus.wide) {
        // the cards are down the left; the road gets the rest
        var left = Math.max(bar.right, ban.right), bottom = ctl ? ctl.top : h;
        focus.cx = left + (w - left) * 0.46;
        focus.top = 6;
        focus.cy = bottom * 0.74;
        focus.box = [left + 16, 16, w - 86, bottom - 16];
      } else {
        var low = ctl ? ctl.top : bar.top;
        focus.cx = w / 2;
        focus.top = ban.bottom;
        focus.cy = ban.bottom + (low - ban.bottom) * 0.7;
        focus.box = [24, ban.bottom + 50, w - 24, low - 24];
      }
      // once arrived, the map shows the place itself beside the card
      if (trip && trip.state === "arrived" && !$("arrived").hidden) {
        var card = $("arrived").firstElementChild.getBoundingClientRect();
        if (focus.wide) { focus.cx = card.right + (w - card.right) * 0.47; focus.cy = h * 0.56; }
        else { focus.cx = w / 2; focus.cy = ban.bottom + (card.top - ban.bottom) * 0.62; }
      }
      if (trip && !soft) { trip.fx = focus.cx; trip.fy = focus.cy; trip.overFor = null; }
    } else if (screen === "preview") {
      rect = $("pv-sheet").getBoundingClientRect();
      focus.box = focus.wide ? [rect.right + 40, 40, w - 40, h - 40] : [36, 84, w - 36, rect.top - 36];
      if (preview) preview.cam = routeCam(preview.route);
    }
  }
  // Looking straight down at a whole route.
  function routeCam(route) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    route.pts.forEach(function (p) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    });
    var pl = T.placeById[route.place];
    x0 = Math.min(x0, pl.poi[0]) - 50; x1 = Math.max(x1, pl.poi[0]) + 50;
    y0 = Math.min(y0, pl.poi[1]) - 40; y1 = Math.max(y1, pl.poi[1]) + 90;
    var b = focus.box, c = V.fit(x0, y0, x1, y1, b[0], b[1], b[2], b[3]);
    c.scale = Math.min(c.scale, 2.2);
    return c;
  }

  // ---- where to? ------------------------------------------------------------------
  function buildHome() {
    var html = "";
    T.places.forEach(function (p) {
      html +=
        '<button class="place" type="button" data-id="' + p.id + '">' +
        '<span class="p-ico">' + art.svg("place", p.id) + "</span>" +
        '<span class="p-name">' + p.name + "</span>" +
        '<span class="p-here">' + art.svg("ui", "puck") + "</span>" +
        '<span class="p-star">' + art.svg("ui", "star") + "</span></button>";
    });
    $("places").innerHTML = html;
    $("places").addEventListener("click", function (ev) {
      var el = ev.target;
      while (el && el !== this && !(el.dataset && el.dataset.id)) el = el.parentNode;
      if (el && el.dataset && el.dataset.id) pickPlace(el.dataset.id, el);
    });
    $("h-puck").innerHTML = art.svg("ui", "puck");
    $("pv-back").innerHTML = art.svg("ui", "back");
    $("pv-ride-ico").innerHTML = art.svg("ui", "play");
    $("pv-drive-ico").innerHTML = art.svg("ui", "wheel");
    $("n-over").innerHTML = art.svg("ui", "overview");
    $("n-home").innerHTML = art.svg("ui", "home");
    $("t-star-ico").innerHTML = art.svg("ui", "star");
    $("m-again").innerHTML = art.svg("ui", "again");
    $("p-home-ico").innerHTML = art.svg("ui", "home");
    $("p-go-ico").innerHTML = art.svg("ui", "play");
    $("a-next-ico").innerHTML = art.svg("ui", "overview");
    $("a-sticker").innerHTML = art.svg("ui", "star");
    $("c-left").innerHTML = art.svg("turn", "left");
    $("c-right").innerHTML = art.svg("turn", "right");
    var lanes = $("b-lanes").children;
    lanes[0].innerHTML = art.svg("turn", "left");
    lanes[1].innerHTML = art.svg("turn", "straight");
    lanes[2].innerHTML = art.svg("turn", "right");
  }
  function refreshHome() {
    var tiles = $("places").children;
    for (var i = 0; i < tiles.length; i++) {
      var id = tiles[i].dataset.id;
      tiles[i].classList.toggle("here", id === save.at);
      tiles[i].classList.toggle("been", !!save.been[id]);
    }
    $("h-stars").innerHTML = art.svg("ui", "star") + "<span>" + save.stars + "</span>";
    refreshTools();
  }
  function refreshTools() {
    var snd = art.svg("ui", save.mute ? "mute" : "sound");
    $("set-sound").innerHTML = snd;
    $("n-sound").innerHTML = snd;
    $("set-sound").classList.toggle("off", save.mute);
    $("n-sound").classList.toggle("off", save.mute);
    $("set-look").innerHTML = art.svg("ui", save.look === "auto" ? "auto" : save.look === "night" ? "moon" : "sun");
    $("set-math").innerHTML = art.svg("ui", "math") + "<span>" + (save.math === "off" ? "off" : save.math === "hard" ? "to 20" : "to 10") + "</span>";
    $("set-math").classList.toggle("off", save.math === "off");
    voice.setMuted(save.mute);
  }
  function pickPlace(id, el) {
    voice.wake();
    if (!ready) return;
    var p = T.placeById[id];
    if (id === save.at) {
      voice.play("tap");
      voice.say("You are here. Pick another place.", true);
      el.classList.remove("nope");
      void el.offsetWidth;
      el.classList.add("nope");
      return;
    }
    voice.play("tap");
    openPreview(p);
  }

  // ---- the route, before setting off ---------------------------------------------------
  function planFrom(placeId, destId) {
    var a = T.placeById[placeId], b = T.placeById[destId];
    var list = R.find({ node: a.node }, b.node);
    return R.build({ x: nodes[a.node].x, y: nodes[a.node].y }, list, destId);
  }
  function fmtMiles(m) { return ((m * LN.DIST) / LN.MILE).toFixed(1); }
  function openPreview(p) {
    var route = planFrom(save.at, p.id);
    var mins = Math.max(1, Math.round(route.secs[route.secs.length - 1] / 60));
    preview = { place: p, route: route, cam: null };
    $("pv-icon").innerHTML = art.svg("place", p.id);
    $("pv-name").textContent = p.name;
    $("pv-stats").textContent = mins + " min · " + fmtMiles(route.total) + " mi";
    scene.route = route;
    scene.s = 0;
    scene.dest = p.id;
    scene.from = save.at;
    scene.overview = true;
    scene.arrowAt = -1;
    R.pos(route, 0, scene.car, 0);
    show("preview");
    copyCam(preview.cam, V.cam);
    LN.log("preview", p.id, mins + "min", fmtMiles(route.total) + "mi", "turns=" + route.turns.length, "stops=" + route.stops.length);
    voice.say(p.name + ". " + mins + (mins === 1 ? " minute." : " minutes."), true);
  }
  function copyCam(a, b) {
    b.x = a.x; b.y = a.y; b.hdg = a.hdg; b.pitch = a.pitch; b.dist = a.dist; b.scale = a.scale; b.cx = a.cx; b.cy = a.cy;
  }

  // ---- setting off ----------------------------------------------------------------------
  // Sums go at stops spread along the way: one on a short trip, up to three
  // on a long one. A trip with nowhere to stop gets its sum on arriving.
  function planMath(route, want) {
    route.mathAtEnd = false;
    if (save.math === "off" || want <= 0) return;
    var can = route.stops.filter(function (s) { return s.at > 50 && s.at < route.total - 40; });
    if (!can.length) { route.mathAtEnd = true; return; }
    for (var k = 1; k <= want; k++) {
      var aim = (route.total * k) / (want + 1), best = null;
      for (var i = 0; i < can.length; i++) {
        if (can[i].math) continue;
        if (!best || Math.abs(can[i].at - aim) < Math.abs(best.at - aim)) best = can[i];
      }
      if (best) best.math = true;
    }
  }
  function startTrip(mode) {
    if (!preview) return;
    var route = preview.route, p = preview.place;
    trip = {
      mode: mode, auto: mode === "ride", dest: p.id, from: save.at, route: route,
      s: 0, v: 0, go: mode === "ride", blinker: 0, carA: 0, camA: 0, zoom: 1,
      iTurn: 0, iStop: 0, iDec: 0, iSlow: 0, hint: 0,
      fx: 0, fy: 0, idle: 0, nags: 0, state: "run", view: 1, overUntil: 0, sumsLeft: 0, earned: 0, recalcUntil: 0,
      sim: Date.now(), q: null, qStop: null, tries: 0, overCam: preview.cam, dwell: 0, spoke: -9,
    };
    trip.sumsLeft = route.total < 800 ? 1 : route.total < 2000 ? 2 : 3;
    planMath(route, trip.sumsLeft);
    R.pos(route, 0, scene.car, 0);
    trip.carA = trip.camA = scene.car.a;
    scene.overview = false;
    $("n-ctl").hidden = mode !== "drive";
    $("banner").classList.remove("done", "recalc");
    $("nav").classList.remove("arrived", "asking");
    hud.reset();
    hud.lane = -1;
    show("nav");
    wakeLock(true);
    LN.log("trip", p.id, mode);
    var first = route.seg[0];
    voice.play("ding");
    voice.say("Let's go to " + p.say + "! " + (mode === "drive" ? "Tap go to drive." : "Start on " + first.name + "."), true);
  }
  function endTrip() {
    trip = null;
    wakeLock(false);
    voice.hush();
    $("math").hidden = true;
    $("pause").hidden = true;
    $("arrived").hidden = true;
    refreshHome();
    show("home");
  }

  // ---- words ------------------------------------------------------------------------------
  function feet(m) { return m * LN.DIST * LN.FT; }
  function distText(m) {
    var ft = feet(m);
    if (ft >= 1000) return (ft / 5280).toFixed(1) + " mi";
    if (ft >= 100) return Math.round(ft / 50) * 50 + " ft";
    return Math.max(10, Math.round(ft / 10) * 10) + " ft";
  }
  function distSay(m) {
    var ft = feet(m), mi = ft / 5280;
    if (mi >= 1.75) return Math.round(mi) + " miles";
    if (mi >= 1.25) return "one and a half miles";
    if (mi >= 0.875) return "1 mile";
    if (mi >= 0.625) return "three quarters of a mile";
    if (mi >= 0.375) return "half a mile";
    if (mi >= 0.2) return "a quarter mile";
    return Math.max(100, Math.round(ft / 100) * 100) + " feet";
  }
  var VERB = {
    left: "turn left onto ", right: "turn right onto ", "slight-left": "keep left onto ", "slight-right": "keep right onto ",
    "sharp-left": "take a sharp left onto ", "sharp-right": "take a sharp right onto ", straight: "continue onto ",
  };
  function phrase(t, soon) {
    if (t.kind === "uturn") return "make a U-turn";
    if (t.kind === "arrive") {
      var where = t.side === "ahead" ? "straight ahead" : "on the " + t.side;
      return soon ? "your destination will be " + where : "your destination is " + where;
    }
    return VERB[t.kind] + t.street;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1) + "."; }

  // Speak about the turn that is coming: once when it becomes the next one,
  // again at 500 feet, and once more at the turn itself.
  function announce(t, dist) {
    var ft = feet(dist), since = clock - t.saidAt;
    if (t.said === 0) {
      if (trip.state !== "run" || clock - trip.spoke < 2.2) return;
      voice.play("ding");
      if (ft >= 1056) { voice.say("In " + distSay(dist) + ", " + phrase(t, true) + "."); t.said = 1; }
      else if (ft > 300) { voice.say("In " + distSay(dist) + ", " + phrase(t, true) + "."); t.said = 2; }
      else { voice.say(cap(phrase(t, false))); t.said = 3; }
      t.saidAt = clock;
      LN.log("turn", t.kind, t.street, Math.round(ft) + "ft");
    } else if (t.said === 1 && ft <= 520 && since > 4) {
      voice.say("In 500 feet, " + phrase(t, true) + ".");
      t.said = 2; t.saidAt = clock;
    } else if (t.said === 2 && t.kind !== "arrive" && dist <= 27 && since > 3) {
      voice.say(cap(phrase(t, false)), true);
      t.said = 3; t.saidAt = clock;
    }
  }

  // ---- the screen furniture: banner, bar, speed -------------------------------------------
  // Each piece of text is only written to the page when it changes.
  var hud = (function () {
    var seen = {};
    function text(id, v) { if (seen[id] !== v) { seen[id] = v; $(id).textContent = v; } }
    function html(id, key, make) { if (seen[id] !== key) { seen[id] = key; $(id).innerHTML = make(); } }
    function flag(id, cls, on) {
      var k = id + "." + cls;
      if (seen[k] !== on) { seen[k] = on; $(id).classList.toggle(cls, on); }
    }
    function hide(id, on) {
      var k = id + ".hidden";
      if (seen[k] !== on) { seen[k] = on; $(id).hidden = on; }
    }
    return { text: text, html: html, flag: flag, hide: hide, reset: function () { seen = {}; } };
  })();
  function timeText(ms) {
    var d = new Date(ms), h = d.getHours() % 12, m = d.getMinutes();
    return (h === 0 ? 12 : h) + ":" + (m < 10 ? "0" : "") + m;
  }
  function drawHud() {
    var route = trip.route, t = route.turns[trip.iTurn], left = route.total - trip.s;
    var recalc = clock < trip.recalcUntil;
    hud.flag("banner", "recalc", recalc);
    hud.flag("banner", "done", trip.state === "arrived");
    if (recalc) {
      hud.html("b-arrow", "recalc", function () { return art.svg("ui", "auto"); });
      hud.text("b-dist", "Recalculating…");
      hud.text("b-street", "");
      hud.hide("b-then", true);
      hud.hide("b-lanes", true);
    } else if (trip.state === "arrived") {
      hud.html("b-arrow", "arrive", function () { return art.svg("turn", "arrive"); });
      hud.text("b-dist", "You have arrived");
      hud.text("b-street", T.placeById[trip.dest].name);
      hud.hide("b-then", true);
      hud.hide("b-lanes", true);
    } else if (t) {
      var d = Math.max(0, t.at - trip.s);
      hud.html("b-arrow", t.kind, function () { return art.svg("turn", t.kind); });
      hud.text("b-dist", distText(d));
      hud.text("b-street", t.street);
      var next = route.turns[trip.iTurn + 1];
      var then = !!next && t.kind !== "arrive" && next.at - t.at < 170;
      hud.hide("b-then", !then);
      if (then) hud.html("b-then-arrow", next.kind, function () { return art.svg("turn", next.kind); });
      // which lane to be in, on the wide roads
      var e = route.seg[Math.max(0, R.nextVia(route, trip.s) - 1)];
      var lane = e && e.cls === "main" && d < 250 && d > 12 ? (t.kind === "left" || t.kind === "sharp-left" ? 0 : t.kind === "right" || t.kind === "sharp-right" ? 2 : -1) : -1;
      hud.hide("b-lanes", lane < 0);
      if (lane >= 0 && hud.lane !== lane) {
        hud.lane = lane;
        for (var i = 0; i < 3; i++) $("b-lanes").children[i].classList.toggle("on", i === lane);
      }
    }
    var secs = R.secsLeft(route, trip.s);
    hud.text("t-arrive", timeText(trip.sim + secs * 1000));
    hud.text("t-min", String(trip.state === "arrived" ? 0 : Math.max(1, Math.round(secs / 60))));
    var ft = feet(left);
    if (ft >= 528) { hud.text("t-mi", (ft / 5280).toFixed(1)); hud.text("t-unit", "mi"); }
    else { hud.text("t-mi", String(Math.round(ft / 50) * 50)); hud.text("t-unit", "ft"); }
    hud.text("t-stars", String(save.stars));
    var edge = route.seg[Math.max(0, R.nextVia(route, trip.s) - 1)];
    hud.text("n-limit", String(edge ? edge.speed : 25));
    hud.text("n-mph", String(Math.round(trip.v / LN.MPH)));
    var deg = Math.round(((V.cam.hdg - Math.PI / 2) * 180) / Math.PI);
    if (hud.deg !== deg) { hud.deg = deg; $("n-needle").style.transform = "rotate(" + deg + "deg)"; }

    if (!trip.auto) {
      var moving = trip.go && trip.state === "run";
      hud.flag("c-go", "moving", moving);
      hud.text("c-go-text", moving ? "STOP" : "GO");
      hud.html("c-go-ico", moving ? "stop" : "go", function () { return art.svg("ui", moving ? "stop" : "go"); });
      hud.flag("c-go", "pulse", !trip.go && trip.state === "run");
      hud.flag("c-left", "on", trip.blinker > 0);
      hud.flag("c-right", "on", trip.blinker < 0);
      hud.flag("c-left", "hint", trip.hint > 0 && trip.blinker <= 0 && trip.hintSide > 0);
      hud.flag("c-right", "hint", trip.hint > 0 && trip.blinker >= 0 && trip.hintSide < 0);
    }
  }

  // ---- driving ------------------------------------------------------------------------------
  function stopSpeed(d) { return d <= 0.12 ? 0 : Math.sqrt(2 * BRAKE * d); }
  function lightGreen(st) { return T.light(nodes[st.node], st.axis, clock) === "g"; }

  // The driver went a way the route did not: work out a new route from the
  // road the car is now turning into.
  function reroute(opt, to) {
    var list = R.find({ node: opt.node, via: to }, T.placeById[trip.dest].node);
    if (!list) return;
    R.pos(trip.route, trip.s, scene.car, 0);
    var route = R.build({ x: scene.car.x, y: scene.car.y }, list, trip.dest);
    planMath(route, trip.sumsLeft);
    trip.route = route;
    trip.s = 0;
    trip.iTurn = trip.iStop = trip.iDec = 0;
    trip.recalcUntil = clock + 2.2;
    trip.spoke = clock;
    voice.play("recalc");
    voice.say("Recalculating.", true);
    LN.log("recalc", "turns=" + route.turns.length);
  }

  function update(dt) {
    clock += dt;
    if (!trip) return;
    var route = trip.route, i;
    // the view: swinging from the whole route to the road, or back
    var wantOver = clock < trip.overUntil ? 1 : 0;
    trip.view += LN.clamp(wantOver - trip.view, -dt / 1.5, dt / 0.9);
    if (trip.state !== "run") return;
    trip.sim += dt * 1000 * LN.DIST * (LN.MPH / 0.447);

    var edge = route.seg[Math.max(0, R.nextVia(route, trip.s) - 1)];
    var allow = edge.speed * LN.MPH * (trip.auto ? 0.97 : 1);
    allow = Math.min(allow, stopSpeed(route.total - trip.s));
    // ease off for bends
    while (trip.iSlow < route.slow.length && route.slow[trip.iSlow].at < trip.s - 1) trip.iSlow++;
    for (i = trip.iSlow; i < route.slow.length && route.slow[i].at - trip.s < 90; i++) {
      var sl = route.slow[i], ds = Math.max(0, sl.at - trip.s);
      allow = Math.min(allow, Math.sqrt(sl.v * sl.v + 2 * BRAKE * 0.8 * ds));
    }
    // stop signs and red lights
    var st = route.stops[trip.iStop];
    while (st && trip.s > st.at + 0.6) { st = route.stops[++trip.iStop]; }
    var waitingAt = null;
    if (st) {
      var gap = st.at - trip.s;
      if (st.kind === "light" && st.math && !st.asked && gap < 90) T.holdLight(nodes[st.node], st.axis);
      var active = st.kind === "stop" ? !st.done : !lightGreen(st);
      // too close to stop for a light that has only just changed: go through
      if (active && st.kind === "light" && !st.math && trip.v * trip.v > 2 * 6 * Math.max(gap, 0.01) && gap > 0.5) active = false;
      if (active) {
        allow = Math.min(allow, stopSpeed(gap));
        if (gap < 0.35 && trip.v < 0.4) waitingAt = st;
      }
    }
    // the driver's choices at junctions
    var dec = route.decisions[trip.iDec];
    trip.hint = 0;
    if (!trip.auto) {
      if (dec) {
        var opt = dec.opt || (dec.opt = R.options(route, dec));
        var togo = dec.at - trip.s;
        var chosen = trip.blinker > 0 && opt.left >= 0 ? opt.left : trip.blinker < 0 && opt.right >= 0 ? opt.right : opt.straight;
        // show which arrow the route wants, when this is the junction for it
        if (opt.want !== "straight" && togo < 130) { trip.hint = 1; trip.hintSide = opt.want === "left" ? 1 : -1; }
        if (chosen < 0) {
          // a T with no way picked: wait there until one is
          allow = Math.min(allow, stopSpeed(togo));
          trip.hint = 1;
          if (opt.want === "straight") trip.hintSide = opt.left >= 0 ? 1 : -1;
          if (togo < 0.4 && trip.v < 0.4 && trip.go) {
            dec.waited = (dec.waited || 0) + dt;
            if (clock - trip.spoke > 6) {
              trip.spoke = clock;
              voice.say(opt.left >= 0 && opt.right >= 0 ? "Left or right? Tap an arrow." : "Tap the arrow to turn.");
            }
            // nobody is left waiting at the end of a road: after a while
            // the car takes the route's own way
            if (dec.waited > 11) {
              trip.blinker = trip.hintSide || (opt.left >= 0 ? 1 : -1);
              voice.play("tick");
              LN.log("helped", trip.blinker > 0 ? "left" : "right");
            }
          }
        } else if (togo <= 0) {
          if ((trip.blinker > 0 && chosen === opt.left) || (trip.blinker < 0 && chosen === opt.right)) trip.blinker = 0;
          trip.iDec++;
          trip.hint = 0;
          if (chosen !== opt.planned) { reroute(opt, chosen); return; }
        }
      }
    } else {
      while (dec && dec.at <= trip.s) dec = route.decisions[++trip.iDec];
    }
    if (!trip.go) {
      allow = 0;
      trip.idle += dt;
      if (!trip.auto && trip.idle > 9 && trip.nags < 3 && clock - trip.spoke > 4) {
        trip.idle = 0;
        trip.nags++;
        trip.spoke = clock;
        voice.say("Tap the green button to go.");
      }
    } else {
      trip.idle = 0;
      trip.nags = 0;
    }

    if (trip.v < allow) trip.v = Math.min(allow, trip.v + ACCEL * dt);
    else trip.v = Math.max(allow, trip.v - 6.5 * dt);
    trip.s = Math.min(route.total, trip.s + trip.v * dt);

    // standing at a stop sign or a red light
    if (waitingAt) {
      trip.v = 0;
      if (waitingAt.math && !waitingAt.asked && save.math !== "off" && trip.sumsLeft > 0) { ask(waitingAt); return; }
      if (waitingAt.kind === "stop") {
        if (trip.auto) {
          waitingAt.wait += dt;
          if (waitingAt.wait > 1.1) waitingAt.done = true;
        } else if (!waitingAt.held) {
          // the driver has to press GO again after every stop sign
          waitingAt.held = true;
          trip.go = false;
          LN.log("stopped", "sign");
        } else if (trip.go) {
          waitingAt.done = true;
        }
      } else if (!waitingAt.told) {
        waitingAt.told = true;
        LN.log("stopped", "light");
      }
    }
    if (st && st.kind === "light" && st.told && !st.greened && lightGreen(st)) {
      st.greened = true;
      voice.play("green");
      LN.log("green");
    }

    // turns: say them, and move on to the next once passed
    var t = route.turns[trip.iTurn];
    while (t && t.kind !== "arrive" && trip.s > t.at + 5) t = route.turns[++trip.iTurn];
    if (t && clock >= trip.recalcUntil) announce(t, t.at - trip.s);

    if (trip.s >= route.total - 0.15 && trip.v < 0.3) {
      trip.v = 0;
      if (route.mathAtEnd && save.math !== "off" && trip.sumsLeft > 0) { route.mathAtEnd = false; ask(null); return; }
      arrive();
    }
  }

  // The camera for this instant, and the car's place on the map.
  var followCam = { x: 0, y: 0, hdg: 0, pitch: 1, dist: CAM_DIST, scale: 5, cx: 0, cy: 0 };
  var ahead = { x: 0, y: 0, i: 0, a: 0 };
  function aim(dt) {
    var route = trip.route;
    R.pos(route, trip.s, scene.car, scene.car.i);
    R.pos(route, Math.min(route.total, trip.s + 7), ahead, scene.car.i);
    var tangent = trip.s >= route.total - 0.5 ? trip.carA : scene.car.a;
    trip.carA += LN.angDiff(trip.carA, tangent) * (1 - Math.exp(-dt / 0.09));
    var lookA = trip.s >= route.total - 7.5 ? trip.camA : Math.atan2(ahead.y - scene.car.y, ahead.x - scene.car.x);
    trip.camA += LN.angDiff(trip.camA, lookA) * (1 - Math.exp(-dt / 0.32));
    scene.car.a = trip.carA;

    // closer in for a turn or a stop, further out on a long straight
    var t = route.turns[trip.iTurn], near = t && t.at - trip.s < 95;
    var wantZoom = near || trip.v < 2 ? 1.2 : trip.v > 15 ? 0.9 : 1;
    trip.zoom += (wantZoom - trip.zoom) * (1 - Math.exp(-dt / 0.9));
    followCam.x = scene.car.x; followCam.y = scene.car.y;
    if (trip.state === "arrived") {
      // look across to the place itself once the car has stopped
      var poi = T.placeById[trip.dest].poi;
      trip.dwell = Math.min(1, trip.dwell + dt / 1.6);
      var e = LN.ease(trip.dwell) * 0.68;
      followCam.x += (poi[0] - scene.car.x) * e;
      followCam.y += (poi[1] - scene.car.y) * e;
    }
    followCam.hdg = trip.camA;
    followCam.scale = focus.scale * trip.zoom;
    var kf = 1 - Math.exp(-dt / 0.35);
    trip.fx += (focus.cx - trip.fx) * kf;
    trip.fy += (focus.cy - trip.fy) * kf;
    followCam.cx = trip.fx; followCam.cy = trip.fy;
    followCam.pitch = V.pitchFor(followCam.scale, CAM_DIST, 255 / trip.zoom, trip.fy, focus.top);
    if (trip.view > 0.001) {
      if (!trip.overCam || trip.overFor !== route) { trip.overCam = routeCam(route); trip.overFor = route; }
      V.mix(followCam, trip.overCam, LN.ease(LN.clamp(trip.view, 0, 1)), V.cam);
    } else {
      copyCam(followCam, V.cam);
    }
    scene.route = route;
    scene.s = trip.s;
    scene.dest = trip.dest;
    scene.from = null;
    scene.overview = trip.view > 0.6;
    var nt = route.turns[trip.iTurn];
    scene.arrowAt = nt && nt.kind !== "arrive" && nt.kind !== "straight" ? nt.at : -1;
  }

  // ---- sums ------------------------------------------------------------------------------------
  function ask(stop) {
    var q = M.make(save.math);
    trip.state = "math";
    trip.q = q;
    trip.qStop = stop;
    trip.tries = 0;
    $("m-q").textContent = q.text;
    M.picture(q, $("m-pic"));
    var html = "";
    q.choices.forEach(function (c) { html += '<button class="ans" type="button" data-n="' + c + '">' + c + "</button>"; });
    $("m-ans").innerHTML = html;
    $("math").hidden = false;
    $("nav").classList.add("asking");
    voice.play("ding");
    voice.say(q.say, true);
    LN.log("math", "ask", q.kind, "answer=" + q.ans, "choices=" + q.choices.join(","));
  }
  function answer(btn) {
    if (!trip || trip.state !== "math" || !trip.q || trip.q.closing) return;
    var n = parseInt(btn.dataset.n, 10), q = trip.q;
    if (n === q.ans) {
      q.closing = true;
      btn.classList.remove("glow");
      btn.classList.add("right");
      voice.play("yes");
      voice.say(M.praise(n), true);
      save.stars++;
      trip.earned++;
      trip.sumsLeft--;
      store();
      $("t-stars").parentNode.classList.remove("pop");
      void $("t-stars").offsetWidth;
      $("t-stars").parentNode.classList.add("pop");
      LN.log("math", "right", n);
      setTimeout(closeMath, 1300 / Math.max(1, speedUp));
    } else {
      btn.classList.add("wrong");
      btn.disabled = true;
      trip.tries++;
      voice.play("hmm");
      voice.say(M.again(), true);
      M.hint($("m-pic"));
      LN.log("math", "wrong", n);
      // after two tries only the right answer is left to press
      if (trip.tries >= 2) {
        var all = $("m-ans").children;
        for (var i = 0; i < all.length; i++) if (parseInt(all[i].dataset.n, 10) === q.ans) all[i].classList.add("glow");
      }
    }
  }
  function closeMath() {
    if (!trip || !trip.q) return;
    var st = trip.qStop;
    $("math").hidden = true;
    $("nav").classList.remove("asking");
    trip.q = null;
    if (trip.state === "paused") trip.before = "run";
    else trip.state = "run";
    trip.spoke = clock;
    if (st) {
      st.asked = true;
      if (st.kind === "light") T.releaseLight(nodes[st.node], clock);
    }
    LN.log("math", "closed");
  }

  // ---- arriving -----------------------------------------------------------------------------------
  function arrive() {
    var p = T.placeById[trip.dest], first = !save.been[p.id];
    trip.state = "arrived";
    trip.go = false;
    save.been[p.id] = (save.been[p.id] || 0) + 1;
    save.at = p.id;
    store();
    wakeLock(false);
    voice.play("arrive");
    voice.say("You have arrived at " + p.say + "!", true);
    $("a-icon").innerHTML = art.svg("place", p.id);
    $("a-name").textContent = p.name;
    $("a-stars").innerHTML = trip.earned ? "<b>+" + trip.earned + "</b>" + art.svg("ui", "star") : "";
    $("n-ctl").hidden = true;
    $("nav").classList.add("arrived");
    layout(true);
    var card = $("arrived").firstElementChild;
    card.classList.toggle("new", first);
    drawHud();
    LN.log("arrived", p.id, first ? "new-sticker" : "again", "stars=" + save.stars);
    setTimeout(function () {
      if (!trip || trip.state !== "arrived") return;
      $("arrived").hidden = false;
      layout(true);
    }, 1100 / Math.max(1, speedUp));
  }

  // ---- buttons ------------------------------------------------------------------------------------
  function pedal() {
    if (!trip || trip.auto || trip.state !== "run") return;
    voice.wake();
    voice.play("tap");
    if (trip.go) { trip.go = false; LN.log("pedal", "stop"); return; }
    trip.go = true;
    LN.log("pedal", "go");
    var st = trip.route.stops[trip.iStop];
    if (st && st.kind === "light" && st.at - trip.s < 0.5 && !lightGreen(st)) {
      voice.say("Red light. Wait for green.");
      $("c-go").classList.remove("wait");
      void $("c-go").offsetWidth;
      $("c-go").classList.add("wait");
    }
  }
  function blink(side) {
    if (!trip || trip.auto || trip.state !== "run") return;
    voice.wake();
    trip.blinker = trip.blinker === side ? 0 : side;
    voice.play(trip.blinker ? "tick" : "tock");
    LN.log("blinker", trip.blinker > 0 ? "left" : trip.blinker < 0 ? "right" : "off");
  }
  function toggleSound() {
    save.mute = !save.mute;
    store();
    refreshTools();
    hud.reset();
    if (!save.mute) { voice.wake(); voice.play("ding"); }
    LN.log("mute", save.mute ? "on" : "off");
  }
  function press(id, fn) {
    $(id).addEventListener("click", function (ev) { ev.preventDefault(); fn(ev); });
  }
  // Driving buttons answer on touch-down, not on release.
  function touch(id, fn) {
    var el = $(id), last = 0;
    function go(ev) {
      ev.preventDefault();
      var now = Date.now();
      if (now - last < 120) return;
      last = now;
      fn();
    }
    if (window.PointerEvent) el.addEventListener("pointerdown", go);
    else { el.addEventListener("touchstart", go, { passive: false }); el.addEventListener("mousedown", go); }
    el.addEventListener("click", function (ev) {
      // a keyboard press of a focused button arrives as a click with no pointer
      if (ev.detail === 0) fn();
    });
  }
  function wire() {
    press("set-sound", toggleSound);
    press("n-sound", toggleSound);
    press("set-math", function () {
      save.math = save.math === "easy" ? "hard" : save.math === "hard" ? "off" : "easy";
      store(); refreshTools(); voice.play("tap");
      voice.say(save.math === "off" ? "Sums off." : save.math === "hard" ? "Sums up to 20." : "Sums up to 10.", true);
    });
    press("set-look", function () {
      save.look = save.look === "auto" ? "day" : save.look === "day" ? "night" : "auto";
      store(); applyLook(); refreshTools(); voice.play("tap");
    });
    press("pv-back", function () { voice.play("tap"); voice.hush(); preview = null; refreshHome(); show("home"); });
    press("pv-ride", function () { voice.wake(); startTrip("ride"); });
    press("pv-drive", function () { voice.wake(); startTrip("drive"); });
    press("n-over", function () {
      if (!trip) return;
      voice.play("tap");
      trip.overUntil = clock < trip.overUntil ? 0 : clock + 6;
    });
    press("n-home", function () {
      if (!trip) return;
      voice.play("tap");
      if (trip.state === "arrived") { endTrip(); return; }
      if (trip.state !== "run" && trip.state !== "math") return;
      trip.before = trip.state;
      trip.state = "paused";
      voice.hush();
      $("pause").hidden = false;
      LN.log("paused");
    });
    press("p-home", function () { voice.play("tap"); endTrip(); });
    press("p-go", function () {
      voice.play("tap");
      $("pause").hidden = true;
      if (trip && trip.state === "paused") {
        trip.state = trip.before || "run";
        if (trip.state === "math" && trip.q && !trip.q.closing) voice.say(trip.q.say, true);
      }
    });
    press("a-next", function () { voice.play("tap"); endTrip(); });
    press("m-again", function () { if (trip && trip.q) voice.say(trip.q.say, true); });
    $("m-ans").addEventListener("click", function (ev) {
      var el = ev.target;
      if (el && el.dataset && el.dataset.n !== undefined) answer(el);
    });
    touch("c-go", pedal);
    touch("c-left", function () { blink(1); });
    touch("c-right", function () { blink(-1); });
    // a keyboard works too: arrows for the indicators, space to go and stop
    document.addEventListener("keydown", function (ev) {
      if (screen !== "nav" || !trip) return;
      if (ev.key === "ArrowLeft") blink(1);
      else if (ev.key === "ArrowRight") blink(-1);
      else if (ev.key === " " || ev.key === "ArrowUp") { ev.preventDefault(); pedal(); }
    });
    document.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    ["pointerdown", "touchend"].forEach(function (type) {
      document.addEventListener(type, function () { voice.wake(); }, { passive: true });
    });
    window.addEventListener("resize", function () { layout(); kick(); });
    window.addEventListener("orientationchange", function () { setTimeout(function () { layout(); kick(); }, 250); });
    document.addEventListener("visibilitychange", function () {
      voice.pause(document.hidden);
      if (document.hidden) { wakeLock(false); }
      else { lastT = 0; if (trip && trip.state !== "arrived") wakeLock(true); kick(); }
    });
  }

  // Keep the screen from going to sleep on a ride nobody is touching.
  var lock = null;
  function wakeLock(on) {
    try {
      if (on && !lock && navigator.wakeLock && !document.hidden) {
        navigator.wakeLock.request("screen").then(function (l) {
          lock = l;
          l.addEventListener("release", function () { if (lock === l) lock = null; });
          if (!trip) wakeLock(false);
        }).catch(function () {});
      } else if (!on && lock) {
        lock.release().catch(function () {});
        lock = null;
      }
    } catch (e) {}
  }

  // ---- the loop -----------------------------------------------------------------------------------
  var raf = 0, lastT = 0, slow = 0, frames = 0, hq = LN.q.has("hq");
  function kick() {
    if (!raf && !document.hidden && screen !== "home" && ready) raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    raf = 0;
    if (document.hidden || screen === "home") return;
    var real = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016;
    lastT = now;
    var dt = real * speedUp, steps = Math.ceil(speedUp);
    if (screen === "nav" && trip) {
      for (var i = 0; i < steps && trip; i++) update(dt / steps);
      if (trip) { aim(real); drawHud(); }
    } else {
      clock += real;
      if (preview) copyCam(preview.cam, V.cam);
    }
    if (screen !== "home") {
      scene.time = clock;
      V.draw(scene);
    }
    // A tablet that cannot keep up gets a canvas with fewer pixels.
    if (!hq && screen === "nav") {
      frames++;
      slow += real;
      if (frames >= 90) {
        if (slow / frames > 0.03 && V.budget > 4.5e5) { V.budget *= 0.72; V.resize(); LN.log("quality", Math.round(V.budget)); }
        frames = 0; slow = 0;
      }
    }
    kick();
  }

  // ---- start ----------------------------------------------------------------------------------------
  V.init($("map"));
  buildHome();
  wire();
  applyLook();
  refreshHome();
  show("home");
  art.load(function () {
    ready = true;
    LN.log("ready");
    // to=zoo&mode=ride in the address goes straight to a trip
    var to = T.placeById[LN.q.get("to")];
    if (to && to.id !== save.at) {
      openPreview(to);
      if (LN.q.has("mode")) startTrip(LN.q.get("mode") === "drive" ? "drive" : "ride");
    }
  });
  LN.game = { save: save, state: function () { return trip; } };

  // Offline support. Service workers only exist on https:// or localhost, so
  // over plain http on the LAN the game still plays, it just isn't cached.
  if (navigator.serviceWorker && navigator.serviceWorker.register) {
    window.addEventListener("load", function () {
      try { navigator.serviceWorker.register("sw.js").catch(function () {}); } catch (e) { /* plays uncached */ }
    });
  }
})(LN);

