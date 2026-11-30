/**
 * Ruby Orion Mintaka 0.4.1: first-party immutable Wasm facade from KV shards.
 * This module exposes GET/HEAD ONLY. KV values are populated by the separate
 * one-time scheduled importer, never through an unauthenticated HTTP route.
 *
 * R2 is preferred for production; KV chunking is an alternative pending R2
 * activation. A client MUST verify SHA-256 before WebAssembly.compile().
 */
export const WASM_SHA256 = "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878";
export const WASM_SIZE = 30635497;
export const WASM_URL = "/runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm";
export const LOADER_SHA256 = "342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932";
export const LOADER_URL = "/runtime/orion-execution-0.4.1.342f9f2773f6b8b955a5.js";
export const LOADER_SIZE = 109910;
const PART_SIZE = 16 * 1024 * 1024;
const PREFIX = "orion/v041/ruby-3.4/" + WASM_SHA256;
const STORAGE_KEYS = [PREFIX + "/part-0", PREFIX + "/part-1"];
const STATUS_KEY = PREFIX + "/status";

export const RELEASE_MANIFEST = Object.freeze({
  schema_version: 1,
  generated_at: "2026-11-30T14:00:00Z",
  policy: Object.freeze({
    require_pinned_hash: true,
    quarantine_scope: "session",
    max_transient_retries: 1
  }),
  channels: Object.freeze({
    current: Object.freeze({
      version: "0.4.1",
      ruby_version: "3.4",
      approved: true,
      wasm: Object.freeze({
        url: WASM_URL, size_bytes: WASM_SIZE, sha256: WASM_SHA256
      }),
      loader_js: Object.freeze({
        url: LOADER_URL, size_bytes: LOADER_SIZE, sha256: LOADER_SHA256
      })
    }),
    previous: null
  })
});

function baseHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer"
  };
}

function unavailable(reason) {
  return new Response(JSON.stringify({ code: "RUNTIME_STORAGE_NOT_READY", reason }), {
    status: 503,
    headers: { ...baseHeaders(), "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store" }
  });
}

export async function handleRuntimeRoute(request, env) {
  const pathname = new URL(request.url).pathname;
  if (pathname !== WASM_URL && pathname !== "/runtime/releases.v1.json") {
    return null;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405, headers: {...baseHeaders(), Allow: "GET, HEAD"}
    });
  }
  if (pathname === "/runtime/releases.v1.json") {
    return new Response(request.method === "HEAD" ? null : JSON.stringify(RELEASE_MANIFEST), {
      status: 200,
      headers: {...baseHeaders(), "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-cache, must-revalidate",
        "ETag": '"orion-v041-manifest-1"'}
    });
  }
  if (!env.RUNTIME_KV) return unavailable("KV_BINDING_MISSING");
  const state = await env.RUNTIME_KV.get(STATUS_KEY, "json");
  if (state?.state !== "verified" || state.sha256 !== WASM_SHA256 ||
      state.bytes !== WASM_SIZE) {
    return unavailable("IMPORT_PENDING");
  }
  if (request.headers.has("Range")) {
    return new Response("Range requests not supported", {
      status: 416, headers: {...baseHeaders(), "Cache-Control": "no-store"}
    });
  }
  const headers = {
    ...baseHeaders(),
    "Content-Type": "application/wasm",
    "Content-Length": String(WASM_SIZE),
    "Cache-Control": "public, max-age=31536000, immutable",
    "ETag": '"sha256-' + WASM_SHA256 + '"'
  };
  if (request.method === "HEAD") return new Response(null, {status:200,headers});
  const [first, second] = await Promise.all([
    env.RUNTIME_KV.get(STORAGE_KEYS[0], "arrayBuffer"),
    env.RUNTIME_KV.get(STORAGE_KEYS[1], "arrayBuffer")
  ]);
  if (!first || !second || first.byteLength !== PART_SIZE ||
      first.byteLength + second.byteLength !== WASM_SIZE) {
    return unavailable("MISSING_OR_WRONG_SIZE_SHARD");
  }
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(first));
      controller.enqueue(new Uint8Array(second));
      controller.close();
    }
  });
  return new Response(stream, {status:200,headers});
}
