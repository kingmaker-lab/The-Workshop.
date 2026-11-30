import { OrionRuntimeCoordinator, verifiedBlobWorkerFactory } from "/runtime/runtime-coordinator.js";

window.__mintakaCompiles = 0;
window.newOrion = (overrides = {}) => new OrionRuntimeCoordinator({
  workerFactory: verifiedBlobWorkerFactory,
  compileImpl: async bytes => {
    window.__mintakaCompiles++;
    return WebAssembly.compile(bytes);
  },
  initTimeoutMs: 15000,
  executionTimeoutMs: 9000,
  downloadTimeoutMs: 60000,
  ...overrides
});
document.querySelector("#ready").textContent = "READY";
