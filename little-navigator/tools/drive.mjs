#!/usr/bin/env node
// Drives the game in a throwaway headless Chrome at tablet or phone
// dimensions, with touch, for checking builds without a tablet in hand. No
// dependencies: it speaks the DevTools protocol directly over Node's
// built-in WebSocket.
//
//   node tools/drive.mjs <url> <outdir> <step> [<step> ...]
//
// Steps:
//   wait:MS             shot:NAME           size:W,H[,DPR]
//   init:JS             (first steps only) run JS before the page's own scripts
//   tap:X,Y             a touch at a point (CSS pixels)
//   tapsel:CSS          a touch on the middle of the first element that matches
//   answer:right|wrong  touch a right or a wrong answer on the sum that is showing
//   key:NAME            a key press (ArrowLeft, ArrowRight, Space)
//   waitfor:TEXT[|TEXT...][,MS]   wait for the console to print one of them
//   playuntil:TEXT[|TEXT...][,MS][,keep]   play the trip with real touches until
//                       the console prints TEXT: sums get the right answer, and
//                       when driving GO and the hinted arrow are pressed
//                       ("keep" leaves the arrows as they are)
//   expect:TEXT         fail unless the console has printed TEXT
//   eval:JS             offline:on|off      reload
//   cpu:N               slow the processor down N times, like a cheap tablet
//   frames:MS           report the time between frames, measured over MS
//   clean               fail if the page has logged an error or asked for
//                       anything that is not its own file
// The game narrates itself to the console when its address has ?debug=1.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, outdir, ...steps] = process.argv.slice(2);
if (!url || !outdir) {
  console.error("usage: drive.mjs <url> <outdir> <step>...");
  process.exit(2);
}
mkdirSync(outdir, { recursive: true });

const port = 9400 + Math.floor(Math.random() * 400);
const profile = join(process.env.DRIVE_TMP || tmpdir(), `navigator-chrome-${process.pid}`);
const chrome = spawn(
  process.env.CHROME || "google-chrome",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    // The game only uses a 2D canvas, so plain software drawing is enough,
    // and it keeps a screenshot in step with what the page has drawn.
    "--disable-gpu",
    "--autoplay-policy=no-user-gesture-required",
    "--mute-audio",
    "--window-size=1024,700",
    // a container's root user cannot use Chrome's sandbox
    ...(process.getuid && process.getuid() === 0 ? ["--no-sandbox"] : []),
    "about:blank",
  ],
  { stdio: "ignore" }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function browserWs() {
  for (let i = 0; i < 150; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      return (await r.json()).webSocketDebuggerUrl;
    } catch {
      await sleep(100);
    }
  }
  throw new Error("chrome did not start");
}

const seen = [];
const errors = [];
const requests = [];
const origin = new URL(url).origin;
let nextId = 1;
const pending = new Map();
let ws;
let sessionId;
function send(method, params = {}, session = sessionId) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, method });
    ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
  });
}

let failed = false;
try {
  ws = new WebSocket(await browserWs());
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(`${p.method}: ${msg.error.message}`)) : p.resolve(msg.result);
    } else if (msg.method === "Runtime.consoleAPICalled") {
      const text = msg.params.args.map((a) => a.value ?? a.description ?? "").join(" ");
      if (!process.env.QUIET || msg.params.type !== "log") console.log(`[console.${msg.params.type}] ${text}`);
      if (msg.params.type === "error" || msg.params.type === "warning") errors.push(text);
      seen.push(text);
    } else if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails;
      const text = d.exception?.description || d.text;
      console.log(`[page error] ${text}`);
      errors.push(text);
    } else if (msg.method === "Log.entryAdded") {
      const e = msg.params.entry;
      if (e.level === "error") {
        console.log(`[log error] ${e.text} ${e.url || ""}`);
        errors.push(e.text);
      }
    } else if (msg.method === "Network.requestWillBeSent") {
      requests.push(msg.params.request.url);
    } else if (msg.method === "Network.loadingFailed") {
      console.log(`[net failed] ${msg.params.errorText}`);
    }
  };

  const { targetId } = await send("Target.createTarget", { url: "about:blank" }, null);
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true }, null)).sessionId;
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Log.enable");

  let size = { w: 1024, h: 600, dpr: 1 };
  async function applySize() {
    await send("Emulation.setDeviceMetricsOverride", {
      width: size.w,
      height: size.h,
      deviceScaleFactor: size.dpr,
      mobile: true,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  }
  // Steps that come before anything else apply before the page loads: size
  // sets the screen it first loads at, and init runs JS ahead of the game's
  // own (to take a browser feature away, say).
  while (steps[0] && /^(size|init):/.test(steps[0])) {
    const first = steps.shift();
    if (first.startsWith("size:")) {
      const n = first.slice(5).split(",").map(Number);
      size = { w: n[0], h: n[1], dpr: n[2] || 1 };
    } else {
      await send("Page.addScriptToEvaluateOnNewDocument", { source: first.slice(5) });
    }
  }
  await applySize();
  await send("Page.navigate", { url });

  const touch = (type, pts) =>
    send("Input.dispatchTouchEvent", {
      type,
      touchPoints: pts.map(([x, y]) => ({ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 })),
    });
  async function tap(x, y) {
    await touch("touchStart", [[x, y]]);
    await sleep(60);
    await touch("touchEnd", []);
    await sleep(80);
  }
  async function value(expression) {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
    return r.result.value;
  }
  // the middle of the first element that matches, if it is on the screen
  async function centre(sel) {
    return value(`(() => {
      const el = document.querySelector(${JSON.stringify(sel)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return { x, y, w: r.width, h: r.height, hit: !!top && (top === el || el.contains(top)) };
    })()`);
  }
  async function tapsel(sel) {
    const until = Date.now() + 8000;
    let c;
    while (!((c = await centre(sel)) && c.hit)) {
      if (Date.now() > until) throw new Error(`nothing to touch at: ${sel}${c ? " (something is on top of it)" : ""}`);
      await sleep(60);
    }
    await tap(c.x, c.y);
    console.log(`[tapsel] ${sel} at ${Math.round(c.x)},${Math.round(c.y)} (${Math.round(c.w)}x${Math.round(c.h)})`);
  }

  // console lines before this index have already been waited on
  let waitMark = 0;
  async function sawAny(wants, from, ms) {
    const until = Date.now() + ms;
    for (;;) {
      const hit = wants.find((w) => seen.slice(from).some((t) => t.includes(w)));
      if (hit) return hit;
      if (Date.now() > until) return null;
      await sleep(40);
    }
  }

  for (const step of steps) {
    const i = step.indexOf(":");
    const cmd = i < 0 ? step : step.slice(0, i);
    const arg = i < 0 ? "" : step.slice(i + 1);
    const nums = arg.split(",").map(Number);
    if (cmd === "wait") {
      await sleep(Number(arg));
    } else if (cmd === "shot") {
      const { data } = await send("Page.captureScreenshot", {
        format: "png",
        clip: { x: 0, y: 0, width: size.w, height: size.h, scale: Number(process.env.SHOT_SCALE || 1) },
      });
      const file = join(outdir, `${arg}.png`);
      writeFileSync(file, Buffer.from(data, "base64"));
      console.log(`[shot] ${file}`);
    } else if (cmd === "tap") {
      await tap(nums[0], nums[1]);
    } else if (cmd === "tapsel") {
      await tapsel(arg);
    } else if (cmd === "answer") {
      // the sum on the screen: touch its right answer, or one of the others
      const until = Date.now() + 8000;
      let ans;
      for (;;) {
        ans = await value(`(() => { const t = typeof LN === "object" && LN.game ? LN.game.state() : null; return t && t.q && !t.q.closing ? t.q.ans : null; })()`);
        if (ans !== null && ans !== undefined) break;
        if (Date.now() > until) throw new Error("no sum on the screen to answer");
        await sleep(60);
      }
      const sel = arg === "right" ? `#m-ans .ans[data-n="${ans}"]` : `#m-ans .ans:not([data-n="${ans}"]):not(:disabled)`;
      await tapsel(sel);
    } else if (cmd === "key") {
      const key = arg === "Space" ? " " : arg;
      const code = arg === "Space" ? "Space" : arg;
      await send("Input.dispatchKeyEvent", { type: "keyDown", key, code });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key, code });
    } else if (cmd === "waitfor") {
      const cut = arg.lastIndexOf(",");
      const timed = cut > 0 && /^\d+$/.test(arg.slice(cut + 1));
      const text = timed ? arg.slice(0, cut) : arg;
      const ms = timed ? Number(arg.slice(cut + 1)) : 30000;
      const hit = await sawAny(text.split("|"), waitMark, ms);
      if (!hit) throw new Error(`timed out waiting for: ${text}`);
      console.log(`[waitfor ok] ${hit}`);
      waitMark = seen.length;
    } else if (cmd === "playuntil") {
      // playuntil:TEXT[|TEXT...][,MS][,keep]: play like a child who gets it
      // all right, with real touches, until the console prints TEXT. Sums get
      // their right answer; when driving, GO is pressed whenever the car is
      // standing and the arrow the game is hinting at is pressed. With
      // "keep" the arrows are left alone, to go wherever they already point.
      const parts = arg.split(",");
      const keep = parts[parts.length - 1] === "keep";
      if (keep) parts.pop();
      const ms = /^\d+$/.test(parts[parts.length - 1]) ? Number(parts.pop()) : 240000;
      const wants = parts.join(",").split("|");
      const until = Date.now() + ms;
      let hit = null, taps = 0, sumSince = 0;
      while (!(hit = wants.find((w) => seen.slice(waitMark).some((t) => t.includes(w))))) {
        if (Date.now() > until) throw new Error(`timed out playing toward: ${wants.join("|")}`);
        const st = await value(`(() => {
          const t = typeof LN === "object" && LN.game ? LN.game.state() : null;
          if (!t) return null;
          return { state: t.state, auto: t.auto, go: t.go, v: t.v, blinker: t.blinker, hint: t.hint, side: t.hintSide || 0,
            sum: !!(t.q && !t.q.closing), ans: t.q ? t.q.ans : null };
        })()`);
        if (!st) { await sleep(100); continue; }
        if (st.state === "math" && st.sum) {
          // The page knows about a sum a moment before its console line gets
          // here, so leave a new sum alone for a beat: a run that is waiting
          // for the sum itself has to stop at it, not answer it.
          if (!sumSince) sumSince = Date.now();
          if (Date.now() - sumSince < 250) { await sleep(60); continue; }
          sumSince = 0;
          await tapsel(`#m-ans .ans[data-n="${st.ans}"]`);
          taps++;
          await sleep(300);
        } else if (st.state === "run" && !st.auto) {
          if (!keep && st.hint && st.side && Math.sign(st.blinker) !== Math.sign(st.side)) {
            await tapsel(st.side > 0 ? "#c-left" : "#c-right");
            taps++;
          } else if (!st.go) {
            await tapsel("#c-go");
            taps++;
          }
          await sleep(120);
        } else {
          await sleep(120);
        }
      }
      console.log(`[playuntil ok] ${hit} after ${taps} touches`);
      waitMark = seen.length;
    } else if (cmd === "expect") {
      if (!seen.some((t) => t.includes(arg))) throw new Error(`expected console text not seen: ${arg}`);
      console.log(`[expect ok] ${arg}`);
    } else if (cmd === "eval") {
      console.log(`[eval] ${JSON.stringify(await value(arg))}`);
    } else if (cmd === "offline") {
      await send("Network.emulateNetworkConditions", {
        offline: arg === "on",
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
      console.log(`[offline] ${arg}`);
    } else if (cmd === "reload") {
      await send("Page.reload", {});
    } else if (cmd === "size") {
      size = { w: nums[0], h: nums[1], dpr: nums[2] || size.dpr };
      await applySize();
    } else if (cmd === "cpu") {
      await send("Emulation.setCPUThrottlingRate", { rate: Number(arg) });
      console.log(`[cpu] ${arg}x slower`);
    } else if (cmd === "frames") {
      const r = await value(`new Promise((done) => {
        const gaps = []; let last = 0; const end = performance.now() + ${Number(arg) || 3000};
        requestAnimationFrame(function f(t) {
          if (last) gaps.push(t - last);
          last = t;
          if (t < end) requestAnimationFrame(f);
          else { gaps.sort((a, b) => a - b); done({ frames: gaps.length, mean: +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), canvas: document.getElementById("map").width + "x" + document.getElementById("map").height }); }
        });
      })`);
      console.log(`[frames] ${JSON.stringify(r)}`);
    } else if (cmd === "clean") {
      const away = requests.filter((u) => !u.startsWith(origin + "/") && !u.startsWith("data:") && !u.startsWith("blob:") && u !== "about:blank");
      console.log(`[clean] ${requests.filter((u) => u.startsWith(origin)).length} requests to ${origin}, ${away.length} elsewhere, ${errors.length} errors`);
      const files = [...new Set(requests.filter((u) => u.startsWith(origin)).map((u) => new URL(u).pathname))];
      console.log(`[clean] files: ${files.join(" ")}`);
      if (away.length) throw new Error(`requests left the game's own address: ${away.join(", ")}`);
      if (errors.length) throw new Error(`the page logged errors: ${errors.join(" | ")}`);
    } else {
      throw new Error(`unknown step: ${step}`);
    }
  }
} catch (e) {
  failed = true;
  console.error(`[drive] ${e.message}`);
} finally {
  try {
    ws?.close();
  } catch {}
  chrome.kill("SIGKILL");
  await sleep(150);
  rmSync(profile, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
