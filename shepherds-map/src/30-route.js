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
