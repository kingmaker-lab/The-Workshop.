#!/usr/bin/env node
// Build a Cloudflare Worker facade: old v0.4 execution path untouched; Mintaka
// routes are additive and have independent CSP, caching and KV binding.
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "dist", "mintaka");
const legacy = await readFile(path.join(root,"dist","worker.mjs"),"utf8");
if (!legacy.includes("export default") || !legacy.includes("const ASSETS")) {
  throw Error("NOT_THE_KNOWN_LEGACY_V040_WORKER");
}
const metadata = JSON.parse(await readFile(
  path.join(root,"runtime/generated/loader-build.json"),"utf8"));
const workerName = path.basename(metadata.worker_js.url);
const expectedWorker = "orion-execution-0.4.1.342f9f2773f6b8b955a5.js";
if (workerName !== expectedWorker || metadata.worker_js.sha256 !==
    "342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932")
  throw Error("UNPINNED_RUNTIME_LOADER");
const getText = file => readFile(path.join(root,file),"utf8");
const items = {
  "/runtime/acceptance/": {type:"text/html; charset=utf-8",
    body:await getText("runtime/cloudflare/acceptance.html"),immutable:false},
  "/runtime/acceptance.js": {type:"application/javascript; charset=utf-8",
    body:await getText("runtime/cloudflare/acceptance.js"),immutable:false},
  "/runtime/runtime-coordinator.js": {type:"application/javascript; charset=utf-8",
    body:await getText("assets/runtime-coordinator.js"),immutable:false},
  [metadata.worker_js.url]: {type:"application/javascript; charset=utf-8",
    body:await getText("runtime/generated/"+workerName), immutable:true,
    sha256:metadata.worker_js.sha256}
};
const code = [
  "// Mintaka additive facade; old 0.4 Worker stays a distinct imported module.",
  "import legacy from './legacy.mjs';",
  "import {handleRuntimeRoute} from './runtime-route.mjs';",
  "const ASSETS = "+JSON.stringify(items)+";",
  "const ACCEPTANCE_CSP = \"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'\";",
  "export default {",
  "  async fetch(request, env, ctx) {",
  "    const runtime = await handleRuntimeRoute(request, env);",
  "    if (runtime) return runtime;",
  "    const url = new URL(request.url);",
  "    const asset = Object.prototype.hasOwnProperty.call(ASSETS,url.pathname) ? ASSETS[url.pathname] : null;",
  "    if (!asset) return legacy.fetch(request,env,ctx);",
  "    const h = new Headers({'Content-Security-Policy':ACCEPTANCE_CSP,'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'});",
  "    if (request.method !== 'GET' && request.method !== 'HEAD') {h.set('Allow','GET, HEAD');return new Response('Method Not Allowed',{status:405,headers:h});}",
  "    h.set('Content-Type',asset.type);",
  "    h.set('Cache-Control',asset.immutable ? 'public, max-age=31536000, immutable' : 'no-cache, must-revalidate');",
  "    if (asset.sha256) h.set('ETag','\"sha256-'+asset.sha256+'\"');",
  "    return new Response(request.method === 'HEAD' ? null : asset.body,{status:200,headers:h});",
  "  }",
  "};"
].join("\n");
await mkdir(out,{recursive:true});
await writeFile(path.join(out,"main.mjs"),code);
await writeFile(path.join(out,"legacy.mjs"),legacy);
await copyFile(path.join(root,"runtime/cloudflare/runtime-route.mjs"),
  path.join(out,"runtime-route.mjs"));
console.log("Mintaka facade built: old v0.4 Worker preserved in legacy.mjs;"+
  " four additive routes and KV-backed Wasm.");
