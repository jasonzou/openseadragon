/*
 * The TypeScript emit helpers the ES5 bundle needs, emitted once.
 *
 * osd:typescript-es5 (vite.config.mjs) lowers every TypeScript source with
 * `importHelpers`, so a source that needs, say, `__extends` imports it from
 * "tslib" instead of carrying its own copy, and the plugin resolves "tslib" to
 * this module. The bundle is built with `treeshake: false`, so the real tslib
 * would be included whole; this module has only the helpers the sources use.
 * The plugin fails the build when a source needs a helper that is not here:
 * copy it from tslib (same signature) and add it.
 *
 * The implementations are tslib's (https://github.com/microsoft/tslib),
 * Copyright (c) Microsoft Corporation, under the 0BSD license:
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
 * AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
 * LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
 * OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
 * PERFORMANCE OF THIS SOFTWARE.
 *
 * Written in ES5-style TypeScript on purpose: this module must not need any
 * helper itself (no classes, for...of or spread).
 *
 * A TS-only import with no side effects: not listed in src/index.ts, and not
 * on the OpenSeadragon namespace.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- tslib's untyped helpers */

let extendStatics = function(d: any, b: any): void {
    extendStatics = Object.setPrototypeOf ||
        ({ __proto__: [] } instanceof Array && function(d: any, b: any) {
            d.__proto__ = b;
        }) ||
        function(d: any, b: any) {
            for (const p in b) {
                if (Object.prototype.hasOwnProperty.call(b, p)) {
                    d[p] = b[p];
                }
            }
        };
    return extendStatics(d, b);
};

/** @private Lowered `class D extends B`. */
export function __extends(d: any, b: any): void {
    if (typeof b !== "function" && b !== null) {
        throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
    }
    extendStatics(d, b);
    function __(this: any) {
        this.constructor = d;
    }
    if (b === null) {
        d.prototype = Object.create(b);
    } else {
        __.prototype = b.prototype;
        d.prototype = new (__ as any)();
    }
}

/** @private Lowered `for...of` (with downlevelIteration). */
export function __values(o: any): any {
    const s = typeof Symbol === "function" && Symbol.iterator;
    const m = s && o[s];
    let i = 0;
    if (m) {
        return m.call(o);
    }
    if (o && typeof o.length === "number") {
        return {
            next: function() {
                if (o && i >= o.length) {
                    o = void 0;
                }
                return { value: o && o[i++], done: !o };
            }
        };
    }
    throw new TypeError(s ? "Object is not iterable." : "Symbol.iterator is not defined.");
}

/** @private Lowered destructuring and spread of an iterable (with downlevelIteration). */
export function __read(o: any, n?: number): any {
    let m = typeof Symbol === "function" && o[Symbol.iterator];
    if (!m) {
        return o;
    }
    const i = m.call(o);
    const ar = [];
    let r;
    let e;
    try {
        while ((n === void 0 || n-- > 0) && !(r = i.next()).done) {
            ar.push(r.value);
        }
    } catch (error) {
        e = { error: error };
    } finally {
        try {
            if (r && !r.done && (m = i["return"])) {
                m.call(i);
            }
        } finally {
            if (e) {
                // eslint-disable-next-line no-unsafe-finally -- rethrows after closing the iterator, as tslib does
                throw e.error;
            }
        }
    }
    return ar;
}

/** @private Lowered array spread. */
export function __spreadArray(to: any, from: any, pack?: boolean): any {
    let ar;
    if (pack || arguments.length === 2) {
        for (let i = 0, l = from.length; i < l; i++) {
            if (ar || !(i in from)) {
                if (!ar) {
                    ar = Array.prototype.slice.call(from, 0, i);
                }
                ar[i] = from[i];
            }
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
}
