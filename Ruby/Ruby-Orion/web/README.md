# 💎 Ruby Orion Studio v0.4.1 · Mintaka

**The Workshop Ruby Initiative · 4 interactive environments · CRuby 3.4 + WebAssembly**

Ruby Orion Studio is a browser-based Ruby engineering workbench focused on guided
practice, repeatable tests and **locally controlled execution**. No Ruby program is
executed on the Cloudflare Worker.

## Estado de produção: Mintaka v0.4.1 como Studio padrão

**Domínio oficial:** https://orion.wolfpackworkshop.workers.dev/  
**Contingência v0.4.0:** https://orion.wolfpackworkshop.workers.dev/legacy/  
**Override explícito:** `/?engine=v0.4.0`  
**Bancada Mintaka:** `/mintaka/`

Desde a promoção controlada de 2026-11-30, a raiz usa o
`OrionExecutionFacade` first-party em `mintaka-0.4.1` para Playground
e Test Bench. O HTML v0.4.0 e seus scripts/dados históricos são
preservados na rota `/legacy/`, **sem fallback silencioso** se ocorrer
divergência de hash, falha de smoke ou quarentena.

O último aceite no Chromium, contra o domínio oficial, comprovou:
**8/8 laboratórios, 25/25 execuções (22 intermediárias e 3 básicas)**,
isolamento de `stdin`/constantes, dois watchdogs de ~9 segundos com
recuperação, botão Parar, erro Ruby sem quarentena, somente uma compilação
WebAssembly por sessão e **0 requisições externas**. `/mintaka/` também
foi revalidado. Os recursos históricos foram comparados por hash e CSP,
e o manifesto mantém `previous:null`.

- [Aceite da raiz e de /mintaka/](https://github.com/kingmaker-lab/The-Workshop./actions/runs/46445678761)
- [Aceite do runtime e da contingência](https://github.com/kingmaker-lab/The-Workshop./actions/runs/46445678716)
- [Runbook de promoção e rollback](runtime/PROMOTION_ROLLBACK.md)

**Distribuição:** o Wasm de 30.635.497 bytes é servido first-party por
dois fragmentos no Workers KV; R2 ainda não está habilitado. O fallback
operacional muda a rota padrão e **não** equivale a um `previous`
first-party aprovado. A v0.4.0 exige uma escolha explícita.

Os tópicos abaixo preservam a cronologia da fase experimental e das
versões anteriores.

## Histórico: etapa opt-in do Playground e Test Bench

**Prévia original (histórico):** https://orion-mintaka-ui-preview.wolfpackworkshop.workers.dev/mintaka/

During the pre-promotion milestone, the 0.4.1 UI integration was confined
to an **explicit separate route**. The historical / and /assets/* were
unchanged at that time. The opt-in page was generated from index.html
with dedicated CSP, test selectors and a link to Studio v0.4.0. No user-data upload, server-side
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

The default Studio promotion was subsequently accepted on 2026-11-30 in
Chromium. Broader cross-browser, low-memory and accessibility testing remain
future hardening objectives.

## Histórico: entrega do runtime first-party antes da promoção da interface

**Official origin:** https://orion.wolfpackworkshop.workers.dev/

At that milestone, immutable Mintaka runtime assets became first-party on
the official domain, while the main Studio still used the v0.4.0 executor.
The facade now routes the main Studio to Mintaka and the exact legacy HTML
to /legacy/, with the historical /assets/* files unchanged.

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

**Gate resolved:** The Playground/Test Bench integration and post-promotion
Chromium acceptance were completed later (see the current production status
above). This runtime-only milestone is retained for audit history.

## Histórico: empacotamento first-party do loader e CI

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

During the runtime-only milestone, the root still used the original v0.4
CDN worker. The root is now Mintaka; that previous worker is accessible
explicitly via /legacy/. The pinned runtime release manifest authorizes
current=0.4.1 against local trusted hashes. Historical build metadata
must not be confused with the runtime's live trust decisions.

Run: npm ci; npm run build:mintaka; npm run verify:mintaka;
npm run test:protocol; npm run test:browser.

## Histórico: pesquisa do protocolo orion-exec/1

These modules were originally staged without replacing the v0.4.0 interpreter:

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

**Deployment status now:** The coordinator and Worker are wired into the
root v0.4.1 Playground/Test Bench and remain independently available at
/runtime/acceptance/. The v0.4.0 HTML and executor are preserved at
/legacy/, but no separate first-party v0.4.0 runtime release is pinned;
`previous:null` intentionally prevents fictional internal rollback.

To run protocol tests locally:

```sh
cd Ruby/Ruby-Orion/web
node --test test/runtime-coordinator.test.mjs
node --check assets/runtime-coordinator.js
node --check assets/execution-worker.js
```

## Histórico: Orion Pro Foundation v0.4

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
security-grade sandbox. Mintaka loads pinned, verified first-party Ruby/Wasm
artifacts; the explicit v0.4.0 contingency still uses its historical CDN.
Neither browser-side checks nor the package pin amount to formal certification.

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

The historic selftest flags are for the v0.4 executor:
`/legacy/?selftest=1` and `/legacy/?benchtest=1`. The Mintaka default
is accepted through the real Playground/Test Bench controls in Chromium
(`npm run test:ui` with `ORION_UI_PATH=/`).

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

`scripts/build-worker.rb` generates the historical legacy bundle;
`scripts/build-mintaka-facade.mjs` generates the current three-module
Worker with default mode `mintaka-0.4.1`. GitHub commits do not deploy
automatically. Deploy the verified facade with least-privilege authorization.
For an explicit operational rollback, set `ORION_DEFAULT_ENGINE=legacy-0.4.0`
and follow [the rollback procedure](runtime/PROMOTION_ROLLBACK.md).

## Future hardening

- Evaluate replacing the first-party KV-sharded Wasm distribution with R2,
  including performance, transfer compression, consistency and operational cost.
- Test multiple browser engines and lower-memory devices.
- Add optional local multi-file projects, error annotations and more robust
  diagnostics while keeping the native process supervisor private.

Reference: https://ruby.github.io/ruby.wasm/
