#!/usr/bin/env node
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "runtime", "generated");
const info = JSON.parse(await readFile(path.join(target, "loader-build.json"), "utf8"));
assert.equal(info.approved, false);
assert.equal(info.wasm.self_hosted, false);
const item = info.worker_js;
assert.match(item.url, /^\/runtime\/orion-execution-0\.4\.1\.[a-f0-9]{20}\.js$/);
assert.equal(item.sha256.slice(0, 20), item.url.match(/\.([a-f0-9]{20})\.js$/)[1]);
const bytes = await readFile(path.join(target, path.basename(item.url)));
assert.equal(bytes.byteLength, item.size_bytes);
assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
const source = await readFile(path.join(root, "assets", "execution-worker.js"));
assert.equal(createHash("sha256").update(source).digest("hex"), item.source_sha256);
assert.equal(bytes.includes(Buffer.from("cdn.jsdelivr.net")), false);
console.log("First-party Worker JS hash verified:",item.sha256,bytes.length);
