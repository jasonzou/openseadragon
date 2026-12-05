# OpenSeadragon TypeScript sources: architecture and module reference

This is a guide to `src/`. It covers how the parts fit together at runtime and how the build assembles them, then each module
in turn. References have the form [file:line](src/viewer.ts#L390) and point at the definition. Line numbers are as of commit
`9e803fc7`; they drift as the files change, but the names next to them stay searchable.

Related documents: [AGENTS.md](AGENTS.md) (commands, build wiring, conventions, migration rules), [CLAUDE.md](CLAUDE.md)
(short runtime overview), [myviewer.md](myviewer.md) (working notes and plans), [no-jquery.md](no-jquery.md) (the test
harness without jQuery).

## Contents

1. [The shape of the library](#1-the-shape-of-the-library)
2. [Build and load order](#2-build-and-load-order)
3. [Runtime architecture](#3-runtime-architecture)
4. [Module reference](#4-module-reference)
   - [4.1 Namespace and utilities](#41-namespace-and-utilities)
   - [4.2 Internal helpers](#42-internal-helpers-srcinternal)
   - [4.3 Types](#43-types-srctypes)
   - [4.4 Geometry and animation](#44-geometry-and-animation)
   - [4.5 Events and input](#45-events-and-input)
   - [4.6 The viewer](#46-the-viewer)
   - [4.7 Viewport, world and tiled images](#47-viewport-world-and-tiled-images)
   - [4.8 Tile sources](#48-tile-sources)
   - [4.9 Loading, caching and data types](#49-loading-caching-and-data-types)
   - [4.10 Drawers](#410-drawers)
   - [4.11 Controls, buttons, overlays, navigator, reference strip](#411-controls-buttons-overlays-navigator-reference-strip)
   - [4.12 WebAssembly, codecs and ImageOps](#412-webassembly-codecs-and-imageops)
   - [4.13 The decode worker](#413-the-decode-worker)
   - [4.14 Not in the bundle](#414-not-in-the-bundle)
5. [Rust modules](#5-rust-modules)
6. [Build scripts](#6-build-scripts)
7. [Tests](#7-tests)
8. [Conventions that shape the code](#8-conventions-that-shape-the-code)

---

## 1. The shape of the library

OpenSeadragon (OSD) is a deep-zoom image viewer. The build produces one UMD bundle that defines a single global,
`OpenSeadragon`. That global is both a function (`OpenSeadragon(options)` creates a `Viewer`) and a namespace that holds
every class (`OpenSeadragon.Viewer`, `OpenSeadragon.Point`, …) and utility (`OpenSeadragon.extend`, …).

There is no runtime module system. Every source file is an ES module that imports the namespace, defines its class, and
attaches it with a statement such as `$.Viewer = Viewer` ([src/viewer.ts:3674](src/viewer.ts#L3674)). The other modules
then use it as `$.Viewer`. The migration from ES5 JavaScript is finished: every listed module is TypeScript. The only
JavaScript source left is the five-line callable namespace, [src/internal/namespace.js](src/internal/namespace.js#L94).

The source tree, by layer:

| Layer | Files |
| --- | --- |
| Namespace and utilities | `internal/namespace.js`, `openseadragon.ts`, `util/*.ts` |
| Internal helpers (no side effects) | `internal/*.ts` |
| Type-only modules | `types/*.ts`, `workers/protocol.ts` |
| Geometry and animation | `point.ts`, `rectangle.ts`, `displayrectangle.ts`, `matrix3.ts`, `spring.ts`, `placement.ts` |
| Events and input | `eventsource.ts`, `mousetracker.ts`, `mousetracker/*.ts`, `fullscreen.ts` |
| Viewer | `viewer.ts`, `viewer/*.ts` |
| Scene | `viewport.ts`, `world.ts`, `tiledimage.ts`, `tile.ts` |
| Tile sources | `tilesource.ts` and ten formats |
| Loading and caching | `imageloader.ts`, `tilecache.ts`, `datatypeconverter.ts`, `priorityqueue.ts` |
| Drawers | `drawerbase.ts`, `htmldrawer.ts`, `canvasdrawer.ts`, `webgldrawer.ts` |
| UI | `control.ts`, `controldock.ts`, `button.ts`, `buttongroup.ts`, `overlay.ts`, `navigator.ts`, `referencestrip.ts`, `strings.ts` |
| WebAssembly and pixels | `wasm/loader.ts`, `wasm/codecs.ts`, `imageops.ts`, `internal/wasm-abi.ts`, `internal/pixels.ts` |
| Worker | `workers/image-worker.ts` (inlined as a string) |

---

## 2. Build and load order

### 2.1 The module list

[src/index.ts](src/index.ts) is the bundle entry. It imports every module for its side effects (attaching to the
namespace), in an order that matters, because a module may read `$.X` from an earlier one while it loads. A new
`src/*.ts` file must be added there; if it isn't, it is silently left out of the build. The entry's only export is the
namespace ([src/index.ts:62](src/index.ts#L62)), which Vite's UMD wrapper exposes as `OpenSeadragon`.

Load order (from `src/index.ts`): `openseadragon` → `matrix3` → `fullscreen` → `wasm/loader` → `eventsource` →
`mousetracker` → `control` → `controldock` → `placement` → `viewer` → `navigator` → `strings` → `point` → `tilesource`
→ the ten tile source formats → `priorityqueue` → `datatypeconverter` → `imageops` → `wasm/codecs` → `button` →
`buttongroup` → `rectangle` → `referencestrip` → `displayrectangle` → `spring` → `imageloader` → `tile` → `overlay` →
`drawerbase` → `htmldrawer` → `canvasdrawer` → `webgldrawer` → `viewport` → `tiledimage` → `tilecache` → `world`.

Modules that are imported by other modules rather than listed:
- `src/internal/*.ts`: helpers with no side effects.
- `src/util/*.ts`: imported only by `openseadragon.ts`.
- `src/mousetracker/*.ts`: imported only by `mousetracker.ts`.
- `src/viewer/*.ts`: imported only by `viewer.ts`.
- `src/types/*.ts`: types only.

### 2.2 Vite plugins

[vite.config.mjs](vite.config.mjs) holds the build glue as small plugins:

| Plugin | Line | Job |
| --- | --- | --- |
| `osd:template-variables` | [58](vite.config.mjs#L58) | Fills the `<%= osdVersion.x %>` / `<%= pkg.x %>` placeholders in `openseadragon.ts`. |
| `osd:typescript-es5` | [119](vite.config.mjs#L119) | Lowers TypeScript to ES5 with `typescript` itself (options at [78](vite.config.mjs#L78)): `downlevelIteration`, and `importHelpers` resolved to `src/internal/tslib.ts`. |
| `osd:inline-worker` | [163](vite.config.mjs#L163) | Transpiles `src/workers/image-worker.ts`, inlines its relative imports ([`workerScript`, 235](vite.config.mjs#L235)), minifies it, and serves it as the string module `virtual:osd/image-worker`. |
| `osd:minify` | [270](vite.config.mjs#L270) | Terser on the entry chunk → `openseadragon.min.js`. |
| `osd:copy-images` | [308](vite.config.mjs#L308) | Copies `images/` next to the bundles. |
| `osd:copy-wasm` | [320](vite.config.mjs#L320) | Copies the `.wasm` modules staged in `build/wasm/` to `build/openseadragon/wasm/`. |

Output is UMD with `strict: false` (the sources have no `"use strict"`) and `treeshake: false`.

### 2.3 Type declarations

`types/index.d.ts` is generated by [scripts/build-types.mjs](scripts/build-types.mjs) (`npm run types:aliases`). For
every export of the published modules it writes an alias into the `OpenSeadragon` namespace; exports marked `@internal`
are skipped. The bridge [src/internal/namespace.d.ts](src/internal/namespace.d.ts) gives the JavaScript namespace that
type, so `$` in a TypeScript module is both the value and the namespace of types (`$.Point`). At release,
`buildTypes()` ([scripts/build-types.mjs:298](scripts/build-types.mjs#L298)) emits declarations with `tsc` and inlines
them into `build/openseadragon/openseadragon.d.ts`.

---

## 3. Runtime architecture

### 3.1 Object graph

```
OpenSeadragon(options)                        internal/namespace.js:94
  └─ new Viewer(options)                      viewer.ts:390
       ├─ ControlDock (mixed in)               viewer.ts:629
       ├─ innerTracker / outerTracker          viewer.ts:690, 723   (MouseTracker: input)
       ├─ World                                viewer.ts:755        (ordered TiledImages)
       ├─ Viewport                             viewer.ts:826        (springs: center, zoom, rotation)
       ├─ ImageLoader                          viewer.ts:854        (download queue, shared)
       ├─ TileCache                            viewer.ts:862        (tile data, shared)
       ├─ drawer (requestDrawer)               viewer.ts:904        (WebGL, Canvas or HTML)
       ├─ Navigator (a Viewer subclass)        viewer.ts:945        (optional mini-map)
       └─ ReferenceStrip                       viewer.ts:3496       (optional, sequence mode)

World ──items──▶ TiledImage ──source──▶ TileSource (DZI, IIIF, …)
                     │ ──tiles──▶ Tile ──caches──▶ CacheRecord (in TileCache)
                     └─ loads through ImageLoader ─▶ TileSource.downloadTileStart
```

Per-instance private state that does not live on the object is kept in tables indexed by hash:
- `THIS[viewer.hash]`: [src/viewer/state.ts:71](src/viewer/state.ts#L71), filled at [src/viewer.ts:568](src/viewer.ts#L568).
- `THIS[tracker.hash]`: [src/mousetracker/state.ts:82](src/mousetracker/state.ts#L82).

### 3.2 Opening an image

1. `Viewer.open(tileSources, initialPage)` ([src/viewer.ts:1104](src/viewer.ts#L1104)) closes the current content and
   calls `addTiledImage` once per source ([1262](src/viewer.ts#L1262)). When all are added it raises `open`
   ([1187](src/viewer.ts#L1187)), or `open-failed` ([1203](src/viewer.ts#L1203)).
2. `addTiledImage(options)` ([2228](src/viewer.ts#L2228)) queues the request in `_loadQueue` ([2248](src/viewer.ts#L2248)),
   so images are added to the world in the order they were requested, whatever order they finish loading in.
3. `instantiateTileSourceClass` ([2464](src/viewer.ts#L2464)) turns the specifier (URL, descriptor object, inline
   configuration or `TileSource` instance) into a `TileSource`. For inline configuration it chooses the class with
   `TileSource.determineType` ([2571](src/viewer.ts#L2571)).
4. For a URL, `TileSource.getImageInfo` ([src/tilesource.ts:507](src/tilesource.ts#L507)) fetches the descriptor
   (`$.makeAjaxRequest` at [586](src/tilesource.ts#L586), or JSONP), then calls `determineType`
   ([535](src/tilesource.ts#L535), defined at [1111](src/tilesource.ts#L1111)). `determineType` asks each registered
   format's `supports(data, url)`, configures the chosen class, and raises `ready` ([570](src/tilesource.ts#L570)).
5. `instantiateTiledImageClass` ([src/viewer.ts:2390](src/viewer.ts#L2390)) builds the `TiledImage`. The queue loop
   ([2312](src/viewer.ts#L2312)) adds it to the world with `world.addItem` ([2348](src/viewer.ts#L2348)), and gives the
   navigator a matching copy ([2345](src/viewer.ts#L2345)).

### 3.3 The render loop

Each frame runs on `requestAnimationFrame`, scheduled by `scheduleUpdate`
([src/viewer/update.ts:45](src/viewer/update.ts#L45)) with `updateMulti` ([133](src/viewer/update.ts#L133)), which calls
`updateOnce` ([235](src/viewer/update.ts#L235)) for the viewer and every connected viewer. The first schedule is in
the `World` handler at [src/viewer.ts:766](src/viewer.ts#L766).

One frame of `updateOnce`:
1. Resize check (`doViewerResize`, [145](src/viewer/update.ts#L145)) and keyboard navigation (`handleNavKeys`,
   [168](src/viewer/update.ts#L168)).
2. `viewport.update()` ([261](src/viewer/update.ts#L261); [src/viewport.ts:1214](src/viewport.ts#L1214)) advances the
   center, zoom and rotation `Spring`s and reports whether anything moved.
3. `world.update(viewportChanged)` ([262](src/viewer/update.ts#L262); [src/world.ts:764](src/world.ts#L764)) calls
   `TiledImage.update` on every item ([src/world.ts:769](src/world.ts#L769)).
   - `TiledImage.update` ([src/tiledimage.ts:636](src/tiledimage.ts#L636)) runs `_updateLevelsForViewport`
     ([1888](src/tiledimage.ts#L1888)), which chooses the pyramid levels the view needs, visits the visible tiles
     ([`_visitTiles`, 2360](src/tiledimage.ts#L2360)), blends and positions them ([`_blendTile`, 2149](src/tiledimage.ts#L2149);
     [`_positionTile`, 2383](src/tiledimage.ts#L2383)), and starts loads for the best missing tiles
     ([`_loadTile`, 2048](src/tiledimage.ts#L2048)).
4. If anything animated, finished, was forced, or `world.needsDraw()` ([307](src/viewer/update.ts#L307)):
   - `drawWorld` ([354](src/viewer/update.ts#L354)) → `world.draw()` ([src/world.ts:789](src/world.ts#L789)) →
     `drawer.draw(items)` ([790](src/world.ts#L790));
   - overlays are redrawn ([309](src/viewer/update.ts#L309));
   - the navigator is updated ([311](src/viewer/update.ts#L311)).
5. The `animation-start`, `animation` and `animation-finish` events are raised ([297](src/viewer/update.ts#L297),
   [327](src/viewer/update.ts#L327), [341](src/viewer/update.ts#L341)), and the next frame is scheduled.

### 3.4 Loading a tile

1. `TiledImage._loadTile` ([src/tiledimage.ts:2594](src/tiledimage.ts#L2594)) builds a job and calls
   `ImageLoader.addJob` ([2598](src/tiledimage.ts#L2598); [src/imageloader.ts:672](src/imageloader.ts#L672)).
2. `ImageLoader` keeps at most `imageLoaderLimit` jobs running (`canAcceptNewJob`, [791](src/imageloader.ts#L791)).
   Others wait in its queue, which `_pumpQueue` ([917](src/imageloader.ts#L917)) drains. Sources that support batching
   are grouped into a `BatchImageJob` ([403](src/imageloader.ts#L403); staging at [716](src/imageloader.ts#L716)).
3. `ImageJob.start` ([296](src/imageloader.ts#L296)) arms the timeout ([313](src/imageloader.ts#L313)) and calls the
   source's `downloadTileStart(job)` ([src/tilesource.ts:897](src/tilesource.ts#L897)). The default implementation:
   - uses AJAX when `loadWithAjax` is set or the URL ends in an encoded format (`.jxl`, `.jp2`, `.tif`…)
     ([907](src/tilesource.ts#L907)). It sniffs the magic bytes ([916](src/tilesource.ts#L916)) and finishes with
     `jxlBytes`/`jp2Bytes`/`tiffBytes` ([918](src/tilesource.ts#L918)), or otherwise with a `rasterBlob`
     ([945](src/tilesource.ts#L945));
   - otherwise loads an `Image` element ([958](src/tilesource.ts#L958)) and finishes with type `image`
     ([962](src/tilesource.ts#L962)).
4. `job.finish(data, request, type)` ([src/imageloader.ts:342](src/imageloader.ts#L342)) → `completeJob`
   ([867](src/imageloader.ts#L867)) → the TiledImage callback → `_setTileLoaded`
   ([src/tiledimage.ts:2714](src/tiledimage.ts#L2714)).
   - `_setTileLoaded` stores the data in the `TileCache` under the tile's cache key
     ([`TileCache.cacheTile`, src/tilecache.ts:1353](src/tilecache.ts#L1353)).
   - It raises `tile-loaded` with `raiseEventAwaiting` ([2778](src/tiledimage.ts#L2778)), so plugins can await work on
     the data before the tile is drawn.
5. When the tile is drawn, the drawer asks for data in a format it supports:
   - `DrawerBase.getDataToDraw` ([src/drawerbase.ts:256](src/drawerbase.ts#L256)) calls
     `CacheRecord.getDataForRendering` ([src/tilecache.ts:237](src/tilecache.ts#L237)).
   - That converts the cached data through the `DataTypeConverter` graph if needed (§4.9), for example
     `rasterBlob → imageBitmap` in the decode worker, or `jxlBytes → imageBitmap` through WebAssembly.

### 3.5 Coordinate systems

| System | Unit | Converted by |
| --- | --- | --- |
| Viewport | Width of the first image = 1 (the world's content factor) | `Viewport.pixelFromPoint` / `pointFromPixel` ([src/viewport.ts:1378](src/viewport.ts#L1378), [1425](src/viewport.ts#L1425)) |
| Image | Pixels of one image | `TiledImage.viewportToImageCoordinates` / `imageToViewportCoordinates` ([src/tiledimage.ts:952](src/tiledimage.ts#L952), [989](src/tiledimage.ts#L989)) |
| Viewer element | CSS pixels from the viewer's top-left | `Viewport.viewerElementToViewportCoordinates` ([1693](src/viewport.ts#L1693)) |
| Window | Page CSS pixels | `Viewport.windowToViewportCoordinates` ([1740](src/viewport.ts#L1740)) |
| Drawer | Device pixels of the drawing canvas | `DrawerBase.viewportCoordToDrawerCoord` ([src/drawerbase.ts:465](src/drawerbase.ts#L465)) |

The pure math is in [src/internal/coords.ts](src/internal/coords.ts) (§4.2). With several images, `Viewport`'s own
image conversions warn and only apply to the first image; use the `TiledImage` versions instead.

### 3.6 Events

`Viewer`, `World`, `TiledImage`, `TileSource` and `Button` extend `EventSource` ([src/eventsource.ts:96](src/eventsource.ts#L96)).
Each event name and payload is documented twice, and both must change together:
- as a JSDoc `@event` block next to the `raiseEvent` call (the source of the API docs);
- as a typed entry in an event map in [src/types/events.ts](src/types/events.ts), for example `ViewerEventMap` at
  [49](src/types/events.ts#L49).

---

## 4. Module reference

Each entry gives what the module is for, its main definitions with line numbers, and how it connects to the others.
Methods whose name starts with `_` are internal, even when they are public in TypeScript.

### 4.1 Namespace and utilities

#### `src/internal/namespace.js` (98 lines)
The callable namespace `function OpenSeadragon(options) { return new OpenSeadragon.Viewer(options); }`
([94](src/internal/namespace.js#L94)), exported as default ([98](src/internal/namespace.js#L98)). It is the one
JavaScript source left. A TypeScript module cannot export one name that is both a value and a namespace of types, so
[src/internal/namespace.d.ts](src/internal/namespace.d.ts) gives it its type: the `types/index.d.ts` namespace plus
private members such as `$.console`.

#### `src/openseadragon.ts` (1146 lines)
Builds the namespace and holds the `@namespace` and `Options` JSDoc for the API docs.
- Imports the namespace ([85](src/openseadragon.ts#L85)) and every utility ([87–112](src/openseadragon.ts#L87)).
- Attaches them in the original order: `extend` first ([1045](src/openseadragon.ts#L1045)), then the rest in one
  `$.extend($, {...})` block ([1047](src/openseadragon.ts#L1047)), checked with `satisfies Partial<Namespace>`
  ([1107](src/openseadragon.ts#L1107)).
- Computes members when it loads:
  - `console` ([1110](src/openseadragon.ts#L1110));
  - `Browser` and its detection ([1122](src/openseadragon.ts#L1122), [1128](src/openseadragon.ts#L1128));
  - the URL parameters ([1136](src/openseadragon.ts#L1136));
  - `requestAnimationFrame`/`cancelAnimationFrame` ([1139](src/openseadragon.ts#L1139));
  - `Promise` ([1142](src/openseadragon.ts#L1142)).
- Every other module imports `$` from here. The members computed at load are declared in
  [src/types/namespace.ts](src/types/namespace.ts).

#### `src/util/` (namespace utilities)
Imported only by `openseadragon.ts`. They read the namespace from `internal/namespace.js` (never from
`openseadragon.ts`, which avoids an import cycle), and only when called.

| File | Main exports |
| --- | --- |
| [types.ts](src/util/types.ts) | `isFunction` [126](src/util/types.ts#L126), `isArray` [136](src/util/types.ts#L136), `type` [160](src/util/types.ts#L160), `isPlainObject` [173](src/util/types.ts#L173), `freezeObject` [221](src/util/types.ts#L221), `extend` [240](src/util/types.ts#L240) (jQuery-style, deep with `true` first) |
| [settings.ts](src/util/settings.ts) | `DEFAULT_SETTINGS` [109](src/util/settings.ts#L109): the default of every option. Examples: `drawer` [266](src/util/settings.ts#L266), `imageLoaderLimit` [296](src/util/settings.ts#L296), `maxImageCacheCount` [297](src/util/settings.ts#L297), `wasm`/`wasmUrl`/`rawPixelsWindow` [298–300](src/util/settings.ts#L298) |
| [dom.ts](src/util/dom.ts) | `getElement` [136](src/util/dom.ts#L136), `getElementPosition` [168](src/util/dom.ts#L168), `getElementOffset` [200](src/util/dom.ts#L200), `getElementSize` [236](src/util/dom.ts#L236), `getMousePosition` [361](src/util/dom.ts#L361), `getPageScroll`/`setPageScroll` [403](src/util/dom.ts#L403)/[442](src/util/dom.ts#L442), `getWindowSize` [494](src/util/dom.ts#L494), `makeNeutralElement` [583](src/util/dom.ts#L583), `setElementOpacity` [621](src/util/dom.ts#L621), `addClass`/`removeClass` [706](src/util/dom.ts#L706)/[724](src/util/dom.ts#L724) |
| [events.ts](src/util/events.ts) | `normalizeEventListenerOptions` [111](src/util/events.ts#L111), `selectAddEvent`/`selectRemoveEvent` [154](src/util/events.ts#L154)/[186](src/util/events.ts#L186), `cancelEvent` [213](src/util/events.ts#L213), `stopEvent` [236](src/util/events.ts#L236) |
| [net.ts](src/util/net.ts) | `parseUrlParameters` [117](src/util/net.ts#L117), `makeAjaxRequest` [233](src/util/net.ts#L233) (options object or legacy arguments), `jsonp` [353](src/util/net.ts#L353), `parseXml` [441](src/util/net.ts#L441), `parseJSON` [463](src/util/net.ts#L463), `imageFormatSupported` [476](src/util/net.ts#L476), `setImageFormatsSupported` [504](src/util/net.ts#L504) |
| [support.ts](src/util/support.ts) | `detectCanvas` [97](src/util/support.ts#L97), `isCanvasTainted` [110](src/util/support.ts#L110), `detectEventListenerOptions` [151](src/util/support.ts#L151), `getCurrentPixelDensityRatio` [196](src/util/support.ts#L196) |
| [browser.ts](src/util/browser.ts) | `selectConsole` [113](src/util/browser.ts#L113), `detectBrowser` [153](src/util/browser.ts#L153), `selectAnimationFrames` [266](src/util/browser.ts#L266) |
| [promise.ts](src/util/promise.ts) | `SyncPromise` [118](src/util/promise.ts#L118) (a synchronous stand-in), `selectPromise` [228](src/util/promise.ts#L228) |
| [misc.ts](src/util/misc.ts) | `now` [99](src/util/misc.ts#L99), `indexOf` [125](src/util/misc.ts#L125), `trace` [180](src/util/misc.ts#L180) (async debugging; never commit calls) |
| [enums.ts](src/util/enums.ts) | `BROWSERS` [104](src/util/enums.ts#L104), `SUBPIXEL_ROUNDING_OCCURRENCES` [127](src/util/enums.ts#L127) |

#### `src/strings.ts` (131 lines)
The UI message table: `getString(prop, ...args)` ([87](src/strings.ts#L87)) substitutes `{0}`-style arguments, and
`setString(prop, value)` ([116](src/strings.ts#L116)) replaces an entry, for example to localize.

### 4.2 Internal helpers (`src/internal/`)
TypeScript-only modules with no side effects (nothing on the namespace). They are imported where they are needed and
never aliased in the published types.

| File | Purpose and exports |
| --- | --- |
| [inherit.ts](src/internal/inherit.ts) | Keeps lowered classes usable by ES5 inheritance (§8). `callAsFunction` [51](src/internal/inherit.ts#L51) runs a constructor as a function, `keepEs5PrototypeShape` [72](src/internal/inherit.ts#L72) is for `extends`, `keepAccessorsEnumerable` [100](src/internal/inherit.ts#L100) makes accessors copyable by `$.extend`, `mixInMissing` [129](src/internal/inherit.ts#L129) copies base methods without `extends` |
| [coords.ts](src/internal/coords.ts) | Viewport math as pure functions: `constrainAxis` [61](src/internal/coords.ts#L61), `homeZoom` [93](src/internal/coords.ts#L93), `rotationStart` [118](src/internal/coords.ts#L118), `pixelFromPoint`/`pointFromPixel` [139](src/internal/coords.ts#L139)/[144](src/internal/coords.ts#L144), `viewportToImageZoom` [170](src/internal/coords.ts#L170) |
| [tslib.ts](src/internal/tslib.ts) | The tslib helpers the ES5 lowering emits (`__extends` [50](src/internal/tslib.ts#L50), `__values` [67](src/internal/tslib.ts#L67), `__read` [88](src/internal/tslib.ts#L88), `__spreadArray` [119](src/internal/tslib.ts#L119)). A helper missing here is a build error |
| [iter.ts](src/internal/iter.ts) | `toArray` [48](src/internal/iter.ts#L48) and `firstOf` [57](src/internal/iter.ts#L57) over iterables (ES5-safe) |
| [wasm-abi.ts](src/internal/wasm-abi.ts) | JavaScript side of the Rust ABI (§5): `withAllocations` [122](src/internal/wasm-abi.ts#L122) (frees in `finally`), `view` [146](src/internal/wasm-abi.ts#L146), `checkStatus` [154](src/internal/wasm-abi.ts#L154), `lastError` [90](src/internal/wasm-abi.ts#L90), `isTrap` [112](src/internal/wasm-abi.ts#L112), `decodeWithCodec` [166](src/internal/wasm-abi.ts#L166). It has no imports because it is also inlined into the worker |
| [pixels.ts](src/internal/pixels.ts) | TypeScript twins of the pixel kernels: `luminance` [47](src/internal/pixels.ts#L47), `applyLut` [56](src/internal/pixels.ts#L56), `colormap` [69](src/internal/pixels.ts#L69), `rawToRgba` [84](src/internal/pixels.ts#L84), `highByteLut` [108](src/internal/pixels.ts#L108) |
| [encoded-types.ts](src/internal/encoded-types.ts) | `detectEncodedType` [65](src/internal/encoded-types.ts#L65) by magic bytes, and `encodedTypeForUrl` [85](src/internal/encoded-types.ts#L85) by extension |
| [worker-source.ts](src/internal/worker-source.ts) | `imageWorkerSource` [51](src/internal/worker-source.ts#L51): the inlined worker as a string |
| [virtual-modules.d.ts](src/internal/virtual-modules.d.ts) | Declares `virtual:osd/image-worker` |

### 4.3 Types (`src/types/`)
Types only; nothing exists at runtime. They are aliased in `types/index.d.ts` like any source.

- [options.ts](src/types/options.ts):
  - `Options` ([53](src/types/options.ts#L53)) is every viewer option, mirrored by `DEFAULT_SETTINGS`.
  - `GestureSettings` ([14](src/types/options.ts#L14)), `NavImages` ([35](src/types/options.ts#L35)),
    `DrawerType` ([47](src/types/options.ts#L47)).
  - `ImageOptions` ([280](src/types/options.ts#L280)) and `TileSourceSpecifier` ([308](src/types/options.ts#L308)) are
    what `addTiledImage` takes.
- [events.ts](src/types/events.ts):
  - One event map per class: `ButtonEventMap` [22](src/types/events.ts#L22), `TiledImageEventMap`
    [36](src/types/events.ts#L36), `TileSourceEventMap` [44](src/types/events.ts#L44), `ViewerEventMap`
    [49](src/types/events.ts#L49), `WorldEventMap` [123](src/types/events.ts#L123).
  - The payload interfaces, from `OSDEvent` [130](src/types/events.ts#L130) on.
- [mousetracker-events.ts](src/types/mousetracker-events.ts): `MouseTrackerOptions` ([9](src/types/mousetracker-events.ts#L9))
  and the handler payloads, for example `DragMouseTrackerEvent` ([197](src/types/mousetracker-events.ts#L197)).
- [namespace.ts](src/types/namespace.ts): members `openseadragon.ts` computes when it loads, such as `Browser`
  ([10](src/types/namespace.ts#L10)), `version` ([29](src/types/namespace.ts#L29)), `addEvent`
  ([36](src/types/namespace.ts#L36)) and the `supports*` constants.

### 4.4 Geometry and animation

#### `src/point.ts` (245 lines) – `Point`
A 2-D point or vector, `Point` ([45](src/point.ts#L45)). Arithmetic returns new points: `plus` [79](src/point.ts#L79),
`minus` [93](src/point.ts#L93), `times` [107](src/point.ts#L107), `divide` [121](src/point.ts#L121). Also
`distanceTo` [144](src/point.ts#L144), `rotate(degrees, pivot)` [199](src/point.ts#L199) and
`equals` [180](src/point.ts#L180).

#### `src/rectangle.ts` (567 lines) – `Rect`
A rectangle with an optional rotation in degrees about its top-left corner, `Rect` ([55](src/rectangle.ts#L55)).
- Construction: `fromSummits` [131](src/rectangle.ts#L131) builds one from three corners.
- Corners and size: `getTopLeft` [178](src/rectangle.ts#L178) … `getCenter` [227](src/rectangle.ts#L227).
- Set operations: `union` [297](src/rectangle.ts#L297); `intersection` [324](src/rectangle.ts#L324), which also handles
  rotated rectangles through their segments [432](src/rectangle.ts#L432).
- Bounds: `rotate` [451](src/rectangle.ts#L451), `getBoundingBox` [486](src/rectangle.ts#L486),
  `getIntegerBoundingBox` [510](src/rectangle.ts#L510), `containsPoint` [527](src/rectangle.ts#L527).

#### `src/displayrectangle.ts` (78 lines) – `DisplayRect`
A `Rect` with `minLevel` and `maxLevel` ([53](src/displayrectangle.ts#L53)), used by DZI's `DisplayRects`
(sparse images). It extends `Rect`, so it calls `keepEs5PrototypeShape`.

#### `src/matrix3.ts` (311 lines) – `Mat3`
A 3×3 matrix for the WebGL drawer's transforms ([89](src/matrix3.ts#L89)).
- Constructors: `makeIdentity` [109](src/matrix3.ts#L109), `makeTranslation` [125](src/matrix3.ts#L125),
  `makeRotation` [140](src/matrix3.ts#L140), `makeScaling` [158](src/matrix3.ts#L158).
- Products: `multiply` [172](src/matrix3.ts#L172), and `scaleAndTranslate*` variants
  [228–286](src/matrix3.ts#L228) that avoid allocating.

#### `src/spring.ts` (284 lines) – `Spring`
An animated value with `current`, `start` and `target`, `Spring` ([61](src/spring.ts#L61)).
- `springTo(target)` [183](src/spring.ts#L183) animates; `resetTo` [165](src/spring.ts#L165) jumps;
  `shiftBy` [204](src/spring.ts#L204) moves both ends.
- `update()` [235](src/spring.ts#L235) advances it on an ease curve (`transform` [288](src/spring.ts#L288)) and
  returns whether it is still moving.
- In exponential mode ([217](src/spring.ts#L217)) it animates in log space; the viewport's zoom spring uses it.

#### `src/placement.ts` (156 lines) – `Placement`
A frozen enum-like object ([67](src/placement.ts#L67)): `CENTER`, `TOP_LEFT`, … Each value carries `isLeft`,
`isHorizontallyCentered`, … in `Placement.properties`. The type is the union of the values
([154](src/placement.ts#L154)); it is not a TypeScript `enum` (§8).

### 4.5 Events and input

#### `src/eventsource.ts` (398 lines) – `EventSource`
The event base class ([96](src/eventsource.ts#L96)), generic over an event map.
- `addHandler(name, fn, userData, priority)` [149](src/eventsource.ts#L149) adds a handler; higher priority runs first.
- `addOnceHandler` [121](src/eventsource.ts#L121) adds one that removes itself after a set number of calls.
- `removeHandler` [188](src/eventsource.ts#L188) and `removeAllHandlers` [227](src/eventsource.ts#L227).
- `getHandler` [243](src/eventsource.ts#L243) composes the handlers into one function.
- `raiseEvent` [332](src/eventsource.ts#L332) calls them synchronously and catches their errors.
- `raiseEventAwaiting` [358](src/eventsource.ts#L358) awaits async handlers in turn; `tile-loaded` and the invalidation
  events use it.
- `rejectEventHandler`/`allowEventHandler` [382](src/eventsource.ts#L382)/[393](src/eventsource.ts#L393) (internal) refuse
  new handlers for an event name, logging a message, and allow them again.

#### `src/mousetracker.ts` (1355 lines) and `src/mousetracker/` – `MouseTracker`
Turns DOM pointer, mouse, touch, keyboard, focus and wheel events on one element into gestures: press, release, click,
double-click, drag, drag end, pinch, scroll and so on.

- **Facade** [src/mousetracker.ts](src/mousetracker.ts):
  - `GesturePoint` [131](src/mousetracker.ts#L131) is one tracked pointer.
  - `GesturePointList` [159](src/mousetracker.ts#L159) holds the pointers of one type (`add` [222](src/mousetracker.ts#L222),
    `getPrimary` [270](src/mousetracker.ts#L270)).
  - `MouseTracker` [389](src/mousetracker.ts#L389): the constructor [448](src/mousetracker.ts#L448) takes an options
    object or the legacy `(element, clickTimeThreshold, clickDistThreshold)` arguments.
  - `setTracking` [582](src/mousetracker.ts#L582) and `setCooperativeGestureHandling` [599](src/mousetracker.ts#L599).
  - Handler slots default to `noop` [690](src/mousetracker.ts#L690).
- **[state.ts](src/mousetracker/state.ts)**: per-tracker state and helpers.
  - `THIS` [82](src/mousetracker/state.ts#L82) holds the private state.
  - `startTracking`/`stopTracking` [270](src/mousetracker/state.ts#L270)/[303](src/mousetracker/state.ts#L303) add and
    remove the DOM listeners.
  - `capturePointer`/`releasePointer` [367](src/mousetracker/state.ts#L367)/[420](src/mousetracker/state.ts#L420) handle
    pointer capture, emulated with document listeners when the browser lacks it.
  - `gesturePointVelocityTracker` [151](src/mousetracker/state.ts#L151) supplies the velocity for flick gestures.
  - `getMouseAbsolute` [511](src/mousetracker/state.ts#L511) and `getMouseRelative` [520](src/mousetracker/state.ts#L520).
- **[events.ts](src/mousetracker/events.ts)**: one handler per DOM event, for example `onPointerDown`
  [944](src/mousetracker/events.ts#L944), `onPointerMove` [1073](src/mousetracker/events.ts#L1073),
  `onWheel` [432](src/mousetracker/events.ts#L432), `onTouchStart` [553](src/mousetracker/events.ts#L553) and
  `onKeyDown` [210](src/mousetracker/events.ts#L210).
  - `preProcessEvent` [1255](src/mousetracker/events.ts#L1255) asks the user's `preProcessEventHandler` whether to stop
    propagation or prevent the default.
  - `getEventProcessDefaults` [1165](src/mousetracker/events.ts#L1165) sets the defaults for each event type.
- **[gestures.ts](src/mousetracker/gestures.ts)**: the gesture state machine, one function per pointer transition:
  `updatePointerDown` [259](src/mousetracker/gestures.ts#L259), `updatePointerUp`
  [419](src/mousetracker/gestures.ts#L419) (click, double-click, drag end), `updatePointerMove`
  [663](src/mousetracker/gestures.ts#L663) (drag, pinch), `handlePointerStop` [826](src/mousetracker/gestures.ts#L826).

#### `src/fullscreen.ts` (233 lines)
Detects the full-screen API, prefixed or not: `detectFullScreenApi` ([99](src/fullscreen.ts#L99)), `fullScreenApi`
([212](src/fullscreen.ts#L212)). It exports `isFullScreen`, `requestFullScreen`, `exitFullScreen` and the event names
([215–229](src/fullscreen.ts#L215)). `Viewer.setFullScreen` uses it.

### 4.6 The viewer

#### `src/viewer.ts` (3675 lines) – `Viewer`
The main object ([177](src/viewer.ts#L177)), extending `EventSource<ViewerEventMap>`. It also gets `ControlDock`'s
methods through `mixInMissing` and an interface merge ([3652](src/viewer.ts#L3652)), and every resolved option as an own
field (`ViewerSettings`, [3659](src/viewer.ts#L3659)).

Constructor ([390](src/viewer.ts#L390)): merges the options over `DEFAULT_SETTINGS`, then registers the private state
([568](src/viewer.ts#L568)) and runs the `ControlDock` constructor on itself ([629](src/viewer.ts#L629)). It then
creates, in order:
- the `innerTracker` on the canvas ([690](src/viewer.ts#L690)) and the `outerTracker` on the container
  ([723](src/viewer.ts#L723));
- the standard controls ([739](src/viewer.ts#L739); `bindStandardControls` [2780](src/viewer.ts#L2780));
- the `World` ([755](src/viewer.ts#L755)) and the `Viewport` ([826](src/viewer.ts#L826));
- the shared `ImageLoader` ([854](src/viewer.ts#L854)) and `TileCache` ([862](src/viewer.ts#L862));
- the drawer ([904](src/viewer.ts#L904)) and the optional navigator ([945](src/viewer.ts#L945)).

Public API by area:

| Area | Methods |
| --- | --- |
| Content | `open` [1104](src/viewer.ts#L1104), `close` [1299](src/viewer.ts#L1299), `destroy` [1353](src/viewer.ts#L1353), `addTiledImage` [2228](src/viewer.ts#L2228), `addSimpleImage` [2603](src/viewer.ts#L2603), `isOpen` [1015](src/viewer.ts#L1015), `getFullyLoaded` [1047](src/viewer.ts#L1047), `whenFullyLoaded` [1058](src/viewer.ts#L1058), `requestInvalidate` [1282](src/viewer.ts#L1282) |
| Drawer | `requestDrawer(candidate, options)` [1484](src/viewer.ts#L1484), `setDebugMode` [1661](src/viewer.ts#L1661) |
| Input | `setMouseNavEnabled` [1563](src/viewer.ts#L1563), `setKeyboardNavEnabled` [1595](src/viewer.ts#L1595), `setCooperativeGestures` [3338](src/viewer.ts#L3338), `gestureSettingsByDeviceType` [3309](src/viewer.ts#L3309) |
| Display | `setFullPage` [1796](src/viewer.ts#L1796), `setFullScreen` [2019](src/viewer.ts#L2019), `setVisible` [2137](src/viewer.ts#L2137), `forceRedraw` [2674](src/viewer.ts#L2674), `forceResize` [2682](src/viewer.ts#L2682) |
| Controls | `setControlsEnabled` [1635](src/viewer.ts#L1635), `addButton` [1774](src/viewer.ts#L1774), `bindSequenceControls` [2691](src/viewer.ts#L2691), `bindStandardControls` [2780](src/viewer.ts#L2780) |
| Sequence mode | `currentPage` [2967](src/viewer.ts#L2967), `goToPage` [2976](src/viewer.ts#L2976), `goToPreviousPage`/`goToNextPage` [3558](src/viewer.ts#L3558)/[3574](src/viewer.ts#L3574), `addReferenceStrip` [3487](src/viewer.ts#L3487) |
| Overlays | `addOverlay` [3026](src/viewer.ts#L3026), `updateOverlay` [3085](src/viewer.ts#L3085), `removeOverlay` [3124](src/viewer.ts#L3124), `clearOverlays` [3158](src/viewer.ts#L3158), `getOverlayById` [3184](src/viewer.ts#L3184) |
| Network | `setAjaxHeaders` [1737](src/viewer.ts#L1737) |
| Zoom buttons | `startZoomInAction` [3591](src/viewer.ts#L3591), `singleZoomInAction` [3624](src/viewer.ts#L3624), … |

`$.determineDrawer` is attached at [3675](src/viewer.ts#L3675).

#### `src/viewer/` – the viewer's internal parts
Split out of `viewer.ts`; imported only by it.

| File | Contents |
| --- | --- |
| [state.ts](src/viewer/state.ts) | `ViewerState` [43](src/viewer/state.ts#L43) and its table `THIS` [71](src/viewer/state.ts#L71); `_getSafeElemSize` [79](src/viewer/state.ts#L79) |
| [update.ts](src/viewer/update.ts) | The render loop (§3.3): `scheduleUpdate` [45](src/viewer/update.ts#L45), `updateMulti` [133](src/viewer/update.ts#L133), `updateOnce` [235](src/viewer/update.ts#L235), `drawWorld` [354](src/viewer/update.ts#L354), `doViewerResize` [145](src/viewer/update.ts#L145), `handleNavKeys` [168](src/viewer/update.ts#L168); controls auto-hide `beginControlsAutoHide` [61](src/viewer/update.ts#L61), `updateControlsFade` [80](src/viewer/update.ts#L80) |
| [input.ts](src/viewer/input.ts) | MouseTracker handlers bound to the viewer, which raise the `canvas-*` events and apply the default actions (`gestureSettings`): `onCanvasClick` [267](src/viewer/input.ts#L267) (click to zoom), `onCanvasDrag` [375](src/viewer/input.ts#L375) (pan), `onCanvasDragEnd` [473](src/viewer/input.ts#L473) (flick), `onCanvasPinch` [735](src/viewer/input.ts#L735), `onCanvasScroll` [860](src/viewer/input.ts#L860), `onCanvasKeyDown` [164](src/viewer/input.ts#L164) with `getActiveActionFromKey` [108](src/viewer/input.ts#L108), `onContainerEnter`/`Leave` [938](src/viewer/input.ts#L938)/[971](src/viewer/input.ts#L971) (controls fade) |
| [controls.ts](src/viewer/controls.ts) | Button wiring: `makeNavImages` [83](src/viewer/controls.ts#L83), `resolveUrl` [50](src/viewer/controls.ts#L50) (`prefixUrl`), `doZoom` [138](src/viewer/controls.ts#L138), `onHome` [160](src/viewer/controls.ts#L160), `onFullScreen` [167](src/viewer/controls.ts#L167), `onRotateLeft`/`Right` [185](src/viewer/controls.ts#L185)/[199](src/viewer/controls.ts#L199), `onFlip` [216](src/viewer/controls.ts#L216), `setButtonAtZoomLimit` [120](src/viewer/controls.ts#L120) |
| [drawers.ts](src/viewer/drawers.ts) | Choosing a drawer: `determineDrawer(id)` [83](src/viewer/drawers.ts#L83) maps `"webgl"`/`"canvas"`/`"html"` to classes; `getAutoDrawerCandidates` [71](src/viewer/drawers.ts#L71) gives `"auto"` = `['webgl','canvas']`, or `['canvas']` on iOS [76](src/viewer/drawers.ts#L76) |
| [overlays.ts](src/viewer/overlays.ts) | `getOverlayObject` [60](src/viewer/overlays.ts#L60) normalizes the overlay forms `addOverlay` accepts; `getOverlayIndex` [132](src/viewer/overlays.ts#L132) |

`requestDrawer` ([src/viewer.ts:1484](src/viewer.ts#L1484)) tries each candidate in the `drawer` option in turn (defaults
at [src/util/settings.ts:266](src/util/settings.ts#L266)): it checks the class's `isSupported`, builds the drawer, and
falls back to the next candidate on failure.

### 4.7 Viewport, world and tiled images

#### `src/viewport.ts` (1920 lines) – `Viewport`
The camera ([110](src/viewport.ts#L110)). It holds four springs: `centerSpringX`/`Y` ([253](src/viewport.ts#L253)),
`zoomSpring` (exponential, [263](src/viewport.ts#L263)) and `degreesSpring` ([272](src/viewport.ts#L272)).
- **Home and limits:**
  - `setHomeBounds` [321](src/viewport.ts#L321), `getHomeZoom` [378](src/viewport.ts#L378),
    `goHome` [421](src/viewport.ts#L421);
  - `getMinZoom`/`getMaxZoom` [443](src/viewport.ts#L443)/[455](src/viewport.ts#L455);
  - `applyConstraints` [699](src/viewport.ts#L699), with `_applyZoomConstraints` [624](src/viewport.ts#L624) and
    `_applyBoundaryConstraints` [636](src/viewport.ts#L636) (`visibilityRatio`, `constrainDuringPan`).
- **State:** `getBounds` [520](src/viewport.ts#L520), `getCenter` [576](src/viewport.ts#L576),
  `getZoom` [615](src/viewport.ts#L615). Each takes `current`: the animated value rather than the target.
- **Movement:**
  - `panBy`/`panTo` [902](src/viewport.ts#L902)/[921](src/viewport.ts#L921);
  - `zoomBy`/`zoomTo` [956](src/viewport.ts#L956)/[971](src/viewport.ts#L971), which keep a reference point fixed
    through `_adjustCenterSpringsForZoomPoint` [1279](src/viewport.ts#L1279);
  - `fitBounds` [824](src/viewport.ts#L824) and `fitBoundsWithConstraints` [843](src/viewport.ts#L843);
  - `setRotation` [1017](src/viewport.ts#L1017), `rotateTo` [1057](src/viewport.ts#L1057),
    `rotateBy` [1118](src/viewport.ts#L1118); `setFlip` [1852](src/viewport.ts#L1852).
- **Frame:** `update()` [1214](src/viewport.ts#L1214) advances the springs; `resize` [1129](src/viewport.ts#L1129).
- **Conversions:** §3.5 (lines [1309–1830](src/viewport.ts#L1309)).
- **Other:** `setMaxZoomPixelRatio` [1896](src/viewport.ts#L1896). `degrees` is an accessor
  ([292](src/viewport.ts#L292)), so the class calls `keepAccessorsEnumerable`.

#### `src/world.ts` (977 lines) – `World`
The ordered list of `TiledImage`s ([78](src/world.ts#L78)).
- `addItem` [133](src/world.ts#L133), `removeItem` [242](src/world.ts#L242), `removeAll` [264](src/world.ts#L264),
  `setItemIndex` [203](src/world.ts#L203) (z-order).
- `update` [764](src/world.ts#L764) and `draw` [789](src/world.ts#L789) are the frame steps.
- `arrange` [853](src/world.ts#L853) lays the items out in rows or columns (collection mode).
- `_figureSizes` [909](src/world.ts#L909) computes the home bounds and the content factor (`getHomeBounds`
  [812](src/world.ts#L812), `getContentFactor` [822](src/world.ts#L822)).
- `requestInvalidate` [297](src/world.ts#L297) re-runs the `tile-invalidated` pipeline on the loaded tiles. Plugins use
  it to re-filter tiles, and `ensureTilesUpToDate` [722](src/world.ts#L722) supports it.

#### `src/tiledimage.ts` (3127 lines) – `TiledImage`
One image in the world ([189](src/tiledimage.ts#L189)): a `TileSource` placed at a position and size in viewport
coordinates, with its own opacity, clip, flip, rotation and cropping polygons.
- **Frame:** `update(viewportChanged)` [636](src/tiledimage.ts#L636) → `_updateLevelsForViewport`
  [1888](src/tiledimage.ts#L1888):
  - visits the tiles in view (`_visitTiles` [2360](src/tiledimage.ts#L2360); `forEachVisibleTile`
    [3120](src/tiledimage.ts#L3120) and `visibleTileRange` [3175](src/tiledimage.ts#L3175) are the pure versions);
  - chooses the tiles to load with `_compareTiles` [2868](src/tiledimage.ts#L2868);
  - tracks which areas are already covered by loaded tiles: `_providesCoverage` [2954](src/tiledimage.ts#L2954),
    `_isCovered` [2999](src/tiledimage.ts#L2999), `_setCoverage` [3048](src/tiledimage.ts#L3048).
- **Drawing:** `getTilesToDraw` [1621](src/tiledimage.ts#L1621) is what drawers call; `_getLevelOpacity`
  [2124](src/tiledimage.ts#L2124) and `_blendTile` [2149](src/tiledimage.ts#L2149) fade levels in.
- **Loading:** `_loadTile` [2594](src/tiledimage.ts#L2594), `_setTileLoaded` [2714](src/tiledimage.ts#L2714), and
  `_tryFindTileCacheRecord` [2476](src/tiledimage.ts#L2476), which reuses a record already in the cache.
- **Geometry:**
  - `getBounds` [826](src/tiledimage.ts#L826), `getClippedBounds` [864](src/tiledimage.ts#L864),
    `getTileBounds` [887](src/tiledimage.ts#L887);
  - `setPosition` [1175](src/tiledimage.ts#L1175), `setWidth`/`setHeight` [1211](src/tiledimage.ts#L1211)/[1221](src/tiledimage.ts#L1221),
    `fitBounds` [1291](src/tiledimage.ts#L1291);
  - `setClip` [1360](src/tiledimage.ts#L1360), `setRotation` [1565](src/tiledimage.ts#L1565),
    `setFlip` [1395](src/tiledimage.ts#L1395), `resetCroppingPolygons` [1275](src/tiledimage.ts#L1275).
- **Appearance:** `setOpacity` [1493](src/tiledimage.ts#L1493), `setCompositeOperation` [1723](src/tiledimage.ts#L1723),
  `setPreload` [1542](src/tiledimage.ts#L1542), `setRawPixelsWindow` [601](src/tiledimage.ts#L601) (window/level for
  16-bit TIFF tiles; it calls `reset` [610](src/tiledimage.ts#L610)).
- **Conversions:** image ↔ viewport ([952–1163](src/tiledimage.ts#L952)).
- **Status:** `needsDraw` [513](src/tiledimage.ts#L513), `getFullyLoaded` [527](src/tiledimage.ts#L527),
  `setIssue`/`hasIssue` [790](src/tiledimage.ts#L790)/[808](src/tiledimage.ts#L808).
- The properties are accessors (`opacity`, `flipped`, `compositeOperation`, …), so the class calls
  `keepAccessorsEnumerable`.

#### `src/tile.ts` (916 lines) – `Tile`
One tile of one level ([69](src/tile.ts#L69)): its position, size, visibility, blend state, and the keys of its cache
records.
- Cache keys: `cacheKey` [361](src/tile.ts#L361) and `originalCacheKey` [387](src/tile.ts#L387).
- Caches: `getCache` [610](src/tile.ts#L610), `addCache` [643](src/tile.ts#L643), `setCache` [708](src/tile.ts#L708),
  `removeCache` [776](src/tile.ts#L776). A tile can hold several caches; the "main" one is drawn.
- Deprecated accessors kept for compatibility: `image` [401](src/tile.ts#L401), `element` [424](src/tile.ts#L424),
  `context2D` [527](src/tile.ts#L527).
- Edge smoothing: `getScaleForEdgeSmoothing` [817](src/tile.ts#L817) and `getTranslationForEdgeSmoothing`
  [837](src/tile.ts#L837).
- `unload` [891](src/tile.ts#L891).

### 4.8 Tile sources

#### `src/tilesource.ts` (1185 lines) – `TileSource`
The base class of every format ([142](src/tilesource.ts#L142)). A format describes a pyramid: dimensions, tile size,
overlap, and `minLevel`/`maxLevel`.
- **Pyramid math:**
  - `getTileWidth`/`getTileHeight` [322](src/tilesource.ts#L322)/[337](src/tilesource.ts#L337);
  - `getLevelScale` [361](src/tilesource.ts#L361), memoized by [369](src/tilesource.ts#L369);
  - `getNumTiles` [387](src/tilesource.ts#L387), `getClosestLevel` [413](src/tilesource.ts#L413),
    `getTileAtPoint` [433](src/tilesource.ts#L433), `getTileBounds` [469](src/tilesource.ts#L469).
- **Format hooks** (overridden by subclasses): `supports(data, url)` [661](src/tilesource.ts#L661), `configure` (named
  in `ConfigureOptions` [106](src/tilesource.ts#L106)), `getTileUrl` [762](src/tilesource.ts#L762),
  `getTilePostData` [794](src/tilesource.ts#L794), `getTileAjaxHeaders` [816](src/tilesource.ts#L816),
  `tileExists` [866](src/tilesource.ts#L866).
- **Opening:** the constructor [212](src/tilesource.ts#L212) takes options or a URL; `getImageInfo`
  [507](src/tilesource.ts#L507); `determineType` [1111](src/tilesource.ts#L1111).
- **Downloading:** `downloadTileStart` [897](src/tilesource.ts#L897), `downloadTileAbort` [983](src/tilesource.ts#L983),
  batching (`batchEnabled` [680](src/tilesource.ts#L680), `downloadTileBatchStart` [1004](src/tilesource.ts#L1004)).
- **Cache hooks** (legacy API for custom caches): `createTileCache` [1037](src/tilesource.ts#L1037),
  `getTileCacheData` [1064](src/tilesource.ts#L1064).

#### The formats
Every format follows the same pattern: options interface, class, `supports`, a configure function, and a `$.X = X`
registration that makes it a candidate for `determineType`.

| Format | Class | `supports` | Notes |
| --- | --- | --- | --- |
| Deep Zoom | [`DziTileSource` dzitilesource.ts:89](src/dzitilesource.ts#L89) | [165](src/dzitilesource.ts#L165) | XML or JSON descriptor (`configureFromXML` [298](src/dzitilesource.ts#L298), `configureFromObject` [393](src/dzitilesource.ts#L393)); sparse `DisplayRects` through `tileExists` [249](src/dzitilesource.ts#L249) |
| IIIF Image API 1–3 | [`IIIFTileSource` iiiftilesource.ts:125](src/iiiftilesource.ts#L125) | [323](src/iiiftilesource.ts#L323) | `getTileUrl` [577](src/iiiftilesource.ts#L577) builds region/size/rotation/quality URLs; level-0 servers without tiles get levels from `sizes` (`constructLevels` [721](src/iiiftilesource.ts#L721), `canBeTiled` [701](src/iiiftilesource.ts#L701)). Uses `mixInMissing`, not `extends` (§8) |
| IIP | [`IIPTileSource` iiptilesource.ts:95](src/iiptilesource.ts#L95) | [150](src/iiptilesource.ts#L150) | Parses the IIP metadata response (`parseIIP` [161](src/iiptilesource.ts#L161)); `mixInMissing` |
| Iris | [`IrisTileSource` iristilesource.ts:78](src/iristilesource.ts#L78) | [135](src/iristilesource.ts#L135) | Iris RESTful metadata (`parseMetadata` [144](src/iristilesource.ts#L144)) |
| OpenStreetMap | [`OsmTileSource` osmtilesource.ts:82](src/osmtilesource.ts#L82) | [133](src/osmtilesource.ts#L133) | Fixed 256-pixel slippy-map tiles |
| TMS | [`TmsTileSource` tmstilesource.ts:67](src/tmstilesource.ts#L67) | [121](src/tmstilesource.ts#L121) | Tile Map Service; y counts from the bottom |
| Zoomify | [`ZoomifyTileSource` zoomifytilesource.ts:75](src/zoomifytilesource.ts#L75) | [153](src/zoomifytilesource.ts#L153) | `TileGroupN` folders (`_calculateAbsoluteTileNumber` [130](src/zoomifytilesource.ts#L130)) |
| Legacy | [`LegacyTileSource` legacytilesource.ts:75](src/legacytilesource.ts#L75) | [128](src/legacytilesource.ts#L128) | A list of whole images, one per level (`filterFiles` [241](src/legacytilesource.ts#L241)) |
| Simple image | [`ImageTileSource` imagetilesource.ts:80](src/imagetilesource.ts#L80) | [117](src/imagetilesource.ts#L117) | One plain image; builds the pyramid by downscaling it on canvases (`_createLevelContext2D` [293](src/imagetilesource.ts#L293)) and serves tiles from them (`downloadTileStart` [236](src/imagetilesource.ts#L236)) |
| Collection | [`TileSourceCollection` tilesourcecollection.ts:43](src/tilesourcecollection.ts#L43) | – | Removed API: it logs an error and does nothing; use `World` (`arrange`) instead |

### 4.9 Loading, caching and data types

#### `src/imageloader.ts` (943 lines) – `ImageLoader`, `ImageJob`, `BatchImageJob`
- `ImageJob` ([126](src/imageloader.ts#L126)) is one download. It has `start` [296](src/imageloader.ts#L296),
  `finish(data, request, type)` [342](src/imageloader.ts#L342) and `fail` [370](src/imageloader.ts#L370), plus a
  timeout. `userData` carries the source's request so `downloadTileAbort` can cancel it.
- `BatchImageJob` ([403](src/imageloader.ts#L403)) groups compatible jobs for sources that support batching.
- `ImageLoader` ([609](src/imageloader.ts#L609)):
  - `addJob` [672](src/imageloader.ts#L672) applies the job limit and retries (`tileRetryMax`);
  - `clear` [802](src/imageloader.ts#L802) cancels the pending jobs;
  - `completeJob` [867](src/imageloader.ts#L867) starts the next job; `isInvalidData` [941](src/imageloader.ts#L941)
    rejects empty results.

#### `src/tilecache.ts` (1981 lines) – `CacheRecord`, `InternalCacheRecord`, `TileCache`
- `CacheRecord` ([76](src/tilecache.ts#L76)) is one piece of tile data with its type. Several tiles can share it, for
  example tiles of different images with the same URL.
  - `getDataAs(type, copy)` [178](src/tilecache.ts#L178) and `transformTo(type)` [554](src/tilecache.ts#L554) convert
    it through the converter.
  - `setDataAs` [155](src/tilecache.ts#L155) replaces it (plugins call this in `tile-invalidated`).
  - `addTile`/`removeTile` [809](src/tilecache.ts#L809)/[877](src/tilecache.ts#L877) keep the reference count.
- Each drawer keeps its own derived copy, for example a WebGL texture. That copy is an `InternalCacheRecord`
  ([1099](src/tilecache.ts#L1099)), managed by:
  - `getDataForRendering(drawer, tile)` [237](src/tilecache.ts#L237);
  - `prepareForRendering` [333](src/tilecache.ts#L333);
  - `prepareInternalCacheAsync` and `prepareInternalCacheSync` [374](src/tilecache.ts#L374)/[418](src/tilecache.ts#L418).
- `TileCache` ([1289](src/tilecache.ts#L1289)) is the shared store.
  - `cacheTile(options)` [1353](src/tilecache.ts#L1353) adds or reuses a record.
  - `_freeOldRecordRoutine` [1640](src/tilecache.ts#L1640) evicts the least recently used once `maxImageCacheCount` is
    exceeded.
  - "Zombie" records ([1846](src/tilecache.ts#L1846)) are kept after their image is removed, so it can be re-added
    quickly (`allowZombieCache`).
  - Clearing: `clearTilesFor` [1744](src/tilecache.ts#L1744), `clear` [1776](src/tilecache.ts#L1776),
    `clearDrawerInternalCache` [1801](src/tilecache.ts#L1801).

#### `src/datatypeconverter.ts` (995 lines) – `DataTypeConverter`, `converter`
Converts tile data between types. Each type is a vertex of a weighted graph (`WeightedGraph` [107](src/datatypeconverter.ts#L107)),
and a conversion follows the cheapest path (`dijkstra` [156](src/datatypeconverter.ts#L156)).
- `learn(from, to, fn, costPower, costMultiplier)` [732](src/datatypeconverter.ts#L732) adds an edge;
  `learnDestroy(type, fn)` [756](src/datatypeconverter.ts#L756) adds a destructor.
- `convert(tile, data, from, ...to)` [774](src/datatypeconverter.ts#L774), `copy` [824](src/datatypeconverter.ts#L824),
  `getConversionPath` [870](src/datatypeconverter.ts#L870), `guessType` [684](src/datatypeconverter.ts#L684).
- Built-in edges, all in the constructor [526](src/datatypeconverter.ts#L526):

  | Edge | Line |
  | --- | --- |
  | `rasterBlob → image` | [549](src/datatypeconverter.ts#L549) |
  | `context2d → rasterBlob` | [572](src/datatypeconverter.ts#L572) |
  | `rasterBlob → imageBitmap` (decode worker) | [589](src/datatypeconverter.ts#L589) |
  | `imageBitmap → context2d` | [612](src/datatypeconverter.ts#L612) |
  | `image → imageBitmap` | [621](src/datatypeconverter.ts#L621) |
  | `image → context2d` | [624](src/datatypeconverter.ts#L624) |
  | Copy edges for each type | [628–634](src/datatypeconverter.ts#L628) |
  | Destructors | [650](src/datatypeconverter.ts#L650), [659](src/datatypeconverter.ts#L659) |
  | `__private__imageUrl → imageBitmap` (on the shared instance) | [951](src/datatypeconverter.ts#L951) |
- The decode worker:
  - `getIBWorker` [347](src/datatypeconverter.ts#L347) creates it from a Blob URL of `imageWorkerSource`;
  - `postWorker` [393](src/datatypeconverter.ts#L393) sends one request and waits, with a timeout;
  - `disableWorker` [330](src/datatypeconverter.ts#L330) retires it after a fatal error, and later conversions run on
    the main thread;
  - `decodeWasmInWorker` [474](src/datatypeconverter.ts#L474) (internal) is used by the codecs.
- The shared instance is `$.converter` ([946](src/datatypeconverter.ts#L946)).

#### `src/priorityqueue.ts` (388 lines) – `PriorityQueue`
A binary heap ([41](src/priorityqueue.ts#L41)) with `insert` [71](src/priorityqueue.ts#L71),
`remove` [122](src/priorityqueue.ts#L122), `peek` [148](src/priorityqueue.ts#L148) and
`decreaseKey` [170](src/priorityqueue.ts#L170). The converter's Dijkstra search uses it.

### 4.10 Drawers

#### `src/drawerbase.ts` (550 lines) – `DrawerBase`
The abstract drawer ([102](src/drawerbase.ts#L102)). Subclasses implement:
- `getType` [221](src/drawerbase.ts#L221) and `getSupportedDataFormats` [242](src/drawerbase.ts#L242) (which cache types
  they can draw);
- `static isSupported` [273](src/drawerbase.ts#L273);
- `_createDrawingElement` [284](src/drawerbase.ts#L284), `draw(tiledImages)` [294](src/drawerbase.ts#L294),
  `canRotate` [302](src/drawerbase.ts#L302), `destroy` [310](src/drawerbase.ts#L310);
- optionally the internal-cache hooks `internalCacheCreate`/`internalCacheFree` [375](src/drawerbase.ts#L375)/[385](src/drawerbase.ts#L385).

Shared logic:
- `getDataToDraw(tile)` [256](src/drawerbase.ts#L256) gets drawable data through the cache;
- `viewportToDrawerRectangle` [445](src/drawerbase.ts#L445) and `viewportCoordToDrawerCoord` [465](src/drawerbase.ts#L465)
  convert coordinates;
- `_raiseTiledImageDrawnEvent` [494](src/drawerbase.ts#L494) and `_raiseDrawerErrorEvent` [523](src/drawerbase.ts#L523);
- `_checkInterfaceImplementation` [418](src/drawerbase.ts#L418) verifies a subclass at construction.

| Drawer | Class | `draw` | Notes |
| --- | --- | --- | --- |
| HTML | [`HTMLDrawer` htmldrawer.ts:61](src/htmldrawer.ts#L61) | [213](src/htmldrawer.ts#L213) | One `<img>`/`<canvas>` per tile (`_drawTile` [305](src/htmldrawer.ts#L305)); no rotation; the DOM-based fallback |
| Canvas 2D | [`CanvasDrawer` canvasdrawer.ts:74](src/canvasdrawer.ts#L74) | [160](src/canvasdrawer.ts#L160) | `_drawTiles` [322](src/canvasdrawer.ts#L322) draws each image, through a "sketch" canvas when it needs opacity or compositing; clipping and cropping polygons (`_setClip` [744](src/canvasdrawer.ts#L744)); rotation and flip ([1021](src/canvasdrawer.ts#L1021), [1059](src/canvasdrawer.ts#L1059)); sub-pixel rounding (`determineSubPixelRoundingRule` [1158](src/canvasdrawer.ts#L1158)) |
| WebGL | [`WebGLDrawer` webgldrawer.ts:751](src/webgldrawer.ts#L751) | [1387](src/webgldrawer.ts#L1387) → `_draw` [1139](src/webgldrawer.ts#L1139) | Tiles are textures (`internalCacheCreate` [1869](src/webgldrawer.ts#L1869)) drawn in two passes; the first pass draws batches of tiles, one texture unit each, as many as the GPU allows ([579](src/webgldrawer.ts#L579)). Images that need 2-D canvas effects go through `_applyContext2dPipeline` [1522](src/webgldrawer.ts#L1522). Lost contexts are recovered (`_recreateContext` [1721](src/webgldrawer.ts#L1721)), or it falls back to a `CanvasDrawer` (`_fallbackToCanvasDrawer` [1816](src/webgldrawer.ts#L1816)) |

`WebglContextManager` ([src/webgldrawer.ts:131](src/webgldrawer.ts#L131)) owns the GL state:
- the shader programs (`_makeFirstPassShaderProgram` [506](src/webgldrawer.ts#L506), `_makeSecondPassShaderProgram`
  [605](src/webgldrawer.ts#L605));
- textures (`createTexture` [418](src/webgldrawer.ts#L418)) and their filtering and anisotropy
  ([289–331](src/webgldrawer.ts#L289));
- the framebuffer setup (`setupRenderer` [346](src/webgldrawer.ts#L346)).

### 4.11 Controls, buttons, overlays, navigator, reference strip

#### `src/control.ts` (236 lines) – `Control`, `ControlAnchor`
`ControlAnchor` ([53](src/control.ts#L53)) is the set of anchors: `NONE`, `TOP_LEFT`, …, `ABSOLUTE`. `Control`
([106](src/control.ts#L106)) wraps an element placed at an anchor, with `setVisible` [220](src/control.ts#L220) and
`setOpacity` [231](src/control.ts#L231).

#### `src/controldock.ts` (268 lines) – `ControlDock`
Owns the four corner containers ([71](src/controldock.ts#L71)). `addControl` [138](src/controldock.ts#L138),
`removeControl` [198](src/controldock.ts#L198), `setControlsEnabled` [244](src/controldock.ts#L244). `Viewer` uses it as
a mixin (§4.6).

#### `src/button.ts` (743 lines) – `Button`, `ButtonState`
An image button with four states, `REST`, `GROUP`, `HOVER` and `DOWN` ([52](src/button.ts#L52)). Each state has an image,
and the images cross-fade (`inTo`/`outTo` [686](src/button.ts#L686)/[716](src/button.ts#L716), fading
[647–679](src/button.ts#L647)). The `Button` class is at [121](src/button.ts#L121). It raises `click`, `press`,
`release` and other events through its own MouseTracker, and is disabled at zoom limits
(`_setAtZoomLimit` [543](src/button.ts#L543)).

#### `src/buttongroup.ts` (194 lines) – `ButtonGroup`
A row of buttons that light up together (`emulateEnter`/`emulateLeave` [155](src/buttongroup.ts#L155)/[168](src/buttongroup.ts#L168))
([63](src/buttongroup.ts#L63)).

#### `src/overlay.ts` (587 lines) – `Overlay`
An HTML element pinned to a point or rectangle in viewport coordinates ([174](src/overlay.ts#L174)).
- Placement uses `OverlayPlacement` [59](src/overlay.ts#L59) (= `Placement`).
- `OverlayRotationMode` [77](src/overlay.ts#L77) controls how the element follows rotation: `NO_ROTATION`,
  `EXACT` or `BOUNDING_BOX`.
- `drawHTML(container, viewport)` [338](src/overlay.ts#L338) positions it on every frame; `update`
  [516](src/overlay.ts#L516) moves it; `getBounds` [539](src/overlay.ts#L539).

#### `src/navigator.ts` (778 lines) – `Navigator`
The mini-map, a `Viewer` subclass ([90](src/navigator.ts#L90)).
- The constructor [117](src/navigator.ts#L117) builds the `displayregion` element that shows the main view.
- `update(viewport)` [440](src/navigator.ts#L440) moves that region on each main-viewer frame.
- `addTiledImage` [498](src/navigator.ts#L498) mirrors the main world's images and keeps them in step:
  `_matchBounds` [578](src/navigator.ts#L578), `_matchOpacity` [588](src/navigator.ts#L588).
- Its handlers drive the main viewport: `onCanvasClick` [610](src/navigator.ts#L610), `onCanvasDrag`
  [660](src/navigator.ts#L660) and `onCanvasScroll` [731](src/navigator.ts#L731).
- Sizing: `updateSize` [377](src/navigator.ts#L377), `setWidth`/`setHeight` [401](src/navigator.ts#L401)/[412](src/navigator.ts#L412).

#### `src/referencestrip.ts` (674 lines) – `ReferenceStrip`
A strip of thumbnails for sequence mode ([89](src/referencestrip.ts#L89)).
- `setFocus(page)` [279](src/referencestrip.ts#L279) scrolls to a page.
- Thumbnails load lazily as the strip scrolls (`loadPanels` [481](src/referencestrip.ts#L481)); each is a small viewer.
- Input: click [365](src/referencestrip.ts#L365), drag [388](src/referencestrip.ts#L388),
  scroll [438](src/referencestrip.ts#L438) and keys [597](src/referencestrip.ts#L597).

### 4.12 WebAssembly, codecs and ImageOps

#### `src/wasm/loader.ts` (287 lines)
Loads the optional `.wasm` modules built from `rust/`.
- `loadModule(name, baseUrl)` [160](src/wasm/loader.ts#L160) loads each URL only once. It compiles the module
  ([126](src/wasm/loader.ts#L126)), instantiates it ([139](src/wasm/loader.ts#L139)), and checks
  `osd_abi_version` against `ABI_VERSION` [51](src/wasm/loader.ts#L51), which must match `rust/osd-abi`.
- `loadTracked` [183](src/wasm/loader.ts#L183) records the status of each module and warns once.
  - `loadCore` [218](src/wasm/loader.ts#L218) loads `osd_core.wasm`.
  - `loadCodec(name, …)` [231](src/wasm/loader.ts#L231) loads a codec.
  - `dropModule` [242](src/wasm/loader.ts#L242) forgets a module after a trap.
- The mode (`WasmMode` [69](src/wasm/loader.ts#L69)) is `true`, `false` or `"auto"`. The URL comes from `wasmUrl` or
  from the script's own location (`currentScriptWasmUrl` [104](src/wasm/loader.ts#L104)).
- Public: `$.wasmStatus()` [282](src/wasm/loader.ts#L282) and `$.prepareWasm()` [255](src/wasm/loader.ts#L255)
  (loads ahead of time).

#### `src/wasm/codecs.ts` (179 lines)
Converter edges that decode JPEG XL, JPEG 2000 and TIFF tiles.
- `learnCodec(type, to)` [139](src/wasm/codecs.ts#L139) registers them:
  - `jxlBytes → imageBitmap` [152](src/wasm/codecs.ts#L152);
  - `jp2Bytes → imageBitmap` [153](src/wasm/codecs.ts#L153);
  - `tiffBytes → rawPixels` [154](src/wasm/codecs.ts#L154), then `rawPixels → imageBitmap` [156](src/wasm/codecs.ts#L156)
    through `ImageOps.windowLevelAsync` and the image's `rawPixelsWindow`.
- `decodeEncoded` [116](src/wasm/codecs.ts#L116) chooses where to decode:
  1. in the worker (`decodeWasmInWorker`);
  2. otherwise on the main thread (`decodeHere` [93](src/wasm/codecs.ts#L93));
  3. without the module, with the browser's decoder (`decodeNatively` [104](src/wasm/codecs.ts#L104));
  4. otherwise the tile fails with the reason (`decodeError` [134](src/wasm/codecs.ts#L134)).
- When WebAssembly exists, it registers the formats with `setImageFormatsSupported` [178](src/wasm/codecs.ts#L178), so
  a DZI with `Format="jxl"` is accepted.

#### `src/imageops.ts` (400 lines) – `ImageOps`
Public pixel operations on `ImageData` ([171](src/imageops.ts#L171)):
- `brightness` [190](src/imageops.ts#L190), `contrast` [204](src/imageops.ts#L204), `invert` [217](src/imageops.ts#L217),
  `greyscale` [230](src/imageops.ts#L230), `threshold` [244](src/imageops.ts#L244), `levels` [258](src/imageops.ts#L258)
  and `colormap` [272](src/imageops.ts#L272);
- `windowLevel(raw, center, width)` [290](src/imageops.ts#L290), which maps 8/16-bit `RawPixels`
  ([53](src/imageops.ts#L53)) to RGBA.

How it runs:
- Every operation first computes a lookup table in TypeScript: `brightnessLut` [103](src/imageops.ts#L103),
  `levelsLut` [113](src/imageops.ts#L113), `windowLut` [124](src/imageops.ts#L124), ….
- The table is then applied by `osd_core.wasm` (`runWasm` [308](src/imageops.ts#L308)) or by the TypeScript twin
  (`runTs` [341](src/imageops.ts#L341)). Because both apply the same table, their results are identical.
- The `…Async` variants use WebAssembly where `WASM_KERNELS` measured it as faster; the sync variants always use
  TypeScript.

### 4.13 The decode worker

[src/workers/image-worker.ts](src/workers/image-worker.ts) runs in a Web Worker created from a Blob URL. It is never
imported as a module; `osd:inline-worker` turns it into a string.
- **Requests and responses:** [src/workers/protocol.ts](src/workers/protocol.ts) defines the message types:
  - the requests `DecodeFromBlobRequest` [47](src/workers/protocol.ts#L47), `DecodeFromBytesRequest`
    [57](src/workers/protocol.ts#L57), `FetchDecodeRequest` [68](src/workers/protocol.ts#L68) and
    `DecodeWasmRequest` [84](src/workers/protocol.ts#L84);
  - the response `ImageWorkerResponse` [104](src/workers/protocol.ts#L104).
- **Decoding:** `decode(blob)` [69](src/workers/image-worker.ts#L69) uses `createImageBitmap`.
- **WebAssembly codecs:** the main thread posts the compiled module with each request. The worker caches one instance
  per codec ([75](src/workers/image-worker.ts#L75), instantiated at [84](src/workers/image-worker.ts#L84)) and drops it
  after a trap.

### 4.14 Not in the bundle

[src/profiler.ts](src/profiler.ts) (`Profiler` [58](src/profiler.ts#L58)) measures update times. It is deliberately
missing from `src/index.ts`.

---

## 5. Rust modules

`rust/` is a Cargo workspace ([rust/Cargo.toml](rust/Cargo.toml)). The toolchain is pinned in
[rust/rust-toolchain.toml](rust/rust-toolchain.toml). It is optional: without `cargo`, the build skips it and the
TypeScript fallbacks run.

| Crate | Output | Contents |
| --- | --- | --- |
| [osd-abi](rust/osd-abi/src/lib.rs) | rlib | The shared C ABI. Raw exports, no `wasm-bindgen`: `osd_alloc` [111](rust/osd-abi/src/lib.rs#L111) (returns null past `isize::MAX`), `osd_free` [129](rust/osd-abi/src/lib.rs#L129), last error [142](rust/osd-abi/src/lib.rs#L142)/[148](rust/osd-abi/src/lib.rs#L148), `osd_abi_version` [154](rust/osd-abi/src/lib.rs#L154). The module comment documents the conventions: who allocates, memory growth detaches JS views, errors, no panics. Feature `image` ([image.rs](rust/osd-abi/src/image.rs)): decoded-image handles (`publish` [90](rust/osd-abi/src/image.rs#L90), `osd_image_width` [135](rust/osd-abi/src/image.rs#L135) …) |
| [osd-core](rust/osd-core/src/imageops.rs) | `osd_core.wasm` | The ImageOps kernels: `apply_lut` [23](rust/osd-core/src/imageops.rs#L23), `colormap` [33](rust/osd-core/src/imageops.rs#L33), `raw_to_rgba` [46](rust/osd-core/src/imageops.rs#L46); exported as `osd_apply_lut` [156](rust/osd-core/src/imageops.rs#L156), `osd_colormap` [169](rust/osd-core/src/imageops.rs#L169), `osd_raw_to_rgba` [184](rust/osd-core/src/imageops.rs#L184) |
| [osd-jxl](rust/osd-jxl/src/lib.rs) | `osd_jxl.wasm` | JPEG XL through `jxl` (jxl-rs): `decode` [19](rust/osd-jxl/src/lib.rs#L19), `osd_decode` [101](rust/osd-jxl/src/lib.rs#L101) |
| [osd-jp2](rust/osd-jp2/src/lib.rs) | `osd_jp2.wasm` | JPEG 2000 through `hayro-jpeg2000`: `decode` [11](rust/osd-jp2/src/lib.rs#L11), `osd_decode` [52](rust/osd-jp2/src/lib.rs#L52) |
| [osd-tiff](rust/osd-tiff/src/lib.rs) | `osd_tiff.wasm` | TIFF (8/16-bit; grey, grey+alpha, RGB, RGBA; deflate and LZW) through `tiff` |

Each codec crate tests its output against `test/data/codecs/expected.json` (`tests/fixtures.rs`).
[scripts/build-wasm.mjs](scripts/build-wasm.mjs) builds the crates, runs `wasm-opt`, and stages them in `build/wasm/`.

---

## 6. Build scripts

| Script | Role |
| --- | --- |
| [scripts/test.mjs](scripts/test.mjs) | `npm test`: lint → script tests → aliases check → `tsc` (src and tests) → Rust checks → WASM build → `vite build` → declarations → bundle sizes → Vitest → dts checks |
| [scripts/build-types.mjs](scripts/build-types.mjs) | Generates `types/index.d.ts` (`generateAliases` [153](scripts/build-types.mjs#L153), `moduleExports` [92](scripts/build-types.mjs#L92), `@internal` filter [74](scripts/build-types.mjs#L74)) and the published `.d.ts` (`buildTypes` [298](scripts/build-types.mjs#L298), `inlineGeneratedDeclarations` [265](scripts/build-types.mjs#L265)) |
| [scripts/build-wasm.mjs](scripts/build-wasm.mjs) | Cargo build + `wasm-opt`; skipped with one warning when there is no `cargo`, or when `OSD_SKIP_WASM=1` |
| [scripts/check-bundle-size.js](scripts/check-bundle-size.js) | Enforces the `bundlesize` limits in `package.json` (100 kB gzipped for the bundle) |
| [scripts/vitest.mjs](scripts/vitest.mjs), [scripts/coverage.mjs](scripts/coverage.mjs) | Vitest wrapper (`--module=` filter) and Istanbul coverage |
| [scripts/serve.mjs](scripts/serve.mjs) | Static server for `npm run dev` (port 8001) |

---

## 7. Tests

- **Vitest files:** `test/modules/*.ts` run in headless Chromium, one page per file
  ([vitest.config.mjs](vitest.config.mjs)).
- **Setup:** [test/vitest/setup.ts](test/vitest/setup.ts) loads the namespace (`test/vitest/globals.ts`), then the
  helpers:
  - `Util` and `testLog` ([test/helpers/test.ts](test/helpers/test.ts));
  - `MockSeadragon` and `TouchUtil`;
  - `Dom` ([test/helpers/dom.ts](test/helpers/dom.ts)), which measures with jQuery 1.9's numbers;
  - `simulateMouse` ([test/helpers/events.ts](test/helpers/events.ts)), which dispatches synthetic mouse events.

  It also resets `#test-fixture` before each test. The tests use no jQuery.
- **Special files:**
  - `test/modules/bundle.ts` is the only test of the built `openseadragon.min.js`;
  - `test/modules/image-worker.ts` runs the inlined worker;
  - `wasm-*.ts` compare each WebAssembly feature with its TypeScript twin;
  - `test-helpers.ts` covers the helpers themselves.
- **Types:** `test-dts/index.test-d.ts` checks the public API against the published declarations (`tsd`).
- **Fixtures:** `test/data/`. The IIIF fixtures hard-code `http://localhost:8001`.

---

## 8. Conventions that shape the code

These explain patterns that look odd in the sources. The full rules are in [AGENTS.md](AGENTS.md).

- **Classes stay ES5 constructor functions.** The TypeScript is lowered to ES5, so a class compiles to a function.
  Plugins still subclass with `$.Base.apply(this, args)` and `$.extend(Sub.prototype, Base.prototype)`, which needs a
  constructor callable without `new` and enumerable prototype methods. This is why:
  - A class that uses `extends` calls `keepEs5PrototypeShape(Derived)` before `$.X = X`
    ([src/internal/inherit.ts:72](src/internal/inherit.ts#L72)).
  - A class with accessors calls `keepAccessorsEnumerable(Class)` ([100](src/internal/inherit.ts#L100)); `Tile`,
    `Viewport`, `TiledImage` and `MouseTracker` do.
  - `IIIFTileSource` and `IIPTileSource` configure `this` before running the base constructor, so they cannot
    `extend`. They use `mixInMissing(Class, Base)` ([129](src/internal/inherit.ts#L129)) and an interface merge
    instead.
  - Legacy calls that run a constructor on an existing object go through `callAsFunction`
    ([51](src/internal/inherit.ts#L51)), as `Viewer` does with `ControlDock` ([src/viewer.ts:629](src/viewer.ts#L629)).
- **No TypeScript `enum` and no `#private` fields.** Enum-like values are frozen `as const` objects with a union type
  (`Placement`, `ButtonState`, `ControlAnchor`, `OverlayRotationMode`).
- **Sloppy-mode bundle.** The output has no `"use strict"` (`strict: false`).
- **Every published export is public API.** An export becomes an alias in `types/index.d.ts` unless it is marked
  `/** @internal */`; internal test hooks such as `imageOpsWasmForTest` are marked that way. Adding, removing or
  renaming an export means running `npm run types:aliases`.
- **Every WebAssembly feature has a TypeScript twin**, which is both the fallback and the reference for parity tests.
  The codecs are the exception: their fallback is the browser's decoder, and their reference is ImageMagick's output.
- **Events are documented twice**, in JSDoc `@event` blocks and in `src/types/events.ts` (§3.6).
