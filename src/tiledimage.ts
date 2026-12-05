/*
 * OpenSeadragon - TiledImage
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

import $ from "./openseadragon";
import { EventSource } from "./eventsource";
import { keepAccessorsEnumerable, keepEs5PrototypeShape } from "./internal/inherit";

/** A '3d' dictionary [level][x][y] → Boolean: which tiles provide coverage. */
type Coverage = Record<number, Record<number, Record<number, boolean>>>;

/** The best tiles to load, best first; null before the first candidate. */
type TileCandidates = ($.Tile | null)[] | null;

/** Parameters of {@link forEachVisibleTile}. */
interface VisibleTilesParams {
    area: $.Rect;
    topLeftTile: { x: number; y: number };
    bottomRightTile: { x: number; y: number };
    numTiles: { x: number; y: number };
    flip: boolean;
    wrapHorizontal: boolean;
    tileBounds: (x: number, y: number) => $.Rect;
}

/**
 * Ready-to-draw state of a tile (see {@link OpenSeadragon.TiledImage#getTilesToDraw}).
 */
export interface DrawTileInfo {
    currentTime: number;
    level: number;
    levelOpacity: number;
    tile: $.Tile;
}

/** Options of a {@link OpenSeadragon.TiledImage}; every option is copied onto the image. */
export interface TiledImageInitOptions {
    source: $.TileSource;
    viewer: $.Viewer;
    tileCache: $.TileCache;
    drawer: $.DrawerBase;
    imageLoader: $.ImageLoader;
    /** The viewport of the viewer (the Viewer passes it). */
    viewport?: $.Viewport;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    fitBounds?: $.Rect;
    fitBoundsPlacement?: $.Placement;
    clip?: $.Rect;
    degrees?: number;
    flipped?: boolean;
    springStiffness?: number;
    animationTime?: number;
    minZoomImageRatio?: number;
    wrapHorizontal?: boolean;
    wrapVertical?: boolean;
    immediateRender?: boolean;
    loadDestinationTilesOnAnimation?: boolean;
    blendTime?: number;
    alwaysBlend?: boolean;
    minPixelRatio?: number;
    discardLevelsBelowDownsampleRatio?: number;
    maxTilesPerFrame?: number;
    smoothTileEdgesMinZoom?: number;
    iOSDevice?: boolean;
    opacity?: number;
    preload?: boolean;
    compositeOperation?: string | null;
    debugMode?: boolean;
    placeholderFillStyle?: string | CanvasGradient | CanvasPattern | ((
        tiledImage: TiledImage,
        context: CanvasRenderingContext2D,
    ) => string | CanvasGradient | CanvasPattern) | null;
    subPixelRoundingForTransparency?: number | { [key: string]: number };
    crossOriginPolicy?: string | boolean;
    ajaxWithCredentials?: boolean;
    loadTilesWithAjax?: boolean;
    ajaxHeaders?: object | null;
    callTileLoadedWithCachedData?: boolean;
    originalDataType?: string | string[];
    rawPixelsWindow?: $.RawPixelsWindow | null;
}

/**
 * Object that keeps ready-to-draw tile state information. These properties might differ in time
 * dynamically, e.g. when blending/animating.
 * TODO: info.level is probably info.tile.level - remove?
 * @typedef {Object} OpenSeadragon.TiledImage.DrawTileInfo
 * @property {Number} level
 * @property {Number} levelOpacity
 * @property {Number} currentTime
 * @property {OpenSeadragon.Tile} tile
 */

/**
 * Issues enum that records issues for the target image
 * @typedef {('webgl')} OpenSeadragon.TiledImage.Issue
 */

/**
 * You shouldn't have to create a TiledImage instance directly; get it asynchronously by
 * using {@link OpenSeadragon.Viewer#open} or {@link OpenSeadragon.Viewer#addTiledImage} instead.
 * @class TiledImage
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.EventSource
 * @classdesc Handles rendering of tiles for an {@link OpenSeadragon.Viewer}.
 * A new instance is created for each TileSource opened.
 * @param {Object} options - Configuration for this TiledImage.
 * @param {OpenSeadragon.TileSource} options.source - The TileSource that defines this TiledImage.
 * @param {OpenSeadragon.Viewer} options.viewer - The Viewer that owns this TiledImage.
 * @param {OpenSeadragon.TileCache} options.tileCache - The TileCache for this TiledImage to use.
 * @param {OpenSeadragon.Drawer} options.drawer - The Drawer for this TiledImage to draw onto.
 * @param {OpenSeadragon.ImageLoader} options.imageLoader - The ImageLoader for this TiledImage to use.
 * @param {Number} [options.x=0] - Left position, in viewport coordinates.
 * @param {Number} [options.y=0] - Top position, in viewport coordinates.
 * @param {Number} [options.width=1] - Width, in viewport coordinates.
 * @param {Number} [options.height] - Height, in viewport coordinates.
 * @param {OpenSeadragon.Rect} [options.fitBounds] The bounds in viewport coordinates
 * to fit the image into. If specified, x, y, width and height get ignored.
 * @param {OpenSeadragon.Placement} [options.fitBoundsPlacement=OpenSeadragon.Placement.CENTER]
 * How to anchor the image in the bounds if options.fitBounds is set.
 * @param {OpenSeadragon.Rect} [options.clip] - An area, in image pixels, to clip to
 * (portions of the image outside of this area will not be visible). Only works on
 * browsers that support the HTML5 canvas.
 * @param {Number} [options.springStiffness] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.animationTime] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.minZoomImageRatio] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.wrapHorizontal] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.wrapVertical] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.immediateRender] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.blendTime] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.alwaysBlend] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.minPixelRatio] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.discardLevelsBelowDownsampleRatio] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.smoothTileEdgesMinZoom] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.iOSDevice] - See {@link OpenSeadragon.Options}.
 * @param {Number} [options.opacity=1] - Set to draw at proportional opacity. If zero, images will not draw.
 * @param {Boolean} [options.preload=false] - Set true to load even when the image is hidden by zero opacity.
 * @param {String} [options.compositeOperation] - How the image is composited onto other images;
 * see compositeOperation in {@link OpenSeadragon.Options} for possible values.
 * @param {Boolean} [options.debugMode] - See {@link OpenSeadragon.Options}.
 * @param {String|CanvasGradient|CanvasPattern|Function} [options.placeholderFillStyle] - See {@link OpenSeadragon.Options}.
 * @param {String|Boolean} [options.crossOriginPolicy] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.ajaxWithCredentials] - See {@link OpenSeadragon.Options}.
 * @param {Boolean} [options.loadTilesWithAjax]
 *      Whether to load tile data using AJAX requests.
 *      Defaults to the setting in {@link OpenSeadragon.Options}.
 * @param {Object} [options.ajaxHeaders={}]
 *      A set of headers to include when making tile AJAX requests.
 * @param {OpenSeadragon.RawPixelsWindow} [options.rawPixelsWindow=null]
 *      The window of high-bit-depth (TIFF) tiles, see {@link OpenSeadragon.TiledImage#setRawPixelsWindow}.
 * @param {string|string[]} [options.originalDataType=undefined]
 *      A default format to convert tiles to at the beginning. The format is the base tile format,
 *      and this can optimize rendering or processing logics, for example, in case a plugin always requires a certain
 *      format to convert to.
 */
export class TiledImage extends EventSource<$.TiledImageEventMap> {
    /** The {@link OpenSeadragon.TileSource} that defines this TiledImage. */
    declare source: $.TileSource;
    /** The Viewer that owns this TiledImage. */
    declare viewer: $.Viewer;

    /** @internal */
    declare viewport: $.Viewport;
    /** Whether the constructor has finished (the accessors act only then). @internal */
    declare _initialized: boolean;
    /** Where an asynchronously loaded item was wanted in the world. @internal */
    declare _optimalWorldIndex: number | undefined;
    /** The tile cache of the owning viewer. @internal */
    declare _tileCache: $.TileCache;
    /** @internal */
    declare _drawer: $.DrawerBase;
    /** @internal */
    declare _imageLoader: $.ImageLoader;
    /** Image-space clip rectangle; unset or null for none. @internal */
    declare _clip: $.Rect | null | undefined;
    /** Ratio of zoomable image height to width. @internal */
    declare normHeight: number;
    /** Ratio of image width to height. @internal */
    declare contentAspectX: number;
    /** A '3d' dictionary [level][x][y] → Tile. @internal */
    declare tilesMatrix: Record<string, Record<string, Record<string, $.Tile>>>;
    /** Which areas have been drawn. @internal */
    declare coverage: Coverage;
    /** Which areas are loaded or are being loaded or blended. @internal */
    declare loadingCoverage: Coverage;
    /** Last time for which the tiledImage was reset. @internal */
    declare lastResetTime: number;
    /** @internal */
    declare _needsDraw: boolean;
    /** @internal */
    declare _needsUpdate: boolean;
    /**
     * True when the item is hidden or outside the viewport and should not keep
     * the render loop alive via setDrawn()'s empty-_lastDrawn keep-alive.
     * @internal
     */
    declare _viewportCulled: boolean;
    /** Were the tiles wiped (reset()) since the last update? @internal */
    declare _tilesInvalidated: boolean;
    /** Could the set of wanted tiles have changed in the last update? @internal */
    declare _tileSelectionChanged: boolean;
    /** Whether an opaque tile has been seen. @internal */
    declare _hasOpaqueTile: boolean | null;
    /** The number of pending tile requests. @internal */
    declare _tilesLoading: number;
    /** Whether unused tile data is kept as zombie caches. @internal */
    declare _zombieCache: boolean;
    /** The tiles to draw, per level: one tile or a list. @internal */
    declare _tilesToDraw: (DrawTileInfo | DrawTileInfo[] | undefined)[];
    /** The tiles drawn last. @internal */
    declare _lastDrawn: DrawTileInfo[];
    /** Arrays reused across frames, by key. @internal */
    declare _arrayCacheMap: Record<string, unknown[]>;
    /** @internal */
    declare _isBlending: boolean;
    /** @internal */
    declare _wasBlending: boolean;
    /** Issues by type (see setIssue). @internal */
    declare _issues: Record<string, string>;
    /** @internal */
    declare springStiffness: number;
    /** @internal */
    declare animationTime: number;
    /** @internal */
    declare minZoomImageRatio: number;
    /** @internal */
    declare immediateRender: boolean;
    /** @internal */
    declare loadDestinationTilesOnAnimation: boolean;
    /** @internal */
    declare blendTime: number;
    /** @internal */
    declare alwaysBlend: boolean;
    /** @internal */
    declare minPixelRatio: number;
    /** @internal */
    declare discardLevelsBelowDownsampleRatio: number;
    /** Zoom above which tile edges are smoothed. @internal */
    declare smoothTileEdgesMinZoom: number;
    /** Whether the host is an iOS device (edge smoothing is disabled there). @internal */
    declare iOSDevice: boolean;
    /** @internal */
    declare ajaxWithCredentials: boolean;
    /** @internal */
    declare loadTilesWithAjax: boolean;
    /** The headers tiles are loaded with: the viewer's merged with this image's. @internal */
    declare ajaxHeaders: Record<string, string>;
    /** This image's own headers (setAjaxHeaders). @internal */
    declare _ownAjaxHeaders: Record<string, string>;
    /** Fill style drawn while no tile is available; a function receives (tiledImage, context). @internal */
    declare placeholderFillStyle: TiledImageInitOptions["placeholderFillStyle"];
    /** Sub-pixel rounding rule for transparent tiles: a rule value, or per-browser rules. @internal */
    declare subPixelRoundingForTransparency: number | { [key: string]: number };
    /** @internal */
    declare maxTilesPerFrame: number;
    /** @internal */
    declare _currentMaxTilesPerFrame: number;
    /** @internal */
    declare originalDataType: string | string[] | undefined;
    /**
     * The window of high-bit-depth (TIFF) tiles: the sample values spread
     * over 0..255 (see {@link OpenSeadragon.ImageOps.windowLevel}); null for
     * the full range of the bit depth. Change it with
     * {@link OpenSeadragon.TiledImage#setRawPixelsWindow}.
     */
    declare rawPixelsWindow: $.RawPixelsWindow | null;
    /** @internal */
    declare callTileLoadedWithCachedData: boolean | undefined;
    /** @internal */
    declare _preload: boolean;
    /** @internal */
    declare _fullyLoaded: boolean;
    /** @internal */
    declare _xSpring: $.Spring;
    /** @internal */
    declare _ySpring: $.Spring;
    /** @internal */
    declare _scaleSpring: $.Spring;
    /** @internal */
    declare _degreesSpring: $.Spring;
    /** The level which covers the whole image while being cheap to load. @internal */
    declare savedCutOffLevel: number;
    /** @internal */
    declare _crossOriginPolicy: string | boolean;
    /** @internal */
    declare _flipped: boolean;
    /** @internal */
    declare _wrapHorizontal: boolean;
    /** @internal */
    declare _wrapVertical: boolean;
    /** @internal */
    declare _debugMode: boolean;
    /** @internal */
    declare _opacity: number;
    /** @internal */
    declare _compositeOperation: string | null;
    /** @internal */
    declare _worldWidthTarget: number;
    /** @internal */
    declare _worldHeightTarget: number;
    /** @internal */
    declare _worldWidthCurrent: number;
    /** @internal */
    declare _worldHeightCurrent: number;
    /** Cropping polygons in image coordinates, or null. @internal */
    declare _croppingPolygons: { x: number; y: number }[][] | null;

    constructor( options: TiledImageInitOptions ) {
        $.console.assert( options.tileCache, "[TiledImage] options.tileCache is required" );
        $.console.assert( options.drawer, "[TiledImage] options.drawer is required" );
        $.console.assert( options.viewer, "[TiledImage] options.viewer is required" );
        $.console.assert( options.imageLoader, "[TiledImage] options.imageLoader is required" );
        $.console.assert( options.source, "[TiledImage] options.source is required" );
        $.console.assert(!options.clip || options.clip instanceof $.Rect,
            "[TiledImage] options.clip must be an OpenSeadragon.Rect if present");

        super();
        this._initialized = false;
        // Asynchronously loaded items remember where users wanted them
        this._optimalWorldIndex = undefined;

        this._tileCache = options.tileCache;
        delete (options as Partial<TiledImageInitOptions>).tileCache;

        this._drawer = options.drawer;
        delete (options as Partial<TiledImageInitOptions>).drawer;

        this._imageLoader = options.imageLoader;
        delete (options as Partial<TiledImageInitOptions>).imageLoader;

        if (options.clip instanceof $.Rect) {
            this._clip = options.clip.clone();
        }

        delete options.clip;

        const x = options.x || 0;
        delete options.x;
        const y = options.y || 0;
        delete options.y;

        // Ratio of zoomable image height to width.
        this.normHeight = options.source.dimensions.y / options.source.dimensions.x;
        this.contentAspectX = options.source.dimensions.x / options.source.dimensions.y;

        let scale = 1;
        if ( options.width ) {
            scale = options.width;
            delete options.width;

            if ( options.height ) {
                $.console.error( "specifying both width and height to a tiledImage is not supported" );
                delete options.height;
            }
        } else if ( options.height ) {
            scale = options.height / this.normHeight;
            delete options.height;
        }

        const fitBounds = options.fitBounds;
        delete options.fitBounds;
        const fitBoundsPlacement = options.fitBoundsPlacement || $.Placement.CENTER;
        delete options.fitBoundsPlacement;

        const degrees = options.degrees || 0;
        delete options.degrees;

        const ajaxHeaders = options.ajaxHeaders;
        delete options.ajaxHeaders;

        if (options.source.discardLevelsBelowDownsampleRatio) {
            options.discardLevelsBelowDownsampleRatio = options.source.discardLevelsBelowDownsampleRatio;
        }

        if (!Number.isFinite(options.discardLevelsBelowDownsampleRatio) ||
            (options.discardLevelsBelowDownsampleRatio as number) < 1) {
            $.console.warn("discardLevelsBelowDownsampleRatio must be a positive number, defaulting to ",
                $.DEFAULT_SETTINGS.discardLevelsBelowDownsampleRatio);
            delete options.discardLevelsBelowDownsampleRatio;
        }

        // Setter ensures lowercase
        this.crossOriginPolicy = options.crossOriginPolicy as string | boolean;
        delete options.crossOriginPolicy;

        $.extend( true, this, {

            //internal state properties
            viewer:         null,
            tilesMatrix:    {},    // A '3d' dictionary [level][x][y] --> Tile.
            coverage:       {},    // A '3d' dictionary [level][x][y] --> Boolean; shows what areas have been drawn.
            loadingCoverage: {},   // A '3d' dictionary [level][x][y] --> Boolean; shows what areas are loaded or are being loaded/blended.
            lastResetTime:  0,     // Last time for which the tiledImage was reset.
            _needsDraw:     true,  // Does the tiledImage need to be drawn again?
            _needsUpdate:   true,  // Does the tiledImage need to update the viewport again?
            _viewportCulled: false, // Outside viewport / hidden: skip draw keep-alive
            _tilesInvalidated: false, // Were the tiles wiped (reset()) since the last update?
            _tileSelectionChanged: true, // Could the set of wanted tiles have changed in the last update?
            _hasOpaqueTile: false,  // Do we have even one fully opaque tile?
            _tilesLoading:  0,     // The number of pending tile requests.
            _zombieCache:   false, // Allow cache to stay in memory upon deletion.
            _tilesToDraw:   [],    // info about the tiles currently in the viewport, two deep: array[level][tile]
            _lastDrawn:     [],    // array of tiles that were last fetched by the drawer
            _arrayCacheMap: [],    // array cache to avoid constant re-creation and GC overload
            _isBlending:    false, // Are any tiles still being blended?
            _wasBlending:   false, // Were any tiles blending before the last draw?
            _issues:        {},    // An issue flag map - image was marked as problematic by some entity (usually a drawer)?
            //configurable settings
            springStiffness:                   $.DEFAULT_SETTINGS.springStiffness,
            animationTime:                     $.DEFAULT_SETTINGS.animationTime,
            minZoomImageRatio:                 $.DEFAULT_SETTINGS.minZoomImageRatio,
            wrapHorizontal:                    $.DEFAULT_SETTINGS.wrapHorizontal,
            wrapVertical:                      $.DEFAULT_SETTINGS.wrapVertical,
            immediateRender:                   $.DEFAULT_SETTINGS.immediateRender,
            loadDestinationTilesOnAnimation:   $.DEFAULT_SETTINGS.loadDestinationTilesOnAnimation,
            blendTime:                         $.DEFAULT_SETTINGS.blendTime,
            alwaysBlend:                       $.DEFAULT_SETTINGS.alwaysBlend,
            minPixelRatio:                     $.DEFAULT_SETTINGS.minPixelRatio,
            discardLevelsBelowDownsampleRatio: $.DEFAULT_SETTINGS.discardLevelsBelowDownsampleRatio,
            smoothTileEdgesMinZoom:            $.DEFAULT_SETTINGS.smoothTileEdgesMinZoom,
            iOSDevice:                         $.DEFAULT_SETTINGS.iOSDevice,
            debugMode:                         $.DEFAULT_SETTINGS.debugMode,
            ajaxWithCredentials:               $.DEFAULT_SETTINGS.ajaxWithCredentials,
            placeholderFillStyle:              $.DEFAULT_SETTINGS.placeholderFillStyle,
            opacity:                           $.DEFAULT_SETTINGS.opacity,
            preload:                           $.DEFAULT_SETTINGS.preload,
            compositeOperation:                $.DEFAULT_SETTINGS.compositeOperation,
            subPixelRoundingForTransparency:   $.DEFAULT_SETTINGS.subPixelRoundingForTransparency,
            maxTilesPerFrame:                  $.DEFAULT_SETTINGS.maxTilesPerFrame,
            originalDataType:                  undefined,
            rawPixelsWindow:                   $.DEFAULT_SETTINGS.rawPixelsWindow,
            _currentMaxTilesPerFrame:          (options.maxTilesPerFrame || $.DEFAULT_SETTINGS.maxTilesPerFrame as number) * 10
        }, options );

        // preload was copied with the other options; it lives in _preload.
        this._preload = (this as unknown as { preload: boolean }).preload;
        delete (this as unknown as { preload?: boolean }).preload;

        this._fullyLoaded = false;

        this._xSpring = new $.Spring({
            initial: x,
            springStiffness: this.springStiffness,
            animationTime: this.animationTime
        });

        this._ySpring = new $.Spring({
            initial: y,
            springStiffness: this.springStiffness,
            animationTime: this.animationTime
        });

        this._scaleSpring = new $.Spring({
            initial: scale,
            springStiffness: this.springStiffness,
            animationTime: this.animationTime
        });

        this._degreesSpring = new $.Spring({
            initial: degrees,
            springStiffness: this.springStiffness,
            animationTime: this.animationTime
        });

        /**
         * Cached cutoff level which should not change. It is THE level
         * which covers the whole image while being cheap to load.
         * @type {Number|*}
         */
        this.savedCutOffLevel = this.source.getClosestLevel();

        this._updateForScale();

        if (fitBounds) {
            this.fitBounds(fitBounds, fitBoundsPlacement, true);
        }

        this._ownAjaxHeaders = {};
        this.setAjaxHeaders(ajaxHeaders, false);
        this._initialized = true;
        // this.invalidatedAt = 0;
    }

    /**
     * @returns {Boolean} Whether the TiledImage needs to be drawn.
     */
    needsDraw(): boolean {
        return this._needsDraw;
    }

    /**
     * Mark the tiled image as needing to be (re)drawn
     */
    redraw(): void {
        this._needsDraw = true;
    }

    /**
     * @returns {Boolean} Whether all tiles necessary for this TiledImage to draw at the current view have been loaded.
     */
    getFullyLoaded(): boolean {
        return this._fullyLoaded;
    }

    /**
     * Executes the provided callback when the TiledImage is fully loaded. If already loaded,
     * schedules the callback asynchronously. Otherwise, attaches a one-time event listener
     * for the 'fully-loaded-change' event.
     * @param {Function} callback - Function to execute when loading completes
     */
    whenFullyLoaded(callback: () => void): void {
        if (this.getFullyLoaded()) {
            setTimeout(callback, 1); // Asynchronous execution
        } else {
            this.addOnceHandler('fully-loaded-change', function() {
                callback(); // Maintain context
            });
        }
    }

    /** @internal */
    _setFullyLoaded(flag: boolean): void {
        if (flag === this._fullyLoaded) {
            return;
        }

        this._fullyLoaded = flag;

        if (!flag) {
            // We have just discovered that tiles are missing for the current view - typically right after a
            // pan or zoom. Boost the per-frame download allowance so the first frames dispatch a burst instead
            // of trickling one batch per frame; _updateLevelsForViewport decays it back down.
            this._boostTileLoadingRate();
        }

        /**
         * Fired when the TiledImage's "fully loaded" flag (whether all tiles necessary for this TiledImage
         * to draw at the current view have been loaded) changes.
         *
         * @event fully-loaded-change
         * @memberof OpenSeadragon.TiledImage
         * @type {object}
         * @property {Boolean} fullyLoaded - The new "fully loaded" value.
         * @property {OpenSeadragon.TiledImage} eventSource - A reference to the TiledImage which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent('fully-loaded-change', {
            fullyLoaded: this._fullyLoaded
        });
    }

    /**
     * Forces the system consider all tiles in this tiled image
     * as outdated, and fire tile update event on relevant tiles
     * Detailed description is available within the 'tile-invalidated'
     * event.
     * @param {Boolean} [restoreTiles=true] if true, tile processing starts from the tile original data
     * @param {boolean} [viewportOnly=false] optionally invalidate only viewport-visible tiles if true
     * @param {number} [tStamp=OpenSeadragon.now()] optionally provide tStamp of the update event
     * @return {OpenSeadragon.Promise}
     */
    requestInvalidate(restoreTiles = true, viewportOnly = false, tStamp: number = $.now()): Promise<void> {
        const tiles = viewportOnly ? this._lastDrawn.map(x => x.tile) : this._tileCache.getLoadedTilesFor(this);
        return this.viewer.world.requestTileInvalidateEvent(tiles, tStamp, restoreTiles);
    }

    /**
     * Sets the window of high-bit-depth (TIFF) tiles and loads the tiles
     * again with it. They are reloaded rather than converted again because
     * the drawer converts a tile's data in place, so its samples are gone
     * once it is drawn; the browser's cache usually serves the downloads.
     * @param {?OpenSeadragon.RawPixelsWindow} window the sample values to
     *   spread over 0..255; null for the full range of the bit depth
     */
    setRawPixelsWindow(window: $.RawPixelsWindow | null): void {
        this.rawPixelsWindow = window;
        this.reset();
    }

    /**
     * Clears all tiles and triggers an update on the next call to
     * {@link OpenSeadragon.TiledImage#update}.
     */
    reset(): void {
        this._tileCache.clearTilesFor(this);
        this._boostTileLoadingRate();
        this.lastResetTime = $.now();
        this._needsDraw = true;
        this._fullyLoaded = false;
        this._tilesInvalidated = true;
    }

    /**
     * @internal
     * Temporarily raise the number of tile downloads started per frame, so that a view which just became
     * incomplete refills quickly instead of at the steady-state rate. Decays back to maxTilesPerFrame in
     * _updateLevelsForViewport(), one halving per frame.
     * @private
     */
    _boostTileLoadingRate(): void {
        this._currentMaxTilesPerFrame = this.maxTilesPerFrame * 10;
    }

    /**
     * Updates the TiledImage's bounds, animating if needed. Based on the new
     * bounds, updates the levels and tiles to be drawn into the viewport.
     * @param viewportChanged Whether the viewport changed meaning tiles need to be updated.
     * @returns {Boolean} Whether the TiledImage needs to be drawn.
     */
    update(viewportChanged: boolean): boolean {
        // Fast path for collections: when this item's springs are at rest and it
        // cannot contribute tiles (hidden or axis-aligned outside the viewport),
        // skip Date.now springs and level bookkeeping. W3 profiling showed
        // world.update cost scales with item count, not with visible tiles.
        if (!this._needsUpdate && !this._tilesInvalidated &&
                this._xSpring.isAtTargetValue() &&
                this._ySpring.isAtTargetValue() &&
                this._scaleSpring.isAtTargetValue() &&
                this._degreesSpring.isAtTargetValue() &&
                this._canSkipLevelUpdate()) {
            this._viewportCulled = true;
            this._tileSelectionChanged = this._clearDrawStateIfNeeded(viewportChanged);
            this._tilesInvalidated = false;
            this._needsUpdate = false;
            if (!this._fullyLoaded) {
                this._setFullyLoaded(true);
            }
            return false;
        }

        const xUpdated = this._xSpring.update();
        const yUpdated = this._ySpring.update();
        const scaleUpdated = this._scaleSpring.update();
        const degreesUpdated = this._degreesSpring.update();

        const updated = (xUpdated || yUpdated || scaleUpdated || degreesUpdated || this._needsUpdate);

        if (updated || viewportChanged || !this._fullyLoaded){
            const fullyLoadedFlag = this._updateLevelsForViewport();
            this._setFullyLoaded(fullyLoadedFlag);
        }

        // Queued jobs go stale when the wanted tile set moves. That happens when the view or the item's own
        // transform changed, but also when the cache was wiped (reset()) with nothing animating.
        this._tileSelectionChanged = updated || viewportChanged || this._tilesInvalidated;
        this._tilesInvalidated = false;
        this._needsUpdate = false;

        if (updated) {
            this._updateForScale();
            this._raiseBoundsChange();
            this._needsDraw = true;
            return true;
        }

        return false;
    }

    /**
     * Whether level/tile selection can be skipped this frame: hidden without
     * preload, or (when unrotated and non-wrapping) outside the viewport AABB.
     * A viewport pan that brings the item into view fails the AABB test and
     * falls through to the full update path.
     * @internal
     */
    _canSkipLevelUpdate(): boolean {
        if (this._opacity === 0 && !this._preload) {
            return true;
        }
        return !this.wrapHorizontal && !this.wrapVertical &&
            this._isAxisAlignedOutsideViewport();
    }

    /**
     * Axis-aligned box test against the margin-expanded viewport. Returns false
     * (do not cull) when the image or viewport is rotated, so behaviour stays
     * correct; collections are almost always unrotated.
     * @internal
     */
    _isAxisAlignedOutsideViewport(): boolean {
        if ((this.getRotation(true) % 360) !== 0) {
            return false;
        }
        if ((this.viewport.getRotation(true) % 360) !== 0) {
            return false;
        }
        const view = this.viewport.getBoundsNoRotateWithMargins(true);
        const x = this._xSpring.current.value;
        const y = this._ySpring.current.value;
        const w = this._worldWidthCurrent;
        const h = this._worldHeightCurrent;
        return (x + w <= view.x) || (view.x + view.width <= x) ||
            (y + h <= view.y) || (view.y + view.height <= y);
    }

    /**
     * Drops stale draw flags when an item is culled. Returns whether tile
     * selection changed (so the loader can drop jobs for tiles no longer wanted).
     * @internal
     */
    _clearDrawStateIfNeeded(viewportChanged: boolean): boolean {
        let changed = false;
        if (this._lastDrawn.length) {
            for (const tileInfo of this._lastDrawn) {
                tileInfo.tile.beingDrawn = false;
            }
            this._lastDrawn.length = 0;
            changed = true;
        }
        if (this._tilesToDraw.length) {
            this._tilesToDraw.length = 0;
            changed = true;
        }
        // One more world draw so the canvas clear erases tiles that were on
        // screen; after that, setDrawn() sees _viewportCulled and stops.
        this._needsDraw = changed;
        // A viewport move that leaves us culled still invalidates queued jobs
        // that were selected for the previous view.
        return changed || viewportChanged;
    }

    /**
     * Whether the drawers should spend work on this item this frame. Culled or
     * fully transparent items are skipped before getTilesToDraw().
     * @internal
     */
    hasContentToDraw(): boolean {
        if (this._opacity === 0 || this._viewportCulled) {
            return false;
        }
        if (this.placeholderFillStyle && this._hasOpaqueTile === false) {
            return true;
        }
        return this._tilesToDraw.length > 0 || this._lastDrawn.length > 0;
    }

    /**
     * Mark this TiledImage as having been drawn, so that it will only be drawn
     * again if something changes about the image. If the image is still blending,
     * this will have no effect.
     * @returns {Boolean} whether the item still needs to be drawn due to blending
     */
    setDrawn(): boolean {
        // Off-screen / hidden items must not keep the loop alive just because
        // they have never produced tiles for the current view.
        if (this._viewportCulled) {
            this._needsDraw = false;
            return false;
        }
        this._needsDraw = this._isBlending || this._wasBlending ||
            (this.opacity > 0 && this._lastDrawn.length < 1);
        return this._needsDraw;
    }

    /**
     * @internal
     * @private
     */
    get crossOriginPolicy(): string | boolean {
        return this._crossOriginPolicy;
    }

    /**
     * @internal
     * @private
     */
    set crossOriginPolicy(crossOriginPolicy: string | boolean) {
        if (typeof crossOriginPolicy === 'string') {
            this._crossOriginPolicy = crossOriginPolicy.toLowerCase();
        } else {
            this._crossOriginPolicy = $.DEFAULT_SETTINGS.crossOriginPolicy as string | boolean;
        }
    }

    /**
     * @internal
     * Set the internal issue flag for this TiledImage. Lazy loaded - not
     * checked each time a Tile is loaded, but can be set if a consumer of the
     * tiles (e.g. a Drawer) discovers a Tile to have certain data issue so that further
     * checks are not needed and alternative rendering strategies can be used.
     * @param {OpenSeadragon.TiledImage.Issue} issueType
     * @param {string} description
     * @param {Error|any} error
     * @private
     */
    setIssue(issueType: string, description: string | undefined = undefined, error: unknown = undefined): void {
        const errorText = error ? ((error as Error).message || error) : '';
        this._issues[issueType] = (description || `TiledImage is ${issueType}}`) + errorText;
        $.console.warn(this._issues[issueType], error);
    }

    /**
     * @param {OpenSeadragon.TiledImage.Issue} issueType
     * @returns {string} issue details or undefined if the issue does not apply
     */
    getIssue(issueType: string): string | undefined {
        return this._issues[issueType];
    }

    /**
     * @param {OpenSeadragon.TiledImage.Issue} issueType
     * @returns {Boolean} whether the TiledImage has been marked with a given issue
     */
    hasIssue(issueType: string): boolean {
        return !!this.getIssue(issueType);
    }

    /**
     * Destroy the TiledImage (unload current loaded tiles).
     */
    destroy(): void {
        this.reset();
        this.source.destroy(this.viewer);
    }

    /**
     * Get this TiledImage's bounds in viewport coordinates.
     * @param {Boolean} [current=false] - Pass true for the current location;
     * false for target location.
     * @returns {OpenSeadragon.Rect} This TiledImage's bounds in viewport coordinates.
     */
    getBounds(current?: boolean): $.Rect {
        return this.getBoundsNoRotate(current)
            .rotate(this.getRotation(current), this._getRotationPoint(current));
    }

    /**
     * Get this TiledImage's bounds in viewport coordinates without taking
     * rotation into account.
     * @param {Boolean} [current=false] - Pass true for the current location;
     * false for target location.
     * @returns {OpenSeadragon.Rect} This TiledImage's bounds in viewport coordinates.
     */
    getBoundsNoRotate(current?: boolean): $.Rect {
        return current ?
            new $.Rect(
                this._xSpring.current.value,
                this._ySpring.current.value,
                this._worldWidthCurrent,
                this._worldHeightCurrent) :
            new $.Rect(
                this._xSpring.target.value,
                this._ySpring.target.value,
                this._worldWidthTarget,
                this._worldHeightTarget);
    }

    /** @deprecated Use {@link OpenSeadragon.TiledImage#getBounds}. */
    getWorldBounds(): $.Rect {
        $.console.error('[TiledImage.getWorldBounds] is deprecated; use TiledImage.getBounds instead');
        return this.getBounds();
    }

    /**
     * Get the bounds of the displayed part of the tiled image.
     * @param {Boolean} [current=false] Pass true for the current location,
     * false for the target location.
     * @returns {$.Rect} The clipped bounds in viewport coordinates.
     */
    getClippedBounds(current?: boolean): $.Rect {
        let bounds = this.getBoundsNoRotate(current);
        if (this._clip) {
            const worldWidth = current ?
                this._worldWidthCurrent : this._worldWidthTarget;
            const ratio = worldWidth / this.source.dimensions.x;
            const clip = this._clip.times(ratio);
            bounds = new $.Rect(
                bounds.x + clip.x,
                bounds.y + clip.y,
                clip.width,
                clip.height);
        }
        return bounds.rotate(this.getRotation(current), this._getRotationPoint(current));
    }

    /**
     * @function
     * @param {Number} level
     * @param {Number} x
     * @param {Number} y
     * @returns {OpenSeadragon.Rect} Where this tile fits (in normalized coordinates).
     */
    getTileBounds( level: number, x: number, y: number ): $.Rect {
        const numTiles = this.source.getNumTiles(level);
        const xMod    = ( numTiles.x + ( x % numTiles.x ) ) % numTiles.x;
        const yMod    = ( numTiles.y + ( y % numTiles.y ) ) % numTiles.y;
        const bounds = this.source.getTileBounds(level, xMod, yMod);
        if (this.getFlip()) {
            bounds.x = Math.max(0, 1 - bounds.x - bounds.width);
        }
        bounds.x += (x - xMod) / numTiles.x;
        bounds.y += (this._worldHeightCurrent / this._worldWidthCurrent) * ((y - yMod) / numTiles.y);
        return bounds;
    }

    /**
     * @returns {OpenSeadragon.Point} This TiledImage's content size, in original pixels.
     */
    getContentSize(): $.Point {
        return new $.Point(this.source.dimensions.x, this.source.dimensions.y);
    }

    /**
     * @returns {OpenSeadragon.Point} The TiledImage's content size, in window coordinates.
     */
    getSizeInWindowCoordinates(): $.Point {
        const topLeft = this.imageToWindowCoordinates(new $.Point(0, 0));
        const bottomRight = this.imageToWindowCoordinates(this.getContentSize());
        return new $.Point(bottomRight.x - topLeft.x, bottomRight.y - topLeft.y);
    }

    /**
     * Get tile list that was used to draw the viewport current or last frame.
     * @return {OpenSeadragon.OpenSeadragon.TiledImage.DrawTileInfo[]}
     */
    get lastDrawn(): DrawTileInfo[] {
        return this._lastDrawn;
    }

    /**
     * Get drawer instance used to draw this tiled image. Normally,
     * it is the drawer of the base viewer that owns the tiled image.
     * However, if the image is instantiated manually and used for example
     * in offscreen rendering, you might need to change the reference drawer.
     * @returns {OpenSeadragon.DrawerBase} The drawer instance used to draw this tiled image.
     */
    getDrawer(): $.DrawerBase {
        return this.viewer.drawer;
    }

    /** @internal */
    _viewportToImageDelta( viewerX: number, viewerY: number, current?: boolean ): $.Point {
        const scale = (current ? this._scaleSpring.current.value : this._scaleSpring.target.value);
        return new $.Point(viewerX * (this.source.dimensions.x / scale),
            viewerY * ((this.source.dimensions.y * this.contentAspectX) / scale));
    }

    /**
     * Translates from OpenSeadragon viewer coordinate system to image coordinate system.
     * This method can be called either by passing X,Y coordinates or an {@link OpenSeadragon.Point}.
     * @param {Number|OpenSeadragon.Point} viewerX - The X coordinate or point in viewport coordinate system.
     * @param {Number} [viewerY] - The Y coordinate in viewport coordinate system.
     * @param {Boolean} [current=false] - Pass true to use the current location; false for target location.
     * @returns {OpenSeadragon.Point} A point representing the coordinates in the image.
     */
    viewportToImageCoordinates(position: $.Point, current?: boolean): $.Point;
    viewportToImageCoordinates(viewerX: number, viewerY: number, current?: boolean): $.Point;
    viewportToImageCoordinates(viewerX: $.Point | number, viewerY?: number | boolean, current?: boolean): $.Point {
        let point: $.Point;
        if (viewerX instanceof $.Point) {
            //they passed a point instead of individual components
            current = viewerY as boolean | undefined;
            point = viewerX;
        } else {
            point = new $.Point(viewerX, viewerY as number);
        }

        point = point.rotate(-this.getRotation(current), this._getRotationPoint(current));
        return current ?
            this._viewportToImageDelta(
                point.x - this._xSpring.current.value,
                point.y - this._ySpring.current.value) :
            this._viewportToImageDelta(
                point.x - this._xSpring.target.value,
                point.y - this._ySpring.target.value);
    }

    /** @internal */
    _imageToViewportDelta( imageX: number, imageY: number, current?: boolean ): $.Point {
        const scale = (current ? this._scaleSpring.current.value : this._scaleSpring.target.value);
        return new $.Point((imageX / this.source.dimensions.x) * scale,
            (imageY / this.source.dimensions.y / this.contentAspectX) * scale);
    }

    /**
     * Translates from image coordinate system to OpenSeadragon viewer coordinate system
     * This method can be called either by passing X,Y coordinates or an {@link OpenSeadragon.Point}.
     * @param {Number|OpenSeadragon.Point} imageX - The X coordinate or point in image coordinate system.
     * @param {Number} [imageY] - The Y coordinate in image coordinate system.
     * @param {Boolean} [current=false] - Pass true to use the current location; false for target location.
     * @returns {OpenSeadragon.Point} A point representing the coordinates in the viewport.
     */
    imageToViewportCoordinates(position: $.Point, current?: boolean): $.Point;
    imageToViewportCoordinates(imageX: number, imageY: number, current?: boolean): $.Point;
    imageToViewportCoordinates(imageX: $.Point | number, imageY?: number | boolean, current?: boolean): $.Point {
        if (imageX instanceof $.Point) {
            //they passed a point instead of individual components
            current = imageY as boolean | undefined;
            imageY = imageX.y;
            imageX = imageX.x;
        }

        const point = this._imageToViewportDelta(imageX, imageY as number, current);
        if (current) {
            point.x += this._xSpring.current.value;
            point.y += this._ySpring.current.value;
        } else {
            point.x += this._xSpring.target.value;
            point.y += this._ySpring.target.value;
        }

        return point.rotate(this.getRotation(current), this._getRotationPoint(current));
    }

    /**
     * Translates from a rectangle which describes a portion of the image in
     * pixel coordinates to OpenSeadragon viewport rectangle coordinates.
     * This method can be called either by passing X,Y,width,height or an {@link OpenSeadragon.Rect}.
     * @param {Number|OpenSeadragon.Rect} imageX - The left coordinate or rectangle in image coordinate system.
     * @param {Number} [imageY] - The top coordinate in image coordinate system.
     * @param {Number} [pixelWidth] - The width in pixel of the rectangle.
     * @param {Number} [pixelHeight] - The height in pixel of the rectangle.
     * @param {Boolean} [current=false] - Pass true to use the current location; false for target location.
     * @returns {OpenSeadragon.Rect} A rect representing the coordinates in the viewport.
     */
    imageToViewportRectangle(position: $.Rect, current?: boolean): $.Rect;
    imageToViewportRectangle(imageX: number, imageY?: number, pixelWidth?: number, pixelHeight?: number, current?: boolean): $.Rect;
    imageToViewportRectangle(imageX: $.Rect | number, imageY?: number | boolean, pixelWidth?: number, pixelHeight?: number, current?: boolean): $.Rect {
        let rect = imageX;
        if (rect instanceof $.Rect) {
            //they passed a rect instead of individual components
            current = imageY as boolean | undefined;
        } else {
            rect = new $.Rect(imageX as number, imageY as number, pixelWidth, pixelHeight);
        }

        const coordA = this.imageToViewportCoordinates(rect.getTopLeft(), current);
        const coordB = this._imageToViewportDelta(rect.width, rect.height, current);

        return new $.Rect(
            coordA.x,
            coordA.y,
            coordB.x,
            coordB.y,
            rect.degrees + this.getRotation(current)
        );
    }

    /**
     * Translates from a rectangle which describes a portion of
     * the viewport in point coordinates to image rectangle coordinates.
     * This method can be called either by passing X,Y,width,height or an {@link OpenSeadragon.Rect}.
     * @param {Number|OpenSeadragon.Rect} viewerX - The left coordinate or rectangle in viewport coordinate system.
     * @param {Number} [viewerY] - The top coordinate in viewport coordinate system.
     * @param {Number} [pointWidth] - The width in viewport coordinate system.
     * @param {Number} [pointHeight] - The height in viewport coordinate system.
     * @param {Boolean} [current=false] - Pass true to use the current location; false for target location.
     * @returns {OpenSeadragon.Rect} A rect representing the coordinates in the image.
     */
    viewportToImageRectangle(position: $.Rect, current?: boolean): $.Rect;
    viewportToImageRectangle(viewerX: number, viewerY?: number, pointWidth?: number, pointHeight?: number, current?: boolean): $.Rect;
    viewportToImageRectangle( viewerX: $.Rect | number, viewerY?: number | boolean, pointWidth?: number, pointHeight?: number, current?: boolean ): $.Rect {
        let rect = viewerX as $.Rect;
        if (viewerX instanceof $.Rect) {
            //they passed a rect instead of individual components
            current = viewerY as boolean | undefined;
        } else {
            rect = new $.Rect(viewerX as number, viewerY as number, pointWidth, pointHeight);
        }

        const coordA = this.viewportToImageCoordinates(rect.getTopLeft(), current);
        const coordB = this._viewportToImageDelta(rect.width, rect.height, current);

        return new $.Rect(
            coordA.x,
            coordA.y,
            coordB.x,
            coordB.y,
            rect.degrees - this.getRotation(current)
        );
    }

    /**
     * Convert pixel coordinates relative to the viewer element to image
     * coordinates.
     * @param {OpenSeadragon.Point} pixel
     * @returns {OpenSeadragon.Point}
     */
    viewerElementToImageCoordinates( pixel: $.Point ): $.Point {
        const point = this.viewport.pointFromPixel( pixel, true );
        return this.viewportToImageCoordinates( point );
    }

    /**
     * Convert pixel coordinates relative to the image to
     * viewer element coordinates.
     * @param {OpenSeadragon.Point} pixel
     * @returns {OpenSeadragon.Point}
     */
    imageToViewerElementCoordinates( pixel: $.Point ): $.Point {
        const point = this.imageToViewportCoordinates( pixel );
        return this.viewport.pixelFromPoint( point, true );
    }

    /**
     * Convert pixel coordinates relative to the window to image coordinates.
     * @param {OpenSeadragon.Point} pixel
     * @returns {OpenSeadragon.Point}
     */
    windowToImageCoordinates( pixel: $.Point ): $.Point {
        const viewerCoordinates = pixel.minus(
            $.getElementPosition( this.viewer.element ));
        return this.viewerElementToImageCoordinates( viewerCoordinates );
    }

    /**
     * Convert image coordinates to pixel coordinates relative to the window.
     * @param {OpenSeadragon.Point} pixel
     * @returns {OpenSeadragon.Point}
     */
    imageToWindowCoordinates( pixel: $.Point ): $.Point {
        const viewerCoordinates = this.imageToViewerElementCoordinates( pixel );
        return viewerCoordinates.plus(
            $.getElementPosition( this.viewer.element ));
    }

    /**
     * Convert rectangle in viewport coordinates to this tiled image point
     * coordinates (x in [0, 1] and y in [0, aspectRatio])
     * @internal
     */
    _viewportToTiledImageRectangle(rect: $.Rect): $.Rect {
        const scale = this._scaleSpring.current.value;
        rect = rect.rotate(-this.getRotation(true), this._getRotationPoint(true));
        return new $.Rect(
            (rect.x - this._xSpring.current.value) / scale,
            (rect.y - this._ySpring.current.value) / scale,
            rect.width / scale,
            rect.height / scale,
            rect.degrees);
    }

    /**
     * Convert a viewport zoom to an image zoom.
     * Image zoom: ratio of the original image size to displayed image size.
     * 1 means original image size, 0.5 half size...
     * Viewport zoom: ratio of the displayed image's width to viewport's width.
     * 1 means identical width, 2 means image's width is twice the viewport's width...
     * @function
     * @param {Number} viewportZoom The viewport zoom
     * @returns {Number} imageZoom The image zoom
     */
    viewportToImageZoom( viewportZoom: number ): number {
        const ratio = this._scaleSpring.current.value *
            this.viewport._containerInnerSize.x / this.source.dimensions.x;
        return ratio * viewportZoom;
    }

    /**
     * Convert an image zoom to a viewport zoom.
     * Image zoom: ratio of the original image size to displayed image size.
     * 1 means original image size, 0.5 half size...
     * Viewport zoom: ratio of the displayed image's width to viewport's width.
     * 1 means identical width, 2 means image's width is twice the viewport's width...
     * @function
     * @param {Number} imageZoom The image zoom
     * @returns {Number} viewportZoom The viewport zoom
     */
    imageToViewportZoom( imageZoom: number ): number {
        const ratio = this._scaleSpring.current.value *
            this.viewport._containerInnerSize.x / this.source.dimensions.x;
        return imageZoom / ratio;
    }

    /**
     * Sets the TiledImage's position in the world.
     * @param {OpenSeadragon.Point} position - The new position, in viewport coordinates.
     * @param {Boolean} [immediately=false] - Whether to animate to the new position or snap immediately.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    setPosition(position: $.Point, immediately?: boolean): void {
        const sameTarget = (this._xSpring.target.value === position.x &&
            this._ySpring.target.value === position.y);

        if (immediately) {
            if (sameTarget && this._xSpring.current.value === position.x &&
                this._ySpring.current.value === position.y) {
                return;
            }

            this._xSpring.resetTo(position.x);
            this._ySpring.resetTo(position.y);
            this._needsDraw = true;
            this._needsUpdate = true;
        } else {
            if (sameTarget) {
                return;
            }

            this._xSpring.springTo(position.x);
            this._ySpring.springTo(position.y);
            this._needsDraw = true;
            this._needsUpdate = true;
        }

        if (!sameTarget) {
            this._raiseBoundsChange();
        }
    }

    /**
     * Sets the TiledImage's width in the world, adjusting the height to match based on aspect ratio.
     * @param {Number} width - The new width, in viewport coordinates.
     * @param {Boolean} [immediately=false] - Whether to animate to the new size or snap immediately.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    setWidth(width: number, immediately?: boolean): void {
        this._setScale(width, immediately);
    }

    /**
     * Sets the TiledImage's height in the world, adjusting the width to match based on aspect ratio.
     * @param {Number} height - The new height, in viewport coordinates.
     * @param {Boolean} [immediately=false] - Whether to animate to the new size or snap immediately.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    setHeight(height: number, immediately?: boolean): void {
        this._setScale(height / this.normHeight, immediately);
    }

    /**
     * Sets an array of polygons to crop the TiledImage during draw tiles.
     * The render function will use the default non-zero winding rule.
     * @param {OpenSeadragon.Point[][]} polygons - represented in an array of point object in image coordinates.
     * Example format: [
     *  [{x: 197, y:172}, {x: 226, y:172}, {x: 226, y:198}, {x: 197, y:198}], // First polygon
     *  [{x: 328, y:200}, {x: 330, y:199}, {x: 332, y:201}, {x: 329, y:202}]  // Second polygon
     *  [{x: 321, y:201}, {x: 356, y:205}, {x: 341, y:250}] // Third polygon
     * ]
     */
    setCroppingPolygons( polygons: { x: number; y: number }[][] ): void {
        const isXYObject = function(obj: { x: number; y: number }) {
            return obj instanceof $.Point || (typeof obj.x === 'number' && typeof obj.y === 'number');
        };

        const objectToSimpleXYObject = function(objs: { x: number; y: number }[]) {
            return objs.map(function(obj) {
                try {
                    if (isXYObject(obj)) {
                        return { x: obj.x, y: obj.y };
                    } else {
                        throw new Error();
                    }
                } catch(e) {
                    // The options argument is ES2022; passed as before.
                    throw new (Error as new (message: string, options: { cause: unknown }) => Error)(
                        'A Provided cropping polygon point is not supported', { cause: e });
                }
            });
        };

        try {
            if (!$.isArray(polygons)) {
                throw new Error('Provided cropping polygon is not an array');
            }
            this._croppingPolygons = polygons.map(function(polygon){
                return objectToSimpleXYObject(polygon);
            });
            this._needsDraw = true;
        } catch (e) {
            $.console.error('[TiledImage.setCroppingPolygons] Cropping polygon format not supported');
            $.console.error(e);
            this.resetCroppingPolygons();
        }
    }

    /**
     * Resets the cropping polygons, thus next render will remove all cropping
     * polygon effects.
     */
    resetCroppingPolygons(): void {
        this._croppingPolygons = null;
        this._needsDraw = true;
    }

    /**
     * Positions and scales the TiledImage to fit in the specified bounds.
     * Note: this method fires OpenSeadragon.TiledImage.event:bounds-change
     * twice
     * @param {OpenSeadragon.Rect} bounds The bounds to fit the image into.
     * @param {OpenSeadragon.Placement} [anchor=OpenSeadragon.Placement.CENTER]
     * How to anchor the image in the bounds.
     * @param {Boolean} [immediately=false] Whether to animate to the new size
     * or snap immediately.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    fitBounds(bounds: $.Rect, anchor?: $.Placement, immediately?: boolean): void {
        anchor = anchor || $.Placement.CENTER;
        const anchorProperties = $.Placement.properties[anchor];
        let aspectRatio = this.contentAspectX;
        let xOffset = 0;
        let yOffset = 0;
        let displayedWidthRatio = 1;
        let displayedHeightRatio = 1;

        if (this._clip) {
            aspectRatio = this._clip.getAspectRatio();
            displayedWidthRatio = this._clip.width / this.source.dimensions.x;
            displayedHeightRatio = this._clip.height / this.source.dimensions.y;
            if (bounds.getAspectRatio() > aspectRatio) {
                xOffset = this._clip.x / this._clip.height * bounds.height;
                yOffset = this._clip.y / this._clip.height * bounds.height;
            } else {
                xOffset = this._clip.x / this._clip.width * bounds.width;
                yOffset = this._clip.y / this._clip.width * bounds.width;
            }
        }

        if (bounds.getAspectRatio() > aspectRatio) {
            // We will have margins on the X axis
            const height = bounds.height / displayedHeightRatio;
            let marginLeft = 0;
            if (anchorProperties.isHorizontallyCentered) {
                marginLeft = (bounds.width - bounds.height * aspectRatio) / 2;
            } else if (anchorProperties.isRight) {
                marginLeft = bounds.width - bounds.height * aspectRatio;
            }
            this.setPosition(
                new $.Point(bounds.x - xOffset + marginLeft, bounds.y - yOffset),
                immediately);
            this.setHeight(height, immediately);
        } else {
            // We will have margins on the Y axis
            const width = bounds.width / displayedWidthRatio;
            let marginTop = 0;
            if (anchorProperties.isVerticallyCentered) {
                marginTop = (bounds.height - bounds.width / aspectRatio) / 2;
            } else if (anchorProperties.isBottom) {
                marginTop = bounds.height - bounds.width / aspectRatio;
            }
            this.setPosition(
                new $.Point(bounds.x - xOffset, bounds.y - yOffset + marginTop),
                immediately);
            this.setWidth(width, immediately);
        }
    }

    /**
     * @returns {OpenSeadragon.Rect|null} The TiledImage's current clip rectangle,
     * in image pixels, or null if none.
     */
    getClip(): $.Rect | null {
        if (this._clip) {
            return this._clip.clone();
        }

        return null;
    }

    /**
     * @param {OpenSeadragon.Rect|null} newClip - An area, in image pixels, to clip to
     * (portions of the image outside of this area will not be visible). Only works on
     * browsers that support the HTML5 canvas.
     * @fires OpenSeadragon.TiledImage.event:clip-change
     */
    setClip(newClip: $.Rect | null): void {
        $.console.assert(!newClip || newClip instanceof $.Rect,
            "[TiledImage.setClip] newClip must be an OpenSeadragon.Rect or null");

        if (newClip instanceof $.Rect) {
            this._clip = newClip.clone();
        } else {
            this._clip = null;
        }

        this._needsUpdate = true;
        this._needsDraw = true;
        /**
         * Raised when the TiledImage's clip is changed.
         * @event clip-change
         * @memberOf OpenSeadragon.TiledImage
         * @type {object}
         * @property {OpenSeadragon.TiledImage} eventSource - A reference to the
         * TiledImage which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent('clip-change');
    }

    /**
     * @returns {Boolean} Whether the TiledImage should be flipped before rendering.
     */
    getFlip(): boolean {
        return this.flipped;
    }

    /**
     * @param {Boolean} flip Whether the TiledImage should be flipped before rendering.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    setFlip(flip: boolean): void {
        this.flipped = flip;
    }

    /**
     * @internal
     * @private
     */
    get flipped(): boolean {
        return this._flipped;
    }

    /**
     * @internal
     * @private
     */
    set flipped(flipped: boolean) {
        const changed = this._flipped !== !!flipped;
        this._flipped = !!flipped;
        if (changed && this._initialized) {
            this.update(true);
            this._needsDraw = true;
            this._raiseBoundsChange();
        }
    }

    /**
     * @internal
     * @private
     */
    get wrapHorizontal(): boolean {
        return this._wrapHorizontal;
    }

    /**
     * @internal
     * @private
     */
    set wrapHorizontal(wrap: boolean) {
        const changed = this._wrapHorizontal !== !!wrap;
        this._wrapHorizontal = !!wrap;
        if(this._initialized && changed){
            this.update(true);
            this._needsDraw = true;
            // this._raiseBoundsChange();
        }
    }

    /**
     * @internal
     * @private
     */
    get wrapVertical(): boolean {
        return this._wrapVertical;
    }

    /**
     * @internal
     * @private
     */
    set wrapVertical(wrap: boolean) {
        const changed = this._wrapVertical !== !!wrap;
        this._wrapVertical = !!wrap;
        if(this._initialized && changed){
            this.update(true);
            this._needsDraw = true;
            // this._raiseBoundsChange();
        }
    }

    /**
     * @internal
     * @private
     */
    get debugMode(): boolean {
        return this._debugMode;
    }

    /**
     * @internal
     * @private
     */
    set debugMode(debug: boolean) {
        this._debugMode = !!debug;
        this._needsDraw = true;
    }

    /**
     * @returns {Number} The TiledImage's current opacity.
     */
    getOpacity(): number {
        return this.opacity;
    }

    /**
     * @param {Number} opacity Opacity the tiled image should be drawn at.
     * @fires OpenSeadragon.TiledImage.event:opacity-change
     */
    setOpacity(opacity: number): void {
        this.opacity = opacity;
    }

    /**
     * @internal
     * @private
     */
    get opacity(): number {
        return this._opacity;
    }

    /**
     * @internal
     * @private
     */
    set opacity(opacity: number) {
        if (opacity === this.opacity) {
            return;
        }

        this._opacity = opacity;
        this._needsDraw = true;
        this._needsUpdate = true;
        /**
         * Raised when the TiledImage's opacity is changed.
         * @event opacity-change
         * @memberOf OpenSeadragon.TiledImage
         * @type {object}
         * @property {Number} opacity - The new opacity value.
         * @property {OpenSeadragon.TiledImage} eventSource - A reference to the
         * TiledImage which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent('opacity-change', {
            opacity: this.opacity
        });
    }

    /**
     * @returns {Boolean} whether the tiledImage can load its tiles even when it has zero opacity.
     */
    getPreload(): boolean {
        return this._preload;
    }

    /**
     * Set true to load even when hidden. Set false to block loading when hidden.
     */
    setPreload(preload: boolean): void {
        this._preload = !!preload;
        this._needsDraw = true;
    }

    /**
     * Get the rotation of this tiled image in degrees.
     * @param {Boolean} [current=false] True for current rotation, false for target.
     * @returns {Number} the rotation of this tiled image in degrees.
     */
    getRotation(current?: boolean): number {
        return current ?
            this._degreesSpring.current.value :
            this._degreesSpring.target.value;
    }

    /**
     * Set the current rotation of this tiled image in degrees.
     * @param {Number} degrees the rotation in degrees.
     * @param {Boolean} [immediately=false] Whether to animate to the new angle
     * or rotate immediately.
     * @fires OpenSeadragon.TiledImage.event:bounds-change
     */
    setRotation(degrees: number, immediately?: boolean): void {
        if (this._degreesSpring.target.value === degrees &&
            this._degreesSpring.isAtTargetValue()) {
            return;
        }
        if (immediately) {
            this._degreesSpring.resetTo(degrees);
        } else {
            this._degreesSpring.springTo(degrees);
        }
        this._needsDraw = true;
        this._needsUpdate = true;
        this._raiseBoundsChange();
    }

    /**
     * Get the region of this tiled image that falls within the viewport.
     * @returns {OpenSeadragon.Rect} the region of this tiled image that falls within the viewport.
     * Returns false for images with opacity==0 unless preload==true
     */
    getDrawArea(): $.Rect | null | false {

        if( this._opacity === 0 && !this._preload){
            return false;
        }

        let drawArea: $.Rect | null = this._viewportToTiledImageRectangle(
            this.viewport.getBoundsWithMargins(true));

        if (!this.wrapHorizontal && !this.wrapVertical) {
            const tiledImageBounds = this._viewportToTiledImageRectangle(
                this.getClippedBounds(true));
            drawArea = drawArea.intersection(tiledImageBounds);
        }

        return drawArea;
    }

    getLoadArea(): $.Rect | null {
        let loadArea: $.Rect | null = this._viewportToTiledImageRectangle(
            this.viewport.getBoundsWithMargins(false));

        if (!this.wrapHorizontal && !this.wrapVertical) {
            const tiledImageBounds = this._viewportToTiledImageRectangle(
                this.getClippedBounds(false));
            loadArea = loadArea.intersection(tiledImageBounds);
        }

        return loadArea;
    }

    /**
     * Get tiles that should be drawn at the current position of tiled image.
     * Note: this method should be called only once per frame.
     * @returns {OpenSeadragon.TiledImage.DrawTileInfo[]} Array of Tiles that make up the current view
     */
    getTilesToDraw(): DrawTileInfo[] {
        // start with all the tiles added to this._tilesToDraw during the most recent
        // call to this.update. Then update them so the blending and coverage properties
        // are updated based on the current time

        // reuse last-drawn array to avoid allocations
        const lastDrawn = this._lastDrawn;

        let insertionIndex = 0;
        for (const maybeNested of this._tilesToDraw) {
            if (Array.isArray(maybeNested)) {
                for (const item of maybeNested) {
                    lastDrawn[insertionIndex++] = item;
                }
            } else if (maybeNested) {
                lastDrawn[insertionIndex++] = maybeNested;
            }
        }
        lastDrawn.length = insertionIndex;
        // update all tiles, which can change the coverage provided
        this._updateTilesInViewport(lastDrawn);

        // _tilesToDraw might have been updated by the update; refresh it
        // mark the tiles as being drawn, so that they won't be discarded from
        // the tileCache
        insertionIndex = 0;
        for (const maybeNested of this._tilesToDraw) {
            if (Array.isArray(maybeNested)) {
                for (const item of maybeNested) {
                    if (item.tile.loaded) {
                        item.tile.beingDrawn = true;
                        lastDrawn[insertionIndex++] = item;
                    }
                }
            } else if (maybeNested) {
                if (maybeNested.tile.loaded) {
                    maybeNested.tile.beingDrawn = true;
                    lastDrawn[insertionIndex++] = maybeNested;
                }
            }
        }
        lastDrawn.length = insertionIndex;
        return lastDrawn;
    }

    /**
     * @internal
     * Get the point around which this tiled image is rotated
     * @private
     * @param {Boolean} current True for current rotation point, false for target.
     * @returns {OpenSeadragon.Point}
     */
    _getRotationPoint(current?: boolean): $.Point {
        return this.getBoundsNoRotate(current).getCenter();
    }

    /**
     * @internal
     * @private
     */
    get compositeOperation(): string | null {
        return this._compositeOperation;
    }

    /**
     * @internal
     * @private
     */
    set compositeOperation(compositeOperation: string | null) {

        if (compositeOperation === this._compositeOperation) {
            return;
        }
        this._compositeOperation = compositeOperation;
        this._needsDraw = true;
        /**
         * Raised when the TiledImage's opacity is changed.
         * @event composite-operation-change
         * @memberOf OpenSeadragon.TiledImage
         * @type {object}
         * @property {String} compositeOperation - The new compositeOperation value.
         * @property {OpenSeadragon.TiledImage} eventSource - A reference to the
         * TiledImage which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent('composite-operation-change', {
            compositeOperation: this._compositeOperation
        });

    }

    /**
     * @returns {String} The TiledImage's current compositeOperation.
     */
    getCompositeOperation(): string | null {
        return this._compositeOperation;
    }

    /**
     * @param {String} compositeOperation the tiled image should be drawn with this globalCompositeOperation.
     * @fires OpenSeadragon.TiledImage.event:composite-operation-change
     */
    setCompositeOperation(compositeOperation: string | null): void {
        this.compositeOperation = compositeOperation; //invokes setter
    }

    /**
     * Update headers to include when making AJAX requests.
     *
     * Unless `propagate` is set to false (which is likely only useful in rare circumstances),
     * the updated headers are propagated to all tiles and queued image loader jobs.
     *
     * Note that the rules for merging headers still apply, i.e. headers returned by
     * {@link OpenSeadragon.TileSource#getTileAjaxHeaders} take precedence over
     * the headers here in the tiled image (`TiledImage.ajaxHeaders`).
     *
     * @function
     * @param {Object} ajaxHeaders Updated AJAX headers, which will be merged over any headers specified in {@link OpenSeadragon.Options}.
     * @param {Boolean} [propagate=true] Whether to propagate updated headers to existing tiles and queued image loader jobs.
     */
    setAjaxHeaders(ajaxHeaders: object | null | undefined, propagate?: boolean): void {
        if (ajaxHeaders === null) {
            ajaxHeaders = {};
        }
        if (!$.isPlainObject(ajaxHeaders)) {
            $.console.error('[TiledImage.setAjaxHeaders] Ignoring invalid headers, must be a plain object');
            return;
        }

        this._ownAjaxHeaders = ajaxHeaders as Record<string, string>;
        this._updateAjaxHeaders(propagate);
    }

    /**
     * @internal
     * Update headers to include when making AJAX requests.
     *
     * This function has the same effect as calling {@link OpenSeadragon.TiledImage#setAjaxHeaders},
     * except that the headers for this tiled image do not change. This is especially useful
     * for propagating updated headers from {@link OpenSeadragon.TileSource#getTileAjaxHeaders}
     * to existing tiles.
     *
     * @private
     * @function
     * @param {Boolean} [propagate=true] Whether to propagate updated headers to existing tiles and queued image loader jobs.
     */
    _updateAjaxHeaders(propagate?: boolean): void {
        if (propagate === undefined) {
            propagate = true;
        }

        // merge with viewer's headers
        if ($.isPlainObject(this.viewer.ajaxHeaders)) {
            this.ajaxHeaders = $.extend({}, this.viewer.ajaxHeaders, this._ownAjaxHeaders);
        } else {
            this.ajaxHeaders = this._ownAjaxHeaders;
        }

        // propagate header updates to all tiles and queued image loader jobs
        if (propagate) {
            let numTiles, xMod, yMod, tile;

            // The keys are strings; the arithmetic converts them, as before.
            for (const level in this.tilesMatrix) {
                numTiles = this.source.getNumTiles(level as unknown as number);
                const matrixLevel = this.tilesMatrix[level];

                for (const x in matrixLevel) {
                    xMod = ( numTiles.x + ( (x as unknown as number) % numTiles.x ) ) % numTiles.x;

                    for (const y in matrixLevel[x]) {
                        yMod = ( numTiles.y + ( (y as unknown as number) % numTiles.y ) ) % numTiles.y;
                        tile = matrixLevel[x][y];

                        tile.loadWithAjax = this.loadTilesWithAjax;
                        if (tile.loadWithAjax) {
                            const tileAjaxHeaders = this.source.getTileAjaxHeaders( level as unknown as number, xMod, yMod );
                            tile.ajaxHeaders = $.extend({}, this.ajaxHeaders, tileAjaxHeaders);
                        } else {
                            tile.ajaxHeaders = null;
                        }
                    }
                }
            }

            for (let i = 0; i < this._imageLoader.jobQueue.length; i++) {
                // As before, every queued job is taken to be a tile job.
                const job = this._imageLoader.jobQueue[i] as $.ImageJob;
                job.loadWithAjax = job.tile.loadWithAjax;
                job.ajaxHeaders = job.tile.loadWithAjax ? job.tile.ajaxHeaders as Record<string, string> | null : null;
            }
        }
    }

    /**
     * Enable cache preservation even without this tile image,
     * by default disabled. It means that upon removing,
     * the tile cache does not get immediately erased but
     * stays in the memory to be potentially re-used by other
     * TiledImages.
     * @param {boolean} allow
     */
    allowZombieCache(allow: boolean): void {
        this._zombieCache = allow;
    }

    /** @internal */
    _setScale(scale: number, immediately?: boolean): void {
        const sameTarget = (this._scaleSpring.target.value === scale);
        if (immediately) {
            if (sameTarget && this._scaleSpring.current.value === scale) {
                return;
            }

            this._scaleSpring.resetTo(scale);
            this._updateForScale();
            this._needsDraw = true;
            this._needsUpdate = true;
        } else {
            if (sameTarget) {
                return;
            }

            this._scaleSpring.springTo(scale);
            this._updateForScale();
            this._needsDraw = true;
            this._needsUpdate = true;
        }

        if (!sameTarget) {
            this._raiseBoundsChange();
        }
    }

    /** @internal */
    _updateForScale(): void {
        this._worldWidthTarget = this._scaleSpring.target.value;
        this._worldHeightTarget = this.normHeight * this._scaleSpring.target.value;
        this._worldWidthCurrent = this._scaleSpring.current.value;
        this._worldHeightCurrent = this.normHeight * this._scaleSpring.current.value;
    }

    /** @internal */
    _raiseBoundsChange(): void {
        /**
         * Raised when the TiledImage's bounds are changed.
         * Note that this event is triggered only when the animation target is changed;
         * not for every frame of animation.
         * @event bounds-change
         * @memberOf OpenSeadragon.TiledImage
         * @type {object}
         * @property {OpenSeadragon.TiledImage} eventSource - A reference to the
         * TiledImage which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent('bounds-change');
    }

    /** @internal */
    _isBottomItem(): boolean {
        return this.viewer.world.getItemAt(0) === this;
    }

    /**
     * returns boolean flag of whether the image should be marked as fully loaded
     * @internal
     */
    _updateLevelsForViewport(): boolean {
        const drawArea = this.getDrawArea();

        // Cull before clearing bookkeeping: off-screen / hidden images used to
        // pay for getDrawArea and then rebuild loadingCoverage every frame while
        // staying !_fullyLoaded forever (empty draw area returned the old flag).
        if (!drawArea) {
            this._viewportCulled = true;
            this._clearDrawStateIfNeeded(false);
            this._tilesLoading = 0;
            // Nothing to load for this view (opacity 0 without preload, or no
            // intersection). Mark loaded so idle frames skip this path; a later
            // viewportChange or spring motion re-enters normally.
            return true;
        }

        this._viewportCulled = false;
        let loadArea: $.Rect | null = drawArea;
        let bestLoadTileCandidates: TileCandidates = this._getCachedArray<$.Tile | null>('bestLoadTileCandidates', 0);

        if (this.loadDestinationTilesOnAnimation) {
            loadArea = this.getLoadArea();
        }
        const currentTime = $.now();

        // reset each tile's beingDrawn flag
        for (const tileInfo of this._lastDrawn) {
            tileInfo.tile.beingDrawn = false;
        }
        // clear the list of tiles to draw
        this._tilesToDraw.length = 0;
        this._tilesLoading = 0;
        this.loadingCoverage = {};

        // Figure the list of levels we should draw at the current zoom
        const minLevel = this.source.minLevel || 0;
        const maxLevel = this.source.maxLevel || 0;

        let coverageSucceeded = false;

        const targetZeroRatio = this.viewport.deltaPixelsFromPointsNoRotate(
            this.source.getPixelRatio(Math.max(this.savedCutOffLevel, 0)), false
        ).x * this._scaleSpring.current.value;
        const optimalRatio = this.immediateRender ? 1 : targetZeroRatio;
        let maxPxRatio = this.source.getPixelRatio(maxLevel).x;

        // Find the level whose render pixel ratio is closest to 1
        for (let level = maxLevel; level >= minLevel; level--) {
            const levelPixelRatio = this.source.getPixelRatio(level);

            // If we require e.g., 4x downsample factor between levels, here we check that last time we
            // accepted a level with ratio X, next time we accept only level ratio Y where Y/X >= 4
            if (this.discardLevelsBelowDownsampleRatio > 1 &&
                levelPixelRatio.x / maxPxRatio < this.discardLevelsBelowDownsampleRatio && level !== maxLevel) {
                continue;
            }
            maxPxRatio = levelPixelRatio.x;

            const currentRenderPixelRatio =
                this.viewport.deltaPixelsFromPointsNoRotate(levelPixelRatio, true).x *
                this._scaleSpring.current.value;
            // Keep skipping levels that are too big to render, but always keep to render min level
            if (currentRenderPixelRatio < this.minPixelRatio && level !== minLevel) {
                continue;
            }

            const targetRenderPixelRatio = this.viewport.deltaPixelsFromPointsNoRotate(
                this.source.getPixelRatio(level),
                false
            ).x * this._scaleSpring.current.value;

            const levelOpacity = this._getLevelOpacity(currentRenderPixelRatio);
            const levelVisibility = optimalRatio / Math.abs(
                optimalRatio - targetRenderPixelRatio
            );

            // Update the level and keep track of 'best' tiles to load
            const result = this._updateLevel(
                level,
                levelOpacity,
                levelVisibility,
                drawArea,
                loadArea,
                currentTime,
                bestLoadTileCandidates
            );

            this.viewer.world.ensureTilesUpToDate(result.tilesToDraw);

            bestLoadTileCandidates = result.bestLoadTileCandidates;
            this._tilesToDraw[level] = result.tilesToDraw;

            // Stop the loop if lower-res tiles would all be covered by
            // already drawn tiles
            if (this._providesCoverage(this.coverage, level)) {
                coverageSucceeded = true;
                break;
            }

            // We assume 'coverage ok' if we hit the cutoff level
            coverageSucceeded = level === this.savedCutOffLevel;

            if (coverageSucceeded) {
                break;
            }
        }

        if (!coverageSucceeded) {
            // Force the cutoff level to be drawn - which happens if coverage test fails and we did not covered cutfOffLevel yet
            const level = this.savedCutOffLevel;
            const targetRenderPixelRatio = this.viewport.deltaPixelsFromPointsNoRotate(
                this.source.getPixelRatio(level),
                false
            ).x * this._scaleSpring.current.value;

            const targetZeroRatio = this.viewport.deltaPixelsFromPointsNoRotate(
                this.source.getPixelRatio(Math.max(this.savedCutOffLevel, 0)), false
            ).x * this._scaleSpring.current.value;

            const currentRenderPixelRatio =
                this.viewport.deltaPixelsFromPointsNoRotate(
                    this.source.getPixelRatio(level),
                    true
                ).x * this._scaleSpring.current.value;

            const optimalRatio = this.immediateRender ? 1 : targetZeroRatio;
            const levelOpacity = this._getLevelOpacity(currentRenderPixelRatio);
            const levelVisibility = optimalRatio / Math.abs(
                optimalRatio - targetRenderPixelRatio
            );

            // Update the level and keep track of 'best' tiles to load
            const result = this._updateLevel(
                level,
                levelOpacity,
                levelVisibility,
                drawArea,
                loadArea,
                currentTime,
                bestLoadTileCandidates
            );

            this.viewer.world.ensureTilesUpToDate(result.tilesToDraw);

            bestLoadTileCandidates = result.bestLoadTileCandidates;
            this._tilesToDraw[level] = result.tilesToDraw;
        }


        // _currentMaxTilesPerFrame is temporarily boosted whenever new tiles become needed; bring it down once
        // per frame if necessary. This must not live in _updateLevel(), which runs once per pyramid level and
        // would collapse the whole boost within a single frame.
        if (this._currentMaxTilesPerFrame > this.maxTilesPerFrame) {
            this._currentMaxTilesPerFrame = Math.max(Math.ceil(this._currentMaxTilesPerFrame / 2), this.maxTilesPerFrame);
        }

        // Load the new 'best' n tiles
        if (bestLoadTileCandidates && bestLoadTileCandidates.length > 0) {
            // We need to set loading state immediatelly, if we need setTimeout() here,
            // we should immediatelly set loading=true to all tiles
            for (const tile of bestLoadTileCandidates) {
                if (tile) {
                    this._loadTile(tile, currentTime);
                }
            }
            this._needsDraw = true;
            return false;
        } else {
            return this._tilesLoading === 0;
        }
    }

    /**
     * @internal
     * Update all tiles that contribute to the current view
     * @private
     *
     */
    _updateTilesInViewport(tiles: DrawTileInfo[]): void {
        const currentTime = $.now();
        this._tilesLoading = 0;
        this._wasBlending = this._isBlending;
        this._isBlending = false;
        this.loadingCoverage = {};
        const lowestLevel = tiles.length ? tiles[0].level : 0;

        if (!tiles.length || !this.getDrawArea()) {
            return;
        }

        // Update each tile in the list of tiles. As the tiles are updated,
        // the coverage provided is also updated. If a level provides coverage
        // as part of this process, discard tiles from lower levels
        let level = 0;
        for (let i = 0; i < tiles.length; i++) {
            const info = tiles[i];
            const tile = info.tile;
            if (tile && tile.loaded) {
                const tileIsBlending = this._blendTile(
                    tile,
                    tile.x,
                    tile.y,
                    info.level,
                    info.levelOpacity,
                    currentTime,
                    lowestLevel
                );
                this._isBlending = this._isBlending || tileIsBlending;
                this._needsDraw = this._needsDraw || tileIsBlending || this._wasBlending;
            }

            // Tiles arrive grouped by level, and a level's coverage is only written by its own
            // tiles, so checking once at the end of each group matches checking after every tile.
            const next = tiles[i + 1];
            if ((!next || next.level !== info.level) && this._providesCoverage(this.coverage, info.level)) {
                level = Math.max(level, info.level);
            }
        }
        if (level > 0) {
            for (const levelKey in this._tilesToDraw) {
                // A string key compared with a number, as before.
                if ((levelKey as unknown as number) < level) {
                    this._tilesToDraw[levelKey] = undefined;
                }
            }
        }
    }

    /**
     * @internal
     * Opacity ramp applied to a level when alwaysBlend is set: a level fades in across the scale range it
     * is actually drawn at. Level selection keeps that range at [minPixelRatio, 2 * minPixelRatio), so the
     * ramp is derived from minPixelRatio rather than assuming its default value. Levels drawn outside that
     * range - the minimum level and the cut-off level, which bypass the selection gate - are clamped.
     * @param {Number} currentRenderPixelRatio device pixels per source pixel at the level being drawn
     * @returns {Number} opacity in [0, 1]
     * @private
     */
    _getLevelOpacity( currentRenderPixelRatio: number ): number {
        const minRatio = this.minPixelRatio;
        if ( minRatio <= 0 ) {
            return 1;
        }
        return Math.max( 0, Math.min( 1, ( currentRenderPixelRatio - minRatio ) / minRatio ) );
    }

    /**
     * @internal
     * Updates the opacity of a tile according to the time it has been on screen
     * to perform a fade-in.
     * Updates coverage once a tile is fully opaque.
     * Returns whether the fade-in has completed.
     * @private
     *
     * @param {OpenSeadragon.Tile} tile
     * @param {Number} x
     * @param {Number} y
     * @param {Number} level
     * @param {Number} levelOpacity
     * @param {Number} currentTime
     * @param {Boolean} lowestLevel
     * @returns {Boolean} true if blending did not yet finish
     */
    _blendTile(tile: $.Tile, x: number, y: number, level: number, levelOpacity: number, currentTime: number, lowestLevel: number ): boolean {
        const blendTimeMillis = 1000 * this.blendTime;
        let deltaTime,
            opacity;

        if ( !tile.blendStart ) {
            tile.blendStart = currentTime;
        }

        deltaTime   = currentTime - tile.blendStart;
        opacity     = blendTimeMillis ? Math.min( 1, deltaTime / ( blendTimeMillis ) ) : 1;

        // if this tile is at the lowest level being drawn, render at opacity=1
        if(level === lowestLevel){
            opacity = 1;
            deltaTime = blendTimeMillis;
        }

        if ( this.alwaysBlend ) {
            opacity *= levelOpacity;
        }
        tile.opacity = opacity;

        if ( opacity === 1 ) {
            this._setCoverage( this.coverage, level, x, y, true );
            this._hasOpaqueTile = true;
        }
        // return true if the tile is still blending
        return deltaTime < blendTimeMillis;
    }

    /**
     * @internal
     * Updates all tiles at a given resolution level.
     * @private
     * @param {Number} level
     * @param {Number} levelOpacity
     * @param {Number} levelVisibility
     * @param {OpenSeadragon.Rect} drawArea
     * @param {OpenSeadragon.Rect} loadArea
     * @param {Number} currentTime
     * @param {OpenSeadragon.Tile[]} bestLoadTileCandidates Array of the current best tiles
     * @returns {Object} Dictionary {
     *    bestLoadTileCandidates: OpenSeadragon.Tile - the current "best" tiles to draw,
     *    tilesToDraw: OpenSeadragon.Tile) - the updated tiles
     * }
     */
    _updateLevel(level: number, levelOpacity: number,
        levelVisibility: number, drawArea: $.Rect, loadArea: $.Rect | null | false, currentTime: number,
        bestLoadTileCandidates: TileCandidates): { bestLoadTileCandidates: TileCandidates; tilesToDraw: DrawTileInfo[] } {

        const drawTopLeftBound = drawArea.getBoundingBox().getTopLeft();
        const drawBottomRightBound = drawArea.getBoundingBox().getBottomRight();
        if (this.viewer) {
            /**
             * <em>- Needs documentation -</em>
             *
             * @event update-level
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
             * @property {OpenSeadragon.TiledImage} tiledImage - Which TiledImage is being drawn.
             * @property {Object} havedrawn - deprecated, always true (kept for backwards compatibility)
             * @property {Object} level
             * @property {Object} opacity
             * @property {Object} visibility
             * @property {OpenSeadragon.Rect} drawArea
             * @property {Object} topleft deprecated, use drawArea instead
             * @property {Object} bottomright deprecated, use drawArea instead
             * @property {Object} currenttime
             * @property {Object[]} best
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            this.viewer.raiseEvent('update-level', {
                tiledImage: this,
                havedrawn: true, // deprecated, kept for backwards compatibility
                level: level,
                opacity: levelOpacity,
                visibility: levelVisibility,
                drawArea: drawArea,
                topleft: drawTopLeftBound,
                bottomright: drawBottomRightBound,
                currenttime: currentTime,
                // todo misleading name, consider changing
                best: bestLoadTileCandidates
            });
        }

        const numberOfTiles = this.source.getNumTiles(level);
        const viewportCenter = this.viewport.pixelFromPoint(this.viewport.getCenter());
        this._resetCoverage(this.coverage, level);
        this._resetCoverage(this.loadingCoverage, level);

        let tilesToDraw: DrawTileInfo[] | null = null;
        let tileIndex = 0;

        // Iterate over tiles and decide, which will be loaded and drawn
        this._visitTiles(level, drawArea, (x, y, total) => {
            const tile = this._getTile(
                x, y,
                level,
                currentTime,
                numberOfTiles
            );

            if (!tilesToDraw) {
                tilesToDraw = this._getCachedArray<DrawTileInfo>(level, total);
            }

            /////////////////////////////////////////////////////
            // First Part: Decide if tile will be used to draw //
            /////////////////////////////////////////////////////

            if (this.viewer && this.viewer.numberOfHandlers("update-tile")) {
                /**
                 * This event is called before tile is being updated: its position, coverage and other properties.
                 * Note that this does not mean the tile will be loaded, it might be just updated greedily to avoid
                 * visible load animation (happens if position is updated lazily when tile.loaded / loading is true).
                 *
                 * @event update-tile
                 * @memberof OpenSeadragon.Viewer
                 * @type {object}
                 * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
                 * @property {OpenSeadragon.TiledImage} tiledImage - Which TiledImage is being drawn.
                 * @property {OpenSeadragon.Tile} tile
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.viewer.raiseEvent( 'update-tile', {
                    tiledImage: this,
                    tile: tile
                });
            }

            this._setCoverage( this.coverage, level, x, y, false );

            if (tile.exists) {
                if (tile.loaded) {
                    if (tile.opacity === 1) {
                        this._setCoverage( this.coverage, level, x, y, true );
                    }

                    // Tiles are carried in info objects
                    (tilesToDraw as DrawTileInfo[])[tileIndex++] = {
                        tile: tile,
                        level: level,
                        levelOpacity: levelOpacity,
                        currentTime: currentTime
                    };
                    this._setCoverage(this.loadingCoverage, level, x, y, true);
                }

                this._positionTile(
                    tile,
                    this.source.tileOverlap,
                    this.viewport,
                    viewportCenter,
                    levelVisibility
                );
            }

            /////////////////////////////////////////////////////
            // Second Part: Decide if tile will be loaded      //
            /////////////////////////////////////////////////////

            if (loadArea && !tile.loaded) {
                let loadingCoverage = tile.loading || this._isCovered(this.loadingCoverage, level, x, y);
                this._setCoverage(this.loadingCoverage, level, x, y, loadingCoverage);

                if ( !tile.exists ) {
                    return;
                }

                // Try-find will populate tile with data if equal tile exists in system
                if (!tile.loading && this._tryFindTileCacheRecord(tile)) {
                    loadingCoverage = true;
                }

                if (tile.loading) {
                    // the tile is already in the download queue or being processed
                    this._tilesLoading++;
                } else if (!loadingCoverage) {
                    // add tile to best tiles to load only when not loaded already
                    bestLoadTileCandidates = this._compareTiles( bestLoadTileCandidates, tile, this._currentMaxTilesPerFrame);
                }
            }
        });

        // Assigned in the visitor: the type checker cannot follow it there.
        const drawn = tilesToDraw as DrawTileInfo[] | null;
        if (drawn) {
            drawn.length = tileIndex;
        }

        return {
            bestLoadTileCandidates: bestLoadTileCandidates,
            tilesToDraw: drawn || []
        };
    }

    /**
     * @internal
     * Visit all tiles in a given area on a given level. Can be used as 'all' predicate.
     * If not used as predicate, returns true.
     * @private
     * @param {Number} level
     * @param {OpenSeadragon.Rect} area
     * @param {Function} callback - x, y, total - tile x, y position and total number of tiles, if
     *   the method returns boolean false, the iteration is stopped (_visitTiles returns false), otherwise
     *   the iteration continues and the return value of _visitTiles is true
     * @returns {boolean} true if function was not early-exited, false otherwise
     */
    _visitTiles(level: number, area: $.Rect, callback: (x: number, y: number, total: number) => boolean | void): boolean {
        const bbox = area.getBoundingBox();
        const drawCornerTiles = this._getCornerTiles(level, bbox.getTopLeft(), bbox.getBottomRight());
        return forEachVisibleTile({
            area: area,
            topLeftTile: drawCornerTiles.topLeft,
            bottomRightTile: drawCornerTiles.bottomRight,
            numTiles: this.source.getNumTiles(level),
            flip: this.getFlip(),
            wrapHorizontal: this.wrapHorizontal,
            tileBounds: (x, y) => this.getTileBounds(level, x, y)
        }, callback);
    }

    /**
     * @internal
     * @private
     * @param {OpenSeadragon.Tile} tile
     * @param {Boolean} overlap
     * @param {OpenSeadragon.Viewport} viewport
     * @param {OpenSeadragon.Point} viewportCenter
     * @param {Number} levelVisibility
     */
    _positionTile( tile: $.Tile, overlap: number, viewport: $.Viewport, viewportCenter: $.Point, levelVisibility: number ): void {
        const boundsTL = tile.bounds.getTopLeft();

        boundsTL.x *= this._scaleSpring.current.value;
        boundsTL.y *= this._scaleSpring.current.value;
        boundsTL.x += this._xSpring.current.value;
        boundsTL.y += this._ySpring.current.value;

        const boundsSize   = tile.bounds.getSize();

        boundsSize.x *= this._scaleSpring.current.value;
        boundsSize.y *= this._scaleSpring.current.value;

        tile.positionedBounds.x = boundsTL.x;
        tile.positionedBounds.y = boundsTL.y;
        tile.positionedBounds.width = boundsSize.x;
        tile.positionedBounds.height = boundsSize.y;

        const positionC = viewport.pixelFromPointNoRotate(boundsTL, true);
        const positionT = viewport.pixelFromPointNoRotate(boundsTL, false);
        let sizeC = viewport.deltaPixelsFromPointsNoRotate(boundsSize, true);
        const sizeT = viewport.deltaPixelsFromPointsNoRotate(boundsSize, false);
        const tileCenter = positionT.plus( sizeT.divide( 2 ) );
        const tileSquaredDistance = viewportCenter.squaredDistanceTo( tileCenter );

        if(this.getDrawer().minimumOverlapRequired(this)){
            if ( !overlap ) {
                sizeC = sizeC.plus( new $.Point(1, 1));
            }

            if (tile.isRightMost && this.wrapHorizontal) {
                sizeC.x += 0.75; // Otherwise Firefox and Safari show seams
            }

            if (tile.isBottomMost && this.wrapVertical) {
                sizeC.y += 0.75; // Otherwise Firefox and Safari show seams
            }
        }

        tile.position   = positionC;
        tile.size       = sizeC;
        tile.squaredDistance   = tileSquaredDistance;
        tile.visibility = levelVisibility;
    }

    /** @internal */
    _getCornerTiles(level: number, topLeftBound: $.Point, bottomRightBound: $.Point): { topLeft: $.Point; bottomRight: $.Point } {
        let leftX;
        let rightX;
        if (this.wrapHorizontal) {
            leftX = $.positiveModulo(topLeftBound.x, 1);
            rightX = $.positiveModulo(bottomRightBound.x, 1);
        } else {
            leftX = Math.max(0, topLeftBound.x);
            rightX = Math.min(1, bottomRightBound.x);
        }
        let topY;
        let bottomY;
        const aspectRatio = 1 / this.source.aspectRatio;
        if (this.wrapVertical) {
            topY = $.positiveModulo(topLeftBound.y, aspectRatio);
            bottomY = $.positiveModulo(bottomRightBound.y, aspectRatio);
        } else {
            topY = Math.max(0, topLeftBound.y);
            bottomY = Math.min(aspectRatio, bottomRightBound.y);
        }

        const topLeftTile = this.source.getTileAtPoint(level, new $.Point(leftX, topY));
        const bottomRightTile = this.source.getTileAtPoint(level, new $.Point(rightX, bottomY));
        const numTiles  = this.source.getNumTiles(level);

        if (this.wrapHorizontal) {
            topLeftTile.x += numTiles.x * Math.floor(topLeftBound.x);
            bottomRightTile.x += numTiles.x * Math.floor(bottomRightBound.x);
        }
        if (this.wrapVertical) {
            topLeftTile.y += numTiles.y * Math.floor(topLeftBound.y / aspectRatio);
            bottomRightTile.y += numTiles.y * Math.floor(bottomRightBound.y / aspectRatio);
        }

        return {
            topLeft: topLeftTile,
            bottomRight: bottomRightTile,
        };
    }

    /**
     * @internal
     * @private
     * @inner
     * Try to find existing cache of the tile
     * @param {OpenSeadragon.Tile} tile
     */
    _tryFindTileCacheRecord(tile: $.Tile): boolean {
        const record = this._tileCache.getCacheRecord(tile.originalCacheKey);

        if (!record) {
            return false;
        }
        tile.loading = true;
        this._setTileLoaded(tile, record.data, null, record.type);
        return true;
    }

    /**
     * @internal
     * @private
     * @inner
     * Obtains a tile at the given location.
     * @private
     * @param {Number} x
     * @param {Number} y
     * @param {Number} level
     * @param {Number} time
     * @param {Number} numTiles
     * @returns {OpenSeadragon.Tile}
     */
    _getTile(
        x: number, y: number,
        level: number,
        time: number,
        numTiles: $.Point
    ): $.Tile {
        let xMod: number,
            yMod: number,
            bounds: $.Rect,
            sourceBounds: $.Rect,
            exists: boolean,
            urlOrGetter,
            post,
            ajaxHeaders,
            tile: $.Tile;
        const tilesMatrix = this.tilesMatrix,
            tileSource = this.source;

        let matrixLevel = tilesMatrix[ level ];
        if ( !matrixLevel ) {
            tilesMatrix[ level ] = matrixLevel = {};
        }
        if ( !matrixLevel[ x ] ) {
            matrixLevel[ x ] = {};
        }

        if ( !matrixLevel[ x ][ y ] || !matrixLevel[ x ][ y ].flipped !== !this.flipped ) {
            xMod    = ( numTiles.x + ( x % numTiles.x ) ) % numTiles.x;
            yMod    = ( numTiles.y + ( y % numTiles.y ) ) % numTiles.y;
            bounds  = this.getTileBounds( level, x, y );
            sourceBounds = tileSource.getTileBounds( level, xMod, yMod, true );
            exists  = tileSource.tileExists( level, xMod, yMod );
            urlOrGetter     = tileSource.getTileUrl( level, xMod, yMod );
            post    = tileSource.getTilePostData( level, xMod, yMod );

            // Headers are only applicable if loadTilesWithAjax is set
            if (this.loadTilesWithAjax) {
                ajaxHeaders = tileSource.getTileAjaxHeaders( level, xMod, yMod ) as Record<string, string>;
                // Combine tile AJAX headers with tiled image AJAX headers (if applicable)
                if ($.isPlainObject(this.ajaxHeaders)) {
                    ajaxHeaders = $.extend({}, this.ajaxHeaders, ajaxHeaders);
                }
            } else {
                ajaxHeaders = null;
            }

            tile = new $.Tile(
                level,
                x,
                y,
                bounds,
                exists,
                urlOrGetter,
                undefined,
                this.loadTilesWithAjax,
                ajaxHeaders,
                sourceBounds,
                post,
                // A url getter is passed on as is, as before.
                tileSource.getTileHashKey(level, xMod, yMod, urlOrGetter as string, ajaxHeaders, post)
            );

            if (this.getFlip()) {
                if (xMod === 0) {
                    tile.isRightMost = true;
                }
            } else {
                if (xMod === numTiles.x - 1) {
                    tile.isRightMost = true;
                }
            }

            if (yMod === numTiles.y - 1) {
                tile.isBottomMost = true;
            }

            tile.flipped = this.flipped;

            matrixLevel[ x ][ y ] = tile;
        } else {
            tile = matrixLevel[ x ][ y ];
        }
        tile.lastTouchTime = time;

        return tile;
    }

    /**
     * @internal
     * Dispatch a job to the ImageLoader to load the Image for a Tile.
     * @private
     * @param {OpenSeadragon.Tile} tile
     * @param {Number} time
     */
    _loadTile(tile: $.Tile, time: number ): void {
        tile.loading = true;
        tile.tiledImage = this;

        if (!this._imageLoader.addJob({
            src: tile.getUrl(),
            tile: tile,
            source: this.source,
            postData: tile.postData,
            loadWithAjax: tile.loadWithAjax,
            ajaxHeaders: tile.ajaxHeaders as Record<string, string> | null,
            crossOriginPolicy: this.crossOriginPolicy,
            ajaxWithCredentials: this.ajaxWithCredentials,
            callback: ( data, errorMsg, tileRequest, dataType, tries ) => {
                this._onTileLoad( tile, time, data, errorMsg as string, tileRequest, dataType as string, tries );
            },
            abort: function() {
                tile.loading = false;
            }
        })) {
            /**
             * Triggered if tile load job was added to a full queue.
             * This allows to react upon e.g. network not being able to serve the tiles fast enough.
             * @event job-queue-full
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Tile} tile - The tile that failed to load.
             * @property {OpenSeadragon.TiledImage} tiledImage - The tiled image the tile belongs to.
             * @property {number} time - The time in milliseconds when the tile load began.
             */
            this.viewer.raiseEvent("job-queue-full", {
                tile: tile,
                tiledImage: this,
                time: time,
            });
        }
    }

    /**
     * @internal
     * Callback fired when a Tile's Image finished downloading.
     * @private
     * @param {OpenSeadragon.Tile} tile
     * @param {Number} time
     * @param {*} data image data
     * @param {String} errorMsg
     * @param {XMLHttpRequest} tileRequest
     * @param {String} [dataType=undefined] data type, derived automatically if not set
     * @param {number} tries - The number of times the tile has been retried.
     */
    _onTileLoad( tile: $.Tile, time: number, data: unknown, errorMsg: string, tileRequest: XMLHttpRequest | null,
        dataType: string, tries: number ): void {
        //data is set to null on error by image loader, allow custom falsey values (e.g. 0)
        if ( data === null || data === undefined ) {
            $.console.error( "Tile %s failed to load: %s - error: %s", tile, tile.getUrl(), errorMsg );
            /**
             * Triggered when a tile fails to load.
             *
             * @event tile-load-failed
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Tile} tile - The tile that failed to load.
             * @property {OpenSeadragon.TiledImage} tiledImage - The tiled image the tile belongs to.
             * @property {number} time - The time in milliseconds when the tile load began.
             * @property {string} message - The error message.
             * @property {number} tries - The number of times the tile has been retried.
             * @property {boolean} maxReached - Whether the maximum number of retries has been reached.
             * @property {XMLHttpRequest} tileRequest - The XMLHttpRequest used to load the tile if available.
             */
            this.viewer.raiseEvent("tile-load-failed", {
                tile: tile,
                tiledImage: this,
                time: time,
                message: errorMsg,
                tileRequest: tileRequest,
                tries: tries,
                maxReached: this.viewer.tileRetryMax === 0 ? true : tries >= this.viewer.tileRetryMax
            });
            tile.loading = false;
            tile.exists = false;
            return;
        } else {
            tile.exists = true;
        }

        if ( time < this.lastResetTime ) {
            $.console.warn( "Ignoring tile %s loaded before reset: %s", tile, tile.getUrl() );
            tile.loading = false;
            return;
        }

        if (this.originalDataType) {
            // First fetch conversion path to ensure safe conversion and to deduce target type it chooses as optimal one
            const conversion = $.converter.getConversionPath(dataType, this.originalDataType);
            if (conversion) {
                const desiredType = $.converter.getConversionPathFinalType(conversion);
                $.converter.convert(tile, data, dataType, desiredType as string).then(newData => {
                    this._setTileLoaded(tile, newData, tileRequest, desiredType as string);
                }).catch(e => {
                    $.console.warn("Failed to satisfy original type [%s] %s from %s: %s", desiredType, tile, dataType, e);
                    this._setTileLoaded(tile, data, tileRequest, dataType);
                });
            } else {
                $.console.warn( "Ignoring default base tile data type %s: no conversion possible from %s", this.originalDataType, dataType);
                this._setTileLoaded(tile, data, tileRequest, dataType);
            }
        } else {
            this._setTileLoaded(tile, data, tileRequest, dataType);
        }
    }

    /**
     * @internal
     * @private
     * @param {OpenSeadragon.Tile} tile
     * @param {*} data image data, the data sent to ImageJob.prototype.finish(), by default an Image object,
     *   can be null: in that case, cache is assigned to a tile without further processing
     * @param {?XMLHttpRequest} tileRequest
     * @param {?String} [dataType=undefined] data type, derived automatically if not set
     */
    _setTileLoaded(tile: $.Tile, data: unknown, tileRequest: XMLHttpRequest | null, dataType: string): void {
        tile.tiledImage = this; //unloaded with tile.unload(), so we need to set it back
        // does nothing if tile.cacheKey already present

        $.console.assert(dataType !== undefined, "TileSource::downloadTileStart must return a dataType.");

        let tileCacheCreated = false;
        tile.addCache(tile.cacheKey, () => {
            tileCacheCreated = true;
            return data;
        }, dataType, false, false);

        let resolver: ((tile: $.Tile) => void) | null = null,
            increment = 0,
            eventFinished = false;

        const completionCallback = () => {
            increment--;
            if (increment > 0) {
                return;
            }
            eventFinished = true;

            //do not override true if set (false is default)
            tile.hasTransparency = tile.hasTransparency || this.source.hasTransparency(
                undefined, tile.getUrl(), tile.ajaxHeaders, tile.postData
            );
            tile.loading = false;
            tile.loaded = true;
            this.redraw();
            (resolver as (tile: $.Tile) => void)(tile);
        };

        const getCompletionCallback = () => {
            if (eventFinished) {
                $.console.error("Event 'tile-loaded' argument getCompletionCallback must be called synchronously. " +
                    "Its return value should be called asynchronously.");
            }
            increment++;
            return completionCallback;
        };

        const markTileAsReady = () => {
            const fallbackCompletion = getCompletionCallback();

            /**
             * Triggered when a tile has just been loaded in memory. That means that the
             * image has been downloaded and can be modified before being drawn to the canvas.
             * This event is _awaiting_, it supports asynchronous functions or functions that return a promise.
             *
             * @event tile-loaded
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {Image|*} image - The image (data) of the tile. Deprecated.
             * @property {*} data image data, the data sent to ImageJob.prototype.finish(),
             *   by default an Image object. Deprecated
             * @property {String} dataType type of the data
             * @property {OpenSeadragon.TiledImage} tiledImage - The tiled image of the loaded tile.
             * @property {OpenSeadragon.Tile} tile - The tile which has been loaded.
             * @property {XMLHttpRequest} tileRequest - The AJAX request that loaded this tile (if applicable).
             * @property {OpenSeadragon.Promise} - Promise resolved when the tile gets fully loaded.
             *   NOTE: DO NOT await the promise in the handler: you will create a deadlock!
             * @property {function} getCompletionCallback - deprecated
             */
            this.viewer.raiseEventAwaiting("tile-loaded", {
                tile: tile,
                tiledImage: this,
                tileRequest: tileRequest,
                promise: new $.Promise<$.Tile>(resolve => {
                    resolver = resolve;
                }),
                get image() {
                    $.console.error("[tile-loaded] event 'image' has been deprecated. Use 'tile-invalidated' event to modify data instead.");
                    return data;
                },
                get data() {
                    $.console.error("[tile-loaded] event 'data' has been deprecated. Use 'tile-invalidated' event to modify data instead.");
                    return data;
                },
                getCompletionCallback: function () {
                    $.console.error("[tile-loaded] getCompletionCallback is deprecated: it introduces race conditions: " +
                        "use async event handlers instead, execution order is deducted by addHandler(...) priority argument.");
                    return getCompletionCallback();
                },
            }).catch(() => {
                $.console.error("[tile-loaded] event finished with failure: there might be a problem with a plugin you are using.");
            }).then(fallbackCompletion);
        };


        if (tileCacheCreated) {
            // setting invalidation tstamp to 1 makes sure any update gets applied later on
            this.viewer.world.requestTileInvalidateEvent([tile], undefined, false, true, true).then(markTileAsReady).catch(markTileAsReady);
        } else {
            const origCache = tile.getCache(tile.originalCacheKey) as $.CacheRecord;
            // First, ensure we really are ready to draw the tile
            const ensureValidDrawerType = (cache: $.CacheRecord): Promise<unknown> => {
                if (this.viewer.isDestroyed()) {
                    return $.Promise.resolve();
                }
                const drawer = this.getDrawer();
                if (!cache.isUsableForDrawer(drawer)) {
                    return cache.prepareForRendering(drawer);
                }
                return $.Promise.resolve();
            };

            // Tile-invalidated not called on each tile, but only on tiles with new data! Verify we share the main cache
            for (const t of origCache._tiles) {

                // To keep consistent, if we find main cache tile that differs from original cache key, we inherit also main cache
                if (t.cacheKey !== tile.cacheKey) {

                    // add reference also to the main cache, no matter what the other tile state has
                    // completion of the invaldate event should take care of all such tiles
                    const targetMainCache = t.getCache() as $.CacheRecord;
                    ensureValidDrawerType(targetMainCache).then(
                        () => tile.setCache(t.cacheKey, targetMainCache, true, false)
                    ).then(markTileAsReady);
                    return;
                }

                if (t.processing) {
                    // Or, if there is a processing promise, we wait for it to complete and then update the tile state.
                    t.processingPromise.then(t => {
                        const targetMainCache = t.getCache() as $.CacheRecord;
                        ensureValidDrawerType(targetMainCache).then(() => {
                            tile.setCache(t.cacheKey, targetMainCache, true, false);
                            if (!targetMainCache.loaded) {
                                return targetMainCache.await();
                            }
                            return null;
                        }).then(markTileAsReady);
                    });
                    return;
                }
            }
            ensureValidDrawerType(origCache).then(markTileAsReady);
        }
    }


    /**
     * @internal
     * Determines the 'best tiles' from the given 'last best' tiles and the
     * tile in question. Keeps the best tiles sorted according to visibility and distance.
     * @private
     *
     * @param {OpenSeadragon.Tile[]} previousBest The best tiles so far. Must be sorted. If not,
     *    call previousBest.sort(this._sortTilesComparator) first.
     * @param {OpenSeadragon.Tile} tile The new tile to consider.
     * @param {Number} maxNTiles The max number of best tiles.
     * @returns {OpenSeadragon.Tile[]} The new best tiles.
     */
    _compareTiles( previousBest: TileCandidates, tile: $.Tile, maxNTiles: number ): ($.Tile | null)[] {
        if ( !previousBest ) {
            return [tile];
        }

        let inserted = false;
        for (let tileIndex = 0; tileIndex < previousBest.length; tileIndex++) {
            const nextTile = previousBest[tileIndex];
            if (this._sortTilesComparator(nextTile, tile) > 0) {
                previousBest.splice(tileIndex, 0, tile);
                inserted = true;
                break;
            }
        }

        if (!inserted) {
            previousBest.push(tile);
        }

        if (previousBest.length > maxNTiles) {
            previousBest.pop();
        }
        return previousBest;
    }

    /**
     * @internal
     * Comparator for tile sorting according to visibility and distance.
     * @private
     *
     * @param {OpenSeadragon.Tile} a The tile a.
     * @param {OpenSeadragon.Tile} b The tile b.
     */
    _sortTilesComparator(a: $.Tile | null, b: $.Tile | null): number {
        if (a === null) {
            return 1;
        }
        if (b === null) {
            return -1;
        }
        if (a.visibility === b.visibility) {
            // sort by smallest squared distance
            return (a.squaredDistance as number) - (b.squaredDistance as number);
        }
        // sort by largest visibility value
        return (b.visibility as number) - (a.visibility as number);
    }

    /**
     * @internal
     * To avoid repeatedly creating arrays for each frame, we cache them.
     * @param {any} key
     * @param {Number} [length=undefined]
     * @private
     */
    _getCachedArray<T = unknown>(key: string | number, length: number | undefined = undefined): T[] {
        let arr = this._arrayCacheMap[key];
        if (!arr) {
            if (length !== undefined) {
                arr = this._arrayCacheMap[key] = new Array(length);
            } else {
                arr = this._arrayCacheMap[key] = [];
            }
        } else if (length !== undefined) {
            arr.length = length;
        }
        return arr as T[];
    }

    /**
     * @internal
     * Returns true if the given tile provides coverage to lower-level tiles of
     * lower resolution representing the same content. If neither x nor y is
     * given, returns true if the entire visible level provides coverage.
     *
     * Note that out-of-bounds tiles provide coverage in this sense, since
     * there's no content that they would need to cover. Tiles at non-existent
     * levels that are within the image bounds, however, do not.
     * @private
     *
     * @param {Object} coverage - A '3d' dictionary [level][x][y] --> Boolean.
     * @param {Number} level - The resolution level of the tile.
     * @param {Number} x - The X position of the tile.
     * @param {Number} y - The Y position of the tile.
     * @returns {Boolean}
     */
    _providesCoverage( coverage: Coverage, level: number, x?: number, y?: number ): boolean {
        let rows;
        let cols;
        let i: string, j: string;

        if ( !coverage[ level ] ) {
            return false;
        }

        if ( x === undefined || y === undefined ) {
            rows = coverage[ level ];
            for ( i in rows ) {
                if ( Object.prototype.hasOwnProperty.call( rows, i ) ) {
                    cols = rows[ i ];
                    for ( j in cols ) {
                        if ( Object.prototype.hasOwnProperty.call( cols, j ) && !cols[ j ] ) {
                            return false;
                        }
                    }
                }
            }

            return true;
        }

        return (
            coverage[ level ][ x] === undefined ||
            coverage[ level ][ x ][ y ] === undefined ||
            coverage[ level ][ x ][ y ] === true
        );
    }

    /**
     * @internal
     * Returns true if the given tile is completely covered by higher-level
     * tiles of higher resolution representing the same content. If neither x
     * nor y is given, returns true if the entire visible level is covered.
     * @private
     *
     * @param {Object} coverage - A '3d' dictionary [level][x][y] --> Boolean.
     * @param {Number} level - The resolution level of the tile.
     * @param {Number} x - The X position of the tile.
     * @param {Number} y - The Y position of the tile.
     * @returns {Boolean}
     */
    _isCovered( coverage: Coverage, level: number, x?: number, y?: number ): boolean {
        // Whole-level shortcut: if every tile at level+1 provides coverage,
        // then level is completely covered by higher-resolution content.
        if ( x === undefined || y === undefined ) {
            return this._providesCoverage( coverage, level + 1 );
        }

        const nextLevel = level + 1;

        // No finer level -> nothing can cover this tile.
        if (nextLevel > this.source.maxLevel) {
            return false;
        }

        // If we don't even have a coverage map for the finer level yet,
        // we conservatively assume it's not covered.
        if (!coverage[nextLevel]) {
            return false;
        }

        // Geometric bounds of this tile in tiled-image normalized coordinates.
        const parentBounds = this.getTileBounds(level, x, y);

        let covered = true;

        // Visit all tiles at the next level that intersect this parent tile's area.
        // _visitTiles handles wrap and flip consistently with how coverage indices
        // are generated in _updateLevel.
        this._visitTiles(nextLevel, parentBounds, (childX, childY) => {
            if (!this._providesCoverage(coverage, nextLevel, childX, childY)) {
                covered = false;
            }
            return covered;
        });

        return covered;
    }

    /**
     * @internal
     * Sets whether the given tile provides coverage or not.
     * @private
     *
     * @param {Object} coverage - A '3d' dictionary [level][x][y] --> Boolean.
     * @param {Number} level - The resolution level of the tile.
     * @param {Number} x - The X position of the tile.
     * @param {Number} y - The Y position of the tile.
     * @param {Boolean} covers - Whether the tile provides coverage.
     */
    _setCoverage( coverage: Coverage, level: number, x: number, y: number, covers: boolean ): void {
        if ( !coverage[ level ] ) {
            $.console.warn(
                "Setting coverage for a tile before its level's coverage has been reset: %s",
                level
            );
            return;
        }

        if ( !coverage[ level ][ x ] ) {
            coverage[ level ][ x ] = {};
        }

        coverage[ level ][ x ][ y ] = covers;
    }

    /**
     * @internal
     * Resets coverage information for the given level. This should be called
     * after every draw routine. Note that at the beginning of the next draw
     * routine, coverage for every visible tile should be explicitly set.
     * @private
     *
     * @param {Object} coverage - A '3d' dictionary [level][x][y] --> Boolean.
     * @param {Number} level - The resolution level of tiles to completely reset.
     */
    _resetCoverage( coverage: Coverage, level: number ): void {
        coverage[ level ] = {};
    }

    /**
     * @internal
     * See {@link forEachVisibleTile}; for the tests (and the W3 experiment).
     */
    static forEachVisibleTile = forEachVisibleTile;

    /**
     * @internal
     * See {@link computeVisibleTiles}; for the tests (and the W3 experiment).
     */
    static computeVisibleTiles = computeVisibleTiles;
}

keepEs5PrototypeShape(TiledImage);
keepAccessorsEnumerable(TiledImage);

$.TiledImage = TiledImage;


/**
 * @private
 * @inner
 * Visits the tiles of one level that a draw area touches. A pure function of
 * its parameters (it calls only `tileBounds` and `visit`): the level choice
 * around it depends on tile coverage, that is on load state, so the pure
 * boundary is per level.
 * @param {Object} params
 * @param {OpenSeadragon.Rect} params.area - The area, in the tiled image's
 *   normalized coordinates (image width 1); may be rotated.
 * @param {{x: Number, y: Number}} params.topLeftTile - The tile at the area's
 *   top left corner (from the bounding box; outside the grid when wrapping).
 * @param {{x: Number, y: Number}} params.bottomRightTile - The tile at its
 *   bottom right corner.
 * @param {{x: Number, y: Number}} params.numTiles - The level's tile counts.
 * @param {Boolean} params.flip - Whether the image is flipped horizontally.
 * @param {Boolean} params.wrapHorizontal - Whether it wraps horizontally.
 * @param {Function} params.tileBounds - (x, y) → the tile's bounds
 *   ({@link OpenSeadragon.Rect}, normalized coordinates), x already flipped.
 * @param {Function} visit - (x, y, total) for each tile, x flipped; total is
 *   the tile count of the corner box. Returning false stops the visit.
 * @returns {Boolean} false if `visit` stopped it, otherwise true.
 */
function forEachVisibleTile(params: VisibleTilesParams,
                            visit: (x: number, y: number, total: number) => boolean | void): boolean {
    const area = params.area;
    const numberOfTiles = params.numTiles;
    const flip = params.flip;
    const range = visibleTileRange(params);
    const left = range.left;
    const top = range.top;
    const right = range.right;
    const bottom = range.bottom;
    const numTiles = range.total;

    // Rect.intersection clips arbitrary rotated rectangles and allocates heavily, so use a plain
    // box overlap test when nothing is rotated. Zero-size areas stay on the general path because
    // its containsPoint ignores the zero-length axis, which a box test would not.
    const axisAligned = area.degrees === 0 && area.width > 0 && area.height > 0;
    const areaRight = area.x + area.width;
    const areaBottom = area.y + area.height;

    for (let x = left; x <= right; x++) {
        for (let y = top; y <= bottom; y++) {
            let flippedX;
            if (flip) {
                const xMod = ( numberOfTiles.x + ( x % numberOfTiles.x ) ) % numberOfTiles.x;
                flippedX = x + numberOfTiles.x - xMod - xMod - 1;
            } else {
                flippedX = x;
            }

            const tileBounds = params.tileBounds(flippedX, y);
            const visible = axisAligned ?
                tileBounds.x <= areaRight && area.x <= tileBounds.x + tileBounds.width &&
                tileBounds.y <= areaBottom && area.y <= tileBounds.y + tileBounds.height :
                area.intersection(tileBounds) !== null;
            if (!visible) {
                // This tile is not in the draw area
                continue;
            }

            // If visit returns false, we exit all loops immediately
            if (visit(flippedX, y, numTiles) === false) {
                return false;
            }
        }
    }
    return true;
}

/**
 * @private
 * @inner
 * The column and row range {@link forEachVisibleTile} scans, and its tile count.
 * @param {Object} params - See {@link forEachVisibleTile}.
 * @returns {{left: Number, top: Number, right: Number, bottom: Number, total: Number}}
 */
function visibleTileRange(params: VisibleTilesParams): { left: number; top: number; right: number; bottom: number; total: number } {
    let right = params.bottomRightTile.x;
    const left = params.topLeftTile.x;
    const top = params.topLeftTile.y;
    const bottom = params.bottomRightTile.y;
    if (params.flip) {
        // The right-most tile can be narrower than the others. When flipped,
        // this tile is now on the left. Because it is narrower than the normal
        // left-most tile, the subsequent tiles may not be wide enough to completely
        // fill the viewport. Fix this by rendering an extra column of tiles. If we
        // are not wrapping, make sure we never render more than the number of tiles
        // in the image.
        right += 1;
        if (!params.wrapHorizontal) {
            right = Math.min(right, params.numTiles.x - 1);
        }
    }
    return {
        left: left,
        top: top,
        right: right,
        bottom: bottom,
        total: Math.max(0, (right - left) * (bottom - top))
    };
}

/**
 * @private
 * @inner
 * The tiles of one level that a draw area touches, in visiting order (see
 * {@link forEachVisibleTile} for the parameters). The W3 boundary.
 * @param {Object} params
 * @returns {{tiles: Array<{x: Number, y: Number}>, total: Number}} The
 *   visible tiles (x flipped) and the tile count of the corner box.
 */
function computeVisibleTiles(params: VisibleTilesParams): { tiles: { x: number; y: number }[]; total: number } {
    const tiles: { x: number; y: number }[] = [];
    forEachVisibleTile(params, function(x, y) {
        tiles.push({ x: x, y: y });
    });
    return { tiles: tiles, total: visibleTileRange(params).total };
}
