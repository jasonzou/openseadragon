/**
 * Type bridge for openseadragon.js, the not yet migrated core module.
 *
 * Its runtime namespace is still plain ES5; the type of that namespace is the
 * hand-written declaration in types/index.d.ts, which TypeScript modules in
 * src/ consume through this default export. Delete this file once
 * openseadragon.js is converted to TypeScript.
 */
import OpenSeadragon from "../types/index";

// Private members of the namespace that converted modules use. They are
// declared here, not in types/index.d.ts, so they stay out of the published
// declarations; the test type check sees them too (tsconfig.test.json).
declare module "../types/index" {
    /** window.console, or no-op functions where it is missing; tests replace it. */
    var console: {
        log(...args: unknown[]): void;
        debug(...args: unknown[]): void;
        info(...args: unknown[]): void;
        warn(...args: unknown[]): void;
        error(...args: unknown[]): void;
        assert(condition: unknown, message: string): void;
    };
    /** The type of a value: "array", "function", "promise", ... (jQuery-style). */
    var type: (obj: unknown) => string;
    /** True for a function. */
    var isFunction: (obj: unknown) => obj is (...args: any[]) => any;
    /** True for an array. */
    var isArray: (obj: unknown) => obj is unknown[];
    /** window.Promise (replaceable, e.g. by tests). */
    var Promise: PromiseConstructor;
    /** window.requestAnimationFrame (replaceable with a polyfill). */
    var requestAnimationFrame: (callback: FrameRequestCallback) => number;
    /** Loads the WebAssembly core module for a viewer's options (src/wasm/loader.ts). */
    var prepareWasm: (mode: WasmMode, wasmUrl?: string | null) => void;
}

export default OpenSeadragon;
