/**
 * Type bridge for openseadragon.js, the not yet migrated core module.
 *
 * Its runtime namespace is still plain ES5; the type of that namespace is the
 * hand-written declaration in types/index.d.ts, which TypeScript modules in
 * src/ consume through this default export. Delete this file once
 * openseadragon.js is converted to TypeScript.
 */
import OpenSeadragon from "../types/index";

// Private members of the namespace, and of the classes it still declares by
// hand, that converted modules use. They are declared here, not in
// types/index.d.ts, so they stay out of the published declarations; the test
// type check sees them too (tsconfig.test.json).
declare module "../types/index" {
    /** window.console, or no-op functions where it is missing; tests replace it. */
    var console: {
        log(...args: unknown[]): void;
        debug(...args: unknown[]): void;
        info(...args: unknown[]): void;
        warn(...args: unknown[]): void;
        error(...args: unknown[]): void;
        assert(condition: unknown, message: string, ...args: unknown[]): void;
    };
    /** The type of a value: "array", "function", "promise", ... (jQuery-style). */
    var type: (obj: unknown) => string;
    /** True for a function. */
    var isFunction: (obj: unknown) => obj is (...args: any[]) => any;
    /** True for an array. */
    var isArray: (obj: unknown) => obj is unknown[];
    /** True for an object created by {} or new Object (jQuery-style). */
    var isPlainObject: (obj: unknown) => boolean;
    /** True if reading pixel data from the canvas throws (a CORS-tainted canvas). */
    var isCanvasTainted: (canvas: HTMLCanvasElement | OffscreenCanvas) => boolean;
    /** Whether Promise-based (async) code paths are available; false in environments without Promise. */
    var supportsAsync: boolean;
    /** window.Promise (replaceable, e.g. by tests). */
    var Promise: PromiseConstructor;
    /** Loads the WebAssembly core module for a viewer's options (src/wasm/loader.ts). */
    var prepareWasm: (mode: WasmMode, wasmUrl?: string | null) => void;
    /** window.requestAnimationFrame, or a timer-based stand-in (openseadragon.js). */
    var requestAnimationFrame: (callback: FrameRequestCallback) => number;

    // Internals of classes still written in JavaScript that converted modules
    // read. Each entry goes away when its class is converted.
    interface TiledImage {
        /** The CORS policy tiles are loaded with (a getter, documented as private). */
        crossOriginPolicy: string | boolean;
        /** Whether unused tile data is kept as zombie caches. */
        _zombieCache: boolean;
        /** Current opacity of the image (a getter). */
        opacity: number;
        /** Composite operation of the image (a getter); null for the browser default. */
        compositeOperation: string | null;
        /** Whether debug information is drawn over the tiles. */
        debugMode: boolean;
        /** Fill style drawn while no tile is available; a function receives (tiledImage, context). */
        placeholderFillStyle?: string | CanvasGradient | CanvasPattern | ((
            tiledImage: TiledImage,
            context: CanvasRenderingContext2D,
        ) => string | CanvasGradient | CanvasPattern);
        /** Zoom above which tile edges are smoothed. */
        smoothTileEdgesMinZoom: number;
        /** Whether the host is an iOS device (edge smoothing is disabled there). */
        iOSDevice: boolean;
        /** Sub-pixel rounding rule for transparent tiles: a rule value, or per-browser rules. */
        subPixelRoundingForTransparency: number | { [key: string]: number };
        /** Image-space clip rectangle, or null. */
        _clip: Rect | null;
        /** Cropping polygons in image coordinates, or null. */
        _croppingPolygons: Point[][] | null;
        /** Whether an opaque tile has been seen; null before the first tile. */
        _hasOpaqueTile: boolean | null;
        /** Whether this image is the bottom one (nothing shows through it). */
        _isBottomItem(): boolean;
        /** The image point the viewport rotates the image around. */
        _getRotationPoint(current?: boolean): Point;
        /** Records an issue that disables a drawer for this image. */
        setIssue(issueType: string, description?: string, error?: unknown): void;
        /** The tile cache of the owning viewer (src/tile.ts). */
        _tileCache: TileCache;
        /** Cached cutoff level, see TiledImage#getFullyLoaded (src/tile.ts). */
        savedCutOffLevel: number;
        /** The tiles drawn last, first the most recently touched (src/world.ts). */
        _lastDrawn: { tile: Tile }[];
        /** The tiles to draw, per level: one tile or a list (src/world.ts). */
        _tilesToDraw: ({ tile: Tile } | { tile: Tile }[] | undefined)[];
        /** Whether the last update could have changed the tiles wanted (src/world.ts). */
        _tileSelectionChanged: boolean;
    }
    interface Viewer {
        /** The viewer a navigator belongs to; null on a plain viewer. */
        viewer: Viewer | null;
        /** Base opacity of the viewer's drawers (from the options). */
        opacity: number;
        /** Default composite operation of the viewer's tiled images; null for the browser default. */
        compositeOperation: string | null;
        /** Drawer types this viewer may instantiate, with "auto" expanded; null before the drawers are set up. */
        drawerCandidates: string[] | null;
        /** Whether an animation is currently running. */
        isAnimating(): boolean;
        /** Enables or disables the zoom buttons for the current zoom limits. */
        _updateZoomButtons(): void;
        /** Registers a drawer to receive broadcast tile invalidations. */
        _registerDrawer(drawer: DrawerBase): void;
        /** Unregisters a drawer destroyed on this viewer. */
        _unregisterDrawer(drawer: DrawerBase): void;
        /** The tile sources of a sequence, as given (strings, options objects or TileSources). */
        tileSources: unknown[];
        /** The minPixelRatio option. */
        minPixelRatio: number;
        /** The loadTilesWithAjax option. */
        loadTilesWithAjax: boolean;
        /** The ajaxHeaders option. */
        ajaxHeaders: object;
        /** Tracks pointer events on the canvas. */
        innerTracker: MouseTracker;
        /** Tracks pointer events on the container. */
        outerTracker: MouseTracker;
    }
}

export default OpenSeadragon;
