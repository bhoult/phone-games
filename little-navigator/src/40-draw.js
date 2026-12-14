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
