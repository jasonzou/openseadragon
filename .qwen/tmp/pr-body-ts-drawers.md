Phase 5 of the JavaScript → TypeScript migration (myviewer.md, T5.1–T5.4): all four drawers, converted in the plan's strict order — `drawerbase` first, then its three subclasses. Stacked on `ts/overlay`; `master` contains none of the migration stack, so the earlier plan rows are not on GitHub as branches/PRs.

Each module follows the migration pattern: rename commit + conversion commit, alias pair in `types/index.d.ts`, `keepEs5PrototypeShape` after the lowered `extends`. Runtime behaviour is unchanged apart from the intended prototype-shape change: the classes are ES5 constructor functions again, so base methods are own properties of the subclass prototypes — `$.extend`-based subclassing (the plugin pattern) now copies the full base API, and native-class subclassing keeps working. A per-drawer prototype-shape test in `test/modules/drawer.ts` pins this (own base methods, accessors inherited, `constructor` pointing at the class, `instanceof DrawerBase`).

| Module | Highlights |
| --- | --- |
| `drawerbase` | `BaseDrawerOptions` and `DrawerConstructorParameters` move into the source; getters stay non-enumerable accessors; `DrawerBase._dataNeedsRefresh` moves from the private bridge into the class |
| `htmldrawer` | converter edges still register inside the constructor in the same order; the wrapped-tile cache data is a local `HtmlTileCacheData` interface; the static `imageCacheType`/`canvasCacheType` getters are declared |
| `canvasdrawer` | `blendSketch` also declares its legacy positional form; sub-pixel rounding helpers stay module-private; `_calculateCanvasSize` is structural (the canvas drawer returns a plain object where the base returns a `Point`) |
| `webgldrawer` | `WebglContextManager` stays module-private with typed shader-program records; `TextureInfo` interface for the private cache data; WebGL typed with `lib.dom` throughout (the only `any`s are the two `internalCache*` overrides following the base class's contract) |

## Public type changes (changelog)

- `Options.debugGridColor` accepts `string | string[]` (the default is an array)
- `DrawerBase.isSupported(options?)` takes its argument; `clear()`, the `element` getter and `minimumOverlapRequired()` are declared (they existed but were missing)
- `HTMLDrawer.imageCacheType` / `canvasCacheType` static getters declared
- `WebGLDrawerOptions` is generated from the source; `WebGLDrawer.options` is typed with it
- `Viewer.requestDrawer` returns `DrawerBase | false` with optional options (was `object | boolean` with required `drawerOptions`)
- `Browser` is an instance, not a constructor (`var Browser: Browser`)
- `TiledImage.imageToViewportRectangle` declares its `(position, current)` form

Viewer/TiledImage internals the drawers read (opacity, compositeOperation, drawerCandidates, `_clip`, `_croppingPolygons`, …) went to the private bridge `src/openseadragon.d.ts`, not the published types; `$.isCanvasTainted` and `WebGLDrawer.initShaderProgram` moved out of the test-only declarations.

## Verification

- `npm test`: every step green; full suite **681/682** — the single failure is the pre-existing `pageScroll` (polyfills; fails on the base too, documented in myviewer.md T4.4)
- `npm run dts` (check + tsd smoke) green, with new drawer cases in `test-dts/index.test-d.ts`
- Drawer suite **43/43** per drawer type (40 existing + 3 new prototype-shape tests)
- `npm run bundlesize`: 378.11 kB raw / **94.77 kB gzipped** (limits 400 kB / 95 kB)

`myviewer.md` marks phase 5 done with per-row notes and AGENTS.md lists the drawers as converted. The demo-page performance comparisons (`drawercomparison.html`, `drawerperformance.html`) remain pending real hardware, like the unrecorded §2.5 baselines.
