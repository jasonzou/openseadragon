# OpenSeadragon — `myviewer.md`

Two documents in one file:

1. **Part 1 — How to run and test.** Commands checked against `package.json` and `scripts/` on 2026-12-05 (aligned with `AGENTS.md`).
2. **Part 2 — Migration plan: JavaScript → TypeScript + Rust/WebAssembly.** Written as a proposal on 2026-12-03; **implemented** on `ts/types-to-src` (and related branches) by 2026-12-04. The phase tables below keep their historical "Done" notes. §14 records the 2026-12-05 audit and follow-up fixes.

> **Test runner: Vitest (since 2026-12-03).** The suite in `test/modules/` uses the native Vitest API
> (`describe`/`test`/`expect`) in headless Chromium. QUnit, Puppeteer, nyc, `test/test.html` and
> `test/coverage.html` are gone; `npm test`, `npm run coverage` and any CI go through Vitest.

---

# Part 1 — How to run and test

## Quick start

| I want to… | Command |
| --- | --- |
| install and build once | `npm install` (then `npx playwright install chromium` once) |
| run the test suite | `npx vitest run` (~40 s) |
| re-run tests while editing | `npm run test:watch` |
| run one test file, or tests by name | `npx vitest run navigator`, `npx vitest run -t "zoom"` |
| check everything before pushing (what CI runs) | `npm test` |
| serve the demo pages | `npm run dev` → `http://localhost:8001/test/demo/basic.html` |
| lint, type-check | `npm run lint`, `npm run typecheck` |

## Setup

Requires Node `^22.13.0 || >=24`; CI (when present) uses 24. Rust is optional: without `cargo` (or with `OSD_SKIP_WASM=1`), the WebAssembly build and Rust checks skip with a warning, and tests that need `.wasm` modules skip with the reason in their names.

```bash
npm install                           # also runs `prepare` -> `npm run build`, so build/openseadragon/ exists afterwards
npx playwright install chromium       # once: Vitest runs the tests in this browser
```

## Build

```bash
npm run build          # build-wasm (rust/ -> wasm/, skipped without cargo) + vite build (bundles, minified copy, images, wasm/) + node scripts/build-types.mjs (declarations)
```

Output lands in `build/openseadragon/` (`openseadragon.js`, `openseadragon.min.js`, `openseadragon.d.ts`, `images/`, and `wasm/` where Rust is installed).
`build` does not lint, type check or test. `npm test`, `npm run dev` and `npm run coverage` call `buildWasm()` and Vite's `build()` themselves; they never run `npm run build`.

## Run (dev server)

```bash
npm run dev
```

Serves the repository at `http://localhost:8001` and rebuilds `build/openseadragon/` when a source file changes
(the declarations are not rebuilt). Pages must be served, not opened via `file://`.

- Demo: `http://localhost:8001/test/demo/basic.html` (other demos under `/test/demo/`)

## Test with Vitest

Vitest (`vitest.config.mjs`, browser mode, Playwright Chromium) runs every file in `test/modules/*.ts`, found
automatically; there is no list to maintain.

```bash
npx vitest run                              # whole suite, once
npm run test:watch                          # re-run affected tests on change (= vitest)
npx vitest run navigator                    # one file (the argument is a file-name substring)
npx vitest run -t "zoom"                    # only tests whose full name matches
npx vitest run --browser.headless=false     # watch the browser window (needs a display)
```

- The tests import `src/` directly, through the same Vite plugins as the build, so source changes need no rebuild.
  They do need a build once: the navigation images come from `build/openseadragon/images/`, and
  `test/modules/bundle.ts` tests the published `build/openseadragon/openseadragon.min.js` (loaded in an iframe).
- `vitest.config.mjs` sets a 10 s limit per test (`testTimeout`), a 1024x768 viewport and **port 8001**.

### Port 8001

The IIIF fixtures under `test/data/` hard-code `http://localhost:8001`, so Vitest serves the tests on that port
(`api.port`, `strictPort`). It stops at once with `Port 8001 is already in use` if anything else listens there. Stop
`npm run dev`, `npm test` and any other test run first: they cannot run side by side.

## `npm test` (what CI runs)

`npm test` = `node scripts/test.mjs`, which runs in order:

1. `eslint`
2. script tests (`node --test scripts/build-types.test.mjs`)
3. namespace aliases up to date (`build-types.mjs --check-aliases`)
4. `tsc --noEmit -p tsconfig.json` (src) and `tsc -p tsconfig.test.json` (tests)
5. Rust checks (`cargo fmt --check`, `clippy -D warnings`, `cargo test`; skipped without cargo)
6. WebAssembly build (`buildWasm()`)
7. `vite build` + type declarations
8. bundle size (`scripts/check-bundle-size.js`, the `package.json` limits)
9. Vitest, the whole suite (`vitest run`)
10. dts checks (`tsc -p tsconfig.dts.json` + `tsd`)

```bash
npm test                                   # everything
npm test -- --module="navigator"           # Vitest limited to one top-level describe() block
```

The `--module` value is a top-level `describe()` name, case-sensitive: `navigator`, `Drawer-webgl`, `Multi-Image-canvas`,
`TileCache`, … A name that matches no test fails the run. The other steps, including the dts checks, always run in full,
so iterate with `npx vitest run` and run `npm test` before pushing.

## Coverage

```bash
npm run coverage                           # whole suite
npm run coverage -- --module=navigator     # one describe() block
```

Builds, then runs Vitest with Istanbul coverage (`@vitest/coverage-istanbul`, `test.coverage` in `vitest.config.mjs`) of
`src/**/*.js` and `src/**/*.ts`, and writes text, lcov and HTML reports to `coverage/` (`coverage/index.html`).

## Other useful commands

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint on `src`, `scripts`, `test/vitest`, `vite.config.mjs`, `vitest.config.mjs`. `test/modules` and `test/helpers` are not linted (the test type check covers them). |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.json` (src), then `tsc -p tsconfig.test.json` (the tests, see "Test types" below) |
| `npm run dts` | `dts:check` + `dts:smoke` (type declaration tests; needs a prior build, takes minutes) |
| `npm run bundlesize` | Enforce the limits in `package.json` `bundlesize` (needs a prior build; 100 kB gzipped / 400 kB raw; wasm modules optional when not built) |
| `npm run build:wasm` | Build the WebAssembly modules from `rust/` (one warning and nothing else without `cargo`) |
| `npm run test:rust` | `cargo fmt --check`, `clippy -D warnings`, `cargo test` in `rust/` (also run by `npm test`) |
| `npm run types:aliases` | Regenerate `types/index.d.ts` after an export change |
| `npm run bundlesize:visualize` | Explore what makes up the minified bundle |
| `npm run audit-dts` | Heuristic JS-vs-`.d.ts` diff (not part of `test` or CI) |
| `npm run package` | Grunt: zip/tar.gz into `build/releases/` |

Do not run `grunt publish` without a sibling `../site-build` checkout; it deletes and replaces that checkout's built files.

## Writing tests

- A test file is `test/modules/<name>.ts`: import `describe`, `test`, `expect` and the hooks from `vitest`, and wrap the
  tests in a `describe('<Module name>', …)` block (the name `--module` selects). Vitest picks the file up by itself.
- `test/vitest/setup.ts` runs first in every file: it sets `window.OpenSeadragon` from `src/index.ts` and loads the
  helpers in `test/helpers/` (`Util`, `testLog`, `MockSeadragon`, `TouchUtil`, `Dom`, `simulateMouse`).
- The tests use no jQuery. `Dom` (`test/helpers/dom.ts`) measures elements with jQuery 1.9's numbers (`size` is the
  content box, `offset` page coordinates, `position` relative to the offset parent) and builds fixtures (`appendTo`);
  `simulateMouse(element, type, init)` (`test/helpers/events.ts`) dispatches the mouse events jquery.simulate did. To
  move the focus, call `element.focus()`/`blur()`. `test/modules/test-helpers.ts` covers both. The demos in
  `test/demo/` still load jQuery from `test/lib/`.
- Tests render into `#test-fixture`, which the setup file replaces with an empty copy before every test.
- Assertions inside event handlers, timers or promise callbacks use `expect.soft(...)`, which records the failure on the
  running test. A throwing `expect` there can be swallowed by OSD's event code. Use plain `expect` in the test body.
- An async test is `async` and awaits its completion, typically
  `const { promise: finished, resolve: done } = Promise.withResolvers<void>();` … `await finished;`.
  `Util.timeWatcher(ms)` returns `{ done, finished }` and fails the test if `done()` is not called within `ms`.
- Use absolute fixture URLs (`/test/data/...`). OSD's decode worker is a Blob URL and resolves page-relative URLs against
  the document, not against the test file.
- Each file runs in its own page and is an ES module (strict mode): no state is shared between files, and assigning to an
  undeclared variable throws.
- `build/` and `coverage/` are generated and gitignored.

## Test types

The tests are TypeScript. Vitest only strips the types; `tsc -p tsconfig.test.json` (part of `npm run typecheck` and
`npm test`) checks them against the published declarations: `types/index.d.ts`, plus the converted classes from
`src/*.ts`.

- `OpenSeadragon` is the UMD global (`allowUmdGlobalAccess`), as on a page that loads the bundle. The helper globals
  (`Util`, `testLog`, `Dom`, `simulateMouse`, …) are typed in `test/types/globals.d.ts`; `types: []` keeps
  `@types/*` packages out.
- The config is `strict` except `noImplicitAny` and `strictNullChecks`: tests build ad-hoc mocks and event payloads,
  pass `null` on purpose and look up fixtures that are known to exist.
- `test/types/openseadragon.d.ts` augments the namespace with what tests reach but `types/index.d.ts` does not declare:
  internals, statics, namespace utilities and classes the tests register. It is never published.
- Where a call is valid JavaScript but `types/index.d.ts` rejects it, the line carries
  `// @ts-expect-error -- types/index.d.ts: <what is missing>`. Inputs that are invalid on purpose are marked the same way.
- Stand-in objects are cast once where they are made (`asTile({...})`, `{} as OpenSeadragon.ImageJob`), not at each use.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `Port 8001 is already in use` | Another dev server or test run is active. Stop it (see "Port 8001"). |
| `browserType.launch: Executable doesn't exist at .../ms-playwright/...` | Run `npx playwright install chromium`. |
| `Test timed out in 10000ms` | The per-test limit in `vitest.config.mjs`; usually an event callback that never fired, or a `done()` that is never called. |
| `no tests matched --module="…"` | The value must be a top-level `describe()` name, with the same case. |
| `Bundle` tests fail, or images 404 | No build yet: run `npm run build` (or `npm install`). |

---

# Migration plan: JavaScript → TypeScript + Rust/WebAssembly

_Written 2026-12-03 as a proposal. **Status (2026-12-05):** implemented — TypeScript phases 0–8, WASM W0–W2, and W3 profiled as no-go. Only `src/internal/namespace.js` remains JavaScript in the bundle path; `types/index.d.ts` is generated. See §14 for the audit and follow-up fixes. The phase tables below keep their historical Done notes from the conversion PRs._

_Checked against the working tree on 2026-12-03; §13 lists every correction made then. Test-runner wording: the suite was converted from QUnit to native Vitest the same day. `npm test -- --module=<describe name>` selects Vitest only (see Part 1)._

## 0. Summary

| Track | Goal | Shape |
| --- | --- | --- |
| **TypeScript** | All of `src/` in TypeScript; `types/index.d.ts` retired; every published declaration generated from source. | ~45 small PRs, one module (or one tightly coupled group) each, in dependency order. Runtime behaviour and the public API don't change. |
| **Rust/WASM** | Rust implements selected CPU-heavy *functions*: image codecs first, then pixel processing, then (experimentally) tile-selection math. | Separate `.wasm` files next to the bundle, loaded asynchronously and only when enabled. A TypeScript version of every function stays as the fallback and the test reference. The main bundle, its size limits and the synchronous `OpenSeadragon(...)` startup don't change. |

The tracks are linked by one rule: **a function moves to Rust only after its module is TypeScript.** The TypeScript signature is the contract the Rust code implements.

Non-goals:
- Rewriting classes, DOM, input, Canvas or WebGL code in Rust.
- Changing the ES5 output target during this migration (see the note at the end of §5).
- Breaking `$.Base.apply(this, args)` inheritance used by user plugins.

---

## 1. Inventory: what is left

38 JavaScript modules remain in the bundle, plus `openseadragon.js`, the namespace (last row). `profiler.js` is also still JavaScript but isn't in the build. Three modules are already TypeScript (`matrix3`, `point`, `rectangle`). "Style" is how the module defines its classes today. "Iter" counts `for…of` loops and spread elements (`[...x]`, `f(...x)`) with comments stripped; rest parameters are not counted. It matters for §2.1. "Async" is a hand count with no fixed definition: no formula reproduces all of its values, so read it as a rough indication of how async-heavy a module is, not as a number to diff against.

| Module | Lines | Exports on `$` | Style | Iter | Async | Test module |
| --- | ---: | --- | --- | ---: | ---: | --- |
| displayrectangle | 71 | DisplayRect | ES5, `Rect.apply` | 0 | 0 | `DisplayRect` |
| spring | 263 | Spring | ES5 | 0 | 0 | `spring` |
| priorityqueue | 353 | PriorityQueue | native class ×2 | 0 | 0 | none direct (`TypeConversion`) |
| placement | 138 | Placement (frozen enum + `properties`) | object | 0 | 0 | `Placement` |
| strings | 126 | functions via `$.extend($, …)` | object | 0 | 0 | `strings` |
| fullscreen | 149 | functions via `$.extend($, fullScreenApi)` | object | 0 | 0 | none direct (`Basic`) |
| eventsource | 332 | EventSource (mixed in by 8 classes) | ES5 | 0 | 2 | `EventSource`, `Events` |
| tilesource | 1,092 | TileSource (+ static `determineType`) | ES5, inherited via `apply` | 0 | 3 | `TileSource`, `TileSourceDynamicUrl`, `AjaxPostData`, `Formats` |
| tmstilesource | 145 | TmsTileSource | ES5 `apply` | 0 | 0 | `TmsTileSource` |
| osmtilesource | 155 | OsmTileSource | ES5 `apply` | 0 | 0 | `OsmTileSource` |
| zoomifytilesource | 156 | ZoomifyTileSource | ES5 `apply` | 0 | 0 | `Formats` |
| iristilesource | 221 | IrisTileSource | ES5 `apply` | 0 | 1 | `Iris` |
| iiptilesource | 308 | IIPTileSource | ES5 `extend` | 0 | 1 | `IIP` |
| legacytilesource | 305 | LegacyTileSource | ES5 `apply` | 0 | 0 | `LegacyTileSource` |
| dzitilesource | 382 | DziTileSource | ES5 `apply` | 0 | 0 | `DziTileSource` |
| iiiftilesource | 731 | IIIFTileSource | ES5 `apply` | 0 | 0 | `IIIF` |
| imagetilesource | 267 | ImageTileSource | native `class extends $.TileSource` | 0 | 0 | `ImageTileSource` |
| tilesourcecollection | 42 | TileSourceCollection | ES5 | 0 | 0 | `TileSourceCollection` |
| tile | 811 | Tile | ES5 | 0 | 4 | none direct (`TiledImage`, `TileCache`) |
| imageloader | 776 | ImageLoader, ImageJob, BatchImageJob | ES5 | 3 | 0 | `ImageLoader` |
| datatypeconverter | 934 | DataTypeConverter, `$.converter` (+ inline worker source) | native class ×2 | 3 | 8 | `TypeConversion` |
| tilecache | 1,858 | TileCache, CacheRecord, InternalCacheRecord | native class ×3 | **13** | **29** | `TileCache`, `TileCache failure regressions` |
| overlay | 502 | Overlay, OverlayPlacement, OverlayRotationMode | ES5 | 0 | 0 | `Overlays` |
| drawerbase | 494 | DrawerBase (getters, static `isSupported`) | **native class** | 0 | 3 | `Drawer-…` |
| htmldrawer | 329 | HTMLDrawer (registers converter edges) | native `extends DrawerBase` | 0 | 0 | `Drawer-…` |
| canvasdrawer | 1,075 | CanvasDrawer | native `extends DrawerBase` | 3 | 0 | `Drawer-…` |
| webgldrawer | 2,138 | WebGLDrawer (+ inner WebglContextManager) | native `extends DrawerBase` | 6 | 0 | `Drawer-…` |
| control | 201 | Control, ControlAnchor | ES5 | 0 | 0 | `Control` |
| controldock | 224 | ControlDock | ES5 | 0 | 0 | none direct (`Controls`) |
| button | 638 | Button, ButtonState (EventSource mixin) | ES5 | 0 | 0 | `Button` |
| buttongroup | 158 | ButtonGroup | ES5 | 0 | 0 | none direct |
| referencestrip | 611 | ReferenceStrip | ES5 | 0 | 0 | `ReferenceStrip` |
| viewport | 1,842 | Viewport | ES5 | 0 | 0 | `viewport`, `Units` |
| world | 918 | World (EventSource) | ES5 | 5 | 6 | `World`, `Multi-Image-…` |
| tiledimage | 2,744 | TiledImage (EventSource, getters/setters) | ES5 | 7 | 3 | `TiledImage` |
| mousetracker | 3,822 | MouseTracker | ES5 | 0 | 0 | `Events`, `Cooperative Gestures` |
| navigator | 696 | Navigator (`Viewer.apply` + `$.extend(…, Viewer.prototype)`) | ES5 | 0 | 0 | `navigator` |
| viewer | 4,868 | Viewer (+ `$.determineDrawer` etc.) | ES5 | 1 | 0 | `Basic`, `ViewerRetrieval`, `Controls`, … |
| openseadragon | 3,101 | the namespace, `DEFAULT_SETTINGS`, utilities | ES5 | 2 | 8 | `utils`, `Polyfills` |

Modules marked "none direct" have no test file that targets them. Read the covering modules with `npx vitest run <file>` and add tests before converting them (§3, step 2).

---

## 2. Phase 0: fix the toolchain before converting more modules

These tasks touch only build and lint configuration. Do each as its own PR, before phase 1.

### 2.1 Turn on `downlevelIteration` in the ES5 transform (blocking)

**Problem, reproduced:** `osd:typescript-es5` in `vite.config.mjs` calls `ts.transpileModule` with `target: ES5` and no `downlevelIteration`. In that mode TypeScript compiles `for (const v of set)` to an index loop and `[...set]` to `__spreadArray([], set, true)`. **Both produce empty results for `Set`/`Map`**, with no error, and `npm run typecheck` (which checks with target ES2019) won't flag it either. Reproduced on 2026-12-03 with the repo's TypeScript 5.9.3 and the plugin's exact options: `for (const v of new Set([1,2]))` and `[...new Set([1,2])]` both return `[]`, `[...new Map([[1,'a']])]` returns `[]`, and `[..."ab"]` throws `Cannot use 'in' operator to search for '0' in ab`. Arrays and object spread lower correctly. `transpileModule` reports no diagnostic; a type check at target ES5 would report `TS2802` on every such site, but nothing runs one.

`matrix3`, `point` and `rectangle` don't iterate, which is why this hasn't shown up. The exposure today is small and specific: one site iterates a `Map` (`datatypeconverter.js`, `for (const [, entry] of _pendingConversions)`), `webgldrawer` spreads an array iterator five times (`[...Array(n).keys()]`), and `canvasdrawer` iterates `.entries()` once. The modules with the most iteration sites are `tilecache` (13), `tiledimage` (7), `webgldrawer` (6) and `world` (5); their array loops lower correctly today, but the first `Set` or `Map` added to one of them after conversion would silently do nothing. Rather than audit each site now and again after every change, fix it once in the build.

**Fix:**
1. In `typescriptEs5()` → `compilerOptions`, add `downlevelIteration: true`. This uses `Symbol.iterator` at runtime, which every browser in `.browserslistrc` (`defaults`) has.
2. Add `importHelpers: true` with `tslib`, so `__extends`, `__awaiter`, `__generator`, `__values`, `__read` and `__spreadArray` are emitted once instead of in every module. It should only need to be a devDependency, since Vite should inline it into the bundle: confirm that the UMD output contains no `require("tslib")`. Run `npm run bundlesize` before and after, and keep the change only if the bundle gets smaller (expected once ≥3 modules use helpers).
3. Add a regression test (`test/modules/es5-lowering.ts`, suite `ES5Lowering`) that runs a TS-only helper iterating a `Set`, spreading a `Map` and spreading a string. That needs a small TS module in the bundle; `src/internal/iter.ts`, used later by `tilecache`, is a natural place.

**Done on 2026-12-03 (branch `ts/p0-downlevel-iteration`, PR #1 in §10):**
- Step 1 is in. Step 3: `src/internal/iter.ts` (`toArray` = spread, `firstOf` = `for…of`) and `test/modules/es5-lowering.ts` (5 tests: `Set`, `Map` entries/keys/values, strings incl. an astral character, generators, `for…of`). Without the flag all 5 fail (empty arrays; `Cannot use 'in' operator … in ab`); with it they pass. Vitest runs the same `osd:typescript-es5` plugin, so the test exercises the real lowering. `iter.ts` reaches the bundle only once a bundled module imports it: `src/internal/` modules are not listed in `src/index.ts` (see AGENTS.md).
- The flag alone leaves today's bundle byte-identical (apart from the banner): no bundled TS module iterates yet, so the fix had no runtime exposure to change.
- Step 2 **deferred**. Measured with `iter.ts` bundled as the only helper user: `tslib` 2.9.1 is inlined (no `require("tslib")`), but because the build runs with `treeshake: false` the *whole* helper library is included, so `importHelpers` made `openseadragon.min.js` larger, 366,039 vs 365,974 B (90,837 vs 90,817 B gzipped). Re-measure when ≥3 bundled modules emit helpers, or once tree-shaking can be enabled for `tslib` alone.
- Step 2 **done in PR #13 (`ts/iip-iris`, 37143a08), without the tslib package:** with six modules emitting `__extends` the copies cost more than the helpers, but bundling the real `tslib` would still add all of it (`treeshake: false`). Instead `osd:typescript-es5` compiles with `importHelpers` and resolves `"tslib"` to `src/internal/tslib.ts`, which holds only the helpers in use (`__extends`, `__values`, `__read`, `__spreadArray`, copied from tslib, 0BSD). A source that needs a helper not in that file fails the build with a message naming it — copy the helper from tslib. `openseadragon.min.js` 371,402 → 369,025 B (92.89 → 92.59 kB gzipped); every further `extends` conversion now costs nothing for the helper.

### 2.2 Lint rules for TS-only traps

Add to the `.ts` block of `eslint.config.js`:

| Rule | Why |
| --- | --- |
| `no-restricted-syntax` for `PrivateIdentifier` (`#field`) | Under ES5, TS lowers `#p` to a module-level `WeakMap` with get/set helpers. It is slower, and plugins can't reach those fields. Use the TS `private` keyword. |
| `no-restricted-syntax` for `TSEnumDeclaration` | TS `enum` adds reverse-mapping keys (`Placement[0] === "CENTER"`), which changes `Object.keys` and breaks the `properties` table in `Placement`. Use `as const` objects (§4.3). |
| `@typescript-eslint/no-explicit-any`: warn | Allows `any` during conversion but keeps the count visible. Tighten after phase 8. |
| `@typescript-eslint/ban-ts-comment` with `ts-expect-error` + description allowed | Temporary holes must explain themselves. |

**Done on 2026-12-03 (branch `ts/p0-eslint-rules`, PR #2 in §10):** a block in `eslint.config.js` for `src/**/*.ts` only (the code lowered to ES5; the Vitest harness in `test/vitest/` is not). typescript-eslint 8.74's `recommended` already had `ban-ts-comment` on and `no-explicit-any` as an *error*, so the change is: the two `no-restricted-syntax` bans with the reasons above as messages; `no-explicit-any` relaxed to `warn`; `ban-ts-comment` options pinned (`ts-ignore` and `ts-nocheck` banned, `ts-expect-error` needs a description of at least 10 characters). The current sources pass with no warnings. Each rule was checked against a probe file: `#field` declaration and access, `enum`, `any`, `@ts-ignore`, `@ts-expect-error` with no or a short description are reported; one with a longer description is not.

### 2.3 Accessors are non-enumerable after ES5 lowering

TS lowers `get x()` to `Object.defineProperty(Proto, "x", { get, set, enumerable: false, configurable: true })`, while methods stay enumerable assignments. **`$.extend` copies own enumerable properties (accessors included, but only enumerable ones), so TS accessors are not inherited** by `$.extend`-style subclasses. Native `extends` keeps them.

Where this matters:
- `TileSource`, `EventSource`, `Viewer`, `ControlDock`, `Rect`: these are copied with `$.extend` (`TileSource` and `EventSource` each into 8 prototypes, `ControlDock` into `Viewer`, `Viewer` into `Navigator`, `Rect` into `DisplayRect`). Don't add getters or setters to them while any `$.extend`-based subclass or mixin user remains (including external plugins: treat as permanent for `TileSource` and `EventSource`).
- `TiledImage` already has getters/setters in its prototype literal (eight: `crossOriginPolicy`, `lastDrawn`, `flipped`, `wrapHorizontal`, `wrapVertical`, `debugMode`, `opacity`, `compositeOperation`). Nothing extends `TiledImage` in `src/`, so converting them to class accessors is safe. Note it in the PR in case plugins copy its prototype. **With `keepAccessorsEnumerable` (next point) it is safe without qualification.**
- **A prototype literal's accessors are enumerable, so `$.extend` copies them.** `Tile` (T4.1) had nine such pairs; the new `keepAccessorsEnumerable(Class)` (`src/internal/inherit.ts`) makes the lowered accessors enumerable again, and a shape test checks that an `apply` + `$.extend` subclass still reads `cacheKey`. `TiledImage` (T7.3b) needs the same call. Cost for `Tile`: 0.27 kB raw / 0.09 kB gzipped.
- `DrawerBase` getters (`canvas`, `element`, `defaultOptions`) are inherited by native `extends`, which keeps accessors. That's fine.

### 2.4 Extend `build-types.mjs` for modules that aren't classes

Today `inlineGeneratedDeclarations()` only accepts the class pair:
```
var Foo: typeof TS$Foo;
type Foo = TS$Foo;
```
and throws when it is missing. Enum objects (`Placement`, `ButtonState`, `ControlAnchor`, `OverlayPlacement`, `OverlayRotationMode`) and namespace functions (`strings`, `fullscreen`, later `openseadragon.js`) need:
- **value-only alias** `var getString: typeof TS$getString;` (no `type` line), for functions;
- **enum alias**, same as the class pair. The TS source exports both `const Placement` and `type Placement`, and the emitted `export declare const Placement: …; export type Placement = …;` becomes `const Placement: …; type Placement = …;` inside the namespace once `readDeclarations()` strips `export declare`.

**Done for generic classes (T1.3):** the alias pair may carry type parameters (`type PriorityQueue<K = any, V = any> = TS$PriorityQueue<K, V>;`) and be followed by an alias namespace (`namespace PriorityQueue { type Node<K, V> = TS$PriorityQueue.Node<K, V>; }`), which is replaced together with the pair.

**Done (T1.4, `ts/placement`):** the `type` line is optional (value-only alias for a function), a `type` line alone is accepted (an interface exported next to a value, e.g. `PlacementProperties`), and one import may list several aliases of a source: the source is inlined once at its first alias and the others are dropped. `scripts/build-types.test.mjs` (`node --test`, 7 cases) covers each form; it runs as `npm run test:scripts` and in `npm test`. The output for the existing modules was byte-identical before and after.

Change the marker match so the `type` line is optional, and add a `scripts/build-types.test.mjs` (Node `--test`) case for each form. Settle this in the `placement` PR (phase 1) so every later non-class module reuses it.

**Done (T3.1, `ts/tilesource`):** a TS source may name the types of unconverted modules through its namespace import (`$.Viewer`, `$.ImageJob`); `readDeclarations` drops that qualifier from type references (AST-based, comments untouched), since the declarations are inlined into the namespace. Also fixed the diagnostics formatter (`getCanonicalFileName`). 9 cases in `build-types.test.mjs`; output for earlier modules unchanged.

**Done (T3.5, `ts/iiiftilesource`):** `readDeclarations` refuses a declaration the source does not export (tsc emits one when a public member uses it, plus an `export {};` marker that used to end up as `{};`): inlined, it would silently become a public namespace member. Inline such types in public members, export them on purpose, or keep them in `@internal` members. 10 cases in `build-types.test.mjs`.

It also has to handle a module with several exports (§4.6). The loop replaces *every* alias pair with *all* top-level declarations of that source's `.d.ts`, so two aliases for one file (say `TileCache` and `CacheRecord`) would inline the same classes twice and fail the final duplicate-identifier check. Inline each source once and drop the remaining alias pairs for it.

### 2.5 Baselines (record them in the PR description)

- `npm run bundlesize` (gzipped/raw for `openseadragon.min.js`).
- `npm test` pass count, and `npm run coverage` per-module line coverage from `coverage/index.html`.
- `npm run audit-dts` output (expected differences).
- Manual perf pages, served by `npm run dev`: `test/demo/drawerperformance.html`, `test/demo/memorycheck.html`, `test/demo/tilecache-pipeline-audit.html`, `test/demo/collections/`. Record FPS/time to first full render at a fixed window size. These numbers gate the Rust steps (§8).

**Recorded on 2026-12-03** at commit `c8e5428b` (branch `ts/p0-inherit-baselines`: master + PR #1 + `inherit.ts`), measured in a clean worktree so uncommitted work in the main checkout was not counted. Node 26.13.1, Chromium from `@vitest/browser-playwright`.

| Baseline | Value |
| --- | --- |
| `openseadragon.min.js` | 364,927 B raw; 91.01 kB gzipped by `npm run bundlesize` (limits 375 kB / 95 kB); 90,409 B with `gzip -9` |
| `openseadragon.js` (unminified) | 1,049,672 B |
| `npm test` suite | 46 files, 523 tests, all passing, 40.5 s |
| `npm run audit-dts` | src: 118 top-level symbols, 560 prototype members. d.ts: 231 top-level declarations, 1,366 class members. Missing from `types/index.d.ts`: 19 top-level (e.g. `console`, `Promise`, `type`, `isFunction`, `determineDrawer`, `TileSourceCollection`), 26 class members (e.g. `DrawerBase.clear`, `MouseTracker.havePointerEvents`, `WebGLDrawer.initShaderProgram`, `Viewer.openDzi`). In the d.ts but not found in src: 3 (`fullScreenApi`, `InternalCacheRecord`, `Node`; heuristics). |
| Coverage | `npm run coverage` (Istanbul, 523/523 passing): lines 76.4% (7,579/9,919), statements 76.5%, branches 66.5%, functions 75.7%. **Below the ~70% line target of §3 step 2** (add tests first, against the JS): `fullscreen` 25.8%, `referencestrip` 45.2%, `tile` 49.5%, `dzitilesource` 59.4%, `openseadragon` 60.3%, `tilecache` 68.0%, `mousetracker` 68.8% (`profiler.js` 0%, not in the bundle). 70–80%: `drawerbase` 70.6, `iristilesource` 71.7, `canvasdrawer` 72.0, `datatypeconverter` 72.8, `viewer` 76.1, `webgldrawer` 77.0, `iiptilesource` 77.6, `tilesource` 79.2, `navigator` 79.6. 80–99%: `controldock` 80.0, `viewport` 82.3, `iiiftilesource` 82.6, `spring` 83.9, `button` 85.4, `world` 86.4, `priorityqueue` 87.9, `tiledimage` 88.9, `overlay` 91.4, `buttongroup` 92.9, `imageloader` 93.3, `eventsource` 93.5, `zoomifytilesource` 94.3, `imagetilesource` 95.7, `htmldrawer` 96.1, `legacytilesource` 98.5, `rectangle` 99.5. 100%: `control`, `displayrectangle`, `matrix3`, `osmtilesource`, `placement`, `point`, `strings`, `tilesourcecollection`, `tmstilesource`, `internal/*`. (Note: coverage must run from a checkout with its own `node_modules`; a symlinked one makes the browser fail to load `@vitest/coverage-istanbul/browser` and every file reports 0%.) |
| Perf pages | **Not recorded yet.** Needs a person on real hardware: the pages load remote images and their FPS needs interaction; headless Chromium with software WebGL would not give a meaningful gate for §8. |

### 2.6 A shared helper for `apply`-style super calls

A derived class cannot swap `super()` for `Base.call(this, …)`: TypeScript reports `TS2377` (constructors for derived classes must contain a 'super' call) and `TS17009`. Outside `extends`, `Base.call(this, …)` is accepted but untyped. For mixins into classes that don't `extends` the base (§4.4), add `src/internal/inherit.ts`:

```ts
/** @internal Calls an ES5-lowered class as a function, for mixins. */
export function callAsFunction<T>(Ctor: abstract new (...args: never[]) => unknown, self: T, args: unknown[] = []): void {
    (Ctor as unknown as (this: T, ...a: unknown[]) => void).apply(self, args);
}
```

This is a TS-only import with no side effects, so it doesn't need a line in `src/index.ts`. It is used for `EventSource` mixins (§4.4). It type-checks under the repo's strict options and accepts class constructors, including ones declared in `types/index.d.ts`; it rejects plain call-signature functions and does not check `args` or `self`.

**Done on 2026-12-03 (branch `ts/p0-inherit-baselines`, PR #3 in §10):** `src/internal/inherit.ts` exactly as above, with `test/modules/inherit.ts` (suite `Inherit`, 4 tests): a converted class as base (`Rect` → the `DisplayRect` pattern), a legacy mixin (`EventSource` → the `Viewer`/`World` pattern, handlers fire), the no-arguments default, and the type-level rejection of a plain function (a `@ts-expect-error` that `tsconfig.test.json` would report as unused if the call compiled). Note for §4.1/§4.4: a base constructor that calls its own prototype methods (`Rect` normalises the rotation through `getBottomLeft()` etc.) only works when the subclass copies the base prototype *before* calling it — which is the order `displayrectangle.js` already uses.

---

## 3. Checklist for converting one module (every PR)

1. **Branch:** `ts/<module>`.
2. **Coverage first.** Run `npm run coverage -- --module=<suite name>` and open `coverage/index.html` for the file. If it is under ~70% **(target)**, add tests to the existing `test/modules/*.ts` file (or a new one) **in a separate earlier PR**, against the JS version.
3. **Convert:** `git mv src/<m>.js src/<m>.ts`, then rewrite in the same commit series (keep the rename as its own commit so `git log --follow` works). Keep the license header and every JSDoc block: JSDoc is the docs site.
4. `src/index.ts`: change `import "./<m>.js";` to `import "./<m>";` **on the same line** (order matters).
5. `types/index.d.ts`: replace the hand-written declaration with the alias pair(s) + `import { X as TS$X } from "../src/<m>";`. Mark internals `/** @internal */`.
6. `test-dts/index.test-d.ts`: add or adjust `expectType` checks for every public member whose type changed or became stricter.
7. Run, in order:
   ```bash
    npm run lint && npm run typecheck
    npx vitest run <file>                    # quick loop, e.g. npx vitest run dzitilesource
    npm test                                 # full, before pushing
    npm run audit-dts                         # inspect, not gated
    npm run bundlesize
    ```
8. **Runtime-shape checks** (manually or in a test):
   - `typeof $.X === "function"` and `$.X.apply({}, [...])` doesn't throw, for any class that legacy code or plugins inherit via `apply`;
   - `Object.keys($.X.prototype)` still contains the public methods, for any class that is `$.extend`-copied; for a class converted with `extends`, exactly the keys it had before (see §4.2, `keepEs5PrototypeShape`), and `$.extend(Sub.prototype, $.X.prototype)` leaves `Sub.prototype.constructor === Sub`;
   - enum objects are still frozen and have the same keys.
9. PR description: baseline vs after for bundle size and test count, and any public type changes (a stricter type is a breaking change for TS users, so call it out for the changelog).

---

## 4. Patterns, with skeletons

### 4.1 Base class inherited with `apply` (TileSource, EventSource, Viewer)

```ts
import $ from "./openseadragon.js";

/** JSDoc kept from the JS version … */
export class TileSource {
    /** @internal */ _tileCache?: unknown;      // declare fields; no initializers unless the JS had them
    width!: number;
    height!: number;

    constructor(options?: TileSourceOptions) {
        // body moved verbatim, then typed
    }

    getTileUrl(level: number, x: number, y: number): string | (() => string) { /* … */ }

    static determineType(tileSource: TileSource, data: unknown, url?: string): typeof TileSource | undefined { /* … */ }
}
$.TileSource = TileSource;
```

With ES5 output this is `function TileSource(options) {…}` with prototype methods assigned (so they are enumerable), so legacy `$.TileSource.apply(this, [options])` + `$.extend(Sub.prototype, $.TileSource.prototype, {...})` keep working. **No accessors, no `#private`** (§2.2, §2.3).

### 4.2 Subclass of a converted base

```ts
export class DziTileSource extends TileSource { … }
```
This becomes `__extends(DziTileSource, _super)` + `_super.call(this, …)`. It is valid only when the base is an ES5 function. **A base that is still a native `class` must be converted first** (the `DrawerBase` rule, §5 phase 5).

**Every `extends` conversion must also call `keepEs5PrototypeShape(Derived)`** (`src/internal/inherit.ts`, found in T1.1). The lowered `__extends` inherits the base methods through the prototype chain and leaves an *enumerable* `constructor` on `Derived.prototype`, whereas the ES5 subclass had the base methods as own properties (copied with `$.extend`) and a non-enumerable `constructor`. `$.extend` copies own properties only (it warns "Could not copy inherited property" and skips the rest), so a plugin doing `$.extend(Mine.prototype, $.DziTileSource.prototype)` would lose every `TileSource` method and get `DziTileSource` as its `constructor`. The helper copies the enumerable members found up the chain (without overriding the subclass's own) and hides `constructor`; the chain stays, so `instanceof Base` becomes true where it used to be false. Call it right after the class, before `$.X = X;`.

### 4.3 Enum-like frozen object (Placement, ButtonState, ControlAnchor, OverlayPlacement, OverlayRotationMode)

```ts
export const Placement = $.freezeObject({
    CENTER: 0, TOP_LEFT: 1, TOP: 2, TOP_RIGHT: 3, RIGHT: 4,
    BOTTOM_RIGHT: 5, BOTTOM: 6, BOTTOM_LEFT: 7, LEFT: 8,
    properties: { 0: { isLeft: false, /* … */ }, /* … */ },
} as const);
export type Placement = Exclude<(typeof Placement)[keyof typeof Placement], typeof Placement.properties>;
$.Placement = Placement;
```
`types/index.d.ts` declared `enum Placement` until T1.4. Switching to a union of literal numbers keeps `OpenSeadragon.Placement.CENTER` (value) and `OpenSeadragon.Placement` (type) working. It drops enum-only reverse lookups, which don't exist at runtime anyway. Add `test-dts` cases for both uses. Note that `Placement.properties` exists at runtime (`src/placement.js`) but is missing from `types/index.d.ts` today; the `as const` type would expose it, which is a public type change to call out.

**As done in T1.4:** the `properties` table is asserted to `Readonly<Record<number, PlacementProperties>>` (a new exported interface) instead of keeping nine literal object types in the declaration; the alias imports both names. `$.freezeObject` had no declaration, now `freezeObject<T>(obj: T): Readonly<T>`. The test-only `namespace Placement { const properties }` augmentation in `test/types/openseadragon.d.ts` had to go (it would merge with the const). Enum member *types* (`OpenSeadragon.Placement.CENTER` in a type position) no longer compile — changelog.

### 4.4 Classes with the EventSource mixin (Button, World, TiledImage, Viewer, Navigator)

```ts
import { callAsFunction } from "./internal/inherit";
import { EventSource } from "./eventsource";

export interface World extends EventSource {}        // declaration merging: typed addHandler/raiseEvent
export class World {
    constructor(options: WorldOptions) {
        callAsFunction(EventSource, this);
        // …
    }
}
$.extend(World.prototype, EventSource.prototype);
$.World = World;
```

**A class that took a base's methods without running its constructor, or ran it only after configuring `this`** (IIPTileSource, T3.3; IIIFTileSource, T3.5, which ends with `callAsFunction(TileSource, this, [options])`) cannot use `extends`, which would run it. It mixes them in with `mixInMissing(Class, Base)` (`src/internal/inherit.ts`) after the class body — not `$.extend`, which would overwrite the class's own methods — and gets the base type from a merged `export interface Class extends Base {}`. It is not `instanceof Base`, as before.

### 4.5 Namespace functions (strings, fullscreen, later openseadragon.js)

```ts
export function getString(prop: string, ...args: unknown[]): string { … }
export function setString(prop: string, value: string): void { … }
$.extend($, { getString, setString });
```
`types/index.d.ts` then gets `var getString: typeof TS$getString;` (value-only alias, §2.4).

**As done in T1.5/T1.6:** one import line per source lists all its aliases (`import { getString as TS$getString, setString as TS$setString } from "../src/strings";`). A module whose members are computed at load time (fullscreen) exports each member as a typed `const` read from the computed object, plus the object itself; the computation is an `@internal` exported function taking its environment (`detectFullScreenApi(doc)`), so tests can drive every branch with a stub. Internal-only interfaces used by that function are `@internal` too, or `stripInternal` leaves them behind and they get inlined into the namespace.

### 4.6 Modules with several classes (imageloader, tilecache, overlay, button, control)

Export each class and alias each one separately in `types/index.d.ts` (this needs the multi-export handling in §2.4). Convert the whole file in one PR. Splitting a file into several modules is a separate, later refactor PR, because it changes the `src/index.ts` order.

### 4.7 Inline worker source (datatypeconverter)

`getIBWorker()` builds the worker from a template string, so that code is neither linted nor type-checked. In the `datatypeconverter` PR, move it to `src/workers/image-worker.ts` and inline it at build time (Vite `?worker&inline`, which emits a Blob-URL worker; **verify** it works with the UMD lib output, otherwise a 20-line `osd:inline-worker` plugin that transpiles with `ts.transpileModule` and inlines the string). This is also where the WASM decode operation goes in W1.

**Done 2026-12-03 (branch `ts/decode-worker`), ahead of T4.3:**
- `src/workers/image-worker.ts` holds the worker, `src/workers/protocol.ts` the message types (types only, erased at runtime, so both sides share them), `src/internal/worker-source.ts` the TS-only accessor for the inlined source, and `src/internal/virtual-modules.d.ts` the ambient declaration of the virtual module.
- The `osd:inline-worker` plugin in `vite.config.mjs` transpiles the worker with `ts.transpileModule` and serves it as `virtual:osd/image-worker`, whose default export is the source as a string; `src/datatypeconverter.js` creates the worker from a Blob URL as before. A missing plugin is a build error, not a silently broken worker, and the plugin refuses a worker that imports or exports anything (the worker is a classic script).
- **`?worker&inline` was not used:** it bundles the worker separately and inlines it as a base64 data URL, which the UMD output cannot use and which costs a third more bytes than the source it carries.
- **The worker is not lowered to ES5** (ES2019 instead): it only runs where `Worker`, `fetch` and `createImageBitmap` exist, and lowering its `async` functions would buy nothing but generator helpers. Measured: 1.6 kB of source at ES2019, 5.3 kB at ES5.
- **The comments are dropped** from the inlined source, like the minifier drops them from the rest of the bundle: inside a string they would survive it, and the license header alone would cost 1.2 kB.
- `src/datatypeconverter.js` was an ES module until T4.3 (it imported the source and brought its own namespace import); since T4.3 it is TypeScript and the special case is gone from `eslint.config.js`.
- Tests: `test/modules/image-worker.ts` (7 tests) runs the inlined source in a worker of its own: blob, bytes and fetch decoding, a failed fetch, an unknown op, undecodable data.
- Size: `openseadragon.min.js` 366,218 → 366,740 B, gzip -9 90,905 → 91,018 B (+0.12%); `npm run bundlesize` 91.64 kB gzip / 366.74 kB raw.

---

## 5. TypeScript phases, per module

Each row is one PR unless marked "group".

### Phase 1: patterns and small modules
| PR | Module | Specific notes |
| --- | --- | --- |
| T1.1 | `displayrectangle` | `class DisplayRect extends Rect`. Rect is already TS/ES5, so this is the first TS→TS subclass. **Done 2026-12-03, branch `ts/displayrectangle`:** generated declaration identical to the hand-written one; found and fixed the `extends` prototype-shape problem (§4.2); a DisplayRect is now `instanceof Rect` (changelog). Clean-worktree `npm test`: 46 files, 526 tests; `openseadragon.min.js` 364,927 → 366,184 B (91.01 → 91.52 kB gzipped), mostly the inline `__extends` helper, which every `extends` module will repeat — re-measure `importHelpers` (§2.1) when the tile sources start. |
| T1.2 | `spring` | Used by `Viewport` (`centerSpringX/Y`, `zoomSpring`). Pure math; add tests for `update()` with fixed timestamps if coverage is thin. **Done 2026-12-03, branch `ts/spring`:** typed constructor unchanged, legacy `(initialValue, config)` form kept at runtime via the implementation signature; `TSpringObj` now generated (`_logValue` internal); `prototype.constructor` is `Spring` instead of `Object`. Needed `extend(...objects)` in `types/index.d.ts` (was declared with no parameters) and the private `$.console` in the `src/openseadragon.d.ts` bridge — **the bridge is where private namespace members used by converted modules go.** Tests 2 → 8. `openseadragon.min.js` 366,212 B (91.51 kB gzipped). |
| T1.3 | `priorityqueue` | Native classes → TS. No dedicated test file: **add `test/modules/priorityqueue.ts`** first (used by the converter's shortest-path search). **Done 2026-12-03:** tests first on branch `tests/priorityqueue` (14 tests, 100% lines / 87.9% branches of the JS), which found and fixed `containsKey` comparing the key against node *values* (changelog); conversion on `ts/priorityqueue`. `PriorityQueue.Node<K, V>` keeps its public type through a `declare namespace` merged with the class (the runtime `Node` class is checked against it); heap internals are `@internal`; the generic defaults stay `any` (eslint-disabled with a reason). Was a native class, is now an ES5 constructor (shape test added). Needed the `build-types.mjs` extension for generic alias pairs plus a nested alias namespace (§2.4). `openseadragon.min.js` 366.67 kB (91.59 kB gzipped). |
| T1.4 | `placement` | First enum (§4.3) and the `build-types.mjs` extension (§2.4). **Done 2026-12-03, branch `ts/placement`:** build-types extension + unit tests first (bf188ee6), then two Placement shape tests on the JS (keys in order, frozen; the existing test file already covered values and flags), rename, conversion. Public type changes in the changelog: `Placement.properties` and `PlacementProperties` declared, `freezeObject` declared, enum member types gone. `openseadragon.min.js` 366,661 B (91.58 kB gzipped). |
| T1.5 | `strings` | First namespace-function module (§4.5). **Done 2026-12-03, branch `ts/strings-fullscreen`:** `getString(prop, ...args)` now declares its replacement arguments (three `@ts-expect-error` markers in tests removed); two placeholder tests added first. Found, not fixed: `Errors.IIIF` (iiiftilesource.js) is not in the string table, so that error has an empty message. |
| T1.6 | `fullscreen` | Browser-prefixed API detection. Type the vendor-prefixed members with a local interface, not `any`. Add direct tests (stub `document.fullscreenEnabled`). **Done 2026-12-03, branch `ts/strings-fullscreen`:** tests first (standard API with stubbed `document.exitFullscreen`/`fullscreenElement`; 32% of the JS, the prefixed branches are unreachable in Chromium), then `detectFullScreenApi(doc)` made them testable: 98.6% lines, 100% branches. Public changes (changelog): the eight namespace members are declared (only a `fullScreenApi` object was, and it did not exist at runtime — it is now set); new `FullScreenApi`; `requestFullScreen(element)` (was declared without parameters); `getFullScreenElement(): Element \| null` (was `HTMLElement`). `openseadragon.min.js` 366,815 B (91.65 kB gzipped). |

### Phase 2: event base
| PR | Module | Notes |
| --- | --- | --- |
| T2.1 | `eventsource` | Mixed into Button, Navigator, Viewer, World, TiledImage, TileSource, IIP, Iris. Keep the plain-method style (no accessors). Optional follow-up PR: a generic `EventSource<Events>` with an event-name → payload map built from the JSDoc `@event` blocks (gives typed `addHandler('open', e => …)`). That's a public-type improvement, so it needs `test-dts` coverage. **Done 2026-12-03, branch `ts/eventsource`:** the hand-written declaration was already the generic `EventSource<EventMap>` (with `ButtonEventMap`, `ViewerEventMap`, …), so the follow-up is moot; the TS class reproduces those signatures exactly, and `EventHandler`/`AsyncEventHandler` are generated too (type-only aliases). Public type changes: `getHandler`/`getAwaitingHandler` return `… \| null` (they do), `removeAllHandlers(eventName?)`, `bindTarget: unknown`. Runtime: `prototype.constructor` is `EventSource` (was `Object`, the prototype was a literal); the handler list is copied with `slice()` instead of `Array.apply` (same result). Mixin shape test added (enumerable methods, `call(this)`, `$.extend` copies everything). Found and fixed a build-types bug: `export` survived after several leading comments (§2.4). `$.type`/`$.isFunction`/`$.isArray` declared in the private bridge. Coverage was 93.5%, no tests-first PR. `openseadragon.min.js` 92.33 kB gzipped (+0.01). |

### Phase 3: tile sources (group order matters)
| PR | Module | Notes |
| --- | --- | --- |
| T3.1 | `tilesource` | §4.1. Keep `$.TileSource.determineType` static. **Keep `test/modules/ajax-post-data.ts` green: it subclasses the way user plugins do.** Type `downloadTileStart(context: ImageJob)` with a local interface until `imageloader` is converted. **Done 2026-12-03, branch `ts/tilesource`:** `class TileSource extends EventSource<TileSourceEventMap>` + `keepEs5PrototypeShape`; fields `declare`d; `determineType` static and `@internal` (as before). References to unconverted modules are written `$.ImageJob`, `$.Viewer`, … (no local interface needed): build-types now drops the `$.` qualifier (§2.4). Public type changes: `getPixelRatio`/`getTileAtPoint` return `Point` (were declared `number`/`Tile`), `TileSourceOptions.success` receives the TileSource (was a DOM `Event`), `TileSourceOptions`/`ConfigureOptions` generated, `makeAjaxRequest` options widened (headers/responseType/postData optional, callbacks typed), `jsonp` declared. Runtime: `hasTransparency` returns a boolean (was the match array), `prototype.constructor` is `TileSource`. Shape test (apply-based subclass + `$.extend`) next to `ajax-post-data`, which stays green. Test-only members moved to a module augmentation of `src/tilesource`. `openseadragon.min.js` 369.53 kB (92.64 kB gzipped, +0.31). |
| T3.2 | `tmstilesource`, `osmtilesource`, `zoomifytilesource`, `legacytilesource` (group) | Small, same shape. One PR is fine if the diff stays reviewable. **Done 2026-12-03, branch `ts/tile-sources-simple`:** tests first (d487d0b9): `test/modules/zoomifytilesource.ts` (Zoomify had only the formats smoke test: pyramid, tile numbering across levels and the TileGroup 255/256 boundary, odd sizes) plus `TileSourceSubclasses`, an apply + `$.extend` subclass and prototype-shape check for all four. Then rename and conversion, all `extends TileSource` + `keepEs5PrototypeShape`, with `override` (the project has `noImplicitOverride`). **Gotcha for the remaining tile sources:** a derived constructor cannot touch `this` before `super()`, and Zoomify called `this._getGridSize` while building its options — moved to a module function (prototype member kept, internal). Overrides keep the base `configure` parameter type, so no subclass narrows what callers may pass. Public type changes: `getTileUrl` declared per class returning `string` (Legacy still returns `null` outside the pyramid, cast with a comment), `OsmTileSource.tilesUrl`, Legacy `getLevelScale`/`getNumTiles`, new `LegacyTileSourceLevel`. Runtime: `supports` returns a boolean (could be `undefined`/`""`), `equals(null)` returns `false`, instances are `instanceof TileSource`. `$.isPlainObject` in the private bridge. Suite 566 → 576 tests, same failures as the base. `openseadragon.min.js` 371.40 kB raw (limit 375) / 92.89 kB gzipped — **raw headroom is down to 3.6 kB**: each `extends` module adds its own `__extends` helper, so measure `importHelpers` (§2.1) before T3.3. |
| T3.3 | `iristilesource`, `iiptilesource` | Each mixes in `EventSource` too: §4.4. **Done 2026-12-03, branch `ts/iip-iris`:** shared helpers first (§2.1 step 2). Tests first (85faea08): the metadata request path had no tests (only parsing and URLs); 11 tests stub `makeAjaxRequest` and answer it (options passed, `ready`/`open-failed`, parse errors, prototype shape). **The two differ:** Iris ran the TileSource constructor (`apply`), so it is `extends TileSource`; IIP never did (it calls only `EventSource` and configures itself from the server), so it stays a mixin: `callAsFunction(EventSource, this)`, `mixInMissing(IIPTileSource, TileSource)` (new in `inherit.ts`: copies the base members the class does not have, since a `$.extend` after the class body would overwrite its own methods), and `export interface IIPTileSource extends TileSource {}` merged with the class for the type (eslint-disabled with a reason). Found: `makeAjaxRequest` never read the `type`/`async` options both passed — IIP's `async: false` did nothing — so they are dropped. Public types: `IIPTileSourceOptions.transform.convolution` (read by `getTileUrl`, undeclared), width/height and the overrides declared. Runtime: Iris is `instanceof TileSource`, IIP still not; `supports` returns booleans. Suite 576 → 588 tests, same failures as the base. `openseadragon.min.js` 369.07 kB (92.63 kB gzipped). |
| T3.4 | `dzitilesource` | XML/JSON descriptor parsing; type the parsed shapes. **Done 2026-12-03, branch `ts/dzitilesource`:** tests first (5be6dcd7; one unit test before, the rest only through the viewer): supports, XML/JSON configure with display rects and every error document, query parameters, positional constructor, `tileExists` with rects and level limits, equals, shape — 10 tests. The descriptor is typed internally (`DziDescriptor`, numbers or strings). **The constructor set fields before `TileSource.apply`**; they are now assigned after `super()` (level rects computed into a local first). Only a `success` option passed directly to the constructor can see the difference (`_levelRects` not there yet); OSD's own callers pass none. Found: `configure` stored the descriptor URL's query as a match array while the type said `string` — now the string (tile URLs unchanged). Public types: `getTileUrl(): string`, `IDziTileSourceOptions` extends `TileSourceOptions` and has `queryParams`, overrides declared. Runtime: `equals(null)` is `false`, instances are `instanceof TileSource`. Suite 588 → 598 tests, same failures as the base. `openseadragon.min.js` 368.94 kB (92.59 kB gzipped). |
| T3.5 | `iiiftilesource` | IIIF 1.0–3.0 branches; fixtures in `test/data/iiif_*`. Keep `tileFormat`/`preferredFormats` logic intact: W1 hooks into it. **Done 2026-12-03, branch `ts/iiiftilesource`:** tests first (ee527793): 12 more unit tests for the branches the 9 did not reach (every `supports` marker, 1.0 XML, missing/unknown/array `@context`, `preferredFormats` → `tileFormat`, every tile size branch incl. per-scale-factor sizes, legacy emulation, `levelSizes` lookups, equals, shape). **A mixin, like IIP:** the constructor normalizes the info.json on `this` before `TileSource.apply`, so it keeps its body and ends with `callAsFunction(TileSource, this, [options])`; `mixInMissing` + a merged interface (§4.4); still not `instanceof TileSource`. New public `IIIFTileSourceOptions` (the info.json fields read), `getTileUrl(): string`, test-only members now `@internal` class declarations. Found and fixed in build-types: a non-exported type used by a public member (a local `Size`) was emitted by tsc and became a public namespace member plus a stray `{};` — now a build error naming it (§2.4). Pinned, not fixed: without scale factors `maxLevel` uses `Math.log(x, 2)`, i.e. the natural log (the `2` is ignored). **The 3 IIIF formats tests that fail even on port 8000 are a fixture problem, not code:** `iiif_2_0_sizes`, `iiif_3_0_sizes` and the inline "JSON String" test point to `localhost:8001` while the other IIIF fixtures point to 8000 — no single port can pass all 12. Suite 598 → 609 passing (+12 tests), same failures as the base. `openseadragon.min.js` 368.86 kB (92.58 kB gzipped). |
| T3.6 | `imagetilesource`, `tilesourcecollection` | `ImageTileSource` is a native `class extends $.TileSource`, now TS→TS. **Done 2026-12-03, branch `ts/imagetilesource`:** tests first (71de01a6: open-failed, downloadTileStart at full size and outside the pyramid, crossOriginPolicy). `extends TileSource` + `keepEs5PrototypeShape`: the native class becomes an ES5 constructor, so `apply` + `$.extend` subclassing now works for it too (shape test). `TileSourceCollection` (deprecated stub) is a namespace function and now declared. The build-types guard (T3.5) caught a non-exported `TilePosition` in a public return type on the first build — inlined. Runtime: `supports` returns a boolean, `job.fail(msg, null)`. Suite 609 → 613 passing, same failures as the base. `openseadragon.min.js` 369.22 kB (+0.36, the class body in ES5) / 92.53 kB gzipped. **Phase 3 (tile sources) is complete.** |

### Phase 4: loading pipeline
| PR | Module | Notes |
| --- | --- | --- |
| T4.1 | `tile` | No dedicated test file: add focused tests (cache keys, `getUrl`, `getScaleForEdgeSmoothing`, etc.) first. **Tests first 2026-12-03, branch `tests/tile` (row 17):** `test/modules/tile.ts`, 42 tests — the constructor contract and state defaults, the `cacheKey`/`originalCacheKey` machinery (getter/setter warnings, main-key switches, the `removeCache` refusals and reverts), `addCache`/`setCache`/`getCache` against stand-in `tiledImage` and `CacheRecord` mocks, the deprecated accessors and the pure geometry helpers. `tile.js` 49.5% → 81.4% lines (66.9% branches) from this module alone. **One pre-existing bug, pinned, not fixed:** constructing a Tile with a `context2D` argument throws, because the constructor assigns through the deprecated setter before `this._caches` exists; core always passes `undefined`, so it is unreachable from the viewer. The conversion has to decide that order on purpose. **Done 2026-12-03, branch `ts/tile` (rebased onto `ts/datatypeconverter`, so after T4.2 and T4.3); carried onto the current stack 2026-12-04 as `ts/tile-on-drawers` (on `ts/drawers`, after T4.4, T4.5 and Phase 5), see the end of this row:** `export class Tile`, no `extends` (nothing subclasses it), fields `declare`d, the constructor assigning in the JavaScript order. **The nine accessor pairs were members of a prototype literal, so they were enumerable and `$.extend` copied them** (§2.3); lowered class accessors are not, so the new `keepAccessorsEnumerable(Tile)` (`src/internal/inherit.ts`) makes them so again: 0.27 kB raw / 0.09 kB gzipped, and the first thing to drop if the bytes are wanted. A shape test lists the literal's 26 members and checks that an `apply` + `$.extend` subclass (the `ajax-post-data` pattern) still reads `cacheKey`; `tilesource-dynamic-url`'s `Tile.prototype.getUrl = …` still works. Internals of still-JavaScript classes (`TiledImage._tileCache`, `savedCutOffLevel`) are declared in the private bridge next to T4.3's entries (on `ts/tile` also `TileCache.cacheTile`/`unloadCacheForTile` and `HTMLDrawer`'s cache types, which are TypeScript on the current stack). Public type changes (changelog): the constructor accepts `null` for `ajaxHeaders`, `postData` and `cacheKey` (the viewer passes `null` for the first two); `ajaxHeaders` is `object \| null` and `postData` is `string \| object \| null` (the viewer passes `null` unless tiles load with AJAX, and `null` is the default POST data; `getTilePostData` may return a `FormData`, as `ImageJob.postData` already allows); `getCache` and `cacheImageRecord` return `CacheRecord \| undefined` (an unknown key); the deprecated accessors as the code behaves: `context2D`, `image` and `getImage()` may be `undefined`, `element`/`imgElement`/`style` may be `null`, and `style` is a `CSSStyleDeclaration` (was `string`). Everything published before still is (on `ts/tile`, `processing` had been made `@internal` by mistake; re-checked and fixed on `ts/tile-on-drawers`, with a `test-dts` case); `addCache`, `setCache`, `removeCache` and the other members JSDoc marks `@private` are `@internal`, although the deprecation messages send users to `addCache`/`setCache`, so publishing them is worth a decision of its own. **Decisions on kept behaviour, each pinned by a test:** the `context2D` constructor argument still throws, and not only because the setter runs before `_caches` exists: the tile has no owner yet, so the setter's `addCache()` would return `null` without storing anything either; `element`/`imgElement`/`style` test the cache type with `\|\|` where `&&` was meant, so they return `null` even for a loaded HTML drawer cache; `addCache`/`setCache` with `_safely` build their assertion message with `conversion.toString()`, so a type the drawer cannot render throws a `TypeError` instead of being reported; `removeCache` and `unload` read the owner's tile cache without the owner check `addCache`/`setCache` have, so a tile without an owner throws. Runtime: `prototype.constructor` is `Tile` (was `Object`); the six `tile._cacheSize++` lines in `test/modules/tilecache.ts` are gone (`Tile` has no such field; they wrote `NaN` onto the instance). Suite 677 → 683 tests, the same 10 failures as the base (the nine IIIF fixtures that point at port 8000 while Vitest serves on 8001, and `pageScroll`); `WasmCore > wasm: "auto" fails silently` is flaky (one failure in three runs on the base and here, without the `.wasm` built). `openseadragon.min.js` 372.00 → **373.29 kB raw (+1.29: nine `Object.defineProperty` accessor pairs and seven default parameters as lowered, plus the helper; 1.7 kB left under the 375 limit)** / 93.19 → 93.38 kB gzipped. **Carried onto `ts/drawers` (2026-12-04, `ts/tile-on-drawers`; `ts/tile` left as it was):** the bridge's `Tile`, `TileCache` and `HTMLDrawer` entries went (those classes now declare themselves) and the test-only `Tile` augmentation with them. Two fallouts of the narrower `Tile` types in code converted since: `TileSource.hasTransparency` takes `ajaxHeaders: object \| null` (**changelog**, a widening: the drawers and `tiledimage.js` pass `tile.ajaxHeaders`; `test-dts` case added), and the two `TileCache` loops that read the original cache's tiles assert it exists (`getCache` may now return `undefined`; the JS read it unchecked). Suite 688 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 378.11 → **379.41 kB raw** (limit 400) / 94.77 → **94.88 kB gzipped** (limit 95: 0.12 kB headroom, so the gzip limit was then raised to **100 kB**, decided by the maintainer). |
| T4.2 | `imageloader` | Three classes (§4.6). Iteration sites need §2.1. Type `ImageJob.finish(data, request, dataType)`. W1 adds new `dataType` values. **Done 2026-12-03, branch `ts/imageloader` (on `ts/tile`, which also got PR #2's lint rules cherry-picked):** coverage was 93.3%, so no tests-first PR. All three classes are plain classes (no `extends`), still ES5 constructors with enumerable prototype methods; a shape test checks the keys, `prototype.constructor` and `apply` without `new` for each. The `self`/`_this` closures became arrow functions (the lint rule `no-this-alias`); `BatchImageJob`'s installed `abort` used `this.jobs` inside a plain function, now the batch it belongs to, so a detached call no longer throws. Internals (`start`/`prepareForBatch` of `ImageJob`, `_callerAbort`, `_generation`, `unbatch`, batch buckets, retry timers) are `@internal`; the `BatchBucket` type stays module-private. Public types: `TImageJobOptions` (addJob) has a typed five-argument `callback`, the `ImageJob` constructor takes a new `ImageJobOptions` whose `callback` receives the job, `crossOriginPolicy: string \| boolean` (the viewer passes `false`), `ajaxHeaders`/`postData` accept `null`/objects, `dataType: string \| null \| undefined`, `ImageLoaderOptions.tileRetryMax`/`tileRetryDelay` and `ImageLoader.failedTiles`/`tileRetryMax`/`tileRetryDelay` declared, `clear(cancelRetries?)`; `makeAjaxRequest` `headers` accepts `null` (it already did at runtime). Runtime: `ImageLoader` defaults `tileRetryMax`/`tileRetryDelay` from `DEFAULT_SETTINGS` (only matters when it is constructed without them; same behaviour with the default 0). `test-dts` cases added. Suite 669 tests, the same 10 failures as the base (IIIF formats + `pageScroll`; the IIIF cause is in the T4.4 row). `openseadragon.min.js` 369.22 → 369.90 kB raw (limit 375; **raw headroom now 5.1 kB**) / 92.81 kB gzipped. T4.1's conversion (only its tests are done) was skipped: nothing here needs `Tile` in TypeScript, `$.Tile` names it. |
| T4.3 | `datatypeconverter` | Native classes + `WeightedGraph`. Move the worker to TS (§4.7). Type the converter API: `learn(from: string, to: string, cb, costPower?, costMultiplier?)`, `learnDestroy`. **This is the entry point for W1.** **Done 2026-12-03, branch `ts/datatypeconverter` (on `ts/imageloader`):** the worker part (§4.7) was cherry-picked from `ts/decode-worker` (its `vite.config.mjs` merged with the tslib-helper plugin and `osd:copy-wasm`). Coverage was 72.8%, no tests-first PR. `DataTypeConverter` was a native class and is now an ES5 constructor (shape test: enumerable methods, `prototype.constructor`, `$.converter instanceof`, a fresh converter's types and cheapest path); `WeightedGraph` stays module-private; the worker plumbing is typed with `src/workers/protocol.ts`. Public types generated: `TypeConverter`, `TypeDestructor`, `ConversionStep`, `DataTypeConverter`, `converter` (also exported from the module); `learn(from: string, to: string, callback: TypeConverter, costPower?, costMultiplier?)` and `learnDestroy` as planned. Type change for the changelog: `ConversionStep.target`/`origin` are `PriorityQueue.Node<number, string>` (key = distance, value = type; was `Node<string>`, which had them the wrong way round). `graph`/`destructors`/`copyings`/`_known` are `@internal`. Private bridge: `$.supportsAsync`, `TiledImage.crossOriginPolicy` (a getter documented `@private`). `tsconfig.dts.json` now includes `src/internal/virtual-modules.d.ts`, since the declaration check reaches `worker-source.ts` through the converter (a triple-slash reference would trip `@typescript-eslint/triple-slash-reference`). Runtime: `dijkstra()` walks edge lists with an index loop instead of `for…in`; the image `onerror`/`onabort` handlers are one function assigned twice. Suite 677 tests, the same 10 failures as the base. `openseadragon.min.js` 369.90 → 370.35 (worker) → **372.00 kB raw** (limit 375) / 93.20 kB gzipped. |
| T4.4 | `tilecache` | Largest iteration/async exposure (13 iteration sites, 29 async). Run both `TileCache` test modules and `test/demo/tilecache-failure-stress-demo.html` / `tilecache-pipeline-audit.html` manually. **Done 2026-12-03, branch `ts/tilecache` (on `ts/datatypeconverter`):** first the raw size limit was raised from 375 to 400 kB (dc8c8bb3, decided by the maintainer; gzip stays 95 kB). The pre-start estimate was wrong on one point: `tilecache.js` has no `async` functions (the "async" hits are the `await()` method and comments), so no `__awaiter`/`__generator` was needed. `CacheRecord`, `InternalCacheRecord` and `TileCache` were native classes and are now ES5 constructors (shape test: enumerable methods, `prototype.constructor`, `data`/`type` stay non-enumerable getters, callable without `new`). The drawer slot stays a module-private `Symbol` (declared `@internal`, nothing leaks). Array copies use `slice()` and the tile lookup `indexOf()`, so the module needs no spread helper; the `_triggerNeedsDraw` loop is an index loop. Public types: `TileCacheOptions` (constructor options optional, which removed three `@ts-expect-error`s in the tests), `cacheTile(CacheTileOptions): CacheRecord` (was `void`, and `image`/`tiledImage` were required; now `data`, `dataType`, `cacheKey`, with `image`/`tiledImage` optional and deprecated). Internals (`_tiles`, `_promise`, `cacheKey`, `renameCache`, `cloneCache`, `injectCache`, `replaceCache`, `unloadCacheForTile`, ...) are `@internal`; the test-only `TileCache`/`CacheRecord` augmentations in `test/types/` were removed (the source declares them). Private bridge: `Tile.exists`/`_caches`/`_unload`/`setCache`/`removeCache`/`reflectCacheRenamed`, `TiledImage._zombieCache`, `DrawerBase._dataNeedsRefresh`, `$.console.assert` with format arguments. Doc fix: the `tile-unloaded` event JSDoc had lost its `@event`/`@memberof` lines to a stray diff hunk, restored. Suite 678 tests, the same 10 failures as the base. **Cause of the 9 IIIF failures (pre-existing, not port contention as noted under T4.2/T4.3):** PR #4 (bc2f3107) moved Vitest and `scripts/serve.mjs` to port 8001 but updated only `iiif_2_0_sizes`/`iiif_3_0_sizes`; the other nine `test/data/iiif_*/info.json` still say `localhost:8000` (AGENTS.md also still said 8000). **Fixed on `ts/overlay`:** all IIIF fixtures and AGENTS.md now say 8001. `pageScroll` is unrelated. Demo pages, driven headlessly for 30 s each, converted build vs the pre-conversion build: audit page no invariant violations, 0 unaccounted records, all probes destroyed, 0 tiles dropped in both (both run past the 12-record limit while tiles are in use); stress page no page errors, only the injected faults and their consequences (`converter.convert` sync failure + `World.getData` working cache unavailable) in both. `openseadragon.min.js` 372.00 → **375.33 kB raw** (limit 400) / 93.20 → **94.08 kB gzipped** (limit 95: **gzip headroom is now 0.9 kB**, the binding limit for T4.5 and the drawers). |
| T4.5 | `overlay` | Overlay + two enums (§4.3). **Done 2026-12-03, branch `ts/overlay` (on `ts/tilecache`):** `Overlay` was prototype-style ES5 and stays an ES5 constructor; its prototype was an object literal, so `prototype.constructor` was `Object` and is now `Overlay` (shape test: keys, constructor, `apply` without `new`, Rect location sugar, both enums). `OverlayRotationMode` is a frozen `as const` object with the union type `1 \| 2 \| 3`: **changelog** — the published declaration was a TS `enum` with implicit members, i.e. it claimed 0..2 while the runtime has 1..3. `OverlayPlacement` is `Placement` (value annotated `typeof Placement`, otherwise tsc inlines the whole object type with an `import("./placement")` that `build-types.mjs` does not rewrite). Generated: `Overlay`, `OverlayOptions`, `OnDrawCallback`, `OverlayPlacement`, `OverlayRotationMode`. Public type changes: `onDraw`, `checkResize`, `rotationMode` declared on the instance; `update(location: Point \| Rect \| Partial<OverlayOptions>, placement?)` (was `object`). `element` stays `Element` publicly (cast to `HTMLElement` for its style). `elementWrapper`, `style`, `size`, the `_` methods are `@internal`. Private bridge: `Viewport.flipped`, `Viewport.overlayPreserveContentDirection`. Suite 679 tests, the same 10 failures as the base; one run also failed `wasm-core > wasm: "auto" fails silently` (6 warnings logged), which passed 3/3 alone and in a second full run: flaky: tiles of the previous test's viewer still loading when `afterEach` destroyed it finished during the next test and logged `Ignoring tile ... loaded before reset`. **Fixed on `ts/overlay`:** `afterEach` waits for `imageLoader.jobsInProgress` to reach 0 before `destroy()` (6/6 clean full runs). `openseadragon.min.js` 375.33 → **375.45 kB raw** / 94.08 → **94.11 kB gzipped** (limit 95). |

### Phase 5: drawers (strict order)
| PR | Module | Notes |
| --- | --- | --- |
| T5.1 | `drawerbase` | **First.** Native → TS/ES5. Native subclasses keep working (`class X extends Fn` is valid). Getters stay (inherited by `extends`, §2.3). Static `isSupported`. **Done 2026-12-03, branch `ts/drawers`:** the native class is an ES5 constructor again, so `$.extend`-style prototype copying (the plugin pattern) now carries the full base API and native-class subclassing still works; the getters (`defaultOptions`, `canvas`, `element`) stay non-enumerable accessors. `BaseDrawerOptions` and `DrawerConstructorParameters` moved into the source and are generated. Public type changes: `isSupported(options?)` takes its argument, `clear()`, the `element` getter and `minimumOverlapRequired()` are declared (they existed but were missing), `Options.debugGridColor` accepts `string[]` (the default is one). Bridge: Viewer gained `viewer`, `opacity`, `compositeOperation`, `drawerCandidates`, `isAnimating()`, `_register/_unregisterDrawer`; `$.isCanvasTainted` moved in from the test-only declarations; `DrawerBase._dataNeedsRefresh` moved into the class. Test drawer subclasses gained `override` modifiers (the base now declares the placeholder methods). A per-drawer prototype-shape test was added to `test/modules/drawer.ts`. |
| T5.2 | `htmldrawer` | Registers converter edges in the class body (`$.converter.learn("context2d", HTMLDrawer.canvasCacheType, …)`). Keep that order of execution. **Done 2026-12-03, branch `ts/drawers`:** the edges still register inside the constructor, in the same order; the wrapped-tile cache data is a local `HtmlTileCacheData` interface. `keepEs5PrototypeShape` restores the ES5 shape; the static `imageCacheType`/`canvasCacheType` getters are declared. TiledImage gained `opacity` and `placeholderFillStyle` in the bridge. |
| T5.3 | `canvasdrawer` | 3 iteration sites. Compare `test/demo/drawercomparison.html` before and after. **Done 2026-12-03, branch `ts/drawers`:** `blendSketch` now also declares its legacy positional form next to the options object, and `compositeOperation` accepts `null` (what tiled images pass by default); the sub-pixel rounding helpers stay module-private and typed, and `_calculateCanvasSize` is structural (`{x, y}`) because the canvas drawer returns a plain object where the base returns a `Point`. Declaration fixes: `Browser` is an instance, not a constructor (`var Browser: Browser`), and `TiledImage.imageToViewportRectangle` declares its `(position, current)` form, which the clip path calls. TiledImage gained `compositeOperation`, `debugMode`, `smoothTileEdgesMinZoom`, `iOSDevice`, `subPixelRoundingForTransparency`, `_clip`, `_croppingPolygons`, `_hasOpaqueTile`, `_isBottomItem()`, `_getRotationPoint()` in the bridge. The `drawercomparison.html` performance comparison is still pending real hardware, like the §2.5 baselines. |
| T5.4 | `webgldrawer` | Inner `WebglContextManager` class, `Float32Array` buffers, context loss. Manually test `test/demo/webgl-context-recovery.html` and `drawerperformance.html`. Type WebGL with `lib.dom` types, no `any`. **Done 2026-12-03, branch `ts/drawers`:** `WebglContextManager` stays module-private with typed shader-program records, the cache's `TextureInfo` is a local interface, and WebGL is typed with `lib.dom` throughout, except the two `internalCache*` overrides that follow the base class's `any` contract (eslint-suppressed with a reason). `keepEs5PrototypeShape` after the lowered `extends`. The static `initShaderProgram` is declared in the class (the test-only augmentation is gone), `WebGLDrawerOptions` is generated, and `WebGLDrawer.options` is typed with it. `Viewer.requestDrawer` now returns `DrawerBase \| false` with optional options (was `object \| boolean`, required `drawerOptions`). Context recovery, the backup CanvasDrawer fallback and the batch buffers keep their structure; the seven `Drawer-webgl` recovery tests cover the context-loss paths, and the demo-page checks remain manual (§2.5). **Phase 5 (drawers) is complete.** `openseadragon.min.js` 375.45 → **378.11 kB raw** (limit 400) / 94.11 → **94.77 kB gzipped** (limit 95: **0.23 kB headroom left**). |

### Phase 6: UI
| PR | Module | Notes |
| --- | --- | --- |
| T6.1 | `control`, `controldock` | `ControlAnchor` enum. `ControlDock` has no direct tests: add them. **Tests first 2026-12-04, branch `tests/controldock` (on `ts/tile-on-drawers`):** `test/modules/controldock.ts`, 11 tests. They cover the constructor (corner divs and their styles, an element given by id, static → relative, options deep-copied onto the dock, no options), `addControl` per anchor (its corner and styles, unknown anchor, id, duplicate, the right corners insert first), `removeControl`/`clearControls` (chainable), `areControlsEnabled`/`setControlsEnabled`, and the Viewer's mixin pattern (`ControlDock.call` + `$.extend`). `controldock.js` 80% → 100% lines, `control.js` 80% → 96.7% branches. Gaps in `types/index.d.ts` pinned with `@ts-expect-error`: `removeControl` takes the element or its id, not a `Control`, and the options are optional; `id`, `element` and the corner divs on `controls` are undeclared. **Also found:** the published `enum ControlAnchor` numbers `BOTTOM_LEFT`/`BOTTOM_RIGHT` as 3/4, while the runtime has `BOTTOM_RIGHT: 3, BOTTOM_LEFT: 4`. Separately, `npx vitest run --coverage` over the whole of `src/` fails on this stack: the uncovered-files pass loads `src/workers/image-worker.ts` through `osd:typescript-es5`, which needs `__awaiter` (not fixed here; measure with `--coverage.include`). **Done 2026-12-04, branch `ts/control` (on `tests/controldock`):** `Control` and `ControlDock` are `export class` without `extends`, still ES5 constructors with enumerable methods, so the Viewer's `$.ControlDock.call(this, options)` and `$.extend(Viewer.prototype, …, ControlDock.prototype)` work unchanged. The shape test checks the keys, a non-enumerable `prototype.constructor` (was `Object`) and `call` without `new` for both, and the mixin test covers the Viewer pattern. `ControlAnchor` is an `as const` object with a union type, **left unfrozen as in the JavaScript** (unlike `Placement`/`OverlayRotationMode`, which were already frozen), so there is no runtime change. `addControl` still creates controls through `$.Control`, so a replaced `OpenSeadragon.Control` is honoured. Generated: `Control`, `ControlAnchor`, `TControlOptions`, `ControlDock`, `ControlDockOptions`, `ControlDockControls`, `ControlDockCorners`. **Public type changes (changelog):** `ControlAnchor` values corrected (the enum had `BOTTOM_LEFT` 3 / `BOTTOM_RIGHT` 4; the runtime has 3 = `BOTTOM_RIGHT`, 4 = `BOTTOM_LEFT`), and enum member types no longer compile. `removeControl(element: string \| Element)` (was `Control`, which never matched). `removeControl`/`clearControls`/`setControlsEnabled` return `this`, so the Viewer is returned on a Viewer. The options are optional and typed (`ControlDockOptions`, with an index signature because every option is copied onto the dock). `id`/`element` are declared, and `controls` is `Control[]` plus the corner divs (was `any[]`). `TControlOptions` gained `top`/`left`/`width`/`height` for `ABSOLUTE`. Three `@ts-expect-error`s in the tests are gone. Suite 700 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 379.40 → **379.18 kB raw** (a shared `cssLength` helper replaces four inline ternaries) / 94.88 → **94.94 kB gzipped** (limit 100). |
| T6.2 | `button`, `buttongroup` | `ButtonState` enum, EventSource mixin. `ButtonGroup` has no direct tests: add them. **Tests first 2026-12-04, branch `tests/buttongroup` (on `ts/control`):** `test/modules/buttongroup.ts`, 8 tests. They cover the defaults (div, inline-block, no touch action, buttons copied into a new array and appended in order, viewer thresholds, tracker), options (thresholds, `labelText`, a given element, `group`), `addButton`, entering and leaving (REST ↔ GROUP, a press inside keeps GROUP) and `destroy`. `buttongroup.js` 92.9% → 100% lines (66.7% → 100% branches); `button.js` stays at 85.4% from its own 13 tests. **One pre-existing bug, pinned, not fixed:** with `options.group`, `destroy()` throws, because it removes button elements the group never appended. **Done 2026-12-04, branch `ts/button-on-control` (on `tests/buttongroup`):** an earlier conversion exists on `ts/button` (992fa001, on the T3.1-era base), left as is. It was not carried over: it froze `ButtonState` (a runtime change), set `imgRest`… to `null` on page-supplied elements (the JavaScript leaves them unset), used `!:` fields and a lint-suppressed `_this`, and its 2 `ButtonGroup` tests are covered by the 8 above. **`Button` extends `EventSource`** (the published declaration already said so): `super()` is `EventSource.call(this)`, which the JavaScript also ran first, and `keepEs5PrototypeShape` puts the EventSource methods back on the prototype as own, enumerable members. The shape test checks the key set, a non-enumerable `prototype.constructor` and an `apply` + `$.extend` subclass that raises events. New at runtime: instances are `instanceof EventSource`, as `TileSource`'s are. The tracker handlers are arrow functions. `ButtonGroup` is a plain class; `emulateEnter`/`emulateLeave` (the Viewer calls them, JSDoc `@private`) and `labelText` are `@internal`. `ButtonState` is an `as const` object with a union type, left unfrozen like `ControlAnchor`. Generated: `Button`, `ButtonState`, `ButtonOptions`, `ButtonGroup`, `ButtonGroupOptions`; `ButtonEventMap`/`ButtonEvent` stay hand-written next to the other event maps. **Public type changes (changelog):** `ButtonState` is a union (the enum's values were already right; enum member types no longer compile), `ButtonOptions` gained `clickTimeThreshold`/`clickDistThreshold`, `ButtonGroup` takes `ButtonGroupOptions` with `buttons` optional. The generated `Button`/`ButtonGroup` declarations list the same members as before. The build-types guard caught a module-private `PointerUIEvent` alias in `ButtonOptions` on the first build; the union is written out. Private bridge: `$.requestAnimationFrame` (moved from the test-only declarations). Suite 709 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 379.18 → **378.60 kB raw** / 94.94 → **94.89 kB gzipped** (limit 100). |
| T6.3 | `referencestrip` | Uses MouseTracker (still JS): type it against `types/index.d.ts`. **Tests first 2026-12-04, branch `tests/referencestrip` (on `ts/button-on-control`):** coverage was 45.2% (below §3's 70%). There are 13 new tests in `test/modules/referencestrip.ts`, next to the 2 smoke tests. They cover the horizontal and vertical layout, an explicit size, the panels, the mini viewers (visible panels only, canvas drawer, tracking off, `referenceStripThumbnailUrl`), `setFocus` scrolling, and the tracker handlers (click, drag, wheel and its preprocessor, arrow and letter keys, enter and leave). They also cover `destroy` and adding the strip again. `referencestrip.js` 45.2% → 96.9% lines (19.1% → 85.2% branches). **One pre-existing bug, pinned, not fixed:** a strip created with an `id` (the `referenceStripElement` option) throws: the element is only created when no id is given, and the constructor then sets its `tabIndex`. **Done 2026-12-04, branch `ts/referencestrip` (on `tests/referencestrip`):** a plain `export class`, still an ES5 constructor with enumerable methods. `prototype.constructor` is now `ReferenceStrip` (was `Object`); the shape test also calls it without `new`. The `$.delegate`-bound tracker handlers are arrow functions calling the same module functions with the strip as `this`. They are typed against the `MouseTracker` event types in `types/index.d.ts`, as planned (MouseTracker is still JavaScript). The merged options are a local `settings` instead of the reassigned parameter. **Public type changes (changelog):** the constructor takes `ReferenceStripOptions` (was `object`), with `viewer` required as it is at runtime, the layout options typed, and any other option copied onto the strip. The published members are unchanged (`element`, `viewer`, `setFocus`, `update`, `destroy`); `tracker`, `panels`, `miniViewers` and the rest are `@internal`. Private bridge: `Viewer.tileSources`/`minPixelRatio`/`loadTilesWithAjax`/`ajaxHeaders`/`innerTracker`/`outerTracker` (`innerTracker` moved from `test/types`). Suite 723 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 378.60 → **378.71 kB raw** / 94.89 → **94.82 kB gzipped** (limit 100). **Phase 6 (UI) is complete.** |

### Phase 7: core hubs (split as you go)
| PR | Module | Notes |
| --- | --- | --- |
| T7.1 | `viewport` | Coordinate conversions; `viewport` + `Units` modules. First pull the pure math into `src/internal/coords.ts` (testable without a viewer), then convert the class. **Done 2026-12-04, branch `ts/viewport` (on `ts/referencestrip`):** `src/internal/coords.ts` holds the scalar math as pure functions: the per-axis visibilityRatio constraint (`constrainAxis`), `homeZoom`, the short rotation path (`rotationStart`), point/pixel, image/viewport deltas and the zoom ratios. Each keeps the original operation order. `test/modules/coords.ts` checks them bit for bit against the old formulas (seeded random inputs) plus hand-worked cases. `Viewport` is then an ES5-shaped class with `declare` fields. The `_this` closures in `zoomTo`/`update` are arrow functions. The deprecated `degrees` accessor stays enumerable (`keepAccessorsEnumerable`). The deprecated positional constructor `(containerSize, contentSize, config)` is an overload. **Public type changes (changelog):** `ViewportOptions` gains `viewer`, `config`, `overlayPreserveContentDirection` and `navigatorRotate`, and `margins` is `Partial<ViewportMargins>`. `ViewportMargins` and `ConstrainedRect` are new: `getConstrainedBounds` returns the Rect with its `xConstrained`/`yConstrained`/`constraintApplied` flags, as documented. `zoomTo`/`zoomBy`/`rotateTo`/`rotateBy`/`setRotationWithPivot` accept `null` for the point, and `resize`'s size is optional. Chainable methods return `this`. Springs, content bounds and option fields are `@internal`. `flipped`/`overlayPreserveContentDirection` moved from the bridge into the class (still `@internal`), and the bridge gained `Viewer._updateZoomButtons`. **One pre-existing quirk, pinned, not fixed:** a viewport built without a `degrees` option starts at rotation 1, `Spring`'s fallback initial value (the Viewer always passes `degrees`). Suite 731 tests, 1 failure (`pageScroll`, pre-existing). Under heavy load from an unrelated build, two runs also timed out in `viewport`/`navigator`; both pass alone and in a run at normal load. `openseadragon.min.js` 378.71 → **379.79 kB raw** / 94.82 → **95.03 kB gzipped** (limit 100). |
| T7.2 | `world` | EventSource, 5 iteration sites, multi-image/sequence logic. **Done 2026-12-04, branch `ts/world` (on `ts/viewport`):** coverage was 86.4% lines, so no tests-first branch. `class World extends EventSource<WorldEventMap>` with `keepEs5PrototypeShape`. EventSource's methods stay own, enumerable members of `World.prototype`, and the shape test builds an `apply` + `$.extend` subclass. `_delegatedFigureSizes` is an arrow function. The iteration sites are unchanged `for…of` (lowered with `downlevelIteration`). The invalidation bookkeeping that `requestTileInvalidateEvent` keeps on cache records (`__invStamp`, `__finishProcessing`, `__resolve`, `__wasRestored`) has a module-private type, since only World uses it. Behaviour is kept to the letter, including `setAutoRefigureSizes`'s bitwise `&` of two booleans and `wasOutdatedRun` becoming `undefined` through an unset `asInvalidRun`. **Public type changes (changelog):** `WorldArrangeOptions` is new and `arrange`'s options are optional. `requestInvalidate`/`requestTileInvalidateEvent` return `Promise<void>` (was `Promise<any>`; both resolve to `undefined`), and the latter's `tStamp` is optional. `ensureTilesUpToDate` also takes draw specs (`{ tile }`). The item list, size cache and invalidation stamp are `@internal`. Private bridge: `TiledImage._lastDrawn`/`_tilesToDraw`/`_tileSelectionChanged` (until T7.3b). Suite 732 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 379.79 → **380.99 kB raw** / 95.03 → **95.27 kB gzipped** (limit 100). |
| T7.3a | `tiledimage`: extract | **Refactor first, still JS:** pull the visible-tile computation in `_updateLevelsForViewport` into a pure function (`computeVisibleTiles(params) → tile list`). That function is the W3 boundary. **Done 2026-12-04, branch `ts/tiledimage-extract` (on `ts/world`), one refactoring commit:** coverage was 88.9% lines, so no tests-first branch. **The pure boundary is per level, not per frame.** The level loop in `_updateLevelsForViewport` stops when a level gives full coverage, and coverage depends on which tiles have loaded, so the loop is not a pure function of the viewport. What `_visitTiles` did for one level is now `forEachVisibleTile(params, visit)`. Its params are the area (in the image's normalized coordinates, possibly rotated), the corner tiles, the tile counts, flip, `wrapHorizontal`, and a `tileBounds(x, y)` callback; it reads nothing else. `computeVisibleTiles(params)` collects its result as `{tiles, total}`, and `visibleTileRange(params)` holds the corner-box arithmetic both share. `_visitTiles` is a thin wrapper, so `_updateLevel` and `_isCovered` (with its early exit, which the lazy visitor keeps allocation-free) are unchanged. The corner tiles still come from `_getCornerTiles`, which asks the tile source: a source may override `getTileAtPoint`/`getTileBounds`. Both functions are private statics on `TiledImage` (`forEachVisibleTile`, `computeVisibleTiles`), typed for the tests in `test/types`. 4 new tests cover visiting order, edge contact, flip with and without wrap, rotated and zero-size areas, and the early stop. They pin the existing `total`, which is the corner box without its last row and column (only a size hint for the tile array). Suite 736 tests, 1 failure (`pageScroll`, pre-existing). Under heavy load from an unrelated build, `navigator` placement tests time out on this branch and its parent alike; they pass alone and in full runs at load ~9–11. `openseadragon.min.js` 380.99 → **381.55 kB raw** / 95.27 → **95.50 kB gzipped** (limit 100). |
| T7.3b | `tiledimage`: convert | Getters/setters → class accessors (§2.3). 7 iteration sites. **Done 2026-12-04, branch `ts/tiledimage` (on `ts/tiledimage-extract`):** coverage was 88.9% lines (measured for T7.3a), so no tests-first branch. `class TiledImage extends EventSource<TiledImageEventMap>` with `keepEs5PrototypeShape` and `keepAccessorsEnumerable`. The literal's eight accessors (`crossOriginPolicy`, `lastDrawn`, `flipped`, `wrapHorizontal`, `wrapVertical`, `debugMode`, `opacity`, `compositeOperation`) are class accessors kept enumerable. The constructor's deep `$.extend` of the options still assigns through their setters. A new test builds an `apply` + `$.extend` subclass and reads and sets them. The `_this`/`self` aliases (`no-this-alias`) are arrow functions or plain `this`. The T7.3a functions are typed module functions, also reachable as `@internal` statics. The iteration sites are unchanged. Everything but `source`, `viewer` and the published methods is `@internal`; the published members are unchanged. The bridge's `TiledImage` block is gone and the bridge gains `Viewer.tileRetryMax`; the test-only `TiledImage` typings went too. **Public type changes (changelog):** `DrawTileInfo` and `TiledImageInitOptions` come from the source. The options gain `viewport`, `degrees`, `flipped`, `maxTilesPerFrame`, `loadDestinationTilesOnAnimation`, `discardLevelsBelowDownsampleRatio`, `subPixelRoundingForTransparency`, `callTileLoadedWithCachedData` and `originalDataType`. `animationTime` is a `number` (was `boolean`), and `placeholderFillStyle` may be a function. `getDrawArea` may also return `null` (an empty intersection), and so may `getLoadArea`. `get`/`setCompositeOperation` allow `null` (the default), `setAjaxHeaders` accepts `null`, `setCroppingPolygons` takes `{x, y}` points, and `requestInvalidate` returns `Promise<void>`. `Options` gains `discardLevelsBelowDownsampleRatio`. Suite 738 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 381.55 → **384.14 kB raw** / 95.50 → **95.77 kB gzipped** (limits 400 / 100). **Size watch:** 15.9 kB raw and 4.2 kB gzipped remain for T7.4 and T7.5, the two largest modules. |
| T7.4 | `mousetracker` | 3,822 lines. Split by concern first (pointer state tracking, gesture recognition, event dispatch) into `src/mousetracker/*.ts` imported by a `mousetracker.ts` facade **at the same `src/index.ts` position**. `Events` + `Cooperative Gestures` modules plus `test/helpers/touch.ts`. **Tests first done 2026-12-04, branch `tests/mousetracker` (on `ts/tiledimage`):** coverage was 69.4% lines / 60.9% branches, now **89.0% / 80.2%**. New `test/modules/mousetracker.ts` (13 tests) covers keyboard, context menu, double click, the legacy wheel and touch events, pointer capture (real, emulated, legacy `losecapture`), pointer out and cancel, two-pointer moves and pinches, the cooperative `touchmove` and the prototype's default handlers. It installs the pointer event subscriptions itself, because `test/helpers/legacy.mouse.shim.ts` forces the legacy mouse model for every file. **Found (pre-existing, not fixed):** with emulated capture (`havePointerCapture` false), a `pointerup` whose target is not the tracked element only clears the `captured` flag and leaves the capture-phase listeners on `document`. Their `stopEvent` then swallows later pointer moves for every tracker. The test releases on the element. Suite 750 tests (polyfills excluded). **Converted 2026-12-04, branch `ts/mousetracker` (on `tests/mousetracker`), one PR:** `src/mousetracker.ts` stays at MouseTracker's `src/index.ts` position and holds the public classes (`MouseTracker`, `GesturePointList`, the `GesturePoint` interface) and the feature detection. The private functions moved to three internal modules it imports, which are never listed in `src/index.ts` and never aliased in `types/index.d.ts`: `src/mousetracker/state.ts` (per-tracker private state, capture, gesture points, velocity tracker), `gestures.ts` (the `updatePointer*` recognizers) and `events.ts` (DOM listeners, preprocessing). There is no import cycle (state ← gestures ← events ← facade); the submodules import the classes as types only and read the statics (`$.MouseTracker.havePointerEvents`, …) at call time, as before, so tests and plugins can still patch them. ES5 shape: prototype methods and the `hasGestureHandlers`/`hasScrollHandler` accessors stay enumerable (`keepAccessorsEnumerable`). The 24 default handlers are one shared no-op assigned to the prototype, with their JSDoc kept on the assignments. New tests cover the shape, an `apply` + `$.extend` subclass and the positional constructor. The 41 listener closures per tracker are now built from one table, so the bundle got smaller. The DOM helpers (`addEvent`, `cancelEvent`, …) are used through a narrow local typing, because their published declarations take OpenSeadragon events and elements. **Public type changes (changelog):** `MouseTracker.GesturePointList` static; the deprecated positional constructor `(element, clickTimeThreshold?, clickDistThreshold?)`; `setTracking`/`setCooperativeGestureHandling` return `this`; `PinchMouseTrackerEvent` loses `position` and `isTouchEvent`, which were never set. The other statics (`subscribeEvents`, `havePointerEvents`, …) are `@internal`, so they are still unpublished; the test-only typings for them went. **Tooling:** `scripts/audit-dts.js` now resolves an `src/index.ts` import to a file, not a directory (`./mousetracker` matched `src/mousetracker/` and crashed with EISDIR). Suite 754 tests, 1 failure (`pageScroll`, pre-existing); under machine load the navigator file timed out once and passed on re-run. `openseadragon.min.js` 384.14 → **383.51 kB raw** / 95.77 → **95.64 kB gzipped**, which leaves 16.5 kB raw and 4.4 kB gzipped for T7.5. |
| T7.5 | `viewer` + `navigator` (pair) | `Navigator` does `$.Viewer.apply` + `$.extend(Navigator.prototype, EventSource.prototype, Viewer.prototype, …)`. Convert both together and make `Navigator` `extends Viewer`, or keep `Viewer` free of accessors until `Navigator` is converted. Split `viewer.js` helpers (`scheduleUpdate`, `updateMulti`, drawer selection `$.determineDrawer`, control setup) into `src/viewer/*.ts`. **Done 2026-12-04, branch `ts/viewer` (on `ts/mousetracker`), four commits.** *Viewer first, split by concern:* `src/viewer.ts` stays at Viewer's `src/index.ts` position and holds the class; its private state is `src/viewer/state.ts`, the render loop and controls fade `update.ts`, user input `input.ts`, the navigation controls `controls.ts`, overlay lookup `overlays.ts` and drawer selection `drawers.ts`, none of them listed in `src/index.ts`. The constructor keeps the `$.extend(true, this, {…defaults}, opts)` flow, which is what carries the navigator's option fields onto the instance. ControlDock is mixed in with `mixInMissing`, and `keepEs5PrototypeShape` + `keepAccessorsEnumerable` restore the ES5 shape — EventSource's and ControlDock's methods are own prototype members and the accessors stay enumerable, so a `$.extend` subclass (Navigator) copies them. `RequestDrawerOptions` is exported and aliased; the bridge's Viewer block is gone, its members moved into the class. One ordering change: EventSource's constructor now runs in `super()`, before the options are copied onto the viewer (the JavaScript ran it after), so an `events` option would no longer replace the handler table; nothing passes one. *Navigator then, `extends Viewer`* (this row's first option) with `keepEs5PrototypeShape`: the old `$.extend($.Navigator.prototype, EventSource.prototype, Viewer.prototype, …)` mixin is gone; the chain provides the methods and the helper makes them own again, so a `$.extend`-copied prototype keeps the full API (a shape test pins it). The constructor keeps the original order on locals — **the element is resolved, styled, docked (`viewer.addControl`) and measured before `super()`**, because the Viewer constructor builds the viewport from the element's current size; getting this wrong was the one bug the tests caught during the conversion (the display region collapsed to its borders). `setWidth`/`setHeight` ran before the base constructor in the original, so their `updateSize()` no-opped (no viewport yet); only their side effects are replicated. `this.viewer` is redeclared non-null on Navigator, `addTiledImage`'s `originalTiledImage` convention and the mirrored items' `_originalForNavigator` are local interface casts, and `world.update()` is called with an explicit `false` (the original passed no argument; the parameter is required now). **Public type changes (changelog):** `Viewer` is generated from the source. It now declares members that existed at runtime but were missing: `buttonGroup`, the deprecated `buttons` getter, `drawerCandidates`, `viewer`, `innerTracker`/`outerTracker`, `isAnimating`, `areControlsEnabled`/`setControlsEnabled` (from ControlDock), the deprecated `openDzi`/`openTileSource` and the deprecated layer methods (`addLayer`, `getLayerAtLevel`, `getLevelOfLayer`, `getLayersCount`, `setLayerLevel`, `removeLayer`). `rejectEventHandler` (never implemented) and `_cancelPendingImages` (now `@internal`) are gone, and `RequestDrawerOptions` is new. `NavigatorOptions` is new and aliased (`viewer` required; element, id, position, top/left/width/height, sizeRatio, maintainSizeRatio, autoFade, background, borderColor, displayRegionColor), and the Viewer constructor passes it typed; `setFlip` returns `this` and `update` accepts `Viewport \| null \| undefined`. A Viewer shape test and an `apply` + `$.extend` plugin-subclass test (in `basic`) were added in review. Suite **757 tests, 1 failure (`pageScroll`, pre-existing)**; 17 navigator tests including the new shape test. `openseadragon.min.js` 383.51 → **383.86 kB raw** / 95.64 → **96.27 kB gzipped** (`npm run bundlesize`; limits 400/100). **Phase 7 (core hubs) is complete; 16.1 kB raw / 3.7 kB gzipped remain for T8.1, the last module.** |

### Phase 8: the namespace
| PR | Module | Notes |
| --- | --- | --- |
| T8.1 | `openseadragon.js` → `openseadragon.ts` | Callable namespace (`function OpenSeadragon(options)` must stay callable without `new`), `DEFAULT_SETTINGS`, utilities, `$.Promise`, `$.makeAjaxRequest`, browser detection. Split utilities into `src/util/*.ts` mixed in with §4.5. Keep it the **only** default export of `src/index.ts`. **Tests first 2026-12-04, branch `tests/namespace` (on `ts/viewer`):** coverage was 60.8% lines / 52.1% branches, now **73.5% / 65.4%**. New `test/modules/namespace.ts` (suite `Namespace`, 25 tests). The self-replacing utilities (`now`, `indexOf`, `getMousePosition`, `getWindowSize`, `getCssPropertyWithVendorPrefix`, `trace`) are kept as loaded and driven through each branch, with stubs for the missing-API fallbacks (`Date.now`, `Array.prototype.indexOf`); the tests also cover the type helpers, `pointInElement`, `setElementOpacity`/`setElementTouchAction` (IE branches through stub elements), `normalizeEventListenerOptions` without options support, image formats, `parseXml`/`parseJSON`, the version template, the callable namespace and `Browser`. What stays uncovered can't run in Chromium: the `Promise` fallback class (41 statements), the non-Chrome browser detection (19), the `requestAnimationFrame` fallback (26) and the `attachEvent` paths. The conversion should make those testable the way `fullscreen` was (an `@internal` function taking its environment). Gaps in `types/index.d.ts` pinned with `@ts-expect-error`: `isWindow` is undeclared and `normalizeEventListenerOptions`'s argument is optional; `isEmptyObject`, `trace` and `createFromDZI` are undeclared too (reached through a cast). Suite 782 tests, 1 failure (`pageScroll`, pre-existing). **Converted 2026-12-04, branch `ts/namespace` (on `tests/namespace`), first of two PRs:** the runtime is TypeScript; the declarations stay hand-written for the second PR. *Layout:* `src/openseadragon.ts` keeps the `@namespace`/`Options` JSDoc and the version placeholders, attaches every member in the original order (computing `supportsCanvas`, `pixelDensityRatio`, `addEvent`/`removeEvent`, `Browser`, the URL parameters, `requestAnimationFrame` and `Promise` once, from the members before them), and re-exports the namespace. The utilities are split by concern into `src/util/` (`types` with `extend`, `support`, `settings`, `dom`, `events`, `net`, `misc`, `browser`, `promise`), imported only by `src/openseadragon.ts` and never listed in `src/index.ts`. **The callable function itself stays JavaScript:** `src/internal/namespace.js` (the original five lines) with `src/internal/namespace.d.ts` next to it, which is the former `src/openseadragon.d.ts` bridge (namespace type from `types/index.d.ts` plus the private members). A TypeScript module cannot export the namespace both as a value and as the namespace of the types (`$.Point`, `$.Options`) that every converted module uses (checked: two `default` exports are rejected), and a `.ts` file shadows a `.d.ts` of the same name; the JS/`.d.ts` pair is the existing mechanism, and T8.2 replaces it with generated declarations. `src/util/*` import the namespace from there, so there is no import cycle; they read it only at call time, and still call each other through it, so replaced members are honoured. The self-replacing utilities (`now`, `getMousePosition`, …) write through a `writable` view (the declaration makes namespace functions read-only). *Testable now:* browser detection (`detectBrowser(browser, env)`), the URL parameters, the console fallback, the `requestAnimationFrame` stand-in and the synchronous `Promise` stand-in (`SyncPromise`) take their environment; 11 new tests drive every branch (`Namespace` suite: 36 tests). Coverage of `src/util/` 88.3% lines / 76.7% branches (the file was at 73.5% / 65.4%); what remains is the IE event and scroll fallbacks. *Runtime:* behaviour is kept to the letter (the always-true `options !== null || options !== undefined` in `extend`, `isWindow` returning the falsy argument itself), with three differences: `extend` and `delegate` take rest parameters instead of reading `arguments` (same values), the `Promise` stand-in is an ES5-lowered class named `SyncPromise` (was an anonymous native class), and the URL parameters are read after browser detection rather than in its middle (only the order of two console errors on IE could change). *Checks:* the members object is checked against the declaration's names only (`satisfies`): with the declared types, eight hand-written signatures are wrong and are left for the second PR — `DEFAULT_SETTINGS` (its `null`s are not valid `Options`), `SUBPIXEL_ROUNDING_OCCURRENCES` (declared as a class), `getMousePosition`/`cancelEvent`/`eventIsCanceled`/`stopEvent` (typed with `OSDEvent`, they take DOM events), `normalizeEventListenerOptions` (declared to return `string`) and `getUrlParameter` (returns `null` too). `isWindow`, `isEmptyObject`, `trace`, `createFromDZI`, `getUrlProtocol` and `createAjaxRequest` joined the private members (the test-only `getUrlProtocol` went); the `@ts-expect-error`s for `isWindow` are gone. *Tooling:* `vite.config.mjs`'s template plugin targets `src/openseadragon.ts`; ESLint's ES-module override moved to `src/internal/namespace.js`; `scripts/audit-dts.js` reads `writable.x = …` and a `satisfies`-wrapped literal, so it reports what it did before (the private members as missing). **No public type changes.** Suite 793 tests, 1 failure (`pageScroll`, pre-existing). `openseadragon.min.js` 383.86 → **384.66 kB raw** / 96.27 → **95.75 kB gzipped** (`npm run bundlesize`). **Declarations 2026-12-04, branch `ts/namespace-types` (on `ts/namespace`), T8.1b:** the 43 hand-written utility declarations in `types/index.d.ts` are replaced by aliases of the `src/util/*` exports (one import per module), so the published declarations are generated from the sources. `BROWSERS` and `SUBPIXEL_ROUNDING_OCCURRENCES` moved to `src/util/enums.ts` as `as const` objects with a union type (the `Placement` pattern; left unfrozen as before). Internals are `@internal`: the `detect*` support probes, `selectAddEvent`/`selectRemoveEvent`, `parseUrlParameters`, `getUrlProtocol`, `createAjaxRequest`. `makeAjaxRequest` has two overloads, the options object and the deprecated `(url, onSuccess, onError)`, each with its JSDoc block. `build-types.mjs` also drops the `$.` qualifier of a namespace imported from `internal/namespace` (the `src/util/` modules), with a script test. The members check in `src/openseadragon.ts` is now `satisfies Partial<Namespace>` on the full types, except `DEFAULT_SETTINGS`, which stays hand-written (`Options`) until T8.2: its `null` defaults are not valid `Options`. Also still hand-written: `Browser`, `version`, the `supports*` constants, `pixelDensityRatio`, `addEvent`/`removeEvent`. The bridge keeps only what is still private (`console`, `supportsAsync`, `Promise`, `requestAnimationFrame`/`cancelAnimationFrame`, `_viewers`, `determineDrawer`, `getUrlProtocol`, `createAjaxRequest`, `prepareWasm`). **Public type changes (changelog):** `BROWSERS` and `SUBPIXEL_ROUNDING_OCCURRENCES` are value objects plus a union of their values (were a TS `enum` and a class; `OpenSeadragon.BROWSERS.CHROME` as a *type* no longer compiles, use `typeof OpenSeadragon.BROWSERS.CHROME`). `getMousePosition` takes a `MousePositionEvent` (new: `pageX`/`pageY`/`clientX`/`clientY`), `cancelEvent`/`eventIsCanceled`/`stopEvent` take a DOM `Event` (were an optional `OSDEvent`). `normalizeEventListenerOptions`'s options are optional and it returns `boolean | AddEventListenerOptions`. `getUrlParameter` returns `string | null`, `makeTransparentImage` returns `HTMLImageElement`, and `makeAjaxRequest` gains the deprecated positional overload. `AjaxRequestOptions`, `JsonpOptions` and `EventListenerOptionsArgument` are new named types. Newly published: `isFunction` (a type guard), `isArray`, `type`, `isPlainObject`, `isWindow`, `isEmptyObject`, `isCanvasTainted`, `trace`, `createFromDZI` (`never`). `getViewer`, `indexOf` and `trace` declare the `this` they use (the namespace), as the JavaScript did. *Tests:* the `@ts-expect-error`s for the legacy `makeAjaxRequest` form and the optional `normalizeEventListenerOptions` argument are gone; the two `makeAjaxRequest` mocks cast to the declared type (they answer with a stand-in, not an `XMLHttpRequest`). `test-dts` covers every changed and newly published member. Suite 799 tests, 1 failure (`pageScroll`, pre-existing); `audit-dts` lists only the private members. `openseadragon.min.js` **384.65 kB raw / 95.76 kB gzipped** (no runtime change). |
| T8.2 | Clean-up | Remove the `osd:legacy-namespace` bridge and the template-variable plugin if unused, `src/openseadragon.d.ts`, and the hand-written `types/index.d.ts` (`build-types.mjs` then only bundles generated output). Remove the legacy-JS ESLint block. `npm run audit-dts` should report nothing. Update AGENTS.md/CLAUDE.md "Migrating a module" sections. **First step (T8.2a) 2026-12-04, branch `ts/types-to-src` (on `ts/namespace-types`): no hand-written declarations left.** The ~900 lines still written by hand in `types/index.d.ts` moved, unchanged apart from the fixes below, into type-only TypeScript modules in `src/types/` (`options.ts`: `Options`, `GestureSettings`, `NavImages`, `DrawerType`/`DrawerConstructor`/`DrawerOptions`, `ImageOptions`/`TileSourceSpecifier`/`SimpleImageOptions`, `Issue`; `events.ts`: the five event maps, `OSDEvent` and the 74 payload interfaces; `mousetracker-events.ts`: `MouseTrackerOptions` and the handler payloads, `PointerType`, `EventPhase`, `WheelDeltaMode`; `namespace.ts`: `declare`d members that `src/openseadragon.ts` computes at load — `Browser`, `version`, the `supports*` constants, `pixelDensityRatio`, `addEvent`/`removeEvent` — held to the values by the members check). They are aliased like any source, so `types/index.d.ts` is now only imports, alias lines and the callable function, which is what T8.2b can generate. Done with a script over the TypeScript AST (it also added the `import type`s each module needs); the four empty `interface X extends …Event {}` stay interfaces (merging), with a lint exception. `DEFAULT_SETTINGS` is now the real object, annotated `Options` in `src/util/settings.ts`, and the members check in `src/openseadragon.ts` is a plain `satisfies Partial<Namespace>`. **Public type changes (changelog):** the 20 options whose default is `null` accept `null` (`tileSources`, `xmlPath`, `minZoomLevel`/`maxZoomLevel`, `navigationControlAnchor`/`sequenceControlAnchor`, `navigatorElement`/`Id`/`Position`/`Top`/`Left`/`Height`/`Width`/`Drawer`, `compositeOperation`, `placeholderFillStyle`, `subPixelRoundingForTransparency`, `referenceStripElement`/`Height`/`Width`), as do `ImageOptions.compositeOperation`/`placeholderFillStyle` and `TiledImageInitOptions.placeholderFillStyle`; `tileHost` (in `DEFAULT_SETTINGS`, read nowhere) is declared, `@deprecated`. Suite 799 tests, 1 failure (`pageScroll`, pre-existing); bundle unchanged (384.65 kB raw / 95.76 kB gzipped). **Second step (T8.2b), same branch: `types/index.d.ts` is generated.** Option 1 of two (the other, rewriting the ~1,000 `$.X` type references as direct `import type`s and dropping the file, was judged too invasive). `scripts/build-types.mjs --aliases` (`npm run types:aliases`) writes it from the exports of the published modules — those `src/index.ts` lists, the `src/util/` modules `src/openseadragon.ts` imports, and `src/types/*.ts` — minus the `@internal` ones, plus the callable function; one block per module, marked `// src/x.ts`. `--check-aliases` runs in `npm test` before the type checks (step "namespace aliases"), and `buildTypes()` checks too, so a stale file fails with the command to run. `export { … }`/`export … from`/`export default` in a published module are refused. Generating it surfaced two differences from the hand-kept list: `src/util/browser.ts` and `src/util/promise.ts` were imported but deliberately unaliased, so their exports are now `@internal`; `TSpringObj` gains an alias (it was already published, as every export of an aliased source is). The published `openseadragon.d.ts` has the same declarations (compared sorted; the order follows the modules now), and no longer carries the alias file's comments. The `osd:legacy-namespace` Vite plugin is removed: nothing went through it (the bundle is byte-identical). **T8.2 ESLint leftover done 2026-12-05:** the legacy-script rule block is scoped to `src/internal/namespace.js` only; `src/profiler.ts` is TypeScript and still unlisted. Obsolete `eslint-disable` comments for the old global rules were removed. Script tests 14 (3 new: alias kinds, refused re-exports, the published module list). Suite 799 tests, 1 failure (`pageScroll`, pre-existing; one run also timed out `Drawer-html` › "clears the tile flip", which passed 3/3 alone and 43/43 for the module). |

**Definition of done (TS):** no `src/*.js` in `src/index.ts`; `types/index.d.ts` gone; `test-dts` passes against generated declarations only; bundle gzip size ≤ baseline + 3% **(target)**; same test count or more.

**After the migration (separate decision, major version only):** raising the output target to ES2015+ would allow native classes and drop helpers, but it breaks `apply`-style inheritance in user plugins. Plan it as a breaking change with a migration note, not as part of this work.

---

## 6. Rust/WASM: architecture

```
                 main thread                                  decode worker (Blob URL)
┌──────────────────────────────────────────┐        ┌──────────────────────────────────────┐
│ OpenSeadragon bundle (TS→ES5, UMD)       │        │ src/workers/image-worker.ts (§4.7)   │
│                                          │        │                                      │
│ src/wasm/loader.ts ── fetch+compile ─────┼─Module─▶ instantiate once per codec          │
│   options: wasm, wasmUrl                 │ (post) │ op "decodeWasm": bytes → RGBA        │
│ src/wasm/codecs.ts  (converter edges) ───┼─bytes──▶   → ImageData → createImageBitmap    │
│ src/wasm/imageops.ts (W2, TS + WASM)     │◀─bitmap┼── transfer ImageBitmap back          │
│ src/internal/visible-tiles.ts (W3)       │        └──────────────────────────────────────┘
└──────────────────────────────────────────┘
        ▲ fallback: TS implementation when WASM is off, blocked or failed
build/openseadragon/
  openseadragon.js, openseadragon.min.js, openseadragon.d.ts, images/
  wasm/osd_core.wasm          (W0/W2/W3: small helpers, image ops, tile math)
  wasm/osd_jxl.wasm           (W1 codec, loaded only when a tile needs it)
  wasm/osd_tiff.wasm          (W1 codec)
  wasm/osd_jp2.wasm           (W1 codec, crate chosen after the W1 evaluation)
```

### 6.1 Public surface (the only new public API)

| Item | Type | Default | Meaning |
| --- | --- | --- | --- |
| `wasm` (viewer option, `DEFAULT_SETTINGS`) | `false \| true \| "auto"` | `"auto"` **(decision)** | `false`: never load WASM. `true`: load and warn if it fails. `"auto"`: load when first needed and fall back silently. |
| `wasmUrl` | `string` | folder of the bundle script + `wasm/` | Base URL of the `.wasm` files. Captured from `document.currentScript.src` **while the bundle is executing** (it is `null` later). Users who re-bundle OpenSeadragon with webpack etc. must set it explicitly (document this). |
| `OpenSeadragon.wasmStatus()` | `() => { core: "off" \| "loading" \| "ready" \| "failed"; codecs: Record<string, …> }` | – | Diagnostics, for tests and support. |
| `tileFormat: "jxl" \| "jp2" \| "tif"` (IIIF) | extends the existing option | – | Lets `IIIFTileSource` request these formats and tag the data type (§7 W1). |

Everything else under `src/wasm/` is `/** @internal */` and stripped from `openseadragon.d.ts`.

### 6.2 Raw ABI (no `wasm-bindgen` glue)

`wasm-bindgen`'s generated ES-module glue uses `import.meta.url`, which doesn't fit the sloppy UMD bundle. The API is only numbers and byte buffers, so each crate exports plain C-ABI functions:

```rust
// rust/osd-abi/src/lib.rs, shared by every crate
#[no_mangle] pub extern "C" fn osd_alloc(len: usize) -> *mut u8;           // JS writes input here
#[no_mangle] pub extern "C" fn osd_free(ptr: *mut u8, len: usize);
#[no_mangle] pub extern "C" fn osd_last_error_ptr() -> *const u8;          // UTF-8, valid until next call
#[no_mangle] pub extern "C" fn osd_last_error_len() -> usize;
#[no_mangle] pub extern "C" fn osd_abi_version() -> u32;                   // loader refuses on mismatch

// rust/osd-jxl/src/lib.rs (W1)
#[no_mangle] pub extern "C" fn decode(ptr: *const u8, len: usize) -> u32;  // image handle, 0 = error
#[no_mangle] pub extern "C" fn image_width(h: u32) -> u32;
#[no_mangle] pub extern "C" fn image_height(h: u32) -> u32;
#[no_mangle] pub extern "C" fn image_rgba_ptr(h: u32) -> *const u8;        // width*height*4 bytes
#[no_mangle] pub extern "C" fn image_free(h: u32);
```

Ownership rules:
- JS allocates input with `osd_alloc`, copies the bytes in, calls, and frees in `finally`.
- Output is borrowed until `image_free`. JS copies it out (`new Uint8ClampedArray(memory.buffer, ptr, n).slice()`) before freeing, because `memory.grow` invalidates views.
- Panics are compiled with `panic = "abort"`. The loader catches the resulting `RuntimeError`, marks that module `failed`, and falls back to TypeScript.

### 6.3 Loader (`src/wasm/loader.ts`, TS → ES5 like everything else)

```ts
/** @internal */
export function loadModule(name: string, baseUrl: string): Promise<WebAssembly.Module> {
    const url = baseUrl + name + ".wasm";
    const cached = modules.get(url);
    if (cached) { return cached; }
    const p = ("compileStreaming" in WebAssembly
        ? WebAssembly.compileStreaming(fetch(url))                // needs Content-Type: application/wasm
        : fetch(url).then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)))
        .then(m => { checkAbiVersion(m); return m; });
    modules.set(url, p);
    return p;
}
```
- Compile once on the main thread, then send the `WebAssembly.Module` to the worker with `postMessage` (modules can be structured-cloned). The worker comes from a Blob URL and can't resolve relative URLs itself.
- CSP: compiling requires `'wasm-unsafe-eval'`. The resulting `CompileError`/`SecurityError` → status `failed` → TS fallback; with `wasm: true`, warn once via `$.console.warn`.

### 6.4 Repository layout

```
rust/
  Cargo.toml                 # [workspace] members; [profile.release] opt-level="z", lto=true, codegen-units=1, panic="abort", strip=true
  rust-toolchain.toml        # channel pinned (e.g. "1.xx.0"), targets = ["wasm32-unknown-unknown"], components = ["rustfmt","clippy"]
  osd-abi/                   # alloc/free/error/version helpers (rlib)
  osd-core/                  # cdylib → osd_core.wasm  (W0 version(), W2 image ops, W3 tile math)
  osd-jxl/  osd-tiff/  osd-jp2/   # cdylib codecs (W1)
scripts/build-wasm.mjs       # cargo build + wasm-opt + copy; skips with a warning if cargo is missing
src/wasm/                    # TS side: loader.ts, codecs.ts, imageops.ts, status.ts
test/modules/wasm-*.js       # parity + fallback tests (found automatically)
test/data/codecs/            # small .jxl/.tif/.jp2 tiles + expected RGBA hashes
```

---

## 7. Rust/WASM: steps

Steps after W0 start with a profile (`src/profiler.ts` exists but isn't in the build; load it in a dev page, or use browser DevTools performance traces) and go ahead only if the gain is real.

### W0. Infrastructure (alongside TS phase 1)
Tasks:
1. `rust/` workspace with `osd-abi` and `osd-core` exporting only `osd_abi_version()` and `version()`.
2. `scripts/build-wasm.mjs`: for each crate, `cargo build --release --target wasm32-unknown-unknown -p <crate>`, then `wasm-opt -Oz --strip-debug` (from the `binaryen` npm package as a devDependency, so contributors need no system binaryen; **verify** the package ships a working `wasm-opt` binary), then copy to `build/openseadragon/wasm/`. When `cargo` isn't on `PATH`, print one warning and exit 0, because `npm install` from a git fork runs `prepare` → `build` (CONTRIBUTING, "Installing from forked Github repo/branch").
3. `package.json`: `"build:wasm": "node scripts/build-wasm.mjs"`; `"build"` runs it before `vite build`. `scripts/test.mjs`, `scripts/dev.mjs` and `scripts/coverage.mjs` call Vite's `build()` directly and never run `npm run build`, so each needs its own `buildWasm()` call; otherwise a wasm step hooked into `build` only runs on `npm ci`. Make `npm run dev` (`scripts/dev.mjs`) watch `rust/**` and rebuild only the changed crate; today it watches only the Vite module graph.
4. `vite.config.mjs`: none needed if `build-wasm.mjs` writes straight into `build/openseadragon/wasm/`. Otherwise add an `osd:copy-wasm` plugin modelled on `copyImages()`. The coverage build (`build/coverage/`) needs the same copy.
5. `scripts/serve.mjs`: add `".wasm": "application/wasm"` to `CONTENT_TYPES` (today it would fall through to `application/octet-stream`, and `compileStreaming` rejects that).
6. `src/wasm/loader.ts` + `status.ts`, the `wasm`/`wasmUrl` options in `DEFAULT_SETTINGS` and `types/index.d.ts` (`Options`), and `test-dts` cases.
7. Tests (`test/modules/wasm-core.ts`, suite `WasmCore`): loads `osd_core.wasm` and checks `version()`; forced failure (bad `wasmUrl`) → status `failed`, viewer still opens `testpattern.dzi`; `wasm: false` → no request for `.wasm` (check through a `fetch` spy).
8. CI (§9) and size limits (§9.2).

**Done when:** `npm test` passes with and without Rust installed (the latter skipping `WasmCore` with a clear message), and CI builds the `.wasm` and runs the suite.

**Done 2026-12-03, branch `wasm/w0-infrastructure`** (tasks 1–7; task 8's CI part dropped, see §9.1):
- Toolchain pinned to 1.98.1; edition 2024, so the exports are `#[unsafe(no_mangle)]`. `osd-abi`'s `#[no_mangle]` items are exported from the cdylib through `use osd_abi as _;`. `osd_core.wasm` has no imports, 13,767 B after `wasm-opt` (6.2 kB gzipped).
- **`wasm-opt` from the `binaryen` npm package (v132) works**, but rejects rustc's output unless given rustc's default features (`--enable-bulk-memory`, `-opt`, `sign-ext`, `mutable-globals`, `nontrapping-float-to-int`, `multivalue`, `reference-types`; all in the `defaults` browsers).
- `vite build` empties `build/openseadragon/`, so the modules are staged in `build/wasm/` and copied by an `osd:copy-wasm` plugin (task 4's "otherwise").
- Rust checks run inside `npm test` (no CI to run them); the cargo test suite covers `osd-abi` (alloc/free, last error, ABI version) and `osd-core` (version).
- The ABI check needs an instance (`osd_abi_version()`), so `loadModule` instantiates as well as compiles. W1 codecs will instantiate in the worker: revisit then (a custom section, or check in the worker).
- `wasm: "auto"` loads nothing yet (no feature needs a module); only `wasm: true` loads the core at viewer creation.
- Tests: `test/modules/wasm-core.ts` (11; 4 need the binary) and one in `bundle.ts` that checks the `document.currentScript` default. `silent: "passed-only"` hides console output, so the skip reason is in the skipped tests' names. Verified with Rust (all pass) and with `cargo` off `PATH` (build, size check and Rust checks skip; 5 tests skipped).
- `openseadragon.min.js` 92.32 kB gzipped (+0.67 kB, +0.7%: the loader).

**Follow-ups done 2026-12-04** (the recommendations of `mywasm01.md`, with W1/W2 on `ts/types-to-src`):
- The calling discipline is `src/internal/wasm-abi.ts` (`withAllocations` frees in `finally`, `view` after the calls, `checkStatus`/`lastError`, `isTrap`, `decodeWithCodec`), shared by the main thread and the worker. `test/modules/wasm-abi.ts` covers errors, frees after a throw, detached views after growth, and refused sizes; it found `osd_alloc` returning the dangling pointer (success) for `len > isize::MAX`, now null.
- The conventions are written down in `rust/osd-abi/src/lib.rs` (input, output ownership, growth, errors, no panics, versions); `ABI_VERSION` stays 1 (only exports were added).
- Sizes are a step of `npm test` (`scripts/check-bundle-size.js` after the build).
- Worker path: `DecodeWasmRequest` in `src/workers/protocol.ts` carries the compiled module; the worker instantiates once per codec and drops the instance on a trap. A trap on the main thread drops the module from the loader (`dropModule`).
- `cargo-deny` is wired: `rust/deny.toml` (licences + advisories; covers cargo-audit) runs from `checkRust()` / `npm run test:rust` / `npm test` when `cargo-deny` is on `PATH`. Without it, those steps print one warning and continue. Hand-checked codecs remain: `jxl` BSD-3-Clause, `hayro-jpeg2000` MIT/Apache-2.0, `tiff` MIT.

### W1. Codecs in the decode worker (after TS phase 4)

How it plugs in (all existing hooks):
- Tile sources pick the data type in `downloadTileStart` → `context.finish(data, request, dataType)` (`src/tilesource.js`). Today the AJAX path finishes with `"rasterBlob"`.
- Converters register with `$.converter.learn(from, to, callback, costPower, costMultiplier)` (`src/datatypeconverter.js`). Existing types include `rasterBlob`, `image`, `imageBitmap`, `context2d`.

New pieces:
1. **New data types:** `"jxlBytes"`, `"tiffBytes"`, `"jp2Bytes"` (ArrayBuffer of an encoded tile), and `"rawPixels"` (`{ width, height, channels: 1|3|4, bitDepth: 8|16|32, data: TypedArray }`, for high-bit-depth TIFF).
2. **Edges registered by core at startup** (cheap closures; the codec downloads only on first use):
   - `jxlBytes → imageBitmap`, `jp2Bytes → imageBitmap`: worker op `decodeWasm` → RGBA → `ImageData` → `createImageBitmap` → transferred back.
   - `tiffBytes → rawPixels` (keeps 16-bit data for W2), then `rawPixels → imageBitmap` (default linear window to 8-bit; W2 makes this configurable).
   - `learnDestroy` for `rawPixels` (drop references) to match the existing `imageBitmap`/`context2d` destroy hooks.
3. **Producers:**
   - `IIIFTileSource`: when `tileFormat` (or the chosen `preferredFormats` entry) is `jxl`/`jp2`/`tif`, set `loadWithAjax` and finish with the matching `*Bytes` type instead of `"rasterBlob"`.
   - `ImageTileSource` / generic: sniff magic bytes in a shared `detectEncodedType(bytes)` (JXL `FF 0A` or ISO-BMFF `JXL `, JP2 `0000000C 6A502020`, TIFF `II*\0`/`MM\0*`) when `rasterBlob` decoding fails. This is opt-in (`wasm !== false`).
4. **Crate choice, decided by a spike** (one week of evaluation per codec, recorded in the PR):
   - JPEG XL: `jxl-oxide` (pure Rust).
   - TIFF: `tiff` crate (pure Rust; 8/16-bit, LZW/Deflate/PackBits).
   - JPEG 2000: compare available pure-Rust decoders against an OpenJPEG build (C, which needs a C→wasm toolchain such as clang with wasi-sdk, adding complexity). Pick by correctness on `test/data/codecs`, `.wasm` size and decode time.
5. **Fixtures and tests** (`test/modules/wasm-codecs.ts`, suite `WasmCodecs`): decode each fixture → compare a SHA-256 of the RGBA output with a value checked in from the reference decoder; corrupted input → tile `fail`s with the codec error text and the viewer stays usable; codec missing → clear error, other tiles unaffected. Plus `cargo test` in each crate on the same fixtures.
6. **Demo:** `test/demo/wasm-codecs.html` with one viewer per format.

**Done when:** a JXL, a 16-bit TIFF and a JP2 pyramid render in Chrome and Firefox, the main-thread time per decoded tile is ~0 (decode happens in the worker), and the `.wasm` sizes are within §9.2.

**Done 2026-12-04** (on `ts/types-to-src`; Chromium only, Firefox not tried):
- Spike, report only: all three formats have pure-Rust decoders, so no C toolchain (§12.5). `jxl` 0.8 (jxl-rs, from the libjxl project; switched from `jxl-oxide` 0.12, which was 407 kB gzipped and slower in the `wasm/w1-jxl` spike), `hayro-jpeg2000` 0.5 (`simd` feature, no `image`), `tiff` 0.11 (`deflate`, `lzw`; no JPEG-in-TIFF, no fax). Each decodes every fixture to the same samples as ImageMagick (libjxl, OpenJPEG, libtiff), lossless fixtures agreeing across formats.
- Sizes after `wasm-opt -Oz`, gzipped: `osd_jxl` 369 kB (limit 400 kB), `osd_jp2` 77 kB (limit 100), `osd_tiff` 67 kB (limit 80). No imports.
- ABI: one `osd_decode(ptr, len) → handle` per codec, and the `osd_image_*` handle exports of `osd-abi` (feature `image`): 1–4 channels, 8 or 16 bits, at most 64 Mi pixels.
- Routing: by URL extension (to download as bytes) and by magic bytes (`src/internal/encoded-types.ts`), rather than per tile source: Deep Zoom, IIIF (`tileFormat`) and any source with such URLs work. `$.setImageFormatsSupported` registers `jxl`, `jp2`, `tif`… where WebAssembly exists, since `DziTileSource` refuses unknown formats (it throws inside the XHR callback, so a refused DZI opened silently: neither `open` nor `open-failed`).
- Fallback: with `wasm: false` or a missing module, the browser's decoder (`createImageBitmap` on a typed Blob), else a tile failure naming the cause. Current Chromium decodes JPEG XL natively; JPEG 2000 and TIFF it does not.
- `rawPixelsWindow` (viewer, `addTiledImage`) and `TiledImage.setRawPixelsWindow()`, which resets the image: the drawer converts a tile's cache in place, so invalidation cannot re-run the window from the samples.
- Bundle: +3.6 kB gzipped (99.36 of 100 kB), after the worker string got minified (it is a string, which terser did not reach).
- Tests: `wasm-codecs.ts` (12), `cargo test` per codec on the fixtures; demo `test/demo/wasm-codecs.html`.

### W2. Pixel processing (after TS phase 5)

Today's core has no pixel loops (the only `getImageData` is a feature check in `openseadragon.js`). Pixel work happens in plugins through the `tile-invalidated` event with `e.getData('context2d')` / `e.setData(…)`. `test/demo/filtering-plugin/plugin.js` does per-tile `getImageData` → JS loop → `putImageData`.

Plan:
1. Add `src/imageops.ts`, a **public** `OpenSeadragon.ImageOps` with TS implementations first:
   - `brightness(img, v)`, `contrast(img, v)`, `invert(img)`, `greyscale(img)`, `threshold(img, t)`;
   - `levels(img, inLow, inHigh, gamma)`, `colormap(img, lut: Uint8Array)`;
   - `windowLevel(raw: RawPixels, center, width) → ImageData` (for 16-bit TIFF and scientific data).

   Each takes and returns `ImageData` (or `RawPixels`) and is synchronous in TS. Async variants (`*Async`) use WASM when it is ready.
2. `osd-core` gets the same functions over raw pointers, with SIMD (`-C target-feature=+simd128`, supported by every browser in `defaults`; **verify** against the `.browserslistrc` list at the time).
3. `rawPixels → imageBitmap` from W1 uses `windowLevel`, with per-TiledImage settings (option `rawPixelsWindow: { center, width }`, defaulting to the full range).
4. Benchmark: port `test/demo/filtering-plugin` filters to `ImageOps` and time a full-screen redraw with each filter, TS vs WASM, on 256×256 and 512×512 tiles.

**Go/no-go:** keep the WASM path for an operation only if it is ≥2× faster than the TS version for 512×512 tiles **(target)**, including copying in and out. Otherwise ship only the TS version for that operation.

**Tests:** `test/modules/imageops.ts` (TS correctness) and `wasm-imageops.ts` (byte-for-byte parity TS vs WASM on random images with fixed seeds; tolerance 0 for integer ops, ±1 for gamma/LUT rounding).

**Done 2026-12-04** (`ImageOps` public, §12.3):
- Every operation is a table lookup, the tables computed in TypeScript: three kernels (`lut` per channel, `colormap` by grey level, `raw` samples → RGBA) in `src/internal/pixels.ts` and `rust/osd-core/src/imageops.rs`. Parity is exact (tolerance 0 everywhere, gamma included).
- No `simd128`: lookups are gathers, which it lacks.
- Go/no-go at 512×512, copies included (`test/modules/imageops-benchmark.ts`, Chromium, median of 40 × 10 runs, two runs): `lut` ~10× and `colormap` ~2.5× → WebAssembly in the `…Async` variants; `raw` (window/level) ~0.7× → TypeScript only. The verdict is `WASM_KERNELS` in `src/imageops.ts`.
- The filtering-plugin demo was not ported; the benchmark times the kernels directly instead.

### W3. Experiment: tile selection (after TS phase 7, T7.3a)

1. Input: the pure function extracted in T7.3a, `computeVisibleTiles(params)`. As extracted it works per level, because the level loop depends on tile coverage: params are the area (image-normalized, possibly rotated), corner tiles, tile counts, flip, wrap and a `tileBounds` callback. For the Rust version, replace the callback with the grid parameters of standard tile sources (tile size, overlap, level dimensions) and keep the JS path for sources that override `getTileBounds`/`getTileAtPoint`. Output: `Int32Array` of `(x, y)` pairs per level (or `(level, x, y, flags)` quads if several levels go in one call).
2. Rust version in `osd-core`. **One call per TiledImage per frame**, with inputs packed into one `Float64Array`.
3. Benchmark: `test/demo/collections/` and `multi-image` with 100, 500 and 1,000 images, panning for 10 s, recording time spent in `world.update()` per frame.
4. **Go/no-go:** keep only if `world.update()` time drops ≥30% **(target)** at 500 images with no regression at 1 image. Otherwise delete the Rust function and keep the TS extraction, which is still a refactoring improvement.
5. Parity test: random viewports (fixed seed) → identical tile lists from TS and WASM.

**Profiled 2026-12-04: no-go, before writing the Rust version** (§7: profile first). `test/modules/tile-selection-benchmark.ts` pans collections of N Deep Zoom images (the test pattern, canvas drawer, 1000×700 viewer) for 240 frames, times `world.update()` per frame, records every `_visitTiles` call, and replays them with an empty visitor: that is the selection a WebAssembly function could take over (corner tiles, the scan, `getTileBounds`), while the visitor (`getTile`, coverage, cache lookups) stays in TypeScript. Two runs, Chromium:

| Images | `world.update()` ms/frame | Selection ms/frame | Share | Visits/frame |
| --- | --- | --- | --- | --- |
| 1 | 0.30–0.35 | 0.015 | 4–5% | 1 |
| 100 | 2.1–2.2 | 0.05–0.06 | 2.5–2.8% | 24 |
| 500 | 4.4–4.6 | 0.054–0.058 | 1.2–1.3% | 28 |
| 1,000 | 5.5–5.7 | 0.04 | 0.7–0.8% | 24 |

Even a free selection would save ~1.3% at 500 images against the ≥30% gate, so no Rust function was written; the TS extraction stays. The time grows with the image count while the visited images stay near 25: it is the per-item `TiledImage.update()` (springs, viewport and level bookkeeping), ~5 µs an image at 1,000, all of it outside tile selection. That, in TypeScript (e.g. a cheap early exit for items outside the viewport), is where a gain could be.

### Stays TypeScript for good
`Viewer`, `Viewport` springs, `MouseTracker`, all drawers (Canvas/WebGL calls), controls, events, tile-source URL/info logic, `TileCache` bookkeeping, `Point`/`Rect`/`Mat3`.

---

## 8. Performance gates (summary)

| Gate | Measured with | Pass condition **(targets)** |
| --- | --- | --- |
| TS conversion of a module | `npm run bundlesize`, `drawerperformance.html`, `memorycheck.html` | gzip +≤1% per PR; FPS and memory within noise of the §2.5 baseline |
| W1 codec | decode time per tile in the worker, `.wasm` size | renders correctly; codec `.wasm` within §9.2 limits |
| W2 operation | filtering-plugin benchmark | ≥2× faster than TS at 512×512, including copies |
| W3 tile math | `world.update()` time with 500 images | ≥30% faster, no regression with 1 image |

---

## 9. CI, size limits and docs

### 9.1 `.github/workflows/prs.yml`

**Not applicable since c14e18e1**, which removed the CI workflows (`prs.yml`, `bundle-size.yml`). `npm test` runs the Rust checks instead when `cargo` is available. If CI comes back, the notes below still apply.
- Add `rust/**` and `rust-toolchain.toml` to `paths`.
- Before `npm ci`:
  ```yaml
      - uses: dtolnay/rust-toolchain@master
        with:
          toolchain: <same version as rust/rust-toolchain.toml>
          targets: wasm32-unknown-unknown
          components: rustfmt, clippy
      - uses: Swatinem/rust-cache@v2
        with: { workspaces: rust }
      - name: Rust checks
        working-directory: rust
        run: |
          cargo fmt --check
          cargo clippy --workspace --all-targets -- -D warnings
          cargo test --workspace
  ```
- `npm test` runs the `Wasm*` test modules, but it does not build the `.wasm` itself: `scripts/test.mjs` calls Vite's `build()` directly instead of `npm run build`. The binaries come from `npm ci` (its `prepare` step runs `build`) or from an explicit `buildWasm()` call in `test.mjs` (W0, task 3).
- `timeout-minutes` is 10 today and already tight: the test step alone allows 8 minutes. Measure before adding a Rust build, and cache `~/.cargo` (`Swatinem/rust-cache`) so the build stays incremental.
- `bundle-size.yml` needs the same Rust toolchain, and `rust/**` plus `scripts/**` in its `paths`. Without Rust it builds no `.wasm`, and a size check on a missing file fails the job.

### 9.2 Size limits (`package.json` + `bundle-size.yml`, `scripts/check-bundle-size.js`)
| File | Limit **(targets)** |
| --- | --- |
| `openseadragon.min.js` | 100 kB gzipped / 400 kB raw (raw raised from 375 kB on 2026-12-03: lowering async-heavy modules to ES5 costs more raw bytes than gzip bytes; gzip raised from 95 kB on 2026-12-04, at 94.88 kB after T4.1, before Phase 6) |
| `wasm/osd_core.wasm` | 60 kB gzipped |
| each codec `.wasm` | set after the W1 spike (2026-12-04): `osd_jxl` 400 kB, `osd_jp2` 100 kB, `osd_tiff` 80 kB gzipped |

The limits need no script change: `bundlesize` in `package.json` is already a list of `{ path, maxSize, compression }` entries (`compression` is `"gzip"` or `"none"`, one limit per entry) and `scripts/check-bundle-size.js` loops over all of them. Add the `.wasm` entries there. The PR comment is separate: its numbers come from hard-coded shell steps in `bundle-size.yml` for the two JS files and have to be extended for every row.

### 9.3 Docs to update
- AGENTS.md / CLAUDE.md: Rust setup (rustup + target), `build:wasm`, the "TS twin + parity test" rule, the `downlevelIteration`/accessor/enum rules from §2.
- CONTRIBUTING.md: Rust is optional for contributors; how to run `Wasm*` tests.
- Docs site: `wasm`, `wasmUrl`, CSP `'wasm-unsafe-eval'`, re-bundling note, `ImageOps`, `tileFormat` values.
- `changelog.txt`: one entry per user-visible change (new options, `ImageOps`, stricter types).

---

## 10. PR sequence

Dependencies are shown as "after". TS and Rust PRs can run in parallel where the dependencies allow.

| # | PR | After |
| --- | --- | --- |
| 1 | P0: `downlevelIteration` + `ES5Lowering` test (§2.1; `importHelpers` measured and deferred) **— done, `ts/p0-downlevel-iteration`** | – |
| 2 | P0: ESLint TS rules (§2.2) **— done: `fb5b2bca` on the stale `ts/p0-eslint-rules`, cherry-picked as `a7e6da76` onto `tests/tile`** | – |
| 3 | P0: `inherit.ts` helper (§2.6), baselines recorded (§2.5) **— done, `ts/p0-inherit-baselines` (perf pages still manual)** | 1 |
| 4 | T1.1 displayrectangle **— done, `ts/displayrectangle`** | 1 |
| 5 | T1.2 spring **— done, `ts/spring`** | 1 |
| 6 | tests: priorityqueue → T1.3 priorityqueue **— done, `tests/priorityqueue` → `ts/priorityqueue`** | 1 |
| 7 | T1.4 placement + `build-types.mjs` enum/value aliases (§2.4) **— done, `ts/placement`** | 1 |
| 8 | T1.5 strings, T1.6 fullscreen (+tests) **— done, `ts/strings-fullscreen`** | 7 |
| 9 | W0: Rust workspace, build script, loader, options, MIME, CI, size limits **— done, `wasm/w0-infrastructure` (no CI: workflows removed)** | 1 |
| 10 | T2.1 eventsource **— done, `ts/eventsource`** | 3 |
| 11–16 | T3.1 → T3.6 tile sources **— T3.1 done, `ts/tilesource`; T3.2 done, `ts/tile-sources-simple`; T3.3 done, `ts/iip-iris`; T3.4 done, `ts/dzitilesource`; T3.5 done, `ts/iiiftilesource`; T3.6 done, `ts/imagetilesource` — all done** | 10 |
| 17 | tests: tile → T4.1 tile **— tests done, `tests/tile` (on `ts/imagetilesource`); T4.1 done, `ts/tile`, carried onto `ts/drawers` as `ts/tile-on-drawers`** | 11 |
| 18 | T4.2 imageloader **— done, `ts/imageloader` (on row 17's tests; T4.1's conversion came after T4.3)** | 17 |
| 19 | T4.3 datatypeconverter + TS worker (§4.7) **— done, `ts/datatypeconverter` (worker from `ts/decode-worker`)** | 18 |
| 20 | T4.4 tilecache **— done, `ts/tilecache` (raw limit raised to 400 kB)** | 19 |
| 21 | T4.5 overlay **— done, `ts/overlay`** | 7 |
| 22 | W1 spike: codec evaluation (report only) | 9 |
| 23–25 | W1: JXL, then TIFF + `rawPixels`, then JP2 | 19, 22 |
| 26–29 | T5.1 drawerbase → T5.4 webgldrawer **— done, `ts/drawers`** | 20 |
| 30 | W2: `ImageOps` TS + tests | 26 |
| 31 | W2: WASM image ops + benchmark + go/no-go | 30, 9 |
| 32–34 | T6.1–T6.3 UI **— T6.1 done: tests `tests/controldock`, conversion `ts/control` (on `ts/tile-on-drawers`); T6.2 done: tests `tests/buttongroup`, conversion `ts/button-on-control` (`ts/button` holds an older, unmerged attempt); T6.3 done: tests `tests/referencestrip`, conversion `ts/referencestrip` — Phase 6 complete** | 10 |
| 35 | T7.1 viewport **— done, `ts/viewport` (on `ts/referencestrip`)** | 5 |
| 36 | T7.2 world **— done, `ts/world` (on `ts/viewport`)** | 10 |
| 37 | T7.3a tiledimage extract (JS) **— done, `ts/tiledimage-extract` (on `ts/world`)** | 36 |
| 38 | T7.3b tiledimage convert **— done, `ts/tiledimage` (on `ts/tiledimage-extract`)** | 37 |
| 39 | W3: tile math in Rust + benchmark + go/no-go | 38, 9 |
| 40 | T7.4 mousetracker (split + convert) **— done: tests `tests/mousetracker` (on `ts/tiledimage`), split + convert `ts/mousetracker`** | 10 |
| 41 | T7.5 viewer + navigator (likely 3–4 PRs) **— done, `ts/viewer`** | 35–40 |
| 42 | T8.1 openseadragon.ts (likely 2–3 PRs) | 41 |
| 43 | T8.2 clean-up, `types/index.d.ts` removed | 42 |

---

## 11. Risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| ES5 lowering silently changes behaviour (iteration, accessors, `#private`, enums) | High without §2 | High: silent runtime bugs | §2.1–2.3 rules + `ES5Lowering` test + runtime-shape checks in every PR (§3, step 8) |
| Plugins relying on `apply`/`$.extend` break | Medium | High for users | `ajax-post-data.js` kept green; no accessors on `TileSource`/`EventSource`/`Viewer`; target stays ES5 |
| Stricter public types break TS users' builds | Medium | Medium | `test-dts` cases per change; changelog entries; prefer widening to narrowing |
| Large hub PRs (viewer, mousetracker, tiledimage) stall in review | High | Medium | Extract-then-convert PRs (T7.3a, T7.4, T7.5 splits) |
| Contributors without Rust | Certain | Low | `build:wasm` skips; TS fallback; only CI needs Rust |
| CSP blocks WASM on user sites | Medium | Low | `"auto"` falls back silently; documented |
| Codec `.wasm` size or licence | Medium | Medium | Per-codec files, loaded on demand; licence checked in the W1 spike (OpenSeadragon is BSD-3; avoid GPL code) |
| Two implementations drift | Medium | Medium | Parity tests required; TS is the reference |
| `currentScript` unavailable when re-bundled | Medium | Low | `wasmUrl` option; `wasmStatus()` diagnostics; docs |

---

## 12. Decisions needed before starting

1. **Default for `wasm`:** `"auto"` (recommended: no behaviour change unless WASM is needed) or `false` (strict opt-in).
2. **Where the codecs live:** in this repo and published with the npm package (as planned above), or in a separate `openseadragon-codecs` package. Separate keeps the main package small, but core still needs the data types and edges.
3. **`ImageOps` as public API** (W2) or internal-only until it proves useful.
4. **Typed events** (optional follow-up to T2.1): worth the `test-dts` effort?
5. **JPEG 2000:** accept a C-based decoder (more build tooling) if no pure-Rust one passes the spike?

---

## 13. Corrections made on 2026-12-03

Every row was checked against the working tree before the change. "Was" quotes the previous text of this document.

| § | Was | Now |
| --- | --- | --- |
| 1 | "41 JavaScript modules remain" | 38 in the bundle, 39 with `openseadragon.js`; the table has 39 rows, and all 39 line counts match `wc -l`. |
| 1 | `viewer` style "ES5 + 1 native" | ES5. `viewer.js` contains no `class`. |
| 1 | Iter: imageloader 4, datatypeconverter 4, mousetracker 4, navigator 2 | 3, 3, 0, 0. Two were rest parameters, four were `...` inside comments. |
| 1 | "Iter" and "Async" undefined | "Iter" is defined. "Async" is marked as a hand count that no formula reproduces. |
| 2.1 | "A test transpile … returned `[[],[]]`" | Full reproduction with the plugin's options, including `[..."ab"]`, which throws. The real exposure is listed per site. |
| 2.1 | `tslib` "as a dependency" | Should be a devDependency if Vite inlines it; still to be confirmed. |
| 2.3 | `$.extend` "copies only enumerable properties" | It copies own enumerable properties, accessors included. The cause is TS's `enumerable: false`. |
| 2.3 | Copied bases: TileSource, EventSource, Viewer | Also `ControlDock` and `Rect`. The eight `TiledImage` accessors are listed. |
| 2.4 | Missing | A module with several exports is inlined once per alias. The script must inline each source once. |
| 2.6 | "TypeScript refuses `Base.call(this, …)` on a class type (no call signature)" | The errors are `TS2377`/`TS17009`: derived constructors need `super()`. `Base.call` compiles outside `extends`. The helper is for mixins. |
| 4.2 | "the `DrawerBase` rule, §6 phase 5" | §5 phase 5. |
| 4.3 | Missing | `Placement.properties` is absent from `types/index.d.ts` today. |
| 0, 1, 2.1, 3, 5, 6.4, 7 | QUnit wording: "QUnit module", "listed in both HTML runners", `npm test -- --module=`, `npm run coverage -- --module=` | Runner-neutral wording: `test/modules/<file>.js`, suite name, `npx vitest run <file>`. |
| 7 W0, 9.1 | "`npm test` then builds the `.wasm`" | It doesn't: `scripts/test.mjs` calls `build()` directly. Each runner script needs its own wasm build call. |
| 9.1 | Missing | `bundle-size.yml` has no Rust toolchain, and its `paths` omit `rust/**` and `scripts/**`. |
| 9.2 | "Extend `check-bundle-size.js` to read a list of `{ path, gzip, raw }` entries" | The list already exists (`path`, `maxSize`, `compression`). Only new entries and the PR comment need work. |

Checked and left unchanged: all 39 line counts; the other 10 style entries that were sampled; the 8 `EventSource` mixin sites; `downloadTileStart`, `context.finish`, `"rasterBlob"`, `$.converter.learn` and `learnDestroy`; the single `getImageData` in core; the demo pages; `timeout-minutes: 10`; the missing `.wasm` MIME type; `enum Placement`; the `build-types.mjs` alias pair.

---

## 14. Status on 2026-12-05 (audit + fixes)

Checked on branch `ts/types-to-src`. Part 1 and `AGENTS.md` were brought in line with the tree the same day.

### Implementation vs Part 2

| Track | Status |
| --- | --- |
| TypeScript phases 0–8 | **Done.** Published modules are TypeScript; `types/index.d.ts` is generated (`npm run types:aliases`). |
| WASM W0–W2 | **Done.** `osd_core` / `osd_jxl` / `osd_jp2` / `osd_tiff`; `ImageOps` public; `wasm: "auto"`. |
| WASM W3 | **No-go** (profiled); the TS `computeVisibleTiles` extraction stays. |
| Remaining JS | `src/internal/namespace.js` only. `src/profiler.ts` is TypeScript, unlisted in `src/index.ts`. |

### Fixes applied 2026-12-05

| Item | Change |
| --- | --- |
| `Errors.IIIF` | Added to the string table (`src/strings.ts`). |
| `ButtonGroup.destroy` with `options.group` | Skips `removeChild` when the button was never appended. |
| `ReferenceStrip` with `id` / element | Resolves via `$.getElement`; missing id throws a clear error. |
| Viewport without `degrees` | Rotation spring uses `this.initialDegrees` (default 0), not an undefined settings field. |
| Emulated pointer capture | `pointerup` always calls `releasePointer`, so document listeners are removed even when the event target is not the tracked element. |
| ESLint legacy block | Scoped to `src/internal/namespace.js` only (T8.2 leftover). |
| Docs | Part 1 port **8001**, full `npm test` pipeline; `AGENTS.md` migration-complete wording and `profiler.ts`. |
| IIIF `maxLevel` without scale factors | Uses log₂ (`Math.log(x) * Math.LOG2E`) instead of ln. Tile URL levels for a 2000-wide source shift by +3 (maxLevel 8 → 11); tests remapped. |
| `Tile` constructor with `context2D` | Initialises `_caches` / keys before the deprecated setter; without an owner the setter keeps a standalone `CacheRecord` and marks the tile loaded. |
| `cargo-deny` | `rust/deny.toml`; optional step in `checkRust()` when `cargo-deny` is installed (advisories cover cargo-audit). |

### Left as deliberate quirks

| Item | Why |
| --- | --- |
| §2.5 perf-page baselines | Still need a person on real hardware. |
| W1 on Firefox | Codecs verified in Chromium only. |
| GitHub Actions workflows | Absent in this checkout; `npm test` is the gate. |
