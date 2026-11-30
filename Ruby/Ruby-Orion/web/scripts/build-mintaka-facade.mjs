#!/usr/bin/env node
// Build a Cloudflare Worker facade. Mintaka is the default UI while legacy
// v0.4 remains a byte-exact /legacy/ contingency and ?engine=v0.4.0 override.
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

// Generate the new root and /mintaka/ views WITHOUT modifying old v0.4
// HTML or any /assets/* response. The old page is served at /legacy/.
const originalHtml = await getText("index.html");
const previousMeta = /<meta http-equiv="Content-Security-Policy" content="[^"]+">/;
const optinPolicy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; " +
  "worker-src 'self' blob:; connect-src 'self'; style-src 'self'; " +
  "img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; " +
  "base-uri 'none'; form-action 'none'; object-src 'none'";
if (!previousMeta.test(originalHtml)) throw Error("LEGACY_CSP_META_NOT_FOUND");
let optinHtml = originalHtml.replace(previousMeta,
  '<meta http-equiv="Content-Security-Policy" content="' + optinPolicy + '">');
function replaceOptin(before, after) {
  if (!optinHtml.includes(before)) throw Error("MINTAKA_UI_ANCHOR_MISSING:" + before);
  optinHtml = optinHtml.replace(before,after);
}
replaceOptin('<title>Ruby Orion Studio v0.4 | Pro Foundation</title>',
  '<title>Ruby Orion Mintaka v0.4.1 | Opt-in Studio</title>');
replaceOptin('<script src="/assets/bench.js" defer></script>',
  '<script src="/assets/bench.js" defer></script>\n  <script type="module" src="/mintaka/ui-adapter.js"></script>');
replaceOptin('STUDIO / PRO FOUNDATION v0.4',
  'MINTAKA v0.4.1 / OPT-IN FIRST-PARTY');
replaceOptin('<h2>Ambientes <em>interativos.</em></h2>',
  '<h2>Ambientes <em>interativos.</em></h2><p role="status">MINTAKA OPT-IN · <a href="/">Voltar ao Studio estável v0.4.0</a></p>');
replaceOptin('<a href="/runtime/manifest.json" target="_blank"',
  '<a href="/runtime/releases.v1.json" target="_blank"');
replaceOptin('O Ruby/Wasm é baixado de um CDN fixo e verificado por SHA-256 antes da compilação. <strong>Não está hospedado neste domínio e não funciona offline.</strong>',
  'No modo opt-in Mintaka, o Ruby/Wasm é distribuído neste domínio, verificado com SHA-256 antes da compilação e executado em uma VM descartável por caso. <strong>Não há garantia de funcionamento offline.</strong>');
replaceOptin('<span id="bench-score">AGUARDANDO</span>',
  '<span id="bench-score" data-testid="bench-summary">AGUARDANDO</span><span id="bench-failed-count" data-testid="bench-failed-count" hidden>0</span>');
for (const [id,testid] of [
  ["source","playground-code"],["stdin","playground-stdin"],
  ["run-code","playground-run"],["stop-code","playground-stop"],
  ["stdout","playground-stdout"],["stderr","playground-stderr"],
  ["engine-status","playground-status"],["tab-bench","open-test-bench"],
  ["bench-run","run-bench-cases"],["bench-state","bench-status"],
  ["bench-output","bench-report"]
]) {
  replaceOptin('id="' + id + '"','id="' + id + '" data-testid="' + testid + '"');
}

const defaultEngine = process.env.ORION_DEFAULT_ENGINE || "mintaka-0.4.1";
if (!["mintaka-0.4.1","legacy-0.4.0"].includes(defaultEngine)) {
  throw Error("INVALID_DEFAULT_ENGINE");
}
const defaultHtml = optinHtml
  .replace("MINTAKA v0.4.1 / OPT-IN FIRST-PARTY",
    "MINTAKA v0.4.1 / STUDIO PADRÃO · FIRST-PARTY")
  .replace("MINTAKA OPT-IN · <a href=\"/\">Voltar ao Studio estável v0.4.0</a>",
    'MINTAKA PADRÃO · <a href="/legacy/" data-testid="legacy-contingency">Abrir Studio v0.4.0</a> · <a href="/mintaka/">Bancada Mintaka</a>')
  .replace("<title>Ruby Orion Mintaka v0.4.1 | Opt-in Studio</title>",
    "<title>Ruby Orion Studio v0.4.1 | Mintaka</title>");
if (defaultHtml === optinHtml || !defaultHtml.includes("legacy-contingency")) {
  throw Error("MINTAKA_DEFAULT_VIEW_NOT_GENERATED");
}

const items = {
  "/": {type:"text/html; charset=utf-8",
    body:defaultHtml, immutable:false, optin:true},
  "/index.html": {type:"text/html; charset=utf-8",
    body:defaultHtml, immutable:false, optin:true},
  "/mintaka/": {type:"text/html; charset=utf-8",
    body:optinHtml, immutable:false, optin:true},
  "/mintaka/ui-adapter.js": {type:"application/javascript; charset=utf-8",
    body:await getText("runtime/mintaka-ui/ui-adapter.js"), immutable:false, optin:true},
  "/mintaka/execution-facade.js": {type:"application/javascript; charset=utf-8",
    body:await getText("runtime/mintaka-ui/execution-facade.js"), immutable:false, optin:true},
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
  "const DEFAULT_ENGINE = "+JSON.stringify(defaultEngine)+";",
  "const MINTAKA_UI_CSP = "+JSON.stringify(optinPolicy)+";",
  "const ACCEPTANCE_CSP = \"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'\";",
  "export default {",
  "  async fetch(request, env, ctx) {",
  "    const url = new URL(request.url);",
  "    const root = url.pathname === '/' || url.pathname === '/index.html';",
  "    const selected = url.searchParams.get('engine');",
  "    if (url.pathname === '/legacy/' || url.pathname === '/legacy' || (root && (selected === 'v0.4.0' || (selected !== 'mintaka-0.4.1' && DEFAULT_ENGINE === 'legacy-0.4.0')))) return legacy.fetch(new Request(new URL('/',url),request),env,ctx);",
  "    const runtime = await handleRuntimeRoute(request, env);",
  "    if (runtime) return runtime;",
  "    const asset = Object.prototype.hasOwnProperty.call(ASSETS,url.pathname) ? ASSETS[url.pathname] : null;",
  "    if (!asset) return legacy.fetch(request,env,ctx);",
  "    const h = new Headers({'Content-Security-Policy':asset.optin ? MINTAKA_UI_CSP : ACCEPTANCE_CSP,'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'});",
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
console.log("Mintaka facade built: default="+defaultEngine+"; v0.4 at /legacy/;"+
  " pinned runtime and /mintaka/ opt-in remain available.");
