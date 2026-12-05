# Removing jQuery from the test suite and demos

Goal: no jQuery, jQuery UI or jquery.simulate in `test/` — the tests and demos use only DOM APIs and
Vitest/Playwright; the published bundle is unchanged. OpenSeadragon itself never *depends* on jQuery:
`src/openseadragon.js` contains code originally copied from jQuery (credited in comments) and standalone
helpers named `$.extend`, `$.isFunction`, `$.MouseTracker`, etc. **Those stay** — they are the OSD namespace,
not jQuery. This plan only removes the third-party library from the test/demo harness.

## Inventory (checked 2026-12-03)

### Where jQuery comes from
- Vendored: `test/lib/jquery-1.9.1.min.js`, `test/lib/jquery-ui-1.10.2/` (JS, CSS, theme images), `test/lib/jquery.simulate.js`.
- Vitest setup loads all three in order, then the helpers: `test/vitest/setup.ts:6-13`.
- ~30 demo HTML pages load jQuery (some also jQuery UI) via `<script>` tags; 7 demo JS files use `$`.
- Types: `@types/jquery`, `@types/jqueryui` in `package.json`; `"types": ["jquery", "jqueryui"]` in
  `tsconfig.test.json`; local `.simulate()` augmentation in `test/types/jquery-plugins.d.ts`.

### What needs replacing
| Usage | Where | Count / notes |
| --- | --- | --- |
| `$(...).appendTo/.html/.append/.empty/.remove/.find/.not/.children/.hasClass/.prop/.is/.get/.length/.offset/.position` | 27 test/helper files, 153 `$(...)` sites | Mostly DOM construction and queries in `beforeEach`; heaviest in `overlays.ts` (41), `navigator.ts` (36), `polyfills.ts` (32), `basic.ts` (7), `units.ts` (6), `events.ts` (6) |
| `.width()`/.height()` getter **and setter** | `overlays.ts`, `polyfills.ts`, helpers | jQuery's number-in-px semantics; setter writes `style.width`/`style.height` |
| `.scrollTop()`/`.scrollLeft()` getter + setter on `document` | `polyfills.ts`, `navigator.ts` | ~28 calls; maps to `document.documentElement.scrollTop` / `window.scrollX` |
| `.simulate(type, event)` | `events.ts` (19), `navigator.ts` (9), `helpers/test.ts` (5) | Mouse events (enter/leave/down/up/move), focus/blur |
| jQuery UI `.dialog('destroy')` + `:ui-dialog` check | `navigator.ts:40-41` | Cleanup of widgets created outside `#test-fixture` |
| jQuery UI CSS | `test/vitest/setup.ts:13`, demo pages | Affects overlay/navigator layouts measured in tests |
| Demo jQuery APIs | 7 demo JS files | `.data`, `.val`, `.text`, `.on`, `.css`, `.click`, `.sortable`, `.resize`, `.parseXML`, `.each`, `.toggleClass`, `.toArray` |

### Explicitly out of scope
- `$.extend`, `$.isPlainObject`, `$.isArray`, `$.isFunction`, `$.isNumeric`, `$.MouseTracker.*` in
  `test/modules/*` and `test/helpers/legacy.mouse.shim.ts` — these are OSD namespace members.
- The jQuery-derived implementations and copyright notices in `src/`.
- Any `jquery` occurrences in docs/prose (e.g. `myviewer.md` mentions of the migration) — update wording only.

## Phase 0 — Prepare (no behaviour change)

1. **Record a baseline.** Run `npm run test:vitest` and `npm test` (or `npm run test:watch` until stable) and save
   the test count, pass/fail counts and duration. As of 2026-12-03 the suite is 44 `.ts` files / ~514 tests / ~40 s.
   Do not start converting until the baseline is green; another session is actively changing these files, so re-run
   the baseline immediately before Phase 1.
2. **Add native DOM helpers in `test/helpers/dom.ts`** (or extend `test/helpers/test.ts`, which already exports `Util`).
   Keep them typed for `tsconfig.test.json` (`strict`, `noImplicitAny: false`) and export them explicitly. Proposed API:
   ```ts
   export function makeElement(html: string): HTMLElement;         // create from markup (template.content.firstElementChild)
   export function appendTo(html: string, parent: Element): HTMLElement;
   export function size(element: Element): { width: number; height: number }; // getBoundingClientRect
   export function setSize(element: HTMLElement, width: number, height: number): void;
   export function findOne(root: ParentNode, selector: string): HTMLElement;
   export function classes(element: Element): DOMTokenList;
   ```
   Map jQuery semantics deliberately: `.width()` = content-box width (`getBoundingClientRect().width` minus padding/border
   if needed); `.offset()` = `getBoundingClientRect()` + `window.pageXOffset/pageYOffset`; `.position()` =
   `offsetLeft/offsetTop` relative to `offsetParent`; `.html(str)` = `innerHTML`; `.empty()` = `replaceChildren()`.
3. **Build a `simulateMouse` helper in `test/helpers/events.ts`** to replace jquery.simulate. Required event contract
   (from `test/lib/jquery.simulate.js`: `createEvent` uses `document.createEvent("MouseEvents")` with
   `initMouseEvent`: `clientX`, `clientY`, `button`, `relatedTarget`, and patches `pageX/pageY`):
   ```ts
   export function simulateMouse(target: Element, type: string, init: MouseEventInit & { pageX?: number; pageY?: number } = {}): void
   ```
   - Dispatch a real bubbling, cancelable `MouseEvent(type, { bubbles: true, cancelable: true, view: window, ...init })`.
   - Define `pageX`/`pageY` as `clientX + window.scrollX`, `clientY + window.scrollY` when not supplied.
   - For `focus`/`blur` use `FocusEvent` (or `element.focus()` / `.blur()`), matching current `events.ts:940,959,1252,1261`.
   - Consider using Vitest browser `userEvent` (`@vitest/browser/context`) for simple clicks; keep a low-level
     dispatcher for the coordinate-sensitive drag tests in `events.ts` and `Util.simulateViewerClickWithDrag`.
4. **Validate helpers in isolation**: add small tests that assert `simulateMouse` reaches OSD's MouseTracker
   (mousedown → mousemove → mouseup produces a drag), and that `size()`/`offset()` match jQuery's numbers on a known
   fixture. This is the main correctness risk of the whole migration.
5. **Decide the jQuery UI dialog case** (`navigator.ts:40-41`). The comment says jQuery UI creates controls outside
   the fixture; the only live call is `.dialog('destroy')` guarded by `.is(':ui-dialog')` — the commented-out
   `.dialog({...})` calls at `navigator.ts:801-812` suggest the widget is no longer created. Verify by running the
   navigator tests with the cleanup removed; if no leftover UI elements remain, delete the lines. Otherwise replace
   with explicit removal of the generated nodes (`document.querySelector('.ui-dialog')?.remove()`).

### Phase 0 — completed 2026-12-03

- **Baseline (before any change):** `npx vitest run` 45 files / 519 tests / 41 s, all passing; `npm test` green
  (lint, typecheck, typecheck tests, build, types, Vitest, dts check, dts smoke).
- **Added:**
  - `test/helpers/dom.ts` — `Dom` with `makeElement`, `appendTo`, `findOne`, `size`, `setSize`, `position`, `offset`,
    `scroll`, `scrollPosition`, `classes`. Numbers follow jQuery 1.9 content-box semantics (padding/border subtracted).
  - `test/helpers/events.ts` — `simulateMouse` / `simulateMice`, mirroring jquery.simulate's event contract
    (`cancelable: type !== "mousemove"`, `relatedTarget` default, overridable `pageX`/`pageY`, plain `Event` for focus/blur).
  - `test/types/globals.d.ts` — declarations for the new globals.
  - `test/modules/phase0-validation.ts` — two tests: DOM helpers compared with jQuery on a styled fixture, and a
    mousedown→mousemove→mouseup drag through a real `OpenSeadragon.MouseTracker`. **The jQuery comparison in this file
    must be removed in Phase 2** (step 4). Path: `test/modules/phase0-validation.ts`, suite `Phase0 DOM helpers`.
- **Validated:** the helpers match jQuery's numbers on a fixture with padding and borders, and the synthetic mouse
  events produce OSD drag events with the expected `pageX`/`pageY`. Navigator's 16 tests still pass.
- **jQuery UI dialog:** the cleanup at `navigator.ts:39-42` was dead code — the only `.dialog({...})` call is a
  fully commented-out test (`navigator.ts:800-815`). Removed; all 16 navigator tests pass without it.
- **After Phase 0:** `npx vitest run` 46 files / 521 tests / 42 s, all passing; `npm test` green. Counts grew again
  during verification (47 files / 525 tests) because another session is adding unrelated test modules; this does not
  affect the baseline comparison — no test was skipped, narrowed or removed.

## Phase 1 — Convert the test suite (one group of files per PR)

Use `describe`-level test names and the suite's naming conventions unchanged; only replace calls. Work in order of
increasing risk:

1. **DOM-only modules** (low risk): `basic.ts`, `formats.ts`, `imageloader.ts`, `imagetilesource.ts`, `tilecache.ts`,
   `tilecache-failure-regressions.ts`, `tiledimage.ts`, `tilesource-dynamic-url.ts`, `type-conversion.ts`,
   `viewerretrieval.ts`, `viewport.ts`, `world.ts`, `data-manipulation.ts`, `drawer.ts`, `multi-image.ts`,
   `ajax-post-data.ts`, `ajax-tiles.ts`, `controls.ts`, `referencestrip.ts`.
   Replace `$('<div id="example"></div>').appendTo('#test-fixture')` with `appendTo(...)`, `$('#example')` with
   `findOne(...)`, `.html(...)`/`.empty()` with native equivalents.
2. **Helpers**: `test/helpers/test.ts` (`initializeTestDOM`, `simulateViewerClickWithDrag`), `touch.ts` (only
   `$.isArray(changedTouches)` → `Array.isArray`), `legacy.mouse.shim.ts` (only `$.MouseTracker.*` — leave it).
3. **Measurement-heavy modules**: `overlays.ts`, `units.ts`, `polyfills.ts`, `navigator.ts` (minus the dialog cleanup,
   handled in Phase 0). Replace `width`/`height`/`offset`/`position`/`scrollTop`/`scrollLeft` with the Phase 0 helpers.
   Check each assertion's expected numbers after the change: do **not** loosen tolerances to hide a semantic mismatch.
4. **Event-heavy modules**: `events.ts`, `cooperative-gestures.ts`, `navigator.ts` (mouse events), plus any remaining
   `.simulate()` calls. Replace with `simulateMouse` / `userEvent` and verify drag, zoom and click tests specifically.
   Remove `test/types/jquery-plugins.d.ts` once no `.simulate()` remains.
5. After each PR: `npm run test:vitest -- <file>` (or `npx vitest run <file>`), then `npm run typecheck` and the full
   `npm test`. The per-file test count must not drop and no test may be skipped.

## Phase 2 — Remove jQuery from the harness

1. In `test/vitest/setup.ts` delete the imports of `jquery-1.9.1.min.js`, `jquery-ui-1.10.2.min.js`,
   `jquery.simulate.js` and the jQuery UI stylesheet (keep `test/helpers/test.css` — it sizes `#example`, etc.).
2. In `tsconfig.test.json` remove `"jquery"` and `"jqueryui"` from `compilerOptions.types`; delete
   `test/types/jquery-plugins.d.ts`. Keep `test/types/globals.d.ts` (it types the OSD test helpers, not jQuery).
3. Remove `@types/jquery` and `@types/jqueryui` from `package.json` devDependencies (`npm install` to update the lockfile).
4. Delete `test/lib/jquery-1.9.1.min.js`, `test/lib/jquery.simulate.js` and `test/lib/jquery-ui-1.10.2/` **after**
   confirming no demo still references them (Phase 3). Check with
   `rg -n "jquery" test --glob '!*.min.js'` — the only remaining hits should be prose/credit lines.
5. Update `AGENTS.md`, `myviewer.md` and `CLAUDE.md` where they mention jQuery or the vendored files.

### Phases 1 and 2 — completed 2026-12-05

- The last callers are converted: `navigator.ts`, `events.ts`, `cooperative-gestures.ts`, and the jQuery statics
  (`$.isFunction`, `$.isPlainObject`, deep `$.extend`) in `helpers/test.ts`, `ajax-post-data.ts`, `controls.ts`,
  `tilecache.ts` and `tilesource-dynamic-url.ts` now use OpenSeadragon's own. `$` is gone from every `/* global */` line.
- `jquery.simulate`'s `focus`/`blur` called `element.focus()`/`blur()` (its jQuery-triggered fallback never reached
  OSD's native listeners), so the tests call those directly.
- `Dom.size` gained jQuery 1.9's fallback for elements that are not rendered (`offsetWidth` 0: the CSS size). The
  navigator's display region is hidden on the first frame, and its tests depend on it. A rendered element of height 0
  still measures 0.
- The commented-out `CustomDialogNavigatorElementWithTallImageTallViewer` test (jQuery UI `.dialog`) is deleted.
- `phase0-validation.ts` became `test-helpers.ts`, with fixed expected numbers instead of jQuery comparisons.
- Harness: the setup file loads `test/helpers/dom.ts` and `events.ts` instead of jQuery, jQuery UI, jquery.simulate and
  the jQuery UI stylesheet; `vitest.config.mjs` lost its source-map plugin for the vendored files;
  `tsconfig.test.json` has `types: []`; `test/types/jquery-plugins.d.ts`, `@types/jquery` and `@types/jqueryui` are
  removed.
- **Kept:** `test/lib/` (jQuery, jQuery UI, jquery.simulate). The demos still load them, so deleting them waits for
  Phase 3.

## Phase 3 — Demos (separate effort, can trail Phase 2)

1. For the ~30 HTML pages: remove the jQuery/jQuery UI `<script>` tags; use `type="module"` scripts importing the
   built UMD through a small local wrapper or plain `window.OpenSeadragon` as today. Pages must still work over
   `npm run dev` (not `file://`).
2. Convert the 7 demo JS files: `collections/main.js`, `drawercomparison.js`, `drawerperformance.js`,
   `filtering-plugin/demo.js`, `filtering-plugin/plugin.js`, `m2/js/main.js`, `m2/js/page.js`, plus the demo helper
   `test/helpers/drawer-switcher.js`. APIs to replace: `.data` → `Map`/`dataset`, `.val` → `.value`,
   `.text`/`.html` → `textContent`/`innerHTML`, `.on('click')` → `addEventListener`, `.click()` → `.click()` on the
   element, `.css` → `.style`, `.toggleClass` → `classList.toggle`, `.toArray()` → `Array.from`, `.each` → `for…of`,
   `.resize` → `window.addEventListener('resize')`, `.sortable` (jQuery UI) → native drag-and-drop or a small
   pointer-based reorder helper, `.parseXML` → `DOMParser`.
3. Verify each demo manually at a fixed viewport (especially `collections/`, `filtering-plugin/`, `drawercomparison/`),
   since demos are not covered by Vitest.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Synthetic mouse events differ from jquery.simulate (button, pageX/pageY, focus, relatedTarget) | Phase 0 helper with the exact event contract; focused tests for drag/zoom before mass conversion |
| jQuery UI CSS changed layout numbers | Keep `test/helpers/test.css`; compare overlay/navigator measurements before and after; never loosen tolerances |
| OSD's `$.extend`/`$.isX` look like jQuery but are core | Explicit "out of scope" list; review each `$.`-call diff |
| Strict-mode/ES-module differences already bit one test (`tilesource-dynamic-url.ts` implicit globals) | Run typecheck + full suite after each group; no implicit globals |
| Concurrent edits to `test/` | Re-run the baseline immediately before Phase 1; keep PRs small and per-file-group |

## Definition of done

- `rg -n "jquery|jQuery|\\.simulate\\(" test` returns only prose/credit lines (or nothing).
- `test/lib` contains no jQuery files; `package.json` has no `@types/jquery*`; `tsconfig.test.json` has no jquery types.
- `npm run test:vitest` and `npm test` pass with the same test count as the baseline; demos load and run over `npm run dev`.
- The published bundle (`build/openseadragon/`) is byte-for-byte unchanged apart from build timestamps.
