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
