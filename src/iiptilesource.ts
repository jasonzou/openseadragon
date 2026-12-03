/**
 * OpenSeadragon - IIPTileSource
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
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE. *
 *
 */

import $ from "./openseadragon.js";
import { EventSource } from "./eventsource";
import { TileSource, type ConfigureOptions, type TileSourceOptions } from "./tilesource";
import { callAsFunction, mixInMissing } from "./internal/inherit";

/** Options of {@link OpenSeadragon.IIPTileSource}. */
export interface IIPTileSourceOptions extends TileSourceOptions {
    iipsrv: string;
    image: string;
    format?: string;
    transform?: {
        stack?: string;
        quality?: number;
        contrast?: number;
        color?: string;
        invert?: boolean;
        colormap?: string;
        gamma?: number;
        minmax?: string;
        twist?: string;
        convolution?: string;
        hillshade?: string;
    };
}

// IIPTileSource has the TileSource methods but never runs the TileSource
// constructor (it configures itself from the server's answer), so it cannot
// `extends TileSource`: the class mixes the methods in, and this interface
// gives it the TileSource type, as the hand-written declaration did. It is
// not `instanceof TileSource`, as before.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unsafe-declaration-merging -- typed mixin
export interface IIPTileSource extends TileSource {}

/**
 * @class IIPTileSource
 * @classdesc A tilesource implementation for the Internet Imaging Protocol (IIP).
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.TileSource
 * @see https://iipimage.sourceforge.io
 *
 * @param {String} iipsrv      - IIPImage host server path (ex: "https://host/fcgi-bin/iipsrv.fcgi" or "/fcgi-bin/iipsrv.fcgi")
 * @param {String} image       - Image path and name on server (ex: "image.tif")
 * @param {String} [format]    - Tile output format (default: "jpg")
 * @param {Object} [transform] - Object containing image processing transforms
 *                                        (supported transform: "stack","quality","contrast","color","invert",
 *                                                              "colormap," "gamma","minmax","twist","hillshade".
 *                                        See https://iipimage.sourceforge.io/documentation/protocol for how to use)
 *
 * Example: tileSources: {
 *            iipsrv:    "/fcgi-bin/iipsrv.fcgi",
 *            image:     "test.tif",
 *            transform: {
 *              gamma: 1.5,
 *              invert: true
 *            }
 *          }
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed mixin, see above
export class IIPTileSource {
    /** The IIPImage server, e.g. "/fcgi-bin/iipsrv.fcgi". */
    declare iipsrv: string;
    /** The image path and name on the server. */
    declare image: string;
    /** Tile format: "jpg" (default), "png", "webp" or "avif". */
    declare format?: string;
    /** Image processing applied to every tile. */
    declare transform?: IIPTileSourceOptions["transform"];
    /** Full image width in pixels (set from the metadata). */
    declare width: number;
    /** Full image height in pixels (set from the metadata). */
    declare height: number;
    /** Size of each resolution, smallest first. */
    declare levelSizes: Array<{ width: number; height: number }>;

    constructor( options: IIPTileSourceOptions ) {

        callAsFunction( EventSource, this );

        if( options && options.iipsrv && options.image ){
            $.extend( this, options );
            this.aspectRatio = 1;
            this.dimensions  = new $.Point( 10, 10 );
            this._tileWidth  = 0;
            this._tileHeight = 0;
            this.tileOverlap = 0;
            this.minLevel    = 0;
            this.maxLevel    = 0;
            this.ready       = false;

            // Query server for image metadata
            const url = this.getMetadataUrl();
            this.getImageInfo( url );
        }
    }

    /**
     * Return URL string for image metadata
     * @function
     * @returns {String} url - The IIP URL needed for image metadata
     */
    getMetadataUrl(): string {
        return this.iipsrv + '?FIF=' + this.image + '&obj=IIP,1.0&obj=Max-size&obj=Tile-size&obj=Resolution-number&obj=Resolutions';
    }


    /**
     * Determine if the data and/or url imply the image service is supported by
     * this tile source.
     * @function
     * @param {Object|Array} data
     * @param {String} [url]
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the TileSource signature
    supports( data: any, url?: string ): boolean {
        // Configuration must supply the IIP server endpoint and the image name
        return !!( data && ("iipsrv" in data) && ("image" in data) );
    }


    /**
     * Parse IIP protocol response
     * @function
     * @param {Object|Array} data - raw metadata from an IIP server
     */
    parseIIP( data: string ): void {

        // Full image size
        let tmp = data.split( "Max-size:" );
        if(!tmp[1]){
            throw new Error( "No Max-size returned" );
        }
        let size = tmp[1].split(" ");
        this.width = parseInt( size[0], 10 );
        this.height = parseInt( size[1], 10 );
        this.dimensions = new $.Point( this.width, this.height );

        // Calculate aspect ratio
        this.aspectRatio = this.width / this.height;

        // Tile size
        tmp = data.split( "Tile-size:" );
        if(!tmp[1]){
            throw new Error( "No Tile-size returned" );
        }
        size = tmp[1].split(" ");
        this._tileWidth = parseInt(size[0], 10);
        this._tileHeight = parseInt(size[1], 10);

        // Number of resolution levels
        tmp = data.split( "Resolution-number:" );
        const numRes = parseInt(tmp[1], 10);
        this.minLevel = 0;
        this.maxLevel = numRes - 1;
        this.tileOverlap = 0;

        // Size of each resolution
        tmp = data.split( "Resolutions:" );
        size = tmp[1].split(",");
        const len = size.length;
        this.levelSizes = new Array(len);
        for( let n = 0; n < len; n++ ) {
            const res = size[n].split(" ");
            const w = parseInt(res[0], 10);
            const h = parseInt(res[1], 10);
            this.levelSizes[n] = {width: w, height: h};
        }
    }


    /**
     * Retrieve image metadata from an IIP-compatible server
     *
     * @function
     * @param {String} url
     * @throws {Error}
     */
    getImageInfo( url: string ): void {

        // (The JS also passed `type: "GET"` and `async: false`, which
        // makeAjaxRequest never read: the request is a GET, and asynchronous.)
        $.makeAjaxRequest( {
            url: url,
            withCredentials: !!this.ajaxWithCredentials,
            headers: this.ajaxHeaders,
            success: xhr => {
                try {
                    // (Through the namespace, as before: not a subclass override.)
                    $.IIPTileSource.prototype.parseIIP.call( this, xhr.responseText );
                    this.ready = true;
                    this.raiseEvent( 'ready', { tileSource: this } );
                } catch( e ) {
                    const msg = "IIPTileSource: Error parsing IIP metadata: " + (e as Error).message;
                    this.raiseEvent( 'open-failed', { message: msg, source: url } );
                }
            },
            error: xhr => {
                const msg = "IIPTileSource: Unable to get IIP metadata from " + url;
                $.console.error( msg );
                this.raiseEvent( 'open-failed', {
                    message: msg,
                    source: url,
                    status: xhr.status
                });
            }
        });
    }


    /**
     * Parse and configure the image metadata
     * @function
     * @param {String|Object|Array|Document} data
     * @param {String} url - the url the data was loaded
     *      from if any.
     * @param {String} postData - HTTP POST data in k=v&k2=v2... form or null value obtained from
     *      the protocol URL after '#' sign if flag splitHashDataForPost set to 'true'
     * @returns {Object} options - A dictionary of keyword arguments sufficient
     *      to configure the tile source constructor (include all values you want to
     *      instantiate the TileSource subclass with - what _options_ object should contain).
     * @throws {Error}
     */
    configure(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the TileSource signature
        options: string | object | any[] | Document,
        url?: string,
        postData?: string
    ): ConfigureOptions {
        return options as ConfigureOptions;
    }


    /**
     * @function
     * @param {Number} level
     */
    getNumTiles( level: number ): $.Point {
        const levelSize = this.levelSizes[level];
        const x = Math.ceil( levelSize.width / this._tileWidth );
        const y = Math.ceil( levelSize.height / this._tileHeight );
        return new $.Point( x, y );
    }


    /**
     * Determine the url which will return an image for the region specified by the given x, y, and level components.
     * Takes into account image processing parameters that have been set in constructor
     * @function
     * @param {Number} level
     * @param {Number} x
     * @param {Number} y
     */
    getTileUrl( level: number, x: number, y: number ): string {

        // Get the exact size of this level and calculate the number of tiles across
        const levelSize = this.levelSizes[level];
        const ntlx = Math.ceil( levelSize.width / this._tileWidth );

        // Set the base URL
        let url = this.iipsrv + '?FIF=' + this.image + '&';

        // Apply any image procesing transform
        const transform = this.transform;
        if( transform ){

            if( transform.stack ) {
                url += 'SDS=' + transform.stack + '&';
            }
            if( transform.contrast ) {
                url += 'CNT=' + transform.contrast + '&';
            }
            if( transform.gamma ) {
                url += 'GAM=' + transform.gamma + '&';
            }
            if( transform.invert && transform.invert === true ) {
                url += 'INV&';
            }
            if( transform.color ) {
                url += 'COL=' + transform.color + '&';
            }
            if( transform.twist ) {
                url += 'CTW=' + transform.twist + '&';
            }
            if( transform.convolution ) {
                url += 'CNV=' + transform.convolution + '&';
            }
            if( transform.quality ) {
                url += 'QLT=' + transform.quality + '&';
            }
            if( transform.colormap ) {
                url += 'CMP=' + transform.colormap + '&';
            }
            if( transform.minmax ) {
                url += 'MINMAX=' + transform.minmax + '&';
            }
            if( transform.hillshade ) {
                url += 'SHD=' + transform.hillshade + '&';
            }
        }

        // Our output command depends on the requested image format
        let format = "JTL";
        if (this.format === "png") {
            format = "PTL";
        } else if (this.format === "webp" ) {
            format = "WTL";
        } else if (this.format === "avif" ) {
            format = "ATL";
        }

        // Calculate the tile index for this resolution
        const tile = (y * ntlx) + x;

        return url + format + '=' + level + ',' + tile;
    }
}

// The JS copied the TileSource prototype under its own methods, then (deep)
// the EventSource one; the TileSource prototype already has the EventSource
// methods as own members (keepEs5PrototypeShape), so they come along.
mixInMissing( IIPTileSource, TileSource );
$.IIPTileSource = IIPTileSource;
