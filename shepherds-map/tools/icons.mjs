#!/usr/bin/env node
// Draws the app icons in web/icons from the artwork in src/10-art.js, by
// asking a headless Chrome to paint the SVG and photograph it. Run it again
// after changing LN.art.mark. No dependencies.
//
//   CHROME=/path/to/chrome node tools/icons.mjs

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "src/10-art.js"), "utf8");
const m = source.match(/art\.mark =([\s\S]*?);\n/);
if (!m) throw new Error("could not find art.mark in src/10-art.js");
const mark = new Function(`return (${m[1]});`)();
const page = (px) =>
  "data:text/html," +
  encodeURIComponent(
    `<body style="margin:0;background:#eef0e8"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${px}" height="${px}" style="display:block">${mark}</svg>`
  );

const port = 9800 + Math.floor(Math.random() * 100);
const profile = join(tmpdir(), `navigator-icons-${process.pid}`);
const chrome = spawn(
  process.env.CHROME || "google-chrome",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--disable-extensions",
    ...(process.getuid && process.getuid() === 0 ? ["--no-sandbox"] : []),
    "about:blank",
  ],
  { stdio: "ignore" }
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, sessionId, nextId = 1;
const pending = new Map();
const send = (method, params = {}, session = sessionId) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
  });

try {
  let wsUrl;
  for (let i = 0; i < 150 && !wsUrl; i++) {
    try {
      wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).webSocketDebuggerUrl;
    } catch {
      await sleep(100);
    }
  }
  if (!wsUrl) throw new Error("chrome did not start");
  ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    const p = msg.id && pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
  };
  const { targetId } = await send("Target.createTarget", { url: "about:blank" }, null);
  sessionId = (await send("Target.attachToTarget", { targetId, flatten: true }, null)).sessionId;
  await send("Page.enable");
  mkdirSync(join(root, "web/icons"), { recursive: true });
  for (const px of [180, 192, 512]) {
    await send("Emulation.setDeviceMetricsOverride", { width: px, height: px, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: page(px) });
    await sleep(400);
    const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: px, height: px, scale: 1 } });
    writeFileSync(join(root, `web/icons/icon-${px}.png`), Buffer.from(data, "base64"));
    console.log(`web/icons/icon-${px}.png`);
  }
} finally {
  try { ws?.close(); } catch {}
  chrome.kill("SIGKILL");
  await sleep(150);
  rmSync(profile, { recursive: true, force: true });
}
