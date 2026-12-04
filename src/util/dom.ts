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


// DOM helpers: elements, their position, size and style, CSS classes, the
// page scroll and the mouse position. Attached to the namespace by
// src/openseadragon.ts. Several replace themselves on their first call with
// the implementation the browser supports, and they call each other through
// the namespace, so a replaced member is honoured.

import $ from "../internal/namespace.js";
import type { WritableNamespace } from "../internal/namespace.js";

const writable = $ as unknown as WritableNamespace;

/** The legacy IE members some helpers still test for. */
interface LegacyElement extends HTMLElement {
    currentStyle?: CSSStyleDeclaration;
    style: CSSStyleDeclaration & Record<string, string>;
}

/**
 * Returns a function which invokes the method as if it were a method belonging to the object.
 * @function delegate
 * @memberof OpenSeadragon
 * @param {Object} object
 * @param {Function} method
 * @returns {Function}
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any method, any arguments
export function delegate( object: object, method: ( ...args: any[] ) => any ): ( ...args: any[] ) => any {
    return function( ...args ){
        return method.apply( object, args );
    };
}

/**
 * Returns the {@link Viewer} attached to a given DOM element. If there is
 * no viewer attached to the provided element, undefined is returned.
 * @function getViewer
 * @memberof OpenSeadragon
 * @param {String|Element} element Accepts an id or element.
 * @returns {Viewer} The viewer attached to the given element, or undefined.
 */
export function getViewer( this: { getElement( element: string | Element ): Element }, element: string | Element ): $.Viewer {
    return $._viewers.get( this.getElement( element ) ) as $.Viewer;
}

/**
 * Returns a DOM Element for the given id or element.
 * @function getElement
 * @memberof OpenSeadragon
 * @param {String|Element} element Accepts an id or element.
 * @returns {Element} The element with the given id, null, or the element itself.
 */
export function getElement( element: string | Element ): Element {
    if ( typeof ( element ) === "string" ) {
        element = document.getElementById( element ) as Element;
    }
    return element;
}


/**
 * @private
 * @inner
 * @function
 * @param {Element} element
 * @param {Boolean} [isFixed]
 * @returns {Element}
 */
function getOffsetParent( element: HTMLElement, isFixed?: boolean ): HTMLElement | null {
    if ( isFixed && element !== document.body ) {
        return document.body;
    } else {
        return element.offsetParent as HTMLElement | null;
    }
}


/**
 * Determines the position of the upper-left corner of the element.
 * @function getElementPosition
 * @memberof OpenSeadragon
 * @param {Element|String} element - the element we want the position for.
 * @returns {OpenSeadragon.Point} - the position of the upper left corner of the element.
 */
export function getElementPosition( element: Element | string ): $.Point {
    let result = new $.Point();

    let current = $.getElement( element ) as HTMLElement;
    let isFixed = $.getElementStyle( current ).position === "fixed";
    let offsetParent = getOffsetParent( current, isFixed );

    while ( offsetParent ) {

        result.x += current.offsetLeft;
        result.y += current.offsetTop;

        if ( isFixed ) {
            result = result.plus( $.getPageScroll() );
        }

        current = offsetParent;
        isFixed = $.getElementStyle( current ).position === "fixed";
        offsetParent = getOffsetParent( current, isFixed );
    }

    return result;
}


/**
 * Determines the position of the upper-left corner of the element adjusted for current page and/or element scroll.
 * @function getElementOffset
 * @memberof OpenSeadragon
 * @param {Element|String} element - the element we want the position for.
 * @returns {OpenSeadragon.Point} - the position of the upper left corner of the element adjusted for current page and/or element scroll.
 */
export function getElementOffset( element: Element | string ): $.Point {
    element = $.getElement( element );

    const doc = element && element.ownerDocument as Document & { window?: unknown; parentWindow?: Window };
    let boundingRect: { top: number; left: number } = { top: 0, left: 0 };

    if ( !doc ) {
        return new $.Point();
    }

    const docElement = doc.documentElement;

    if ( typeof element.getBoundingClientRect !== typeof undefined ) {
        boundingRect = element.getBoundingClientRect();
    }

    const win = ( ( doc as unknown ) === doc.window ) ?
        doc as unknown as Window :
        ( doc.nodeType === 9 ) ?
            ( doc.defaultView || doc.parentWindow ) as Window :
            false as unknown as Window;

    return new $.Point(
        boundingRect.left + ( win.pageXOffset || docElement.scrollLeft ) - ( docElement.clientLeft || 0 ),
        boundingRect.top + ( win.pageYOffset || docElement.scrollTop ) - ( docElement.clientTop || 0 )
    );
}


/**
 * Determines the height and width of the given element.
 * @function getElementSize
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @returns {OpenSeadragon.Point}
 */
export function getElementSize( element: Element | string ): $.Point {
    element = $.getElement( element );

    return new $.Point(
        element.clientWidth,
        element.clientHeight
    );
}


/**
 * Returns the CSSStyle object for the given element.
 * @function getElementStyle
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @returns {CSSStyle}
 */
export const getElementStyle: ( element: Element | string ) => CSSStyleDeclaration =
    ( document.documentElement as LegacyElement ).currentStyle ?
    function( element ) {
        element = $.getElement( element );
        return ( element as LegacyElement ).currentStyle as CSSStyleDeclaration;
    } :
    function( element ) {
        element = $.getElement( element );
        return window.getComputedStyle( element, "" );
    };

/**
 * Returns the property with the correct vendor prefix appended.
 * @function getCssPropertyWithVendorPrefix
 * @memberof OpenSeadragon
 * @param {String} property the property name
 * @returns {String} the property with the correct prefix or null if not
 * supported.
 */
export function getCssPropertyWithVendorPrefix( property: string ): string {
    const memo: Record<string, string | null> = {};

    writable.getCssPropertyWithVendorPrefix = function( property: string ): string {
        if (memo[property] !== undefined) {
            return memo[property] as string;
        }
        const style = document.createElement('div').style as unknown as Record<string, unknown>;
        let result: string | null = null;
        if (style[property] !== undefined) {
            result = property;
        } else {
            const prefixes = ['Webkit', 'Moz', 'MS', 'O',
                'webkit', 'moz', 'ms', 'o'];
            const suffix = $.capitalizeFirstLetter(property);
            for (let i = 0; i < prefixes.length; i++) {
                const prop = prefixes[i] + suffix;
                if (style[prop] !== undefined) {
                    result = prop;
                    break;
                }
            }
        }
        memo[property] = result;
        return result as string;
    };
    return $.getCssPropertyWithVendorPrefix(property);
}

/**
 * Capitalizes the first letter of a string
 * @function capitalizeFirstLetter
 * @memberof OpenSeadragon
 * @param {String} string
 * @returns {String} The string with the first letter capitalized
 */
export function capitalizeFirstLetter( string: string ): string {
    return string.charAt(0).toUpperCase() + string.slice(1);
}

/**
 * Compute the modulo of a number but makes sure to always return
 * a positive value (also known as Euclidean modulo).
 * @function positiveModulo
 * @memberof OpenSeadragon
 * @param {Number} number the number to compute the modulo of
 * @param {Number} modulo the modulo
 * @returns {Number} the result of the modulo of number
 */
export function positiveModulo( number: number, modulo: number ): number {
    let result = number % modulo;
    if (result < 0) {
        result += modulo;
    }
    return result;
}


/**
 * Determines if a point is within the bounding rectangle of the given element (hit-test).
 * @function pointInElement
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {OpenSeadragon.Point} point
 * @returns {Boolean}
 */
export function pointInElement( element: Element | string, point: $.Point ): boolean {
    element = $.getElement( element );
    const offset = $.getElementOffset( element );
    const size = $.getElementSize( element );
    return point.x >= offset.x && point.x < offset.x + size.x && point.y < offset.y + size.y && point.y >= offset.y;
}


/** The coordinates {@link OpenSeadragon.getMousePosition} reads: a mouse, pointer or touch event, or a touch. */
export interface MousePositionEvent {
    pageX?: number;
    pageY?: number;
    clientX?: number;
    clientY?: number;
}

/**
 * Gets the position of the mouse on the screen for a given event.
 * @function getMousePosition
 * @memberof OpenSeadragon
 * @param {Event} [event]
 * @returns {OpenSeadragon.Point}
 */
export function getMousePosition( event: MousePositionEvent ): $.Point {

    if ( typeof ( event.pageX ) === "number" ) {
        writable.getMousePosition = function( event: MousePositionEvent ){
            const result = new $.Point();

            result.x = event.pageX as number;
            result.y = event.pageY as number;

            return result;
        } as typeof $.getMousePosition;
    } else if ( typeof ( event.clientX ) === "number" ) {
        writable.getMousePosition = function( event: MousePositionEvent ){
            const result = new $.Point();

            result.x =
                ( event.clientX as number ) +
                document.body.scrollLeft +
                document.documentElement.scrollLeft;
            result.y =
                ( event.clientY as number ) +
                document.body.scrollTop +
                document.documentElement.scrollTop;

            return result;
        } as typeof $.getMousePosition;
    } else {
        throw new Error(
            "Unknown event mouse position, no known technique."
        );
    }

    return $.getMousePosition( event as Parameters<typeof $.getMousePosition>[0] );
}


/**
 * Determines the page's current scroll position.
 * @function getPageScroll
 * @memberof OpenSeadragon
 * @returns {OpenSeadragon.Point}
 */
export function getPageScroll(): $.Point {
    const docElement: Partial<HTMLElement> = document.documentElement || {};
    const body: Partial<HTMLElement> = document.body || {};

    if ( typeof ( window.pageXOffset ) === "number" ) {
        writable.getPageScroll = function(){
            return new $.Point(
                window.pageXOffset,
                window.pageYOffset
            );
        };
    } else if ( body.scrollLeft || body.scrollTop ) {
        writable.getPageScroll = function(){
            return new $.Point(
                document.body.scrollLeft,
                document.body.scrollTop
            );
        };
    } else if ( docElement.scrollLeft || docElement.scrollTop ) {
        writable.getPageScroll = function(){
            return new $.Point(
                document.documentElement.scrollLeft,
                document.documentElement.scrollTop
            );
        };
    } else {
        // We can't reassign the function yet, as there was no scroll.
        return new $.Point(0, 0);
    }

    return $.getPageScroll();
}

/**
 * Set the page scroll position.
 * @function setPageScroll
 * @memberof OpenSeadragon
 * @returns {OpenSeadragon.Point}
 */
export function setPageScroll( scroll: $.Point ): void {
    if ( typeof ( window.scrollTo ) !== "undefined" ) {
        writable.setPageScroll = function( scroll ) {
            window.scrollTo( scroll.x, scroll.y );
        };
    } else {
        const originalScroll = $.getPageScroll();
        if ( originalScroll.x === scroll.x &&
            originalScroll.y === scroll.y ) {
            // We are already correctly positioned and there
            // is no way to detect the correct method.
            return;
        }

        document.body.scrollLeft = scroll.x;
        document.body.scrollTop = scroll.y;
        let currentScroll = $.getPageScroll();
        if ( currentScroll.x !== originalScroll.x &&
            currentScroll.y !== originalScroll.y ) {
            writable.setPageScroll = function( scroll ) {
                document.body.scrollLeft = scroll.x;
                document.body.scrollTop = scroll.y;
            };
            return;
        }

        document.documentElement.scrollLeft = scroll.x;
        document.documentElement.scrollTop = scroll.y;
        currentScroll = $.getPageScroll();
        if ( currentScroll.x !== originalScroll.x &&
            currentScroll.y !== originalScroll.y ) {
            writable.setPageScroll = function( scroll ) {
                document.documentElement.scrollLeft = scroll.x;
                document.documentElement.scrollTop = scroll.y;
            };
            return;
        }

        // We can't find anything working, so we do nothing.
        writable.setPageScroll = function( scroll ) {
        };
    }

    $.setPageScroll( scroll );
}

/**
 * Determines the size of the browsers window.
 * @function getWindowSize
 * @memberof OpenSeadragon
 * @returns {OpenSeadragon.Point}
 */
export function getWindowSize(): $.Point {
    const docElement: Partial<HTMLElement> = document.documentElement || {};
    const body: Partial<HTMLElement> = document.body || {};

    if ( typeof ( window.innerWidth ) === 'number' ) {
        writable.getWindowSize = function(){
            return new $.Point(
                window.innerWidth,
                window.innerHeight
            );
        };
    } else if ( docElement.clientWidth || docElement.clientHeight ) {
        writable.getWindowSize = function(){
            return new $.Point(
                document.documentElement.clientWidth,
                document.documentElement.clientHeight
            );
        };
    } else if ( body.clientWidth || body.clientHeight ) {
        writable.getWindowSize = function(){
            return new $.Point(
                document.body.clientWidth,
                document.body.clientHeight
            );
        };
    } else {
        throw new Error("Unknown window size, no known technique.");
    }

    return $.getWindowSize();
}


/**
 * Wraps the given element in a nest of divs so that the element can
 * be easily centered using CSS tables
 * @function makeCenteredNode
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @returns {Element} outermost wrapper element
 */
export function makeCenteredNode( element: Element | string ): HTMLElement {
    // Convert a possible ID to an actual HTMLElement
    element = $.getElement( element );

    /*
        CSS tables require you to have a display:table/row/cell hierarchy so we need to create
        three nested wrapper divs:
     */

    const wrappers = [
        $.makeNeutralElement( 'div' ),
        $.makeNeutralElement( 'div' ),
        $.makeNeutralElement( 'div' )
    ];

    // It feels like we should be able to pass style dicts to makeNeutralElement:
    $.extend(wrappers[0].style, {
        display: "table",
        height: "100%",
        width: "100%"
    });

    $.extend(wrappers[1].style, {
        display: "table-row"
    });

    $.extend(wrappers[2].style, {
        display: "table-cell",
        verticalAlign: "middle",
        textAlign: "center"
    });

    wrappers[0].appendChild(wrappers[1]);
    wrappers[1].appendChild(wrappers[2]);
    wrappers[2].appendChild(element);

    return wrappers[0];
}


/**
 * Creates an easily positionable element of the given type that therefor
 * serves as an excellent container element.
 * @function makeNeutralElement
 * @memberof OpenSeadragon
 * @param {String} tagName
 * @returns {Element}
 */
export function makeNeutralElement( tagName: string ): HTMLElement {
    const element = document.createElement( tagName );
    const style   = element.style;

    style.background = "transparent none";
    style.border     = "none";
    style.margin     = "0px";
    style.padding    = "0px";
    style.position   = "static";

    return element;
}


/**
 * Ensures an image is loaded correctly to support alpha transparency.
 * @function makeTransparentImage
 * @memberof OpenSeadragon
 * @param {String} src
 * @returns {Element}
 */
export function makeTransparentImage( src: string ): HTMLImageElement {
    const img = $.makeNeutralElement( "img" ) as HTMLImageElement;

    img.src = src;

    return img;
}


/**
 * Sets the opacity of the specified element.
 * @function setElementOpacity
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {Number} opacity
 * @param {Boolean} [usesAlpha]
 */
export function setElementOpacity( element: Element | string, opacity: number, usesAlpha?: boolean ): void {

    let ieOpacity;
    let ieFilter;

    const style = ( $.getElement( element ) as LegacyElement ).style as unknown as Record<string, unknown>;

    if ( usesAlpha && !$.Browser.alpha ) {
        opacity = Math.round( opacity );
    }

    if ( ( $.Browser as { opacity?: boolean } ).opacity ) {
        style.opacity = opacity < 1 ? opacity : "";
    } else {
        if ( opacity < 1 ) {
            ieOpacity = Math.round( 100 * opacity );
            ieFilter  = "alpha(opacity=" + ieOpacity + ")";
            style.filter = ieFilter;
        } else {
            style.filter = "";
        }
    }
}


/**
 * Sets the specified element's touch-action style attribute to the given value.
 * @function setElementTouchAction
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} value - CSS touch-action value, e.g. 'none' or 'pan-x pan-y'.
 */
export function setElementTouchAction( element: Element | string, value: string ): void {
    const style = ( $.getElement( element ) as LegacyElement ).style;
    if ( typeof style.touchAction !== 'undefined' ) {
        style.touchAction = value;
    } else if ( typeof style.msTouchAction !== 'undefined' ) {
        style.msTouchAction = value;
    }
}

/**
 * Sets the specified element's touch-action style attribute to 'none'.
 * @function setElementTouchActionNone
 * @memberof OpenSeadragon
 * @param {Element|String} element
 */
export function setElementTouchActionNone( element: Element | string ): void {
    $.setElementTouchAction( element, 'none' );
}


/**
 * Sets the specified element's pointer-events style attribute to the passed value.
 * @function setElementPointerEvents
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} value
 */
export function setElementPointerEvents( element: Element | string, value: string ): void {
    const target = $.getElement( element ) as LegacyElement;
    if (typeof target.style !== 'undefined' && typeof target.style.pointerEvents !== 'undefined' ) {
        target.style.pointerEvents = value;
    }
}


/**
 * Sets the specified element's pointer-events style attribute to 'none'.
 * @function setElementPointerEventsNone
 * @memberof OpenSeadragon
 * @param {Element|String} element
 */
export function setElementPointerEventsNone( element: Element | string ): void {
    $.setElementPointerEvents( element, 'none' );
}


/**
 * Add the specified CSS class to the element if not present.
 * @function addClass
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} className
 */
export function addClass( element: Element | string, className: string ): void {
    element = $.getElement( element );

    if (!element.className) {
        element.className = className;
    } else if ( ( ' ' + element.className + ' ' ).
        indexOf( ' ' + className + ' ' ) === -1 ) {
        element.className += ' ' + className;
    }
}

/**
 * Remove the specified CSS class from the element.
 * @function removeClass
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} className
 */
export function removeClass( element: Element | string, className: string ): void {
    const newClasses = [];

    element = $.getElement( element );
    const oldClasses = element.className.split( /\s+/ );
    for ( let i = 0; i < oldClasses.length; i++ ) {
        if ( oldClasses[ i ] && oldClasses[ i ] !== className ) {
            newClasses.push( oldClasses[ i ] );
        }
    }
    element.className = newClasses.join(' ');
}
