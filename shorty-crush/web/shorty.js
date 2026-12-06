// The few browser things the Rust side can't reach through macroquad:
// saved progress, haptics, safe-area insets, the startup screen and the
// offline service worker. Registered as a miniquad plugin.
(function () {
  "use strict";
  var SAVE_KEY = "shorty-crush-save-v1";
  var enc = new TextEncoder();
  var dec = new TextDecoder();

  function bytes(ptr, len) {
    return new Uint8Array(wasm_memory.buffer, ptr, len);
  }
  function put(str, ptr, cap) {
    var b = enc.encode(str);
    var n = Math.min(b.length, cap);
    bytes(ptr, n).set(b.subarray(0, n));
    return n;
  }
  function inset(i) {
    var el = document.getElementById("safe");
    if (!el) return 0;
    var cs = getComputedStyle(el);
    var v = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft][i];
    return parseFloat(v) || 0;
  }

  // The startup screen (the book Shorty's story comes from) stays up until
  // PLAY is pressed. Addresses that carry a test switch go straight in, so
  // the driver and links to a level need no tap: intro=1 shows it anyway,
  // intro=0 never does.
  var query = new URLSearchParams(location.search);
  var straightIn = query.has("intro")
    ? query.get("intro") === "0"
    : ["level", "screen", "debug", "auto"].some(function (k) { return query.has(k); });
  var held = !straightIn; // no sound from the game while the startup screen is up

  function leave() {
    var s = document.getElementById("splash");
    held = false;
    if (!s || s.classList.contains("gone")) return;
    s.classList.add("gone");
    setTimeout(function () { s.remove(); }, 500);
    audio(true);
    var canvas = document.getElementById("glcanvas");
    if (canvas) canvas.focus();
  }

  miniquad_add_plugin({
    name: "shorty",
    version: 1,
    register_plugin: function (importObject) {
      var env = importObject.env;
      env.shorty_save = function (ptr, len) {
        try {
          // slice(): decode() may not take a view onto growable wasm memory
          localStorage.setItem(SAVE_KEY, dec.decode(bytes(ptr, len).slice()));
        } catch (e) { /* private mode, storage full: play on without saving */ }
      };
      env.shorty_load = function (ptr, cap) {
        try {
          var s = localStorage.getItem(SAVE_KEY);
          return s ? put(s, ptr, cap) : 0;
        } catch (e) { return 0; }
      };
      env.shorty_query = function (ptr, cap) {
        return put(location.search || "", ptr, cap);
      };
      env.shorty_vibrate = function (ms) {
        try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
      };
      env.shorty_inset = function (i) { return inset(i); };
      env.shorty_now = function () { return Date.now(); };
      env.shorty_ready = function () {
        if (straightIn) {
          leave();
          return;
        }
        // Loaded: the loading line makes way for PLAY, and the game waits
        // quietly behind the startup screen until it is pressed.
        audio(false);
        var wait = document.getElementById("splash-wait");
        var play = document.getElementById("splash-play");
        if (wait) wait.hidden = true;
        if (play) {
          play.hidden = false;
          play.addEventListener("click", leave);
        } else {
          leave();
        }
      };
    },
  });

  // Sound follows the screen: silent in the background, back when visible.
  // Browsers also refuse to start audio until a tap, and some suspend it
  // again later, so every touch gives suspended audio another nudge.
  function audio(run) {
    if (held) run = false;
    (window.shortyAudio || []).forEach(function (ctx) {
      try {
        if (run && ctx.state === "suspended") ctx.resume();
        // while held, suspend whatever the state: a context that is still
        // starting up would otherwise begin playing a moment later
        if (!run && (held || ctx.state === "running")) ctx.suspend();
      } catch (e) {}
    });
  }
  document.addEventListener("visibilitychange", function () { audio(!document.hidden); });
  ["pointerdown", "touchend", "keydown"].forEach(function (type) {
    document.addEventListener(type, function () {
      if (held) {
        // the engine starts its audio on the first key or touch it sees;
        // put it back to sleep once it has
        setTimeout(function () { if (held) audio(false); }, 0);
      } else if (!document.hidden) {
        audio(true);
      }
    }, { passive: true });
  });
  // Touches on the startup screen are its own business: they don't reach the
  // engine's first-touch audio start, so the game stays silent behind it.
  (function () {
    var s = document.getElementById("splash");
    if (!s) return;
    ["touchstart", "touchend", "mousedown", "keydown"].forEach(function (type) {
      s.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    });
  })();
  // No long-press menus or text selection over the game.
  document.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  // If the wasm never starts, say so instead of bouncing the egg forever.
  window.addEventListener("error", function () {
    var m = document.getElementById("splash-msg");
    if (m) m.textContent = "Something went wrong loading the game. Try reloading.";
  });

  // Offline support. Service workers only exist on https:// or localhost, so
  // over plain http on the LAN the game still plays, it just isn't cached.
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
