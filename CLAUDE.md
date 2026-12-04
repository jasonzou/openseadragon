# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

The file imported above (AGENTS.md) is the main reference: commands, how the build is wired, test layout, conventions and how to migrate a module to TypeScript. This file adds only the runtime architecture.

## Runtime architecture

OpenSeadragon is a deep-zoom image viewer. A few object graphs make up most of it:

- **`Viewer`** (`src/viewer.ts`, the largest file, split into `src/viewer/`) owns everything. Its constructor creates the `MouseTracker`s (input), the `World`, the `Viewport`, a shared `ImageLoader` (a request queue limited by `imageLoaderLimit`), a shared `TileCache`, the drawer, and optionally the `Navigator` (a mini-map that is itself a `Viewer` subclass) and the `ReferenceStrip`. Defaults for every option are in `$.DEFAULT_SETTINGS` (`src/util/settings.ts`); the shared utilities (`$.extend`, `$.makeAjaxRequest`, browser detection and so on) are in `src/util/`, attached to the namespace by `src/openseadragon.ts`.
- **The render loop.** `scheduleUpdate`/`updateMulti` in `viewer.js` run on `requestAnimationFrame`. Each frame advances the viewport's `Spring`s (animated center and zoom), then calls `world.update()`, which calls `TiledImage.update()` on each image (choosing the tiles a level needs and queueing loads), then `world.draw()`, which hands the tiles to the drawer.
- **`World`** holds the ordered list of `TiledImage`s (multi-image, collections, sequence mode). Each **`TiledImage`** links a `TileSource` to a position in viewport coordinates and loads tiles through `ImageLoader` (`_loadTile` → `_setTileLoaded`) into `TileCache`.
- **Tile sources.** `TileSource` is the base class; formats (DZI, IIIF, IIP, Iris, OSM, TMS, Zoomify, Legacy, Image) inherit from it with `$.TileSource.apply(this, …)` and each provides `supports(data, url)`. `$.TileSource.determineType` tries every registered format's `supports` to choose the class for a URL or descriptor. Every new tile source format follows this pattern.
- **Drawers.** `DrawerBase` is the base; `HTMLDrawer`, `CanvasDrawer` and `WebGLDrawer` are implementations, chosen by `$.determineDrawer` from the `drawer` option (a list of candidates is tried in order, with fallback).
- **WebAssembly (optional).** `src/wasm/loader.ts` loads the modules built from `rust/` (`build/openseadragon/wasm/`), controlled by the `wasm` and `wasmUrl` options; `OpenSeadragon.wasmStatus()` reports them. The codec modules decode JPEG XL, JPEG 2000 and TIFF tiles (`src/wasm/codecs.ts`, converter edges from `jxlBytes`/`jp2Bytes`/`tiffBytes`, in the decode worker), falling back to the browser's decoder; `osd_core.wasm` runs the `ImageOps` kernels that measured ≥2× faster, with the TypeScript twins as fallback and reference.
- **Coordinate systems.** `Viewport` converts between viewport coordinates (image width = 1), image pixels and web/window pixels. `Point`, `Rect` and `Mat3` are the geometry primitives, and they are already TypeScript.
- **Events.** `Viewer`, `World`, `TiledImage`, `TileSource` and `Button` mix in `EventSource` (`addHandler`/`raiseEvent`). Event names and payloads are documented as JSDoc `@event` blocks, which feed the API docs, and typed in `src/types/events.ts` (one event map per class, the payload interfaces), so keep both in sync when you change an event.

## Other notes from CONTRIBUTING.md

- API docs are built from JSDoc in the separate `site-build` repo (`grunt publish` here, then `grunt doc` / `grunt dev` there).
- Pull request reviews (`.github/copilot-instructions.md`) check that every public API change appears in the type declarations and in `test-dts/index.test-d.ts`.
