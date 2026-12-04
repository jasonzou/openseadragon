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


// The jQuery-style type helpers, freezeObject and extend. Attached to the
// namespace by src/openseadragon.ts; they call each other through the
// namespace, so a replaced member is honoured.

import $ from "../internal/namespace.js";
import type { WritableNamespace } from "../internal/namespace.js";

const writable = $ as unknown as WritableNamespace;

/**
 * Taken from jquery 1.6.1
 * [[Class]] -> type pairs
 * @private
 */
const class2type: Record<string, string> = {
        '[object Boolean]':                  'boolean',
        '[object Number]':                   'number',
        '[object String]':                   'string',
        '[object Function]':                 'function',
        '[object AsyncFunction]':            'function',
        '[object Promise]':                  'promise',
        '[object Array]':                    'array',
        '[object Date]':                     'date',
        '[object RegExp]':                   'regexp',
        '[object Object]':                   'object',
        '[object HTMLUnknownElement]':       'dom-node',
        '[object HTMLImageElement]':         'image',
        '[object HTMLCanvasElement]':        'canvas',
        '[object CanvasRenderingContext2D]': 'context2d'
    };
    // Save a reference to some core methods
const toString    = Object.prototype.toString;
const hasOwn      = Object.prototype.hasOwnProperty;

/**
 * Taken from jQuery 1.6.1
 * @function isFunction
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any function
export function isFunction( obj: unknown ): obj is ( ...args: any[] ) => any {
    return $.type(obj) === "function";
}

/**
 * Taken from jQuery 1.6.1
 * @function isArray
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
export const isArray: ( obj: unknown ) => obj is unknown[] = Array.isArray || function( obj: unknown ): obj is unknown[] {
    return $.type(obj) === "array";
};


/**
 * A crude way of determining if an object is a window.
 * Taken from jQuery 1.6.1
 * @function isWindow
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
export function isWindow( obj: unknown ): boolean {
    // Returns the falsy value itself for a falsy argument, as it always did.
    return ( obj && typeof obj === "object" && "setInterval" in obj ) as boolean;
}


/**
 * Taken from jQuery 1.6.1
 * @function type
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
export function type( obj: unknown ): string {
    return ( obj === null ) || ( obj === undefined ) ?
        String( obj ) :
        class2type[ toString.call(obj) ] || "object";
}


/**
 * Taken from jQuery 1.6.1
 * @function isPlainObject
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
export function isPlainObject( obj: unknown ): boolean {
    const candidate = obj as { nodeType?: unknown; constructor?: { prototype: object } };
    // Must be an Object.
    // Because of IE, we also have to check the presence of the constructor property.
    // Make sure that DOM nodes and window objects don't pass through, as well
    if ( !obj || $.type(obj) !== "object" || candidate.nodeType || $.isWindow( obj ) ) {
        return false;
    }

    // Not own constructor property must be Object
    if ( candidate.constructor &&
        !hasOwn.call(obj, "constructor") &&
        !hasOwn.call(candidate.constructor.prototype, "isPrototypeOf") ) {
        return false;
    }

    // Own properties are enumerated firstly, so to speed up,
    // if last one is own, then all properties are own.

    let lastKey;
    for (const key in obj as object ) {
        lastKey = key;
    }

    return lastKey === undefined || hasOwn.call( obj, lastKey );
}


/**
 * Taken from jQuery 1.6.1
 * @function isEmptyObject
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
export function isEmptyObject( obj: object ): boolean {
    for ( const name in obj ) {
        return false;
    }
    return true;
}

/**
 * Shim around Object.freeze. Does nothing if Object.freeze is not supported.
 * @function freezeObject
 * @memberof OpenSeadragon
 * @param {Object} obj The object to freeze.
 * @returns {Object} obj The frozen object.
 */
export function freezeObject<T>( obj: T ): Readonly<T> {
    if (Object.freeze) {
        writable.freezeObject = Object.freeze;
    } else {
        writable.freezeObject = function<U>( obj: U ): Readonly<U> {
            return obj;
        };
    }
    return $.freezeObject(obj);
}


/**
 * Taken from jQuery 1.6.1
 * @function extend
 * @memberof OpenSeadragon
 * @see {@link http://www.jquery.com/ jQuery}
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- copies anything onto anything
export function extend( this: unknown, ...objects: any[] ): any {
    let options;
    let name;
    let src;
    let copy;
    let copyIsArray;
    let clone;
    let target = objects[ 0 ] || {};
    const length = objects.length;
    let deep = false;
    let i = 1;

    // Handle a deep copy situation
    if ( typeof target === "boolean" ) {
        deep    = target;
        target  = objects[ 1 ] || {};
        // skip the boolean and the target
        i = 2;
    }

    // Handle case when target is a string or something (possible in deep copy)
    if ( typeof target !== "object" && !$.isFunction( target ) ) {
        target = {};
    }

    // extend jQuery itself if only one argument is passed
    if ( length === i ) {
        // eslint-disable-next-line @typescript-eslint/no-this-alias -- extend( obj ) extends what it is called on
        target = this;
        --i;
    }

    for ( ; i < length; i++ ) {
        // Only deal with non-null/undefined values
        options = objects[ i ];
        // (always true: kept as it was, for-in skips null and undefined anyway)
        if ( options !== null || options !== undefined ) {
            // Extend the base object
            for ( name in options ) {
                const descriptor = Object.getOwnPropertyDescriptor(options, name);

                if (descriptor !== undefined) {
                    if (descriptor.get || descriptor.set) {
                        Object.defineProperty(target, name, descriptor);
                        continue;
                    }

                    copy = descriptor.value;
                } else {
                    $.console.warn('Could not copy inherited property "' + name + '".');
                    continue;
                }

                // Prevent never-ending loop
                if ( target === copy ) {
                    continue;
                }

                // Recurse if we're merging plain objects or arrays
                if ( deep && copy && ( $.isPlainObject( copy ) || ( copyIsArray = $.isArray( copy ) ) ) ) {
                    src = target[ name ];

                    if ( copyIsArray ) {
                        copyIsArray = false;
                        clone = src && $.isArray( src ) ? src : [];

                    } else {
                        clone = src && $.isPlainObject( src ) ? src : {};
                    }

                    // Never move original objects, clone them
                    target[ name ] = $.extend( deep, clone, copy );

                // Don't bring in undefined values
                } else if ( copy !== undefined ) {
                    target[ name ] = copy;
                }
            }
        }
    }

    // Return the modified object
    return target;
}
