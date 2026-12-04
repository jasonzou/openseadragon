/*
 * OpenSeadragon
 *
 * Copyright (C) 2009 CodePlex Foundation
 * Copyright (C) 2010-2025 OpenSeadragon contributors
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * - Redistributions of source code must retain the above copyright notice,
 *   this list of conditions and the following disclaimer.
 *
 * - Redistributions in binary form must reproduce the above copyright
 *   notice, this list of conditions and the following disclaimer in the
 *   documentation and/or other materials provided with the distribution.
 *
 * - Neither the name of CodePlex Foundation nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * Portions of this source file taken from jQuery:
 *
 * Copyright 2011 John Resig
 *
 * Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to
 * the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

/*
 * Portions of this source file taken from mattsnider.com:
 *
 * Copyright (c) 2006-2013 Matt Snider
 *
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense,
 * and/or sell copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 * OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
 * IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
 * CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT
 * OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
 * THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */


// now, indexOf and trace. Attached to the namespace by src/openseadragon.ts;
// now and indexOf replace themselves on their first call, trace on its first
// call starts the interval that prints its log.

import $ from "../internal/namespace.js";
import type { WritableNamespace } from "../internal/namespace.js";

const writable = $ as unknown as WritableNamespace;

/**
 * Returns the current milliseconds, using Date.now() if available
 * @function now
 * @memberof OpenSeadragon
 */
export function now(): number {
    if (Date.now) {
        writable.now = Date.now;
    } else {
        writable.now = function() {
            return new Date().getTime();
        };
    }

    return $.now();
}

/**
 * Find the first index at which an element is found in an array or -1
 * if not present.
 *
 * Code taken and adapted from
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/indexOf#Compatibility
 *
 * @function indexOf
 * @memberof OpenSeadragon
 * @param {Array} array The array from which to find the element
 * @param {Object} searchElement The element to find
 * @param {Number} [fromIndex=0] Index to start research.
 * @returns {Number} The index of the element in the array.
 */
export function indexOf( this: { indexOf: unknown }, array: unknown[], searchElement: unknown, fromIndex?: number ): number {
    const host = this as unknown as { indexOf: typeof indexOf };
    // (missing in very old browsers, whatever the DOM typings say)
    if ( ( Array.prototype as { indexOf?: unknown } ).indexOf ) {
        host.indexOf = function( array: unknown[], searchElement: unknown, fromIndex?: number ) {
            return array.indexOf( searchElement, fromIndex );
        } as typeof indexOf;
    } else {
        host.indexOf = function( array: unknown[], searchElement: unknown, fromIndex?: number ) {
            let pivot = ( fromIndex ) ? fromIndex : 0;
            if ( !array ) {
                throw new TypeError( );
            }

            const length = array.length;
            if ( length === 0 || pivot >= length ) {
                return -1;
            }

            if ( pivot < 0 ) {
                pivot = length - Math.abs( pivot );
            }

            for ( let i = pivot; i < length; i++ ) {
                if ( array[i] === searchElement ) {
                    return i;
                }
            }
            return -1;
        } as typeof indexOf;
    }
    return host.indexOf( array, searchElement, fromIndex );
}

/** The namespace as trace uses it: its log lives on the namespace. */
interface TraceHost {
    __traceLogs: string[];
    trace: typeof $.trace;
}

/** The members of a cache record trace prints. */
interface TracedRecord {
    __invStamp?: unknown;
    _tiles: Array<{ loaded: boolean; loading: boolean; _caches: object; toString(): string }>;
}

/**
 * Log trace information from the system. Useful for logging and debugging
 * async events. Calls to this function SHOULD NOT BE present in the release.
 * (or at least used only in debug mode).
 * @function trace
 * @memberof OpenSeadragon
 * @param {OpenSeadragon.Tile|OpenSeadragon.CacheRecord|string} tile message to log or tile to inspect
 * @param {boolean} stacktrace if true log the stacktrace
 */
export function trace( this: { trace: unknown }, tile: $.Tile | $.CacheRecord | string, stacktrace = false ): void {
    const host = this as unknown as TraceHost;
    host.__traceLogs = [];
    setInterval(() => {
        if (!host.__traceLogs.length) {
            return;
        }
        console.log(host.__traceLogs.join('\n'));
        host.__traceLogs = [];
    }, 2000);
    host.trace = function (this: TraceHost, tile: $.Tile | $.CacheRecord | string, stacktrace = false) {
        if (typeof tile === 'string') {
            this.__traceLogs.push(tile);
            if (stacktrace) {
                this.__traceLogs.push(...(new Error().stack as string).split('\n').slice(1));
            }
            return;
        }
        if (tile instanceof $.Tile) {
            tile = tile.getCache(tile.originalCacheKey) as $.CacheRecord;
        }
        const record = tile as unknown as TracedRecord;
        const cacheTile = record._tiles[0];
        this.__traceLogs.push(`Cache ${cacheTile.toString()} loaded ${cacheTile.loaded} loading ${cacheTile.loading} cacheCount ${Object.keys(cacheTile._caches).length} - CACHE ${record.__invStamp}`);
        if (stacktrace) {
            this.__traceLogs.push(...(new Error().stack as string).split('\n').slice(1));
        }
    } as typeof $.trace;
    host.trace(tile, stacktrace);
}
