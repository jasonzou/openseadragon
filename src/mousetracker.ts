/*
 * OpenSeadragon - MouseTracker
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

// MouseTracker: the facade. The tracker's pointer state is in
// src/mousetracker/state.ts, its gesture recognition in
// src/mousetracker/gestures.ts and its DOM event dispatch in
// src/mousetracker/events.ts; this module, at MouseTracker's place in
// src/index.ts, holds the public classes and the feature detection.

import $ from "./openseadragon.js";
import { keepAccessorsEnumerable } from "./internal/inherit";
import { THIS, gesturePointVelocityTracker, startTracking, stopTracking, uniqueHash } from "./mousetracker/state";
import { createTrackerState } from "./mousetracker/events";

// All MouseTracker instances
const MOUSETRACKERS: MouseTracker[] = [];

/**
 * Used for the processing/disposition of DOM events (propagation, default handling, capture, etc.)
 *
 * @typedef {Object} EventProcessInfo
 * @memberof OpenSeadragon.MouseTracker
 * @since v2.5.0
 *
 * @property {OpenSeadragon.MouseTracker} eventSource
 *      A reference to the tracker instance.
 * @property {Object} originalEvent
 *      The original DOM event object.
 * @property {Number} eventPhase
 *      0 == NONE, 1 == CAPTURING_PHASE, 2 == AT_TARGET, 3 == BUBBLING_PHASE.
 * @property {String} eventType
 *     "keydown", "keyup", "keypress", "focus", "blur", "contextmenu", "gotpointercapture", "lostpointercapture", "pointerenter", "pointerleave", "pointerover", "pointerout", "pointerdown", "pointerup", "pointermove", "pointercancel", "wheel", "click", "dblclick".
 * @property {String} pointerType
 *     "mouse", "touch", "pen", etc.
 * @property {Boolean} isEmulated
 *      True if this is an emulated event. If true, originalEvent is either the event that caused
 *      the emulated event, a synthetic event object created with values from the actual DOM event,
 *      or null if no DOM event applies. Emulated events can occur on eventType "wheel" on legacy mouse-scroll
 *      event emitting user agents.
 * @property {Boolean} isStoppable
 *      True if propagation of the event (e.g. bubbling) can be stopped with stopPropagation/stopImmediatePropagation.
 * @property {Boolean} isCancelable
 *      True if the event's default handling by the browser can be prevented with preventDefault.
 * @property {Boolean} defaultPrevented
 *      True if the event's default handling has already been prevented by a descendent element.
 * @property {Boolean} preventDefault
 *      Set to true to prevent the event's default handling by the browser.
 * @property {Boolean} preventGesture
 *      Set to true to prevent this MouseTracker from generating a gesture from the event.
 *      Valid on eventType "pointerdown".
 * @property {Boolean} stopPropagation
 *      Set to true to prevent the event from propagating to ancestor/descendent elements on the capture/bubble phase.
 * @property {Boolean} stopImmediatePropagation
 *      Set to true to prevent any further listeners for this event from being invoked on the current target,
 *      and to stop the event from propagating any further in the event flow (no additional capture or bubble).
 * @property {Boolean} shouldCapture
 *      (Internal Use) Set to true if the pointer should be captured (events (re)targeted to tracker element).
 * @property {Boolean} shouldReleaseCapture
 *      (Internal Use) Set to true if the captured pointer should be released.
 * @property {Object} userData
 *      Arbitrary user-defined object.
 */


/**
 * Represents a point of contact on the screen made by a mouse cursor, pen, touch, or other pointer device.
 *
 * @typedef {Object} GesturePoint
 * @memberof OpenSeadragon.MouseTracker
 *
 * @property {Number} id
 *     Identifier unique from all other active GesturePoints for a given pointer device.
 * @property {String} type
 *     The pointer device type: "mouse", "touch", "pen", etc.
 * @property {Boolean} captured
 *     True if events for the gesture point are captured to the tracked element.
 * @property {Boolean} isPrimary
 *     True if the gesture point is a master pointer amongst the set of active pointers for each pointer type. True for mouse and primary (first) touch/pen pointers.
 * @property {Boolean} insideElementPressed
 *     True if button pressed or contact point initiated inside the screen area of the tracked element.
 * @property {Boolean} insideElement
 *     True if pointer or contact point is currently inside the bounds of the tracked element.
 * @property {Number} speed
 *     Current computed speed, in pixels per second.
 * @property {Number} direction
 *     Current computed direction, expressed as an angle counterclockwise relative to the positive X axis (-pi to pi, in radians). Only valid if speed > 0.
 * @property {OpenSeadragon.Point} contactPos
 *     The initial pointer contact position, relative to the page including any scrolling. Only valid if the pointer has contact (pressed, touch contact, pen contact).
 * @property {Number} contactTime
 *     The initial pointer contact time, in milliseconds. Only valid if the pointer has contact (pressed, touch contact, pen contact).
 * @property {OpenSeadragon.Point} lastPos
 *     The last pointer position, relative to the page including any scrolling.
 * @property {Number} lastTime
 *     The last pointer contact time, in milliseconds.
 * @property {OpenSeadragon.Point} currentPos
 *     The current pointer position, relative to the page including any scrolling.
 * @property {Number} currentTime
 *     The current pointer contact time, in milliseconds.
 */
export interface GesturePoint {
    id: number;
    type: string;
    captured: boolean;
    isPrimary: boolean;
    insideElementPressed: boolean;
    insideElement: boolean;
    speed: number;
    direction: number;
    contactPos: $.Point;
    contactTime: number;
    lastPos: $.Point;
    lastTime: number;
    currentPos: $.Point;
    currentTime: number;
    /** @internal The target of the pointerdown event. */
    originalTarget?: EventTarget | null;
}


/**
 * @class GesturePointList
 * @classdesc Provides an abstraction for a set of active {@link OpenSeadragon.MouseTracker.GesturePoint|GesturePoint} objects for a given pointer device type.
 *            Active pointers are any pointer being tracked for this element which are in the hit-test area
 *            of the element (for hover-capable devices) and/or have contact or a button press initiated in the element.
 * @memberof OpenSeadragon.MouseTracker
 * @param {String} type - The pointer device type: "mouse", "touch", "pen", etc.
 */
export class GesturePointList {
    /** @internal */
    declare _gPoints: GesturePoint[];
    declare type: string;
    declare buttons: number;
    declare contacts: number;
    declare clicks: number;
    declare captureCount: number;

    constructor( type: string ) {
        this._gPoints = [];
        /**
         * The pointer device type: "mouse", "touch", "pen", etc.
         * @member {String} type
         * @memberof OpenSeadragon.MouseTracker.GesturePointList#
         */
        this.type = type;
        /**
         * Current buttons pressed for the device.
         * Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
         * @member {Number} buttons
         * @memberof OpenSeadragon.MouseTracker.GesturePointList#
         */
        this.buttons = 0;
        /**
         * Current number of contact points (touch points, mouse down, etc.) for the device.
         * @member {Number} contacts
         * @memberof OpenSeadragon.MouseTracker.GesturePointList#
         */
        this.contacts = 0;
        /**
         * Current number of clicks for the device. Used for multiple click gesture tracking.
         * @member {Number} clicks
         * @memberof OpenSeadragon.MouseTracker.GesturePointList#
         */
        this.clicks = 0;
        /**
         * Current number of captured pointers for the device.
         * @member {Number} captureCount
         * @memberof OpenSeadragon.MouseTracker.GesturePointList#
         */
        this.captureCount = 0;
    }

    /**
     * @function
     * @returns {Number} Number of gesture points in the list.
     */
    getLength(): number {
        return this._gPoints.length;
    }
    /**
     * @function
     * @returns {Array.<OpenSeadragon.MouseTracker.GesturePoint>} The list of gesture points in the list as an array (read-only).
     */
    asArray(): GesturePoint[] {
        return this._gPoints;
    }
    /**
     * @function
     * @param {OpenSeadragon.MouseTracker.GesturePoint} gesturePoint - A gesture point to add to the list.
     * @returns {Number} Number of gesture points in the list.
     */
    add( gp: GesturePoint ): number {
        return this._gPoints.push( gp );
    }
    /**
     * @function
     * @param {Number} id - The id of the gesture point to remove from the list.
     * @returns {Number} Number of gesture points in the list.
     */
    removeById( id: number ): number {
        const len = this._gPoints.length;
        for ( let i = 0; i < len; i++ ) {
            if ( this._gPoints[ i ].id === id ) {
                this._gPoints.splice( i, 1 );
                break;
            }
        }
        return this._gPoints.length;
    }
    /**
     * @function
     * @param {Number} index - The index of the gesture point to retrieve from the list.
     * @returns {OpenSeadragon.MouseTracker.GesturePoint|null} The gesture point at the given index, or null if not found.
     */
    getByIndex( index: number ): GesturePoint | null {
        if ( index < this._gPoints.length) {
            return this._gPoints[ index ];
        }

        return null;
    }
    /**
     * @function
     * @param {Number} id - The id of the gesture point to retrieve from the list.
     * @returns {OpenSeadragon.MouseTracker.GesturePoint|null} The gesture point with the given id, or null if not found.
     */
    getById( id: number ): GesturePoint | null {
        const len = this._gPoints.length;
        for ( let i = 0; i < len; i++ ) {
            if ( this._gPoints[ i ].id === id ) {
                return this._gPoints[ i ];
            }
        }
        return null;
    }
    /**
     * @function
     * @returns {OpenSeadragon.MouseTracker.GesturePoint|null} The primary gesture point in the list, or null if not found.
     */
    getPrimary(): GesturePoint | null {
        const len = this._gPoints.length;
        for ( let i = 0; i < len; i++ ) {
            if ( this._gPoints[ i ].isPrimary ) {
                return this._gPoints[ i ];
            }
        }
        return null;
    }

    /**
     * Increment this pointer list's contact count.
     * It will evaluate whether this pointer type is allowed to have multiple contacts.
     * @function
     */
    addContact(): void {
        ++this.contacts;

        if (this.contacts > 1 && (this.type === "mouse" || this.type === "pen")) {
            $.console.warn('GesturePointList.addContact() Implausible contacts value');
            this.contacts = 1;
        }
    }

    /**
     * Decrement this pointer list's contact count.
     * It will make sure the count does not go below 0.
     * @function
     */
    removeContact(): void {
        --this.contacts;

        if (this.contacts < 0) {
            this.contacts = 0;
        }
    }
}


/**
 * @class MouseTracker
 * @classdesc Provides simplified handling of common pointer device (mouse, touch, pen, etc.) gestures
 *            and keyboard events on a specified element.
 * @memberof OpenSeadragon
 * @param {Object} options
 *      Allows configurable properties to be entirely specified by passing
 *      an options object to the constructor.  The constructor also supports
 *      the original positional arguments 'element', 'clickTimeThreshold',
 *      and 'clickDistThreshold' in that order.
 * @param {Element|String} options.element
 *      A reference to an element or an element id for which the pointer/key
 *      events will be monitored.
 * @param {Boolean} [options.startDisabled=false]
 *      If true, event tracking on the element will not start until
 *      {@link OpenSeadragon.MouseTracker.setTracking|setTracking} is called.
 * @param {Number} [options.clickTimeThreshold=300]
 *      The number of milliseconds within which a pointer down-up event combination
 *      will be treated as a click gesture.
 * @param {Number} [options.clickDistThreshold=5]
 *      The maximum distance allowed between a pointer down event and a pointer up event
 *      to be treated as a click gesture.
 * @param {Number} [options.dblClickTimeThreshold=300]
 *      The number of milliseconds within which two pointer down-up event combinations
 *      will be treated as a double-click gesture.
 * @param {Number} [options.dblClickDistThreshold=20]
 *      The maximum distance allowed between two pointer click events
 *      to be treated as a click gesture.
 * @param {Number} [options.stopDelay=50]
 *      The number of milliseconds without pointer move before the stop
 *      event is fired.
 * @param {OpenSeadragon.EventHandler} [options.preProcessEventHandler=null]
 *      An optional handler for controlling DOM event propagation and processing.
 * @param {OpenSeadragon.EventHandler} [options.contextMenuHandler=null]
 *      An optional handler for contextmenu.
 * @param {OpenSeadragon.EventHandler} [options.enterHandler=null]
 *      An optional handler for pointer enter.
 * @param {OpenSeadragon.EventHandler} [options.leaveHandler=null]
 *      An optional handler for pointer leave.
 * @param {OpenSeadragon.EventHandler} [options.exitHandler=null]
 *      An optional handler for pointer leave. <span style="color:red;">Deprecated. Use leaveHandler instead.</span>
 * @param {OpenSeadragon.EventHandler} [options.overHandler=null]
 *      An optional handler for pointer over.
 * @param {OpenSeadragon.EventHandler} [options.outHandler=null]
 *      An optional handler for pointer out.
 * @param {OpenSeadragon.EventHandler} [options.pressHandler=null]
 *      An optional handler for pointer press.
 * @param {OpenSeadragon.EventHandler} [options.nonPrimaryPressHandler=null]
 *      An optional handler for pointer non-primary button press.
 * @param {OpenSeadragon.EventHandler} [options.releaseHandler=null]
 *      An optional handler for pointer release.
 * @param {OpenSeadragon.EventHandler} [options.nonPrimaryReleaseHandler=null]
 *      An optional handler for pointer non-primary button release.
 * @param {OpenSeadragon.EventHandler} [options.moveHandler=null]
 *      An optional handler for pointer move.
 * @param {OpenSeadragon.EventHandler} [options.scrollHandler=null]
 *      An optional handler for mouse wheel scroll.
 * @param {OpenSeadragon.EventHandler} [options.clickHandler=null]
 *      An optional handler for pointer click.
 * @param {OpenSeadragon.EventHandler} [options.dblClickHandler=null]
 *      An optional handler for pointer double-click.
 * @param {OpenSeadragon.EventHandler} [options.dragHandler=null]
 *      An optional handler for the drag gesture.
 * @param {OpenSeadragon.EventHandler} [options.dragEndHandler=null]
 *      An optional handler for after a drag gesture.
 * @param {OpenSeadragon.EventHandler} [options.pinchHandler=null]
 *      An optional handler for the pinch gesture.
 * @param {OpenSeadragon.EventHandler} [options.keyDownHandler=null]
 *      An optional handler for keydown.
 * @param {OpenSeadragon.EventHandler} [options.keyUpHandler=null]
 *      An optional handler for keyup.
 * @param {OpenSeadragon.EventHandler} [options.keyHandler=null]
 *      An optional handler for keypress.
 * @param {OpenSeadragon.EventHandler} [options.focusHandler=null]
 *      An optional handler for focus.
 * @param {OpenSeadragon.EventHandler} [options.blurHandler=null]
 *      An optional handler for blur.
 * @param {Object} [options.userData=null]
 *      Arbitrary object to be passed unchanged to any attached handler methods.
 */
export class MouseTracker {
    /** The GesturePointList class. */
    declare static GesturePointList: typeof GesturePointList;
    /** @internal Computes the speed and direction of the active pointers of every tracker. */
    declare static gesturePointVelocityTracker: typeof gesturePointVelocityTracker;
    /** @internal The target of the listeners that emulate pointer capture. */
    declare static captureElement: Document;
    /** @internal The name of the wheel event the browser fires. */
    declare static wheelEventName: string;
    /** @internal The DOM events every tracker listens to. */
    declare static subscribeEvents: string[];
    /** @internal True if the browser has pointer events. */
    declare static havePointerEvents: boolean;
    /** @internal True if the browser can capture pointers. */
    declare static havePointerCapture: boolean;
    /** @internal The id of the mouse pointer with legacy mouse events. */
    declare static mousePointerId: string;

    /** @internal A unique hash for this tracker. */
    declare hash: string;
    /** @internal The pending stop event of a moving mouse. */
    declare stopTimeOut: ReturnType<typeof setTimeout>;
    declare element: Element;
    declare clickTimeThreshold: number;
    declare clickDistThreshold: number;
    declare dblClickTimeThreshold: number;
    declare dblClickDistThreshold: number;
    declare userData: unknown;
    declare stopDelay: number;
    declare cooperativeGestureHandling: boolean;
    declare preProcessEventHandler: $.EventHandler<$.PreProcessMouseTrackerEvent> | null;
    declare contextMenuHandler: $.EventHandler<$.ContextMenuMouseTrackerEvent> | null;
    declare enterHandler: $.EventHandler<$.EnterLeaveMouseTrackerEvent> | null;
    declare leaveHandler: $.EventHandler<$.EnterLeaveMouseTrackerEvent> | null;
    /** @deprecated use leaveHandler instead */
    declare exitHandler: $.EventHandler<$.EnterLeaveMouseTrackerEvent> | null;
    declare overHandler: $.EventHandler<$.EnterLeaveMouseTrackerEvent> | null;
    declare outHandler: $.EventHandler<$.EnterLeaveMouseTrackerEvent> | null;
    declare pressHandler: $.EventHandler<$.PointerMouseTrackerEvent> | null;
    declare nonPrimaryPressHandler: $.EventHandler<$.NonPrimaryPressMouseTrackerEvent> | null;
    declare releaseHandler: $.EventHandler<$.ReleaseMouseTrackerEvent> | null;
    declare nonPrimaryReleaseHandler: $.EventHandler<$.NonPrimaryPressMouseTrackerEvent> | null;
    declare moveHandler: $.EventHandler<$.PointerMouseTrackerEvent> | null;
    declare scrollHandler: $.EventHandler<$.ScrollMouseTrackerEvent> | null;
    declare clickHandler: $.EventHandler<$.ClickMouseTrackerEvent> | null;
    declare dblClickHandler: $.EventHandler<$.DblClickMouseTrackerEvent> | null;
    declare dragHandler: $.EventHandler<$.DragMouseTrackerEvent> | null;
    declare dragEndHandler: $.EventHandler<$.DragEndMouseTrackerEvent> | null;
    declare pinchHandler: $.EventHandler<$.PinchMouseTrackerEvent> | null;
    declare stopHandler: $.EventHandler<$.StopMouseTrackerEvent> | null;
    declare keyDownHandler: $.EventHandler<$.KeyMouseTrackerEvent> | null;
    declare keyUpHandler: $.EventHandler<$.KeyMouseTrackerEvent> | null;
    declare keyHandler: $.EventHandler<$.KeyMouseTrackerEvent> | null;
    declare focusHandler: $.EventHandler<$.MouseTrackerEvent<FocusEvent>> | null;
    declare blurHandler: $.EventHandler<$.MouseTrackerEvent<FocusEvent>> | null;

    constructor( options: $.MouseTrackerOptions );
    /** @deprecated Pass an options object. */
    constructor( element: Element | string, clickTimeThreshold?: number, clickDistThreshold?: number );
    constructor( options: $.MouseTrackerOptions | Element | string, clickTimeThreshold?: number, clickDistThreshold?: number ) {
        MOUSETRACKERS.push( this );

        if ( !$.isPlainObject( options ) ) {
            options = {
                element:            options as Element | string,
                clickTimeThreshold: clickTimeThreshold,
                clickDistThreshold: clickDistThreshold
            };
        }

        const opts = options as $.MouseTrackerOptions;

        this.hash               = uniqueHash(); // An unique hash for this tracker.
        /**
         * The element for which pointer events are being monitored.
         * @member {Element} element
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.element            = $.getElement( opts.element );
        /**
         * The number of milliseconds within which a pointer down-up event combination
         * will be treated as a click gesture.
         * @member {Number} clickTimeThreshold
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.clickTimeThreshold = opts.clickTimeThreshold || $.DEFAULT_SETTINGS.clickTimeThreshold as number;
        /**
         * The maximum distance allowed between a pointer down event and a pointer up event
         * to be treated as a click gesture.
         * @member {Number} clickDistThreshold
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.clickDistThreshold = opts.clickDistThreshold || $.DEFAULT_SETTINGS.clickDistThreshold as number;
        /**
         * The number of milliseconds within which two pointer down-up event combinations
         * will be treated as a double-click gesture.
         * @member {Number} dblClickTimeThreshold
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.dblClickTimeThreshold = opts.dblClickTimeThreshold || $.DEFAULT_SETTINGS.dblClickTimeThreshold as number;
        /**
         * The maximum distance allowed between two pointer click events
         * to be treated as a double-click gesture.
         * @member {Number} dblClickDistThreshold
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.dblClickDistThreshold = opts.dblClickDistThreshold || $.DEFAULT_SETTINGS.dblClickDistThreshold as number;
        /*eslint-disable @stylistic/no-multi-spaces*/
        this.userData              = opts.userData          || null;
        this.stopDelay             = opts.stopDelay         || 50;

        this.preProcessEventHandler   = opts.preProcessEventHandler   || null;
        this.contextMenuHandler       = opts.contextMenuHandler       || null;
        this.enterHandler             = opts.enterHandler             || null;
        this.leaveHandler             = opts.leaveHandler             || null;
        this.exitHandler              = opts.exitHandler              || null; // Deprecated v2.5.0
        this.overHandler              = opts.overHandler              || null;
        this.outHandler               = opts.outHandler               || null;
        this.pressHandler             = opts.pressHandler             || null;
        this.nonPrimaryPressHandler   = opts.nonPrimaryPressHandler   || null;
        this.releaseHandler           = opts.releaseHandler           || null;
        this.nonPrimaryReleaseHandler = opts.nonPrimaryReleaseHandler || null;
        this.moveHandler              = opts.moveHandler              || null;
        this.scrollHandler            = opts.scrollHandler            || null;
        this.clickHandler             = opts.clickHandler             || null;
        this.dblClickHandler          = opts.dblClickHandler          || null;
        this.dragHandler              = opts.dragHandler              || null;
        this.dragEndHandler           = opts.dragEndHandler           || null;
        this.pinchHandler             = opts.pinchHandler             || null;
        this.stopHandler              = opts.stopHandler              || null;
        this.keyDownHandler           = opts.keyDownHandler           || null;
        this.keyUpHandler             = opts.keyUpHandler             || null;
        this.keyHandler               = opts.keyHandler               || null;
        this.focusHandler             = opts.focusHandler             || null;
        this.blurHandler              = opts.blurHandler              || null;
        /*eslint-enable @stylistic/no-multi-spaces*/

        /**
         * If true, a single touch contact is left to the browser (not captured / preventDefault'd)
         * so the page can scroll past the element; gestures engage only once a second finger lands.
         * @member {Boolean} cooperativeGestureHandling
         * @memberof OpenSeadragon.MouseTracker#
         */
        this.cooperativeGestureHandling = opts.cooperativeGestureHandling || false;

        //Store private properties in a scope sealed hash map
        THIS[ this.hash ] = createTrackerState( this );

        if ( $.MouseTracker.havePointerEvents ) {
            $.setElementPointerEvents( this.element, 'auto' );
        }

        if (this.exitHandler) {
            $.console.error("MouseTracker.exitHandler is deprecated. Use MouseTracker.leaveHandler instead.");
        }

        if ( !opts.startDisabled ) {
            this.setTracking( true );
        }
    }


    /**
     * Clean up any events or objects created by the tracker.
     * @function
     */
    destroy(): void {
        stopTracking( this );
        ( this as { element: Element | null } ).element = null;

        for ( let i = 0; i < MOUSETRACKERS.length; i++ ) {
            if ( MOUSETRACKERS[ i ] === this ) {
                MOUSETRACKERS.splice( i, 1 );
                break;
            }
        }

        delete THIS[ this.hash ];
    }

    /**
     * Are we currently tracking events on this element.
     * @function
     * @returns {Boolean} Are we currently tracking events on this element.
     */
    isTracking(): boolean {
        return THIS[ this.hash ].tracking;
    }

    /**
     * Enable or disable whether or not we are tracking events on this element.
     * @function
     * @param {Boolean} track True to start tracking, false to stop tracking.
     * @returns {OpenSeadragon.MouseTracker} Chainable.
     */
    setTracking( track: boolean ): this {
        if ( track ) {
            startTracking( this );
        } else {
            stopTracking( this );
        }
        //chain
        return this;
    }

    /**
     * Enable or disable cooperative gesture handling at runtime, managing the non-passive
     * touchmove listener's lifecycle (the rest of the cooperative logic reads the flag live).
     * @function
     * @param {Boolean} enabled
     * @returns {OpenSeadragon.MouseTracker} Chainable.
     */
    setCooperativeGestureHandling( enabled: boolean ): this {
        enabled = !!enabled;
        if ( enabled === this.cooperativeGestureHandling ) {
            return this;
        }
        this.cooperativeGestureHandling = enabled;

        // Only the touchmove listener needs explicit add/remove.
        // startTracking/stopTracking will just read the value set above.
        const delegate = THIS[ this.hash ];
        if ( delegate && delegate.tracking ) {
            if ( enabled ) {
                $.addEvent( this.element, 'touchmove', delegate.listeners.cooperativeTouchMove, { passive: false, capture: false } );
            } else {
                $.removeEvent( this.element, 'touchmove', delegate.listeners.cooperativeTouchMove, false );
            }
        }
        //chain
        return this;
    }

    /**
     * Returns the {@link OpenSeadragon.MouseTracker.GesturePointList|GesturePointList} for the given pointer device type,
     * creating and caching a new {@link OpenSeadragon.MouseTracker.GesturePointList|GesturePointList} if one doesn't already exist for the type.
     * @function
     * @param {String} type - The pointer device type: "mouse", "touch", "pen", etc.
     * @returns {OpenSeadragon.MouseTracker.GesturePointList}
     */
    getActivePointersListByType( type: string ): GesturePointList {
        const delegate = THIS[ this.hash ];
        const len = delegate ? delegate.activePointersLists.length : 0;

        for ( let i = 0; i < len; i++ ) {
            if ( delegate.activePointersLists[ i ].type === type ) {
                return delegate.activePointersLists[ i ];
            }
        }

        const list = new $.MouseTracker.GesturePointList( type );
        if(delegate){
            delegate.activePointersLists.push( list );
        }
        return list;
    }

    /**
     * Returns the total number of pointers currently active on the tracked element.
     * @function
     * @returns {Number}
     */
    getActivePointerCount(): number {
        const delegate = THIS[ this.hash ];
        const len = delegate.activePointersLists.length;
        let count = 0;

        for ( let i = 0; i < len; i++ ) {
            count += delegate.activePointersLists[ i ].getLength();
        }

        return count;
    }

    /**
     * Do we currently have any assigned gesture handlers.
     * @returns {Boolean} Do we currently have any assigned gesture handlers.
     */
    get hasGestureHandlers(): boolean {
        return !!(this.pressHandler ||
                  this.nonPrimaryPressHandler ||
                  this.releaseHandler ||
                  this.nonPrimaryReleaseHandler ||
                  this.clickHandler ||
                  this.dblClickHandler ||
                  this.dragHandler ||
                  this.dragEndHandler ||
                  this.pinchHandler);
    }

    /**
     * Do we currently have a scroll handler.
     * @returns {Boolean} Do we currently have a scroll handler.
     */
    get hasScrollHandler(): boolean {
        return !!this.scrollHandler;
    }
}

keepAccessorsEnumerable( MouseTracker );

// The default handlers, on the prototype; the constructor sets the handlers it
// is not given to null on the instance.
const noop = function (): void { };
const proto = MouseTracker.prototype as unknown as Record<string, () => void>;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 */
proto.preProcessEventHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Boolean} event.preventDefault
 *      Set to true to prevent the default user-agent's handling of the contextmenu event.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.contextMenuHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Number} event.pointers
 *      Number of pointers (all types) active in the tracked element.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.buttonDownAny
 *      Was the button down anywhere in the screen during the event. <span style="color:red;">Deprecated. Use buttons instead.</span>
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.enterHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @since v2.5.0
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Number} event.pointers
 *      Number of pointers (all types) active in the tracked element.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.buttonDownAny
 *      Was the button down anywhere in the screen during the event. <span style="color:red;">Deprecated. Use buttons instead.</span>
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.leaveHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @deprecated v2.5.0 Use leaveHandler instead
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Number} event.pointers
 *      Number of pointers (all types) active in the tracked element.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.buttonDownAny
 *      Was the button down anywhere in the screen during the event. <span style="color:red;">Deprecated. Use buttons instead.</span>
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.exitHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @since v2.5.0
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Number} event.pointers
 *      Number of pointers (all types) active in the tracked element.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.buttonDownAny
 *      Was the button down anywhere in the screen during the event. <span style="color:red;">Deprecated. Use buttons instead.</span>
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.overHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @since v2.5.0
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Number} event.pointers
 *      Number of pointers (all types) active in the tracked element.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.buttonDownAny
 *      Was the button down anywhere in the screen during the event. <span style="color:red;">Deprecated. Use buttons instead.</span>
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.outHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.pressHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.button
 *      Button which caused the event.
 *      -1: none, 0: primary/left, 1: aux/middle, 2: secondary/right, 3: X1/back, 4: X2/forward, 5: pen eraser.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.nonPrimaryPressHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.insideElementPressed
 *      True if the left mouse button is currently being pressed and was
 *      initiated inside the tracked element, otherwise false.
 * @param {Boolean} event.insideElementReleased
 *      True if the cursor inside the tracked element when the button was released.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.releaseHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.button
 *      Button which caused the event.
 *      -1: none, 0: primary/left, 1: aux/middle, 2: secondary/right, 3: X1/back, 4: X2/forward, 5: pen eraser.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.nonPrimaryReleaseHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.moveHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.scroll
 *      The scroll delta for the event.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead. Touch devices no longer generate scroll event.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Boolean} event.preventDefault
 *      Set to true to prevent the default user-agent's handling of the wheel event.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.scrollHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Boolean} event.quick
 *      True only if the clickDistThreshold and clickTimeThreshold are both passed. Useful for ignoring drag events.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Element} event.originalTarget
 *      The DOM element clicked on.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.clickHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.dblClickHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {OpenSeadragon.Point} event.delta
 *      The x,y components of the difference between the current position and the last drag event position.  Useful for ignoring or weighting the events.
 * @param {Number} event.speed
 *     Current computed speed, in pixels per second.
 * @param {Number} event.direction
 *     Current computed direction, expressed as an angle counterclockwise relative to the positive X axis (-pi to pi, in radians). Only valid if speed > 0.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.dragHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.speed
 *     Speed at the end of a drag gesture, in pixels per second.
 * @param {Number} event.direction
 *     Direction at the end of a drag gesture, expressed as an angle counterclockwise relative to the positive X axis (-pi to pi, in radians). Only valid if speed > 0.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.dragEndHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {Array.<OpenSeadragon.MouseTracker.GesturePoint>} event.gesturePoints
 *      Gesture points associated with the gesture. Velocity data can be found here.
 * @param {OpenSeadragon.Point} event.lastCenter
 *      The previous center point of the two pinch contact points relative to the tracked element.
 * @param {OpenSeadragon.Point} event.center
 *      The center point of the two pinch contact points relative to the tracked element.
 * @param {Number} event.lastDistance
 *      The previous distance between the two pinch contact points in CSS pixels.
 * @param {Number} event.distance
 *      The distance between the two pinch contact points in CSS pixels.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.pinchHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {String} event.pointerType
 *     "mouse", "touch", "pen", etc.
 * @param {OpenSeadragon.Point} event.position
 *      The position of the event relative to the tracked element.
 * @param {Number} event.buttons
 *      Current buttons pressed.
 *      Combination of bit flags 0: none, 1: primary (or touch contact), 2: secondary, 4: aux (often middle), 8: X1 (often back), 16: X2 (often forward), 32: pen eraser.
 * @param {Boolean} event.isTouchEvent
 *      True if the original event is a touch event, otherwise false. <span style="color:red;">Deprecated. Use pointerType and/or originalEvent instead.</span>
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.stopHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {Number} event.keyCode
 *      The key code that was pressed.
 * @param {Boolean} event.ctrl
 *      True if the ctrl key was pressed during this event.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.alt
 *      True if the alt key was pressed during this event.
 * @param {Boolean} event.meta
 *      True if the meta key was pressed during this event.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Boolean} event.preventDefault
 *      Set to true to prevent the default user-agent's handling of the keydown event.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.keyDownHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {Number} event.keyCode
 *      The key code that was pressed.
 * @param {Boolean} event.ctrl
 *      True if the ctrl key was pressed during this event.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.alt
 *      True if the alt key was pressed during this event.
 * @param {Boolean} event.meta
 *      True if the meta key was pressed during this event.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Boolean} event.preventDefault
 *      Set to true to prevent the default user-agent's handling of the keyup event.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.keyUpHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {Number} event.keyCode
 *      The key code that was pressed.
 * @param {Boolean} event.ctrl
 *      True if the ctrl key was pressed during this event.
 * @param {Boolean} event.shift
 *      True if the shift key was pressed during this event.
 * @param {Boolean} event.alt
 *      True if the alt key was pressed during this event.
 * @param {Boolean} event.meta
 *      True if the meta key was pressed during this event.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Boolean} event.preventDefault
 *      Set to true to prevent the default user-agent's handling of the keypress event.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.keyHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.focusHandler = noop;

/**
 * Implement or assign implementation to these handlers during or after
 * calling the constructor.
 * @function
 * @param {Object} event
 * @param {OpenSeadragon.MouseTracker} event.eventSource
 *      A reference to the tracker instance.
 * @param {Object} event.originalEvent
 *      The original event object.
 * @param {Object} event.userData
 *      Arbitrary user-defined object.
 */
proto.blurHandler = noop;

MouseTracker.GesturePointList = GesturePointList;
MouseTracker.gesturePointVelocityTracker = gesturePointVelocityTracker;


///////////////////////////////////////////////////////////////////////////////
// Pointer event model and feature detection
///////////////////////////////////////////////////////////////////////////////

MouseTracker.captureElement = document;

/**
 * Detect available mouse wheel event name.
 */
MouseTracker.wheelEventName = ( 'onwheel' in document.createElement( 'div' ) ) ? 'wheel' : // Modern browsers support 'wheel'
                                ( document as Document & { onmousewheel?: unknown } ).onmousewheel !== undefined ? 'mousewheel' :         // Webkit (and unsupported IE) support at least 'mousewheel'
                                'DOMMouseScroll';                                            // Assume old Firefox (deprecated)

/**
 * Detect browser pointer device event model(s) and build appropriate list of events to subscribe to.
 */
MouseTracker.subscribeEvents = [ "click", "dblclick", "keydown", "keyup", "keypress", "focus", "blur", "contextmenu", MouseTracker.wheelEventName ];

if( MouseTracker.wheelEventName === "DOMMouseScroll" ) {
    // Older Firefox
    MouseTracker.subscribeEvents.push( "MozMousePixelScroll" );
}

if ( window.PointerEvent ) {
    // W3C Pointer Event implementations (see http://www.w3.org/TR/pointerevents)
    MouseTracker.havePointerEvents = true;
    MouseTracker.subscribeEvents.push( "pointerenter", "pointerleave", "pointerover", "pointerout", "pointerdown", "pointerup", "pointermove", "pointercancel" );
    // Pointer events capture support
    MouseTracker.havePointerCapture = (function () {
        const divElement = document.createElement( 'div' );
        return $.isFunction( divElement.setPointerCapture ) && $.isFunction( divElement.releasePointerCapture );
    }());
    if ( MouseTracker.havePointerCapture ) {
        MouseTracker.subscribeEvents.push( "gotpointercapture", "lostpointercapture" );
    }
} else {
    // Legacy W3C mouse events
    MouseTracker.havePointerEvents = false;
    MouseTracker.subscribeEvents.push( "mouseenter", "mouseleave", "mouseover", "mouseout", "mousedown", "mouseup", "mousemove" );
    MouseTracker.mousePointerId = "legacy-mouse";
    // Legacy mouse events capture support (IE/Firefox only?)
    MouseTracker.havePointerCapture = (function () {
        const divElement = document.createElement( 'div' );
        const legacy = divElement as HTMLDivElement & { setCapture?: unknown; releaseCapture?: unknown };
        return $.isFunction( legacy.setCapture ) && $.isFunction( legacy.releaseCapture );
    }());
    if ( MouseTracker.havePointerCapture ) {
        MouseTracker.subscribeEvents.push( "losecapture" );
    }
    // Legacy touch events
    if ( 'ontouchstart' in window ) {
        // iOS, Android, and other W3c Touch Event implementations
        //    (see http://www.w3.org/TR/touch-events/)
        //    (see https://developer.apple.com/library/ios/documentation/AppleApplications/Reference/SafariWebContent/HandlingEvents/HandlingEvents.html)
        //    (see https://developer.apple.com/library/safari/documentation/AppleApplications/Reference/SafariWebContent/HandlingEvents/HandlingEvents.html)
        MouseTracker.subscribeEvents.push( "touchstart", "touchend", "touchmove", "touchcancel" );
    }
    if ( 'ongesturestart' in window ) {
        // iOS (see https://developer.apple.com/library/ios/documentation/AppleApplications/Reference/SafariWebContent/HandlingEvents/HandlingEvents.html)
        //   Subscribe to these to prevent default gesture handling
        MouseTracker.subscribeEvents.push( "gesturestart", "gesturechange" );
    }
}

$.MouseTracker = MouseTracker;
