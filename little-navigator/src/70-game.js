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
