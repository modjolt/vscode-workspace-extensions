// Starts the built VS Code's own web server with a throwaway profile and two small test extensions,
// modjolt-test.alpha and modjolt-test.beta, opens a workspace in headless Chrome, and looks at which
// extensions really started: each one writes a file named "ran" into its own folder when it starts.
// The workbench and the extension host are the same code as in the desktop app.
//
//   node ext-workspace.mjs stock      no settings: both extensions start                                   (guard)
//   node ext-workspace.mjs disable    extensions.disabledInWorkspace turns alpha off, and on again live     (proof)
//   node ext-workspace.mjs enable     extensions.enabledInWorkspace turns alpha on where all are disabled   (proof)
//   node ext-workspace.mjs untrusted  in a workspace that is not trusted, the settings do nothing           (guard)
//
// The settings are in a .code-workspace file, so they are the workspace's own settings, the same as
// .vscode/settings.json in a folder.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawn, spawnSync } from "node:child_process";

const mode = process.argv[2];
if (!["stock", "disable", "enable", "untrusted"].includes(mode)) {
  console.error("usage: node ext-workspace.mjs stock|disable|enable|untrusted");
  process.exit(2);
}
const app = process.cwd();
const main = path.join(app, "out/server-main.js");
if (!fs.existsSync(main)) {
  console.error("no built VS Code in " + app + " (run the build first)");
  process.exit(2);
}
const browser = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((c) => c && fs.existsSync(c));
if (!browser) {
  console.error("no Chrome/Chromium found; set CHROME");
  process.exit(2);
}

// inside the app's own ignored build folder: a short path, which the server needs for its sockets
fs.mkdirSync(path.join(app, ".build"), { recursive: true });
const dir = fs.mkdtempSync(path.join(app, ".build", "xw-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "xw-chrome-"));
// the installed extensions, outside the app: their package.json files are not the app's own
const extensions = fs.mkdtempSync(path.join(os.tmpdir(), "xw-ext-"));
const data = path.join(dir, "data");
const work = path.join(dir, "work");
fs.mkdirSync(work);
fs.writeFileSync(path.join(work, "hello.txt"), "hello from the editor\n");
fs.mkdirSync(path.join(data, "data/Machine"), { recursive: true });
fs.writeFileSync(path.join(data, "data/Machine/settings.json"), JSON.stringify({
  "workbench.startupEditor": "none", "telemetry.telemetryLevel": "off", "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": false, "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true,
}));
const workspaceFile = path.join(dir, "shop.code-workspace");
const writeWorkspace = (settings) => fs.writeFileSync(workspaceFile, JSON.stringify({ folders: [{ path: "work" }], settings }));
writeWorkspace({
  stock: {},
  disable: { "extensions.disabledInWorkspace": ["modjolt-test.alpha"] },
  enable: { "extensions.enabledInWorkspace": ["modjolt-test.alpha"] },
  untrusted: { "extensions.disabledInWorkspace": ["modjolt-test.alpha"] },
}[mode]);

// two extensions, packed as .vsix files (zip) and installed with the server's own command line
const crc32 = (b) => { let c, crc = 0xffffffff; for (const x of b) { c = (crc ^ x) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; };
const zip = (files) => {
  const parts = [], central = []; let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const body = Buffer.from(text), packed = zlib.deflateRawSync(body), n = Buffer.from(name), crc = crc32(body);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(n.length, 26);
    const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(packed.length, 20); cd.writeUInt32LE(body.length, 24); cd.writeUInt16LE(n.length, 28); cd.writeUInt32LE(offset, 42);
    parts.push(local, n, packed); central.push(cd, n); offset += 30 + n.length + packed.length;
  }
  const size = central.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
};
const names = ["alpha", "beta"];
for (const name of names) {
  fs.writeFileSync(path.join(dir, name + ".vsix"), zip({
    "extension/package.json": JSON.stringify({ name, publisher: "modjolt-test", version: "1.0.0", displayName: "Test " + name, engines: { vscode: "^1.90.0" },
      main: "./extension.js", activationEvents: ["*"], capabilities: { untrustedWorkspaces: { supported: true }, virtualWorkspaces: true } }),
    "extension/extension.js": "const fs = require('fs'), path = require('path');\nexports.activate = () => fs.writeFileSync(path.join(__dirname, 'ran'), String(Date.now()));\nexports.deactivate = () => {};\n",
  }));
}
const env = { ...process.env, NODE_ENV: "development", VSCODE_DEV: "1" };
const installed = spawnSync(process.execPath, [main, "--server-data-dir", data, "--extensions-dir", extensions, ...names.flatMap((n) => ["--install-extension", path.join(dir, n + ".vsix")])], { cwd: app, env, encoding: "utf8" });
if (!/alpha\.vsix' was successfully installed/.test(installed.stdout) || !/beta\.vsix' was successfully installed/.test(installed.stdout)) {
  console.error(installed.stdout + installed.stderr);
  console.error("FAIL: the test extensions could not be installed");
  process.exit(1);
}
const marker = (name) => path.join(extensions, `modjolt-test.${name}-1.0.0`, "ran");
const ran = (name) => fs.existsSync(marker(name));
const clear = () => names.forEach((n) => fs.rmSync(marker(n), { force: true }));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let log = "";
const start = (command, args, extra = {}) => {
  const child = spawn(command, args, { cwd: app, env: { ...env, ...extra }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
};
const server = start(process.execPath, [main, "--host", "127.0.0.1", "--port", "0", "--without-connection-token", "--accept-server-license-terms",
  "--server-data-dir", data, "--extensions-dir", extensions, "--telemetry-level", "off", ...(mode === "untrusted" ? [] : ["--disable-workspace-trust"])]);
// --no-sandbox: a browser cannot start its own sandbox inside the operating-system sandbox this check runs in
const chrome = start(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
  "--window-size=1280,800", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"]);
const end = async (code) => {
  for (const child of [chrome, server]) { try { child.kill("SIGKILL"); } catch {} }
  await sleep(1500);
  for (const d of [dir, profile, extensions]) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
  process.exit(code);
};
const fail = (message) => { console.error("FAIL: " + message); return end(1); };
const until = async (what, seconds, f) => {
  for (let i = 0; i < seconds * 4; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(250); }
  console.error(log.slice(-1500));
  await fail(what);
};

const web = await until("the VS Code server did not start", 60, async () => /Extension host agent listening on (\d+)/.exec(log)?.[1]);
const port = await until("the browser did not start", 60, async () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)?.[1]);
const page = await until("no browser page", 30, async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
const url = `http://127.0.0.1:${web}/?workspace=${encodeURIComponent("vscode-remote://127.0.0.1:" + web + workspaceFile)}`;
await send("Page.enable");
const load = async () => {
  await send("Page.navigate", { url });
  await until("the workbench did not finish loading", 90, async () => js(`!!document.querySelector(".part.activitybar") && !!document.querySelector(".part.statusbar")`));
};
/** waits until beta, which nothing turns off, has started: the extension host is up and has started what it will start */
const settled = async () => { await until("the extension host did not start the test extensions", 90, async () => ran("beta")); await sleep(4000); };
const keyboard = async (key, code, keyCode, modifiers = 0) => {
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode, modifiers });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode, modifiers });
};
/** runs a command from the command palette, by its title */
const command = async (title) => {
  await keyboard("F1", "F1", 112);
  await until("the command palette did not open", 20, async () => js(`!!document.querySelector(".quick-input-widget:not([style*='display: none']) input")`));
  await send("Input.insertText", { text: title });
  await sleep(1200);
  await keyboard("Enter", "Enter", 13);
  await sleep(1500);
};

if (mode === "enable") {
  // first, without the setting yet: turn every extension off with VS Code's own command, then reload
  writeWorkspace({});
  await load();
  await settled();
  await command("Disable All Installed Extensions");
  writeWorkspace({ "extensions.enabledInWorkspace": ["modjolt-test.alpha"] });
  clear();
  await send("Page.reload", { ignoreCache: true });
  await until("the workbench did not finish loading", 90, async () => js(`!!document.querySelector(".part.activitybar") && !!document.querySelector(".part.statusbar")`));
  await until("alpha did not start: the setting should turn it on in this workspace, with every extension disabled", 60, async () => ran("alpha"));
  console.log("ok: alpha, named in extensions.enabledInWorkspace, started");
  await sleep(6000);
  if (ran("beta")) await fail("beta started, but every extension was disabled with Disable All Installed Extensions");
  console.log("ok: beta, disabled with the rest, did not start");
  console.log("OK: extensions.enabledInWorkspace turns an extension on in the workspace when it is disabled everywhere");
  await end(0);
}

await load();
await settled();

if (mode === "stock" || mode === "untrusted") {
  if (!ran("alpha")) await fail(mode === "stock" ? "alpha did not start, with no settings" : "alpha did not start: in a workspace that is not trusted, the setting should do nothing");
  console.log(mode === "stock" ? "ok: with no settings, alpha and beta both started" : "ok: the workspace is not trusted, so its setting did not turn alpha off");
  console.log(mode === "stock" ? "OK: without the settings, extensions start as always" : "OK: a workspace that is not trusted cannot turn extensions off");
  await end(0);
}

// disable
if (ran("alpha")) await fail("alpha started, but extensions.disabledInWorkspace names it");
console.log("ok: beta started, alpha, named in extensions.disabledInWorkspace, did not");
writeWorkspace({});
await until("alpha did not start after it was taken out of extensions.disabledInWorkspace", 60, async () => ran("alpha"));
console.log("ok: taken out of the setting, alpha started without a reload");
console.log("OK: extensions.disabledInWorkspace turns an extension off in the workspace, and back on");
await end(0);
