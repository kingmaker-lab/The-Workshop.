/**
 * STAGING-ONLY bootstrap Worker for Mintaka v0.4.1.
 *
 * Imports one pinned Ruby/Wasm artifact into two KV objects from a scheduled
 * event. No public import endpoint exists. Remove the cron after ingestion.
 * Never deploy this importer as the production Orion Studio.
 */
const UPSTREAM = "https://cdn.jsdelivr.net/npm/@ruby/3.4-wasm-wasi@2.10.1/dist/ruby+stdlib.wasm";
const EXPECTED_SIZE = 30635497;
const EXPECTED_SHA = "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878";
const SHARD_BYTES = 16 * 1024 * 1024;
const PREFIX = "orion/v041/ruby-3.4/" + EXPECTED_SHA;
const SHARDS = [PREFIX + "/part-0", PREFIX + "/part-1"];
const STATUS = PREFIX + "/status";

function json(value, status = 200) {
  return Response.json(value, {status, headers: {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": "none"
  }});
}
async function bootstrap(env) {
  const existing = await env.RUNTIME_KV.get(STATUS, "json");
  if (existing?.state === "verified" && existing.sha256 === EXPECTED_SHA &&
      existing.bytes === EXPECTED_SIZE) return;
  try {
    const response = await fetch(UPSTREAM, { redirect: "manual" });
    if (!response.ok || response.status !== 200) {
      throw new Error("UPSTREAM_HTTP_" + response.status);
    }
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength !== EXPECTED_SIZE) {
      throw new Error("UPSTREAM_SIZE_MISMATCH_" + bytes.byteLength);
    }
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest),
      byte => byte.toString(16).padStart(2, "0")).join("");
    if (sha256 !== EXPECTED_SHA) throw new Error("UPSTREAM_HASH_MISMATCH");
    const first = bytes.slice(0, SHARD_BYTES);
    const second = bytes.slice(SHARD_BYTES);
    await env.RUNTIME_KV.put(SHARDS[0], first);
    await env.RUNTIME_KV.put(SHARDS[1], second);
    await env.RUNTIME_KV.put(STATUS, JSON.stringify({
      state: "verified", sha256, bytes: EXPECTED_SIZE,
      shard_sizes: [first.byteLength, second.byteLength],
      storage: "workers_kv_shards", imported_at: new Date().toISOString()
    }));
  } catch (error) {
    await env.RUNTIME_KV.put(STATUS, JSON.stringify({
      state: "failed",
      error: String(error?.message || error).slice(0, 120),
      at: new Date().toISOString()
    }));
    throw error;
  }
}
export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(bootstrap(env));
  },
  async fetch(request, env) {
    if (request.method !== "GET" ||
        new URL(request.url).pathname !== "/health") {
      return new Response("Not Found", {status: 404});
    }
    const state = await env.RUNTIME_KV.get(STATUS, "json");
    return json({ service: "ruby-orion-mintaka-bootstrap",
      importer_publicly_callable: false, status: state || {state:"pending"} });
  }
};
