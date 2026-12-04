// Test-only additions to the OpenSeadragon declarations (types/index.d.ts).
//
// The tests reach into internals and into some public members that the
// hand-written declarations do not (yet) describe. Members that belong to the
// public API should eventually move to types/index.d.ts; everything here is
// visible to the test type check only and is never published.
import "../../types/index";

declare module "../../types/index" {
    // ---- namespace members ----
    // `var` rather than `function`: several of these are replaced by tests.
    // `console`, `Promise`, `type`, `isFunction`, `isArray`, `isCanvasTainted`
    // and `requestAnimationFrame` are declared in src/openseadragon.d.ts.
    var getUrlProtocol: (url: string) => string;
    var cancelAnimationFrame: (requestId: number) => void;
    var _viewers: Map<Element, Viewer>;

    // Defined by test/helpers/test.ts.
    var getBuiltInDrawersForTest: () => string[];

    // Classes that tests register on the namespace.
    var TestCacheDrawer: any;
    var SyncInternalCacheDrawer: any;
    var AsnycInternalCacheDrawer: any;
    var PostTestTileSource: any;
    var DynamicUrlTestTileSource: any;
    var EmptyTestT_ATileSource: any;
    var __FailTestDrawer: any;
    var __FailTestTileSource: any;

    // ---- statics ----
    /** Parameters of the visible-tile functions in src/tiledimage.js. */
    interface VisibleTilesParams {
        area: Rect;
        topLeftTile: { x: number; y: number };
        bottomRightTile: { x: number; y: number };
        numTiles: { x: number; y: number };
        flip: boolean;
        wrapHorizontal: boolean;
        tileBounds: (x: number, y: number) => Rect;
    }
    namespace TiledImage {
        function forEachVisibleTile(params: VisibleTilesParams,
            visit: (x: number, y: number, total: number) => boolean | void): boolean;
        function computeVisibleTiles(params: VisibleTilesParams): { tiles: { x: number; y: number }[]; total: number };
    }
    namespace MouseTracker {
        let subscribeEvents: string[];
        let wheelEventName: string;
        let havePointerEvents: boolean;
        let mousePointerId: string;
        let havePointerCapture: boolean;
    }

    // ---- instance members ----
    interface Viewer {
        cooperativeGestures: boolean;
        _isCooperative: boolean;
        /** Defined by test/helpers/test.ts. */
        waitForFinishedJobsForTest(): Promise<void>;
    }

    interface TiledImage {
        _getCornerTiles(level: number, topLeftBound: Point, bottomRightBound: Point): any;
        _getLevelOpacity(level: number): number;
    }

}

// TileSource is a TypeScript class now: test-only members are merged into the
// class where it is defined. (Options the constructor merges into the
// instance, and fields of the subclasses the tests read.)
declare module "../../src/tilesource" {
    interface TileSource {
        width: number;
        height: number;
        levels: any[];
        tileSize: number;
        tileWidth: number;
        tileHeight: number;
        tilesUrl: string;
    }
}
