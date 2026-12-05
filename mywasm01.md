# OpenSeadragon — `mywasm01.md`

**WebAssembly implementation review, 2026-12-04.** A one-off review of the W0
infrastructure (the plan's step W0 in `myviewer.md` §6): what exists, what was verified, the
gaps ranked, and the recommendations — delivered, not yet implemented. Re-check the code
before acting on any line reference below.

---

## 1. Scope and method

Reviewed, end to end:

| Piece | Location |
| --- | --- |
| Shared C-ABI (`osd_alloc`/`osd_free`, last-error, `osd_abi_version`) | `rust/osd-abi` (rlib) |
| Core module (exports only a packed-semver `version()`) | `rust/osd-core` (cdylib → `osd_core.wasm`) |
| Loader (per-URL cache, ABI gate, status, fallback modes) | `src/wasm/loader.ts` |
| Build pipeline (optional cargo, wasm-opt, staging) | `scripts/build-wasm.mjs` |
| Tests | `test/modules/wasm-core.ts`, Rust unit tests |
| Wiring | `src/index.ts` (import), `src/viewer.js` (`$.prepareWasm`), `src/openseadragon.js` (DEFAULT_SETTINGS), `types/index.d.ts` (`wasmStatus`/`WasmMode`/`Options.wasm`), the private bridge (`prepareWasm`) |

Verified by running, on 2026-12-04:

- `npm run build:wasm` → **`osd_core.wasm` 13,803 B raw / 6,235 B gzipped** (bundlesize budget: 60 kB gz, `optional: true`)
- `npm run test:rust` → `cargo fmt --all --check`, `clippy --workspace --all-targets -D warnings`, `cargo test` — all green
- The 12 loader tests (from the full `npm test` run; including the flaky-`auto` fix that landed as 907a02c4)

History: two commits carry W0 — `d6111c4f` (Rust workspace + build) and `29c639a5` (loader + options).

## 2. Current state

W0 is done and green. **No feature uses wasm yet** — `osd-core` exports only `version()`,
nothing in `src/` calls `loadCore` outside the tests, and `wasm: "auto"` (the default) means
`wasmStatus().core` stays `"off"` until a feature requests it. The W1 codecs, W2 image ops
and W3 tile math (myviewer.md) are all pending, so this review is about the foundation they
will sit on.

## 3. What's good (keep as-is)

- **Hand-rolled C-ABI instead of wasm-bindgen** — right call for a UMD bundle with no module
  loader; the `osd_abi_version()` gate means a stale or foreign file degrades to the
  TypeScript fallback instead of breaking the page.
- **Loader semantics are correct and tested**: one fetch+compile per URL, failed loads
  retried, `compileStreaming` with a content-type fallback to buffered compile, warn-once
  for `wasm: true`, silent for `"auto"`, `wasmStatus()` for diagnostics. The
  `document.currentScript` base-URL resolution documents its own limitation (bundled
  applications must set `wasmUrl`).
- **Build pipeline**: graceful skip without cargo (with actionable hints), a staging dir
  (`build/wasm/`) because `vite build` empties the outDir, an explicit wasm-opt feature list
  matching rustc's target features, and cdylib crates **auto-discovered** — W1 codec crates
  need zero build-script changes.
- **Size discipline in `rust/Cargo.toml`**: `opt-level = "z"`, LTO, 1 codegen unit,
  `panic = "abort"`, strip. 6.2 kB gzipped for the current module shows it works.
- **Rust quality**: SAFETY comments on every unsafe export, unit tests on the ABI round-trip
  and the last-error state machine, clippy-clean under `-D warnings`, `#[unsafe(no_mangle)]`
  with the 2024-edition lint.

## 4. Gaps and risks (ranked)

1. **No JS-side calling convention helper — and the biggest trap is memory detachment.**
   Every consumer must hand-roll: null-check `osd_alloc`, write the input, call, **re-read
   `memory.buffer` after the call** (if the module grows its memory mid-call, every
   pre-existing typed-array view over the old buffer detaches — reads silently yield
   nothing), decode `osd_last_error_ptr/len`, and free in a `finally` (wasm memory never
   shrinks; a skipped free is a permanent leak for the page). Today only the test hand-rolls
   this; W1 would fork N copies of it.
2. **The wasm budget is not enforced anywhere automatic.** `bundlesize` (with the optional
   60 kB entry) is a separate script, not part of `npm test`, and the CI workflows were
   removed from master. The JS gzip limit just got a manual 95 → 100 kB bump on the
   tile branch — the wasm budget should become self-enforcing before codecs land.
3. **`panic = "abort"` means any Rust panic traps mid-call.** Traps are recoverable at the
   JS boundary (the instance stays usable), but the in-flight allocation leaks unless JS
   frees in `finally` (see 1), and every export must be written panic-free (validate
   indices/lengths, no `unwrap`). There is no documented rule for this yet.
4. **The worker path is designed but unwired.** `LoadedWasmModule` documents "can be sent to
   a worker" — true (`WebAssembly.Module` is postMessage-able), but for W1 codecs the decode
   worker needs the *resolved* wasm base URL from the main thread (the worker is a Blob URL;
   relying on its document-inherited base URL is subtle), plus instantiation and its own
   last-error plumbing.
5. **Output-buffer conventions are undefined.** The ABI covers input allocation and errors
   only. W1 needs: who allocates output (JS pre-alloc with a size query, or module-alloc +
   pointer/len return), multi-buffer calls, and error-value ranges per function. Settling
   this before the first codec avoids an `ABI_VERSION` bump later (the loader already
   refuses mismatches — good).
6. Minor: the "WebAssembly is not available" message also fires when only `fetch` is missing
   (misleading); `coreStatus`/`warned` are process-global (last-write-wins across viewers —
   fine for diagnostics, worth a doc line); the wasm-opt feature list must track the pinned
   toolchain (1.98.1) when it moves — the script's comment says so, keep it in mind.

## 5. Recommendations (in order)

1. **Add `src/wasm/call.ts` before W1** — a small typed wrapper over the ABI: check
   `osd_alloc` for null, write the input, invoke, **re-fetch `memory.buffer` before reading
   any result**, decode the last error on the function's documented error value, free in
   `finally`. Add a regression test that forces memory growth mid-call (allocate an output
   larger than initial memory) — the one bug class the current tests cannot catch.
2. **Make sizes self-enforcing**: fold the wasm + JS bundle checks into `npm test` (or a
   `test:sizes` step it calls) — a few lines of Node against `build/wasm/` and
   `build/openseadragon/`, so the 60 kB wasm and 100 kB JS budgets fail the gate instead of
   drifting.
3. **Write the W1 ABI conventions into `rust/osd-abi`'s docs now** (output ownership, error
   ranges, the panic-free rule for exports); plan `ABI_VERSION = 2` only if an incompatible
   change proves unavoidable.
4. **Spec the worker path in `src/workers/protocol.ts`**: a message carrying the resolved
   base URL + the `WebAssembly.Module`, instantiation inside the worker, per-worker status.
   Parity tests can stay on the main thread.
5. **Keep the W1 sequence from the plan** (myviewer.md): spike (report-only) → per-codec
   crates → TypeScript twins + parity tests per function; decide the codecs-location
   question (§12: this repo vs an `openseadragon-codecs` package) early since it constrains
   the workspace layout. Once third-party codec crates enter, add `cargo-deny`/`cargo audit`
   to the Rust checks — the JPEG 2000 decision in particular has licensing landmines.
   (**Done 2026-12-05:** `rust/deny.toml`, optional step in `checkRust()`.)

## 6. Bottom line

The W0 infrastructure is well-built and fully verified. Its one real gap is that the hard
part — the JS↔wasm calling discipline (alloc, detachment, errors, frees) — lives only in a
test. Closing that with a shared helper (recommendation 1) plus automatic size enforcement
(recommendation 2) is what to do before the first codec lands.
