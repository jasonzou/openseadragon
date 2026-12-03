/*
 * OpenSeadragon - DziTileSource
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
import { TileSource, type ConfigureOptions, type TileSourceOptions } from "./tilesource";
import type { DisplayRect } from "./displayrectangle";
import { keepEs5PrototypeShape } from "./internal/inherit";

/** Options of {@link OpenSeadragon.DziTileSource}. */
export interface IDziTileSourceOptions extends TileSourceOptions {
    width?: number;
    height?: number;
    tileSize?: number;
    tileOverlap?: number;
    tilesUrl?: string;
    fileFormat?: string;
    displayRects?: DisplayRect[];
    minLevel?: number;
    maxLevel?: number;
    /** Appended to every tile URL, e.g. "?token=abc" (taken from the descriptor URL by configure). */
    queryParams?: string;
}

/** A value read from a descriptor: a number in XML, often a string in JSON. */
type DziNumber = number | string;

/** A Deep Zoom descriptor as JSON, or as configure turns the XML into. */
interface DziDescriptor {
    Image: {
        xmlns?: string;
        Url?: string;
        Format: string;
        Overlap: DziNumber;
        TileSize: DziNumber;
        Size: { Width: DziNumber; Height: DziNumber };
        DisplayRect?: Array<{
            Rect: { X: DziNumber; Y: DziNumber; Width: DziNumber; Height: DziNumber; MinLevel: DziNumber; MaxLevel: DziNumber };
        }> | null;
    };
}

/**
 * @class DziTileSource
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.TileSource
 * @param {Number|Object} width - the pixel width of the image or the idiomatic
 *      options object which is used instead of positional arguments.
 * @param {Number} height
 * @param {Number} tileSize
 * @param {Number} tileOverlap
 * @param {String} tilesUrl
 * @param {String} fileFormat
 * @param {OpenSeadragon.DisplayRect[]} displayRects
 * @property {String} tilesUrl
 * @property {String} fileFormat
 * @property {OpenSeadragon.DisplayRect[]} displayRects
 */
export class DziTileSource extends TileSource {
    /** The prefix of the tile URLs (the "_files/" directory). */
    declare tilesUrl: string;
    /** The tile file extension, e.g. "jpg". */
    declare fileFormat: string;
    /** The parts of the image that have tiles; none means everywhere. */
    declare displayRects: DisplayRect[];
    /** Appended to every tile URL ("" for none). */
    declare queryParams: string;
    /** @internal The display rects of each level. */
    declare _levelRects: Record<number, DisplayRect[]>;

    constructor(
        width: number | IDziTileSourceOptions,
        height?: number,
        tileSize?: number,
        tileOverlap?: number,
        tilesUrl?: string,
        fileFormat?: string,
        displayRects?: DisplayRect[],
        minLevel?: number,
        maxLevel?: number
    ) {
        let options: IDziTileSourceOptions;

        if( $.isPlainObject( width ) ){
            options = width as IDziTileSourceOptions;
        }else{
            options = {
                width: width as number,
                height: height,
                tileSize: tileSize,
                tileOverlap: tileOverlap,
                tilesUrl: tilesUrl,
                fileFormat: fileFormat,
                displayRects: displayRects,
                minLevel: minLevel,
                maxLevel: maxLevel
            };
        }

        const levelRects: Record<number, DisplayRect[]> = {};
        if ( options.displayRects ) {
            for ( let i = options.displayRects.length - 1; i >= 0; i-- ) {
                const rect = options.displayRects[ i ];
                for ( let level = rect.minLevel; level <= rect.maxLevel; level++ ) {
                    if ( !levelRects[ level ] ) {
                        levelRects[ level ] = [];
                    }
                    levelRects[ level ].push( rect );
                }
            }
        }

        super( options );

        // The JS set these before calling the TileSource constructor, which a
        // derived class cannot do. That constructor copies the options to the
        // instance anyway, so the only difference is for code it runs itself
        // (a `success` option): _levelRects and the "" default of queryParams
        // are not there yet.
        this._levelRects  = levelRects;
        this.tilesUrl     = options.tilesUrl as string;
        this.fileFormat   = options.fileFormat as string;
        this.displayRects = options.displayRects as DisplayRect[];
        this.queryParams  = options.queryParams || "";
    }

    /**
     * Determine if the data and/or url imply the image service is supported by
     * this tile source.
     * @function
     * @param {Object|Array} data
     * @param {String} [url]
     */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the base signature
    override supports( data: any, url?: string ): boolean {
        let ns;
        if ( data.Image ) {
            ns = data.Image.xmlns;
        } else if ( data.documentElement) {
            if ("Image" === data.documentElement.localName || "Image" === data.documentElement.tagName) {
                ns = data.documentElement.namespaceURI;
            }
        }

        ns = (ns || '').toLowerCase();

        return (ns.indexOf('schemas.microsoft.com/deepzoom/2008') !== -1 ||
            ns.indexOf('schemas.microsoft.com/deepzoom/2009') !== -1);
    }

    /**
     *
     * @function
     * @param {Object|XMLDocument} data - the raw configuration
     * @param {String} url - the url the data was retrieved from if any.
     * @param {String} postData - HTTP POST data in k=v&k2=v2... form or null
     * @returns {Object} options - A dictionary of keyword arguments sufficient
     *      to configure this tile sources constructor.
     */
    override configure(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the base signature
        data: string | object | any[] | Document,
        url?: string,
        postData?: string
    ): ConfigureOptions {

        let options;

        if( !$.isPlainObject(data) ){

            options = configureFromXML( this, data as Document );

        }else{

            options = configureFromObject( this, data as DziDescriptor );
        }

        if (url && !options.tilesUrl) {
            options.tilesUrl = url.replace(
                    /([^/]+?)(\.(dzi|xml|js)?(\?[^/]*)?)?\/?$/, '$1_files/');

            if (url.search(/\.(dzi|xml|js)\?/) !== -1) {
                // (The JS kept the match array; tile URLs join it to the same string.)
                options.queryParams = ( url.match(/\?.*/) as RegExpMatchArray )[ 0 ];
            }else{
                options.queryParams = '';
            }
        }

        return options;
    }


    /**
     * @function
     * @param {Number} level
     * @param {Number} x
     * @param {Number} y
     */
    override getTileUrl( level: number, x: number, y: number ): string {
        return [ this.tilesUrl, level, '/', x, '_', y, '.', this.fileFormat, this.queryParams ].join( '' );
    }


    /**
     * Equality comparator
     */
    override equals( otherSource: TileSource ): boolean {
        return !!otherSource && this.tilesUrl === ( otherSource as DziTileSource ).tilesUrl;
    }


    /**
     * @function
     * @param {Number} level
     * @param {Number} x
     * @param {Number} y
     */
    override tileExists( level: number, x: number, y: number ): boolean {
        const rects = this._levelRects[ level ];
        let scale;
        let xMin;
        let yMin;
        let xMax;
        let yMax;

        if ((this.minLevel && level < this.minLevel) || (this.maxLevel && level > this.maxLevel)) {
            return false;
        }

        if ( !rects || !rects.length ) {
            return true;
        }

        for (let i = rects.length - 1; i >= 0; i-- ) {
            const rect = rects[ i ];

            if ( level < rect.minLevel || level > rect.maxLevel ) {
                continue;
            }

            scale = this.getLevelScale( level );
            xMin = rect.x * scale;
            yMin = rect.y * scale;
            xMax = xMin + rect.width * scale;
            yMax = yMin + rect.height * scale;

            xMin = Math.floor( xMin / this._tileWidth );
            yMin = Math.floor( yMin / this._tileWidth ); // DZI tiles are square, so we just use _tileWidth
            xMax = Math.ceil( xMax / this._tileWidth );
            yMax = Math.ceil( yMax / this._tileWidth );

            if ( xMin <= x && x < xMax && yMin <= y && y < yMax ) {
                return true;
            }
        }

        return false;
    }
}


/**
 * @private
 * @inner
 * @function
 */
function configureFromXML( tileSource: DziTileSource, xmlDoc: Document ): ConfigureOptions {

    if ( !xmlDoc || !xmlDoc.documentElement ) {
        throw new Error( $.getString( "Errors.Xml" ) );
    }

    const root           = xmlDoc.documentElement;
    const rootName       = root.localName || root.tagName;
    const ns             = xmlDoc.documentElement.namespaceURI;
    let configuration: DziDescriptor;
    const displayRects: NonNullable<DziDescriptor["Image"]["DisplayRect"]> = [];
    let dispRectNode;
    let rectNode;
    let sizeNode;
    let i;

    if ( rootName === "Image" ) {

        try {
            sizeNode = root.getElementsByTagName("Size" )[ 0 ];
            if (sizeNode === undefined) {
                sizeNode = root.getElementsByTagNameNS(ns, "Size" )[ 0 ];
            }

            configuration = {
                Image: {
                    xmlns:       "http://schemas.microsoft.com/deepzoom/2008",
                    Url:         root.getAttribute( "Url" ) as string,
                    Format:      root.getAttribute( "Format" ) as string,
                    DisplayRect: null,
                    Overlap:     parseInt( root.getAttribute( "Overlap" ) as string, 10 ),
                    TileSize:    parseInt( root.getAttribute( "TileSize" ) as string, 10 ),
                    Size: {
                        Height: parseInt( sizeNode.getAttribute( "Height" ) as string, 10 ),
                        Width:  parseInt( sizeNode.getAttribute( "Width" ) as string, 10 )
                    }
                }
            };

            if ( !$.imageFormatSupported( configuration.Image.Format ) ) {
                throw new Error(
                    $.getString( "Errors.ImageFormat", configuration.Image.Format.toUpperCase() )
                );
            }

            // (The JS fell back to getElementsByTagNameNS when this was
            // undefined, which a collection never is.)
            const dispRectNodes = root.getElementsByTagName("DisplayRect" );

            for ( i = 0; i < dispRectNodes.length; i++ ) {
                dispRectNode = dispRectNodes[ i ];
                rectNode     = dispRectNode.getElementsByTagName("Rect" )[ 0 ];
                if (rectNode === undefined) {
                    rectNode = dispRectNode.getElementsByTagNameNS(ns, "Rect" )[ 0 ];
                }

                displayRects.push({
                    Rect: {
                        X: parseInt( rectNode.getAttribute( "X" ) as string, 10 ),
                        Y: parseInt( rectNode.getAttribute( "Y" ) as string, 10 ),
                        Width: parseInt( rectNode.getAttribute( "Width" ) as string, 10 ),
                        Height: parseInt( rectNode.getAttribute( "Height" ) as string, 10 ),
                        MinLevel: parseInt( dispRectNode.getAttribute( "MinLevel" ) as string, 10 ),
                        MaxLevel: parseInt( dispRectNode.getAttribute( "MaxLevel" ) as string, 10 )
                    }
                });
            }

            if( displayRects.length ){
                configuration.Image.DisplayRect = displayRects;
            }

            return configureFromObject( tileSource, configuration );

        } catch ( e ) {
            throw (e instanceof Error) ?
                e :
                new Error( $.getString("Errors.Dzi") );
        }
    } else if ( rootName === "Collection" ) {
        throw new Error( $.getString( "Errors.Dzc" ) );
    } else if ( rootName === "Error" ) {
        const messageNode = root.getElementsByTagName("Message")[0];
        const message = ( messageNode.firstChild as Node ).nodeValue as string;
        throw new Error(message);
    }

    throw new Error( $.getString( "Errors.Dzi" ) );
}

/**
 * @private
 * @inner
 * @function
 */
function configureFromObject( tileSource: DziTileSource, configuration: DziDescriptor ): ConfigureOptions {
    const imageData     = configuration.Image;
    const tilesUrl      = imageData.Url;
    const fileFormat    = imageData.Format;
    const sizeData      = imageData.Size;
    const dispRectData  = imageData.DisplayRect || [];
    const width         = parseInt( String( sizeData.Width ), 10 );
    const height        = parseInt( String( sizeData.Height ), 10 );
    const tileSize      = parseInt( String( imageData.TileSize ), 10 );
    const tileOverlap   = parseInt( String( imageData.Overlap ), 10 );
    const displayRects  = [];
    let rectData;

    //TODO: need to figure out out to better handle image format compatibility
    //      which actually includes additional file formats like xml and pdf
    //      and plain text for various tilesource implementations to avoid low
    //      level errors.
    //
    //      For now, just don't perform the check.
    //
    /*if ( !imageFormatSupported( fileFormat ) ) {
        throw new Error(
            $.getString( "Errors.ImageFormat", fileFormat.toUpperCase() )
        );
    }*/

    for (let i = 0; i < dispRectData.length; i++ ) {
        rectData = dispRectData[ i ].Rect;

        displayRects.push( new $.DisplayRect(
            parseInt( String( rectData.X ), 10 ),
            parseInt( String( rectData.Y ), 10 ),
            parseInt( String( rectData.Width ), 10 ),
            parseInt( String( rectData.Height ), 10 ),
            parseInt( String( rectData.MinLevel ), 10 ),
            parseInt( String( rectData.MaxLevel ), 10 )
        ));
    }

    return $.extend(true, {
        width: width, /* width *required */
        height: height, /* height *required */
        tileSize: tileSize, /* tileSize *required */
        tileOverlap: tileOverlap, /* tileOverlap *required */
        minLevel: null, /* minLevel */
        maxLevel: null, /* maxLevel */
        tilesUrl: tilesUrl, /* tilesUrl */
        fileFormat: fileFormat, /* fileFormat */
        displayRects: displayRects /* displayRects */
    }, configuration );

}

keepEs5PrototypeShape(DziTileSource);
$.DziTileSource = DziTileSource;
