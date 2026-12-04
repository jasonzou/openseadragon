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


// DOM event helpers. Attached to the namespace by src/openseadragon.ts, which
// picks the addEvent/removeEvent implementations once the supports* flags are
// set.

import $ from "../internal/namespace.js";

/** The options addEventListener takes, or the legacy useCapture boolean. */
export type EventListenerOptionsArgument = boolean | { capture?: boolean; passive?: boolean; once?: boolean };

/** The legacy IE event model. */
interface AttachEventTarget {
    attachEvent( eventName: string, handler: unknown ): void;
    detachEvent( eventName: string, handler: unknown ): void;
}

/**
 * Convert passed addEventListener() options to boolean or options object,
 * depending on browser support.
 * @function normalizeEventListenerOptions
 * @memberof OpenSeadragon
 * @param {Boolean|Object} [options] Boolean useCapture, or if [supportsEventListenerOptions]{@link OpenSeadragon.supportsEventListenerOptions}, can be an object
 * @param {Boolean} [options.capture]
 * @param {Boolean} [options.passive]
 * @param {Boolean} [options.once]
 * @returns {String} The protocol (http:, https:, file:, ftp: ...)
 */
export function normalizeEventListenerOptions( options?: EventListenerOptionsArgument ): boolean | AddEventListenerOptions {
    let opts;
    if ( typeof options !== 'undefined' ) {
        if ( typeof options === 'boolean' ) {
            // Legacy Boolean useCapture
            opts = $.supportsEventListenerOptions ? { capture: options } : options;
        } else {
            // Options object
            opts = $.supportsEventListenerOptions ? options :
                ( ( typeof options.capture !== 'undefined' ) ? options.capture : false );
        }
    } else {
        // No options specified - Legacy optional useCapture argument
        //   (for IE, first supported on version 9, so we'll pass a Boolean)
        opts = $.supportsEventListenerOptions ? { capture: false } : false;
    }
    return opts;
}

/** The signature of addEvent and removeEvent.
 * @internal
 */
export type EventFunction = (
    element: EventTarget | string,
    eventName: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- any event handler
    handler: ( event: any ) => void,
    options?: EventListenerOptionsArgument
) => void;

/**
 * Adds an event listener for the given element, eventName and handler.
 * @function addEvent
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} eventName
 * @param {Function} handler
 * @param {Boolean|Object} [options] Boolean useCapture, or if [supportsEventListenerOptions]{@link OpenSeadragon.supportsEventListenerOptions}, can be an object
 * @param {Boolean} [options.capture]
 * @param {Boolean} [options.passive]
 * @param {Boolean} [options.once]
 * @internal
 */
export function selectAddEvent(): EventFunction {
    if ( $.supportsAddEventListener ) {
        return function ( element, eventName, handler, options ) {
            // (declared as returning a string in types/index.d.ts; it returns a boolean or an options object)
            const listenerOptions = $.normalizeEventListenerOptions( options as boolean ) as unknown as boolean | AddEventListenerOptions;
            const target = $.getElement( element as Element ) as EventTarget;
            target.addEventListener( eventName, handler, listenerOptions );
        };
    } else if ( ( document.documentElement as unknown as Partial<AttachEventTarget> ).attachEvent &&
        ( document as unknown as Partial<AttachEventTarget> ).attachEvent ) {
        return function ( element, eventName, handler ) {
            const target = $.getElement( element as Element ) as unknown as AttachEventTarget;
            target.attachEvent( 'on' + eventName, handler );
        };
    } else {
        throw new Error( "No known event model." );
    }
}


/**
 * Remove a given event listener for the given element, event type and
 * handler.
 * @function removeEvent
 * @memberof OpenSeadragon
 * @param {Element|String} element
 * @param {String} eventName
 * @param {Function} handler
 * @param {Boolean|Object} [options] Boolean useCapture, or if [supportsEventListenerOptions]{@link OpenSeadragon.supportsEventListenerOptions}, can be an object
 * @param {Boolean} [options.capture]
 * @internal
 */
export function selectRemoveEvent(): EventFunction {
    if ( $.supportsRemoveEventListener ) {
        return function ( element, eventName, handler, options ) {
            // (declared as returning a string in types/index.d.ts; it returns a boolean or an options object)
            const listenerOptions = $.normalizeEventListenerOptions( options as boolean ) as unknown as boolean | AddEventListenerOptions;
            const target = $.getElement( element as Element ) as EventTarget;
            target.removeEventListener( eventName, handler, listenerOptions );
        };
    } else if ( ( document.documentElement as unknown as Partial<AttachEventTarget> ).detachEvent &&
        ( document as unknown as Partial<AttachEventTarget> ).detachEvent ) {
        return function( element, eventName, handler ) {
            const target = $.getElement( element as Element ) as unknown as AttachEventTarget;
            target.detachEvent( 'on' + eventName, handler );
        };
    } else {
        throw new Error( "No known event model." );
    }
}


/**
 * Cancels the default browser behavior had the event propagated all
 * the way up the DOM to the window object.
 * @function cancelEvent
 * @memberof OpenSeadragon
 * @param {Event} [event]
 */
export function cancelEvent( event: Event ): void {
    event.preventDefault();
}


/**
 * Returns true if {@link OpenSeadragon.cancelEvent|cancelEvent} has been called on
 * the event, otherwise returns false.
 * @function eventIsCanceled
 * @memberof OpenSeadragon
 * @param {Event} [event]
 */
export function eventIsCanceled( event: Event ): boolean {
    return event.defaultPrevented;
}


/**
 * Stops the propagation of the event through the DOM in the capturing and bubbling phases.
 * @function stopEvent
 * @memberof OpenSeadragon
 * @param {Event} [event]
 */
export function stopEvent( event: Event ): void {
    event.stopPropagation();
}
