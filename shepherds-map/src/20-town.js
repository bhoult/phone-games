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
