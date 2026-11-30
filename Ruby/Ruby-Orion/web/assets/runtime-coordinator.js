/**
 * Orion Mintaka / orion-exec/1 coordinator (experimental v0.4.1 module).
 *
 * Trust and compiled WebAssembly.Module live on the page. Execution workers
 * are disposable, never allowed to authorize a release, and never reused.
 * NOT wired to the production Studio until a first-party loader is pinned.
 */
export const PROTOCOL_VERSION = "orion-exec/1";
export const EXECUTION_TIMEOUT_MS = 9000;
export const INIT_TIMEOUT_MS = 15000;
export const MAX_CODE = 8000;
export const MAX_STDIN = 4000;
export const MAX_OUTPUT = 12000;
export const MAX_DOWNLOAD_BYTES = 64 * 1024 * 1024;

export const EXEC_STATE = Object.freeze({
  CREATED: "CREATED", INITIALIZING: "INITIALIZING", READY: "READY",
  RUNNING: "RUNNING", COMPLETED: "COMPLETED", FAILED: "FAILED",
  TIMED_OUT: "TIMED_OUT", TERMINATED: "TERMINATED"
});

const TRANSITIONS = Object.freeze({
  CREATED: ["INITIALIZING", "FAILED"],
  INITIALIZING: ["READY", "COMPLETED", "FAILED", "TIMED_OUT"],
  READY: ["RUNNING", "FAILED"],
  RUNNING: ["COMPLETED", "FAILED", "TIMED_OUT"],
  COMPLETED: ["TERMINATED"], FAILED: ["TERMINATED"],
  TIMED_OUT: ["TERMINATED"], TERMINATED: []
});

export const TRUSTED_RELEASES = Object.freeze({
  "0.4.0": Object.freeze({
    rubyVersion: "3.4",
    packageName: "@ruby/3.4-wasm-wasi@2.10.1",
    wasmSizeBytes: 30635497,
    wasmSha256: "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878",
    loaderSha256: null  // No first-party loader for v0.4.0; fail closed.
  }),
  "0.4.1": Object.freeze({
    rubyVersion: "3.4",
    packageName: "@ruby/3.4-wasm-wasi@2.10.1",
    wasmSizeBytes: 30635497,
    wasmSha256: "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878",
    loaderSizeBytes: 109910,
    loaderSha256: "342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932"
  })
});

function shaPattern(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function safeRuntimePath(value) {
  if (typeof value !== "string" || !/^\/runtime\/[a-z0-9][a-z0-9._/-]*$/.test(value)) return false;
  if (value.includes("..") || value.includes("//") || value.includes("/./")) return false;
  return true;
}

function validateArtifact(entry, expectedExtension) {
  return entry && typeof entry === "object" &&
    Object.keys(entry).sort().join(",") === "sha256,size_bytes,url" &&
    safeRuntimePath(entry.url) && entry.url.endsWith(expectedExtension) &&
    Number.isSafeInteger(entry.size_bytes) && entry.size_bytes > 0 &&
    shaPattern(entry.sha256);
}

function validateChannel(candidate) {
  return candidate && typeof candidate === "object" &&
    typeof candidate.version === "string" && candidate.version.length < 48 &&
    typeof candidate.ruby_version === "string" &&
    typeof candidate.approved === "boolean" &&
    validateArtifact(candidate.wasm, ".wasm") &&
    validateArtifact(candidate.loader_js, ".js");
}

function verifyManifest(m) {
  return m && typeof m === "object" && m.schema_version === 1 &&
    m.policy && m.policy.require_pinned_hash === true &&
    m.policy.quarantine_scope === "session" &&
    Number.isInteger(m.policy.max_transient_retries) &&
    m.policy.max_transient_retries >= 0 && m.policy.max_transient_retries <= 3 &&
    m.channels && validateChannel(m.channels.current) &&
    (m.channels.previous === null || m.channels.previous === undefined ||
      validateChannel(m.channels.previous));
}

function matchesRubyVersion(actual, expected) {
  return typeof actual === "string" && typeof expected === "string" &&
    (actual === expected ||
     (actual.startsWith(expected + ".") &&
      /^[0-9]+(?:\.[0-9]+)*$/.test(actual.slice(expected.length + 1))));
}

function errorCode(error) {
  if (!error) return "UNKNOWN";
  if (error.name === "AbortError" || error.name === "TimeoutError") return "NETWORK_TIMEOUT";
  if (typeof error.code === "string") return error.code.slice(0, 80);
  return String(error.message || error).slice(0, 100);
}

export class OrionRuntimeCoordinator {
  constructor({
    workerFactory = verifiedBlobWorkerFactory,
    manifestUrl = "/runtime/releases.v1.json",
    trustedReleases = TRUSTED_RELEASES,
    maxDownloadBytes = MAX_DOWNLOAD_BYTES,
    initTimeoutMs = INIT_TIMEOUT_MS,
    executionTimeoutMs = EXECUTION_TIMEOUT_MS,
    downloadTimeoutMs = 60000,
    fetchImpl = (...args) => fetch(...args),
    compileImpl = bytes => WebAssembly.compile(bytes),
    digestImpl = bytes => crypto.subtle.digest("SHA-256", bytes),
    now = () => performance.now()
  } = {}) {
    if (typeof workerFactory !== "function") throw new TypeError("workerFactory required");
    this.workerFactory = workerFactory;
    this.manifestUrl = manifestUrl;
    this.trustedReleases = trustedReleases;
    this.maxDownloadBytes = Math.min(Math.max(1, maxDownloadBytes), MAX_DOWNLOAD_BYTES);
    this.initTimeoutMs = Math.min(Math.max(1, initTimeoutMs), INIT_TIMEOUT_MS);
    this.executionTimeoutMs = Math.min(Math.max(1, executionTimeoutMs), EXECUTION_TIMEOUT_MS);
    this.downloadTimeoutMs = Math.min(Math.max(1, downloadTimeoutMs), 120000);
    this.fetchImpl = fetchImpl;
    this.compileImpl = compileImpl;
    this.digestImpl = digestImpl;
    this.now = now;
    this.quarantine = new Set();
    this.compiledModules = new Map();
    this.activeRuntime = null;
    this.diagnostics = [];
    this.operations = new Map();
    this.resolving = null;
    this.sequence = 0;
  }

  logDiag(code, details = {}) {
    const entry = { timestamp: new Date().toISOString(), code, ...details };
    this.diagnostics.push(entry);
    if (this.diagnostics.length > 256) this.diagnostics.shift();
    return entry;
  }

  getDiagnostics() { return this.diagnostics.map(e => ({ ...e })); }

  newOperation(purpose) {
    const id = "orion-" + (++this.sequence) + "-" + crypto.randomUUID();
    const op = { requestId: id, purpose, state: EXEC_STATE.CREATED,
      history: [{ state: EXEC_STATE.CREATED, at: this.now() }] };
    this.operations.set(id, op);
    if (this.operations.size > 128) {
      const oldest = this.operations.keys().next().value;
      if (oldest !== id) this.operations.delete(oldest);
    }
    return op;
  }

  transition(op, next, details = {}) {
    if (!(TRANSITIONS[op.state] || []).includes(next)) {
      throw new Error("INVALID_STATE_TRANSITION:" + op.state + ":" + next);
    }
    op.state = next;
    op.history.push({ state: next, at: this.now(), ...details });
  }

  getOperation(requestId) {
    const op = this.operations.get(requestId);
    if (!op) return null;
    return { requestId: op.requestId, purpose: op.purpose, state: op.state,
      history: op.history.map(x => ({ ...x })) };
  }

  async sha256Hex(bytes) {
    const digest = await this.digestImpl(bytes);
    return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
  }

  async fetchBytes(path, retries, cacheMode = "default") {
    if (cacheMode !== "no-store" && !safeRuntimePath(path)) throw new Error("UNSAFE_RUNTIME_PATH");
    let lastError;
    for (let attempt = 0; attempt <= retries; attempt++) {
      let controller;
      let timer;
      try {
        controller = new AbortController();
        timer = setTimeout(() => controller.abort(), this.downloadTimeoutMs);
        const response = await this.fetchImpl(path, {
          cache: cacheMode, credentials: "omit", redirect: "error", signal: controller.signal
        });
        if (response.status === 404) throw Object.assign(new Error("HTTP_404"), { code: "HTTP_404", retryable: false });
        if (response.status === 429 || response.status >= 500) {
          throw Object.assign(new Error("HTTP_" + response.status), { code: "HTTP_" + response.status, retryable: true });
        }
        if (!response.ok) {
          throw Object.assign(new Error("HTTP_" + response.status), { code: "HTTP_" + response.status, retryable: false });
        }
        const declared = Number(response.headers?.get("content-length") || 0);
        if (declared > this.maxDownloadBytes) throw Object.assign(new Error("DOWNLOAD_TOO_LARGE"), { code: "DOWNLOAD_TOO_LARGE" });
        if (!response.body || typeof response.body.getReader !== "function") {
          const bytes = await response.arrayBuffer();
          if (bytes.byteLength > this.maxDownloadBytes) throw new Error("DOWNLOAD_TOO_LARGE");
          return bytes;
        }
        const reader = response.body.getReader();
        const chunks = [];
        let count = 0;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          count += value.byteLength;
          if (count > this.maxDownloadBytes) {
            reader.cancel().catch(() => {});
            throw new Error("DOWNLOAD_TOO_LARGE");
          }
          chunks.push(value);
        }
        const combined = new Uint8Array(count);
        let offset = 0;
        for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.byteLength; }
        return combined.buffer;
      } catch (error) {
        lastError = error;
        const retryable = error.retryable === true ||
          (error.retryable !== false && (error.name === "TypeError" || error.name === "AbortError"));
        if (!retryable || attempt >= retries) break;
        await new Promise(resolve => setTimeout(resolve, Math.min(500, 150 * (attempt + 1))));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError || new Error("FETCH_FAILED");
  }

  async readManifest() {
    // Manifest is small, mutable and only a proposal; it never grants trust.
    const bytes = await this.fetchBytes(this.manifestUrl, 1, "no-store");
    if (bytes.byteLength > 65536) throw new Error("MANIFEST_TOO_LARGE");
    const m = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!verifyManifest(m)) throw new Error("MANIFEST_INVALID");
    return m;
  }

  isMessage(msg, op) {
    return msg && typeof msg === "object" &&
      msg.protocol === PROTOCOL_VERSION && msg.requestId === op.requestId &&
      typeof msg.type === "string";
  }

  async runSmokeTest(release, module, loaderUrl, loaderBytes) {
    const op = this.newOperation("smoke");
    const worker = this.workerFactory({ purpose: "smoke", release, loaderUrl, loaderBytes });
    return new Promise((resolve, reject) => {
      let settled = false;
      let timer;
      const finish = (ok, reason) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.transition(op, ok ? EXEC_STATE.COMPLETED : EXEC_STATE.FAILED,
          ok ? {} : { code: reason });
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
        this.transition(op, EXEC_STATE.TERMINATED);
        if (ok) resolve(true);
        else reject(new Error(reason));
      };
      worker.onmessage = ({ data }) => {
        if (settled || !this.isMessage(data, op)) return;
        if (data.type === "SMOKE_OK") {
          if (!matchesRubyVersion(data.rubyVersion, release.rubyVersion)) finish(false, "SMOKE_VERSION_MISMATCH");
          else finish(true);
        } else if (data.type === "FAULT") finish(false, "SMOKE_FAULT:" + String(data.code || "UNKNOWN").slice(0, 60));
      };
      worker.onerror = () => finish(false, "SMOKE_WORKER_CRASH");
      worker.onmessageerror = () => finish(false, "SMOKE_MESSAGE_ERROR");
      this.transition(op, EXEC_STATE.INITIALIZING);
      timer = setTimeout(() => finish(false, "SMOKE_TIMEOUT"), this.initTimeoutMs);
      try {
        worker.postMessage({ protocol: PROTOCOL_VERSION, type: "INIT",
          requestId: op.requestId, purpose: "smoke", release: { version: release.version },
          module });
      } catch { finish(false, "SMOKE_POST_FAILED"); }
    });
  }

  async evaluateChannel(name, candidate, retries) {
    if (!candidate) return { ok: false, reason: "NO_PREVIOUS" };
    const pin = this.trustedReleases[candidate.version];
    if (!pin || !candidate.approved || !shaPattern(pin.loaderSha256) ||
        candidate.ruby_version !== pin.rubyVersion ||
        candidate.wasm.sha256 !== pin.wasmSha256 ||
        candidate.wasm.size_bytes !== pin.wasmSizeBytes ||
        candidate.loader_js.sha256 !== pin.loaderSha256 ||
        (Number.isSafeInteger(pin.loaderSizeBytes) &&
          candidate.loader_js.size_bytes !== pin.loaderSizeBytes)) {
      this.logDiag("RELEASE_UNTRUSTED", { channel: name, version: candidate.version });
      return { ok: false, reason: "UNTRUSTED" };
    }
    const key = candidate.version + ":" + pin.wasmSha256 + ":" + pin.loaderSha256;
    if (this.quarantine.has(key)) {
      this.logDiag("RELEASE_QUARANTINED_SKIP", { channel: name, version: candidate.version });
      return { ok: false, reason: "QUARANTINED" };
    }
    const release = { version: candidate.version, rubyVersion: pin.rubyVersion,
      wasmSha256: pin.wasmSha256 };
    let entry = this.compiledModules.get(key);
    if (!entry) {
      let wasmBytes, loaderBytes;
      try {
        [wasmBytes, loaderBytes] = await Promise.all([
          this.fetchBytes(candidate.wasm.url, retries),
          this.fetchBytes(candidate.loader_js.url, retries)
        ]);
      } catch (error) {
        this.logDiag("ARTIFACT_FETCH_FAILED", { channel: name, code: errorCode(error) });
        return { ok: false, reason: "NETWORK" };
      }
      const wasmHash = wasmBytes.byteLength === pin.wasmSizeBytes ?
        await this.sha256Hex(wasmBytes) : null;
      const loaderHash = loaderBytes.byteLength === candidate.loader_js.size_bytes ?
        await this.sha256Hex(loaderBytes) : null;
      if (wasmHash !== pin.wasmSha256 || loaderHash !== pin.loaderSha256) {
        this.quarantine.add(key);
        this.logDiag("INTEGRITY_MISMATCH_QUARANTINED", { channel: name,
          wasmMismatch: wasmHash !== pin.wasmSha256,
          loaderMismatch: loaderHash !== pin.loaderSha256 });
        return { ok: false, reason: "INTEGRITY" };
      }
      let module;
      try { module = await this.compileImpl(wasmBytes); }
      catch {
        this.quarantine.add(key);
        this.logDiag("COMPILE_FAILURE_QUARANTINED", { channel: name });
        return { ok: false, reason: "COMPILE" };
      }
      entry = { module, release, loaderUrl: candidate.loader_js.url, loaderBytes };
      this.compiledModules.set(key, entry);
    }
    try {
      await this.runSmokeTest(entry.release, entry.module, entry.loaderUrl, entry.loaderBytes);
      return { ok: true, entry, channel: name };
    } catch (error) {
      this.quarantine.add(key);
      this.compiledModules.delete(key);
      this.logDiag("SMOKE_FAILURE_QUARANTINED", { channel: name, code: errorCode(error) });
      return { ok: false, reason: "SMOKE" };
    }
  }

  async resolve() {
    if (this.activeRuntime) return this.activeRuntime;
    if (this.resolving) return this.resolving;
    this.resolving = (async () => {
      const manifest = await this.readManifest();
      const retries = manifest.policy.max_transient_retries;
      for (const channel of ["current", "previous"]) {
        const result = await this.evaluateChannel(channel, manifest.channels[channel], retries);
        if (result.ok) {
          this.activeRuntime = { channel, fallbackUsed: channel === "previous",
            ...result.entry };
          this.logDiag("RUNTIME_APPROVED", { channel, version: result.entry.release.version });
          return this.activeRuntime;
        }
      }
      this.logDiag("NO_TRUSTED_RUNTIME_AVAILABLE");
      throw new Error("NO_TRUSTED_RUNTIME_AVAILABLE");
    })();
    try { return await this.resolving; }
    finally { this.resolving = null; }
  }

  async execute({ source, stdin = "", timeoutMs = this.executionTimeoutMs, signal } = {}) {
    if (typeof source !== "string" || source.length > MAX_CODE ||
        typeof stdin !== "string" || stdin.length > MAX_STDIN ||
        !Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new TypeError("INVALID_EXECUTION_INPUT");
    if (signal?.aborted) {
      return { protocol: PROTOCOL_VERSION, requestId: "",
        status: "cancelled", stdout: "", stderr: "Cancelled before runtime initialization.",
        durationMs: 0, faultCode: "USER_CANCELLED" };
    }
    const runtime = await this.resolve();
    if (signal?.aborted) {
      return { protocol: PROTOCOL_VERSION, requestId: "",
        status: "cancelled", stdout: "", stderr: "Cancelled during runtime initialization.",
        durationMs: 0, faultCode: "USER_CANCELLED" };
    }
    const op = this.newOperation("execution");
    const worker = this.workerFactory({ purpose: "execution", release: runtime.release,
      loaderUrl: runtime.loaderUrl, loaderBytes: runtime.loaderBytes });
    const effectiveTimeout = Math.min(this.executionTimeoutMs, timeoutMs);
    return new Promise((resolve) => {
      let settled = false, initTimer, watchdog, deadline, started;
      const onAbort = () => finish(EXEC_STATE.FAILED,
        {status:"cancelled", faultCode:"USER_CANCELLED",stdout:"",
          stderr:"Execution stopped by user.",durationMs:0});
      const finish = (state, data) => {
        if (settled) return;
        settled = true;
        clearTimeout(initTimer);
        clearTimeout(watchdog);
        signal?.removeEventListener("abort", onAbort);
        this.transition(op, state, { status: data.status });
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
        this.transition(op, EXEC_STATE.TERMINATED);
        resolve({ protocol: PROTOCOL_VERSION, requestId: op.requestId,
          runtimeVersion: runtime.release.version, ...data });
      };
      worker.onmessage = ({ data }) => {
        if (settled || !this.isMessage(data, op)) return;
        if (op.state === EXEC_STATE.INITIALIZING && data.type === "READY") {
          if (data.state !== "initialized" || !matchesRubyVersion(data.rubyVersion, runtime.release.rubyVersion)) {
            finish(EXEC_STATE.FAILED, { status: "runtime_error", faultCode: "INVALID_READY" });
            return;
          }
          clearTimeout(initTimer);
          this.transition(op, EXEC_STATE.READY);
          this.transition(op, EXEC_STATE.RUNNING);
          started = this.now();
          deadline = started + effectiveTimeout;
          watchdog = setTimeout(() => finish(EXEC_STATE.TIMED_OUT, {
            status: "timeout", faultCode: "EXEC_TIMEOUT",
            durationMs: Math.round(this.now() - started), stdout: "", stderr: "Execution timed out."
          }), effectiveTimeout);
          try { worker.postMessage({ protocol: PROTOCOL_VERSION, type: "RUN",
            requestId: op.requestId, source, stdin }); }
          catch { finish(EXEC_STATE.FAILED, { status: "runtime_error", faultCode: "RUN_POST_FAILED" }); }
          return;
        }
        if (data.type === "FAULT") {
          finish(EXEC_STATE.FAILED, { status: "runtime_error",
            faultCode: String(data.code || "WORKER_FAULT").slice(0, 70),
            stderr: String(data.message || "").slice(0, 600) });
          return;
        }
        if (op.state !== EXEC_STATE.RUNNING) return;
        if (data.type === "STARTED") return;
        if (data.type !== "RESULT") return;
        const now = this.now();
        if (now > deadline) {
          finish(EXEC_STATE.TIMED_OUT, { status: "timeout",
            faultCode: "LATE_RESULT", durationMs: Math.round(now - started),
            stdout: "", stderr: "Late result rejected." });
          return;
        }
        if (typeof data.stdout !== "string" || typeof data.stderr !== "string" ||
            data.stdout.length > MAX_OUTPUT || data.stderr.length > MAX_OUTPUT ||
            !["ok", "ruby_error"].includes(data.status)) {
          finish(EXEC_STATE.FAILED, { status: "runtime_error",
            faultCode: "MALFORMED_RESULT", stdout: "", stderr: "" });
          return;
        }
        finish(EXEC_STATE.COMPLETED, { status: data.status,
          stdout: data.stdout, stderr: data.stderr, truncated: data.truncated === true,
          durationMs: Math.round(now - started) });
      };
      worker.onerror = () => finish(EXEC_STATE.FAILED,
        { status: "runtime_error", faultCode: "WORKER_CRASH" });
      worker.onmessageerror = () => finish(EXEC_STATE.FAILED,
        { status: "runtime_error", faultCode: "PROTOCOL_ERROR" });
      this.transition(op, EXEC_STATE.INITIALIZING);
      if (signal) {
        signal.addEventListener("abort", onAbort, {once:true});
        if (signal.aborted) { onAbort(); return; }
      }
      initTimer = setTimeout(() => finish(EXEC_STATE.FAILED,
        { status: "runtime_error", faultCode: "INIT_TIMEOUT" }), this.initTimeoutMs);
      try { worker.postMessage({ protocol: PROTOCOL_VERSION, type: "INIT",
        requestId: op.requestId, purpose: "execution",
        release: { version: runtime.release.version }, module: runtime.module }); }
      catch { finish(EXEC_STATE.FAILED,
        { status: "runtime_error", faultCode: "INIT_POST_FAILED" }); }
    });
  }
}


/**
 * Construct a classic Worker using precisely the JS bytes authenticated by
 * SHA-256, avoiding a second fetch/TOCTOU race.
 * Needs 'worker-src blob:' CSP for the isolated preview, not for production v0.4.
 */
export function verifiedBlobWorkerFactory({ loaderBytes }) {
  if (!(loaderBytes instanceof ArrayBuffer) || loaderBytes.byteLength === 0) {
    throw new TypeError("VERIFIED_WORKER_BYTES_REQUIRED");
  }
  const blob = new Blob([loaderBytes], { type: "application/javascript" });
  const url = URL.createObjectURL(blob);
  try { return new Worker(url, { type: "classic", name: "orion-exec-v1" }); }
  finally { URL.revokeObjectURL(url); }
}
