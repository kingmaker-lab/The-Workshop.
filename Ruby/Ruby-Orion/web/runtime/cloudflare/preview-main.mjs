/**
 * Mintaka first-party preview facade. The ASSETS map is populated by the
 * deterministic build/deployment step with tested repository artifacts.
 * Do not use this template as the v0.4 production entrypoint.
 */
import { handleRuntimeRoute } from "./runtime-route.mjs";
const ASSETS = /* __ORION_ASSET_MAP__ */ {};
const CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; " +
  "worker-src 'self' blob:; connect-src 'self'; style-src 'self'; " +
  "img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; " +
  "form-action 'none'; object-src 'none'";

export default {
  async fetch(request, env) {
    if (request.method === "GET" &&
        new URL(request.url).pathname === "/runtime/storage-status.json") {
      const status = await env.RUNTIME_KV.get(
        "orion/v041/ruby-3.4/4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878/status",
        "json"
      );
      return Response.json({ready: status?.state === "verified", status: status || null}, {
        headers: {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
      });
    }
    const runtime = await handleRuntimeRoute(request, env);
    if (runtime) return runtime;
    const pathname = new URL(request.url).pathname;
    const headers = new Headers({
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin"
    });
    if (!["GET", "HEAD"].includes(request.method)) {
      headers.set("Allow", "GET, HEAD");
      return new Response("Method Not Allowed", {status:405,headers});
    }
    const file = Object.hasOwn(ASSETS, pathname) ? ASSETS[pathname] : null;
    if (!file) return new Response("Not found", {status:404,headers});
    headers.set("Content-Type", file.type);
    headers.set("Cache-Control", file.immutable
      ? "public, max-age=31536000, immutable"
      : "no-cache, must-revalidate");
    if (file.sha256) headers.set("ETag", '"sha256-' + file.sha256 + '"');
    return new Response(request.method === "HEAD" ? null : file.body,
      {status:200,headers});
  }
};
