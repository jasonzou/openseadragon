/*
 * OpenSeadragon - CanvasDrawer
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
 * A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
import $ from "./openseadragon";
import { DrawerBase, type DrawerConstructorParameters } from "./drawerbase";
import { keepEs5PrototypeShape } from "./internal/inherit";

/** The drawer options this drawer additionally reads. */
interface CanvasDrawerOptions {
    /** See imageSmoothingEnabled in {@link OpenSeadragon.Options}. */
    imageSmoothingEnabled?: boolean;
}

/** Options of _offsetForRotation. */
interface RotationOptions {
    /** Rotation in degrees. */
    degrees: number;
    /** Rotation center; the canvas center when omitted. */
    point?: $.Point;
    /** Whether to use the sketch canvas. */
    useSketch?: boolean;
    saveContext?: boolean;
}

/** Options of _flip. */
interface FlipOptions {
    /** Flip axis; the canvas center when omitted. */
    point?: $.Point;
    /** Whether to use the sketch canvas. */
    useSketch?: boolean;
}

/**
 * @class CanvasDrawer
 * @classdesc Default implementation of CanvasDrawer for an {@link OpenSeadragon.Viewer}.
 * @param {Object} options - Options for this Drawer.
 * @param {OpenSeadragon.Viewer} options.viewer - The Viewer that owns this Drawer.
 * @param {OpenSeadragon.Viewport} options.viewport - Reference to Viewer viewport.
 * @param {Element} options.element - Parent element.
 * @param {Number} [options.debugGridColor] - See debugGridColor in {@link OpenSeadragon.Options} for details.
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.DrawerBase
 */
export class CanvasDrawer extends DrawerBase{
    /** @internal 2d drawing context for {@link OpenSeadragon.CanvasDrawer#canvas}. */
    declare context: CanvasRenderingContext2D;
    /** @internal Sketch canvas used to temporarily draw tiles which cannot be drawn directly
     * to the main canvas due to opacity. Lazily initialized. */
    declare sketchCanvas: HTMLCanvasElement | null;
    /** @internal */
    declare sketchContext: CanvasRenderingContext2D | null;
    /** @internal Image smoothing for canvas rendering (only if canvas is used).
     * Canvas default is "true", so this will only be changed if user specifies "false" in the options or via setImageSmoothinEnabled. */
    declare _imageSmoothingEnabled: boolean;

    constructor(options: DrawerConstructorParameters) {
        super(options);

        /**
         * The HTML element (canvas) that this drawer uses for drawing
         * @member {Element} canvas
         * @memberof OpenSeadragon.CanvasDrawer#
         */

        /**
         * The parent element of this Drawer instance, passed in when the Drawer was created.
         * The parent of {@link OpenSeadragon.WebGLDrawer#canvas}.
         * @member {Element} container
         * @memberof OpenSeadragon.CanvasDrawer#
         */

        /**
         * 2d drawing context for {@link OpenSeadragon.CanvasDrawer#canvas}.
         * @member {Object} context
         * @memberof OpenSeadragon.CanvasDrawer#
         * @private
         */
        this.context = this.canvas.getContext('2d') as CanvasRenderingContext2D;

        // Sketch canvas used to temporarily draw tiles which cannot be drawn directly
        // to the main canvas due to opacity. Lazily initialized.
        this.sketchCanvas = null;
        this.sketchContext = null;

        // Image smoothing for canvas rendering (only if canvas is used).
        // Canvas default is "true", so this will only be changed if user specifies "false" in the options or via setImageSmoothinEnabled.
        const drawerOptions = this.options as CanvasDrawerOptions;
        this._imageSmoothingEnabled = drawerOptions.imageSmoothingEnabled !== undefined ?
            !!drawerOptions.imageSmoothingEnabled : true;

        // Since the tile-drawn and tile-drawing events are fired by this drawer, make sure handlers can be added for them
        this.viewer.allowEventHandler("tile-drawn");
        this.viewer.allowEventHandler("tile-drawing");

    }

    /**
     * @param {Object} options - Options for this drawer.
     * @returns {Boolean} true if canvas is supported by the browser, otherwise false
     */
    static override isSupported(options?: unknown): boolean {
        return $.supportsCanvas;
    }

    override getType(): string {
        return 'canvas';
    }

    override getSupportedDataFormats(): string[] {
        return ["context2d"];
    }

    /**
     * create the HTML element (e.g. canvas, div) that the image will be drawn into
     * @returns {Element} the canvas to draw into
     * @private
     */
    /** @internal */
    override _createDrawingElement(): HTMLCanvasElement {
        const canvas = $.makeNeutralElement("canvas") as HTMLCanvasElement;
        const viewportSize = this._calculateCanvasSize();
        canvas.width = viewportSize.x;
        canvas.height = viewportSize.y;
        return canvas;
    }

    /**
     * Draws the TiledImages
     */
    override draw(tiledImages: $.TiledImage[]): void {
        this._prepareNewFrame(); // prepare to draw a new frame
        if(this.viewer.viewport.getFlip() !== this._viewportFlipped){
            this._flip();
        }
        for(const tiledImage of tiledImages){
            if (tiledImage.hasContentToDraw()) {
                this._drawTiles(tiledImage);
            }
        }
    }

    /**
     * @returns {Boolean} True - rotation is supported.
     */
    override canRotate(): boolean {
        return true;
    }

    /**
     * Destroy the drawer (unload current loaded tiles)
     */
    override destroy(): void {
        super.destroy();
        //force unloading of current canvas (1x1 will be gc later, trick not necessarily needed)
        this.canvas.width  = 1;
        this.canvas.height = 1;
        this.sketchCanvas = null;
        this.sketchContext = null;
        this.container.removeChild(this.canvas);
    }

    /**
     * @param {TiledImage} tiledImage the tiled image that is calling the function
     * @returns {Boolean} Whether this drawer requires enforcing minimum tile overlap to avoid showing seams.
     * @private
     */
    override minimumOverlapRequired(tiledImage: $.TiledImage): boolean {
        return true;
    }


    /**
     * Turns image smoothing on or off for this viewer. Note: Ignored in some (especially older) browsers that do not support this property.
     *
     * @function
     * @param {Boolean} [imageSmoothingEnabled] - Whether or not the image is
     * drawn smoothly on the canvas; see imageSmoothingEnabled in
     * {@link OpenSeadragon.Options} for more explanation.
     */
    override setImageSmoothingEnabled(imageSmoothingEnabled?: boolean): void {
        this._imageSmoothingEnabled = !!imageSmoothingEnabled;
        this._applyImageSmoothingEnabled();
        this.viewer.forceRedraw();
    }

    /**
     * Draw a rectangle onto the canvas
     * @param {Rect} rect
     */
    override drawDebuggingRect(rect: $.Rect): void {
        const context = this.context;
        context.save();
        context.lineWidth = 2 * $.pixelDensityRatio;
        context.strokeStyle = this.debugGridColor[0];
        context.fillStyle = this.debugGridColor[0];

        context.strokeRect(
            rect.x * $.pixelDensityRatio,
            rect.y * $.pixelDensityRatio,
            rect.width * $.pixelDensityRatio,
            rect.height * $.pixelDensityRatio
        );

        context.restore();
    }

    /**
     * Test whether the current context is flipped or not
     * @private
     */
    /** @internal */
    get _viewportFlipped(): boolean {
        return this.context.getTransform().a < 0;
    }

    /**
     * Fires the tile-drawing event.
     * @private
     */
    /** @internal */
    _raiseTileDrawingEvent(tiledImage: $.TiledImage, context: CanvasRenderingContext2D, tile: $.Tile, rendered: CanvasRenderingContext2D): void {
        if (!this.viewer.numberOfHandlers('tile-drawing')) {
            return;
        }
        /**
         * This event is fired just before the tile is drawn giving the application a chance to alter the image.
         *
         * NOTE: This event is only fired when the 'canvas' drawer is being used
         *
         * @event tile-drawing
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {OpenSeadragon.Tile} tile - The Tile being drawn.
         * @property {OpenSeadragon.TiledImage} tiledImage - Which TiledImage is being drawn.
         * @property {CanvasRenderingContext2D} context - The HTML canvas context being drawn into.
         * @property {CanvasRenderingContext2D} rendered - The HTML canvas context containing the tile imagery.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.viewer.raiseEvent('tile-drawing', {
            tiledImage: tiledImage,
            context: context,
            tile: tile,
            rendered: rendered
        });
    }

    /**
     * Clears the Drawer so it's ready to draw another frame.
     * @private
     *
     */
    /** @internal */
    _prepareNewFrame(): void {
        const viewportSize = this._calculateCanvasSize();
        if( this.canvas.width !== viewportSize.x ||
            this.canvas.height !== viewportSize.y ) {
            this.canvas.width = viewportSize.x;
            this.canvas.height = viewportSize.y;
            if ( this.sketchCanvas !== null ) {
                const sketchCanvasSize = this._calculateSketchCanvasSize();
                this.sketchCanvas.width = sketchCanvasSize.x;
                this.sketchCanvas.height = sketchCanvasSize.y;
            }
            this._applyImageSmoothingEnabled();
        }
        this._clear();
    }

    /**
     * @private
     * @param {Boolean} useSketch Whether to clear sketch canvas or main canvas
     * @param {Rect} [bounds] The rectangle to clear
     */
    /** @internal */
    _clear(useSketch?: boolean, bounds?: $.Rect): void {
        const context = this._getContext(useSketch);
        if (bounds) {
            context.clearRect(bounds.x, bounds.y, bounds.width, bounds.height);
        } else {
            const canvas = context.canvas;
            context.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

    /**
     * Draws a TiledImage.
     * @private
     *
     */
    /** @internal */
    _drawTiles( tiledImage: $.TiledImage ): void {
        // Keep DrawTileInfo[]; mapping to Tile[] every image every frame was pure GC.
        const tilesToDraw = tiledImage.getTilesToDraw();
        if (tiledImage.opacity === 0 || (tilesToDraw.length === 0 && !tiledImage.placeholderFillStyle)) {
            return;
        }

        let tile: $.Tile | undefined = tilesToDraw[0] && tilesToDraw[0].tile;
        let useSketch;

        if (tile) {
            useSketch = tiledImage.opacity < 1 ||
                (tiledImage.compositeOperation && tiledImage.compositeOperation !== 'source-over') ||
                (!tiledImage._isBottomItem() &&
                tiledImage.source.hasTransparency(null, tile.getUrl(), tile.ajaxHeaders, tile.postData));
        }

        let sketchScale: number | undefined;
        let sketchTranslate: $.Point | undefined;

        const zoom = this.viewport.getZoom(true);
        const imageZoom = tiledImage.viewportToImageZoom(zoom);

        if (tile && tilesToDraw.length > 1 &&
            imageZoom > tiledImage.smoothTileEdgesMinZoom &&
            !tiledImage.iOSDevice &&
            tiledImage.getRotation(true) % 360 === 0 ){ // TODO: support tile edge smoothing with tiled image rotation.
            // When zoomed in a lot (>100%) the tile edges are visible.
            // So we have to composite them at ~100% and scale them up together.
            // Note: Disabled on iOS devices per default as it causes a native crash
            useSketch = true;

            const context = this.getDataToDraw(tile);
            if (context) {
                sketchScale = context.canvas.width / ((tile.size as $.Point).x * $.pixelDensityRatio);
            } else {
                sketchScale = 1;
            }
            sketchTranslate = tile.getTranslationForEdgeSmoothing(sketchScale,
                this._getCanvasSize(false),
                this._getCanvasSize(true));
        }

        let bounds;
        if (useSketch) {
            if (!sketchScale) {
                // Except when edge smoothing, we only clean the part of the
                // sketch canvas we are going to use for performance reasons.
                bounds = this.viewport.viewportToViewerElementRectangle(
                    tiledImage.getClippedBounds(true))
                    .getIntegerBoundingBox();

                bounds = bounds.times($.pixelDensityRatio);
            }
            this._clear(true, bounds);
        }

        // When scaling, we must rotate only when blending the sketch canvas to
        // avoid interpolation
        if (!sketchScale) {
            this._setRotations(tiledImage, useSketch);
        }

        let usedClip = false;
        if ( tiledImage._clip ) {
            this._saveContext(useSketch);

            let box = tiledImage.imageToViewportRectangle(tiledImage._clip, true);
            box = box.rotate(-tiledImage.getRotation(true), tiledImage._getRotationPoint(true));
            let clipRect = this.viewportToDrawerRectangle(box);
            if (sketchScale) {
                clipRect = clipRect.times(sketchScale);
            }
            if (sketchTranslate) {
                clipRect = clipRect.translate(sketchTranslate);
            }
            this._setClip(clipRect, useSketch);

            usedClip = true;
        }

        if (tiledImage._croppingPolygons) {
            if(!usedClip){
                this._saveContext(useSketch);
            }
            try {
                const polygons = tiledImage._croppingPolygons.map(polygon => {
                    return polygon.map(coord => {
                        const point = tiledImage
                            .imageToViewportCoordinates(coord.x, coord.y, true)
                            .rotate(-tiledImage.getRotation(true), tiledImage._getRotationPoint(true));
                        let clipPoint = this.viewportCoordToDrawerCoord(point);
                        if (sketchScale) {
                            clipPoint = clipPoint.times(sketchScale);
                        }
                        if (sketchTranslate) { // mostly fixes #2312
                            clipPoint = clipPoint.plus(sketchTranslate);
                        }
                        return clipPoint;
                    });
                });
                this._clipWithPolygons(polygons, useSketch);
            } catch (e) {
                $.console.error(e);
            }
            usedClip = true;
        }

        if ( tiledImage.placeholderFillStyle && tiledImage._hasOpaqueTile === false ) {
            let placeholderRect = this.viewportToDrawerRectangle(tiledImage.getBoundsNoRotate(true));
            if (sketchScale) {
                placeholderRect = placeholderRect.times(sketchScale);
            }
            if (sketchTranslate) {
                placeholderRect = placeholderRect.translate(sketchTranslate);
            }

            let fillStyle;
            if ( typeof tiledImage.placeholderFillStyle === "function" ) {
                fillStyle = tiledImage.placeholderFillStyle(tiledImage, this.context);
            }
            else {
                fillStyle = tiledImage.placeholderFillStyle;
            }

            this._drawRectangle(placeholderRect, fillStyle, useSketch);
        }

        const subPixelRoundingRule = determineSubPixelRoundingRule(tiledImage.subPixelRoundingForTransparency);

        let shouldRoundPositionAndSize = false;

        if (subPixelRoundingRule === $.SUBPIXEL_ROUNDING_OCCURRENCES.ALWAYS) {
            shouldRoundPositionAndSize = true;
        } else if (subPixelRoundingRule === $.SUBPIXEL_ROUNDING_OCCURRENCES.ONLY_AT_REST) {
            shouldRoundPositionAndSize = !(this.viewer && this.viewer.isAnimating());
        }

        // Iterate over the tiles to draw, and draw them
        for (let i = 0; i < tilesToDraw.length; i++) {
            tile = tilesToDraw[ i ].tile;
            this._drawTile( tile, tiledImage, useSketch, sketchScale,
                sketchTranslate, shouldRoundPositionAndSize, tiledImage.source );

            if (this.viewer && this.viewer.numberOfHandlers('tile-drawn')) {
                /**
                 * Raised when a tile is drawn to the canvas. Only valid for
                 * context2d and html drawers.
                 *
                 * @event tile-drawn
                 * @memberof OpenSeadragon.Viewer
                 * @type {object}
                 * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
                 * @property {OpenSeadragon.TiledImage} tiledImage - Which TiledImage is being drawn.
                 * @property {OpenSeadragon.Tile} tile
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.viewer.raiseEvent( 'tile-drawn', {
                    tiledImage: tiledImage,
                    tile: tile
                });
            }
        }

        if ( usedClip ) {
            this._restoreContext( useSketch );
        }

        if (!sketchScale) {
            if (tiledImage.getRotation(true) % 360 !== 0) {
                this._restoreRotationChanges(useSketch);
            }
            if (this.viewport.getRotation(true) % 360 !== 0) {
                this._restoreRotationChanges(useSketch);
            }
        }

        if (useSketch) {
            if (sketchScale) {
                this._setRotations(tiledImage);
            }
            this.blendSketch({
                opacity: tiledImage.opacity,
                scale: sketchScale,
                translate: sketchTranslate,
                compositeOperation: tiledImage.compositeOperation,
                bounds: bounds
            });
            if (sketchScale) {
                if (tiledImage.getRotation(true) % 360 !== 0) {
                    this._restoreRotationChanges(false);
                }
                if (this.viewport.getRotation(true) % 360 !== 0) {
                    this._restoreRotationChanges(false);
                }
            }
        }

        // Tile[] only when debug mode or someone listens — avoid a per-image map otherwise.
        const needTileArray = tiledImage.debugMode ||
            (this.viewer && this.viewer.numberOfHandlers('tiled-image-drawn') > 0);
        if (needTileArray) {
            const lastDrawn = tilesToDraw.map(info => info.tile);
            this._drawDebugInfo( tiledImage, lastDrawn );
            this._raiseTiledImageDrawnEvent(tiledImage, lastDrawn);
        }
    }

    /**
     * Draws special debug information for a TiledImage if in debug mode.
     * @private
     * @param {TiledImage} tiledImage - The tiled image being drawn.
     * @param {Tile[]} lastDrawn - An unordered list of Tiles drawn last frame.
     */
    /** @internal */
    _drawDebugInfo( tiledImage: $.TiledImage, lastDrawn: $.Tile[] ): void {
        if( tiledImage.debugMode ) {
            for ( let i = lastDrawn.length - 1; i >= 0; i-- ) {
                const tile = lastDrawn[ i ];
                try {
                    this._drawDebugInfoOnTile(tile, lastDrawn.length, i, tiledImage);
                } catch(e) {
                    $.console.error(e);
                }
            }
        }
    }

    /**
     * This function will create multiple polygon paths on the drawing context by provided polygons,
     * then clip the context to the paths.
     * @private
     * @param {Point[][]} polygons - an array of polygons. A polygon is an array of Point
     * @param {Boolean} useSketch - Whether to use the sketch canvas or not.
     */
    /** @internal */
    _clipWithPolygons (polygons: $.Point[][], useSketch?: boolean): void {
        const context = this._getContext(useSketch);
        context.beginPath();
        for(const polygon of polygons){
            for(const [i, coord] of polygon.entries() ){
                context[i === 0 ? 'moveTo' : 'lineTo'](coord.x, coord.y);
            }
        }

        context.clip();
    }

    /**
     * Draws the given tile.
     * @private
     * @param {Tile} tile - The tile to draw.
     * @param {TiledImage} tiledImage - The tiled image being drawn.
     * @param {Boolean} useSketch - Whether to use the sketch canvas or not.
     * where <code>rendered</code> is the context with the pre-drawn image.
     * @param {Float} [scale=1] - Apply a scale to tile position and size. Defaults to 1.
     * @param {Point} [translate] A translation vector to offset tile position
     * @param {Boolean} [shouldRoundPositionAndSize] - Tells whether to round
     * position and size of tiles supporting alpha channel in non-transparency
     * context.
     * @param {TileSource} source - The source specification of the tile.
     */
    /** @internal */
    _drawTile( tile: $.Tile, tiledImage: $.TiledImage, useSketch?: boolean, scale?: number, translate?: $.Point,
               shouldRoundPositionAndSize?: boolean, source?: $.TileSource): void {
        $.console.assert(tile, '[Drawer._drawTile] tile is required');
        $.console.assert(tiledImage, '[Drawer._drawTile] drawingHandler is required');

        if ( !tile.loaded ){
            $.console.warn(
                "Attempting to draw tile %s when it's not yet loaded.",
                tile.toString()
            );
            return;
        }

        const rendered = this.getDataToDraw(tile);
        if (!rendered) {
            return;
        }

        const context = this._getContext(useSketch);
        scale = scale || 1;

        // Numeric locals avoid 2–4 Point allocations per tile per frame
        // (times/plus on position and size were the hot GC path in collections).
        const density = $.pixelDensityRatio;
        const tilePos = tile.position as $.Point;
        const tileSize = tile.size as $.Point;
        let posX = tilePos.x * density;
        let posY = tilePos.y * density;
        let sizeX = tileSize.x * density;
        let sizeY = tileSize.y * density;

        context.save();

        const opacity = context.globalAlpha * (tile.opacity as number);
        context.globalAlpha = opacity;

        if (typeof scale === 'number' && scale !== 1) {
            // draw tile at a different scale
            posX *= scale;
            posY *= scale;
            sizeX *= scale;
            sizeY *= scale;
        }

        if (translate instanceof $.Point) {
            // shift tile position slightly
            posX += translate.x;
            posY += translate.y;
        }

        //if we are supposed to be rendering fully opaque rectangle,
        //ie its done fading or fading is turned off, and if we are drawing
        //an image with an alpha channel, then the only way
        //to avoid seeing the tile underneath is to clear the rectangle
        if (opacity === 1 && tile.hasTransparency) {
            if (shouldRoundPositionAndSize) {
                // Round to the nearest whole pixel so we don't get seams from overlap.
                posX = Math.round(posX);
                posY = Math.round(posY);
                sizeX = Math.round(sizeX);
                sizeY = Math.round(sizeY);
            }

            //clearing only the inside of the rectangle occupied
            //by the png prevents edge flikering
            context.clearRect(posX, posY, sizeX, sizeY);
        }

        this._raiseTileDrawingEvent(tiledImage, context, tile, rendered);

        let sourceWidth, sourceHeight;
        if (tile.sourceBounds) {
            sourceWidth = Math.min(tile.sourceBounds.width, rendered.canvas.width);
            sourceHeight = Math.min(tile.sourceBounds.height, rendered.canvas.height);
        } else {
            sourceWidth = rendered.canvas.width;
            sourceHeight = rendered.canvas.height;
        }

        context.translate(posX + sizeX / 2, 0);
        if (tile.flipped) {
            context.scale(-1, 1);
        }
        context.drawImage(
            rendered.canvas,
            0,
            0,
            sourceWidth,
            sourceHeight,
            -sizeX / 2,
            posY,
            sizeX,
            sizeY
        );

        context.restore();
    }



    /**
     * Get the context of the main or sketch canvas
     * @private
     * @param {Boolean} useSketch
     * @returns {CanvasRenderingContext2D}
     */
    /** @internal */
    _getContext( useSketch?: boolean ): CanvasRenderingContext2D {
        let context = this.context;
        if ( useSketch ) {
            if (this.sketchCanvas === null) {
                this.sketchCanvas = document.createElement( "canvas" );
                const sketchCanvasSize = this._calculateSketchCanvasSize();
                this.sketchCanvas.width = sketchCanvasSize.x;
                this.sketchCanvas.height = sketchCanvasSize.y;
                this.sketchContext = this.sketchCanvas.getContext( "2d" ) as CanvasRenderingContext2D;

                // If the viewport is not currently rotated, the sketchCanvas
                // will have the same size as the main canvas. However, if
                // the viewport get rotated later on, we will need to resize it.
                if (this.viewport.getRotation() === 0) {
                    const resizeSketchCanvas = () => {
                        if (this.viewport.getRotation() === 0) {
                            return;
                        }
                        this.viewer.removeHandler('rotate', resizeSketchCanvas);
                        const sketchCanvas = this.sketchCanvas as HTMLCanvasElement;
                        const sketchCanvasSize = this._calculateSketchCanvasSize();
                        sketchCanvas.width = sketchCanvasSize.x;
                        sketchCanvas.height = sketchCanvasSize.y;
                        // resizing a canvas resets its 2d context state, smoothing included
                        this._updateImageSmoothingEnabled(this.sketchContext as CanvasRenderingContext2D);
                    };
                    this.viewer.addHandler('rotate', resizeSketchCanvas);
                }
                this._updateImageSmoothingEnabled(this.sketchContext as CanvasRenderingContext2D);
            }
            context = this.sketchContext as CanvasRenderingContext2D;
        }
        return context;
    }

    /**
     * Save the context of the main or sketch canvas
     * @private
     * @param {Boolean} useSketch
     */
    /** @internal */
    _saveContext( useSketch?: boolean ): void {
        this._getContext( useSketch ).save();
    }

    /**
     * Restore the context of the main or sketch canvas
     * @private
     * @param {Boolean} useSketch
     */
    /** @internal */
    _restoreContext( useSketch?: boolean ): void {
        this._getContext( useSketch ).restore();
    }

    // private
    /** @internal */
    _setClip(rect: $.Rect, useSketch?: boolean): void {
        const context = this._getContext( useSketch );
        context.beginPath();
        context.rect(rect.x, rect.y, rect.width, rect.height);
        context.clip();
    }

    // private
    // used to draw a placeholder rectangle
    /** @internal */
    _drawRectangle(rect: $.Rect, fillStyle: string | CanvasGradient | CanvasPattern, useSketch?: boolean): void {
        const context = this._getContext( useSketch );
        context.save();
        context.fillStyle = fillStyle;
        context.fillRect(rect.x, rect.y, rect.width, rect.height);
        context.restore();
    }

    /**
     * Blends the sketch canvas in the main canvas.
     * @param {Object} options The options
     * @param {Float} options.opacity The opacity of the blending.
     * @param {Float} [options.scale=1] The scale at which tiles were drawn on
     * the sketch. Default is 1.
     * Use scale to draw at a lower scale and then enlarge onto the main canvas.
     * @param {Point} [options.translate] A translation vector
     * that was used to draw the tiles
     * @param {String} [options.compositeOperation] - How the image is
     * composited onto other images; see compositeOperation in
     * {@link OpenSeadragon.Options} for possible values.
     * @param {Rect} [options.bounds] The part of the sketch
     * canvas to blend in the main canvas. If specified, options.scale and
     * options.translate get ignored.
     */
    blendSketch(
        opacity: number | {
            /** The opacity of the blending. */
            opacity: number;
            /** The scale at which tiles were drawn on the sketch. Default is 1. */
            scale?: number;
            /** A translation vector that was used to draw the tiles. */
            translate?: $.Point;
            /** How the image is composited onto other images. */
            compositeOperation?: string | null;
            /** The part of the sketch canvas to blend in the main canvas. */
            bounds?: $.Rect;
        },
        scale?: number,
        translate?: $.Point,
        compositeOperation?: string | null,
    ): void {
        let options: {
            opacity: number;
            scale?: number;
            translate?: $.Point;
            compositeOperation?: string | null;
            bounds?: $.Rect;
        };
        if ($.isPlainObject(opacity)) {
            options = opacity as typeof options;
        } else {
            options = {
                opacity: opacity as number,
                scale: scale,
                translate: translate,
                compositeOperation: compositeOperation
            };
        }

        const sketchCanvas = this.sketchCanvas as HTMLCanvasElement;

        opacity = options.opacity;
        compositeOperation = options.compositeOperation;
        const bounds = options.bounds;

        this.context.save();
        this.context.globalAlpha = opacity;
        if (compositeOperation) {
            this.context.globalCompositeOperation = compositeOperation as GlobalCompositeOperation;
        }
        if (bounds) {
            // Internet Explorer, Microsoft Edge, and Safari have problems
            // when you call context.drawImage with negative x or y
            // or x + width or y + height greater than the canvas width or height respectively.
            if (bounds.x < 0) {
                bounds.width += bounds.x;
                bounds.x = 0;
            }
            if (bounds.x + bounds.width > this.canvas.width) {
                bounds.width = this.canvas.width - bounds.x;
            }
            if (bounds.y < 0) {
                bounds.height += bounds.y;
                bounds.y = 0;
            }
            if (bounds.y + bounds.height > this.canvas.height) {
                bounds.height = this.canvas.height - bounds.y;
            }

            this.context.drawImage(
                sketchCanvas,
                bounds.x,
                bounds.y,
                bounds.width,
                bounds.height,
                bounds.x,
                bounds.y,
                bounds.width,
                bounds.height
            );
        } else {
            scale = options.scale || 1;
            translate = options.translate;
            const position = translate instanceof $.Point ?
                translate : new $.Point(0, 0);

            let widthExt = 0;
            let heightExt = 0;
            if (translate) {
                const widthDiff = sketchCanvas.width - this.canvas.width;
                const heightDiff = sketchCanvas.height - this.canvas.height;
                widthExt = Math.round(widthDiff / 2);
                heightExt = Math.round(heightDiff / 2);
            }
            this.context.drawImage(
                sketchCanvas,
                position.x - widthExt * scale,
                position.y - heightExt * scale,
                (this.canvas.width + 2 * widthExt) * scale,
                (this.canvas.height + 2 * heightExt) * scale,
                -widthExt,
                -heightExt,
                this.canvas.width + 2 * widthExt,
                this.canvas.height + 2 * heightExt
            );
        }
        this.context.restore();
    }

    // private
    /** @internal */
    _drawDebugInfoOnTile(tile: $.Tile, count: number, i: number, tiledImage: $.TiledImage): void {
        const position = tile.position as $.Point;
        const size = tile.size as $.Point;

        const colorIndex = this.viewer.world.getIndexOfItem(tiledImage) % this.debugGridColor.length;
        const context = this.context;
        context.save();
        context.lineWidth = 2 * $.pixelDensityRatio;
        context.font = 'small-caps bold ' + (13 * $.pixelDensityRatio) + 'px arial';
        context.strokeStyle = this.debugGridColor[colorIndex];
        context.fillStyle = this.debugGridColor[colorIndex];

        this._setRotations(tiledImage);

        if(this._viewportFlipped){
            this._flip({point: position.plus(size.divide(2))});
        }

        context.strokeRect(
            position.x * $.pixelDensityRatio,
            position.y * $.pixelDensityRatio,
            size.x * $.pixelDensityRatio,
            size.y * $.pixelDensityRatio
        );

        const tileCenterX = (position.x + (size.x / 2)) * $.pixelDensityRatio;
        const tileCenterY = (position.y + (size.y / 2)) * $.pixelDensityRatio;

        // Rotate the text the right way around.
        context.translate( tileCenterX, tileCenterY );
        const angleInDegrees = this.viewport.getRotation(true);
        context.rotate( Math.PI / 180 * -angleInDegrees );
        context.translate( -tileCenterX, -tileCenterY );

        if( tile.x === 0 && tile.y === 0 ){
            context.fillText(
                "Zoom: " + this.viewport.getZoom(),
                position.x * $.pixelDensityRatio,
                (position.y - 30) * $.pixelDensityRatio
            );
            context.fillText(
                "Pan: " + this.viewport.getBounds().toString(),
                position.x * $.pixelDensityRatio,
                (position.y - 20) * $.pixelDensityRatio
            );
        }
        context.fillText(
            "Level: " + tile.level,
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 20) * $.pixelDensityRatio
        );
        context.fillText(
            "Column: " + tile.x,
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 30) * $.pixelDensityRatio
        );
        context.fillText(
            "Row: " + tile.y,
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 40) * $.pixelDensityRatio
        );
        context.fillText(
            "Order: " + i + " of " + count,
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 50) * $.pixelDensityRatio
        );
        context.fillText(
            "Size: " + size.toString(),
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 60) * $.pixelDensityRatio
        );
        context.fillText(
            "Position: " + position.toString(),
            (position.x + 10) * $.pixelDensityRatio,
            (position.y + 70) * $.pixelDensityRatio
        );

        if (this.viewport.getRotation(true) % 360 !== 0 ) {
            this._restoreRotationChanges();
        }
        if (tiledImage.getRotation(true) % 360 !== 0) {
            this._restoreRotationChanges();
        }

        context.restore();
    }

    // private
    /** @internal */
    _updateImageSmoothingEnabled(context: CanvasRenderingContext2D): void {
        const ieContext = context as CanvasRenderingContext2D & { msImageSmoothingEnabled: boolean };
        ieContext.msImageSmoothingEnabled = this._imageSmoothingEnabled;
        context.imageSmoothingEnabled = this._imageSmoothingEnabled;
    }

    // private
    // imageSmoothingEnabled is per-context state, and this drawer renders through two contexts:
    // tiles that go through the sketch canvas - tiled image opacity below 1, non source-over
    // compositing, transparency, tile edge smoothing - are scaled there, not on the main canvas.
    /** @internal */
    _applyImageSmoothingEnabled(): void {
        this._updateImageSmoothingEnabled(this.context);
        if (this.sketchContext) {
            this._updateImageSmoothingEnabled(this.sketchContext);
        }
    }

    /**
     * Get the canvas size
     * @private
     * @param {Boolean} sketch If set to true return the size of the sketch canvas
     * @returns {Point} The size of the canvas
     */
    /** @internal */
    _getCanvasSize(sketch?: boolean): $.Point {
        const canvas = this._getContext(sketch).canvas;
        return new $.Point(canvas.width, canvas.height);
    }

    /**
     * Get the canvas center
     * @private
     * @returns {Point} The center point of the canvas
     */
    /** @internal */
    _getCanvasCenter(): $.Point {
        return new $.Point(this.canvas.width / 2, this.canvas.height / 2);
    }

    /**
     * Set rotations for viewport & tiledImage
     * @private
     * @param {TiledImage} tiledImage
     * @param {Boolean} [useSketch=false]
     */
    /** @internal */
    _setRotations(tiledImage: $.TiledImage, useSketch?: boolean): void {
        let saveContext = false;
        if (this.viewport.getRotation(true) % 360 !== 0) {
            this._offsetForRotation({
                degrees: this.viewport.getRotation(true),
                useSketch: useSketch,
                saveContext: saveContext
            });
            saveContext = false;
        }
        if (tiledImage.getRotation(true) % 360 !== 0) {
            this._offsetForRotation({
                degrees: tiledImage.getRotation(true),
                point: this.viewport.pixelFromPointNoRotate(
                    tiledImage._getRotationPoint(true), true),
                useSketch: useSketch,
                saveContext: saveContext
            });
        }
    }

    // private
    /** @internal */
    _offsetForRotation(options: RotationOptions): void {
        const point = options.point ?
            options.point.times($.pixelDensityRatio) :
            this._getCanvasCenter();

        const context = this._getContext(options.useSketch);
        context.save();

        context.translate(point.x, point.y);
        context.rotate(Math.PI / 180 * options.degrees);
        context.translate(-point.x, -point.y);
    }

    // private
    /** @internal */
    _flip(options?: FlipOptions): void {
        options = options || {};
        const point = options.point ?
        options.point.times($.pixelDensityRatio) :
        this._getCanvasCenter();
        const context = this._getContext(options.useSketch);

        context.translate(point.x, 0);
        context.scale(-1, 1);
        context.translate(-point.x, 0);
    }

    // private
    /** @internal */
    _restoreRotationChanges(useSketch?: boolean): void {
        const context = this._getContext(useSketch);
        context.restore();
    }

    // private
    /** @internal */
    override _calculateCanvasSize(): { x: number; y: number } {
        const pixelDensityRatio = $.pixelDensityRatio;
        const viewportSize = this.viewport.getContainerSize();
        return {
            // canvas width and height are integers
            x: Math.round(viewportSize.x * pixelDensityRatio),
            y: Math.round(viewportSize.y * pixelDensityRatio)
        };
    }

    // private
    /** @internal */
    _calculateSketchCanvasSize(): { x: number; y: number } {
        const canvasSize = this._calculateCanvasSize();
        if (this.viewport.getRotation() === 0) {
            return canvasSize;
        }
        // If the viewport is rotated, we need a larger sketch canvas in order
        // to support edge smoothing.
        const sketchCanvasSize = Math.ceil(Math.sqrt(
            canvasSize.x * canvasSize.x +
            canvasSize.y * canvasSize.y));
        return {
            x: sketchCanvasSize,
            y: sketchCanvasSize
        };
    }
}

keepEs5PrototypeShape(CanvasDrawer);

$.CanvasDrawer = CanvasDrawer;


/**
 * Defines the value for subpixel rounding to fallback to in case of missing or
 * invalid value.
 * @private
 */
const DEFAULT_SUBPIXEL_ROUNDING_RULE = $.SUBPIXEL_ROUNDING_OCCURRENCES.NEVER;

/**
 * Checks whether the input value is an invalid subpixel rounding enum value.
 * @private
 *
 * @param {SUBPIXEL_ROUNDING_OCCURRENCES} value - The subpixel rounding enum value to check.
 * @returns {Boolean} Returns true if the input value is none of the expected
 * {@link SUBPIXEL_ROUNDING_OCCURRENCES.ALWAYS}, {@link SUBPIXEL_ROUNDING_OCCURRENCES.ONLY_AT_REST} or {@link SUBPIXEL_ROUNDING_OCCURRENCES.NEVER} value.
 */
function isSubPixelRoundingRuleUnknown(value: unknown): boolean {
    return value !== $.SUBPIXEL_ROUNDING_OCCURRENCES.ALWAYS &&
        value !== $.SUBPIXEL_ROUNDING_OCCURRENCES.ONLY_AT_REST &&
        value !== $.SUBPIXEL_ROUNDING_OCCURRENCES.NEVER;
}

/**
 * Ensures the returned value is always a valid subpixel rounding enum value,
 * defaulting to {@link SUBPIXEL_ROUNDING_OCCURRENCES.NEVER} if input is missing or invalid.
 * @private
 * @param {SUBPIXEL_ROUNDING_OCCURRENCES} value - The subpixel rounding enum value to normalize.
 * @returns {SUBPIXEL_ROUNDING_OCCURRENCES} Returns a valid subpixel rounding enum value.
 */
function normalizeSubPixelRoundingRule(value: unknown): number {
    if (isSubPixelRoundingRuleUnknown(value)) {
        return DEFAULT_SUBPIXEL_ROUNDING_RULE;
    }
    return value as number;
}

/**
 * Ensures the returned value is always a valid subpixel rounding enum value,
 * defaulting to 'NEVER' if input is missing or invalid.
 * @private
 *
 * @param {SUBSeadPixelRoundingRules} subPixelRoundingRules - A subpixel rounding enum values dictionary [{@link BROWSERS}] --> {@link SUBPIXEL_ROUNDING_OCCURRENCES}.
 * @returns {SUBPIXEL_ROUNDING_OCCURRENCES} Returns the determined subpixel rounding enum value for the
 * current browser.
 */
function determineSubPixelRoundingRule(subPixelRoundingRules: number | { [key: string]: number }): number {
    if (typeof subPixelRoundingRules === 'number') {
        return normalizeSubPixelRoundingRule(subPixelRoundingRules);
    }

    if (!subPixelRoundingRules || !$.Browser) {
        return DEFAULT_SUBPIXEL_ROUNDING_RULE;
    }

    let subPixelRoundingRule = subPixelRoundingRules[$.Browser.vendor];

    if (isSubPixelRoundingRuleUnknown(subPixelRoundingRule)) {
        subPixelRoundingRule = subPixelRoundingRules['*'];
    }

    return normalizeSubPixelRoundingRule(subPixelRoundingRule);
}
