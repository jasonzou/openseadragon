/*
 * OpenSeadragon - ImageTileSource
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
import { keepEs5PrototypeShape } from "./internal/inherit";

/** Options of {@link OpenSeadragon.ImageTileSource}. */
export interface ImageTileSourceOptions extends TileSourceOptions {
    url: string;
    buildPyramid?: boolean;
    crossOriginPolicy?: string | boolean;
    ajaxWithCredentials?: string | boolean;
    /** @deprecated Ignored; use buildPyramid: false to skip the pyramid. */
    useCanvas?: boolean;
}

/** What getTilePostData returns, and downloadTileStart reads back. */
interface TilePosition {
    level: number;
    x: number;
    y: number;
}

/**
 * @class ImageTileSource
 * @classdesc The ImageTileSource allows a simple image to be loaded
 * into an OpenSeadragon Viewer.
 * There are 2 ways to open an ImageTileSource:
 * 1. viewer.open({type: 'image', url: fooUrl});
 * 2. viewer.open(new OpenSeadragon.ImageTileSource({url: fooUrl}));
 *
 * With the first syntax, the crossOriginPolicy and ajaxWithCredentials
 * options are inherited from the viewer if they are not specified directly
 * in the options object.
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.TileSource
 * @param {Object} options Options object.
 * @param {String} options.url URL of the image
 * @param {Boolean} [options.buildPyramid=true] If set to true (default), a
 * pyramid will be built internally to provide a better downsampling.
 * @param {String|Boolean} [options.crossOriginPolicy=false] Valid values are
 * 'Anonymous', 'use-credentials', and false. If false, image requests will
 * not use CORS preventing internal pyramid building for images from other
 * domains.
 * @param {String|Boolean} [options.ajaxWithCredentials=false] Whether to set
 * the withCredentials XHR flag for AJAX requests (when loading tile sources).
 */
export class ImageTileSource extends TileSource {
    /** Whether the smaller levels are built from the image (default true). */
    declare buildPyramid: boolean;
    /** The CORS mode of the image request. */
    declare crossOriginPolicy: string | boolean;
    declare ajaxWithCredentials: string | boolean;
    /** @deprecated Ignored; use buildPyramid: false to skip the pyramid. */
    declare useCanvas: boolean;
    /** The loaded image (null after a load error). */
    declare image: HTMLImageElement | null;
    /** The levels, smallest first; only the full size has a url. */
    declare levels: Array<{ url?: string; width: number; height: number }>;
    /** Image width in pixels. */
    declare width: number;
    /** Image height in pixels. */
    declare height: number;
    /** @internal Read, then deleted, by the ready handler. */
    declare tileWidth: number | undefined;
    /** @internal Read, then deleted, by the ready handler. */
    declare tileHeight: number | undefined;

    constructor( props: ImageTileSourceOptions ) {
        super($.extend({
            buildPyramid: true,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
        }, props));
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
        return !!(data.type && data.type === "image");
    }
    /**
     *
     * @function
     * @param {Object} options - the options
     * @param {String} dataUrl - the url the image was retrieved from, if any.
     * @param {String} postData - HTTP POST data in k=v&k2=v2... form or null
     * @returns {Object} options - A dictionary of keyword arguments sufficient
     *      to configure this tile sources constructor.
     */
    override configure(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the base signature
        options: string | object | any[] | Document,
        dataUrl?: string,
        postData?: string
    ): ConfigureOptions {
        return options as ConfigureOptions;
    }
    /**
     * Responsible for retrieving, and caching the
     * image metadata pertinent to this TileSources implementation.
     * @function
     * @param {String} url
     * @throws {Error}
     */
    override getImageInfo( url: string ): void {
        const image = new Image();

        if (this.crossOriginPolicy) {
            image.crossOrigin = this.crossOriginPolicy as string;
        }

        $.addEvent(image, 'load', () => {
            this.width = image.naturalWidth;
            this.height = image.naturalHeight;
            this.tileWidth = this.width;
            this.tileHeight = this.height;
            this.tileOverlap = 0;
            this.minLevel = 0;
            this.image = image;
            this.levels = this._buildLevels(image);
            this.maxLevel = this.levels.length - 1;

            // Note: this event is documented elsewhere, in TileSource
            this.raiseEvent('ready', {tileSource: this});
        });

        $.addEvent(image, 'error', () => {
            this.image = null;
            // Note: this event is documented elsewhere, in TileSource
            this.raiseEvent('open-failed', {
                message: "Error loading image at " + url,
                source: url
            });
        });

        image.src = url;
    }
    /**
     * @function
     * @param {Number} level
     */
    override getLevelScale( level: number ): number {
        let levelScale = NaN;
        if (level >= this.minLevel && level <= this.maxLevel) {
            levelScale =
                this.levels[level].width /
                this.levels[this.maxLevel].width;
        }
        return levelScale;
    }
    /**
     * @function
     * @param {Number} level
     */
    override getNumTiles( level: number ): $.Point {
        if (this.getLevelScale(level)) {
            return new $.Point(1, 1);
        }
        return new $.Point(0, 0);
    }
    /**
     * Retrieves a tile url
     * @function
     * @param {Number} level Level of the tile
     * @param {Number} x x coordinate of the tile
     * @param {Number} y y coordinate of the tile
     */
    override getTileUrl( level: number, x: number, y: number ): string {
        if (level === this.maxLevel) {
            return this.url as string; //for original image, preserve url
        }
        //make up url by positional args
        return `${this.url}?l=${level}&x=${x}&y=${y}`;
    }

    /**
     * Equality comparator
     */
    override equals( otherSource: TileSource ): boolean {
        return this.url === otherSource.url;
    }

    override getTilePostData( level: number, x: number, y: number ): { level: number; x: number; y: number } {
        return {level: level, x: x, y: y};
    }

    /**
     * Retrieves a tile context 2D
     * @deprecated
     */
    getContext2D( level: number, x: number, y: number ): CanvasRenderingContext2D {
        $.console.error('Using [TiledImage.getContext2D] (for plain images only) is deprecated. ' +
            'Use overridden downloadTileStart (https://openseadragon.github.io/examples/advanced-data-model/) instead.');
        return this._createContext2D();
    }

    override downloadTileStart( job: $.ImageJob ): void {
        const tileData = job.postData as TilePosition;
        if (tileData.level === this.maxLevel) {
            job.finish(this.image, null, "image");
            return;
        }

        if (tileData.level >= this.minLevel && tileData.level <= this.maxLevel) {
            job.finish(this._createLevelContext2D(tileData.level), null, "context2d");
            return;
        }
        // (The JS passed no request; every other caller passes null.)
        job.fail(`Invalid level ${tileData.level} for plain image source. Did you forget to set buildPyramid=true?`, null);
    }

    override downloadTileAbort( job: $.ImageJob ): void {
        //no-op
    }

    /**
     * @internal
     * Builds the different levels of the pyramid if possible
     * (i.e. if canvas API enabled and no canvas tainting issue).
     */
    _buildLevels( image: HTMLImageElement ): Array<{ url?: string; width: number; height: number }> {
        const levels: Array<{ url?: string; width: number; height: number }> = [{
            url: image.src,
            width: image.naturalWidth,
            height:  image.naturalHeight
        }];

        if (!this.buildPyramid || !$.supportsCanvas) {
            return levels;
        }

        let currentWidth = image.naturalWidth,
            currentHeight = image.naturalHeight;
        // We build smaller levels until either width or height becomes
        // 2 pixel wide.
        while (currentWidth >= 2 && currentHeight >= 2) {
            currentWidth = Math.floor(currentWidth / 2);
            currentHeight = Math.floor(currentHeight / 2);

            levels.push({
                width: currentWidth,
                height: currentHeight,
            });
        }
        return levels.reverse();
    }

    /**
     * @internal
     * Downscales the image one level at a time, so each level is drawn from
     * the one above it. Drawing straight from the full image to a small level
     * skips most source pixels and aliases.
     */
    _createLevelContext2D( level: number ): CanvasRenderingContext2D | null {
        let source: HTMLImageElement | HTMLCanvasElement = this.image as HTMLImageElement;
        let context = null;
        for (let i = this.maxLevel - 1; i >= level; i--) {
            const levelData = this.levels[i];
            context = this._createContext2D(source, levelData.width, levelData.height);
            source = context.canvas;
        }
        return context;
    }

    /** @internal */
    _createContext2D( data?: HTMLImageElement | HTMLCanvasElement, w?: number, h?: number ): CanvasRenderingContext2D {
        const canvas = document.createElement("canvas"),
            context = canvas.getContext("2d") as CanvasRenderingContext2D;


        canvas.width = w as number;
        canvas.height = h as number;
        // (Throws without data, as getContext2D has always called it.)
        context.drawImage(data as CanvasImageSource, 0, 0, w as number, h as number);
        return context;
    }
}

keepEs5PrototypeShape(ImageTileSource);
$.ImageTileSource = ImageTileSource;
