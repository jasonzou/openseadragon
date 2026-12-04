/*
 * OpenSeadragon - Viewer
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

// Viewer: the facade. Its private state is in src/viewer/state.ts, the
// render loop and the controls fade in src/viewer/update.ts, user input in
// src/viewer/input.ts, the navigation controls in src/viewer/controls.ts,
// overlay lookup in src/viewer/overlays.ts and drawer selection in
// src/viewer/drawers.ts; this module, at Viewer's place in src/index.ts,
// holds the class.

import $ from "./openseadragon.js";
import { EventSource } from "./eventsource";
import type { NavigatorOptions } from "./navigator";
import { callAsFunction, keepAccessorsEnumerable, keepEs5PrototypeShape, mixInMissing } from "./internal/inherit";
import { THIS, _getSafeElemSize } from "./viewer/state";
import { determineDrawer, getAutoDrawerCandidates, getDrawerTypeString, type DrawerCandidate } from "./viewer/drawers";
import { type OverlayInput, getOverlayIndex, getOverlayObject } from "./viewer/overlays";
import { abortControlsAutoHide, beginControlsAutoHide, scheduleUpdate, updateMulti } from "./viewer/update";
import {
    isAtZoomLimit, lightUp, makeNavImages, onFlip, onFullScreen, onHome, onRotateLeft,
    onRotateRight, resolveUrl, scheduleZoom, setButtonAtZoomLimit
} from "./viewer/controls";
import {
    onBlur, onCanvasBlur, onCanvasClick, onCanvasContextMenu, onCanvasDblClick, onCanvasDrag, onCanvasDragEnd,
    onCanvasEnter, onCanvasFocus, onCanvasKeyDown, onCanvasKeyPress, onCanvasKeyUp, onCanvasLeave,
    onCanvasNonPrimaryPress, onCanvasNonPrimaryRelease, onCanvasPinch, onCanvasPress, onCanvasRelease,
    onCanvasScroll, onContainerEnter, onContainerLeave, onFocus
} from "./viewer/input";

let nextHash = 1;

// Clears a reference the public type promises as set: destroy() and the
// reference strip's removal drop them.
function releaseReference( viewer: Viewer, key: "referenceStrip" | "navigator" | "canvas" | "container" | "element" ): void {
    ( viewer as unknown as Record<string, null> )[ key ] = null;
}

/** The options of requestDrawer. */
export interface RequestDrawerOptions {
    mainDrawer?: boolean;
    redrawImmediately?: boolean;
    drawerOptions?: object | null;
}

/** The pointer event a cooperative gesture hint is raised for. */
interface CooperativeGestureSource {
    eventSource: $.MouseTracker;
    pointerType: string;
    position: $.Point;
    originalEvent: Event;
}

/** The canvas-cooperative-gesture event's payload, also returned to the caller. */
interface CooperativeGestureArgs extends Omit<CooperativeGestureSource, "eventSource"> {
    eventSource: Viewer;
    tracker: $.MouseTracker;
    gesture: string;
    message: string;
    preventDefaultAction: boolean;
}

/** A tileSource configuration (or a parsed document) while it is resolved. */
interface TileSourceConfig {
    crossOriginPolicy?: string | false;
    ajaxWithCredentials?: boolean;
    getTileUrl?: ( level: number, x: number, y: number ) => string;
    ready?: boolean;
    nodeType?: number;
    overlays?: OverlayInput[];
    [ option: string ]: unknown;
}

/** A tileSource option: a URL or markup, a configuration or a TileSource. */
type TileSourceInput = string | TileSourceConfig | $.TileSource;

/** The payload of add-item-failed and open-failed (and of the error callbacks). */
interface ItemFailedEvent {
    message: string;
    source: unknown;
    options?: ItemOptions;
    status?: number;
    error?: boolean;
}

/** The options addTiledImage reads: the public ones and those the viewer and the navigator add. */
interface ItemOptions extends Omit<$.TileSourceSpecifier, "tileSource" | "success" | "error"> {
    tileSource: TileSourceInput;
    success?: ( event: { item: $.TiledImage } ) => void;
    error?: ( event: ItemFailedEvent ) => void;
    replaceItem?: $.TiledImage;
    originalTiledImage?: $.TiledImage;
    originalDataType?: string;
    [ option: string ]: unknown;
}

/** An entry of the load queue of addTiledImage. */
interface QueueItem {
    options: ItemOptions;
    tiledImage?: $.TiledImage;
    originalSuccess?: ItemOptions["success"];
}

/** A world item, with the fully-loaded-change handler the viewer added to it. */
type TrackedTiledImage = $.TiledImage & { _fullyLoadedHandlerForViewer?: () => void };

/** A drawer class, with the static support test every drawer has. */
type DrawerClass = $.DrawerConstructor & { isSupported( options?: unknown ): boolean };

/** The toolbar dock, which remembers its place while in full page. */
type ToolbarDock = $.ControlDock & { parentNode?: Node | null; nextSibling?: Node | null };

/** The constructor's options, as it reads them (including the deprecated ones). */
type ViewerOptions = $.Options & {
    hash?: string | number;
    config?: object;
    controls?: unknown[];
    drawerOptions?: Record<string, unknown>;
    [ option: string ]: unknown;
};

/**
 *
 * The main point of entry into creating a zoomable image on the page.<br>
 * <br>
 * We have provided an idiomatic javascript constructor which takes
 * a single object, but still support the legacy positional arguments.<br>
 * <br>
 * The options below are given in order that they appeared in the constructor
 * as arguments and we translate a positional call into an idiomatic call.<br>
 * <br>
 * To create a viewer, you can use either of this methods:<br>
 * <ul>
 * <li><code>var viewer = new OpenSeadragon.Viewer(options);</code></li>
 * <li><code>var viewer = OpenSeadragon(options);</code></li>
 * </ul>
 * @class Viewer
 * @classdesc The main OpenSeadragon viewer class.
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.EventSource
 * @extends OpenSeadragon.ControlDock
 * @param {OpenSeadragon.Options} options - Viewer options.
 *
 **/
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed mixin, see after the class
export class Viewer extends EventSource<$.ViewerEventMap> {
    /** @internal The key of the viewer's private state (the hash or id option). */
    declare hash: string | number;
    /**
     * Parent viewer reference. Base Viewer has null reference, child viewers (such as navigator
     * or reference strip) must reference the parent viewer they were spawned from.
     * @member {OpenSeadragon.Viewer} viewer
     * @memberof OpenSeadragon.Viewer#
     */
    declare viewer: Viewer | null;
    /**
     * Index for page to be shown first next time open() is called (only used in sequenceMode).
     * @member {Number} initialPage
     * @memberof OpenSeadragon.Viewer#
     */
    declare initialPage: number;
    /**
     * The parent element of this Viewer instance, passed in when the Viewer was created.
     * @member {Element} element
     * @memberof OpenSeadragon.Viewer#
     */
    declare element: HTMLElement;
    /**
     * A &lt;div&gt; element, the element where user-input events are handled for panning and zooming.
     * @member {Element} canvas
     * @memberof OpenSeadragon.Viewer#
     */
    declare canvas: HTMLElement;
    /** @internal The overlays option: the overlays to add to every image opened. */
    declare overlays: OverlayInput[];
    /** Container inside the canvas where overlays are drawn. */
    declare overlaysContainer: HTMLElement;
    /** @internal The overlays added to the current images. */
    declare currentOverlays: $.Overlay[];
    /** @internal The display values of the body's children, saved while in full page. */
    declare previousDisplayValuesOfBodyChildren: { element: HTMLElement; display: string }[];
    /** @internal The controls option. */
    declare customControls: { id: string; anchor: $.ControlAnchor }[];
    /** @internal Buttons added with addButton. */
    declare customButtons: $.Button[];
    /** The TileSource of the first image; for backwards compatibility. */
    declare source: $.TileSource | null;
    /**
     * Handles rendering of tiles in the viewer. Created for each TileSource opened.
     * @member {OpenSeadragon.Drawer} drawer
     * @memberof OpenSeadragon.Viewer#
     */
    declare drawer: $.DrawerBase;
    /**
     * Resolved list of drawer type strings (after expanding 'auto', de-duplicating, and
     * normalizing: constructors are replaced by their getType() result).
     * @member {string[]} drawerCandidates
     * @memberof OpenSeadragon.Viewer#
     */
    declare drawerCandidates: string[] | null;
    /** @internal The drawerOptions option, by drawer type. */
    declare drawerOptions: Record<string, unknown>;
    /** @internal The drawers (main and requested) that receive tile invalidations. */
    declare _drawerList: $.DrawerBase[];
    /**
     * Keeps track of all of the tiled images in the scene.
     * @member {OpenSeadragon.World} world
     * @memberof OpenSeadragon.Viewer#
     */
    declare world: $.World;
    /**
     * Handles coordinate-related functionality - zoom, pan, rotation, etc. Created for each TileSource opened.
     * @member {OpenSeadragon.Viewport} viewport
     * @memberof OpenSeadragon.Viewer#
     */
    declare viewport: $.Viewport;
    /**
     * @member {OpenSeadragon.Navigator} navigator
     * @memberof OpenSeadragon.Viewer#
     */
    declare navigator: $.Navigator;
    /** The reference strip (sequence mode with showReferenceStrip). */
    declare referenceStrip: $.ReferenceStrip;
    /** The shared image loader. */
    declare imageLoader: $.ImageLoader;
    /** The shared tile cache. */
    declare tileCache: $.TileCache;
    /** @internal Defunct. */
    declare collectionViewport: unknown;
    /** @internal Defunct. */
    declare collectionDrawer: unknown;
    /** @internal Defunct. */
    declare profiler: unknown;
    /** @internal The images of the default buttons. */
    declare navImages: $.NavImages;
    /** The navigation buttons (zoom, home, full page, rotate, flip). */
    declare buttonGroup: $.ButtonGroup | null;
    /** @internal The toolbar option, as a ControlDock. */
    declare toolbar: ToolbarDock | undefined;
    /** @internal The navigation and sequence controls (the option, then the Button). */
    declare zoomInButton: $.Button;
    /** @internal */
    declare zoomOutButton: $.Button;
    /** @internal */
    declare homeButton: $.Button;
    /** @internal */
    declare fullPageButton: $.Button;
    /** @internal */
    declare rotateLeftButton: $.Button;
    /** @internal */
    declare rotateRightButton: $.Button;
    /** @internal */
    declare previousButton: $.Button;
    /** @internal */
    declare nextButton: $.Button;
    /** @internal */
    declare rotateLeft: $.Button;
    /** @internal */
    declare rotateRight: $.Button;
    /** @internal */
    declare flipButton: $.Button;
    /** @internal */
    declare navControl: HTMLElement;
    /** @internal */
    declare paging: $.ButtonGroup;
    /** @internal */
    declare pagingControl: HTMLElement;
    /** @internal The tile sources option (an array in sequence mode). */
    declare tileSources: $.TileSourceSpecifier[];
    /** Tracks pointer events on the canvas. */
    declare innerTracker: $.MouseTracker;
    /** Tracks pointer events on the container. */
    declare outerTracker: $.MouseTracker;
    /** @internal */
    declare messageDiv: HTMLElement | undefined;
    /** @internal */
    declare cooperativeOverlay: HTMLElement | null;
    /** @internal */
    declare _cooperativeOverlayTimeout: ReturnType<typeof setTimeout> | null;
    /** @internal */
    declare controlsShouldFade: boolean;
    /** @internal */
    declare controlsFadeBeginTime: number;
    /** @internal */
    declare _controlsFadeId: number;
    /** @internal */
    declare _controlsOpacity: number;
    /** @internal */
    declare _sequenceIndex: number;
    /** @internal */
    declare _firstOpen: boolean;
    /** @internal */
    declare _opening: boolean;
    /** @internal */
    declare _updateRequestId: number | false | null;
    /** @internal */
    declare _loadQueue: QueueItem[];
    /** @internal */
    declare _updatePixelDensityRatioBind: ( () => void ) | null;
    /** @internal */
    declare _lastScrollTime: number;
    /** @internal */
    declare _fullyLoaded: boolean;
    /** @internal */
    declare _navActionFrames: Record<string, number>;
    /** @internal */
    declare _navActionVirtuallyHeld: Record<string, boolean>;
    /** @internal */
    declare _minNavActionFrames: number;
    /** @internal */
    declare _activeActions: Record<string, boolean>;
    /** @internal */
    declare _autoResizePolling: boolean;
    /** @internal */
    declare _resizeObserver: ResizeObserver | undefined;
    /** @internal */
    declare preventHorizontalPan: boolean;
    /** @internal */
    declare preventVerticalPan: boolean;
    // Page and element styles saved while in full page.
    /** @internal */
    declare bodyWidth: string;
    /** @internal */
    declare bodyHeight: string;
    /** @internal */
    declare bodyOverflow: string;
    /** @internal */
    declare docOverflow: string;
    /** @internal */
    declare bodyDisplay: string;
    /** @internal */
    declare bodyMargin: string;
    /** @internal */
    declare bodyPadding: string;
    /** @internal */
    declare docWidth: string;
    /** @internal */
    declare docHeight: string;
    /** @internal */
    declare docMargin: string;
    /** @internal */
    declare docPadding: string;
    /** @internal */
    declare elementMargin: string;
    /** @internal */
    declare elementPadding: string;
    /** @internal */
    declare elementSize: $.Point;
    /** @internal */
    declare fullPageStyleWidth: string;
    /** @internal */
    declare fullPageStyleHeight: string;
    /** @internal */
    declare pageScroll: $.Point;

    constructor( options: $.Options );
    /** @deprecated Pass an options object. */
    constructor( id: string, xmlPath?: string, prefixUrl?: string, controls?: unknown[], overlays?: unknown[] );
    constructor( options: $.Options | string, xmlPath?: string, prefixUrl?: string, controls?: unknown[], overlays?: unknown[] ) {
        super();

        let i: number;


        //backward compatibility for positional args while preferring more
        //idiomatic javascript options object as the only argument
        if( !$.isPlainObject( options ) ){
            options = {
                id:                 options as string,
                xmlPath:            xmlPath,
                prefixUrl:          prefixUrl,
                controls:           controls,
                overlays:           overlays
            } as ViewerOptions;
        }
        const opts = options as ViewerOptions;

        //opts.config and the general config argument are deprecated
        //in favor of the more direct specification of optional settings
        //being pass directly on the opts object
        if ( opts.config ){
            $.extend( true, opts, opts.config );
            delete opts.config;
        }

        // Move deprecated drawer opts from the base opts object into a sub-object
        // This is an array to make it easy to add additional properties to convert to
        // drawer opts later if it makes sense to set at the drawer level rather than
        // per tiled image (for example, subPixelRoundingForTransparency).
        const drawerOptionList = [
                'useCanvas', // deprecated
            ];
        opts.drawerOptions = Object.assign({},
            drawerOptionList.reduce((drawerOptions: Record<string, unknown>, option) => {
                drawerOptions[option] = opts[option];
                delete opts[option];
                return drawerOptions;
            }, {}),
            opts.drawerOptions);

        //Public properties
        //Allow the opts object to override global defaults
        $.extend( true, this, {

            //internal state and dom identifiers
            id:             opts.id,
            hash:           opts.hash || nextHash++,
            /**
             * Parent viewer reference. Base Viewer has null reference, child viewers (such as navigator
             * or reference strip) must reference the parent viewer they were spawned from.
             * @member {OpenSeadragon.Viewer} viewer
             * @memberof OpenSeadragon.Viewer#
             */
            viewer:         null,
            /**
             * Index for page to be shown first next time open() is called (only used in sequenceMode).
             * @member {Number} initialPage
             * @memberof OpenSeadragon.Viewer#
             */
            initialPage:    0,

            //dom nodes
            /**
             * The parent element of this Viewer instance, passed in when the Viewer was created.
             * @member {Element} element
             * @memberof OpenSeadragon.Viewer#
             */
            element:        null,
            /**
             * A &lt;div&gt; element (provided by {@link OpenSeadragon.ControlDock}), the base element of this Viewer instance.<br><br>
             * Child element of {@link OpenSeadragon.Viewer#element}.
             * @member {Element} container
             * @memberof OpenSeadragon.Viewer#
             */
            container:      null,
            /**
             * A &lt;div&gt; element, the element where user-input events are handled for panning and zooming.<br><br>
             * Child element of {@link OpenSeadragon.Viewer#container},
             * positioned on top of {@link OpenSeadragon.Viewer#keyboardCommandArea}.<br><br>
             * The parent of {@link OpenSeadragon.Drawer#canvas} instances.
             * @member {Element} canvas
             * @memberof OpenSeadragon.Viewer#
             */
            canvas:         null,

            // Overlays list. An overlay allows to add html on top of the viewer.
            overlays:           [],
            // Container inside the canvas where overlays are drawn.
            overlaysContainer:  null,

            //private state properties

            // When we go full-screen we insert ourselves into the body and make
            // everything else hidden. This is basically the same as
            // `requestFullScreen` but works in all browsers: iPhone is known to not
            // allow full-screen with the requestFullScreen API.  This holds the
            // children of the body and their display values, so we can undo our
            // changes when we go out of full-screen
            previousDisplayValuesOfBodyChildren:   [],

            //This was originally initialized in the constructor and so could never
            //have anything in it.  now it can because we allow it to be specified
            //in the opts and is only empty by default if not specified. Also
            //this array was returned from get_controls which I find confusing
            //since this object has a controls property which is treated in other
            //functions like clearControls.  I'm removing the accessors.
            customControls: [],

            //These are originally not part opts but declared as members
            //in initialize.  It's still considered idiomatic to put them here
            //source is here for backwards compatibility. It is not an official
            //part of the API and should not be relied upon.
            source:         null,
            /**
             * Handles rendering of tiles in the viewer. Created for each TileSource opened.
             * @member {OpenSeadragon.Drawer} drawer
             * @memberof OpenSeadragon.Viewer#
             */
            drawer:             null,
            /**
             * Resolved list of drawer type strings (after expanding 'auto', de-duplicating, and
             * normalizing: constructors are replaced by their getType() result). Used to decide
             * allowed fallbacks: WebGL drawer only falls back to canvas when the string 'canvas' is
             * in this list (see per-tile and context-loss fallback). Normalized so includes('canvas')
             * is reliable even when custom drawer constructors were passed in opts.
             * @member {string[]} drawerCandidates
             * @memberof OpenSeadragon.Viewer#
             */
            drawerCandidates:   null,
            /**
             * Keeps track of all of the tiled images in the scene.
             * @member {OpenSeadragon.World} world
             * @memberof OpenSeadragon.Viewer#
             */
            world:              null,
            /**
             * Handles coordinate-related functionality - zoom, pan, rotation, etc. Created for each TileSource opened.
             * @member {OpenSeadragon.Viewport} viewport
             * @memberof OpenSeadragon.Viewer#
             */
            viewport:       null,
            /**
             * @member {OpenSeadragon.Navigator} navigator
             * @memberof OpenSeadragon.Viewer#
             */
            navigator:      null,

            //A collection viewport is a separate viewport used to provide
            //simultaneous rendering of sets of tiles
            collectionViewport:     null,
            collectionDrawer:       null,

            //UI image resources
            //TODO: rename navImages to uiImages
            navImages:      opts.showNavigationControl === false && opts.showSequenceControl === false ?
                null :
                makeNavImages( $.extend( {}, $.DEFAULT_SETTINGS.buttonColors, opts.buttonColors ) ),

            //interface button controls
            buttonGroup:        null,

            //TODO: this is defunct so safely remove it
            profiler:       null

        }, $.DEFAULT_SETTINGS, opts );

        if ( typeof ( this.hash) === "undefined" ) {
            throw new Error("A hash must be defined, either by specifying opts.id or opts.hash.");
        }
        if ( typeof ( THIS[ this.hash ] ) !== "undefined" ) {
            // We don't want to throw an error here, as the user might have discarded
            // the previous viewer with the same hash and now want to recreate it.
            $.console.warn("Hash " + this.hash + " has already been used.");
        }

        //Private state properties
        THIS[ this.hash ] = {
            fsBoundsDelta:     new $.Point( 1, 1 ),
            prevContainerSize: null as unknown as $.Point, // set by the first update
            animating:         false,
            forceRedraw:       false,
            needsResize:       false,
            forceResize:       false,
            mouseInside:       false,
            group:             null,
            // whether we should be continuously zooming
            zooming:           false,
            // how much we should be continuously zooming by
            zoomFactor:        null,
            lastZoomTime:      null,
            fullPage:          false,
            onfullscreenchange: null,
            lastClickTime: null,
            draggingToZoom: false,
        };

        this._sequenceIndex = 0;
        this._firstOpen = true;
        this._updateRequestId = null;
        this._loadQueue = [];
        this.currentOverlays = [];
        this._updatePixelDensityRatioBind = null;

        this._lastScrollTime = $.now(); // variable used to help normalize the scroll event speed of different devices

        this._fullyLoaded = false; // variable used to track the viewer's aggregate loading state.

        this._navActionFrames = {};     // tracks cumulative pan distance per key press
        this._navActionVirtuallyHeld = {};   // marks keys virtually held after early release
        this._minNavActionFrames = 10;      // minimum pan distance per tap or key press

        this._activeActions = { // variable to keep track of currently pressed action
            // Basic arrow key panning (no modifiers)
            panUp: false,
            panDown: false,
            panLeft: false,
            panRight: false,

            // Modifier-based actions
            zoomIn: false,    // Shift + Up
            zoomOut: false    // Shift + Down
        };


        // (EventSource ran first, in super().)

        this.addHandler( 'open-failed', ( event ) => {
            const msg = $.getString( "Errors.OpenFailed", event.eventSource, event.message);
            this._showMessage( msg );
        });

        // Cooperative gesture handling is suspended in full-page/fullscreen, so re-apply the touch-action
        // and tracker config whenever full-page mode changes.
        this.addHandler( 'full-page', () => {
            this._updateCooperativeGestureHandling();
        });

        callAsFunction( $.ControlDock, this, [ opts ] );

        //Deal with tile sources
        if (this.xmlPath) {
            //Deprecated option.  Now it is preferred to use the tileSources option
            this.tileSources = [ this.xmlPath as unknown as $.TileSourceSpecifier ];
        }

        this.element              = this.element || document.getElementById( this.id ) as HTMLElement;
        this.canvas               = $.makeNeutralElement( "div" );
        this.canvas.className = "openseadragon-canvas";

        // Injecting mobile-only CSS to remove focus outline
        if (!document.querySelector('style[data-openseadragon-mobile-css]')) {
            const style = document.createElement('style');
            style.setAttribute('data-openseadragon-mobile-css', 'true');
            style.textContent =
                '@media (hover: none) {' +
                '    .openseadragon-canvas:focus {' +
                '        outline: none !important;' +
                '    }' +
                '}';
            document.head.appendChild(style);
        }

        (function( style ){
            style.width    = "100%";
            style.height   = "100%";
            style.overflow = "hidden";
            style.position = "absolute";
            style.top      = "0px";
            style.left     = "0px";
        }(this.canvas.style));
        // touch-action on the canvas (and container below) is applied by
        // _updateCooperativeGestureHandling() once the inner tracker exists.
        if ((opts.tabIndex as number | string | undefined) !== "") {
            this.canvas.tabIndex = (opts.tabIndex === undefined ? 0 : opts.tabIndex);
        }

        //the container is created through applying the ControlDock constructor above
        this.container.className = "openseadragon-container";
        (function( style ){
            style.width     = "100%";
            style.height    = "100%";
            style.position  = "relative";
            style.overflow  = "hidden";
            style.left      = "0px";
            style.top       = "0px";
            style.textAlign = "left";  // needed to protect against
        }( this.container.style ));

        this.container.insertBefore( this.canvas, this.container.firstChild );
        this.element.appendChild( this.container );
        //Used for toggling between fullscreen and default container size
        //TODO: these can be closure private and shared across Viewer
        //      instances.
        this.bodyWidth      = document.body.style.width;
        this.bodyHeight     = document.body.style.height;
        this.bodyOverflow   = document.body.style.overflow;
        this.docOverflow    = document.documentElement.style.overflow;

        this.innerTracker = new $.MouseTracker({
            userData:                 'Viewer.innerTracker',
            element:                  this.canvas,
            cooperativeGestureHandling: this._isCooperative,
            startDisabled:            !this.mouseNavEnabled,
            clickTimeThreshold:       this.clickTimeThreshold,
            clickDistThreshold:       this.clickDistThreshold,
            dblClickTimeThreshold:    this.dblClickTimeThreshold,
            dblClickDistThreshold:    this.dblClickDistThreshold,
            contextMenuHandler:       $.delegate( this, onCanvasContextMenu ),
            keyDownHandler:           $.delegate( this, onCanvasKeyDown ),
            keyUpHandler:             $.delegate(this, onCanvasKeyUp),
            keyHandler:               $.delegate( this, onCanvasKeyPress ),
            clickHandler:             $.delegate( this, onCanvasClick ),
            dblClickHandler:          $.delegate( this, onCanvasDblClick ),
            dragHandler:              $.delegate( this, onCanvasDrag ),
            dragEndHandler:           $.delegate( this, onCanvasDragEnd ),
            enterHandler:             $.delegate( this, onCanvasEnter ),
            leaveHandler:             $.delegate( this, onCanvasLeave ),
            pressHandler:             $.delegate( this, onCanvasPress ),
            releaseHandler:           $.delegate( this, onCanvasRelease ),
            nonPrimaryPressHandler:   $.delegate( this, onCanvasNonPrimaryPress ),
            nonPrimaryReleaseHandler: $.delegate( this, onCanvasNonPrimaryRelease ),
            scrollHandler:            $.delegate( this, onCanvasScroll ),
            pinchHandler:             $.delegate( this, onCanvasPinch ),
            focusHandler:             $.delegate( this, onCanvasFocus ),
            blurHandler:              $.delegate( this, onCanvasBlur ),
        });

        // Apply the initial cooperative gesture config (canvas/container touch-action + inner tracker)
        // now that the tracker exists. Single source of truth, also used on full-page change and toggle.
        this._updateCooperativeGestureHandling();

        this.outerTracker = new $.MouseTracker({
            userData:              'Viewer.outerTracker',
            element:               this.container,
            startDisabled:         !this.mouseNavEnabled,
            clickTimeThreshold:    this.clickTimeThreshold,
            clickDistThreshold:    this.clickDistThreshold,
            dblClickTimeThreshold: this.dblClickTimeThreshold,
            dblClickDistThreshold: this.dblClickDistThreshold,
            enterHandler:          $.delegate( this, onContainerEnter ),
            leaveHandler:          $.delegate( this, onContainerLeave )
        });

        if ( this.toolbar ){
            this.toolbar = new $.ControlDock({ element: this.toolbar as unknown as string | Element });
        }

        this.bindStandardControls();

        THIS[ this.hash ].prevContainerSize = _getSafeElemSize( this.container );

        if (window.ResizeObserver) {
            this._autoResizePolling = false;
            this._resizeObserver = new ResizeObserver(() => {
                THIS[this.hash].needsResize = true;
            });

            this._resizeObserver.observe(this.container, {});
        } else {
            this._autoResizePolling = true;
        }

        // Create the world
        this.world = new $.World({
            viewer: this
        });

        this.world.addHandler('add-item', (event) => {
            // For backwards compatibility, we maintain the source property
            this.source = this.world.getItemAt(0).source;

            THIS[ this.hash ].forceRedraw = true;

            if (!this._updateRequestId) {
                this._updateRequestId = scheduleUpdate( this, updateMulti );
            }

            const tiledImage = event.item as TrackedTiledImage;
            const fullyLoadedHandler =  () => {
                const newFullyLoaded = this._areAllFullyLoaded();
                if (newFullyLoaded !== this._fullyLoaded) {
                    this._fullyLoaded = newFullyLoaded;

                    /**
                     * Fired when the viewer's aggregate "fully loaded" state changes (when all
                     * TiledImages in the world have loaded tiles for the current view resolution).
                     *
                     * @event fully-loaded-change
                     * @memberof OpenSeadragon.Viewer
                     * @type {object}
                     * @property {Boolean} fullyLoaded - The new aggregate "fully loaded" value
                     * @property {OpenSeadragon.Viewer} eventSource - Reference to the Viewer instance
                     * @property {?Object} userData - Arbitrary subscriber-defined object
                     */
                    this.raiseEvent('fully-loaded-change', {
                        fullyLoaded: newFullyLoaded
                    });
                }
            };
            tiledImage._fullyLoadedHandlerForViewer = fullyLoadedHandler;
            tiledImage.addHandler('fully-loaded-change', fullyLoadedHandler);
        });

        this.world.addHandler('remove-item', (event) => {
            const tiledImage = event.item as TrackedTiledImage;

            // SAFE cleanup with existence check
            if (tiledImage._fullyLoadedHandlerForViewer) {
                tiledImage.removeHandler('fully-loaded-change', tiledImage._fullyLoadedHandlerForViewer);
                delete tiledImage._fullyLoadedHandlerForViewer; // Remove the reference
            }

            // For backwards compatibility, we maintain the source property
            if (this.world.getItemCount()) {
                this.source = this.world.getItemAt(0).source;
            } else {
                this.source = null;
            }

            THIS[ this.hash ].forceRedraw = true;
        });

        this.world.addHandler('metrics-change', (event) => {
            if (this.viewport) {
                this.viewport._setContentBounds(this.world.getHomeBounds(), this.world.getContentFactor());
            }
        });

        this.world.addHandler('item-index-change', (event) => {
            // For backwards compatibility, we maintain the source property
            this.source = this.world.getItemAt(0).source;
        });

        // Create the viewport
        this.viewport = new $.Viewport({
            containerSize:                      THIS[ this.hash ].prevContainerSize,
            springStiffness:                    this.springStiffness,
            animationTime:                      this.animationTime,
            minZoomImageRatio:                  this.minZoomImageRatio,
            maxZoomPixelRatio:                  this.maxZoomPixelRatio,
            visibilityRatio:                    this.visibilityRatio,
            wrapHorizontal:                     this.wrapHorizontal,
            wrapVertical:                       this.wrapVertical,
            defaultZoomLevel:                   this.defaultZoomLevel,
            minZoomLevel:                       this.minZoomLevel,
            maxZoomLevel:                       this.maxZoomLevel,
            viewer:                             this,
            degrees:                            this.degrees,
            flipped:                            this.flipped,
            overlayPreserveContentDirection:    this.overlayPreserveContentDirection,
            navigatorRotate:                    this.navigatorRotate,
            homeFillsViewer:                    this.homeFillsViewer,
            margins:                            this.viewportMargins,
            silenceMultiImageWarnings:          this.silenceMultiImageWarnings
        });

        this.viewport._setContentBounds(this.world.getHomeBounds(), this.world.getContentFactor());

        // Load the WebAssembly modules now if asked to (wasm: true)
        $.prepareWasm(this.wasm, this.wasmUrl);

        // Create the image loader
        this.imageLoader = new $.ImageLoader({
            jobLimit: this.imageLoaderLimit,
            timeout: opts.timeout,
            tileRetryMax: this.tileRetryMax,
            tileRetryDelay: this.tileRetryDelay
        });

        // Create the tile cache
        this.tileCache = new $.TileCache({
            maxImageCacheCount: this.maxImageCacheCount
        });

        //Create the drawer based on selected opts
        if (Object.prototype.hasOwnProperty.call(this.drawerOptions, 'useCanvas') ){
            $.console.error('useCanvas is deprecated, use the "drawer" option to indicate preferred drawer(s)');

            // for backwards compatibility, use HTMLDrawer if useCanvas is defined and is falsey
            if (!this.drawerOptions.useCanvas){
                ( this as unknown as { drawer: DrawerCandidate } ).drawer = $.HTMLDrawer;
            }

            delete this.drawerOptions.useCanvas;
        }
        // Until a drawer is created, this.drawer holds the "drawer" option.
        const drawerOption = this.drawer as unknown as DrawerCandidate | DrawerCandidate[];
        let drawerCandidates: DrawerCandidate[] = Array.isArray(drawerOption) ? drawerOption : [drawerOption];
        if (drawerCandidates.length === 0){
            // if an empty array was passed in, throw a warning and use the defaults
            // note: if the drawer option is not specified, the defaults will already be set so this won't apply
            drawerCandidates = [$.DEFAULT_SETTINGS.drawer as DrawerCandidate | DrawerCandidate[]].flat(); // ensure it is a list
            $.console.warn('No valid drawers were selected. Using the default value.');
        }

        // 'auto' is expanded in the candidate list in a platform-dependent way: on iOS-like devices
        // to ['canvas'] only, on other platforms to ['webgl', 'canvas'] so that if WebGL fails at
        // creation, canvas is tried next. Same detection as getAutoDrawerCandidates() / determineDrawer('auto').
        drawerCandidates = drawerCandidates.flatMap(
            (c) => {
                return c === 'auto' ? getAutoDrawerCandidates() : [c];
            }
        );
        drawerCandidates = drawerCandidates.filter(
            (c, i, arr) => {
                return arr.indexOf(c) === i;
            }
        );
        this.drawerCandidates = drawerCandidates.map(getDrawerTypeString).filter(Boolean) as string[];

        ( this as unknown as { drawer: null } ).drawer = null;
        for (const drawerCandidate of drawerCandidates){
            const success = this.requestDrawer(drawerCandidate, {mainDrawer: true, redrawImmediately: false});
            if(success){
                break;
            }
        }

        if (!this.drawer){
            $.console.error('No drawer could be created!');
            throw('Error with creating the selected drawer(s)');
        }

        // Pass the imageSmoothingEnabled option along to the drawer
        this.drawer.setImageSmoothingEnabled(this.imageSmoothingEnabled);

        // Overlay container
        this.overlaysContainer    = $.makeNeutralElement( "div" );
        this.canvas.appendChild( this.overlaysContainer );

        // Now that we have a drawer, see if it supports rotate. If not we need to remove the rotate buttons
        if (!this.drawer.canRotate()) {
            // Disable/remove the rotate left/right buttons since they aren't supported
            if (this.rotateLeft && this.buttonGroup) {
                i = this.buttonGroup.buttons.indexOf(this.rotateLeft);
                this.buttonGroup.buttons.splice(i, 1);
                this.buttonGroup.element.removeChild(this.rotateLeft.element);
            }
            if (this.rotateRight && this.buttonGroup) {
                i = this.buttonGroup.buttons.indexOf(this.rotateRight);
                this.buttonGroup.buttons.splice(i, 1);
                this.buttonGroup.element.removeChild(this.rotateRight.element);
            }
        }

        this._addUpdatePixelDensityRatioEvent();

        if ('navigatorAutoResize' in this) {
            $.console.warn('navigatorAutoResize is deprecated, this value will be ignored.');
        }

        //Instantiate a navigator if configured
        if ( this.showNavigator){
            this.navigator = new $.Navigator({
                element:           this.navigatorElement,
                id:                this.navigatorId,
                position:          this.navigatorPosition,
                sizeRatio:         this.navigatorSizeRatio,
                maintainSizeRatio: this.navigatorMaintainSizeRatio,
                top:               this.navigatorTop,
                left:              this.navigatorLeft,
                width:             this.navigatorWidth,
                height:            this.navigatorHeight,
                autoFade:          this.navigatorAutoFade,
                prefixUrl:         this.prefixUrl,
                viewer:            this,
                navigatorRotate:   this.navigatorRotate,
                background:        this.navigatorBackground,
                opacity:           this.navigatorOpacity,
                borderColor:       this.navigatorBorderColor,
                displayRegionColor: this.navigatorDisplayRegionColor,
                crossOriginPolicy: this.crossOriginPolicy,
                animationTime:     this.animationTime,
                drawer:            this.navigatorDrawer || opts.drawer,
                drawerOptions:     this.drawerOptions,
                loadTilesWithAjax: this.loadTilesWithAjax,
                ajaxHeaders:       this.ajaxHeaders,
                ajaxWithCredentials: this.ajaxWithCredentials,
            } as NavigatorOptions);

            this.navigator.addOnceHandler('drawer-error', (event) => {
                $.console.warn(
                    'OpenSeadragon navigator drawer error: ' + event.error +
                    ' If tiles are cross-origin, set crossOriginPolicy: "Anonymous" or ' +
                    '"use-credentials" (requires CORS headers on the tile server), or set ' +
                    'navigatorDrawer: "canvas" to use canvas explicitly.'
                );
            });
        }

        // Sequence mode
        if (this.sequenceMode) {
            this.bindSequenceControls();
        }

        // Open initial tilesources
        if (this.tileSources) {
            this.open( this.tileSources );
        }

        // Add custom controls
        for ( i = 0; i < this.customControls.length; i++ ) {
            this.addControl(
                this.customControls[ i ].id,
                {anchor: this.customControls[ i ].anchor}
            );
        }

        // Initial fade out
        $.requestAnimationFrame( () => {
            beginControlsAutoHide( this );
        } );

        // Register the viewer
        $._viewers.set(this.element, this);
    }



    /**
     * @function
     * @returns {Boolean}
     */
    isOpen(): boolean {
        return !!this.world.getItemCount();
    }

    /**
     * @internal
     * Checks whether all TiledImage instances in the viewer's world are fully loaded.
     * This determines if the entire viewer content is ready for optimal display without partial tile loading.
     * @private
     * @returns {Boolean} True if all TiledImages report being fully loaded,
     *                    false if any image still has pending tiles
     */
    _areAllFullyLoaded(): boolean {
        const count = this.world.getItemCount();

        // Iterate through all TiledImages in the viewer's world
        for (let i = 0; i < count; i++) {
            const tiledImage = this.world.getItemAt(i);

            // Return immediately if any image isn't fully loaded
            if (!tiledImage.getFullyLoaded()) {
                return false;
            }
        }
        // All images passed the check
        return true;
    }

    /**
     * @function
     * @returns {Boolean} True if all required tiles are loaded, false otherwise
     */
    getFullyLoaded(): boolean {
        return this._fullyLoaded;
    }

    /**
     * Executes the provided callback when the TiledImage is fully loaded. If already loaded,
     * schedules the callback asynchronously. Otherwise, attaches a one-time event listener
     * for the 'fully-loaded-change' event.
     * @param {Function} callback - Function to execute when loading completes
     * @memberof OpenSeadragon.Viewer.prototype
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

    /** @deprecated */
    openDzi( dzi: $.TileSourceSpecifier ): this {
        $.console.error( "[Viewer.openDzi] this function is deprecated; use Viewer.open() instead." );
        return this.open( dzi );
    }

    /** @deprecated */
    openTileSource( tileSource: $.TileSourceSpecifier ): this {
        $.console.error( "[Viewer.openTileSource] this function is deprecated; use Viewer.open() instead." );
        return this.open( tileSource );
    }

    /** @deprecated Use {@link OpenSeadragon.Viewer#buttonGroup}. */
    get buttons(): $.ButtonGroup | null {
        $.console.warn('Viewer.buttons is deprecated; Please use Viewer.buttonGroup');
        return this.buttonGroup;
    }

    /**
     * Open tiled images into the viewer, closing any others.
     * To get the TiledImage instance created by open, add an event listener for
     * {@link OpenSeadragon.Viewer.html#.event:open}, which when fired can be used to get access
     * to the instance, i.e., viewer.world.getItemAt(0).
     * @function
     * @param {OpenSeadragon.TileSourceSpecifier|OpenSeadragon.TileSourceSpecifier[]} tileSources - This can be a TiledImage
     * specifier, a TileSource specifier, or an array of either. A TiledImage specifier
     * is the same as the options parameter for {@link OpenSeadragon.Viewer#addTiledImage},
     * except for the index property; images are added in sequence.
     * A TileSource specifier is anything you could pass as the tileSource property
     * of the options parameter for {@link OpenSeadragon.Viewer#addTiledImage}.
     * @param {Number} [initialPage = undefined] - If sequenceMode is true, display this page initially
     * for the given tileSources. If specified, will overwrite the Viewer's existing initialPage property.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:open
     * @fires OpenSeadragon.Viewer.event:open-failed
     */
    open(tileSources: $.TileSourceSpecifier | $.TileSourceSpecifier[], initialPage: number | undefined = undefined): this {

        this.close();

        if (!tileSources) {
            return this;
        }

        if (this.sequenceMode && $.isArray(tileSources)) {
            if (this.referenceStrip) {
                this.referenceStrip.destroy();
                releaseReference( this, "referenceStrip" );
            }

            if (typeof initialPage !== 'undefined' && !isNaN(initialPage)) {
              this.initialPage = initialPage;
            }

            this.tileSources = tileSources;
            this._sequenceIndex = Math.max(0, Math.min(this.tileSources.length - 1, this.initialPage));
            if (this.tileSources.length) {
                this.open(this.tileSources[this._sequenceIndex]);

                if ( this.showReferenceStrip ){
                    this.addReferenceStrip();
                }
            }

            this._updateSequenceButtons( this._sequenceIndex );
            return this;
        }

        if (!$.isArray(tileSources)) {
            tileSources = [tileSources];
        }

        if (!tileSources.length) {
            return this;
        }

        this._opening = true;

        const expected = tileSources.length;
        let successes = 0;
        let failures = 0;
        let failEvent: ItemFailedEvent | undefined;

        const checkCompletion = () => {
            if (successes + failures === expected) {
                if (successes) {
                    if (this._firstOpen || !this.preserveViewport) {
                        this.viewport.goHome( true );
                        this.viewport.update();
                    }

                    this._firstOpen = false;

                    let source: unknown = tileSources[0];
                    if ((source as ItemOptions).tileSource) {
                        source = (source as ItemOptions).tileSource;
                    }

                    // Global overlays
                    if( this.overlays && !this.preserveOverlays ){
                        for ( let i = 0; i < this.overlays.length; i++ ) {
                            this.currentOverlays[ i ] = getOverlayObject( this, this.overlays[ i ] );
                        }
                    }

                    this._drawOverlays();
                    this._opening = false;

                    /**
                     * Raised when the viewer has opened and loaded one or more TileSources.
                     *
                     * @event open
                     * @memberof OpenSeadragon.Viewer
                     * @type {object}
                     * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
                     * @property {OpenSeadragon.TileSource} source - The tile source that was opened.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    // TODO: what if there are multiple sources?
                    this.raiseEvent( 'open', { source: source } );
                } else {
                    this._opening = false;

                    /**
                     * Raised when an error occurs loading a TileSource.
                     *
                     * @event open-failed
                     * @memberof OpenSeadragon.Viewer
                     * @type {object}
                     * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
                     * @property {String} message - Information about what failed.
                     * @property {String} source - The tile source that failed.
                     * @property {?Number} status - HTTP status code, if available.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( 'open-failed', failEvent );
                }
            }
        };

        const doOne = (index: number, specifier: ItemOptions | TileSourceInput) => {
            let options = specifier as ItemOptions;
            if (!$.isPlainObject(options) || !options.tileSource) {
                options = {
                    tileSource: specifier as TileSourceInput
                };
            }

            if (options.index !== undefined) {
                $.console.warn('[Viewer.open] Ignoring user-supplied index; preserving order by setting index to ' + index + '. If you need to set indexes, use addTiledImage instead.');
                delete options.index;
                // ensure we keep the order we received
                options.index = index;
            }

            if (options.collectionImmediately === undefined) {
                options.collectionImmediately = true;
            }

            const originalSuccess = options.success;
            options.success = (event) => {
                successes++;

                // TODO: now that options has other things besides tileSource, the overlays
                // should probably be at the options level, not the tileSource level.
                const overlays = (options.tileSource as TileSourceConfig).overlays;
                if (overlays) {
                    for (let i = 0; i < overlays.length; i++) {
                        this.addOverlay(overlays[i] as $.OverlayOptions);
                    }
                }

                if (originalSuccess) {
                    originalSuccess(event);
                }

                checkCompletion();
            };

            const originalError = options.error;
            options.error = (event) => {
                failures++;

                if (!failEvent) {
                    failEvent = event;
                }

                if (originalError) {
                    originalError(event);
                }

                checkCompletion();
            };

            this.addTiledImage(options as unknown as $.TileSourceSpecifier);
        };

        // TileSources
        for (let i = 0; i < tileSources.length; i++) {
            doOne(i, tileSources[i] as unknown as ItemOptions);
        }

        return this;
    }

    /**
     * Updates data within every tile in the viewer. Should be called
     * when tiles are outdated and should be re-processed. Useful mainly
     * for plugins that change tile data.
     * @function
     * @param {Boolean} [restoreTiles=true] if true, tile processing starts from the tile original data
     * @fires OpenSeadragon.Viewer.event:tile-invalidated
     * @return {OpenSeadragon.Promise<?>}
     */
    requestInvalidate(restoreTiles = true): Promise<unknown> {
        if ( !THIS[ this.hash ] || !this._drawerList ) {
            //this viewer has already been destroyed or is a child in connected mode: returning immediately
            return $.Promise.resolve();
        }

        const tStamp = $.now();
        // if drawer option broadCastTileInvalidation is enabled, this is NOOP for any but the base drawer, that runs update on all
        return $.Promise.all(this._drawerList.map(drawer => drawer.viewer.world.requestInvalidate(restoreTiles, tStamp)));
    }


    /**
     * @function
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:close
     */
    close( ): this {
        if ( !THIS[ this.hash ] ) {
            //this viewer has already been destroyed: returning immediately
            return this;
        }

        this._opening = false;

        if ( this.navigator ) {
            this.navigator.close();
        }

        if (!this.preserveOverlays) {
            this.clearOverlays();
            this.overlaysContainer.innerHTML = "";
        }

        THIS[ this.hash ].animating = false;

        this.world.removeAll();
        this.tileCache.clear();
        // Teardown: also cancel tiles waiting out tileRetryDelay, their world is going away.
        this.imageLoader.clear(true);
        /**
         * Raised when the viewer is closed (see {@link OpenSeadragon.Viewer#close}).
         *
         * @event close
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'close' );

        return this;
    }


    /**
     * Function to destroy the viewer and clean up everything created by OpenSeadragon.
     *
     * Example:
     * var viewer = OpenSeadragon({
     *   [...]
     * });
     *
     * //when you are done with the viewer:
     * viewer.destroy();
     * viewer = null; //important
     *
     * @function
     * @fires OpenSeadragon.Viewer.event:before-destroy
     * @fires OpenSeadragon.Viewer.event:destroy
     */
    destroy( ): void {
        if ( !THIS[ this.hash ] ) {
            //this viewer has already been destroyed: returning immediately
            return;
        }

        /**
         * Raised when the viewer is about to be destroyed (see {@link OpenSeadragon.Viewer#before-destroy}).
         *
         * @event before-destroy
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'before-destroy' );

        this._removeUpdatePixelDensityRatioEvent();

        this.close();

        this.clearOverlays();
        this.overlaysContainer.innerHTML = "";

        //TODO: implement this...
        //this.unbindSequenceControls()
        //this.unbindStandardControls()
        if (this._resizeObserver){
            this._resizeObserver.disconnect();
        }

        if (this.referenceStrip) {
            this.referenceStrip.destroy();
            releaseReference( this, "referenceStrip" );
        }

        if ( this._updateRequestId !== null ) {
            $.cancelAnimationFrame( this._updateRequestId as number );
            this._updateRequestId = null;
        }

        if ( this.drawer ) {
            this.drawer.destroy();
        }

        if ( this.navigator ) {
            this.navigator.destroy();
            delete THIS[ this.navigator.hash ];
            releaseReference( this, "navigator" );
        }


        if (this.buttonGroup) {
            this.buttonGroup.destroy();
        } else if (this.customButtons) {
            while (this.customButtons.length) {
                ( this.customButtons.pop() as $.Button ).destroy();
            }
        }

        if (this.paging) {
            this.paging.destroy();
        }

        // Tear down the cooperative gesture hint overlay
        // (the element is removed with the container below)
        clearTimeout( this._cooperativeOverlayTimeout ?? undefined );
        this.cooperativeOverlay = null;

        // Remove both the canvas and container elements added by OpenSeadragon
        // This will also remove its children (like the canvas)
        if (this.container && this.container.parentNode === this.element) {
            this.element.removeChild(this.container);
        }
        this.container.onsubmit = null;
        this.clearControls();

        // destroy the mouse trackers
        if (this.innerTracker){
            this.innerTracker.destroy();
        }
        if (this.outerTracker){
            this.outerTracker.destroy();
        }

        delete THIS[ this.hash ];

        // clear all our references to dom objects
        releaseReference( this, "canvas" );
        releaseReference( this, "container" );

        // Unregister the viewer
        $._viewers.delete(this.element);

        // clear our reference to the main element - they will need to pass it in again, creating a new viewer
        releaseReference( this, "element" );



        /**
         * Raised when the viewer is destroyed (see {@link OpenSeadragon.Viewer#destroy}).
         *
         * @event destroy
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'destroy' );

        this.removeAllHandlers();
    }

    /**
     * Check if the viewer has been destroyed or not yet initialized.
     * @return {boolean}
     */
    isDestroyed(): boolean {
        return !THIS[ this.hash ];
    }

    /**
     * Request a drawer for this viewer, as a supported string or drawer constructor.
     * @param {String | OpenSeadragon.DrawerBase} drawerCandidate The type of drawer to try to construct.
     * @param { Object } options
     * @param { Boolean } [options.mainDrawer] Whether to use this as the viewer's main drawer. Default = true.
     * @param { Boolean } [options.redrawImmediately] Whether to immediately draw a new frame. Only used if options.mainDrawer = true. Default = true.
     * @param { Object } [options.drawerOptions] Options for this drawer. Defaults to viewer.drawerOptions.
     * for this viewer type. See {@link OpenSeadragon.Options}.
     * @returns {Object | Boolean} The drawer that was created, or false if the requested drawer is not supported
     */
    requestDrawer(drawerCandidate: string | $.DrawerConstructor, options?: RequestDrawerOptions): $.DrawerBase | false {
        const defaultOpts = {
            mainDrawer: true,
            redrawImmediately: true,
            drawerOptions: null
        };
        const settings: RequestDrawerOptions = $.extend(true, defaultOpts, options);
        const mainDrawer = settings.mainDrawer;
        const redrawImmediately = settings.redrawImmediately;
        const drawerOptions = settings.drawerOptions;

        const oldDrawer = this.drawer;

        let Drawer: DrawerClass | null = null;

        //if the candidate inherits from a drawer base, use it
        if (drawerCandidate && typeof drawerCandidate !== "string" && drawerCandidate.prototype instanceof $.DrawerBase) {
            Drawer = drawerCandidate as DrawerClass;
            drawerCandidate = 'custom';
        } else if (typeof drawerCandidate === "string") {
            Drawer = $.determineDrawer(drawerCandidate) as DrawerClass | null;
        }

        if (!Drawer) {
            $.console.warn('Unsupported drawer %s! Drawer must be an existing string type, or a class that extends OpenSeadragon.DrawerBase.', drawerCandidate);
        }

        // Guard isSupported() in try/catch so a buggy or throwing plugin drawer cannot crash the whole viewer
        let supported = false;
        if (Drawer) {
            try {
                supported = Drawer.isSupported(drawerOptions || this.drawerOptions[drawerCandidate as string]);
            } catch (e) {
                $.console.warn('Error in %s isSupported(); treating this drawer as unsupported:', drawerCandidate, e && (e as Error).message ? (e as Error).message : e);
            }
        }
        if (supported && Drawer) {
            // if the drawer is supported, create it and return it.
            // first destroy the previous drawer
            if (oldDrawer && mainDrawer){
                oldDrawer.destroy();
            }

            // create the new drawer
            const newDrawer = new Drawer({
                viewer:             this,
                viewport:           this.viewport,
                element:            this.canvas,
                debugGridColor:     this.debugGridColor,
                options:            ( drawerOptions || this.drawerOptions[drawerCandidate as string] ) as $.BaseDrawerOptions | undefined,
            });

            if(mainDrawer){
                this.drawer = newDrawer;
                if(redrawImmediately){
                    this.forceRedraw();
                }
            }

            return newDrawer;
        }

        return false;
    }

    /**
     * @function
     * @returns {Boolean}
     */
    isMouseNavEnabled(): boolean {
        return this.innerTracker.isTracking();
    }

    /**
     * @function
     * @param {Boolean} enabled - true to enable, false to disable
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:mouse-enabled
     */
    setMouseNavEnabled( enabled: boolean ): this {
        this.innerTracker.setTracking( enabled );
        this.outerTracker.setTracking( enabled );
        /**
         * Raised when mouse/touch navigation is enabled or disabled (see {@link OpenSeadragon.Viewer#setMouseNavEnabled}).
         *
         * @event mouse-enabled
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} enabled
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'mouse-enabled', { enabled: enabled } );
        return this;
    }


    /**
     * @function
     * @returns {Boolean}
     */
    isKeyboardNavEnabled(): boolean {
        return this.keyboardNavEnabled;
    }

    /**
     * @function
     * @param {Boolean} enabled - true to enable, false to disable
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:keyboard-enabled
     */
    setKeyboardNavEnabled( enabled: boolean ): this {
        this.keyboardNavEnabled = enabled;

        /**
         * Raised when keyboard navigation is enabled or disabled (see {@link OpenSeadragon.Viewer#setKeyboardNavEnabled}).
         *
         * @event keyboard-enabled
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} enabled
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'keyboard-enabled', { enabled: enabled } );
        return this;
    }


    /**
     * @function
     * @returns {Boolean}
     */
    areControlsEnabled(): boolean {
        let enabled: number | boolean = this.controls.length;
        for( let i = 0; i < this.controls.length; i++ ){
            enabled = enabled && this.controls[ i ].isVisible();
        }
        return enabled as boolean;
    }


    /**
     * Shows or hides the controls (e.g. the default navigation buttons).
     *
     * @function
     * @param {Boolean} true to show, false to hide.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:controls-enabled
     * @fires OpenSeadragon.Viewer.event:controls-fade
     */
    setControlsEnabled( enabled: boolean ): this {
        if( enabled ){
            abortControlsAutoHide( this );
        } else {
            beginControlsAutoHide( this );
        }
        /**
         * Raised when the navigation controls are shown or hidden (see {@link OpenSeadragon.Viewer#setControlsEnabled}).
         *
         * @event controls-enabled
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} enabled
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'controls-enabled', { enabled: enabled } );
        return this;
    }

    /**
     * Turns debugging mode on or off for this viewer.
     *
     * @function
     * @param {Boolean} debugMode true to turn debug on, false to turn debug off.
     */
    setDebugMode(debugMode: boolean): void {

        for (let i = 0; i < this.world.getItemCount(); i++) {
            this.world.getItemAt(i).debugMode = debugMode;
        }

        this.debugMode = debugMode;
        this.forceRedraw();
    }

    /**
     * Changes the colors of the default button images, eg to follow a page's light/dark theme.
     * Buttons whose images were set through navImages keep them.
     *
     * @function
     * @param {Object} colors
     * @param {String} [colors.background]
     * @param {String} [colors.icon]
     * @returns {OpenSeadragon.Viewer} Chainable.
     */
    setButtonColors( colors: { background?: string; icon?: string } ): this {
        type ImageSet = Record<string, Record<string, string>>;
        const oldImages = makeNavImages( this.buttonColors ) as unknown as ImageSet;
        this.buttonColors = $.extend( {}, this.buttonColors, colors );
        const newImages = makeNavImages( this.buttonColors ) as unknown as ImageSet;
        const navImages = this.navImages as unknown as ImageSet | undefined;
        // The buttons' image elements and sources, by state suffix (imgRest, srcRest, ...).
        const buttons: Record<string, Record<string, unknown> | undefined> = {
            zoomIn:      this.zoomInButton,
            zoomOut:     this.zoomOutButton,
            home:        this.homeButton,
            fullpage:    this.fullPageButton,
            rotateleft:  this.rotateLeftButton,
            rotateright: this.rotateRightButton,
            flip:        this.flipButton,
            previous:    this.previousButton,
            next:        this.nextButton
        } as unknown as Record<string, Record<string, unknown> | undefined>;

        Object.keys( buttons ).forEach( name => {
            const images = navImages && navImages[ name ];
            if ( !images ) {
                return;
            }
            const button = buttons[ name ];
            [ "REST", "GROUP", "HOVER", "DOWN" ].forEach( state => {
                if ( images[ state ] !== oldImages[ name ][ state ] ) {
                    return;
                }
                images[ state ] = newImages[ name ][ state ];
                const suffix = state.charAt( 0 ) + state.slice( 1 ).toLowerCase();
                if ( button && button[ "img" + suffix ] ) {
                    button[ "src" + suffix ] = images[ state ];
                    ( button[ "img" + suffix ] as HTMLImageElement ).src = images[ state ];
                }
            } );
        } );
        return this;
    }

    /**
     * Update headers to include when making AJAX requests.
     *
     * Unless `propagate` is set to false (which is likely only useful in rare circumstances),
     * the updated headers are propagated to all tiled images, each of which will subsequently
     * propagate the changed headers to all their tiles.
     * If applicable, the headers of the viewer's navigator and reference strip will also be updated.
     *
     * Note that the rules for merging headers still apply, i.e. headers returned by
     * {@link OpenSeadragon.TileSource#getTileAjaxHeaders} take precedence over
     * `TiledImage.ajaxHeaders`, which take precedence over the headers here in the viewer.
     *
     * @function
     * @param {Object} ajaxHeaders Updated AJAX headers.
     * @param {Boolean} [propagate=true] Whether to propagate updated headers to tiled images, etc.
     */
    setAjaxHeaders(ajaxHeaders: object | null | undefined, propagate?: boolean): void {
        if (ajaxHeaders === null) {
            ajaxHeaders = {};
        }
        if (!ajaxHeaders || !$.isPlainObject(ajaxHeaders)) {
            $.console.error('[Viewer.setAjaxHeaders] Ignoring invalid headers, must be a plain object');
            return;
        }
        if (propagate === undefined) {
            propagate = true;
        }

        this.ajaxHeaders = ajaxHeaders;

        if (propagate) {
            for (let i = 0; i < this.world.getItemCount(); i++) {
                this.world.getItemAt(i)._updateAjaxHeaders(true);
            }

            if (this.navigator) {
                this.navigator.setAjaxHeaders(this.ajaxHeaders, true);
            }

            if (this.referenceStrip && this.referenceStrip.miniViewers) {
                for (const key in this.referenceStrip.miniViewers) {
                    this.referenceStrip.miniViewers[key].setAjaxHeaders(this.ajaxHeaders, true);
                }
            }
        }
    }

    /**
     * Adds the given button to this viewer.
     *
     * @function
     * @param {OpenSeadragon.Button} button
     */
    addButton( button: $.Button ): void {
        ( this.buttonGroup as $.ButtonGroup ).addButton(button);
    }

    /**
     * @function
     * @returns {Boolean}
     */
    isFullPage(): boolean {
        return THIS[this.hash] && THIS[ this.hash ].fullPage;
    }


    /**
     * Toggle full page mode.
     * @function
     * @param {Boolean} fullPage
     *      If true, enter full page mode.  If false, exit full page mode.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:pre-full-page
     * @fires OpenSeadragon.Viewer.event:full-page
     */
    setFullPage( fullPage: boolean ): this {

        const body = document.body;
        const bodyStyle = body.style;
        const docStyle = document.documentElement.style;
        let nodes;

        //don't bother modifying the DOM if we are already in full page mode.
        if ( fullPage === this.isFullPage() ) {
            return this;
        }

        const fullPageEventArgs = {
            fullPage: fullPage,
            preventDefaultAction: false
        };
        /**
         * Raised when the viewer is about to change to/from full-page mode (see {@link OpenSeadragon.Viewer#setFullPage}).
         *
         * @event pre-full-page
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} fullPage - True if entering full-page mode, false if exiting full-page mode.
         * @property {Boolean} preventDefaultAction - Set to true to prevent full-page mode change. Default: false.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'pre-full-page', fullPageEventArgs );
        if ( fullPageEventArgs.preventDefaultAction ) {
            return this;
        }

        if ( fullPage && this.element ) {

            this.elementSize = $.getElementSize( this.element );
            this.pageScroll = $.getPageScroll();

            this.elementMargin = this.element.style.margin;
            this.element.style.margin = "0";
            this.elementPadding = this.element.style.padding;
            this.element.style.padding = "0";

            this.bodyMargin = bodyStyle.margin;
            this.docMargin = docStyle.margin;
            bodyStyle.margin = "0";
            docStyle.margin = "0";

            this.bodyPadding = bodyStyle.padding;
            this.docPadding = docStyle.padding;
            bodyStyle.padding = "0";
            docStyle.padding = "0";

            this.bodyWidth = bodyStyle.width;
            this.docWidth = docStyle.width;
            bodyStyle.width = "100%";
            docStyle.width = "100%";

            this.bodyHeight = bodyStyle.height;
            this.docHeight = docStyle.height;
            bodyStyle.height = "100%";
            docStyle.height = "100%";

            this.bodyDisplay = bodyStyle.display;
            bodyStyle.display = "block";

            //when entering full screen on the ipad it wasn't sufficient to
            //leave the body intact as only only the top half of the screen
            //would respond to touch events on the canvas, while the bottom half
            //treated them as touch events on the document body.  Thus we make
            //them invisible (display: none) and apply the older values when we
            //go out of full screen.
            this.previousDisplayValuesOfBodyChildren = [];
            THIS[ this.hash ].prevElementParent = this.element.parentNode;
            THIS[ this.hash ].prevNextSibling = this.element.nextSibling;
            THIS[ this.hash ].prevElementWidth = this.element.style.width;
            THIS[ this.hash ].prevElementHeight = this.element.style.height;
            nodes = body.children.length;
            for ( let i = 0; i < nodes; i++ ) {
                const element = body.children[i] as HTMLElement;
                if (element === this.element) {
                    // Do not hide ourselves...
                    continue;
                }
                this.previousDisplayValuesOfBodyChildren.push({
                    element,
                    display: element.style.display
                });
                element.style.display = 'none';
            }

            //If we've got a toolbar, we need to enable the user to use css to
            //preserve it in fullpage mode
            if ( this.toolbar && this.toolbar.element ) {
                //save a reference to the parent so we can put it back
                //in the long run we need a better strategy
                this.toolbar.parentNode = this.toolbar.element.parentNode;
                this.toolbar.nextSibling = this.toolbar.element.nextSibling;
                body.appendChild( this.toolbar.element );

                //Make sure the user has some ability to style the toolbar based
                //on the mode
                $.addClass( this.toolbar.element, 'fullpage' );
            }

            $.addClass( this.element, 'fullpage' );
            body.appendChild( this.element );

            this.element.style.height = '100vh';
            this.element.style.width = '100vw';

            if ( this.toolbar && this.toolbar.element ) {
                this.element.style.height = (
                    $.getElementSize( this.element ).y - $.getElementSize( this.toolbar.element ).y
                ) + 'px';
            }

            THIS[ this.hash ].fullPage = true;

            // mouse will be inside container now
            $.delegate( this, onContainerEnter )( {} );

        } else {

            this.element.style.margin = this.elementMargin;
            this.element.style.padding = this.elementPadding;

            bodyStyle.margin = this.bodyMargin;
            docStyle.margin = this.docMargin;

            bodyStyle.padding = this.bodyPadding;
            docStyle.padding = this.docPadding;

            bodyStyle.width = this.bodyWidth;
            docStyle.width = this.docWidth;

            bodyStyle.height = this.bodyHeight;
            docStyle.height = this.docHeight;

            bodyStyle.display = this.bodyDisplay;

            body.removeChild( this.element );
            nodes = this.previousDisplayValuesOfBodyChildren.length;
            for ( let i = 0; i < nodes; i++ ) {
                const { element, display } = this.previousDisplayValuesOfBodyChildren[i];
                element.style.display = display;
            }

            $.removeClass( this.element, 'fullpage' );
            ( THIS[ this.hash ].prevElementParent as Node ).insertBefore(
                this.element,
                THIS[ this.hash ].prevNextSibling as Node | null
            );

            //If we've got a toolbar, we need to enable the user to use css to
            //reset it to its original state
            if ( this.toolbar && this.toolbar.element ) {
                body.removeChild( this.toolbar.element );

                //Make sure the user has some ability to style the toolbar based
                //on the mode
                $.removeClass( this.toolbar.element, 'fullpage' );

                ( this.toolbar.parentNode as Node ).insertBefore(
                    this.toolbar.element,
                    this.toolbar.nextSibling as Node | null
                );
                delete this.toolbar.parentNode;
                delete this.toolbar.nextSibling;
            }

            this.element.style.width = THIS[ this.hash ].prevElementWidth as string;
            this.element.style.height = THIS[ this.hash ].prevElementHeight as string;

            // After exiting fullPage or fullScreen, it can take some time
            // before the browser can actually set the scroll.
            let restoreScrollCounter = 0;
            const restoreScroll = () => {
                $.setPageScroll( this.pageScroll );
                const pageScroll = $.getPageScroll();
                restoreScrollCounter++;
                if (restoreScrollCounter < 10 &&
                    (pageScroll.x !== this.pageScroll.x ||
                    pageScroll.y !== this.pageScroll.y)) {
                    $.requestAnimationFrame( restoreScroll );
                }
            };
            $.requestAnimationFrame( restoreScroll );

            THIS[ this.hash ].fullPage = false;

            // mouse will likely be outside now
            $.delegate( this, onContainerLeave )( { } );

        }

        if ( this.navigator && this.viewport ) {
            this.navigator.update( this.viewport );
        }

        /**
         * Raised when the viewer has changed to/from full-page mode (see {@link OpenSeadragon.Viewer#setFullPage}).
         *
         * @event full-page
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} fullPage - True if changed to full-page mode, false if exited full-page mode.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'full-page', { fullPage: fullPage } );

        return this;
    }

    /**
     * Toggle full screen mode if supported. Toggle full page mode otherwise.
     * @function
     * @param {Boolean} fullScreen
     *      If true, enter full screen mode.  If false, exit full screen mode.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:pre-full-screen
     * @fires OpenSeadragon.Viewer.event:full-screen
     */
    setFullScreen( fullScreen: boolean ): this {

        if ( !$.supportsFullScreen ) {
            return this.setFullPage( fullScreen );
        }

        if ( $.isFullScreen() === fullScreen ) {
            return this;
        }

        const fullScreenEventArgs = {
            fullScreen: fullScreen,
            preventDefaultAction: false
        };
        /**
         * Raised when the viewer is about to change to/from full-screen mode (see {@link OpenSeadragon.Viewer#setFullScreen}).
         * Note: the pre-full-screen event is not raised when the user is exiting
         * full-screen mode by pressing the Esc key. In that case, consider using
         * the full-screen, pre-full-page or full-page events.
         *
         * @event pre-full-screen
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} fullScreen - True if entering full-screen mode, false if exiting full-screen mode.
         * @property {Boolean} preventDefaultAction - Set to true to prevent full-screen mode change. Default: false.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'pre-full-screen', fullScreenEventArgs );
        if ( fullScreenEventArgs.preventDefaultAction ) {
            return this;
        }

        if ( fullScreen ) {

            this.setFullPage( true );
            // If the full page mode is not actually entered, we need to prevent
            // the full screen mode.
            if ( !this.isFullPage() ) {
                return this;
            }

            this.fullPageStyleWidth = this.element.style.width;
            this.fullPageStyleHeight = this.element.style.height;
            this.element.style.width = '100%';
            this.element.style.height = '100%';

            const onFullScreenChange = () => {
                if (!THIS[ this.hash ]) {
                    $.removeEvent( document, $.fullScreenEventName, onFullScreenChange );
                    $.removeEvent( document, $.fullScreenErrorEventName, onFullScreenChange );
                    return;
                }

                const isFullScreen = $.isFullScreen();
                if ( !isFullScreen ) {
                    $.removeEvent( document, $.fullScreenEventName, onFullScreenChange );
                    $.removeEvent( document, $.fullScreenErrorEventName, onFullScreenChange );

                    this.setFullPage( false );
                    if ( this.isFullPage() ) {
                        this.element.style.width = this.fullPageStyleWidth;
                        this.element.style.height = this.fullPageStyleHeight;
                    }
                }
                if ( this.navigator && this.viewport ) {
                    //09/08/2018 - Fabroh : Fix issue #1504 : Ensure to get the navigator updated on fullscreen out with custom location with a timeout
                    setTimeout(() => {
                        this.navigator.update( this.viewport );
                    });
                }
                /**
                 * Raised when the viewer has changed to/from full-screen mode (see {@link OpenSeadragon.Viewer#setFullScreen}).
                 *
                 * @event full-screen
                 * @memberof OpenSeadragon.Viewer
                 * @type {object}
                 * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
                 * @property {Boolean} fullScreen - True if changed to full-screen mode, false if exited full-screen mode.
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.raiseEvent( 'full-screen', { fullScreen: isFullScreen } );
            };
            $.addEvent( document, $.fullScreenEventName, onFullScreenChange );
            $.addEvent( document, $.fullScreenErrorEventName, onFullScreenChange );

            $.requestFullScreen( document.body );

        } else {
            $.exitFullScreen();
        }
        return this;
    }

    /**
     * @function
     * @returns {Boolean}
     */
    isVisible(): boolean {
        return this.container.style.visibility !== "hidden";
    }


    //
    /**
     * @function
     * @returns {Boolean} returns true if the viewer is in fullscreen
     */
    isFullScreen(): boolean {
        return $.isFullScreen() && this.isFullPage();
    }

    /**
     * @function
     * @param {Boolean} visible
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:visible
     */
    setVisible( visible: boolean ): this {
        this.container.style.visibility = visible ? "" : "hidden";
        /**
         * Raised when the viewer is shown or hidden (see {@link OpenSeadragon.Viewer#setVisible}).
         *
         * @event visible
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Boolean} visible
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'visible', { visible: visible } );
        return this;
    }

    /**
     * @typedef OpenSeadragon.TileSourceSpecifier
     * @property {Object} options
     * @property {OpenSeadragon.TileSource|String|Object|Function} options.tileSource - The TileSource specifier.
     * A String implies a url used to determine the tileSource implementation
     *      based on the file extension of url. JSONP is implied by *.js,
     *      otherwise the url is retrieved as text and the resulting text is
     *      introspected to determine if its json, xml, or text and parsed.
     * An Object implies an inline configuration which has a single
     *      property sufficient for being able to determine tileSource
     *      implementation. If the object has a property which is a function
     *      named 'getTileUrl', it is treated as a custom TileSource.
     * @property {Number} [options.index] The index of the item. Added on top of
     * all other items if not specified.
     * @property {Boolean} [options.replace=false] If true, the item at options.index will be
     * removed and the new item is added in its place. options.tileSource will be
     * interpreted and fetched if necessary before the old item is removed to avoid leaving
     * a gap in the world.
     * @property {Number} [options.x=0] The X position for the image in viewport coordinates.
     * @property {Number} [options.y=0] The Y position for the image in viewport coordinates.
     * @property {Number} [options.width=1] The width for the image in viewport coordinates.
     * @property {Number} [options.height] The height for the image in viewport coordinates.
     * @property {OpenSeadragon.Rect} [options.fitBounds] The bounds in viewport coordinates
     * to fit the image into. If specified, x, y, width and height get ignored.
     * @property {OpenSeadragon.Placement} [options.fitBoundsPlacement=OpenSeadragon.Placement.CENTER]
     * How to anchor the image in the bounds if options.fitBounds is set.
     * @property {OpenSeadragon.Rect} [options.clip] - An area, in image pixels, to clip to
     * (portions of the image outside of this area will not be visible). Only works on
     * browsers that support the HTML5 canvas.
     * @property {Number} [options.opacity=1] Proportional opacity of the tiled images (1=opaque, 0=hidden)
     * @property {Boolean} [options.preload=false] Default switch for loading hidden images (true loads, false blocks)
     * @property {Boolean} [options.zombieCache] In the case that this method removes any TiledImage instance,
     *      allow the item-referenced cache to remain in memory even without active tiles. Default false.
     * @property {Number} [options.degrees=0] Initial rotation of the tiled image around
     * its center in degrees.
     * @property {Boolean} [options.flipped=false] Whether to horizontally flip the image.
     * @property {String} [options.compositeOperation] How the image is composited onto other images.
     * @property {String} [options.crossOriginPolicy] The crossOriginPolicy for this specific image,
     * overriding viewer.crossOriginPolicy.
     * @property {Boolean} [options.ajaxWithCredentials] Whether to set withCredentials on tile AJAX
     * @property {Boolean} [options.loadTilesWithAjax]
     *      Whether to load tile data using AJAX requests.
     *      Defaults to the setting in {@link OpenSeadragon.Options}.
     * @property {Object} [options.ajaxHeaders]
     *      A set of headers to include when making tile AJAX requests.
     *      Note that these headers will be merged over any headers specified in {@link OpenSeadragon.Options}.
     *      Specifying a falsy value for a header will clear its existing value set at the Viewer level (if any).
     * @property {Function} [options.success] A function that gets called when the image is
     * successfully added. It's passed the event object which contains a single property:
     * "item", which is the resulting instance of TiledImage.
     * @property {Function} [options.error] A function that gets called if the image is
     * unable to be added. It's passed the error event object, which contains "message"
     * and "source" properties.
     * @property {Boolean} [options.collectionImmediately=false] If collectionMode is on,
     * specifies whether to snap to the new arrangement immediately or to animate to it.
     * @property {String|CanvasGradient|CanvasPattern|Function} [options.placeholderFillStyle] - See {@link OpenSeadragon.Options}.
     * @param {string|string[]} [options.originalDataType=undefined]
     *      A default format to convert tiles to at the beginning. The format is the base tile format,
     *      and this can optimize rendering or processing logics in case for example a plugin always requires a certain
     *      format to convert to.
     */

    /**
     * Add a tiled image to the viewer.
     * options.tileSource can be anything that {@link OpenSeadragon.Viewer#open}
     *  supports except arrays of images.
     * Note that you can specify options.width or options.height, but not both.
     * The other dimension will be calculated according to the item's aspect ratio.
     * If collectionMode is on (see {@link OpenSeadragon.Options}), the new image is
     * automatically arranged with the others.
     * @function
     * @param {OpenSeadragon.TileSourceSpecifier} options
     * @fires OpenSeadragon.World.event:add-item
     * @fires OpenSeadragon.Viewer.event:add-item-failed
     */
    addTiledImage( options: $.TileSourceSpecifier ): void {
        // The options as the viewer reads them, including those it and the navigator add.
        const opts = options as unknown as ItemOptions;
        $.console.assert(opts, "[Viewer.addTiledImage] opts is required");
        $.console.assert(opts.tileSource, "[Viewer.addTiledImage] opts.tileSource is required");
        $.console.assert(!opts.replace || ((opts.index as number) > -1 && (opts.index as number) < this.world.getItemCount()),
            "[Viewer.addTiledImage] if opts.replace is used, opts.index must be a valid index in Viewer.world");

        this._hideMessage();

        const originalSuccess = opts.success;
        const originalError = opts.error;
        if (opts.replace) {
            opts.replaceItem = this.world.getItemAt(opts.index as number);
        }

        const myQueueItem: QueueItem = {
            options: opts
        };

        this._loadQueue.push(myQueueItem);

        const refreshWorld = (theItem: QueueItem) => {
            if (this.collectionMode) {
                this.world.arrange({
                    immediately: theItem.options.collectionImmediately,
                    rows: this.collectionRows,
                    columns: this.collectionColumns,
                    layout: this.collectionLayout,
                    tileSize: this.collectionTileSize,
                    tileMargin: this.collectionTileMargin
                });
                this.world.setAutoRefigureSizes(true);
            }
        };

        const raiseAddItemFailed = ( event: ItemFailedEvent ) => {
            for (let i = 0; i < this._loadQueue.length; i++) {
                if (this._loadQueue[i] === myQueueItem) {
                    this._loadQueue.splice(i, 1);
                    break;
                }
            }

            if (this._loadQueue.length === 0) {
                refreshWorld(myQueueItem);
            }

            /**
             * Raised when an error occurs while adding a item.
             * @event add-item-failed
             * @memberOf OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
             * @property {String} message
             * @property {String} source
             * @property {Object} opts The opts passed to the addTiledImage method.
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            this.raiseEvent( 'add-item-failed', event );

            if (originalError) {
                originalError(event);
            }
        };

        if ($.isArray(opts.tileSource)) {
            setTimeout(function() {
                raiseAddItemFailed({
                    message: "[Viewer.addTiledImage] Sequences can not be added; add them one at a time instead.",
                    source: opts.tileSource,
                    options: opts
                });
            });
            return;
        }

        // ensure nobody provided such entry
        delete myQueueItem.tiledImage;
        opts.success = event => {
            myQueueItem.tiledImage = event.item;
            myQueueItem.originalSuccess = originalSuccess;

            let queueItem, optionsClone;
            while (this._loadQueue.length) {
                queueItem = this._loadQueue[0];
                const tiledImage = queueItem.tiledImage;
                if (!tiledImage) {
                    break;
                }

                this._loadQueue.splice(0, 1);
                const tileSource = tiledImage.source;

                if (queueItem.options.replace) {
                    const replaced = queueItem.options.replaceItem as $.TiledImage;
                    const newIndex = this.world.getIndexOfItem(replaced);
                    if (newIndex !== -1) {
                        queueItem.options.index = newIndex;
                    }
                    if (!replaced._zombieCache && replaced.source.equals(tileSource)) {
                        replaced.allowZombieCache(true);
                    }
                    this.world.removeItem(replaced);
                }

                if (this.collectionMode) {
                    this.world.setAutoRefigureSizes(false);
                }

                if (this.navigator) {
                    optionsClone = $.extend({}, queueItem.options, {
                        replace: false, // navigator already removed the layer, nothing to replace
                        originalTiledImage: tiledImage,
                        tileSource: tileSource
                    });

                    this.navigator.addTiledImage(optionsClone as $.TileSourceSpecifier);
                }

                this.world.addItem( tiledImage, {
                    index: queueItem.options.index
                });

                if (this._loadQueue.length === 0) {
                    //this restores the autoRefigureSizes flag to true.
                    refreshWorld(queueItem);
                }

                if (this.world.getItemCount() === 1 && !this.preserveViewport) {
                    this.viewport.goHome(true);
                }

                if (queueItem.originalSuccess) {
                    queueItem.originalSuccess({
                        item: tiledImage
                    });
                }

                // It might happen processReadyItems() is called after viewer.destroy()
                if (this.drawer) {
                    // This is necessary since drawer might react upon finalized tiled image, after
                    // all events have been processed.
                    this.drawer.tiledImageCreated(tiledImage);
                }
            }
        };
        opts.error = raiseAddItemFailed;
        this.instantiateTiledImageClass(options);
    }

    /**
     * Create a TiledImage Instance. This instance is not integrated into the viewer
     * and can be used to for example draw custom data in offscreen fashion by instantiating
     * offscreen drawer, creating detached tiled images, forcing them to load certain region
     * and calling drawer.draw([my tiled images]).
     * @param {OpenSeadragon.TileSourceSpecifier} options options to create the image. Some properties
     *   are unused, these properties drive how the image is inserted into the world, and therefore
     *   they are not used in the pure creation of the TiledImage.
     * @return {OpenSeadragon.Promise<OpenSeadragon.TiledImage|object>} A promise that resolves to the created TiledImage.
     *   Also, old options.error and options.success callbacks can be used instead to handle the output.
     */
    instantiateTiledImageClass( options: $.TileSourceSpecifier ): Promise<$.TiledImage | object> {
        // The options as the viewer reads them, including those it and the navigator add.
        const opts = options as unknown as ItemOptions;
        return this.instantiateTileSourceClass(options).then(result => {
            const event = result as { source: $.TileSource };
            // add everybody at the front of the queue that's ready to go
            const tiledImage = new $.TiledImage({
                viewer: this,
                source: event.source,
                viewport: this.viewport,
                drawer: this.drawer,
                tileCache: this.tileCache,
                imageLoader: this.imageLoader,
                x: opts.x,
                y: opts.y,
                width: opts.width,
                height: opts.height,
                fitBounds: opts.fitBounds,
                fitBoundsPlacement: opts.fitBoundsPlacement,
                clip: opts.clip,
                placeholderFillStyle: opts.placeholderFillStyle,
                opacity: opts.opacity,
                preload: opts.preload,
                degrees: opts.degrees,
                flipped: opts.flipped,
                compositeOperation: opts.compositeOperation,
                springStiffness: this.springStiffness,
                animationTime: this.animationTime,
                minZoomImageRatio: this.minZoomImageRatio,
                wrapHorizontal: this.wrapHorizontal,
                wrapVertical: this.wrapVertical,
                maxTilesPerFrame: this.maxTilesPerFrame,
                loadDestinationTilesOnAnimation: this.loadDestinationTilesOnAnimation,
                immediateRender: this.immediateRender,
                blendTime: this.blendTime,
                alwaysBlend: this.alwaysBlend,
                minPixelRatio: this.minPixelRatio,
                discardLevelsBelowDownsampleRatio: this.discardLevelsBelowDownsampleRatio,
                smoothTileEdgesMinZoom: this.smoothTileEdgesMinZoom,
                iOSDevice: this.iOSDevice,
                crossOriginPolicy: opts.crossOriginPolicy,
                ajaxWithCredentials: opts.ajaxWithCredentials,
                loadTilesWithAjax: opts.loadTilesWithAjax,
                ajaxHeaders: opts.ajaxHeaders,
                debugMode: this.debugMode,
                subPixelRoundingForTransparency: this.subPixelRoundingForTransparency as $.TiledImageInitOptions["subPixelRoundingForTransparency"],
                callTileLoadedWithCachedData: this.callTileLoadedWithCachedData,
                originalDataType: opts.originalDataType,
                rawPixelsWindow: opts.rawPixelsWindow !== undefined ? opts.rawPixelsWindow : this.rawPixelsWindow
            });

            ( opts.success as NonNullable<ItemOptions["success"]> )({
                item: tiledImage
            });
            return tiledImage;
        }).catch(e => {
            if (opts.error) {
                opts.error(e);
                return e;
            }
            throw e;
        });
    }

    /**
     * Attempts to initialize a TileSource from various input types and configuration formats.
     * Handles string URLs, raw XML/JSON strings, inline configuration objects, or custom TileSource implementations.
     *
     * @function
     * @param {OpenSeadragon.TileSourceSpecifier} options options to create the image. Some properties
     * @return {OpenSeadragon.Promise<object>} A promise that resolves to info object carrying 'source' and 'message'.
     *   Message is provided only on error, in that case the source is reference to the original source parameter that
     *   was defining the TileSource. On success, the source is a TileSource instance.
     */
    instantiateTileSourceClass( options: $.TileSourceSpecifier ): Promise<object> {
        // The options as the viewer reads them, including those it and the navigator add.
        const opts = options as unknown as ItemOptions;
        return new $.Promise( ( resolve, reject ) => {
            if (opts.placeholderFillStyle === undefined) {
                opts.placeholderFillStyle = this.placeholderFillStyle;
            }
            if (opts.opacity === undefined) {
                opts.opacity = this.opacity;
            }
            if (opts.preload === undefined) {
                opts.preload = this.preload;
            }
            if (opts.compositeOperation === undefined) {
                opts.compositeOperation = this.compositeOperation;
            }
            if (opts.crossOriginPolicy === undefined) {
                const sourcePolicy = (opts.tileSource as TileSourceConfig).crossOriginPolicy;
                opts.crossOriginPolicy = (sourcePolicy !== undefined ?
                    sourcePolicy : this.crossOriginPolicy) as string;
            }
            if (opts.ajaxWithCredentials === undefined) {
                opts.ajaxWithCredentials = this.ajaxWithCredentials;
            }
            if (opts.loadTilesWithAjax === undefined) {
                opts.loadTilesWithAjax = this.loadTilesWithAjax;
            }
            if (!$.isPlainObject(opts.ajaxHeaders)) {
                opts.ajaxHeaders = {};
            }

            // A string, a parsed document or configuration, or a TileSource;
            // config is the same value, seen as a configuration.
            let tileSource: unknown = opts.tileSource;
            let config = tileSource as TileSourceConfig;

            //allow plain xml strings or json strings to be parsed here
            if ( $.type( tileSource ) === 'string' ) {
                const text = tileSource as string;
                //xml should start with "<" and end with ">"
                if ( text.match( /^\s*<.*>\s*$/ ) ) {
                    tileSource = $.parseXml( text );
                    //json should start with "{" or "[" and end with "}" or "]"
                } else if ( text.match(/^\s*[{[].*[}\]]\s*$/ ) ) {
                    try {
                        tileSource = $.parseJSON(text);
                    } catch (e) {
                        //tileSource = tileSource;
                    }
                }
            }

            config = tileSource as TileSourceConfig;

            function waitUntilReady(tileSource: $.TileSource, originalTileSource: unknown) {
                if (tileSource.ready) {
                    resolve({
                        source: tileSource
                    });
                } else {
                    tileSource.addHandler('ready', function (event: { tileSource: $.TileSource }) {
                        resolve({
                            source: event.tileSource
                        });
                    });
                    tileSource.addHandler('open-failed', function (event: { message: string; status?: number }) {
                        reject({
                            message: event.message,
                            source: originalTileSource,
                            status: event.status,
                        });
                    });
                }
            }

            setTimeout(() => {
                if ( $.type( tileSource ) === 'string' ) {
                    //If its still a string it means it must be a url at this point
                    const urlSource = new $.TileSource(<$.TileSourceOptions>{
                        url: tileSource as string,
                        crossOriginPolicy: opts.crossOriginPolicy !== undefined ?
                            opts.crossOriginPolicy : this.crossOriginPolicy,
                        ajaxWithCredentials: this.ajaxWithCredentials,
                        ajaxHeaders: $.extend({}, this.ajaxHeaders, opts.ajaxHeaders),
                        splitHashDataForPost: this.splitHashDataForPost,
                    });
                    tileSource = urlSource;
                    waitUntilReady(urlSource, urlSource);
                } else if ($.isPlainObject(tileSource) || config.nodeType) {
                    if (config.crossOriginPolicy === undefined &&
                        (opts.crossOriginPolicy !== undefined || this.crossOriginPolicy !== undefined)) {
                        config.crossOriginPolicy = opts.crossOriginPolicy !== undefined ?
                            opts.crossOriginPolicy : this.crossOriginPolicy;
                    }
                    if (config.ajaxWithCredentials === undefined) {
                        config.ajaxWithCredentials = this.ajaxWithCredentials;
                    }

                    if ( $.isFunction( config.getTileUrl ) ) {
                        //Custom tile source
                        const customTileSource = new $.TileSource( config as $.TileSourceOptions );
                        customTileSource.getTileUrl = config.getTileUrl as $.TileSource["getTileUrl"];
                        config.ready = false;
                        waitUntilReady(customTileSource, tileSource);
                    } else {
                        //inline configuration
                        // determineType and configure only read the instance's options, so the viewer stands in.
                        const $TileSource = $.TileSource.determineType( this as unknown as $.TileSource, config, null as unknown as undefined );
                        if ( !$TileSource ) {
                            reject({
                                message: "Unable to load TileSource",
                                source: tileSource,
                                error: true
                            });
                            return;
                        }
                        const tileOptions = $TileSource.prototype.configure.apply( this, [ config as object ] );
                        tileOptions.ready = false;
                        waitUntilReady(new $TileSource(tileOptions), tileSource);
                    }
                } else {
                    //can assume it's already a tile source implementation, force inheritance
                    waitUntilReady(tileSource as $.TileSource, tileSource);
                }
            });
        });
    }

    /**
     * Add a simple image to the viewer.
     * The options are the same as the ones in {@link OpenSeadragon.Viewer#addTiledImage}
     * except for options.tileSource which is replaced by options.url.
     * @function
     * @param {Object} options - See {@link OpenSeadragon.Viewer#addTiledImage}
     * for all the options
     * @param {String} options.url - The URL of the image to add.
     * @fires OpenSeadragon.World.event:add-item
     * @fires OpenSeadragon.Viewer.event:add-item-failed
     */
    addSimpleImage(options: $.SimpleImageOptions): void {
        $.console.assert(options, "[Viewer.addSimpleImage] options is required");
        $.console.assert(options.url, "[Viewer.addSimpleImage] options.url is required");

        const opts = $.extend({}, options, {
            tileSource: {
                type: 'image',
                url:  options.url
            }
        });
        delete opts.url;
        this.addTiledImage(opts);
    }

    /** @deprecated */
    addLayer( options: object ): this {

        $.console.error( "[Viewer.addLayer] this function is deprecated; use Viewer.addTiledImage() instead." );

        // The add-layer events are deprecated, so the event map leaves them out.
        const raiseLegacyEvent = this.raiseEvent as ( eventName: string, eventArgs?: object ) => boolean;
        const optionsClone = $.extend({}, options, {
            success: (event: { item: $.TiledImage }) => {
                raiseLegacyEvent.call(this, "add-layer", {
                    options: options,
                    drawer: event.item
                });
            },
            error: (event: ItemFailedEvent) => {
                raiseLegacyEvent.call(this, "add-layer-failed", event);
            }
        });

        this.addTiledImage(optionsClone);
        return this;
    }

    /** @deprecated */
    getLayerAtLevel( level: number ): $.TiledImage {
        $.console.error( "[Viewer.getLayerAtLevel] this function is deprecated; use World.getItemAt() instead." );
        return this.world.getItemAt(level);
    }

    /** @deprecated */
    getLevelOfLayer( drawer: $.TiledImage ): number {
        $.console.error( "[Viewer.getLevelOfLayer] this function is deprecated; use World.getIndexOfItem() instead." );
        return this.world.getIndexOfItem(drawer);
    }

    /** @deprecated */
    getLayersCount(): number {
        $.console.error( "[Viewer.getLayersCount] this function is deprecated; use World.getItemCount() instead." );
        return this.world.getItemCount();
    }

    /** @deprecated */
    setLayerLevel( drawer: $.TiledImage, level: number ): void {
        $.console.error( "[Viewer.setLayerLevel] this function is deprecated; use World.setItemIndex() instead." );
        return this.world.setItemIndex(drawer, level);
    }

    /** @deprecated */
    removeLayer( drawer: $.TiledImage ): void {
        $.console.error( "[Viewer.removeLayer] this function is deprecated; use World.removeItem() instead." );
        return this.world.removeItem(drawer);
    }

    /**
     * Force the viewer to redraw its contents.
     * @returns {OpenSeadragon.Viewer} Chainable.
     */
    forceRedraw(): this {
        THIS[ this.hash ].forceRedraw = true;
        return this;
    }

    /**
     * Force the viewer to reset its size to match its container.
     */
    forceResize(): void {
        THIS[this.hash].needsResize = true;
        THIS[this.hash].forceResize = true;
    }

    /**
     * @function
     * @returns {OpenSeadragon.Viewer} Chainable.
     */
    bindSequenceControls(): this {

        //////////////////////////////////////////////////////////////////////////
        // Image Sequence Controls
        //////////////////////////////////////////////////////////////////////////
        const onFocusHandler          = $.delegate( this, onFocus );
        const onBlurHandler           = $.delegate( this, onBlur );
        const onNextHandler           = $.delegate( this, this.goToNextPage );
        const onPreviousHandler       = $.delegate( this, this.goToPreviousPage );
        const navImages               = this.navImages;
        let useGroup                  = true;

        if( this.showSequenceControl ){

            if( this.previousButton || this.nextButton ){
                //if we are binding to custom buttons then layout and
                //grouping is the responsibility of the page author
                useGroup = false;
            }

            this.previousButton = new $.Button({
                element:    this.previousButton ? $.getElement( this.previousButton as unknown as string | Element ) as HTMLElement : undefined,
                clickTimeThreshold: this.clickTimeThreshold,
                clickDistThreshold: this.clickDistThreshold,
                tooltip:    $.getString( "Tooltips.PreviousPage" ),
                srcRest:    resolveUrl( this.prefixUrl, navImages.previous.REST ),
                srcGroup:   resolveUrl( this.prefixUrl, navImages.previous.GROUP ),
                srcHover:   resolveUrl( this.prefixUrl, navImages.previous.HOVER ),
                srcDown:    resolveUrl( this.prefixUrl, navImages.previous.DOWN ),
                onRelease:  onPreviousHandler,
                onFocus:    onFocusHandler,
                onBlur:     onBlurHandler
            });

            this.nextButton = new $.Button({
                element:    this.nextButton ? $.getElement( this.nextButton as unknown as string | Element ) as HTMLElement : undefined,
                clickTimeThreshold: this.clickTimeThreshold,
                clickDistThreshold: this.clickDistThreshold,
                tooltip:    $.getString( "Tooltips.NextPage" ),
                srcRest:    resolveUrl( this.prefixUrl, navImages.next.REST ),
                srcGroup:   resolveUrl( this.prefixUrl, navImages.next.GROUP ),
                srcHover:   resolveUrl( this.prefixUrl, navImages.next.HOVER ),
                srcDown:    resolveUrl( this.prefixUrl, navImages.next.DOWN ),
                onRelease:  onNextHandler,
                onFocus:    onFocusHandler,
                onBlur:     onBlurHandler
            });

            if( !this.navPrevNextWrap ){
                this.previousButton.disable();
            }

            if (!this.tileSources || !this.tileSources.length) {
                this.nextButton.disable();
            }

            if( useGroup ){
                this.paging = new $.ButtonGroup({
                    buttons: [
                        this.previousButton,
                        this.nextButton
                    ],
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold
                });

                this.pagingControl = this.paging.element;

                if( this.toolbar ){
                    this.toolbar.addControl(
                        this.pagingControl,
                        {anchor: $.ControlAnchor.BOTTOM_RIGHT}
                    );
                }else{
                    this.addControl(
                        this.pagingControl,
                        {anchor: this.sequenceControlAnchor || $.ControlAnchor.TOP_LEFT}
                    );
                }
            }
        }
        return this;
    }


    /**
     * @function
     * @returns {OpenSeadragon.Viewer} Chainable.
     */
    bindStandardControls(): this {
        //////////////////////////////////////////////////////////////////////////
        // Navigation Controls
        //////////////////////////////////////////////////////////////////////////
        const beginZoomingInHandler   = $.delegate( this, this.startZoomInAction );
        const endZoomingHandler       = $.delegate( this, this.endZoomAction );
        const doSingleZoomInHandler   = $.delegate( this, this.singleZoomInAction );
        const beginZoomingOutHandler  = $.delegate( this, this.startZoomOutAction );
        const doSingleZoomOutHandler  = $.delegate( this, this.singleZoomOutAction );
        const onHomeHandler           = $.delegate( this, onHome );
        const onFullScreenHandler     = $.delegate( this, onFullScreen );
        const onRotateLeftHandler     = $.delegate( this, onRotateLeft );
        const onRotateRightHandler    = $.delegate( this, onRotateRight );
        const onFlipHandler           = $.delegate( this, onFlip);
        const onFocusHandler          = $.delegate( this, onFocus );
        const onBlurHandler           = $.delegate( this, onBlur );
        const navImages               = this.navImages;
        const buttons                 = [];
        let useGroup                = true;


        if ( this.showNavigationControl ) {

            if( this.zoomInButton || this.zoomOutButton ||
                this.homeButton || this.fullPageButton ||
                this.rotateLeftButton || this.rotateRightButton ||
                this.flipButton ) {
                //if we are binding to custom buttons then layout and
                //grouping is the responsibility of the page author
                useGroup = false;
            }

            if ( this.showZoomControl ) {
                buttons.push( this.zoomInButton = new $.Button({
                    element:    this.zoomInButton ? $.getElement( this.zoomInButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.ZoomIn" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.zoomIn.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.zoomIn.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.zoomIn.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.zoomIn.DOWN ),
                    onPress:    beginZoomingInHandler,
                    onRelease:  endZoomingHandler,
                    onClick:    doSingleZoomInHandler,
                    onEnter:    beginZoomingInHandler,
                    onExit:     endZoomingHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));

                buttons.push( this.zoomOutButton = new $.Button({
                    element:    this.zoomOutButton ? $.getElement( this.zoomOutButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.ZoomOut" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.zoomOut.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.zoomOut.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.zoomOut.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.zoomOut.DOWN ),
                    onPress:    beginZoomingOutHandler,
                    onRelease:  endZoomingHandler,
                    onClick:    doSingleZoomOutHandler,
                    onEnter:    beginZoomingOutHandler,
                    onExit:     endZoomingHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));

                const updateZoomButtonsHandler = $.delegate( this, this._updateZoomButtons );
                this.addHandler( 'open', updateZoomButtonsHandler );
                this.addHandler( 'reset-size', updateZoomButtonsHandler );
                this.addHandler( 'viewport-change', updateZoomButtonsHandler );
            }

            if ( this.showHomeControl ) {
                buttons.push( this.homeButton = new $.Button({
                    element:    this.homeButton ? $.getElement( this.homeButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.Home" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.home.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.home.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.home.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.home.DOWN ),
                    onRelease:  onHomeHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));
            }

            if ( this.showFullPageControl ) {
                buttons.push( this.fullPageButton = new $.Button({
                    element:    this.fullPageButton ? $.getElement( this.fullPageButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.FullPage" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.fullpage.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.fullpage.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.fullpage.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.fullpage.DOWN ),
                    onRelease:  onFullScreenHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));
            }

            if ( this.showRotationControl ) {
                buttons.push( this.rotateLeftButton = new $.Button({
                    element:    this.rotateLeftButton ? $.getElement( this.rotateLeftButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.RotateLeft" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.rotateleft.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.rotateleft.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.rotateleft.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.rotateleft.DOWN ),
                    onRelease:  onRotateLeftHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));

                buttons.push( this.rotateRightButton = new $.Button({
                    element:    this.rotateRightButton ? $.getElement( this.rotateRightButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.RotateRight" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.rotateright.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.rotateright.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.rotateright.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.rotateright.DOWN ),
                    onRelease:  onRotateRightHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));
            }

            if ( this.showFlipControl ) {
                buttons.push( this.flipButton = new $.Button({
                    element:    this.flipButton ? $.getElement( this.flipButton as unknown as string | Element ) as HTMLElement : undefined,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold,
                    tooltip:    $.getString( "Tooltips.Flip" ),
                    srcRest:    resolveUrl( this.prefixUrl, navImages.flip.REST ),
                    srcGroup:   resolveUrl( this.prefixUrl, navImages.flip.GROUP ),
                    srcHover:   resolveUrl( this.prefixUrl, navImages.flip.HOVER ),
                    srcDown:    resolveUrl( this.prefixUrl, navImages.flip.DOWN ),
                    onRelease:  onFlipHandler,
                    onFocus:    onFocusHandler,
                    onBlur:     onBlurHandler
                }));
            }

            if ( useGroup ) {
                this.buttonGroup = new $.ButtonGroup({
                    buttons:            buttons,
                    clickTimeThreshold: this.clickTimeThreshold,
                    clickDistThreshold: this.clickDistThreshold
                });

                this.navControl  = this.buttonGroup.element;
                this.addHandler( 'open', $.delegate( this, lightUp ) );

                if( this.toolbar ){
                    this.toolbar.addControl(
                        this.navControl,
                        {anchor: this.navigationControlAnchor || $.ControlAnchor.TOP_LEFT}
                    );
                } else {
                    this.addControl(
                        this.navControl,
                        {anchor: this.navigationControlAnchor || $.ControlAnchor.TOP_LEFT}
                    );
                }
            } else {
                this.customButtons = buttons;
            }

        }
        return this;
    }

    /**
     * Gets the active page of a sequence
     * @function
     * @returns {Number}
     */
    currentPage(): number {
        return this._sequenceIndex;
    }

    /**
     * @function
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:page
     */
    goToPage( page: number ): this {
        if( this.tileSources && page >= 0 && page < this.tileSources.length ){
            this._sequenceIndex = page;

            this._updateSequenceButtons( page );

            this.open( this.tileSources[ page ] );

            if( this.referenceStrip ){
                this.referenceStrip.setFocus( page );
            }

            /**
             * Raised when the page is changed on a viewer configured with multiple image sources (see {@link OpenSeadragon.Viewer#goToPage}).
             *
             * @event page
             * @memberof OpenSeadragon.Viewer
             * @type {Object}
             * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
             * @property {Number} page - The page index.
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            this.raiseEvent( 'page', { page: page } );
        }

        return this;
    }

   /**
     * Adds an html element as an overlay to the current viewport.  Useful for
     * highlighting words or areas of interest on an image or other zoomable
     * interface. Unless the viewer has been configured with the preserveOverlays
     * option, overlays added via this method are removed when the viewport
     * is closed (including in sequence mode when changing page).
     * @method
     * @param {Element|String|Object} element - A reference to an element or an id for
     *      the element which will be overlaid. Or an Object specifying the configuration for the overlay.
     *      If using an object, see {@link OpenSeadragon.Overlay} for a list of
     *      all available options.
     * @param {OpenSeadragon.Point|OpenSeadragon.Rect} location - The point or
     *      rectangle which will be overlaid. This is a viewport relative location.
     * @param {OpenSeadragon.Placement} [placement=OpenSeadragon.Placement.TOP_LEFT] - The position of the
     *      viewport which the location coordinates will be treated as relative
     *      to.
     * @param {function} [onDraw] - If supplied the callback is called when the overlay
     *      needs to be drawn. It is the responsibility of the callback to do any drawing/positioning.
     *      It is passed position, size and element.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:add-overlay
     */
    addOverlay( element: Element | string | $.OverlayOptions, location?: $.Point | $.Rect, placement?: $.Placement,
        onDraw?: $.OnDrawCallback ): this {
        let options: OverlayInput;
        if( $.isPlainObject( element ) ){
            options = element as OverlayInput;
        } else {
            options = {
                element: element,
                location: location,
                placement: placement,
                onDraw: onDraw
            } as OverlayInput;
        }

        element = $.getElement( options.element as Element | string );

        if ( getOverlayIndex( this.currentOverlays, element ) >= 0 ) {
            // they're trying to add a duplicate overlay
            return this;
        }

        const overlay = getOverlayObject( this, options);
        this.currentOverlays.push(overlay);
        overlay.drawHTML( this.overlaysContainer, this.viewport );

        /**
         * Raised when an overlay is added to the viewer (see {@link OpenSeadragon.Viewer#addOverlay}).
         *
         * @event add-overlay
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Element} element - The overlay element.
         * @property {OpenSeadragon.Point|OpenSeadragon.Rect} location
         * @property {OpenSeadragon.Placement} placement
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'add-overlay', {
            element: element,
            location: options.location,
            placement: options.placement
        });
        return this;
    }

    /**
     * Updates the overlay represented by the reference to the element or
     * element id moving it to the new location, relative to the new placement.
     * @method
     * @param {Element|String} element - A reference to an element or an id for
     *      the element which is overlaid.
     * @param {OpenSeadragon.Point|OpenSeadragon.Rect} location - The point or
     *      rectangle which will be overlaid. This is a viewport relative location.
     * @param {OpenSeadragon.Placement} [placement=OpenSeadragon.Placement.TOP_LEFT] - The position of the
     *      viewport which the location coordinates will be treated as relative
     *      to.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:update-overlay
     */
    updateOverlay( element: Element | string, location: $.Point | $.Rect, placement?: $.Placement ): this {
        element = $.getElement( element );
        const i = getOverlayIndex( this.currentOverlays, element );

        if ( i >= 0 ) {
            this.currentOverlays[ i ].update( location, placement );
            THIS[ this.hash ].forceRedraw = true;
            /**
             * Raised when an overlay's location or placement changes
             * (see {@link OpenSeadragon.Viewer#updateOverlay}).
             *
             * @event update-overlay
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Viewer} eventSource - A reference to the
             * Viewer which raised the event.
             * @property {Element} element
             * @property {OpenSeadragon.Point|OpenSeadragon.Rect} location
             * @property {OpenSeadragon.Placement} placement
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            this.raiseEvent( 'update-overlay', {
                element: element,
                location: location,
                placement: placement
            });
        }
        return this;
    }

    /**
     * Removes an overlay identified by the reference element or element id
     * and schedules an update.
     * @method
     * @param {Element|String} element - A reference to the element or an
     *      element id which represent the ovelay content to be removed.
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:remove-overlay
     */
    removeOverlay( element: Element | string ): this {
        element = $.getElement( element );
        const i = getOverlayIndex( this.currentOverlays, element );

        if ( i >= 0 ) {
            this.currentOverlays[ i ].destroy();
            this.currentOverlays.splice( i, 1 );
            THIS[ this.hash ].forceRedraw = true;
            /**
             * Raised when an overlay is removed from the viewer
             * (see {@link OpenSeadragon.Viewer#removeOverlay}).
             *
             * @event remove-overlay
             * @memberof OpenSeadragon.Viewer
             * @type {object}
             * @property {OpenSeadragon.Viewer} eventSource - A reference to the
             * Viewer which raised the event.
             * @property {Element} element - The overlay element.
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            this.raiseEvent( 'remove-overlay', {
                element: element
            });
        }
        return this;
    }

    /**
     * Removes all currently configured Overlays from this Viewer and schedules
     * an update.
     * @method
     * @returns {OpenSeadragon.Viewer} Chainable.
     * @fires OpenSeadragon.Viewer.event:clear-overlay
     */
    clearOverlays(): this {
        while ( this.currentOverlays.length > 0 ) {
            ( this.currentOverlays.pop() as $.Overlay ).destroy();
        }
        THIS[ this.hash ].forceRedraw = true;
        /**
         * Raised when all overlays are removed from the viewer (see {@link OpenSeadragon.Drawer#clearOverlays}).
         *
         * @event clear-overlay
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'clear-overlay', {} );
        return this;
    }

     /**
     * Finds an overlay identified by the reference element or element id
     * and returns it as an object, return null if not found.
     * @method
     * @param {Element|String} element - A reference to the element or an
     *      element id which represents the overlay content.
     * @returns {OpenSeadragon.Overlay} the matching overlay or null if none found.
     */
    getOverlayById( element: Element | string ): $.Overlay | null {
        element = $.getElement( element );
        const i = getOverlayIndex( this.currentOverlays, element );

        if (i >= 0) {
            return this.currentOverlays[i];
        } else {
            return null;
        }
    }

    /**
     * @internal
     * Register drawer for shared updates
     * @param drawer
     * @private
     */
    _registerDrawer(drawer: $.DrawerBase): void {
        if (!this._drawerList) {
            this._drawerList = [];
        }
        this._drawerList.push(drawer);
    }
    /**
     * Unregister drawer from shared updates
     * @param drawer
     * @private
     */
    /** @internal */
    _unregisterDrawer(drawer: $.DrawerBase): void {
        if (!this._drawerList) {
            $.console.warn('Viewer._unregisterDrawer: cannot unregister on viewer that is not meant to share updates.');
            return;
        }
        this._drawerList.splice(this._drawerList.indexOf(drawer), 1);
    }

    /**
     * @internal
     * Updates the sequence buttons.
     * @function OpenSeadragon.Viewer.prototype._updateSequenceButtons
     * @private
     * @param {Number} Sequence Value
     */
    _updateSequenceButtons( page: number ): void {

            if ( this.nextButton ) {
                if(!this.tileSources || this.tileSources.length - 1 === page) {
                    //Disable next button
                    if ( !this.navPrevNextWrap ) {
                        this.nextButton.disable();
                    }
                } else {
                    this.nextButton.enable();
                }
            }
            if ( this.previousButton ) {
                if ( page > 0 ) {
                    //Enable previous button
                    this.previousButton.enable();
                } else {
                    if ( !this.navPrevNextWrap ) {
                        this.previousButton.disable();
                    }
                }
            }
    }

    /**
     * @internal
     * Disables each zoom button while the target zoom is at that button's limit.
     * @function OpenSeadragon.Viewer.prototype._updateZoomButtons
     * @private
     */
    _updateZoomButtons(): void {
        if ( !this.viewport ) {
            return;
        }
        const zoom = this.viewport.getZoom();
        const maxZoom = this.viewport.getMaxZoom();
        const minZoom = this.viewport.getMinZoom();
        setButtonAtZoomLimit( this, this.zoomInButton, zoom >= maxZoom || isAtZoomLimit( zoom, maxZoom ) );
        setButtonAtZoomLimit( this, this.zoomOutButton, zoom <= minZoom || isAtZoomLimit( zoom, minZoom ) );
    }

    /**
     * @internal
     * Display a message in the viewport
     * @function OpenSeadragon.Viewer.prototype._showMessage
     * @private
     * @param {String} text message
     */
    _showMessage( message: string ): void {
        this._hideMessage();

        const div = $.makeNeutralElement( "div" );
        div.appendChild( document.createTextNode( message ) );

        this.messageDiv = $.makeCenteredNode( div );

        $.addClass(this.messageDiv, "openseadragon-message");

        this.container.appendChild( this.messageDiv );
    }

    /**
     * @internal
     * Hide any currently displayed viewport message
     * @function OpenSeadragon.Viewer.prototype._hideMessage
     * @private
     */
    _hideMessage(): void {
        const div = this.messageDiv;
        if (div) {
            ( div.parentNode as Node ).removeChild(div);
            delete this.messageDiv;
        }
    }

    /**
     * Gets this viewer's gesture settings for the given pointer device type.
     * @method
     * @param {String} type - The pointer device type to get the gesture settings for ("mouse", "touch", "pen", etc.).
     * @returns {OpenSeadragon.GestureSettings}
     */
    gestureSettingsByDeviceType( type: string ): $.GestureSettings {
        switch ( type ) {
            case 'mouse':
                return this.gestureSettingsMouse;
            case 'touch':
                return this.gestureSettingsTouch;
            case 'pen':
                return this.gestureSettingsPen;
            default:
                return this.gestureSettingsUnknown;
        }
    }

    /**
     * Whether cooperative gesture handling currently applies.
     * Single source of truth for the gesture guards so the condition stays consistent across handlers.
     * Suspended in full-page/fullscreen, where there's no surrounding page to scroll past.
     * @internal
     */
    get _isCooperative(): boolean {
        return this.cooperativeGestures && !this.isFullPage();
    }

    /**
     * Enable or disable cooperative gesture handling at runtime.
     * @function
     * @param {Boolean} enabled
     * @returns {OpenSeadragon.Viewer} Chainable.
     */
    setCooperativeGestures( enabled: boolean ): this {
        this.cooperativeGestures = !!enabled;
        this._updateCooperativeGestureHandling();
        return this;
    }

    /**
     * Single source of truth for applying cooperative gesture config from the current state.
     * Used during construction, on full-page change, and on runtime toggle.
     * When active, `pan-x pan-y` lets the browser scroll the page on a one-finger touch,
     * while two-finger gestures fall through to OSD; otherwise the viewer captures all touches (`none`).
     * The container is an ancestor of the canvas and touch-action is intersected up the ancestor chain, so both must be set.
     * @internal
     */
    _updateCooperativeGestureHandling(): void {
        const active = this._isCooperative;
        const touchAction = active ? 'pan-x pan-y' : 'none';
        $.setElementTouchAction( this.canvas, touchAction );
        $.setElementTouchAction( this.container, touchAction );
        this.innerTracker.setCooperativeGestureHandling( active );
    }

    /** @internal */
    _raiseCooperativeGestureEvent( gesture: string, event: CooperativeGestureSource ): CooperativeGestureArgs {
        let message;
        if ( gesture === 'scroll' ) {
            const modifier = /Mac/i.test( navigator.platform || navigator.userAgent || '' ) ? '⌘' : 'Ctrl';
            message = $.getString( 'GestureHints.Scroll', modifier );
        } else {
            message = $.getString( 'GestureHints.Touch' );
        }

        const cooperativeGestureArgs: CooperativeGestureArgs = {
            eventSource:          this,
            tracker:              event.eventSource,
            pointerType:          event.pointerType,
            gesture:              gesture,
            position:             event.position,
            message:              message,
            originalEvent:        event.originalEvent,
            preventDefaultAction: false
        };

        /**
         * Raised when a gesture is blocked by cooperative gesture handling.
         *
         * @event canvas-cooperative-gesture
         * @memberof OpenSeadragon.Viewer
         * @type {object}
         * @property {OpenSeadragon.Viewer} eventSource - A reference to the Viewer which raised this event.
         * @property {OpenSeadragon.MouseTracker} tracker - A reference to the MouseTracker which originated this event.
         * @property {String} pointerType - "mouse", "touch", "pen", etc.
         * @property {String} gesture - The blocked gesture: "drag" (one-finger touch) or "scroll" (mouse wheel).
         * @property {OpenSeadragon.Point} position - The position of the event relative to the tracked element.
         * @property {String} message - The default hint text; change this to customise the built-in hint.
         * @property {Object} originalEvent - The original DOM event.
         * @property {Boolean} preventDefaultAction - Set to true to suppress the built-in hint. Default: false.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        this.raiseEvent( 'canvas-cooperative-gesture', cooperativeGestureArgs );

        // Return args to allow modifying message and behaviour
        return cooperativeGestureArgs;
    }

    /**
     * @internal
     * Shows the cooperative gesture hint overlay with the given text, fading it back out after a
     * short delay.
     *
     * The overlay is added as a sibling of the canvas with pointer-events:none, so it never
     * interferes with the gesture it's hinting about.
     * @function OpenSeadragon.Viewer.prototype._showCooperativeMessage
     * @private
     * @param {String} hintText - The hint text to display. Defaults to i18n UI strings, but users can hook into this.
     */
    _showCooperativeMessage( hintText: string ): void {
        if ( !this.cooperativeOverlay ) {

            this.cooperativeOverlay = $.makeNeutralElement( "div" );

            // Hook for custom styles
            this.cooperativeOverlay.className = "openseadragon-cooperative-overlay";

            this.cooperativeOverlay.setAttribute( "aria-hidden", "true" );

            const overlayStyle = this.cooperativeOverlay.style;
            overlayStyle.position = "absolute";
            overlayStyle.top = overlayStyle.left = overlayStyle.right = overlayStyle.bottom = "0";
            overlayStyle.display = "grid";
            overlayStyle.placeItems = "center";
            overlayStyle.textAlign = "center";
            overlayStyle.padding = "24px";
            overlayStyle.color = "#fff";
            overlayStyle.background = "rgba(0, 0, 0, 0.5)";
            // Allow pass-thru on all pointer events
            overlayStyle.pointerEvents = "none";
            overlayStyle.opacity = "0";
            overlayStyle.transition = "opacity 0.3s ease";

            this.cooperativeOverlay.appendChild( $.makeNeutralElement( "div" ) );
            this.container.appendChild( this.cooperativeOverlay );
        }

        const overlay = this.cooperativeOverlay;
        ( overlay.firstChild as Node ).textContent = hintText;
        overlay.style.opacity = "1";

        // Reset fade-out timer
        clearTimeout( this._cooperativeOverlayTimeout ?? undefined );
        this._cooperativeOverlayTimeout = setTimeout( () => {
            ( this.cooperativeOverlay as HTMLElement ).style.opacity = "0";
        }, 1500 );
    }

    /** @internal */
    _drawOverlays(): void {
        const length = this.currentOverlays.length;
        for ( let i = 0; i < length; i++ ) {
            this.currentOverlays[ i ].drawHTML( this.overlaysContainer, this.viewport );
        }
    }

    /**
     * @internal
     * Cancel the "in flight" images.
     */
    _cancelPendingImages(): void {
        this._loadQueue = [];
    }

    /**
     * Removes the reference strip and disables displaying it.
     * @function
     */
    removeReferenceStrip(): void {
        this.showReferenceStrip = false;

        if (this.referenceStrip) {
            this.referenceStrip.destroy();
            releaseReference( this, "referenceStrip" );
        }
    }

    /**
     * Enables and displays the reference strip based on the currently set tileSources.
     * Works only when the Viewer has sequenceMode set to true.
     * @function
     */
    addReferenceStrip(): void {
        this.showReferenceStrip = true;

        if (this.sequenceMode) {
            if (this.referenceStrip) {
                return;
            }

            if (this.tileSources.length && this.tileSources.length > 1) {
                this.referenceStrip = new $.ReferenceStrip({
                    // An element where an id is expected; see ReferenceStripOptions.id.
                    id:          this.referenceStripElement as unknown as string,
                    position:    this.referenceStripPosition,
                    sizeRatio:   this.referenceStripSizeRatio,
                    scroll:      this.referenceStripScroll,
                    height:      this.referenceStripHeight,
                    width:       this.referenceStripWidth,
                    tileSources: this.tileSources,
                    prefixUrl:   this.prefixUrl,
                    viewer:      this
                });

                this.referenceStrip.setFocus( this._sequenceIndex );
            }
        } else {
            $.console.warn('Attempting to display a reference strip while "sequenceMode" is off.');
        }
    }

    /**
     * @internal
     * Adds _updatePixelDensityRatio to the window resize event.
     * @private
     */
    _addUpdatePixelDensityRatioEvent(): void {
        this._updatePixelDensityRatioBind = this._updatePixelDensityRatio.bind(this);
        $.addEvent( window, 'resize', this._updatePixelDensityRatioBind );
    }

    /**
     * @internal
     * Removes _updatePixelDensityRatio from the window resize event.
     * @private
     */
    _removeUpdatePixelDensityRatioEvent(): void {
        $.removeEvent( window, 'resize', this._updatePixelDensityRatioBind as () => void );
    }

    /**
     * @internal
     * Update pixel density ratio and forces a resize operation.
     * @private
     */
    _updatePixelDensityRatio(): void {
        const previusPixelDensityRatio = $.pixelDensityRatio;
        const currentPixelDensityRatio = $.getCurrentPixelDensityRatio();
        if (previusPixelDensityRatio !== currentPixelDensityRatio) {
            ( $ as { pixelDensityRatio: number } ).pixelDensityRatio = currentPixelDensityRatio;
            this.forceResize();
        }
    }

    /**
     * Sets the image source to the source with index equal to
     * currentIndex - 1. Changes current image in sequence mode.
     * If specified, wraps around (see navPrevNextWrap in
     * {@link OpenSeadragon.Options})
     *
     * @method
     */

    goToPreviousPage(): void {
        let previous = this._sequenceIndex - 1;
        if(this.navPrevNextWrap && previous < 0){
            previous += this.tileSources.length;
        }
        this.goToPage( previous );
    }

    /**
     * Sets the image source to the source with index equal to
     * currentIndex + 1. Changes current image in sequence mode.
     * If specified, wraps around (see navPrevNextWrap in
     * {@link OpenSeadragon.Options})
     *
     * @method
     */
    goToNextPage(): void {
        let next = this._sequenceIndex + 1;
        if(this.navPrevNextWrap && next >= this.tileSources.length){
            next = 0;
        }
        this.goToPage( next );
    }

    isAnimating(): boolean {
        return THIS[ this.hash ].animating;
    }

    /**
     * Starts continuous zoom-in animation (typically bound to mouse-down on the zoom-in button).
     * @function
     * @memberof OpenSeadragon.Viewer.prototype
     */
    startZoomInAction(): void {
        THIS[ this.hash ].lastZoomTime = $.now();
        THIS[ this.hash ].zoomFactor = this.zoomPerSecond;
        THIS[ this.hash ].zooming = true;
        scheduleZoom( this );
    }

    /**
     * Starts continuous zoom-out animation (typically bound to mouse-down on the zoom-out button).
     * @function
     * @memberof OpenSeadragon.Viewer.prototype
     */
    startZoomOutAction(): void {
        THIS[ this.hash ].lastZoomTime = $.now();
        THIS[ this.hash ].zoomFactor = 1.0 / this.zoomPerSecond;
        THIS[ this.hash ].zooming = true;
        scheduleZoom( this );
    }

    /**
     * Stops any continuous zoom animation (typically bound to mouse-up/leave events on a button).
     * @function
     * @memberof OpenSeadragon.Viewer.prototype
     */
    endZoomAction(): void {
        THIS[ this.hash ].zooming = false;
    }

    /**
     * Performs single-step zoom-in operation (typically bound to click/enter on the zoom-in button).
     * @function
     * @memberof OpenSeadragon.Viewer.prototype
     */
    singleZoomInAction(): void {
        if ( this.viewport ) {
            THIS[ this.hash ].zooming = false;
            this.viewport.zoomBy(
                this.zoomPerClick / 1.0
            );
            this.viewport.applyConstraints();
        }
    }

    /**
     * Performs single-step zoom-out operation (typically bound to click/enter on the zoom-out button).
     * @function
     * @memberof OpenSeadragon.Viewer.prototype
     */
    singleZoomOutAction(): void {
        if ( this.viewport ) {
            THIS[ this.hash ].zooming = false;
            this.viewport.zoomBy(
                1.0 / this.zoomPerClick
            );
            this.viewport.applyConstraints();
        }
    }
}

/** The Viewer is a ControlDock too (its constructor runs ControlDock's on itself). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unsafe-declaration-merging -- typed mixin
export interface Viewer extends $.ControlDock {}

/**
 * @internal
 * The options the constructor copies onto the instance, after
 * $.DEFAULT_SETTINGS, as fields (except those the class declares itself).
 */
export type ViewerSettings = Omit<Required<$.Options>, "drawer" | "toolbar" | "navImages" | "zoomInButton" |
    "zoomOutButton" | "homeButton" | "fullPageButton" | "rotateLeftButton" | "rotateRightButton" | "nextButton" |
    "previousButton" | "element" | "id" | "tileSources" | "overlays" | "initialPage" | "drawerOptions">;
/** @internal */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unsafe-declaration-merging -- the copied options
export interface Viewer extends ViewerSettings {}

// The ES5 shape: ControlDock's methods, then EventSource's, are own members
// of the prototype, as $.extend( Viewer.prototype, EventSource.prototype,
// ControlDock.prototype, {...} ) made them, and the accessors stay enumerable
// so a $.extend subclass (Navigator) copies them.
mixInMissing( Viewer, $.ControlDock );
keepEs5PrototypeShape( Viewer );
keepAccessorsEnumerable( Viewer );

$.Viewer = Viewer;
$.determineDrawer = determineDrawer;
