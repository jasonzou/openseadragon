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


// URLs, AJAX, JSONP, XML/JSON parsing and the supported image formats.
// Attached to the namespace by src/openseadragon.ts, which also fills in the
// URL parameters when it loads.

import $ from "../internal/namespace.js";
import type { WritableNamespace } from "../internal/namespace.js";

const writable = $ as unknown as WritableNamespace;

/** The image formats tiles may have, by extension. */
const FILEFORMATS: Record<string, boolean> = {
        avif: true,
        bmp:  false,
        jpeg: true,
        jpg:  true,
        png:  true,
        tif:  false,
        wdp:  false,
        webp: true
    };

/** The page's URL parameters, decoded; filled in by {@link parseUrlParameters}. */
const URLPARAMS: Record<string, string> = {};

/**
 * Reads the parameters of a query string (`window.location.search`) into
 * the table getUrlParameter answers from. A parameter that does not decode is
 * logged and skipped.
 * @private
 * @param {String} search The query string, with its leading '?'.
 * @internal
 */
export function parseUrlParameters( search: string ): void {
        // ignore '?' portion of query string
    const query = search.substring( 1 );
    const parts = query.split('&');

    for ( let i = 0; i < parts.length; i++ ) {
        const part = parts[ i ];
        const sep  = part.indexOf( '=' );

        if ( sep > 0 ) {
            const key = part.substring( 0, sep );
            const value = part.substring( sep + 1 );
            try {
                URLPARAMS[ key ] = decodeURIComponent( value );
            } catch (e) {
                $.console.error( "Ignoring malformed URL parameter: %s=%s", key, value );
            }
        }
    }
}

/**
 * Retrieves the value of a url parameter from the window.location string.
 * @function getUrlParameter
 * @memberof OpenSeadragon
 * @param {String} key
 * @returns {String} The value of the url parameter or null if no param matches.
 */
export function getUrlParameter( key: string ): string | null {
    const value = URLPARAMS[ key ];
    return value ? value : null;
}

/**
 * Retrieves the protocol used by the url. The url can either be absolute
 * or relative.
 * @function getUrlProtocol
 * @memberof OpenSeadragon
 * @private
 * @param {String} url The url to retrieve the protocol from.
 * @returns {String} The protocol (http:, https:, file:, ftp: ...)
 * @internal
 */
export function getUrlProtocol( url: string ): string {
    const match = url.match(/^([a-z]+:)\/\//i);
    if ( match === null ) {
        // Relative URL, retrive the protocol from window.location
        return window.location.protocol;
    }
    return match[1].toLowerCase();
}

/**
 * Create an XHR object
 * @function createAjaxRequest
 * @memberof OpenSeadragon
 * @private
 * @param {type} [local] Deprecated. Ignored (IE/ActiveXObject file protocol no longer supported).
 * @returns {XMLHttpRequest}
 * @internal
 */
export function createAjaxRequest(): XMLHttpRequest {
    if ( window.XMLHttpRequest ) {
        writable.createAjaxRequest = function() {
            return new XMLHttpRequest();
        };
        return new XMLHttpRequest();
    } else {
        throw new Error( "Browser doesn't support XMLHttpRequest." );
    }
}

/** The options of {@link makeAjaxRequest}. */
export interface AjaxRequestOptions {
    url: string;
    success?: ( request: XMLHttpRequest ) => void;
    error?: ( request: XMLHttpRequest, exception?: unknown ) => void;
    headers?: Record<string, string> | object | null;
    responseType?: XMLHttpRequestResponseType | null;
    postData?: unknown;
    withCredentials?: boolean;
}

/**
 * Makes an AJAX request.
 * @function makeAjaxRequest
 * @memberof OpenSeadragon
 * @param {String} url - the url to request
 * @param {Function} onSuccess
 * @param {Function} onError
 * @throws {Error}
 * @returns {XMLHttpRequest}
 * @deprecated deprecated way of calling this function
 */
export function makeAjaxRequest(
    url: string,
    onSuccess: ( request: XMLHttpRequest ) => void,
    onError?: ( request: XMLHttpRequest, exception?: unknown ) => void
): XMLHttpRequest;
/**
 * Makes an AJAX request.
 * @function makeAjaxRequest
 * @memberof OpenSeadragon
 * @param {Object} options
 * @param {String} options.url - the url to request
 * @param {Function} options.success - a function to call on a successful response
 * @param {Function} options.error - a function to call on when an error occurs
 * @param {Object} options.headers - headers to add to the AJAX request
 * @param {String} options.responseType - the response type of the AJAX request
 * @param {String} options.postData - HTTP POST data (usually but not necessarily in k=v&k2=v2... form,
 *      see TileSource::getTilePostData), GET method used if null
 * @param {Boolean} [options.withCredentials=false] - whether to set the XHR's withCredentials
 * @throws {Error}
 * @returns {XMLHttpRequest}
 */
export function makeAjaxRequest( options: AjaxRequestOptions ): XMLHttpRequest;
export function makeAjaxRequest(
    url: string | AjaxRequestOptions,
    onSuccess?: ( request: XMLHttpRequest ) => void,
    onError?: ( request: XMLHttpRequest, exception?: unknown ) => void
): XMLHttpRequest {
    let withCredentials;
    let headers;
    let responseType;
    let postData;

    // Note that our preferred API is that you pass in a single object; the named
    // arguments are for legacy support.
    if( $.isPlainObject( url ) ){
        const options = url as AjaxRequestOptions;
        onSuccess = options.success;
        onError = options.error;
        withCredentials = options.withCredentials;
        headers = options.headers as Record<string, string> | null | undefined;
        responseType = options.responseType || null;
        postData = options.postData || null;
        url = options.url;
    } else {
        $.console.warn("OpenSeadragon.makeAjaxRequest() deprecated usage!");
    }

    const href = url as string;
    const protocol = $.getUrlProtocol( href );
    const request = $.createAjaxRequest();

    if ( !$.isFunction( onSuccess ) ) {
        throw new Error( "makeAjaxRequest requires a success callback" );
    }

    request.onreadystatechange = function() {
        // 4 = DONE (https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest#Properties)
        if ( request.readyState === 4 ) {
            request.onreadystatechange = function(){};

            // With protocols other than http/https, a successful request status is in
            // the 200's on Firefox and 0 on other browsers
            if ( (request.status >= 200 && request.status < 300) ||
                ( request.status === 0 &&
                  protocol !== "http:" &&
                  protocol !== "https:" )) {
                ( onSuccess as ( request: XMLHttpRequest ) => void )( request );
            } else {
                if ( $.isFunction( onError ) ) {
                    onError( request );
                } else {
                    $.console.error( "AJAX request returned %d: %s", request.status, href );
                }
            }
        }
    };

    const method = postData ? "POST" : "GET";
    try {
        request.open( method, href, true );

        if (responseType) {
            request.responseType = responseType;
        }

        if (headers) {
            for (const headerName in headers) {
                if (Object.prototype.hasOwnProperty.call(headers, headerName) && headers[headerName]) {
                    request.setRequestHeader(headerName, headers[headerName]);
                }
            }
        }

        if (withCredentials) {
            request.withCredentials = true;
        }

        request.send(postData as XMLHttpRequestBodyInit | null | undefined);
    } catch (e) {
        const error = e as Error;
        $.console.error( "%s while making AJAX request: %s", error.name, error.message );

        request.onreadystatechange = function(){};

        if ( $.isFunction( onError ) ) {
            onError( request, e );
        }
    }

    return request;
}

/** The options of {@link jsonp}. */
export interface JsonpOptions {
    url: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the provider's data
    callback: ( data: any ) => void;
    param?: string;
    callbackName?: string;
    async?: boolean;
    scriptCharset?: string;
}

/** A script element with the legacy IE readyState members. */
interface LegacyScript extends Omit<HTMLScriptElement, "async"> {
    async: boolean | string;
    readyState?: string;
    onreadystatechange?: ( ( _?: unknown, isAbort?: boolean ) => void ) | null;
}

/**
 * Taken from jQuery 1.6.1
 * @function jsonp
 * @memberof OpenSeadragon
 * @param {Object} options
 * @param {String} options.url
 * @param {Function} options.callback
 * @param {String} [options.param='callback'] The name of the url parameter
 *      to request the jsonp provider with.
 * @param {String} [options.callbackName=] The name of the callback to
 *      request the jsonp provider with.
 */
export function jsonp( options: JsonpOptions ): void {
    let script: LegacyScript | undefined;
    let url     = options.url;
    const head    = document.head ||
            document.getElementsByTagName( "head" )[ 0 ] ||
            document.documentElement;
    const jsonpCallback = options.callbackName || 'openseadragon' + $.now();
    const callbacks = window as unknown as Record<string, unknown>;
    const previous      = callbacks[ jsonpCallback ];
    const replace       = "$1" + jsonpCallback + "$2";
    const callbackParam = options.param || 'callback';
    const callback      = options.callback;

    url = url.replace( /(=)\?(&|$)|\?\?/i, replace );
    // Add callback manually
    url += (/\?/.test( url ) ? "&" : "?") + callbackParam + "=" + jsonpCallback;

    // Install callback
    callbacks[ jsonpCallback ] = function( response: unknown ) {
        if ( !previous ){
            try{
                delete callbacks[ jsonpCallback ];
            }catch(e){
                //swallow
            }
        } else {
            callbacks[ jsonpCallback ] = previous;
        }
        if( callback && $.isFunction( callback ) ){
            callback( response );
        }
    };

    script = document.createElement( "script" ) as unknown as LegacyScript;

    //TODO: having an issue with async info requests
    if( undefined !== options.async || false !== options.async ){
        script.async = "async";
    }

    if ( options.scriptCharset ) {
        script.charset = options.scriptCharset;
    }

    script.src = url;

    // Attach handlers for all browsers
    script.onload = script.onreadystatechange = function( _?: unknown, isAbort?: boolean ) {
        const loaded = script as LegacyScript;

        if ( isAbort || !loaded.readyState || /loaded|complete/.test( loaded.readyState ) ) {

            // Handle memory leak in IE
            loaded.onload = loaded.onreadystatechange = null;

            // Remove the script
            if ( head && loaded.parentNode ) {
                head.removeChild( loaded as unknown as Node );
            }

            // Dereference the script
            script = undefined;
        }
    };
    // Use insertBefore instead of appendChild  to circumvent an IE6 bug.
    // This arises when a base node is used (#2709 and #4378).
    head.insertBefore( script as unknown as Node, head.firstChild );

}


/**
 * Fully deprecated. Will throw an error.
 * @function createFromDZI
 * @memberof OpenSeadragon
 * @deprecated use {@link OpenSeadragon.Viewer#open}
 */
export function createFromDZI(): never {
    throw "OpenSeadragon.createFromDZI is deprecated, use Viewer.open.";
}

/**
 * Parses an XML string into a DOM Document.
 * @function parseXml
 * @memberof OpenSeadragon
 * @param {String} string
 * @returns {Document}
 */
export function parseXml( string: string ): Document {
    if ( window.DOMParser ) {

        writable.parseXml = function( string: string ) {
            const parser = new DOMParser();
            return parser.parseFromString( string, "text/xml" );
        };

    } else {
        throw new Error( "Browser doesn't support XML DOM." );
    }

    return $.parseXml( string );
}

/**
 * Parses a JSON string into a Javascript object.
 * @function parseJSON
 * @memberof OpenSeadragon
 * @param {String} string
 * @returns {Object}
 */
export function parseJSON( string: string ): object {
    writable.parseJSON = window.JSON.parse;
    return $.parseJSON(string);
}

/**
 * Reports whether the image format is supported for tiling in this
 * version.
 * @function imageFormatSupported
 * @memberof OpenSeadragon
 * @param {String} [extension]
 * @returns {Boolean}
 */
export function imageFormatSupported( extension?: string ): boolean {
    extension = extension ? extension : "";
    return !!FILEFORMATS[ extension.toLowerCase() ];
}

/**
 * Updates supported image formats with user-specified values.
 * Preexisting formats that are not being updated are left unchanged.
 * By default, the defined formats are
 * <pre><code>{
 *      avif: true,
 *      bmp:  false,
 *      jpeg: true,
 *      jpg:  true,
 *      png:  true,
 *      tif:  false,
 *      wdp:  false,
 *      webp: true
 * }
 * </code></pre>
 * @function setImageFormatsSupported
 * @memberof OpenSeadragon
 * @example
 * // sets bmp as supported and png as unsupported
 * setImageFormatsSupported({bmp: true, png: false});
 * @param {Object} formats An object containing format extensions as
 * keys and booleans as values.
 */
export function setImageFormatsSupported( formats: Record<string, boolean | undefined> ): void {
    //TODO: how to deal with this within the data pipeline?
    // $.console.warn("setImageFormatsSupported method is deprecated. You should check that" +
    //     " the system supports your TileSources by implementing corresponding data type converters.");

    $.extend(FILEFORMATS, formats);
}
