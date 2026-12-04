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


// Feature detection. The checks run once, when src/openseadragon.ts loads
// (in the order the members were always computed); they are functions here
// so that order stays in one place.

import $ from "../internal/namespace.js";

/**
 * True if the browser supports the HTML5 canvas element
 * @member {Boolean} supportsCanvas
 * @memberof OpenSeadragon
 * @internal
 */
export function detectCanvas(): boolean {
    const canvasElement = document.createElement( 'canvas' );
    return !!( $.isFunction( canvasElement.getContext ) &&
                canvasElement.getContext( '2d' ) );
}

/**
 * Test whether the submitted canvas is tainted or not.
 * @function isCanvasTainted
 * @memberof OpenSeadragon
 * @argument {Canvas} canvas The canvas to test.
 * @returns {Boolean} True if the canvas is tainted.
 */
export function isCanvasTainted( canvas: HTMLCanvasElement | OffscreenCanvas ): boolean {
    let isTainted = false;
    try {
        // We test if the canvas is tainted by retrieving data from it.
        // An exception will be raised if the canvas is tainted.
        ( canvas.getContext('2d') as CanvasRenderingContext2D ).getImageData(0, 0, 1, 1);
    } catch (e) {
        isTainted = true;
    }
    return isTainted;
}

/**
 * True if the browser supports the EventTarget.addEventListener() method
 * @member {Boolean} supportsAddEventListener
 * @memberof OpenSeadragon
 * @internal
 */
export function detectAddEventListener(): boolean {
    // (missing in very old browsers, whatever the DOM typings say)
    const element = document.documentElement as Partial<EventTarget>;
    return !!(element.addEventListener && ( document as Partial<Document> ).addEventListener);
}

/**
 * True if the browser supports the EventTarget.removeEventListener() method
 * @member {Boolean} supportsRemoveEventListener
 * @memberof OpenSeadragon
 * @internal
 */
export function detectRemoveEventListener(): boolean {
    const element = document.documentElement as Partial<EventTarget>;
    return !!(element.removeEventListener && ( document as Partial<Document> ).removeEventListener);
}

/**
 * True if the browser supports the newer EventTarget.addEventListener options argument
 * @member {Boolean} supportsEventListenerOptions
 * @memberof OpenSeadragon
 * @internal
 */
export function detectEventListenerOptions(): boolean {
    let supported = 0;

    if ( $.supportsAddEventListener ) {
        try {
            const options = {
                get capture() {
                    supported++;
                    return false;
                },
                get once() {
                    supported++;
                    return false;
                },
                get passive() {
                    supported++;
                    return false;
                }
            };
            window.addEventListener("test", null as unknown as EventListener, options);
            window.removeEventListener("test", null as unknown as EventListener, options);
        } catch ( e ) {
            supported = 0;
        }
    }

    return supported >= 3;
}

/** The backing store ratios of older WebKit, Gecko, IE and Opera contexts. */
interface LegacyContext2D {
    webkitBackingStorePixelRatio?: number;
    mozBackingStorePixelRatio?: number;
    msBackingStorePixelRatio?: number;
    oBackingStorePixelRatio?: number;
    backingStorePixelRatio?: number;
}

/**
 * A ratio comparing the device screen's pixel density to the canvas's backing store pixel density,
 * clamped to a minimum of 1. Defaults to 1 if canvas isn't supported by the browser.
 * @function getCurrentPixelDensityRatio
 * @memberof OpenSeadragon
 * @returns {Number}
 */
export function getCurrentPixelDensityRatio(): number {
    if ( $.supportsCanvas ) {
        const context = document.createElement('canvas').getContext('2d') as unknown as LegacyContext2D;
        const devicePixelRatio = window.devicePixelRatio || 1;
        const backingStoreRatio = context.webkitBackingStorePixelRatio ||
                                context.mozBackingStorePixelRatio ||
                                context.msBackingStorePixelRatio ||
                                context.oBackingStorePixelRatio ||
                                context.backingStorePixelRatio || 1;
        return Math.max(devicePixelRatio, 1) / backingStoreRatio;
    } else {
        return 1;
    }
}
