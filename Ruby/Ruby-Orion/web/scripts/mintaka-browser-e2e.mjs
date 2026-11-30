#!/usr/bin/env node
// Mintaka / real browser acceptance harness; the browser makes ZERO CDN requests.
// All network assets are served from an isolated local HTTP origin in CI.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";

const root = path.resolve(import.meta.dirname, "..");
const metadata = JSON.parse(await readFile(path.join(root, "runtime/generated/loader-build.json"), "utf8"));
const loader = await readFile(path.join(root, "runtime/generated", path.basename(metadata.worker_js.url)));
const wasm = await readFile(path.join(root, "node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm"));
const coordinator = await readFile(path.join(root, "assets/runtime-coordinator.js"));
const labs = await readFile(path.join(root, "data/labs.json"));
const fixtures = {};
for (const number of ["004", "005", "006", "007", "008"]) {
  fixtures["/test/reference/" + number + ".rb"] =
    await readFile(path.join(root, "test/reference", number + ".rb"));
}
const referenceSolutions = Object.fromEntries(Object.entries(fixtures).map(([file, bytes]) =>
  [path.basename(file, ".rb"), bytes.toString("utf8")]));
const remoteOrigin = process.env.ORION_ACCEPTANCE_ORIGIN?.replace(/\/+$/, "") || "";
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
assert.equal(sha256(loader), metadata.worker_js.sha256, "worker hash must match pin");
assert.equal(sha256(wasm), metadata.wasm.sha256, "Wasm hash must match pin");
assert.equal(wasm.byteLength, metadata.wasm.size_bytes, "Wasm size must match pin");

const wasmUrl = "/runtime/ruby-3.4-0.4.1.wasm";
const release = {
  schema_version: 1,
  generated_at: "2026-11-30T12:00:00Z",
  policy: { require_pinned_hash: true, quarantine_scope: "session", max_transient_retries: 1 },
  channels: {
    current: {
      version: "0.4.1",
      ruby_version: "3.4",
      approved: true, // Test-only manifest; production release is NOT approved.
      wasm: { url: wasmUrl, size_bytes: wasm.byteLength, sha256: sha256(wasm) },
      loader_js: {
        url: metadata.worker_js.url,
        size_bytes: loader.byteLength,
        sha256: sha256(loader)
      }
    },
    previous: null
  }
};
const harnessJs = String.raw`import { OrionRuntimeCoordinator, verifiedBlobWorkerFactory } from "/assets/runtime-coordinator.js";
window.__mintakaCompiles = 0;
window.newOrion = (overrides = {}) => new OrionRuntimeCoordinator({
  workerFactory: verifiedBlobWorkerFactory,
  compileImpl: async bytes => { window.__mintakaCompiles++; return WebAssembly.compile(bytes); },
  initTimeoutMs: 15000,
  executionTimeoutMs: 9000,
  downloadTimeoutMs: 60000,
  ...overrides
});
document.querySelector("#ready").textContent = "READY";
`;
const html = "<!doctype html><html><head><meta charset='utf-8'><title>Mintaka Browser CI</title></head>" +
  "<body><p id='ready'>LOADING</p><script type='module' src='/harness.js'></script></body></html>";

const resources = {
  "/": [Buffer.from(html), "text/html; charset=utf-8"],
  "/harness.js": [Buffer.from(harnessJs), "application/javascript; charset=utf-8"],
  "/assets/runtime-coordinator.js": [coordinator, "application/javascript; charset=utf-8"],
  "/data/labs.json": [labs, "application/json; charset=utf-8"],
  "/runtime/releases.v1.json": [Buffer.from(JSON.stringify(release)), "application/json; charset=utf-8"],
  [wasmUrl]: [wasm, "application/wasm"],
  [metadata.worker_js.url]: [loader, "application/javascript; charset=utf-8"]
};
for (const [uri, bytes] of Object.entries(fixtures)) {
  resources[uri] = [bytes, "text/plain; charset=utf-8"];
}
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; " +
  "connect-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'";
const server = createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  res.setHeader("Content-Security-Policy", csp);
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }).end();return;
  }
  const resource = Object.hasOwn(resources, pathname) ? resources[pathname] : null;
  if (!resource) {res.writeHead(404).end();return;}
  res.setHeader("Content-Type", resource[1]);
  res.setHeader("Content-Length", resource[0].length);
  res.setHeader("Cache-Control", pathname === "/runtime/releases.v1.json"
    ? "no-cache" : "public, max-age=31536000, immutable");
  res.writeHead(200);
  res.end(req.method === "HEAD" ? undefined : resource[0]);
});
if (!remoteOrigin) await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = remoteOrigin || ("http://127.0.0.1:" + server.address().port);

let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage();
  page.setDefaultTimeout(120000);
  const network = [], errors = [];
  page.on("request", req => network.push(req.url()));
  page.on("pageerror", error => errors.push(String(error)));
  const opened = await page.goto(remoteOrigin ? origin + "/runtime/acceptance/" : origin,
    { waitUntil: "domcontentloaded" });
  assert.equal(opened.status(), 200, "first-party acceptance page");
  await page.waitForFunction(() => typeof window.newOrion === "function");

  const results = await page.evaluate(async referenceSolutions => {
    const normal = value => String(value || "").replace(/\r\n/g, "\n");
    const main = window.newOrion();
    const runtime = await main.resolve();
    if (runtime.channel !== "current") throw Error("CURRENT_NOT_APPROVED");
    const hello = await main.execute({ source: 'puts "Mintaka " + RUBY_VERSION' });
    if (hello.status !== "ok" || !hello.stdout.startsWith("Mintaka 3.4.")) {
      throw Error("RUBY_RUNTIME_BOOT_FAILED:" + JSON.stringify(hello));
    }
    // State introduced by one case may not leak to the next.
    const first = await main.execute({ source: "class OrionLocalLeak; end; puts defined?(OrionLocalLeak)" });
    const second = await main.execute({ source: 'puts defined?(OrionLocalLeak) || "clean"' });
    if (first.stdout.trim() !== "constant" || second.stdout !== "clean\n")
      throw Error("RUBY_VM_ISOLATION_FAILURE");

    const data = await (await fetch("/data/labs.json")).json();
    let passedCases = 0, passedLabs = 0, starterLabs = 0;
    for (const lab of data.labs) {
      const source = Array.isArray(lab.tests)
        ? referenceSolutions[lab.id]
        : lab.code;
      const cases = Array.isArray(lab.tests)
        ? lab.tests : [{ name: "starter", input: "", expected: lab.expected }];
      for (const inputCase of cases) {
        const output = await main.execute({ source, stdin: inputCase.input || "" });
        if (output.status !== "ok" || normal(output.stdout) !== normal(inputCase.expected)) {
          throw Error("LAB_FAIL_" + lab.id + "_" + inputCase.name +
            ":" + JSON.stringify(output).slice(0, 420));
        }
        passedCases++;
      }
      if (!Array.isArray(lab.tests)) starterLabs++;
      passedLabs++;
    }

    const beforeTimeoutCompiles = window.__mintakaCompiles;
    const timedOut = await main.execute({ source: "loop do; end", timeoutMs: 9000 });
    if (timedOut.status !== "timeout" || timedOut.faultCode !== "EXEC_TIMEOUT")
      throw Error("REAL_RUBY_WATCHDOG_FAILED");
    const restored = await main.execute({ source: 'puts "recovered"' });
    if (restored.stdout !== "recovered\n" || restored.status !== "ok")
      throw Error("TIMEOUT_RECOVERY_FAILED");
    if (window.__mintakaCompiles !== beforeTimeoutCompiles || beforeTimeoutCompiles !== 1)
      throw Error("UNNECESSARY_WASM_RECOMPILATION");

    // Same-size corruption tests prove SHA-256 is checked before compilation.
    async function corruptTest(match) {
      const bad = window.newOrion({
        fetchImpl: async (url, options) => {
          const response = await fetch(url, options);
          if (!url.endsWith(match)) return response;
          const bytes = new Uint8Array(await response.arrayBuffer());
          bytes[bytes.byteLength - 1] ^= 1;
          return new Response(bytes, { status: 200,
            headers: { "Content-Length": String(bytes.byteLength) } });
        }
      });
      const before = window.__mintakaCompiles;
      let refused = false;
      try { await bad.resolve(); }
      catch (error) { refused = String(error).includes("NO_TRUSTED_RUNTIME_AVAILABLE"); }
      if (!refused || bad.quarantine.size !== 1 || before !== window.__mintakaCompiles)
        throw Error("TAMPER_MUST_FAIL_CLOSED_" + match);
      return [...bad.quarantine].length;
    }
    const wasmQuarantine = await corruptTest(".wasm");
    const loaderQuarantine = await corruptTest(".js");

    return {
      ruby: hello.stdout.trim(),
      smoke: true,
      workerIsolation: true,
      passedLabs, passedCases, starterLabs,
      suiteCases: passedCases - starterLabs,
      timeoutStatus: timedOut.status,
      recovered: restored.stdout.trim(),
      compiledModules: beforeTimeoutCompiles,
      quarantines: { wasm: wasmQuarantine, loader: loaderQuarantine }
    };
  }, referenceSolutions);
  if (remoteOrigin) {
    const manifest = await page.request.get(origin + "/runtime/releases.v1.json");
    assert.equal(manifest.status(), 200);
    assert.match(manifest.headers()["cache-control"] || "", /no-cache/);
    const response = await page.request.head(origin + "/runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm");
    assert.equal(response.status(), 200);
    assert.equal(response.headers()["content-type"], "application/wasm");
    // Playwright's APIResponse HEAD abstraction may omit Content-Length even
    // while the actual HTTP/2 response includes it. Inspect the wire headers
    // with curl, independently of browser decompression/streaming behavior.
    const wireHeaders = execFileSync("curl", [
      "--silent", "--show-error", "--fail", "--head",
      origin + "/runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm"
    ], { encoding: "utf8", timeout: 30000 });
    assert.match(wireHeaders, /^content-length:\\s*30635497\\s*$/im);
    assert.match(response.headers()["cache-control"] || "", /31536000.*immutable/);
    const etag = response.headers()["etag"] || "";
    assert(etag.includes("4b814fc9d13505ea"), "strong immutable ETag expected");
    console.log("Cloudflare first-party runtime headers: verified");
  }
  assert.equal(results.passedLabs, 8, "all 8 labs");
  assert.equal(results.suiteCases, 22, "all 22 intermediate cases");
  assert.equal(results.timeoutStatus, "timeout");
  assert.equal(results.compiledModules, 1);
  assert.deepEqual(errors, [], "no JavaScript page errors");
  assert(network.length > 0, "browser made same-origin requests");
  assert(network.every(url => new URL(url).origin === origin),
    "no browser runtime request to CDN or remote source");
  console.log("Mintaka Chromium real CRuby acceptance:", JSON.stringify(results));
  console.log("Network check:", network.length, "first-party requests, 0 external");
} finally {
  if (browser) await browser.close();
  if (server.listening) await new Promise(resolve => server.close(resolve));
}
