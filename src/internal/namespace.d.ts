/**
 * Type bridge for src/internal/namespace.js, the callable namespace.
 *
 * The namespace's type is the hand-written declaration in types/index.d.ts;
 * this file gives it to the TypeScript sources (through src/openseadragon.ts,
 * which re-exports it, or directly for src/util/*), together with the private
 * members below. It goes when types/index.d.ts is replaced by generated
 * declarations (T8.2).
 */
import OpenSeadragon from "../../types/index";

/** The type of the namespace: the declaration in types/index.d.ts. */
export type Namespace = typeof OpenSeadragon;

/**
 * The namespace with its read-only members (functions and constants in the
 * declaration) writable, for the utilities that replace themselves on their
 * first call (`$.now = Date.now`) and for src/openseadragon.ts, which sets
 * the load-time values.
 */
export type WritableNamespace = { -readonly [K in keyof Namespace]: Namespace[K] };

// Private members of the namespace, and of the classes it still declares by
// hand, that converted modules use. They are declared here, not in
// types/index.d.ts, so they stay out of the published declarations; the test
// type check sees them too (tsconfig.test.json).
declare module "../../types/index" {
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
    /** A crude test for a window object (jQuery-style). */
    var isWindow: (obj: unknown) => boolean;
    /** True for an object with no enumerable property, own or inherited (jQuery-style). */
    var isEmptyObject: (obj: object) => boolean;
    /** True if reading pixel data from the canvas throws (a CORS-tainted canvas). */
    var isCanvasTainted: (canvas: HTMLCanvasElement | OffscreenCanvas) => boolean;
    /** Whether Promise-based (async) code paths are available; false in environments without Promise. */
    var supportsAsync: boolean;
    /** window.Promise (replaceable, e.g. by tests). */
    var Promise: PromiseConstructor;
    /** Loads the WebAssembly core module for a viewer's options (src/wasm/loader.ts). */
    var prepareWasm: (mode: WasmMode, wasmUrl?: string | null) => void;
    /** window.requestAnimationFrame, or a timer-based stand-in (src/util/browser.ts). */
    var requestAnimationFrame: (callback: FrameRequestCallback) => number;
    /** window.cancelAnimationFrame, or a timer-based stand-in (src/util/browser.ts). */
    var cancelAnimationFrame: (requestId: number) => void;
    /** The viewers on the page, by element (getViewer). */
    var _viewers: Map<Element, Viewer>;
    /** The drawer class of a drawer type ("auto" picks one for the platform); src/viewer/drawers.ts. */
    var determineDrawer: (id: string) => DrawerConstructor | null;
    /** The protocol of a URL ("http:", ...), the page's for a relative one (src/util/net.ts). */
    var getUrlProtocol: (url: string) => string;
    /** A new XMLHttpRequest (src/util/net.ts). */
    var createAjaxRequest: () => XMLHttpRequest;
    /** Logs trace information, batched every 2 s; debugging only (src/util/misc.ts). */
    var trace: (tile: Tile | CacheRecord | string, stacktrace?: boolean) => void;
    /** Throws: deprecated, use Viewer#open (src/util/net.ts). */
    var createFromDZI: () => never;
}

export default OpenSeadragon;
