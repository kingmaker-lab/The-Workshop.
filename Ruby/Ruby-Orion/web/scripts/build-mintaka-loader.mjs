#!/usr/bin/env node
// Pin one browser-compatible classic Worker containing all Ruby/WASI JS imports.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "runtime", "generated");
const entry = path.join(root, "assets", "execution-worker.js");
const source = await readFile(entry);
const sourceSha = createHash("sha256").update(source).digest("hex");
const wasmPath = path.join(root, "node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm");
const wasmBytes = await readFile(wasmPath);
const wasmSha = createHash("sha256").update(wasmBytes).digest("hex");
if (wasmSha !== "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878" ||
    wasmBytes.byteLength !== 30635497) {
  throw new Error("PINNED_WASM_PACKAGE_INTEGRITY_MISMATCH");
}


const built = await build({
  entryPoints: [entry],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["es2022"],
  write: false,
  metafile: true,
  legalComments: "eof",
  minify: false,
  sourcemap: false,
  splitting: false,
  outfile: path.join(target, "orion-execution.js")
});
if (built.errors.length !== 0 || built.outputFiles.length !== 1) {
  throw new Error("EXPECTED_ONE_BUNDLED_WORKER");
}
for (const output of Object.values(built.metafile.outputs)) {
  if ((output.imports || []).length !== 0) {
    throw new Error("EXTERNAL_IMPORTS_FORBIDDEN");
  }
}
const bytes = Buffer.from(built.outputFiles[0].contents);
const digest = createHash("sha256").update(bytes).digest("hex");
const filename = "orion-execution-0.4.1." + digest.slice(0, 20) + ".js";
if (bytes.includes(Buffer.from("cdn.jsdelivr.net"))) {
  throw new Error("CDN_IMPORT_REMAINS");
}
await mkdir(target, { recursive: true });
for (const name of await readdir(target)) {
  if (name.startsWith("orion-execution-0.4.1.") && name.endsWith(".js")) {
    await rm(path.join(target, name));
  }
}
await writeFile(path.join(target, filename), bytes);
const record = {
  schema_version: 1,
  release_status: "staging-only",
  version: "0.4.1",
  worker_js: {
    url: "/runtime/" + filename,
    size_bytes: bytes.byteLength,
    sha256: digest,
    source_sha256: sourceSha
  },
  js_package: "@ruby/wasm-wasi@2.10.1",
  bundler: "esbuild@0.25.12",
  wasm: {
    package_name: "@ruby/3.4-wasm-wasi@2.10.1",
    size_bytes: 30635497,
    sha256: "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878",
    self_hosted: false
  },
  approved: false,
  note: "Do not deploy as v0.4.1 until the Wasm is first-party hosted and browser smoke tests pass."
};
await writeFile(path.join(target, "loader-build.json"), JSON.stringify(record, null, 2) + "\n");
console.log("Mintaka loader:",filename,bytes.byteLength,digest,"no imports");
