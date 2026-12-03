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
    // `console`, `Promise`, `type`, `isFunction` and `isArray` are declared in src/openseadragon.d.ts.
    var getUrlProtocol: (url: string) => string;
    var isCanvasTainted: (canvas: HTMLCanvasElement) => boolean;
    var requestAnimationFrame: (callback: FrameRequestCallback) => number;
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
    namespace MouseTracker {
        let subscribeEvents: string[];
        let wheelEventName: string;
        let havePointerEvents: boolean;
        let mousePointerId: string;
        let havePointerCapture: boolean;
    }

    namespace WebGLDrawer {
        let initShaderProgram: (gl: WebGLRenderingContext | WebGL2RenderingContext, vsSource: string, fsSource: string) => WebGLProgram;
    }

    // ---- instance members ----
    interface Viewer {
        cooperativeGestures: boolean;
        innerTracker: MouseTracker;
        _isCooperative: boolean;
        /** Defined by test/helpers/test.ts. */
        waitForFinishedJobsForTest(): Promise<void>;
    }

    interface DrawerBase {
        _dataNeedsRefresh: number;
    }

    interface Tile {
        exists: boolean;
        _caches: Record<string, CacheRecord>;
        _cacheSize: number;
        addCache(key: string, data: unknown, type?: string, setAsMain?: boolean, _safely?: boolean): CacheRecord | null;
        removeCache(key: string, freeIfUnused?: boolean): boolean | undefined;
        buildDistinctMainCacheKey(): string;
    }

    interface TileCache {
        // types/index.d.ts still declares the older image-only form.
        cacheTile(options: {
            tile: Tile;
            tiledImage?: TiledImage;
            data?: unknown;
            dataType?: string;
            cacheKey?: string;
            image?: HTMLImageElement;
            cutoff?: number;
        }): CacheRecord;
        _cachesLoaded: CacheRecord[];
        _cachesLoadedCount: number;
        _tilesLoaded: Tile[];
        unloadCacheForTile(tile: Tile, key: string, destroy?: boolean, okIfNotExists?: boolean): boolean;
    }

    interface CacheRecord {
        _tiles: Tile[];
        cacheKey: string;
        _destroyed: boolean;
        _ownerTileCache: TileCache;
        _getInternalCacheRef(drawer: DrawerBase): any;
    }

    interface TiledImage {
        _getCornerTiles(level: number, topLeftBound: Point, bottomRightBound: Point): any;
        _getLevelOpacity(level: number): number;
    }

    interface IIIFTileSource {
        emulateLegacyImagePyramid: boolean;
        __testonly__: {
            canBeTiled(source: IIIFTileSource): boolean;
            constructLevels(source: IIIFTileSource): any[];
        };
    }

    interface ImageTileSource {
        _createContext2D(data?: HTMLImageElement | HTMLCanvasElement, w?: number, h?: number): CanvasRenderingContext2D;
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
