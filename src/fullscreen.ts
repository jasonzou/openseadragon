/*
 * OpenSeadragon - full-screen support functions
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

import $ from "./openseadragon.js";

/**
 * The full screen API of the browser, as detected when OpenSeadragon loads.
 * Its members are also members of the namespace
 * (`OpenSeadragon.isFullScreen()` and so on).
 */
export interface FullScreenApi {
    /** True if the browser has a full screen API. */
    supportsFullScreen: boolean;
    /** True if an element is in full screen mode. */
    isFullScreen(): boolean;
    /** The element in full screen mode, or null. */
    getFullScreenElement(): Element | null;
    /** Asks the browser to show `element` in full screen mode. */
    requestFullScreen(element: Element): Promise<void> | void;
    /** Asks the browser to leave full screen mode. */
    exitFullScreen(): void;
    /** @deprecated Use exitFullScreen instead. */
    cancelFullScreen(): void;
    /** The document event fired when the full screen mode changes. */
    fullScreenEventName: string;
    /** The document event fired when a request to go full screen fails. */
    fullScreenErrorEventName: string;
}

/**
 * The vendor-prefixed members of document that the detection falls back to.
 * @internal
 */
export interface PrefixedFullScreenDocument {
    fullscreenElement?: Element | null;
    exitFullscreen?(): Promise<void>;
    msFullscreenElement?: Element | null;
    msExitFullscreen?(): void;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?(): void;
    webkitCurrentFullScreenElement?: Element | null;
    webkitCancelFullScreen?(): void;
    mozFullScreenElement?: Element | null;
    mozCancelFullScreen?(): void;
}

/**
 * The vendor-prefixed request methods of an element.
 * @internal
 */
interface PrefixedFullScreenElement {
    requestFullscreen(): Promise<void>;
    msRequestFullscreen(): void;
    webkitRequestFullscreen(): void;
    webkitRequestFullScreen(): void;
    mozRequestFullScreen(): void;
}

function prefixed(element: Element): PrefixedFullScreenElement {
    return element as unknown as PrefixedFullScreenElement;
}

/**
 * Detects the full screen API of `doc`: the standard one, else the IE 11,
 * WebKit or Firefox prefixed one, else none.
 * @internal
 */
export function detectFullScreenApi(doc: PrefixedFullScreenDocument): FullScreenApi {
    const fullScreenApi: FullScreenApi = {
        supportsFullScreen: false,
        isFullScreen: function() { return false; },
        getFullScreenElement: function() { return null; },
        requestFullScreen: function() {},
        exitFullScreen: function() {},
        cancelFullScreen: function() {},
        fullScreenEventName: '',
        fullScreenErrorEventName: ''
    };

    // check for native support
    if ( doc.exitFullscreen ) {
        // W3C standard
        fullScreenApi.supportsFullScreen = true;
        fullScreenApi.getFullScreenElement = function() {
            return doc.fullscreenElement as Element | null;
        };
        fullScreenApi.requestFullScreen = function( element ) {
            return prefixed(element).requestFullscreen().catch(function (msg) {
                $.console.error('Fullscreen request failed: ', msg);
            });
        };
        fullScreenApi.exitFullScreen = function() {
            (doc.exitFullscreen as () => Promise<void>).call(doc).catch(function (msg) {
                $.console.error('Error while exiting fullscreen: ', msg);
            });
        };
        fullScreenApi.fullScreenEventName = "fullscreenchange";
        fullScreenApi.fullScreenErrorEventName = "fullscreenerror";
    } else if ( doc.msExitFullscreen ) {
        // IE 11
        fullScreenApi.supportsFullScreen = true;
        fullScreenApi.getFullScreenElement = function() {
            return doc.msFullscreenElement as Element | null;
        };
        fullScreenApi.requestFullScreen = function( element ) {
            return prefixed(element).msRequestFullscreen();
        };
        fullScreenApi.exitFullScreen = function() {
            (doc.msExitFullscreen as () => void).call(doc);
        };
        fullScreenApi.fullScreenEventName = "MSFullscreenChange";
        fullScreenApi.fullScreenErrorEventName = "MSFullscreenError";
    } else if ( doc.webkitExitFullscreen ) {
        // Recent webkit
        fullScreenApi.supportsFullScreen = true;
        fullScreenApi.getFullScreenElement = function() {
            return doc.webkitFullscreenElement as Element | null;
        };
        fullScreenApi.requestFullScreen = function( element ) {
            return prefixed(element).webkitRequestFullscreen();
        };
        fullScreenApi.exitFullScreen = function() {
            (doc.webkitExitFullscreen as () => void).call(doc);
        };
        fullScreenApi.fullScreenEventName = "webkitfullscreenchange";
        fullScreenApi.fullScreenErrorEventName = "webkitfullscreenerror";
    } else if ( doc.webkitCancelFullScreen ) {
        // Old webkit
        fullScreenApi.supportsFullScreen = true;
        fullScreenApi.getFullScreenElement = function() {
            return doc.webkitCurrentFullScreenElement as Element | null;
        };
        fullScreenApi.requestFullScreen = function( element ) {
            return prefixed(element).webkitRequestFullScreen();
        };
        fullScreenApi.exitFullScreen = function() {
            (doc.webkitCancelFullScreen as () => void).call(doc);
        };
        fullScreenApi.fullScreenEventName = "webkitfullscreenchange";
        fullScreenApi.fullScreenErrorEventName = "webkitfullscreenerror";
    } else if ( doc.mozCancelFullScreen ) {
        // Firefox
        fullScreenApi.supportsFullScreen = true;
        fullScreenApi.getFullScreenElement = function() {
            return doc.mozFullScreenElement as Element | null;
        };
        fullScreenApi.requestFullScreen = function( element ) {
            return prefixed(element).mozRequestFullScreen();
        };
        fullScreenApi.exitFullScreen = function() {
            (doc.mozCancelFullScreen as () => void).call(doc);
        };
        fullScreenApi.fullScreenEventName = "mozfullscreenchange";
        fullScreenApi.fullScreenErrorEventName = "mozfullscreenerror";
    }
    fullScreenApi.isFullScreen = function() {
        return fullScreenApi.getFullScreenElement() !== null;
    };
    fullScreenApi.cancelFullScreen = function() {
        $.console.error("cancelFullScreen is deprecated. Use exitFullScreen instead.");
        fullScreenApi.exitFullScreen();
    };
    return fullScreenApi;
}

/**
 * Determine native full screen support we can get from the browser.
 * @member fullScreenApi
 * @memberof OpenSeadragon
 * @type {object}
 * @property {Boolean} supportsFullScreen Return true if full screen API is supported.
 * @property {Function} isFullScreen Return true if currently in full screen mode.
 * @property {Function} getFullScreenElement Return the element currently in full screen mode.
 * @property {Function} requestFullScreen Make a request to go in full screen mode.
 * @property {Function} exitFullScreen Make a request to exit full screen mode.
 * @property {Function} cancelFullScreen Deprecated, use exitFullScreen instead.
 * @property {String} fullScreenEventName Event fired when the full screen mode change.
 * @property {String} fullScreenErrorEventName Event fired when a request to go
 * in full screen mode failed.
 */
export const fullScreenApi: FullScreenApi = detectFullScreenApi(document as PrefixedFullScreenDocument);

/** True if the browser has a full screen API. */
export const supportsFullScreen: boolean = fullScreenApi.supportsFullScreen;
/** True if an element is in full screen mode. */
export const isFullScreen: () => boolean = fullScreenApi.isFullScreen;
/** The element in full screen mode, or null. */
export const getFullScreenElement: () => Element | null = fullScreenApi.getFullScreenElement;
/** Asks the browser to show `element` in full screen mode. */
export const requestFullScreen: (element: Element) => Promise<void> | void = fullScreenApi.requestFullScreen;
/** Asks the browser to leave full screen mode. */
export const exitFullScreen: () => void = fullScreenApi.exitFullScreen;
/** @deprecated Use exitFullScreen instead. */
export const cancelFullScreen: () => void = fullScreenApi.cancelFullScreen;
/** The document event fired when the full screen mode changes. */
export const fullScreenEventName: string = fullScreenApi.fullScreenEventName;
/** The document event fired when a request to go full screen fails. */
export const fullScreenErrorEventName: string = fullScreenApi.fullScreenErrorEventName;

// export api
$.extend( $, fullScreenApi );
$.fullScreenApi = fullScreenApi;
