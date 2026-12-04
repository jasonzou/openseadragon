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


// The console alias, browser detection and requestAnimationFrame. Each runs
// once, when src/openseadragon.ts loads; the detection functions take their
// environment as arguments, so the tests can drive every branch.

import $ from "../internal/namespace.js";

//TODO: $.console is often used inside a try/catch block which generally
//      prevents allowings errors to occur with detection until a debugger
//      is attached.  Although I've been guilty of the same anti-pattern
//      I eventually was convinced that errors should naturally propagate in
//      all but the most special cases.
/**
 * A convenient alias for console when available, and a simple null
 * function when console is unavailable.
 * @static
 * @private
 */
const nullfunction = function( msg?: unknown ){
    //document.location.hash = msg;
};

/**
 * The console to use: the window's, or one that drops everything.
 * @private
 * @param {Window} w
 * @returns {Object}
 * @internal
 */
export function selectConsole( w: { console?: typeof $.console } ): typeof $.console {
    return w.console || {
        log:    nullfunction,
        debug:  nullfunction,
        info:   nullfunction,
        warn:   nullfunction,
        error:  nullfunction,
        assert: nullfunction
    };
}

/** The detected browser, as {@link OpenSeadragon.Browser} holds it. @internal */
export interface BrowserInfo {
    vendor: number;
    version: number;
    alpha: boolean;
    opacity?: boolean;
}

/** What browser detection reads from `navigator` and `window`. @internal */
export interface BrowserEnvironment {
    appName: string;
    appVersion: string;
    userAgent: string;
    /** window.attachEvent (old IE). */
    attachEvent?: unknown;
    /** window.ActiveXObject (old IE). */
    ActiveXObject?: unknown;
    /** window.addEventListener. */
    addEventListener?: unknown;
}

/**
 * Determines the browser vendor, version and supported features, into the
 * given Browser object (the namespace's, when it loads).
 * @private
 * @param {Object} browser The object to fill in.
 * @param {Object} env What navigator and window report.
 * @internal
 */
export function detectBrowser( browser: BrowserInfo, env: BrowserEnvironment ): void {
    //A small auto-executing routine to determine the browser vendor,
    //version and supporting feature sets.
    const ver = env.appVersion;
    const ua  = env.userAgent;
    let regex;

    //console.error( 'appName: ' + navigator.appName );
    //console.error( 'appVersion: ' + navigator.appVersion );
    //console.error( 'userAgent: ' + navigator.userAgent );

    //TODO navigator.appName is deprecated. Should be 'Netscape' for all browsers
    //  but could be dropped at any time
    //  See https://developer.mozilla.org/en-US/docs/Web/API/Navigator/appName
    //      https://developer.mozilla.org/en-US/docs/Web/HTTP/Browser_detection_using_the_user_agent
    switch( env.appName ){
        case "Microsoft Internet Explorer":
            if( !!env.attachEvent &&
                !!env.ActiveXObject ) {

                browser.vendor = $.BROWSERS.IE;
                browser.version = parseFloat(
                    ua.substring(
                        ua.indexOf( "MSIE" ) + 5,
                        ua.indexOf( ";", ua.indexOf( "MSIE" ) ) )
                    );
            }
            break;
        case "Netscape":
            if (env.addEventListener) {
                if ( ua.indexOf( "Edge" ) >= 0 ) {
                    browser.vendor = $.BROWSERS.EDGE;
                    browser.version = parseFloat(
                        ua.substring( ua.indexOf( "Edge" ) + 5 )
                    );
                } else if ( ua.indexOf( "Edg" ) >= 0 ) {
                    browser.vendor = $.BROWSERS.CHROMEEDGE;
                    browser.version = parseFloat(
                        ua.substring( ua.indexOf( "Edg" ) + 4 )
                    );
                } else if ( ua.indexOf( "Firefox" ) >= 0 ) {
                    browser.vendor = $.BROWSERS.FIREFOX;
                    browser.version = parseFloat(
                        ua.substring( ua.indexOf( "Firefox" ) + 8 )
                    );
                } else if ( ua.indexOf( "Safari" ) >= 0 ) {
                    browser.vendor = ua.indexOf( "Chrome" ) >= 0 ?
                        $.BROWSERS.CHROME :
                        $.BROWSERS.SAFARI;
                    browser.version = parseFloat(
                        ua.substring(
                            ua.substring( 0, ua.indexOf( "Safari" ) ).lastIndexOf( "/" ) + 1,
                            ua.indexOf( "Safari" )
                        )
                    );
                } else {
                    regex = new RegExp( "Trident/.*rv:([0-9]{1,}[.0-9]{0,})");
                    if ( regex.exec( ua ) !== null ) {
                        browser.vendor = $.BROWSERS.IE;
                        browser.version = parseFloat( RegExp.$1 );
                    }
                }
            }
            break;
        case "Opera":
            browser.vendor = $.BROWSERS.OPERA;
            browser.version = parseFloat( ver );
            break;
    }

    //determine if this browser supports image alpha transparency
    browser.alpha = !(
        browser.vendor === $.BROWSERS.CHROME && browser.version < 2
    );

    //determine if this browser supports element.style.opacity
    browser.opacity = true;

    if ( browser.vendor === $.BROWSERS.IE ) {
        $.console.error('Internet Explorer is not supported by OpenSeadragon');
    }
}

/** The animation frame functions of a window, vendor-prefixed ones included. @internal */
export interface AnimationFrameWindow {
    requestAnimationFrame?: ( callback: FrameRequestCallback ) => number;
    mozRequestAnimationFrame?: ( callback: FrameRequestCallback ) => number;
    webkitRequestAnimationFrame?: ( callback: FrameRequestCallback ) => number;
    msRequestAnimationFrame?: ( callback: FrameRequestCallback ) => number;
    cancelAnimationFrame?: ( requestId: number ) => void;
    mozCancelAnimationFrame?: ( requestId: number ) => void;
    webkitCancelAnimationFrame?: ( requestId: number ) => void;
    msCancelAnimationFrame?: ( requestId: number ) => void;
}

/** requestAnimationFrame and cancelAnimationFrame, as the namespace holds them. @internal */
export interface AnimationFrames {
    requestAnimationFrame: ( callback: FrameRequestCallback ) => number;
    cancelAnimationFrame: ( requestId: number ) => void;
}

// Adding support for HTML5's requestAnimationFrame as suggested by acdha.
// Implementation taken from matt synder's post here:
// http://mattsnider.com/cross-browser-and-legacy-supported-requestframeanimation/
/**
 * The window's requestAnimationFrame and cancelAnimationFrame, called with
 * the window as `this`, or a timer-based stand-in at about 50 frames per
 * second where the window has none.
 * @private
 * @param {Window} w
 * @returns {Object}
 * @internal
 */
export function selectAnimationFrames( w: AnimationFrameWindow ): AnimationFrames {

    // most browsers have an implementation
    const requestAnimationFrame = w.requestAnimationFrame ||
        w.mozRequestAnimationFrame ||
        w.webkitRequestAnimationFrame ||
        w.msRequestAnimationFrame;

    const cancelAnimationFrame = w.cancelAnimationFrame ||
        w.mozCancelAnimationFrame ||
        w.webkitCancelAnimationFrame ||
        w.msCancelAnimationFrame;

    // polyfill, when necessary
    if ( requestAnimationFrame && cancelAnimationFrame ) {
        // We can't assign these window methods directly to $ because they
        // expect their "this" to be "window", so we call them in wrappers.
        return {
            requestAnimationFrame: function( ...args ){
                return requestAnimationFrame.apply( w, args );
            },
            cancelAnimationFrame: function( ...args ){
                return cancelAnimationFrame.apply( w, args );
            }
        };
    } else {
        let aAnimQueue: Array<[number, FrameRequestCallback]> = [];
        let processing: Array<[number, FrameRequestCallback]> = [];
        let iIntervalId: ReturnType<typeof setInterval> | undefined;
        let iRequestId = 0;

        return {
            // create a mock requestAnimationFrame function
            requestAnimationFrame: function( callback ) {
                aAnimQueue.push( [ ++iRequestId, callback ] );

                if ( !iIntervalId ) {
                     iIntervalId = setInterval( function() {
                        if ( aAnimQueue.length ) {
                            const time = $.now();
                            // Process all of the currently outstanding frame
                            // requests, but none that get added during the
                            // processing.
                            // Swap the arrays so we don't have to create a new
                            // array every frame.
                            const temp = processing;
                            processing = aAnimQueue;
                            aAnimQueue = temp;
                            while ( processing.length ) {
                                ( processing.shift() as [number, FrameRequestCallback] )[ 1 ]( time );
                            }
                        } else {
                            // don't continue the interval, if unnecessary
                            clearInterval( iIntervalId );
                            iIntervalId = undefined;
                        }
                    }, 1000 / 50);  // estimating support for 50 frames per second
                }

                return iRequestId;
            },

            // create a mock cancelAnimationFrame function
            cancelAnimationFrame: function( requestId ) {
                // find the request ID and remove it
                let i, j;
                for ( i = 0, j = aAnimQueue.length; i < j; i += 1 ) {
                    if ( aAnimQueue[ i ][ 0 ] === requestId ) {
                        aAnimQueue.splice( i, 1 );
                        return;
                    }
                }

                // If it's not in the queue, it may be in the set we're currently
                // processing (if cancelAnimationFrame is called from within a
                // requestAnimationFrame callback).
                for ( i = 0, j = processing.length; i < j; i += 1 ) {
                    if ( processing[ i ][ 0 ] === requestId ) {
                        processing.splice( i, 1 );
                        return;
                    }
                }
            }
        };
    }
}
