#!/usr/bin/env node
// Official-domain, post-deploy compatibility and first-party asset smoke.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = "https://orion.wolfpackworkshop.workers.dev";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const preserved = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/assets/studio.js", "assets/studio.js"],
  ["/assets/bench.js", "assets/bench.js"],
  ["/assets/ruby-worker.js", "assets/ruby-worker.js"],
  ["/assets/studio.css", "assets/studio.css"],
  ["/data/labs.json", "data/labs.json"]
]);
for (const [route, file] of preserved) {
  const expected = await readFile(path.join(ROOT, file));
  const response = await fetch(BASE + route, {cache:"no-store"});
  assert.equal(response.status, 200, "legacy route must respond 200: " + route);
  const actual = Buffer.from(await response.arrayBuffer());
  assert.equal(hash(actual), hash(expected), "production v0.4 bytes changed: " + route);
  if(route === "/") {
    const csp=response.headers.get("content-security-policy")||"";
    assert(csp.includes("https://cdn.jsdelivr.net"), "legacy CSP must remain intact");
    assert.equal(response.headers.get("cache-control"),"public,max-age=300");
  }
}
const manifestResponse = await fetch(BASE+"/runtime/releases.v1.json");
assert.equal(manifestResponse.status,200);
assert.match(manifestResponse.headers.get("cache-control"),/no-cache/);
const manifest=await manifestResponse.json();
assert.equal(manifest.channels.current.version,"0.4.1");
assert.equal(manifest.channels.previous,null);
const loaderUrl=manifest.channels.current.loader_js.url;
const loader=await fetch(BASE+loaderUrl);
assert.equal(loader.status,200);
const loaderBytes=Buffer.from(await loader.arrayBuffer());
assert.equal(loaderBytes.length,109910);
assert.equal(hash(loaderBytes),"342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932");
assert.match(loader.headers.get("cache-control"),/31536000.*immutable/);
const wasmUrl=manifest.channels.current.wasm.url;
const headers=execFileSync("curl",["--silent","--show-error","--fail","--head",BASE+wasmUrl],{encoding:"utf8",timeout:30000});
assert.match(headers,/^content-type:\s*application\/wasm\s*$/im);
assert.match(headers,/^content-length:\s*30635497\s*$/im);
assert.match(headers,/^cache-control:\s*public,\s*max-age=31536000,\s*immutable\s*$/im);
assert.match(headers,/^etag:\s*"sha256-4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878"\s*$/im);
const compressedHeaders=execFileSync("curl",[
  "--silent","--show-error","--fail","--head",
  "--header","Accept-Encoding: br, gzip",BASE+wasmUrl
],{encoding:"utf8",timeout:30000});
const encoding=compressedHeaders.match(/^content-encoding:\s*([^\r\n]+)/im)?.[1] || "identity";
console.log("OFFICIAL_WASM_TRANSPORT_ENCODING:",encoding.trim());
const testPage=await fetch(BASE+"/runtime/acceptance/");
assert.equal(testPage.status,200);
assert.match(testPage.headers.get("content-security-policy"),/worker-src 'self' blob:/);
console.log("OFFICIAL_ORION_SMOKE_OK: 7 legacy assets byte-exact, trusted first-party runtime manifest, loader and Wasm headers.");
