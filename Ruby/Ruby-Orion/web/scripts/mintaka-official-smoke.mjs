#!/usr/bin/env node
// Official-domain, post-deploy compatibility and first-party asset smoke.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = process.env.ORION_SMOKE_ORIGIN?.replace(/\/+$/, "") || "https://orion.wolfpackworkshop.workers.dev";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
// Seven historical surfaces are preserved. The old root now lives at
// /legacy/ and is also available via the explicit query override.
const preserved = new Map([
  ["/legacy/", "index.html"],
  ["/?engine=v0.4.0", "index.html"],
  ["/assets/studio.js", "assets/studio.js"],
  ["/assets/bench.js", "assets/bench.js"],
  ["/assets/ruby-worker.js", "assets/ruby-worker.js"],
  ["/assets/studio.css", "assets/studio.css"],
  ["/data/labs.json", "data/labs.json"]
]);
for (const [route,file] of preserved) {
  const expected = await readFile(path.join(ROOT, file));
  const response = await fetch(BASE+route,{cache:"no-store"});
  assert.equal(response.status,200,"preserved legacy route "+route);
  assert.equal(hash(Buffer.from(await response.arrayBuffer())),hash(expected),
    "v0.4 bytes must be preserved: "+route);
  if(file==="index.html"){
    assert.match(response.headers.get("content-security-policy")||"",/cdn\.jsdelivr\.net/);
    assert.equal(response.headers.get("cache-control"),"public,max-age=300");
  }
}
const promoted=await fetch(BASE+"/",{cache:"no-store"});
assert.equal(promoted.status,200);
const promotedHtml=await promoted.text();
assert.match(promotedHtml,/MINTAKA PADRÃO/);
assert.match(promotedHtml,/data-testid="legacy-contingency"/);
assert.match(promotedHtml,/data-testid="playground-run"/);
assert.match(promotedHtml,/\/mintaka\/ui-adapter\.js/);
const newCsp=promoted.headers.get("content-security-policy")||"";
assert.match(newCsp,/worker-src 'self' blob:/);
assert.doesNotMatch(newCsp,/cdn\.jsdelivr\.net/);
const optin=await fetch(BASE+"/mintaka/");
assert.equal(optin.status,200);
assert.match(await optin.text(),/MINTAKA OPT-IN/);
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
console.log("OFFICIAL_ORION_SMOKE_OK: Mintaka at root, 7 preserved legacy surfaces, 0-CDN CSP, verified first-party manifest, loader and Wasm headers.");
