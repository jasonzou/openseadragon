/*
 * OpenSeadragon - Viewer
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


// The private state of each viewer, kept out of the instance (src/viewer.ts).
// An internal part of Viewer: imported by the facade and the other parts,
// never listed in src/index.ts.

import $ from "../openseadragon.js";

/** The private state of a viewer. */
export interface ViewerState {
    fsBoundsDelta: $.Point;
    prevContainerSize: $.Point;
    animating: boolean;
    forceRedraw: boolean;
    needsResize: boolean;
    forceResize: boolean;
    mouseInside: boolean;
    group: unknown;
    // whether we should be continuously zooming
    zooming: boolean;
    // how much we should be continuously zooming by
    zoomFactor: number | null;
    lastZoomTime: number | null;
    fullPage: boolean;
    onfullscreenchange: ( ( event: Event ) => void ) | null;
    lastClickTime: number | null;
    draggingToZoom: boolean;
    // Set while a cooperative one-finger drag has shown its hint (once per gesture).
    cooperativeGestureActive?: boolean;
    // The element's place and size, saved while in full page.
    prevElementParent?: Node | null;
    prevNextSibling?: Node | null;
    prevElementWidth?: string;
    prevElementHeight?: string;
}

// dictionary from hash to private properties
export const THIS: Record<string | number, ViewerState> = {};

/**
 * _getSafeElemSize is like getElementSize(), but refuses to return 0 for x or y,
 * which was causing some calling operations to return NaN.
 * @returns {Point}
 * @private
 */
export function _getSafeElemSize(oElement: Element | string): $.Point {
    oElement = $.getElement( oElement );

    return new $.Point(
        (oElement.clientWidth === 0 ? 1 : oElement.clientWidth),
        (oElement.clientHeight === 0 ? 1 : oElement.clientHeight)
    );
}
