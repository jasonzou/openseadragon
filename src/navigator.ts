/*
 * OpenSeadragon - Navigator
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
import $ from "./openseadragon.js";
import { Viewer } from "./viewer";
import { keepEs5PrototypeShape } from "./internal/inherit";

/** Options for constructing a {@link Navigator}; passed on to the Viewer constructor. */
export interface NavigatorOptions extends $.Options {
    /** The viewer this navigator is attached to. */
    viewer: $.Viewer;
    /** An element to use for the navigator; overrides {@link NavigatorOptions.id}. */
    element?: HTMLElement;
    /** The id of an existing element to use for the navigator. */
    id?: string;
    /** Where the navigator is anchored when no element is given. */
    position?: "TOP_LEFT" | "TOP_RIGHT" | "BOTTOM_LEFT" | "BOTTOM_RIGHT" | "ABSOLUTE";
    /** With position ABSOLUTE: the offset from the top, in pixels or a CSS length. */
    top?: number | string;
    /** With position ABSOLUTE: the offset from the left, in pixels or a CSS length. */
    left?: number | string;
    /** An explicit width, which disables resizing with the viewer. */
    width?: number | string;
    /** An explicit height, which disables resizing with the viewer. */
    height?: number | string;
    /** The navigator's size as a fraction of the viewer's size. */
    sizeRatio?: number;
    /** Whether the navigator keeps its size ratio when the viewer is resized. */
    maintainSizeRatio?: boolean;
    /** Whether the navigator fades together with the other controls. */
    autoFade?: boolean;
    /** The background color of the navigator's element. */
    background?: string;
    /** The border color of the navigator's element. */
    borderColor?: string;
    /** The border color of the display region rectangle. */
    displayRegionColor?: string;
}

/** A tiled image this navigator created to mirror one of the viewer's. */
interface MirroredTiledImage extends $.TiledImage {
    /** The viewer's item this one mirrors; set by {@link Navigator#addTiledImage}. */
    _originalForNavigator?: $.TiledImage;
}

/**
 * @class Navigator
 * @classdesc The Navigator provides a small view of the current image as fixed
 * while representing the viewport as a moving box serving as a frame
 * of reference in the larger viewport as to which portion of the image
 * is currently being examined.  The navigator's viewport can be interacted
 * with using the keyboard or the mouse.
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.Viewer
 * @param {Object} options - Navigator options
 * @param {Element} [options.element] - An element to use for the navigator.
 * @param {String} [options.id] - Id of the element to use for the navigator. However, this is ignored if {@link options.element} is provided and is being used instead.
 */
export class Navigator extends Viewer {
    declare sizeRatio: number;
    declare maintainSizeRatio: boolean;
    /** The navigator's area in pixels, set from the first size; kept when the ratio is not maintained. */
    declare elementArea: number;
    /** The viewer's size at the last resize; undefined until the first one. */
    declare oldViewerSize?: $.Point;
    declare oldContainerSize: $.Point;
    /** The display region's border width in pixels. */
    declare borderWidth: number;
    /** Sub-pixel compensation for the display region's borders. */
    declare fudge: $.Point;
    declare totalBorderWidths: $.Point;
    /** The rectangle showing which part of the image the viewer displays. */
    declare displayRegion: HTMLDivElement;
    declare displayRegionContainer: HTMLDivElement;
    /** Whether the navigator resizes when its viewer does. */
    declare _resizeWithViewer: boolean;
    /** The width set by {@link Navigator#setWidth}. */
    declare width: number | string;
    /** The height set by {@link Navigator#setHeight}. */
    declare height: number | string;
    /** The display style to restore when the navigator is shown again. */
    declare _previousDisplayStyle?: string;
    /** The viewer this navigator is attached to (a plain viewer's is null). */
    declare viewer: $.Viewer;

    constructor( options: NavigatorOptions ) {
        const viewer = options.viewer;

        //We may need to create a new element and id if they did not
        //provide the id for the existing element or the element itself
        let element: HTMLElement;
        let id: string;
        const controlOptions: $.TControlOptions = {};
        if ( options.element || options.id ) {
            if ( options.element ) {
                if ( options.id ) {
                    $.console.warn("Given option.id for Navigator was ignored since option.element was provided and is being used instead.");
                }

                // Don't overwrite the element's id if it has one already
                id = options.element.id || 'navigator-' + $.now();

                element = options.element;
            } else {
                element = document.getElementById( options.id as string ) as HTMLElement;
                id = options.id as string;
            }

            controlOptions.anchor = $.ControlAnchor.NONE;
            controlOptions.attachToViewer = false;
            controlOptions.autoFade = false;
        } else {
            id = 'navigator-' + $.now();
            element = $.makeNeutralElement( "div" ) as HTMLDivElement;
            controlOptions.anchor = $.ControlAnchor.TOP_RIGHT;
            controlOptions.attachToViewer = true;
            controlOptions.autoFade = options.autoFade;

            if ( options.position ) {
                if ( 'BOTTOM_RIGHT' === options.position ) {
                    controlOptions.anchor = $.ControlAnchor.BOTTOM_RIGHT;
                } else if ( 'BOTTOM_LEFT' === options.position ) {
                    controlOptions.anchor = $.ControlAnchor.BOTTOM_LEFT;
                } else if ( 'TOP_RIGHT' === options.position ) {
                    controlOptions.anchor = $.ControlAnchor.TOP_RIGHT;
                } else if ( 'TOP_LEFT' === options.position ) {
                    controlOptions.anchor = $.ControlAnchor.TOP_LEFT;
                } else if ( 'ABSOLUTE' === options.position ) {
                    controlOptions.anchor = $.ControlAnchor.ABSOLUTE;
                    controlOptions.top = options.top;
                    controlOptions.left = options.left;
                    controlOptions.height = options.height;
                    controlOptions.width = options.width;
                }
            }
        }
        element.id = id;
        element.className += ' navigator';

        const sizeRatio = options.sizeRatio !== undefined ?
            options.sizeRatio : $.DEFAULT_SETTINGS.navigatorSizeRatio as number;

        //Everything the base class needs is prepared above, on locals, so the
        //constructor can run first (the original set the fields on this before
        //$.Viewer.apply ran); the fields that only the navigator reads follow.
        const navigatorOptions = $.extend( true, {
            sizeRatio:     $.DEFAULT_SETTINGS.navigatorSizeRatio
        }, options, {
            element:                element,
            id:                     id,
            tabIndex:               -1, // No keyboard navigation, omit from tab order
            //These need to be overridden to prevent recursion since
            //the navigator is a viewer and a viewer has a navigator
            showNavigator:          false,
            mouseNavEnabled:        false,
            showNavigationControl:  false,
            showSequenceControl:    false,
            immediateRender:        true,
            blendTime:              0,
            animationTime:          options.animationTime,
            // disable autoResize since resize behavior is implemented differently by the navigator
            autoResize:             false,
            // prevent resizing the navigator from adding unwanted space around the image
            minZoomImageRatio:      1.0,
            background:             options.background,
            opacity:                options.opacity,
            borderColor:            options.borderColor,
            displayRegionColor:     options.displayRegionColor,
            // set before the base class runs in the original, so the navigator
            // starts with its viewer's pixel ratio
            minPixelRatio:          viewer.minPixelRatio,
            controlOptions:         controlOptions
        });

        $.setElementTouchActionNone( element );

        // The element is styled, docked and measured before the base class
        // runs: the Viewer constructor builds the viewport from the element's
        // current size, exactly as the original did before $.Viewer.apply.
        const borderWidth = 2;
        if ( controlOptions.anchor !== $.ControlAnchor.NONE ) {
            const style = element.style;
            style.margin        = '0px';
            style.border        = borderWidth + 'px solid ' + (options.borderColor as string);
            style.padding       = '0px';
            style.background    = options.background as string;
            style.opacity       = options.opacity as unknown as string;
            style.overflow      = 'hidden';
        }

        viewer.addControl( element, controlOptions );

        const resizeWithViewer = controlOptions.anchor !== $.ControlAnchor.ABSOLUTE &&
            controlOptions.anchor !== $.ControlAnchor.NONE;

        let initialViewerSize: $.Point | undefined;
        let initialElementArea: number | undefined;
        if (options.width && options.height) {
            // The original called the width/height setters here, before the
            // base constructor: their updateSize() found no viewport yet and
            // did nothing, so only their side effects existed.
            element.style.width = typeof (options.width) === "number" ? (options.width + 'px') : options.width;
            element.style.height = typeof (options.height) === "number" ? (options.height + 'px') : options.height;
        } else if ( resizeWithViewer ) {
            const viewerSize = $.getElementSize( viewer.element );
            element.style.height = Math.round( viewerSize.y * sizeRatio ) + 'px';
            element.style.width  = Math.round( viewerSize.x * sizeRatio ) + 'px';
            initialViewerSize = viewerSize;
            const navigatorSize = $.getElementSize( element );
            initialElementArea = navigatorSize.x * navigatorSize.y;
        }

        super( navigatorOptions );

        this.borderWidth = borderWidth;
        //At some browser magnification levels the display regions lines up correctly, but at some there appears to
        //be a one pixel gap.
        this.fudge = new $.Point(1, 1);
        this.totalBorderWidths = new $.Point(this.borderWidth * 2, this.borderWidth * 2).minus(this.fudge);

        this.displayRegion           = $.makeNeutralElement( "div" ) as HTMLDivElement;
        this.displayRegion.id        = element.id + '-displayregion';
        this.displayRegion.className = 'displayregion';

        {
            const style = this.displayRegion.style;
            style.position      = 'relative';
            style.top           = '0px';
            style.left          = '0px';
            style.fontSize      = '0px';
            style.overflow      = 'hidden';
            style.border        = this.borderWidth + 'px solid ' + (options.displayRegionColor as string);
            style.margin        = '0px';
            style.padding       = '0px';
            style.background    = 'transparent';

            // We use square bracket notation on the statement below, because float is a keyword.
            // This is important for the Google Closure compiler, if nothing else.
            /*jshint sub:true */
            (style as CSSStyleDeclaration & Record<string, string>)['float']      = 'left'; //Webkit

            style.cssFloat      = 'left'; //Firefox
            style.zIndex        = 999999999 as unknown as string;
            style.cursor        = 'default';
            style.boxSizing     = 'content-box';
        }
        $.setElementPointerEventsNone( this.displayRegion );
        $.setElementTouchActionNone( this.displayRegion );

        this.displayRegionContainer = $.makeNeutralElement("div") as HTMLDivElement;
        this.displayRegionContainer.id = element.id + '-displayregioncontainer';
        this.displayRegionContainer.className = 'displayregioncontainer';
        this.displayRegionContainer.style.width = "100%";
        this.displayRegionContainer.style.height = "100%";
        $.setElementPointerEventsNone( this.displayRegionContainer );
        $.setElementTouchActionNone( this.displayRegionContainer );

        this._resizeWithViewer = resizeWithViewer;

        if (options.width && options.height) {
            this.width = options.width;
            this.height = options.height;
            this._resizeWithViewer = false;
        } else if ( resizeWithViewer ) {
            this.oldViewerSize = initialViewerSize;
            this.elementArea = initialElementArea as number;
        }

        this.oldContainerSize = new $.Point( 0, 0 );

        this.displayRegionContainer.appendChild(this.displayRegion);
        this.element.getElementsByTagName('div')[0].appendChild(this.displayRegionContainer);

        const rotate = (degrees: number, immediately: boolean) => {
            _setTransformRotate(this.displayRegionContainer, degrees);
            _setTransformRotate(this.displayRegion, -degrees);
            this.viewport.setRotation(degrees, immediately);
        };
        if (options.navigatorRotate) {
            const degrees = viewer.viewport ?
                viewer.viewport.getRotation() :
                viewer.degrees || 0;

            rotate(degrees, true);
            viewer.addHandler("rotate", args => {
                rotate(args.degrees, args.immediately);
            });
        }


        // Remove the base class' (Viewer's) innerTracker and replace it with our own
        this.innerTracker.destroy();
        this.innerTracker = new $.MouseTracker({
            userData:        'Navigator.innerTracker',
            element:         this.element, //this.canvas,
            dragHandler:     $.delegate( this, onCanvasDrag ),
            clickHandler:    $.delegate( this, onCanvasClick ),
            releaseHandler:  $.delegate( this, onCanvasRelease ),
            scrollHandler:   $.delegate( this, onCanvasScroll ),
            preProcessEventHandler: eventInfo => {
                if (eventInfo.eventType === 'wheel') {
                    //don't scroll the page up and down if the user is scrolling
                    //in the navigator
                    eventInfo.preventDefault = true;
                }
            }
        });
        this.outerTracker.userData = 'Navigator.outerTracker';

        // this.innerTracker is attached to this.element...we need to allow pointer
        //   events to pass through this Viewer's canvas/container elements so implicit
        //   pointer capture works on touch devices
        //TODO an alternative is to attach the new MouseTracker to this.canvas...not
        //sure why it isn't already (see MouseTracker constructor call above)
        $.setElementPointerEventsNone( this.canvas );
        $.setElementPointerEventsNone( this.container );

        this.addHandler("reset-size", () => {
            if (this.viewport) {
                this.viewport.goHome(true);
            }
        });

        viewer.world.addHandler("item-index-change", event => {
            window.setTimeout(() => {
                const item = this.world.getItemAt(event.previousIndex);
                this.world.setItemIndex(item, event.newIndex);
            }, 1);
        });

        viewer.world.addHandler("remove-item", event => {
            const theirItem = event.item;
            const myItem = this._getMatchingItem(theirItem);
            if (myItem) {
                this.world.removeItem(myItem);
            }
        });

        this.update(viewer.viewport);
    }

    /**
     * Used to notify the navigator when its size has changed. Especially useful when the navigator is resizable.
     * @function
     */
    updateSize(): void {
        if ( this.viewport ) {
            const containerSize = new $.Point(
                    (this.container.clientWidth === 0 ? 1 : this.container.clientWidth),
                    (this.container.clientHeight === 0 ? 1 : this.container.clientHeight)
                );

            if ( !containerSize.equals( this.oldContainerSize ) ) {
                this.viewport.resize( containerSize, true );
                this.viewport.goHome(true);
                this.oldContainerSize = containerSize;
                // the original called world.update() without arguments, which
                // the world reads as "the viewport did not change"
                this.world.update(false);
                this.world.draw();
                this.update(this.viewer.viewport);
            }
        }
    }

    /**
     * Explicitly sets the width of the navigator, in web coordinates. Disables automatic resizing.
     * @param {Number|String} width - the new width, either a number of pixels or a CSS string, such as "100%"
     */
    setWidth(width: number | string): void {
        this.width = width;
        this.element.style.width = typeof (width) === "number" ? (width + 'px') : width;
        this._resizeWithViewer = false;
        this.updateSize();
    }

    /**
     * Explicitly sets the height of the navigator, in web coordinates. Disables automatic resizing.
     * @param {Number|String} height - the new height, either a number of pixels or a CSS string, such as "100%"
     */
    setHeight(height: number | string): void {
        this.height = height;
        this.element.style.height = typeof (height) === "number" ? (height + 'px') : height;
        this._resizeWithViewer = false;
        this.updateSize();
    }

    /**
      * Flip navigator element
      * @param {Boolean} state - Flip state to set.
      */
    setFlip(state: boolean): this {
        this.viewport.setFlip(state);

        this.setDisplayTransform(this.viewer.viewport.getFlip() ? "scale(-1,1)" : "scale(1,1)");
        return this;
    }

    setDisplayTransform(rule: string): void {
        setElementTransform(this.canvas, rule);
        setElementTransform(this.element, rule);
    }

    /**
     * Used to update the navigator minimap's viewport rectangle when a change in the viewer's viewport occurs.
     * @function
     * @param {OpenSeadragon.Viewport} [viewport] The viewport to display. Default: the viewport this navigator is tracking.
     */
    update(viewport?: $.Viewport | null): void {
        let newWidth;
        let newHeight;

        if(!viewport){
            viewport = this.viewer.viewport;
        }

        const viewerSize = $.getElementSize( this.viewer.element );
        if ( this._resizeWithViewer && viewerSize.x && viewerSize.y && !viewerSize.equals( this.oldViewerSize as $.Point ) ) {
            this.oldViewerSize = viewerSize;

            if ( this.maintainSizeRatio || !this.elementArea) {
                newWidth  = viewerSize.x * this.sizeRatio;
                newHeight = viewerSize.y * this.sizeRatio;
            } else {
                newWidth = Math.sqrt(this.elementArea * (viewerSize.x / viewerSize.y));
                newHeight = this.elementArea / newWidth;
            }

            this.element.style.width  = Math.round( newWidth ) + 'px';
            this.element.style.height = Math.round( newHeight ) + 'px';

            if (!this.elementArea) {
                this.elementArea = newWidth * newHeight;
            }

            this.updateSize();
        }

        if (viewport && this.viewport) {
            const bounds      = viewport.getBoundsNoRotate(true);
            const topleft     = this.viewport.pixelFromPointNoRotate(bounds.getTopLeft(), false);
            const bottomright = this.viewport.pixelFromPointNoRotate(bounds.getBottomRight(), false)
                .minus( this.totalBorderWidths );

            if (!this.navigatorRotate) {
                const degrees = viewport.getRotation(true);
                _setTransformRotate(this.displayRegion, -degrees);
            }

            //update style for navigator-box
            const style = this.displayRegion.style;
            style.display = this.world.getItemCount() ? 'block' : 'none';

            style.top = topleft.y.toFixed(2) + "px";
            style.left = topleft.x.toFixed(2) + "px";

            const width = bottomright.x - topleft.x;
            const height = bottomright.y - topleft.y;
            // make sure width and height are non-negative so IE doesn't throw
            style.width  = Math.round( Math.max( width, 0 ) ) + 'px';
            style.height = Math.round( Math.max( height, 0 ) ) + 'px';
        }

    }

    // overrides Viewer.addTiledImage
    override addTiledImage(options: $.TileSourceSpecifier): void {

        const original = (options as { originalTiledImage?: $.TiledImage }).originalTiledImage as $.TiledImage;
        delete (options as { original?: unknown }).original;

        const optionsClone = $.extend({}, options, {
            success: (event: { item: $.TiledImage }) => {
                const myItem = event.item as MirroredTiledImage;
                myItem._originalForNavigator = original;
                this._matchBounds(myItem, original, true);
                this._matchOpacity(myItem, original);
                this._matchCompositeOperation(myItem, original);

                const matchBounds = () => {
                    this._matchBounds(myItem, original);
                };

                const matchOpacity = () => {
                    this._matchOpacity(myItem, original);
                };

                const matchCompositeOperation = () => {
                    this._matchCompositeOperation(myItem, original);
                };

                original.addHandler('bounds-change', matchBounds);
                original.addHandler('clip-change', matchBounds);
                original.addHandler('opacity-change', matchOpacity);
                original.addHandler('composite-operation-change', matchCompositeOperation);
            }
        });

        super.addTiledImage(optionsClone);
    }

    override destroy(): void {
        return super.destroy();
    }

    /**
     * Controls the visibility of the navigator element.
     * @function
     * @param {Boolean} visible - True to show the navigator, false to hide it.
     * @return {OpenSeadragon.Navigator} Chainable.
     */
    override setVisible (visible: boolean): this {
        if (this.element) {
            if (visible) {
                this.element.style.display = this._previousDisplayStyle || '';
                this._previousDisplayStyle = undefined;

                if (this.viewport) {
                    this.updateSize();
                    this.update(this.viewer.viewport);
                }
            } else {
                this._previousDisplayStyle = this.element.style.display;
                this.element.style.display = 'none';
            }
        } else {
            $.console.warn("[OpenSeadragon.Navigator.setVisible] Navigator element is not defined.");
        }

        return super.setVisible(visible);
    }

    // private
    _getMatchingItem(theirItem: $.TiledImage): $.TiledImage | null {
        const count = this.world.getItemCount();
        for (let i = 0; i < count; i++) {
            const item = this.world.getItemAt(i) as MirroredTiledImage;
            if (item._originalForNavigator === theirItem) {
                return item;
            }
        }

        return null;
    }

    // private
    _matchBounds(myItem: $.TiledImage, theirItem: $.TiledImage, immediately?: boolean): void {
        const bounds = theirItem.getBoundsNoRotate();
        myItem.setPosition(bounds.getTopLeft(), immediately);
        myItem.setWidth(bounds.width, immediately);
        myItem.setRotation(theirItem.getRotation(), immediately);
        myItem.setClip(theirItem.getClip());
        myItem.setFlip(theirItem.getFlip());
    }

    // private
    _matchOpacity(myItem: $.TiledImage, theirItem: $.TiledImage): void {
        myItem.setOpacity(theirItem.opacity);
    }

    // private
    _matchCompositeOperation(myItem: $.TiledImage, theirItem: $.TiledImage): void {
        myItem.setCompositeOperation(theirItem.compositeOperation);
    }
}

// The ES5 shape: Viewer's and EventSource's methods are own members of the
// prototype, as the old $.extend(Navigator.prototype, EventSource.prototype,
// Viewer.prototype, {...}) made them, so a $.extend subclass still copies them.
keepEs5PrototypeShape( Navigator );

$.Navigator = Navigator;

/**
 * @private
 * @inner
 * @function
 */
function onCanvasClick( this: Navigator, event: $.ClickMouseTrackerEvent ): void {
    const canvasClickEventArgs = {
        tracker: event.eventSource,
        position: event.position,
        quick: event.quick,
        shift: event.shift,
        originalEvent: event.originalEvent,
        preventDefaultAction: false
    };
    /**
     * Raised when a click event occurs on the {@link OpenSeadragon.Viewer#navigator} element.
     *
     * @event navigator-click
     * @memberof OpenSeadragon.Viewer
     * @type {object}
     * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
     * @property {OpenSeadragon.MouseTracker} tracker - A reference to the MouseTracker which originated this event.
     * @property {OpenSeadragon.Point} position - The position of the event relative to the tracked element.
     * @property {Boolean} quick - True only if the clickDistThreshold and clickTimeThreshold are both passed. Useful for differentiating between clicks and drags.
     * @property {Boolean} shift - True if the shift key was pressed during this event.
     * @property {Object} originalEvent - The original DOM event.
     * @property {?Object} userData - Arbitrary subscriber-defined object.
     * @property {Boolean} preventDefaultAction - Set to true to prevent default click to zoom behaviour. Default: false.
     */

    this.viewer.raiseEvent('navigator-click', canvasClickEventArgs);

    if ( !canvasClickEventArgs.preventDefaultAction && event.quick && this.viewer.viewport && (this.panVertical || this.panHorizontal)) {
        if(this.viewer.viewport.flipped) {
            event.position.x = this.viewport.getContainerSize().x - event.position.x;
        }
        const target = this.viewport.pointFromPixel(event.position);
        if (!this.panVertical) {
            // perform only horizonal pan
            target.y = this.viewer.viewport.getCenter(true).y;
        } else if (!this.panHorizontal) {
            // perform only vertical pan
            target.x = this.viewer.viewport.getCenter(true).x;
        }
        this.viewer.viewport.panTo(target);
        this.viewer.viewport.applyConstraints();
    }

}

/**
 * @private
 * @inner
 * @function
 */
function onCanvasDrag( this: Navigator, event: $.DragMouseTrackerEvent ): void {
    const canvasDragEventArgs = {
        tracker: event.eventSource,
        position: event.position,
        delta: event.delta,
        speed: event.speed,
        direction: event.direction,
        shift: event.shift,
        originalEvent: event.originalEvent,
        preventDefaultAction: false
    };
    /**
     * Raised when a drag event occurs on the {@link OpenSeadragon.Viewer#navigator} element.
     *
     * @event navigator-drag
     * @memberof OpenSeadragon.Viewer
     * @type {object}
     * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
     * @property {OpenSeadragon.MouseTracker} tracker - A reference to the MouseTracker which originated this event.
     * @property {OpenSeadragon.Point} position - The position of the event relative to the tracked element.
     * @property {OpenSeadragon.Point} delta - The x,y components of the difference between start drag and end drag.
     * @property {Number} speed - Current computed speed, in pixels per second.
     * @property {Number} direction - Current computed direction, expressed as an angle counterclockwise relative to the positive X axis (-pi to pi, in radians). Only valid if speed > 0.
     * @property {Boolean} shift - True if the shift key was pressed during this event.
     * @property {Object} originalEvent - The original DOM event.
     * @property {?Object} userData - Arbitrary subscriber-defined object.
     * @property {Boolean} preventDefaultAction - Set to true to prevent default drag to pan behaviour. Default: false.
     */
    this.viewer.raiseEvent('navigator-drag', canvasDragEventArgs);

    if ( !canvasDragEventArgs.preventDefaultAction && this.viewer.viewport ) {
        if( !this.panHorizontal ){
            event.delta.x = 0;
        }
        if( !this.panVertical ){
            event.delta.y = 0;
        }

        if(this.viewer.viewport.flipped){
            event.delta.x = -event.delta.x;
        }

        this.viewer.viewport.panBy(
            this.viewport.deltaPointsFromPixels(
                event.delta
            )
        );
        if( this.viewer.constrainDuringPan ){
            this.viewer.viewport.applyConstraints();
        }
    }
}


/**
 * @private
 * @inner
 * @function
 */
function onCanvasRelease( this: Navigator, event: $.ReleaseMouseTrackerEvent ): void {
    if ( event.insideElementPressed && this.viewer.viewport ) {
        this.viewer.viewport.applyConstraints();
    }
}


/**
 * @private
 * @inner
 * @function
 */
function onCanvasScroll( this: Navigator, event: $.ScrollMouseTrackerEvent ): void {
    const eventArgs = {
        tracker: event.eventSource,
        position: event.position,
        scroll: event.scroll,
        shift: event.shift,
        originalEvent: event.originalEvent,
        preventDefault: event.preventDefault
    };

    /**
     * Raised when a scroll event occurs on the {@link OpenSeadragon.Viewer#navigator} element (mouse wheel, touch pinch, etc.).
     *
     * @event navigator-scroll
     * @memberof OpenSeadragon.Viewer
     * @type {object}
     * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
     * @property {OpenSeadragon.MouseTracker} tracker - A reference to the MouseTracker which originated this event.
     * @property {OpenSeadragon.Point} position - The position of the event relative to the tracked element.
     * @property {Number} scroll - The scroll delta for the event.
     * @property {Boolean} shift - True if the shift key was pressed during this event.
     * @property {Object} originalEvent - The original DOM event.
     * @property {Boolean} preventDefault - Set to true to prevent the default user-agent's handling of the wheel event.
     * @property {?Object} userData - Arbitrary subscriber-defined object.
     */
    this.viewer.raiseEvent( 'navigator-scroll', eventArgs );

    event.preventDefault = eventArgs.preventDefault;
}

/**
    * @function
    * @private
    * @param {Object} element
    * @param {Number} degrees
    */
function _setTransformRotate( element: HTMLElement, degrees: number ): void {
    setElementTransform(element, "rotate(" + degrees + "deg)");
}

function setElementTransform( element: HTMLElement, rule: string ): void {
    const style = element.style as CSSStyleDeclaration & Record<string, string>;
    style.webkitTransform = rule;
    style.mozTransform = rule;
    style.msTransform = rule;
    style.oTransform = rule;
    style.transform = rule;
}
