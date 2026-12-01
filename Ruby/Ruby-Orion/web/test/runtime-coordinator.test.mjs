import test from "node:test";
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import {
  OrionRuntimeCoordinator, PROTOCOL_VERSION, EXEC_STATE,
  TRUSTED_RELEASES
} from "../assets/runtime-coordinator.js";

globalThis.crypto ||= webcrypto;

const WASM = Uint8Array.from([0, 97, 115, 109, 1, 0, 0, 0]);
const WASM_OTHER = Uint8Array.from([1, 97, 115, 109, 1, 0, 0, 0]);
const LOADER = new TextEncoder().encode("/* first-party test fixture */\nexport const x = 1;\n");

const digest = buffer => createHash("sha256").update(buffer).digest("hex");
const wasmHash = digest(WASM);
const loaderHash = digest(LOADER);

function makeRelease(version, wasm = WASM, loader = LOADER) {
  const h = digest(wasm), j = digest(loader);
  return {
    channel: {
      version, ruby_version: "3.4", approved: true,
      wasm: { url: "/runtime/ruby-" + version + "." + h.slice(0, 12) + ".wasm",
        size_bytes: wasm.byteLength, sha256: h },
      loader_js: { url: "/runtime/loader-" + version + "." + j.slice(0, 12) + ".js",
        size_bytes: loader.byteLength, sha256: j }
    },
    pin: { rubyVersion: "3.4", wasmSha256: h, wasmSizeBytes: wasm.byteLength,
      loaderSha256: j, loaderSizeBytes: loader.byteLength },
    wasm, loader
  };
}

const CURRENT = makeRelease("fixture-1");
const PREVIOUS = makeRelease("fixture-0");
const MANIFEST_PATH = "/runtime/releases.v1.json";

function manifest(current = CURRENT, previous = null) {
  return {
    schema_version: 1, generated_at: "2026-11-30T12:00:00Z",
    policy: { require_pinned_hash: true, quarantine_scope: "session", max_transient_retries: 1 },
    channels: { current: current.channel, previous: previous?.channel || null }
  };
}

class FakeWorker {
  constructor(purpose, options, registered) {
    this.purpose = purpose;
    this.options = options;
    this.registered = registered;
    this.terminated = false;
    this.sent = [];
    this.onmessage = null; this.onerror = null; this.onmessageerror = null;
    registered.push(this);
  }
  emit(data) {
    if (!this.terminated && this.onmessage) this.onmessage({ data });
  }
  postMessage(data) {
    assert.equal(data.protocol, PROTOCOL_VERSION);
    this.sent.push(data);
    if (data.type === "INIT") {
      assert(data.module instanceof WebAssembly.Module);
      const event = { protocol: PROTOCOL_VERSION, requestId: data.requestId };
      queueMicrotask(() => {
        if (this.purpose === "smoke") {
          this.emit({ ...event, type: "SMOKE_OK",
            rubyVersion: this.options.wrongRuby ? "0.0" : (this.options.fullRubyVersion ? "3.4.7" : "3.4") });
        } else {
          this.emit({ ...event, type: "READY",
            rubyVersion: this.options.wrongRuby ? "0.0" : (this.options.fullRubyVersion ? "3.4.7" : "3.4"), state: "initialized" });
        }
      });
    }
    if (data.type === "RUN") {
      if (this.options.hangNext?.()) return;
      const result = { protocol: PROTOCOL_VERSION, requestId: data.requestId,
        type: "RESULT", status: "ok", stdout: "ORION_OK\n",
        stderr: "", truncated: false };
      queueMicrotask(() => {
        if (this.options.wrongId) this.emit({ ...result, requestId: "wrong-request-id" });
        this.emit(result);
        if (this.options.duplicate) this.emit(result);
      });
    }
  }
  terminate() { this.terminated = true; }
}

function setup({
  current = CURRENT, previous = null, trusted,
  override = {}, wrongRuby = false, wrongId = false,
  hangNext, duplicate = false, fullRubyVersion = false, initTimeoutMs = 300,
  executionTimeoutMs = 100, fetchFailure
} = {}) {
  const releaseManifest = manifest(current, previous);
  const assets = new Map([
    [CURRENT.channel.wasm.url, CURRENT.wasm],
    [CURRENT.channel.loader_js.url, CURRENT.loader],
    [PREVIOUS.channel.wasm.url, PREVIOUS.wasm],
    [PREVIOUS.channel.loader_js.url, PREVIOUS.loader]
  ]);
  for (const [key, val] of Object.entries(override)) assets.set(key, val);
  const calls = [];
  const workers = [];
  let compiles = 0;
  const factory = ({ purpose }) => new FakeWorker(purpose,
    { wrongRuby, wrongId, hangNext, duplicate, fullRubyVersion }, workers);
  const fetchImpl = async (url) => {
    calls.push(url);
    if (fetchFailure) {
      const response = fetchFailure(url, calls.filter(x => x === url).length);
      if (response) return response;
    }
    if (url === MANIFEST_PATH)
      return new Response(JSON.stringify(releaseManifest), { status: 200 });
    if (!assets.has(url)) return new Response("missing", { status: 404 });
    const bytes = assets.get(url);
    return new Response(bytes, { status: 200,
      headers: { "content-length": String(bytes.byteLength) } });
  };
  const coordinator = new OrionRuntimeCoordinator({
    workerFactory: factory, fetchImpl,
    trustedReleases: trusted || {
      [CURRENT.channel.version]: CURRENT.pin,
      [PREVIOUS.channel.version]: PREVIOUS.pin
    },
    compileImpl: async bytes => { compiles++; return WebAssembly.compile(bytes); },
    initTimeoutMs, executionTimeoutMs, downloadTimeoutMs: 500
  });
  return { coordinator, workers, calls, assets, getCompiles: () => compiles };
}

test("TRUSTED_RELEASES fails closed for unavailable first-party loader pin", () => {
  assert.equal(TRUSTED_RELEASES["0.4.0"].wasmSizeBytes, 30635497);
  assert.equal(TRUSTED_RELEASES["0.4.0"].loaderSha256, null);
});

test("smoke Worker terminates, execution uses same requestId for INIT/RUN and clean VM", async () => {
  const { coordinator, workers, getCompiles } = setup();
  const first = await coordinator.execute({ source: 'puts "hi"' });
  assert.equal(first.status, "ok");
  assert.equal(first.stdout, "ORION_OK\n");
  assert.equal(workers.length, 2);
  assert.equal(workers[0].purpose, "smoke");
  assert.equal(workers[1].purpose, "execution");
  assert(workers.every(x => x.terminated));
  const sent = workers[1].sent;
  assert.deepEqual(sent.map(x => x.type), ["INIT", "RUN"]);
  assert.equal(sent[0].requestId, sent[1].requestId);
  const op = coordinator.getOperation(first.requestId);
  assert.deepEqual(op.history.map(x => x.state), [
    EXEC_STATE.CREATED, EXEC_STATE.INITIALIZING, EXEC_STATE.READY,
    EXEC_STATE.RUNNING, EXEC_STATE.COMPLETED, EXEC_STATE.TERMINATED
  ]);
  assert.equal(getCompiles(), 1);
  await coordinator.execute({ source: "puts 1" });
  assert.equal(getCompiles(), 1, "second execution must reuse approved compiled module");
  assert.equal(workers.length, 3, "new disposable execution worker per run");
});

test("timeout terminates execution; next run recovers without recompilation or lost quarantine", async () => {
  let firstRun = true;
  const { coordinator, workers, getCompiles } = setup({
    executionTimeoutMs: 24,
    hangNext: () => { if (firstRun) { firstRun = false; return true; } return false; }
  });
  const timedOut = await coordinator.execute({ source: "loop do; end" });
  assert.equal(timedOut.status, "timeout");
  assert.equal(timedOut.faultCode, "EXEC_TIMEOUT");
  const timeoutOp = coordinator.getOperation(timedOut.requestId);
  assert.deepEqual(timeoutOp.history.slice(-2).map(x => x.state),
    [EXEC_STATE.TIMED_OUT, EXEC_STATE.TERMINATED]);
  assert(workers.at(-1).terminated);
  const next = await coordinator.execute({ source: "puts 123" });
  assert.equal(next.status, "ok");
  assert.equal(coordinator.quarantine.size, 0);
  assert.equal(getCompiles(), 1);
});

test("real CRuby minor version 3.4.x accepted for pinned major.minor 3.4", async () => {
  const { coordinator } = setup({ fullRubyVersion: true });
  const runtime = await coordinator.resolve();
  assert.equal(runtime.release.rubyVersion, "3.4");
  const result = await coordinator.execute({ source: "puts 1" });
  assert.equal(result.status, "ok");
  assert.equal(coordinator.quarantine.size, 0);
});

test("mismatched requestId and duplicate RESULT cannot corrupt completed operation", async () => {
  const { coordinator, workers } = setup({ wrongId: true, duplicate: true });
  const result = await coordinator.execute({ source: "puts 1" });
  assert.equal(result.status, "ok");
  const exec = workers.at(-1);
  assert(exec.terminated);
  assert.equal(coordinator.getOperation(result.requestId).history.filter(
    x => x.state === EXEC_STATE.COMPLETED).length, 1);
});

test("hash mismatch of same-size wasm quarantines current and falls back to genuinely pinned previous", async () => {
  const altered = WASM_OTHER;
  const { coordinator, getCompiles } = setup({
    previous: PREVIOUS, override: { [CURRENT.channel.wasm.url]: altered }
  });
  const runtime = await coordinator.resolve();
  assert.equal(runtime.channel, "previous");
  assert.equal(runtime.fallbackUsed, true);
  assert.equal(coordinator.quarantine.size, 1);
  assert.equal(getCompiles(), 1, "altered wasm must not reach compile");
  const before = [...coordinator.quarantine][0];
  assert(before.includes("fixture-1"));
  assert(coordinator.getDiagnostics().some(d => d.code === "INTEGRITY_MISMATCH_QUARANTINED"));
});

test("untrusted release fails before downloading artifacts", async () => {
  const { coordinator, calls } = setup({
    trusted: { "fixture-1": { ...CURRENT.pin, loaderSha256: null } }
  });
  await assert.rejects(coordinator.resolve(), /NO_TRUSTED_RUNTIME_AVAILABLE/);
  assert.deepEqual(calls, [MANIFEST_PATH]);
});

test("smoke rejection quarantines approved hash and aborts without user execution", async () => {
  const { coordinator, workers } = setup({ wrongRuby: true });
  await assert.rejects(coordinator.resolve(), /NO_TRUSTED_RUNTIME_AVAILABLE/);
  assert.equal(coordinator.quarantine.size, 1);
  assert.equal(workers.length, 1);
  assert(workers[0].terminated);
});

test("404 is not automatically retried", async () => {
  const { coordinator, calls } = setup({ fetchFailure: url => {
    if (url === CURRENT.channel.wasm.url) return new Response("not found", { status: 404 });
  } });
  await assert.rejects(coordinator.resolve(), /NO_TRUSTED_RUNTIME_AVAILABLE/);
  assert.equal(calls.filter(url => url === CURRENT.channel.wasm.url).length, 1);
  assert.equal(coordinator.quarantine.size, 0, "network error is not corruption");
});

test("transient 429 is retried once; success does not quarantine release", async () => {
  const { coordinator, calls } = setup({ fetchFailure: (url, count) => {
    if (url === CURRENT.channel.wasm.url && count === 1)
      return new Response("busy", { status: 429 });
  } });
  const res = await coordinator.resolve();
  assert.equal(res.channel, "current");
  assert.equal(calls.filter(x => x === CURRENT.channel.wasm.url).length, 2);
  assert.equal(coordinator.quarantine.size, 0);
});

test("limit code length and stdin before creating a worker", async () => {
  const { coordinator, workers, calls } = setup();
  await assert.rejects(coordinator.execute({ source: "x".repeat(8001) }), TypeError);
  await assert.rejects(coordinator.execute({ source: "puts 1", stdin: "x".repeat(4001) }), TypeError);
  assert.equal(workers.length, 0);
  assert.equal(calls.length, 0);
});

test("AbortSignal immediately terminates hung Worker while preserving compiled module", async () => {
  let hang = true;
  const {coordinator, workers, getCompiles} = setup({
    executionTimeoutMs: 500,
    hangNext: () => { if (hang) {hang = false;return true;} return false; }
  });
  const controller = new AbortController();
  const promise = coordinator.execute({source:"loop do; end",signal:controller.signal});
  await new Promise(resolve => setTimeout(resolve, 25));
  controller.abort();
  const cancelled = await promise;
  assert.equal(cancelled.status,"cancelled");
  assert.equal(cancelled.faultCode,"USER_CANCELLED");
  assert.equal(workers.at(-1).terminated,true);
  const recovered = await coordinator.execute({source:"puts 1"});
  assert.equal(recovered.status,"ok");
  assert.equal(getCompiles(),1);
  assert.equal(coordinator.quarantine.size,0);
});

test("pre-aborted execution refuses Worker creation before resolve and transport", async () => {
  const {coordinator, workers, calls} = setup();
  const controller = new AbortController(); controller.abort();
  const cancelled = await coordinator.execute({source:"puts 1",signal:controller.signal});
  assert.equal(cancelled.status,"cancelled");
  assert.equal(workers.length,0);
  assert.equal(calls.length,0);
});

test("malformed manifest is rejected before any worker can execute", async () => {
  const { coordinator, workers } = setup();
  coordinator.fetchImpl = async url => new Response(url === MANIFEST_PATH ?
    JSON.stringify({ schema_version: 1, channels: { current: CURRENT.channel } }) : "x");
  await assert.rejects(coordinator.resolve(), /MANIFEST_INVALID/);
  assert.equal(workers.length, 0);
});

test("invalid Wasm with no approved previous is quarantined before any compilation",async()=>{
  for(const bad of [WASM_OTHER,WASM.subarray(0,4)]) {
    const {coordinator,getCompiles,workers,calls}=setup({
      override:{[CURRENT.channel.wasm.url]:bad}
    });
    await assert.rejects(coordinator.resolve(),/NO_TRUSTED_RUNTIME_AVAILABLE/);
    assert.equal(coordinator.quarantine.size,1);
    assert.equal(getCompiles(),0);
    assert.equal(workers.length,0);
    assert(!calls.includes(PREVIOUS.channel.wasm.url));
  }
});

test("persistent edge 503 never compiles or falls back with null previous",async()=>{
  const {coordinator,getCompiles,workers,calls}=setup({
    fetchFailure:url=>url===CURRENT.channel.wasm.url
      ?new Response("unavailable",{status:503,headers:{"Cache-Control":"no-store"}}):undefined
  });
  await assert.rejects(coordinator.resolve(),/NO_TRUSTED_RUNTIME_AVAILABLE/);
  assert.equal(getCompiles(),0);
  assert.equal(workers.length,0);
  assert.equal(coordinator.quarantine.size,0,"storage availability is not proof of corruption");
  assert(!calls.includes(PREVIOUS.channel.wasm.url));
});
