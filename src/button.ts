/*
 * OpenSeadragon - Button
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
import { EventSource } from "./eventsource";
import { keepEs5PrototypeShape } from "./internal/inherit";

/**
 * An enumeration of button states
 * @member ButtonState
 * @memberof OpenSeadragon
 * @static
 * @type {Object}
 * @property {Number} REST
 * @property {Number} GROUP
 * @property {Number} HOVER
 * @property {Number} DOWN
 */
// Not frozen, as in the JavaScript version: freezing it would be a runtime
// change (`as const` only makes the type read-only).
export const ButtonState = {
    REST:   0,
    GROUP:  1,
    HOVER:  2,
    DOWN:   3
} as const;
export type ButtonState = (typeof ButtonState)[keyof typeof ButtonState];
$.ButtonState = ButtonState;

/** Options of a {@link OpenSeadragon.Button}; every option is copied onto the button. */
export interface ButtonOptions {
    /** Arbitrary object passed to the handlers (deep-copied when it is a plain object). */
    userData?: object;
    /** Element to use as the button; an HTML &lt;button&gt; is created when omitted. */
    element?: HTMLElement;
    /** Context help shown when the user hovers over the button (its title). */
    tooltip?: string;
    /** URL of the image for the REST state. */
    srcRest?: string;
    /** URL of the image for the GROUP state. */
    srcGroup?: string;
    /** URL of the image for the HOVER state. */
    srcHover?: string;
    /** URL of the image for the DOWN state. */
    srcDown?: string;
    /** How long to wait before fading, in milliseconds (default 0). */
    fadeDelay?: number;
    /** How long the fade takes, in milliseconds (default 2000). */
    fadeLength?: number;
    /** Click time threshold of the tracker (default from DEFAULT_SETTINGS). */
    clickTimeThreshold?: number;
    /** Click distance threshold of the tracker (default from DEFAULT_SETTINGS). */
    clickDistThreshold?: number;
    onPress?: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>;
    onRelease?: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>>;
    onClick?: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>>;
    onEnter?: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>;
    onExit?: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>;
    onFocus?: $.EventHandler<$.ButtonEvent<FocusEvent>>;
    onBlur?: $.EventHandler<$.ButtonEvent<FocusEvent>>;
}

/**
 * @class Button
 * @classdesc Manages events, hover states for individual buttons, tool-tips, as well
 * as fading the buttons out when the user has not interacted with them
 * for a specified period.
 *
 * @memberof OpenSeadragon
 * @extends OpenSeadragon.EventSource
 * @param {Object} options
 * @param {Element} [options.element=null] Element to use as the button. If not specified, an HTML &lt;button&gt; element is created.
 * @param {String} [options.tooltip=null] Provides context help for the button when the
 *  user hovers over it.
 * @param {String} [options.srcRest=null] URL of image to use in 'rest' state.
 * @param {String} [options.srcGroup=null] URL of image to use in 'up' state.
 * @param {String} [options.srcHover=null] URL of image to use in 'hover' state.
 * @param {String} [options.srcDown=null] URL of image to use in 'down' state.
 * @param {Number} [options.fadeDelay=0] How long to wait before fading.
 * @param {Number} [options.fadeLength=2000] How long should it take to fade the button.
 * @param {OpenSeadragon.EventHandler} [options.onPress=null] Event handler callback for {@link OpenSeadragon.Button.event:press}.
 * @param {OpenSeadragon.EventHandler} [options.onRelease=null] Event handler callback for {@link OpenSeadragon.Button.event:release}.
 * @param {OpenSeadragon.EventHandler} [options.onClick=null] Event handler callback for {@link OpenSeadragon.Button.event:click}.
 * @param {OpenSeadragon.EventHandler} [options.onEnter=null] Event handler callback for {@link OpenSeadragon.Button.event:enter}.
 * @param {OpenSeadragon.EventHandler} [options.onExit=null] Event handler callback for {@link OpenSeadragon.Button.event:exit}.
 * @param {OpenSeadragon.EventHandler} [options.onFocus=null] Event handler callback for {@link OpenSeadragon.Button.event:focus}.
 * @param {OpenSeadragon.EventHandler} [options.onBlur=null] Event handler callback for {@link OpenSeadragon.Button.event:blur}.
 * @param {Object} [options.userData=null] Arbitrary object to be passed unchanged to any attached handler methods.
 */
export class Button extends EventSource<$.ButtonEventMap> {
    /** The tooltip (the element's title). */
    declare tooltip: string | null;
    /** URL of the image for the REST state. */
    declare srcRest: string | null;
    /** URL of the image for the GROUP state. */
    declare srcGroup: string | null;
    /** URL of the image for the HOVER state. */
    declare srcHover: string | null;
    /** URL of the image for the DOWN state. */
    declare srcDown: string | null;
    /** Click time threshold of the tracker. */
    declare clickTimeThreshold: number;
    /** Click distance threshold of the tracker. */
    declare clickDistThreshold: number;
    /**
     * How long to wait before fading.
     * @member {Number} fadeDelay
     * @memberof OpenSeadragon.Button#
     */
    declare fadeDelay: number;
    /**
     * How long should it take to fade the button.
     * @member {Number} fadeLength
     * @memberof OpenSeadragon.Button#
     */
    declare fadeLength: number;
    /** @internal */
    declare onPress: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>> | null;
    /** @internal */
    declare onRelease: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>> | null;
    /** @internal */
    declare onClick: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>> | null;
    /** @internal */
    declare onEnter: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>> | null;
    /** @internal */
    declare onExit: $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>> | null;
    /** @internal */
    declare onFocus: $.EventHandler<$.ButtonEvent<FocusEvent>> | null;
    /** @internal */
    declare onBlur: $.EventHandler<$.ButtonEvent<FocusEvent>> | null;
    /** Arbitrary object passed to the handlers. */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the published type, unchanged
    declare userData: any;
    /**
     * The button element.
     * @member {Element} element
     * @memberof OpenSeadragon.Button#
     */
    declare element: HTMLElement;
    /** @internal */
    declare _isCustomElement: boolean;
    /** @internal */
    declare _disabled: boolean;
    /** @internal */
    declare _manuallyDisabled: boolean;
    /** @internal */
    declare _atZoomLimit: boolean;
    /** The image for the REST state; only on a created button, null after destroy(). @internal */
    declare imgRest?: HTMLImageElement | null;
    /** The image for the GROUP state; only on a created button, null after destroy(). @internal */
    declare imgGroup?: HTMLImageElement | null;
    /** The image for the HOVER state; only on a created button, null after destroy(). @internal */
    declare imgHover?: HTMLImageElement | null;
    /** The image for the DOWN state; only on a created button, null after destroy(). @internal */
    declare imgDown?: HTMLImageElement | null;
    /**
     * The button's current state.
     * @member {OpenSeadragon.ButtonState} currentState
     * @memberof OpenSeadragon.Button#
     */
    declare currentState: ButtonState;
    /** When the button last began to fade. @internal */
    declare fadeBeginTime: number | null;
    /** Whether this button should fade after user stops interacting with the viewport. @internal */
    declare shouldFade: boolean;
    /**
     * Tracks mouse/touch/key events on the button.
     * @member {OpenSeadragon.MouseTracker} tracker
     * @memberof OpenSeadragon.Button#
     */
    declare tracker: $.MouseTracker;

    constructor( options: ButtonOptions ) {
        // Lowered to ES5, `super()` is `EventSource.call(this)`, as before.
        super();

        $.extend( true, this, {

            tooltip:            null,
            srcRest:            null,
            srcGroup:           null,
            srcHover:           null,
            srcDown:            null,
            clickTimeThreshold: $.DEFAULT_SETTINGS.clickTimeThreshold,
            clickDistThreshold: $.DEFAULT_SETTINGS.clickDistThreshold,
            fadeDelay:          0,
            fadeLength:         2000,
            onPress:            null,
            onRelease:          null,
            onClick:            null,
            onEnter:            null,
            onExit:             null,
            onFocus:            null,
            onBlur:             null,
            userData:           null

        }, options );

        this.element = options.element || makeButtonElement();

        this._isCustomElement = !!options.element;
        this._disabled = !!( options.element && (options.element as HTMLButtonElement).disabled );
        this._manuallyDisabled = this._disabled;
        this._atZoomLimit = false;

        //if the user has specified the element to bind the control to explicitly
        //then do not add the default control images
        if ( !options.element ) {
            // makeTransparentImage takes the URL as given (null when unset).
            const imgRest  = $.makeTransparentImage( this.srcRest as string ) as HTMLImageElement;
            const imgGroup = $.makeTransparentImage( this.srcGroup as string ) as HTMLImageElement;
            const imgHover = $.makeTransparentImage( this.srcHover as string ) as HTMLImageElement;
            const imgDown  = $.makeTransparentImage( this.srcDown as string ) as HTMLImageElement;
            this.imgRest  = imgRest;
            this.imgGroup = imgGroup;
            this.imgHover = imgHover;
            this.imgDown  = imgDown;

            // Empty alt leaves title as the button's name, so updating title relabels it.
            imgRest.alt  =
            imgGroup.alt =
            imgHover.alt =
            imgDown.alt  =
                "";

            // Allow pointer events to pass through the img elements so implicit
            //   pointer capture works on touch devices
            $.setElementPointerEventsNone( imgRest );
            $.setElementPointerEventsNone( imgGroup );
            $.setElementPointerEventsNone( imgHover );
            $.setElementPointerEventsNone( imgDown );

            this.element.style.position = "relative";
            $.setElementTouchActionNone( this.element );

            imgGroup.style.position =
            imgHover.style.position =
            imgDown.style.position  =
                "absolute";

            imgGroup.style.top =
            imgHover.style.top =
            imgDown.style.top  =
                "0px";

            imgGroup.style.left =
            imgHover.style.left =
            imgDown.style.left  =
                "0px";

            imgHover.style.visibility =
            imgDown.style.visibility  =
                "hidden";

            this.element.appendChild( imgRest );
            this.element.appendChild( imgGroup );
            this.element.appendChild( imgHover );
            this.element.appendChild( imgDown );
        }

        // A null handler (the default) is passed on as before: addHandler
        // ignores it.
        this.addHandler("press", this.onPress as $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>);
        this.addHandler("release", this.onRelease as $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>>);
        this.addHandler("click", this.onClick as $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent | KeyboardEvent>>);
        this.addHandler("enter", this.onEnter as $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>);
        this.addHandler("exit", this.onExit as $.EventHandler<$.ButtonEvent<MouseEvent | TouchEvent | PointerEvent>>);
        this.addHandler("focus", this.onFocus as $.EventHandler<$.ButtonEvent<FocusEvent>>);
        this.addHandler("blur", this.onBlur as $.EventHandler<$.ButtonEvent<FocusEvent>>);

        this.currentState = ButtonState.GROUP;

        this.fadeBeginTime  = null;
        this.shouldFade     = false;

        this.element.style.display  = "inline-block";
        this.element.style.position = "relative";
        // A null tooltip sets the title "null", as before.
        this.element.title          = this.tooltip as string;

        this.tracker = new $.MouseTracker({

            userData:           'Button.tracker',
            element:            this.element,
            clickTimeThreshold: this.clickTimeThreshold,
            clickDistThreshold: this.clickDistThreshold,

            enterHandler: ( event: $.EnterLeaveMouseTrackerEvent ) => {
                if ( this._disabled ) {
                    return;
                }
                if ( event.insideElementPressed ) {
                    inTo( this, ButtonState.DOWN );
                    /**
                     * Raised when the cursor enters the Button element.
                     *
                     * @event enter
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( "enter", { originalEvent: event.originalEvent } );
                } else if ( !event.buttonDownAny ) {
                    inTo( this, ButtonState.HOVER );
                }
            },

            focusHandler: ( event: $.MouseTrackerEvent<FocusEvent> ) => {
                // The focus event stands in for an enter event, as before.
                (this.tracker.enterHandler as $.EventHandler<$.EnterLeaveMouseTrackerEvent>)( event as unknown as $.EnterLeaveMouseTrackerEvent );
                /**
                 * Raised when the Button element receives focus.
                 *
                 * @event focus
                 * @memberof OpenSeadragon.Button
                 * @type {object}
                 * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                 * @property {Object} originalEvent - The original DOM event.
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.raiseEvent( "focus", { originalEvent: event.originalEvent } );
            },

            leaveHandler: ( event: $.EnterLeaveMouseTrackerEvent ) => {
                if ( this._disabled ) {
                    return;
                }
                outTo( this, ButtonState.GROUP );
                if ( event.insideElementPressed ) {
                    /**
                     * Raised when the cursor leaves the Button element.
                     *
                     * @event exit
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( "exit", { originalEvent: event.originalEvent } );
                }
            },

            blurHandler: ( event: $.MouseTrackerEvent<FocusEvent> ) => {
                // The blur event stands in for a leave event, as before.
                (this.tracker.leaveHandler as $.EventHandler<$.EnterLeaveMouseTrackerEvent>)( event as unknown as $.EnterLeaveMouseTrackerEvent );
                /**
                 * Raised when the Button element loses focus.
                 *
                 * @event blur
                 * @memberof OpenSeadragon.Button
                 * @type {object}
                 * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                 * @property {Object} originalEvent - The original DOM event.
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.raiseEvent( "blur", { originalEvent: event.originalEvent } );
            },

            pressHandler: ( event: $.PointerMouseTrackerEvent ) => {
                if ( this._disabled ) {
                    return;
                }
                inTo( this, ButtonState.DOWN );
                /**
                 * Raised when a mouse button is pressed or touch occurs in the Button element.
                 *
                 * @event press
                 * @memberof OpenSeadragon.Button
                 * @type {object}
                 * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                 * @property {Object} originalEvent - The original DOM event.
                 * @property {?Object} userData - Arbitrary subscriber-defined object.
                 */
                this.raiseEvent( "press", { originalEvent: event.originalEvent } );
            },

            releaseHandler: ( event: $.ReleaseMouseTrackerEvent ) => {
                if ( this._disabled ) {
                    return;
                }
                if ( event.insideElementPressed && event.insideElementReleased ) {
                    outTo( this, ButtonState.HOVER );
                    /**
                     * Raised when the mouse button is released or touch ends in the Button element.
                     *
                     * @event release
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( "release", { originalEvent: event.originalEvent } );
                } else if ( event.insideElementPressed ) {
                    outTo( this, ButtonState.GROUP );
                } else {
                    inTo( this, ButtonState.HOVER );
                }
            },

            clickHandler: ( event: $.ClickMouseTrackerEvent ) => {
                if ( this._disabled ) {
                    return;
                }
                if ( event.quick ) {
                    /**
                     * Raised when a mouse button is pressed and released or touch is initiated and ended in the Button element within the time and distance threshold.
                     *
                     * @event click
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent("click", { originalEvent: event.originalEvent });
                }
            },

            keyHandler: ( event: $.KeyMouseTrackerEvent ) => {
                //console.log( "%s : handling key %s!", this.tooltip, event.keyCode);
                if( this._disabled ){
                    event.preventDefault = 13 === event.keyCode || 32 === event.keyCode;
                    return;
                }
                // A held Space activates once, as on a native button.
                if( 32 === event.keyCode && event.originalEvent.repeat ){
                    event.preventDefault = true;
                    return;
                }
                if( 13 === event.keyCode || 32 === event.keyCode ){
                    /***
                     * Raised when a mouse button is pressed and released or touch is initiated and ended in the Button element within the time and distance threshold.
                     *
                     * @event click
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( "click", { originalEvent: event.originalEvent } );
                    /***
                     * Raised when the mouse button is released or touch ends in the Button element.
                     *
                     * @event release
                     * @memberof OpenSeadragon.Button
                     * @type {object}
                     * @property {OpenSeadragon.Button} eventSource - A reference to the Button which raised the event.
                     * @property {Object} originalEvent - The original DOM event.
                     * @property {?Object} userData - Arbitrary subscriber-defined object.
                     */
                    this.raiseEvent( "release", { originalEvent: event.originalEvent } );

                    event.preventDefault = true;
                } else{
                    event.preventDefault = false;
                }
            }

        });


        outTo( this, ButtonState.REST );
    }

    /**
     * Used by a button container element (e.g. a ButtonGroup) to transition the button state
     * to ButtonState.GROUP.
     * @function
     */
    notifyGroupEnter(): void {
        inTo( this, ButtonState.GROUP );
    }

    /**
     * Used by a button container element (e.g. a ButtonGroup) to transition the button state
     * to ButtonState.REST.
     * @function
     */
    notifyGroupExit(): void {
        outTo( this, ButtonState.REST );
    }

    /**
     * Disables the button. Default buttons stay focusable; a page-supplied element also gets native disabled.
     * @function
     */
    disable(): void {
        this._manuallyDisabled = true;
        this._updateDisabled();
    }

    /**
     * Enables the button, unless the viewer has disabled it at a zoom limit.
     * @function
     */
    enable(): void {
        this._manuallyDisabled = false;
        this._updateDisabled();
    }

    /**
     * @function
     * @private
     * @internal
     * @param {Boolean} atZoomLimit
     */
    _setAtZoomLimit( atZoomLimit: boolean ): void {
        // The viewer calls this on every viewport change; re-applying an enabled state would fade in the group each time.
        if ( this._atZoomLimit === atZoomLimit ) {
            return;
        }
        this._atZoomLimit = atZoomLimit;
        this._updateDisabled();
    }

    /**
     * @function
     * @private
     * @internal
     */
    _updateDisabled(): void {
        if ( this._manuallyDisabled || this._atZoomLimit ) {
            // Exit the group first: outTo() does nothing once _disabled is set.
            this.notifyGroupExit();
            this._disabled = true;
            this.element.setAttribute( "aria-disabled", "true" );
            // Keeps :disabled styles on page-supplied elements working.
            if ( this._isCustomElement ) {
                (this.element as HTMLButtonElement).disabled = true;
            }
            $.setElementOpacity( this.element, 0.2, true );
        } else {
            this._disabled = false;
            this.element.removeAttribute( "aria-disabled" );
            if ( this._isCustomElement ) {
                (this.element as HTMLButtonElement).disabled = false;
            }
            $.setElementOpacity( this.element, 1.0, true );
            this.notifyGroupEnter();
        }
    }

    /**
     * Whether the button is disabled. Use this rather than element.disabled,
     * which is only set on page-supplied elements.
     * @function
     * @returns {Boolean}
     */
    isDisabled(): boolean {
        return this._disabled;
    }

    /**
     * Removes the default images, the handlers and the tracker. The button
     * cannot be used afterwards; its element is released.
     * @function
     */
    destroy(): void {
        if (this.imgRest) {
            this.element.removeChild(this.imgRest);
            this.imgRest = null;
        }
        if (this.imgGroup) {
            this.element.removeChild(this.imgGroup);
            this.imgGroup = null;
        }
        if (this.imgHover) {
            this.element.removeChild(this.imgHover);
            this.imgHover = null;
        }
        if (this.imgDown) {
            this.element.removeChild(this.imgDown);
            this.imgDown = null;
        }
        this.removeAllHandlers();
        this.tracker.destroy();
        // Released as before; the type keeps describing a live button.
        this.element = null as unknown as HTMLElement;
    }
}

// The EventSource methods become own, enumerable members of the prototype, as
// `$.extend( $.Button.prototype, $.EventSource.prototype, … )` made them.
keepEs5PrototypeShape(Button);

$.Button = Button;

// Inline styles override page-level button rules, except !important ones.
function makeButtonElement(): HTMLButtonElement {
    const element = $.makeNeutralElement( "button" ) as HTMLButtonElement;
    element.type = "button";
    $.extend( element.style, {
        font:          "inherit",
        color:         "inherit",
        textAlign:     "inherit",
        borderRadius:  "0",
        boxShadow:     "none",
        minWidth:      "0",
        minHeight:     "0",
        width:         "auto",
        height:        "auto",
        appearance:    "none",
        transform:     "none",
        transition:    "none",
        textShadow:    "none",
        verticalAlign: "baseline"
    });
    return element;
}

function scheduleFade( button: Button ): void {
    $.requestAnimationFrame(function(){
        updateFade( button );
    });
}

function updateFade( button: Button ): void {
    if ( button.shouldFade ) {
        const currentTime = $.now();
        const deltaTime   = currentTime - (button.fadeBeginTime as number);
        let opacity     = 1.0 - deltaTime / button.fadeLength;
        opacity     = Math.min( 1.0, opacity );
        opacity     = Math.max( 0.0, opacity );

        if( button.imgGroup ){
            $.setElementOpacity( button.imgGroup, opacity, true );
        }
        if ( opacity > 0 ) {
            // fade again
            scheduleFade( button );
        }
    }
}

function beginFading( button: Button ): void {
    button.shouldFade = true;
    button.fadeBeginTime = $.now() + button.fadeDelay;
    window.setTimeout( function(){
        scheduleFade( button );
    }, button.fadeDelay );
}

function stopFading( button: Button ): void {
    button.shouldFade = false;
    if( button.imgGroup ){
        $.setElementOpacity( button.imgGroup, 1.0, true );
    }
}

function inTo( button: Button, newState: ButtonState ): void {

    if( button._disabled ){
        return;
    }

    if ( newState >= ButtonState.GROUP &&
         button.currentState === ButtonState.REST ) {
        stopFading( button );
        button.currentState = ButtonState.GROUP;
    }

    if ( newState >= ButtonState.HOVER &&
         button.currentState === ButtonState.GROUP ) {
        if( button.imgHover ){
            button.imgHover.style.visibility = "";
        }
        button.currentState = ButtonState.HOVER;
    }

    if ( newState >= ButtonState.DOWN &&
         button.currentState === ButtonState.HOVER ) {
        if( button.imgDown ){
            button.imgDown.style.visibility = "";
        }
        button.currentState = ButtonState.DOWN;
    }
}


function outTo( button: Button, newState: ButtonState ): void {

    if( button._disabled ){
        return;
    }

    if ( newState <= ButtonState.HOVER &&
         button.currentState === ButtonState.DOWN ) {
        if( button.imgDown ){
            button.imgDown.style.visibility = "hidden";
        }
        button.currentState = ButtonState.HOVER;
    }

    if ( newState <= ButtonState.GROUP &&
         button.currentState === ButtonState.HOVER ) {
        if( button.imgHover ){
            button.imgHover.style.visibility = "hidden";
        }
        button.currentState = ButtonState.GROUP;
    }

    if ( newState <= ButtonState.REST &&
         button.currentState === ButtonState.GROUP ) {
        beginFading( button );
        button.currentState = ButtonState.REST;
    }
}
