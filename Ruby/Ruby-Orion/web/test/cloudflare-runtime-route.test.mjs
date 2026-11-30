import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  handleRuntimeRoute, RELEASE_MANIFEST,
  WASM_URL, WASM_SIZE, WASM_SHA256, LOADER_SHA256, LOADER_SIZE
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
  const pending = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_KV:kv});
  assert.equal(pending.status, 503);
  assert(kv.reads.every(x => x.key === statusKey));
});

test("HEAD validates status and advertises strong ETag without loading shards", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus()});
  const response = await handleRuntimeRoute(req(WASM_URL,"HEAD"), {RUNTIME_KV:kv});
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/wasm");
  assert.equal(response.headers.get("content-length"), String(WASM_SIZE));
  assert.match(response.headers.get("cache-control"), /31536000.*immutable/);
  assert.equal(response.headers.get("etag"), '"sha256-' + WASM_SHA256 + '"');
  assert.equal(kv.reads.length, 1);
});

test("wrong shard sizes return 503 instead of corrupting the Wasm response", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus(),[part0]:new ArrayBuffer(3),[part1]:new ArrayBuffer(3)});
  const response = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_KV:kv});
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
  const response = await handleRuntimeRoute(req(WASM_URL), {RUNTIME_KV:kv});
  assert.equal(response.status, 200);
  const reconstructed = Buffer.from(await response.arrayBuffer());
  assert.equal(reconstructed.byteLength, WASM_SIZE);
  assert.equal(createHash("sha256").update(reconstructed).digest("hex"), WASM_SHA256);
  assert.equal(kv.reads.length, 3);
});

test("rejects unsupported ranges and unexpected HTTP methods", async () => {
  const kv = makeKV({[statusKey]:verifiedStatus()});
  const range = await handleRuntimeRoute(req(WASM_URL,"GET",{Range:"bytes=0-30"}), {RUNTIME_KV:kv});
  assert.equal(range.status, 416);
  const post = await handleRuntimeRoute(req(WASM_URL,"POST"), {RUNTIME_KV:kv});
  assert.equal(post.status, 405);
});
