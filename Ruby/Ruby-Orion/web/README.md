# 💎 Ruby Orion Studio v0.4.0 + Mintaka v0.4.1 Runtime

**The Workshop Ruby Initiative · 4 interactive environments · CRuby 3.4 + WebAssembly**

Ruby Orion Studio is a browser-based Ruby engineering workbench focused on guided
practice, repeatable tests and **locally controlled execution**. No Ruby program is
executed on the Cloudflare Worker.

## Ruby Orion Mintaka 0.4.1 | Opt-in Playground + Test Bench

**Opt-in preview:** https://orion-mintaka-ui-preview.wolfpackworkshop.workers.dev/mintaka/

The 0.4.1 UI integration is an **explicit separate route**, not a default
Studio promotion. The historical / and /assets/* responses and CSP remain
unchanged. The opt-in page is constructed deterministically from index.html
with distinct CSP, an opt-in banner, stable `data-testid` selectors and a
clear link back to the stable Studio v0.4.0. No user-data upload, server-side
Ruby execution, Service Worker or automatic fallback.

Two first-party ES modules:
- `runtime/mintaka-ui/execution-facade.js` exposes a shared
  `OrionExecutionFacade`. It maps coordinator outcomes into
  `completed | runtime_error | timeout | cancelled | integrity_failure |
  runtime_unavailable | runtime_fault`, keeps request IDs/durations, and
  refuses any automatic legacy fallback for a security/integrity failure.
- `runtime/mintaka-ui/ui-adapter.js` handles BOTH the actual Playground and
  the Test Bench DOM interactions on /mintaka/. It intercepts Run/Stop in
  capture phase so the existing v0.4.0 UI scripts remain exactly as before.
  The same coordinator holds the session quarantine and compiled Wasm cache
  for the lifetime of the opt-in page. Each case uses a disposable worker.

`AbortSignal` support allows both Stop buttons to terminate an in-flight
Execution Worker without dropping the trusted WebAssembly.Module or the
quarantine. Only one Playground or Bench run is active at a time. The Bench
runs each selected laboratory's cases sequentially with clear per-case
`requestId`, `status`, `stdout/stderr`, duration and pass/fail report.

**Test count clarification:** the site has 8 labs. Five intermediate labs
contain 22 cases; the three starter labs have one case each, totaling
**25 actual case executions**, not 30. A full-site test navigates through
the 8 labs, rather than inventing a non-existent global 30/30 control or
publishing private reference solutions.

Local Chromium validation:

```sh
cd Ruby/Ruby-Orion/web
npm ci
ruby scripts/build-worker.rb
node scripts/build-mintaka-facade.mjs
node --test test/runtime-coordinator.test.mjs
node --test test/mintaka-execution-facade.test.mjs
node --test test/mintaka-facade.test.mjs
npm run test:ui
```

Remote preview E2E: `ORION_UI_ORIGIN=https://orion-mintaka-ui-preview.wolfpackworkshop.workers.dev npm run test:ui`.

The opt-in Test Bench uses the same sample/reference programs as the CI, but
reference solutions are read only from GitHub Actions and are **not served to
students/users as public runtime assets**.

The full v0.4.1 Studio promotion remains a separate milestone that requires
cross-browser evaluation, user-experience checks, compatibility testing,
repeat timeouts, and acceptance against the official Orion domain.

## Mintaka v0.4.1 | Cloudflare first-party runtime published (runtime only)

**Official origin:** https://orion.wolfpackworkshop.workers.dev/

The immutable Mintaka runtime assets are first-party on the **official Orion
domain**. The **main Studio stays on the existing v0.4.0 executor**: a dedicated
additive Worker facade imports the legacy v0.4 implementation unchanged and
routes only the new /runtime/* paths to Mintaka.

The Cloudflare account has R2 disabled (API 10042). A separate Workers KV
namespace `ruby-orion-mintaka-runtime-v041` stores two verified WASM shards:
16,777,216 and 13,858,281 bytes. This is a first-party KV alternative,
**not R2**, and must be evaluated for operational scalability.

The one-time scheduled importer checked the full SHA-256
`4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878`
and all 30,635,497 bytes **before** storage. Its Cloudflare cron was disabled
after the successful 2026-11-30 import. It exposes **no public ingestion API**.

Official routes:
- `/runtime/releases.v1.json`: no-cache, current=0.4.1, previous=null.
- `/runtime/ruby-3.4-0.4.1.4b814fc9d13505ea5b4c.wasm`:
  200, application/wasm, Content-Length 30,635,497, immutable cache, SHA ETag.
- `/runtime/orion-execution-0.4.1.342f9f2773f6b8b955a5.js`:
  immutable first-party IIFE, digest and 109,910-byte size pinned.
- `/runtime/runtime-coordinator.js`: protocol and trusted-release coordinator.
- `/runtime/acceptance/`: isolated same-origin browser acceptance harness.

**Official-domain acceptance:** GitHub Actions run 46437516767 passed:
7 v0.4 resources byte-for-byte unchanged, 8/8 labs, 22/22 intermediate
cases, isolated Ruby VMs, 9-second timeout recovery, one WASM compilation,
same-size WASM/JS tamper quarantine and **44 first-party / 0 external
browser requests**. Previous=null means release fallback remains disabled.

The backend uses Workers KV, so evaluate read latency, per-request memory,
eventual consistency, KV operations and compression before treating this
transport as the long-term R2 replacement. Missing/malformed shards return
503 with no-store. Browser-side verification still checks the entire SHA-256
before WebAssembly.compile().

**Source rollback:** `dist/mintaka/legacy.mjs` is a complete,
CI-reproduced v0.4 Worker with byte-exact public responses verified by
`test/mintaka-facade.test.mjs` and official smoke. It is not claimed to have
identical source bytes to a previous hand-deployed Cloudflare bundle;
an incomplete earlier snapshot was removed from the branch.

**Remaining release gate:** The Studio UI itself still uses v0.4.0.
Promoting the full v0.4.1 Studio interface requires wiring Playground/Test
Bench to OrionRuntimeCoordinator and performing a separate UI/compatibility
acceptance. Do not equate first-party runtime readiness with root UI promotion.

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

The Wasm is now served first-party using KV on the official domain, while
production's **root v0.4.0 UI** continues to use its original pinned CDN
worker. The build metadata has approved=false because the full v0.4.1 UI
release is not promoted; the separately verified first-party runtime release
manifest authorizes current=0.4.1 against local trusted hashes.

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

**Deployment gate:** The v0.4.1 coordinator and Worker are available on
the official /runtime/acceptance/ route but NOT wired to the root v0.4.0
Playground or Test Bench. Both first-party JS and Wasm assets are now
verified in the official Worker. The **v0.4.0 fallback pin** is deliberately
unset because no separate first-party v0.4.0 loader exists; `previous:null`
prevents fictional rollback. Existing root v0.4.0 stays untouched.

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
