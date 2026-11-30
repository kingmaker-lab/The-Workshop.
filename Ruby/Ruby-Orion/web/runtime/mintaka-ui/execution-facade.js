/**
 * Ruby Orion Mintaka opt-in ExecutionFacade.
 * No implicit legacy fallback. Explicit runtime faults are not Ruby errors.
 * The coordinator owns trusted pins, quarantine and compiled module cache.
 */
export const ENGINE_MINTAKA = "mintaka-0.4.1";
export const ENGINE_LEGACY = "legacy-0.4.0";
const MAX_DURATION = 9000;
const scrub = value => String(value ?? "").slice(0, 12000);

export class OrionExecutionFacade {
  constructor({ coordinator, mode = ENGINE_MINTAKA, legacyRunner = null,
                allowLegacyFallbackOnRuntimeError = false,
                onRuntimeFailure = null } = {}) {
    if (!coordinator || typeof coordinator.execute !== "function") {
      throw new TypeError("MINTAKA_COORDINATOR_REQUIRED");
    }
    if (![ENGINE_MINTAKA, ENGINE_LEGACY].includes(mode)) throw new TypeError("UNKNOWN_ENGINE");
    this.coordinator = coordinator;
    this.mode = mode;
    this.legacyRunner = legacyRunner;
    this.allowLegacyFallbackOnRuntimeError = allowLegacyFallbackOnRuntimeError;
    this.onRuntimeFailure = onRuntimeFailure;
    this.history = [];
  }

  async execute({ code, stdin = "", timeoutMs = MAX_DURATION, signal } = {}) {
    if (this.mode === ENGINE_LEGACY) {
      if (!this.legacyRunner || typeof this.legacyRunner.run !== "function") {
        throw new Error("EXPLICIT_LEGACY_RUNNER_UNAVAILABLE");
      }
      return this.legacyRunner.run({ code, stdin, timeoutMs, signal });
    }
    try {
      const response = await this.coordinator.execute({
        source: code, stdin, timeoutMs: Math.min(timeoutMs, MAX_DURATION), signal
      });
      const status = response.status === "ok" ? "completed"
        : response.status === "timeout" ? "timeout"
        : response.status === "cancelled" ? "cancelled"
        : response.status === "ruby_error" ? "runtime_error"
        : "runtime_fault";
      const output = {
        engine: ENGINE_MINTAKA, status,
        stdout: scrub(response.stdout), stderr: scrub(response.stderr),
        truncated: response.truncated === true,
        durationMs: Number.isFinite(response.durationMs) ? response.durationMs : 0,
        requestId: response.requestId || "",
        faultCode: response.faultCode || null,
        runtimeVersion: response.runtimeVersion || "0.4.1"
      };
      this.record(output);
      return output;
    } catch (error) {
      const failureCode = signal?.aborted ? "USER_CANCELLED" : String(error?.message || error);
      const integrity = /NO_TRUSTED_RUNTIME_AVAILABLE|INTEGRITY|HASH|QUARANTIN|UNTRUSTED|COMPILE/.test(failureCode);
      const status = signal?.aborted ? "cancelled" : integrity ? "integrity_failure" : "runtime_unavailable";
      const failure = {
        engine: ENGINE_MINTAKA, status, stdout: "", stderr: failureCode.slice(0, 500),
        durationMs: 0, requestId: "", faultCode: failureCode.slice(0, 110),
        truncated: false, runtimeVersion: "0.4.1"
      };
      this.record(failure);
      if (status !== "cancelled") this.onRuntimeFailure?.(failure);
      // No automatic fallback on integrity/security failures, even if a runner exists.
      if (this.allowLegacyFallbackOnRuntimeError && status === "runtime_unavailable" &&
          this.legacyRunner && typeof this.legacyRunner.run === "function") {
        const fallback = await this.legacyRunner.run({code, stdin, timeoutMs, signal});
        return {...fallback, engine: ENGINE_LEGACY, fallbackUsed: true, mintakaFailure: failure};
      }
      return failure;
    }
  }

  record(item) {
    this.history.push({...item});
    if (this.history.length > 128) this.history.shift();
  }
  getDiagnostics() { return this.coordinator.getDiagnostics(); }
  getHistory() { return this.history.map(x=>({...x})); }
}

export async function makeMintakaFacade() {
  const {OrionRuntimeCoordinator, verifiedBlobWorkerFactory} =
    await import("/runtime/runtime-coordinator.js");
  const coordinator = new OrionRuntimeCoordinator({
    manifestUrl: "/runtime/releases.v1.json",
    workerFactory: verifiedBlobWorkerFactory,
    initTimeoutMs: 15000,
    executionTimeoutMs: 9000
  });
  return new OrionExecutionFacade({coordinator});
}
