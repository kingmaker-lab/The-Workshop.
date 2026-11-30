import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import facade from "../dist/mintaka/main.mjs";
import legacy from "../dist/mintaka/legacy.mjs";

const origin = "https://orion.wolfpackworkshop.workers.dev";
const request = (pathname, method = "GET") => new Request(origin+pathname,{method});
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const expectedHash = "342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932";

test("root serves Mintaka by default with a first-party, no-CDN CSP", async () => {
  const root=await facade.fetch(request("/"),{});
  assert.equal(root.status,200);
  const html=await root.text();
  assert.match(html,/MINTAKA PADRÃO/);
  assert.match(html,/data-testid="legacy-contingency"/);
  assert.match(html,/data-testid="playground-code"/);
  assert.match(html,/\/mintaka\/ui-adapter\.js/);
  assert.match(root.headers.get("content-security-policy"),/worker-src 'self' blob:/);
  assert.doesNotMatch(root.headers.get("content-security-policy"),/cdn\.jsdelivr/);
  const index=await facade.fetch(request("/index.html"),{});
  assert.equal(await index.text(),html,"/index.html aliases Mintaka default");
});

test("legacy contingency and explicit ?engine=v0.4.0 preserve v0.4 HTML and headers", async () => {
  const stable=await legacy.fetch(request("/"),{});
  const stableHtml=await stable.text();
  const oldResponses=[
    await facade.fetch(request("/legacy/"),{}),
    await facade.fetch(request("/?engine=v0.4.0"),{}),
    await facade.fetch(request("/index.html?engine=v0.4.0"),{})
  ];
  for(const response of oldResponses){
    assert.equal(response.status,200);
    assert.equal(await response.text(),stableHtml,"old HTML byte-exact");
    for(const h of ["content-security-policy","cache-control","content-type","x-frame-options"])
      assert.equal(response.headers.get(h),stable.headers.get(h));
  }
  assert.doesNotMatch(stableHtml,/\/mintaka\/ui-adapter\.js/);
});

test("existing v0.4 bench routes remain untouched", async () => {
  const [oldResponse,wrappedResponse] = await Promise.all([
    legacy.fetch(request("/assets/bench.js"),{}),
    facade.fetch(request("/assets/bench.js"),{})
  ]);
  assert.equal(wrappedResponse.status,200);
  assert.equal(await wrappedResponse.text(),await oldResponse.text());
  assert.equal(wrappedResponse.headers.get("content-security-policy"),
               oldResponse.headers.get("content-security-policy"));
});

test("Mintaka acceptance page isolates CSP without relaxing stable root", async () => {
  const response=await facade.fetch(request("/runtime/acceptance/"),{});
  assert.equal(response.status,200);
  assert.match(response.headers.get("content-security-policy"),/worker-src 'self' blob:/);
  assert.doesNotMatch(response.headers.get("content-security-policy"),/cdn\.jsdelivr/);
});

test("first-party JS loader has immutable headers, hash, and no JS imports", async () => {
  const response=await facade.fetch(
    request("/runtime/orion-execution-0.4.1.342f9f2773f6b8b955a5.js"),{});
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"application/javascript; charset=utf-8");
  assert.match(response.headers.get("cache-control"),/31536000, immutable/);
  const bytes=Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.byteLength,109910);
  assert.equal(sha256(bytes),expectedHash);
  assert.equal(bytes.includes(Buffer.from("cdn.jsdelivr.net")),false);
});

test("Wasm route without binding fails closed; explicit v0.4 contingency unaffected", async () => {
  const p="/runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm";
  const response=await facade.fetch(request(p),{});
  assert.equal(response.status,503);
  assert.equal(response.headers.get("cache-control"),"no-store");
  const unaffected=await facade.fetch(request("/legacy/"),{});
  assert.equal(unaffected.status,200);
});

test("historical runtime manifest stays v0.4, new manifest is separate", async () => {
  const oldManifest=await facade.fetch(request("/runtime/manifest.json"),{});
  assert.equal(oldManifest.status,200);
  assert.equal((await oldManifest.json()).studio_version,"0.4.0-pro-foundation");
  const newManifest=await facade.fetch(request("/runtime/releases.v1.json"),{});
  assert.equal(newManifest.status,200);
  assert.equal((await newManifest.json()).channels.previous,null);
});

test("Mintaka /mintaka/ remains distinct from default root with first-party CSP", async () => {
  const response=await facade.fetch(request("/mintaka/"),{});
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(response.headers.get("content-security-policy"),/worker-src 'self' blob:/);
  assert.doesNotMatch(response.headers.get("content-security-policy"),/cdn\.jsdelivr/);
  assert.match(html,/data-testid="playground-code"/);
  assert.match(html,/data-testid="playground-stdin"/);
  assert.match(html,/data-testid="run-bench-cases"/);
  assert.match(html,/data-testid="bench-summary"/);
  assert.match(html,/src="\/mintaka\/ui-adapter.js"/);
  assert.match(html,/Voltar ao Studio estável v0\.4\.0/);
  assert.doesNotMatch(html,/Não está hospedado neste domínio/);
  const root=(await (await facade.fetch(request("/"),{})).text());
  assert.match(root,/MINTAKA PADRÃO/);
  assert.doesNotMatch(root,/MINTAKA OPT-IN ·/);
});

test("Mintaka UI adapter and shared ExecutionFacade served only as opt-in resources",async()=>{
  for(const filename of ["ui-adapter.js","execution-facade.js"]){
    const res=await facade.fetch(request("/mintaka/"+filename),{});
    assert.equal(res.status,200);
    assert.match(res.headers.get("content-type"),/javascript/);
    const js=await res.text();
    assert.doesNotMatch(js,/cdn\.jsdelivr/);
    assert(js.length>100);
  }
  const missing=await facade.fetch(request("/mintaka/does-not-exist.js"),{});
  assert.equal(missing.status,404);
});
