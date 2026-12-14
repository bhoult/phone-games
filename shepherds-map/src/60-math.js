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
