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

    /** window.cancelAnimationFrame, or a timer-based stand-in (openseadragon.js). */
    var cancelAnimationFrame: (requestId: number) => void;
    /** The viewers on the page, by element (openseadragon.js, getViewer). */
    var _viewers: Map<Element, Viewer>;
    /** The drawer class of a drawer type ("auto" picks one for the platform); src/viewer/drawers.ts. */
    var determineDrawer: (id: string) => DrawerConstructor | null;
}

export default OpenSeadragon;
