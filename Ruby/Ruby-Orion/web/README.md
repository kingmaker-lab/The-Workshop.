# 💎 Ruby Orion Studio v0.3 | Semi-Pro

**The Workshop Ruby Initiative · 4 interactive environments · CRuby 3.4 + WebAssembly**

Ruby Orion Studio is a browser-based Ruby engineering workbench focused on guided
practice, repeatable tests and **locally controlled execution**. No Ruby program is
executed on the Cloudflare Worker.

## Mintaka v0.4.1 | Cloudflare first-party runtime staging

R2 is currently disabled on this account (Cloudflare API 10042:
'Please enable R2 through the Cloudflare Dashboard'). Until enabled,
a dedicated Workers KV namespace named ruby-orion-mintaka-runtime-v041
stores two shards of the verified Ruby/Wasm artifact: 16 MiB and the
remaining 13,858,281 bytes. This avoids the 25 MiB per-value limit.

Source: runtime/cloudflare/importer.worker.mjs (scheduled-only verified
one-time import; no HTTP upload), runtime-route.mjs (read-only facade),
preview-main.mjs (Cloudflare preview), and acceptance.html/acceptance.js.

Preview: https://orion-mintaka-firstparty-preview.wolfpackworkshop.workers.dev/
  /runtime/releases.v1.json      no-cache; current 0.4.1; previous null
  /runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm
                                 immutable; SHA-256 pinned; 503 until imported
  /runtime/orion-execution-0.4.1.342f9f2773f6b8b955a5.js
                                 immutable first-party JS loader
  /runtime/acceptance/          isolated browser smoke/regression harness
  /runtime/storage-status.json  read-only import readiness

The binary is verified on the importer's side before being split into KV
objects and verified again in the client as a 30,635,497-byte SHA-256-pinned
ArrayBuffer prior to WebAssembly.compile(). Missing or malformed shards
produce HTTP 503 no-store, never a truncated/incorrect Wasm response.

Chrome remote CI uses ORION_ACCEPTANCE_ORIGIN to run eight labs, 22 cases,
a real 9-second timeout and recovery, and same-size integrity tamper tests
with zero external JS/Wasm browser requests. The first-party full-browser
job is explicitly skipped (not counted as passed) if the Wasm route is 503.

Workers KV is a temporary delivery alternative, not a claim of R2 storage.
Evaluate KV eventual consistency, multi-shard read operations, memory,
latency and compression before deciding whether to keep this transport.
Do NOT promote root Studio or merge the release as production-ready
before remote browser acceptance. The stable v0.4.0 executor is unchanged.

## Mintaka first-party loader and real browser CI (staging)

Reproducible build: @ruby/wasm-wasi@2.10.1 + esbuild@0.25.12,
single IIFE Worker with no external JS imports, pinned in package-lock.json.
Bundle: runtime/generated/orion-execution-0.4.1.342f9f2773f6b8b955a5.js
SHA-256: 342f9f2773f6b8b955a547e6184811a19fb225b59b679cff35c93aea4a1a7932
Size: 109910 bytes.

The coordinator pins this JS hash and the real 30,635,497-byte Ruby/Wasm
hash; it executes the same verified loader bytes in a disposable Blob Worker
instead of making another fetch. A real Chromium/CRuby CI harness serves
both artifacts over a local HTTP origin with no external runtime requests.
It checks eight labs, 22 intermediate cases, timeout/recovery and tampering.

This is still staging. Cloudflare R2 is disabled and the full Wasm binary
is NOT first-party hosted on the production domain. Production v0.4.0
continues to load its JS and Wasm through pinned CDN links.
The generated v0.4.1 release metadata explicitly says approved=false.

Run: npm ci; npm run build:mintaka; npm run verify:mintaka;
npm run test:protocol; npm run test:browser.

## Mintaka v0.4.1 protocol research (not enabled in production)

Two new modules are intentionally staged without replacing the v0.4.0 interpreter:

- `assets/runtime-coordinator.js`: `orion-exec/1` state machine,
  trusted release pins, first-party artifact path checks, strict hash validation,
  bounded network retries, session-only quarantine, compiled module cache,
  disposable smoke and execution workers, and 9-second watchdog.
- `assets/execution-worker.js`: one `INIT`, one `RUN`, matching request IDs,
  ready/smoke handshake, a single fresh CRuby VM per worker and bounded stdout/stderr.
- `test/runtime-coordinator.test.mjs`: deterministic Node tests for release
  authorization, smoke isolation, timeout recovery, duplicate messages, hash
  mismatch and approved fallback, 404 versus 429 retry, and payload caps.

The reference implementation's fake `globalThis.__ORION_CREATE_RUBY_VM__`
and non-existent `DefaultRubyVM.fromModule` method are **not** used.
The worker invokes the existing real `DefaultRubyVM(compiledModule)` API.

**Deployment gate:** These modules are not wired to `index.html`,
the `web/scripts/build-worker.rb` deployment bundle, or production.
The production v0.4.0 worker still relies on jsDelivr; the experimental
v0.4.1 Worker is now bundled first-party with a real SHA-256, but the
full Wasm distribution and a second approved release remain unavailable.
Therefore `TRUSTED_RELEASES["0.4.0"].loaderSha256` is `null`
and the coordinator fails closed until a verified first-party loader and
matching first-party immutable Wasm artifacts exist. The existing v0.4.0
Playground and Test Bench remain untouched.

To run protocol tests locally:

```sh
cd Ruby/Ruby-Orion/web
node --test test/runtime-coordinator.test.mjs
node --check assets/runtime-coordinator.js
node --check assets/execution-worker.js
```

## Orion Pro Foundation v0.4

This release validates the exact **30,635,497-byte CRuby 3.4 WebAssembly binary**
with a pinned SHA-256 digest before compilation. The manifest is available at
`/runtime/manifest.json`; a mismatch prevents code execution.

**Not yet self-hosted or offline.** The binary and JS module graph still depend
on jsDelivr. The WASM hash does not cover third-party JavaScript modules. The
Cloudflare account did not have R2 enabled at this milestone, and the WASM is
larger than the 25 MiB per-file Static Assets limit.

The stable eight laboratories, 22 intermediate challenge test cases, timeout,
local drafts and CLI remain in place. Follow-up milestones: self-hosted runtime
(after suitable storage is available), VFS, tracing and benchmarks.

## Environments

| Environment | Capabilities |
|---|---|
| Ruby Playground | Ruby editor, STDIN/STDOUT/STDERR, pinned WASM runtime, timeout, cancellation, examples |
| Orion Labs | Eight executable labs, including five Semi-Pro challenges with explicit objectives and hints |
| Orion Test Bench | Multiple input/output cases per lab, independent Ruby VM per case, pass/fail report, duration, timeouts and locally stored progress |
| File Lab | Local file magic, entropy, SHA-256 and SHA-512 without server upload |

**Semi-Pro challenge series:** EXP-004 HTTP header audit; EXP-005 JSONL aggregation;
EXP-006 IPC frame validation; EXP-007 frequency index; EXP-008 SHA-256 integrity.

EXP-002 and EXP-003 in the browser demonstrate concepts and data structures.
Actual OS processes, UNIX pipes and native IPC remain limited to the local Orion CLI.

## Editor and privacy

- **Save** writes the current code to browser localStorage only on explicit click.
- **Load** restores a saved draft for the current lab or the scratch playground.
- **Import / export** use browser File and Blob APIs with no network transfer.
- Only completed lab IDs are automatically persisted to browser localStorage.
- Clearing site data removes local drafts and progress. No account, telemetry or cloud sync.

Never paste secrets or genuinely malicious code into the playground: Web Workers
and WebAssembly provide operational separation and termination, not a
security-grade sandbox. The external WASM module is pinned to the
`@ruby/wasm-wasi@2.10.1` and `@ruby/3.4-wasm-wasi@2.10.1` packages on jsDelivr.
Avoid relying on its CDN integrity or on browser-side tests for formal certification.

## Constraints and verification

- Source <= 8,000 chars; STDIN <= 4,000 chars per test.
- Test suite: 1 to 6 cases, each executed in a fresh WASM Ruby VM, 9s runtime
  timeout per case, 75s cold-start timeout.
- Result output is capped at 12 KiB per channel.
- Only local browser File Lab analysis (up to 8 MiB), using WebCrypto SHA digests.
- DOM output uses `textContent`; JavaScript's `eval` and `innerHTML` are not used.
- Strict CSP, no arbitrary server-side code execution; runtime Worker is disposable.

Test cases are shipped client-side to support education. They are **not
secret or tamper-resistant**, and completion records can be modified by the user.

## Local development and tests

```bash
cd Ruby/Ruby-Orion/web
ruby scripts/validate_site.rb
ruby scripts/build-worker.rb
node --check assets/studio.js
node --check assets/bench.js
node --check assets/ruby-worker.js
node --check dist/worker.mjs
python3 -m http.server 8080
```

In the browser, `/?selftest=1` checks Ruby runtime startup and
`/?benchtest=1` executes the EXP-001 suite, setting the hidden
`#bench-selftest` marker to `passed` on success.

CI currently runs the native CLI on **Linux / Ruby 3.3 and 3.4** and the
Studio validator on **Linux / Ruby 3.4**. Windows validation is pending:
the containing repository is named `The-Workshop.` (with a trailing dot),
which prevents GitHub Actions Windows from creating its checkout workspace.
Do not treat that omission as a Windows compatibility claim.

Reference solutions for the five intermediate challenges are under
`web/test/reference/` and are tested on native Ruby by CI. They are not
included in the public static-asset bundle.

## Deployment

Independent Cloudflare Worker:
https://orion.wolfpackworkshop.workers.dev/

The build tool generates `dist/worker.mjs`, a standalone static bundle.
GitHub pushes and merges do not deploy automatically. Deploy the verified
bundle manually with least-privilege authorization.

## Future hardening

- Self-host and integrity-pin the Ruby/WASM interpreter rather than depending
  on third-party CDN availability.
- Test multiple browser engines and lower-memory devices.
- Add optional local multi-file projects, error annotations and more robust
  diagnostics while keeping the native process supervisor private.

Reference: https://ruby.github.io/ruby.wasm/
