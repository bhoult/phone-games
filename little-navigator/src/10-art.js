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
