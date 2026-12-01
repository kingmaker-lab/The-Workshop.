import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  handleRuntimeRoute, RELEASE_MANIFEST,
  WASM_URL, WASM_SIZE, WASM_SHA256, LOADER_SHA256, LOADER_SIZE, R2_OBJECT_KEY
} from "../runtime/cloudflare/runtime-route.mjs";

const root = path.resolve(import.meta.dirname, "..");
const PREFIX = "orion/v041/ruby-3.4/" + WASM_SHA256;
const PART_BYTES = 16 * 1024 * 1024;
const URL = "https://orion-mintaka-firstparty-preview.wolfpackworkshop.workers.dev";

function makeKV(entries = {}) {
  let reads = [];
  return {
    reads,
    async get(key, kind) {
      reads.push({ key, kind });
      return entries[key] ?? null;
    }
  };
}
function req(pathname, method = "GET", headers) {
  return new Request(URL + pathname, { method, headers });
}
const statusKey = PREFIX + "/status";
const part0 = PREFIX + "/part-0";
const part1 = PREFIX + "/part-1";
function verifiedStatus() {
  return {state:"verified",sha256:WASM_SHA256,bytes:WASM_SIZE};
}

test("release manifest is pinned, same-origin and has no fictional previous", async () => {
  assert.equal(RELEASE_MANIFEST.channels.previous, null);
  const current = RELEASE_MANIFEST.channels.current;
  assert.equal(current.wasm.url, WASM_URL);
  assert.equal(current.wasm.size_bytes, WASM_SIZE);
  assert.equal(current.wasm.sha256, WASM_SHA256);
  assert.equal(current.loader_js.sha256, LOADER_SHA256);
  assert.equal(current.loader_js.size_bytes, LOADER_SIZE);
  const response = await handleRuntimeRoute(req("/runtime/releases.v1.json"), {});
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-cache/);
  assert.equal((await response.json()).channels.previous, null);
});

test("no KV binding or unready import fails closed with 503 and no-store", async () => {
  const noBinding = await handleRuntimeRoute(req(WASM_URL), {});
  assert.equal(noBinding.status, 503);
  assert.equal(noBinding.headers.get("cache-control"), "no-store");
  const kv = makeKV();
  const pending = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(pending.status, 503);
  assert(kv.reads.every(x => x.key === statusKey));
});

test("KV HEAD verifies both shard sizes and advertises immutable headers", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus(),[part0]:new ArrayBuffer(PART_BYTES),[part1]:new ArrayBuffer(WASM_SIZE-PART_BYTES)});
  const response = await handleRuntimeRoute(req(WASM_URL,"HEAD"), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/wasm");
  assert.equal(response.headers.get("content-length"), String(WASM_SIZE));
  assert.match(response.headers.get("cache-control"), /31536000.*immutable/);
  assert.equal(response.headers.get("etag"), '"sha256-' + WASM_SHA256 + '"');
  assert.equal(kv.reads.length, 3);
  assert.equal(await response.text(), "");
});

test("wrong shard sizes return 503 instead of corrupting the Wasm response", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus(),[part0]:new ArrayBuffer(3),[part1]:new ArrayBuffer(3)});
  const response = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("byte stream concatenates both KV shards into exact 30,635,497-byte Ruby/Wasm", async () => {
  const bytes = await readFile(path.join(root, "node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm"));
  assert.equal(bytes.byteLength, WASM_SIZE);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), WASM_SHA256);
  const asBuffer = view => view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength);
  const kv = makeKV({
    [statusKey]:verifiedStatus(),
    [part0]:asBuffer(bytes.subarray(0, PART_BYTES)),
    [part1]:asBuffer(bytes.subarray(PART_BYTES))
  });
  const response = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(response.status, 200);
  const reconstructed = Buffer.from(await response.arrayBuffer());
  assert.equal(reconstructed.byteLength, WASM_SIZE);
  assert.equal(createHash("sha256").update(reconstructed).digest("hex"), WASM_SHA256);
  assert.equal(kv.reads.length, 3);
});

test("rejects unsupported ranges and unexpected HTTP methods", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus()});
  const range = await handleRuntimeRoute(req(WASM_URL,"GET",{Range:"bytes=0-30"}), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(range.status, 416);
  const post = await handleRuntimeRoute(req(WASM_URL,"POST"), {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv});
  assert.equal(post.status, 405);
});

function r2Object(bytes, size = bytes.byteLength) {
  return {size,httpMetadata:{contentType:"application/wasm"},
    async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength); }};
}
function makeR2(object) {
  const reads=[];
  return {reads,async head(key){reads.push(["head",key]);return object;},
    async get(key){reads.push(["get",key]);return object;}};
}
const check503 = async (response, method = "GET") => {
  assert.equal(response.status,503);
  assert.equal(response.headers.get("cache-control"),"no-store");
  if(method==="HEAD") assert.equal(await response.text(),"");
};
const fail = () => {throw Error("private storage exception");};
const reject = async () => {throw Error("private storage exception");};

test("explicit source required, missing bindings fail closed without storage reads", async()=>{
  const kv=makeKV(), r2=makeR2(null);
  for(const source of [undefined,"","unknown","R2"," kv "]) {
    await check503(await handleRuntimeRoute(req(WASM_URL),{RUNTIME_ARTIFACT_SOURCE:source,RUNTIME_KV:kv,RUNTIME_R2:r2}));
  }
  for(const source of ["kv","r2"]) await check503(await handleRuntimeRoute(req(WASM_URL),{RUNTIME_ARTIFACT_SOURCE:source}));
  assert.equal(kv.reads.length,0);assert.equal(r2.reads.length,0);
});

test("Range GET and HEAD are rejected before any storage access",async()=>{
  const kv=makeKV(),r2=makeR2(null);
  for(const source of ["kv","r2"]) for(const method of ["GET","HEAD"]) {
    const response=await handleRuntimeRoute(req(WASM_URL,method,{Range:"bytes=0-1023"}),
      {RUNTIME_ARTIFACT_SOURCE:source,RUNTIME_KV:kv,RUNTIME_R2:r2});
    assert.equal(response.status,416);
    assert.equal(response.headers.get("cache-control"),"no-store");
    if(method==="HEAD") assert.equal(await response.text(),"");
  }
  assert.equal(kv.reads.length,0);assert.equal(r2.reads.length,0);
});

test("R2 HEAD validates metadata and GET returns real pinned Wasm, no KV or external fetch",async()=>{
  const bytes=await readFile(path.join(root,"node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm"));
  const r2=makeR2(r2Object(bytes)),kv=makeKV();
  const env={RUNTIME_ARTIFACT_SOURCE:"r2",RUNTIME_R2:r2,RUNTIME_KV:kv};
  const originalFetch=globalThis.fetch;
  let external=0;
  globalThis.fetch=()=>{external++;throw Error("unexpected network");};
  try {
    for(const method of ["HEAD","GET"]) {
      const response=await handleRuntimeRoute(req(WASM_URL,method),env);
      assert.equal(response.status,200);
      assert.equal(response.headers.get("content-type"),"application/wasm");
      assert.equal(response.headers.get("content-length"),String(WASM_SIZE));
      assert.equal(response.headers.get("cache-control"),"public, max-age=31536000, immutable");
      assert.equal(response.headers.get("etag"),'"sha256-'+WASM_SHA256+'"');
      if(method==="HEAD") assert.equal(await response.text(),"");
      else {
        const data=Buffer.from(await response.arrayBuffer());
        assert.equal(data.length,WASM_SIZE);
        assert.equal(createHash("sha256").update(data).digest("hex"),WASM_SHA256);
      }
    }
    assert.deepEqual(r2.reads,[["head",R2_OBJECT_KEY],["get",R2_OBJECT_KEY]]);
    assert.equal(kv.reads.length,0);assert.equal(external,0);
  } finally {globalThis.fetch=originalFetch;}
});

test("R2 missing, wrong metadata, synchronous and asynchronous failures never fall back",async()=>{
  const kv=makeKV({[statusKey]:verifiedStatus()});
  for(const r2 of [makeR2(null),makeR2({size:1,httpMetadata:{contentType:"application/wasm"}}),
    makeR2({size:WASM_SIZE,httpMetadata:{contentType:"text/plain"}}),
    {head:fail,get:fail},{head:reject,get:reject}]) {
    for(const method of ["HEAD","GET"]) {
      await check503(await handleRuntimeRoute(req(WASM_URL,method),
        {RUNTIME_ARTIFACT_SOURCE:"r2",RUNTIME_R2:r2,RUNTIME_KV:kv}),method);
    }
  }
  assert.equal(kv.reads.length,0);
});

test("KV HEAD missing or wrong shard and binding failures do not read R2",async()=>{
  const r2=makeR2(null);
  for(const kv of [makeKV({[statusKey]:verifiedStatus()}),
    makeKV({[statusKey]:verifiedStatus(),[part0]:new ArrayBuffer(1),[part1]:new ArrayBuffer(1)}),
    {get:fail},{get:reject},
    {get(key){if(key===statusKey)return verifiedStatus();return reject();}}]) {
    for(const method of ["HEAD","GET"])
      await check503(await handleRuntimeRoute(req(WASM_URL,method),
        {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv,RUNTIME_R2:r2}),method);
  }
  assert.equal(r2.reads.length,0);
});

test("R2 and KV GET reject same-size corrupt data before returning 200",async()=>{
  const bytes=await readFile(path.join(root,"node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm"));
  bytes[bytes.length-1]^=1;
  const asBuffer=view=>view.buffer.slice(view.byteOffset,view.byteOffset+view.byteLength);
  const kv=makeKV({[statusKey]:verifiedStatus(),[part0]:asBuffer(bytes.subarray(0,PART_BYTES)),
    [part1]:asBuffer(bytes.subarray(PART_BYTES))});
  const r2=makeR2(r2Object(bytes));
  for(const source of ["kv","r2"]) {
    const response=await handleRuntimeRoute(req(WASM_URL),
      {RUNTIME_ARTIFACT_SOURCE:source,RUNTIME_KV:kv,RUNTIME_R2:r2});
    await check503(response);
    assert.equal((await response.json()).reason,"ARTIFACT_SHA256_MISMATCH");
  }
});

test("R2 body read failure and truncated body reject with 503 no-store",async()=>{
  for(const obj of [r2Object(new Uint8Array(1),WASM_SIZE),
    {size:WASM_SIZE,httpMetadata:{contentType:"application/wasm"},arrayBuffer:reject}])
    await check503(await handleRuntimeRoute(req(WASM_URL),{RUNTIME_ARTIFACT_SOURCE:"r2",RUNTIME_R2:makeR2(obj)}));
});
