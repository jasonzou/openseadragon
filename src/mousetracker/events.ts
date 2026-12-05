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

// Event dispatch for MouseTracker (src/mousetracker.ts): the DOM listeners of
// each tracker, the preprocessing of their events (preProcessEventHandler),
// and their translation into pointer state changes for src/mousetracker/gestures.ts.
// Imported by the facade, never listed in src/index.ts.

import $ from "../openseadragon.js";
import type { GesturePoint, MouseTracker } from "../mousetracker";
import {
    type EventInfo, type TrackerState, dom, getIsPrimary, getMouseAbsolute, getMouseRelative,
    getPointRelativeToAbsolute, getPointerId, getPointerType, updatePointerCaptured, capturePointer, releasePointer,
    type AnyDomEvent
} from "./state";
import {
    updatePointerCancel, updatePointerDown, updatePointerEnter, updatePointerLeave, updatePointerMove,
    updatePointerOut, updatePointerOver, updatePointerUp
} from "./gestures";

/** A legacy wheel event: 'mousewheel', 'DOMMouseScroll' or 'MozMousePixelScroll'. */
interface LegacyWheelEvent extends MouseEvent {
    srcElement: EventTarget | null;
    wheelDelta: number;
}

/** The DOM listeners of a tracker, each bound to its handler below. */
const LISTENERS: Record<string, ( tracker: MouseTracker, event: never ) => unknown> = {
    click:                 onClick,
    dblclick:              onDblClick,
    keydown:               onKeyDown,
    keyup:                 onKeyUp,
    keypress:              onKeyPress,
    focus:                 onFocus,
    blur:                  onBlur,
    contextmenu:           onContextMenu,

    wheel:                 onWheel,
    mousewheel:            onMouseWheel,
    DOMMouseScroll:        onMouseWheel,
    MozMousePixelScroll:   onMouseWheel,

    losecapture:           onLoseCapture,

    mouseenter:            onPointerEnter,
    mouseleave:            onPointerLeave,
    mouseover:             onPointerOver,
    mouseout:              onPointerOut,
    mousedown:             onPointerDown,
    mouseup:               onPointerUp,
    mousemove:             onPointerMove,

    touchstart:            onTouchStart,
    touchend:              onTouchEnd,
    touchmove:             onTouchMove,
    touchcancel:           onTouchCancel,
    cooperativeTouchMove:  onCooperativeTouchMove,

    gesturestart:          onGestureStart, // Safari/Safari iOS
    gesturechange:         onGestureChange, // Safari/Safari iOS

    gotpointercapture:     onGotPointerCapture,
    lostpointercapture:    onLostPointerCapture,
    pointerenter:          onPointerEnter,
    pointerleave:          onPointerLeave,
    pointerover:           onPointerOver,
    pointerout:            onPointerOut,
    pointerdown:           onPointerDown,
    pointerup:             onPointerUp,
    pointermove:           onPointerMove,
    pointercancel:         onPointerCancel,
    pointerupcaptured:     onPointerUpCaptured,
    pointermovecaptured:   onPointerMoveCaptured
};

/**
 * The private state of a new tracker: its DOM listeners and the state of its
 * gestures.
 */
export function createTrackerState( tracker: MouseTracker ): TrackerState {
    const listeners: Record<string, ( event: Event ) => void> = {};
    for ( const name in LISTENERS ) {
        const handler = LISTENERS[ name ];
        listeners[ name ] = ( event: Event ) => {
            handler( tracker, event as never );
        };
    }
    return {
        listeners:             listeners,
        tracking:              false,
        activePointersLists:   [],

        // Tracking for double-click gesture
        lastClickPos:          null,
        dblClickTimeOut:       null,

        // Tracking for pinch gesture
        pinchGPoints:          [],
        lastPinchDist:         0,
        currentPinchDist:      0,
        lastPinchCenter:       null,
        currentPinchCenter:    null,

        // Tracking for drag
        sentDragEvent:         false
    };
}


/**
 * @private
 * @inner
 */
export function handlePropagation(eventInfo: EventInfo, event: Event): void {
    if ( eventInfo.isStoppable && event ) {
        const canStopImmediate = typeof event.stopImmediatePropagation === 'function';
        const canStop = typeof event.stopPropagation === 'function';

        if ( eventInfo.stopImmediatePropagation && canStopImmediate ) {
            event.stopImmediatePropagation();
        }
        else if ( eventInfo.stopPropagation && canStop ) {
            event.stopPropagation();
        }
    }
}


/**
 * @private
 * @inner
 */
export function onClick(tracker: MouseTracker, event: MouseEvent): void {
    //$.console.log('click ' + (tracker.userData ? tracker.userData.toString() : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'click',
        pointerType: 'mouse',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onDblClick(tracker: MouseTracker, event: MouseEvent): void {
    //$.console.log('dblclick ' + (tracker.userData ? tracker.userData.toString() : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'dblclick',
        pointerType: 'mouse',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onKeyDown(tracker: MouseTracker, event: KeyboardEvent): void {
    //$.console.log( "keydown %s %s %s %s %s", event.keyCode, event.charCode, event.ctrlKey, event.shiftKey, event.altKey );
    let eventArgs: $.KeyMouseTrackerEvent | null = null;

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'keydown',
        pointerType: '',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.keyDownHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        eventArgs = {
            eventSource:          tracker,
            keyCode:              event.keyCode ? event.keyCode : event.charCode,
            ctrl:                 event.ctrlKey,
            shift:                event.shiftKey,
            alt:                  event.altKey,
            meta:                 event.metaKey,
            originalEvent:        event,
            preventDefault:       eventInfo.preventDefault || eventInfo.defaultPrevented,
            userData:             tracker.userData
        };

        tracker.keyDownHandler( eventArgs );
    }

    if ( ( eventArgs && eventArgs.preventDefault ) || ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) ) {
            dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onKeyUp(tracker: MouseTracker, event: KeyboardEvent): void {
    //$.console.log( "keyup %s %s %s %s %s", event.keyCode, event.charCode, event.ctrlKey, event.shiftKey, event.altKey );

    let eventArgs: $.KeyMouseTrackerEvent | null = null;

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'keyup',
        pointerType: '',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.keyUpHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        eventArgs = {
            eventSource:          tracker,
            keyCode:              event.keyCode ? event.keyCode : event.charCode,
            ctrl:                 event.ctrlKey,
            shift:                event.shiftKey,
            alt:                  event.altKey,
            meta:                 event.metaKey,
            originalEvent:        event,
            preventDefault:       eventInfo.preventDefault || eventInfo.defaultPrevented,
            userData:             tracker.userData
        };

        tracker.keyUpHandler( eventArgs );
    }

    if ( ( eventArgs && eventArgs.preventDefault ) || ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onKeyPress(tracker: MouseTracker, event: KeyboardEvent): void {
    //$.console.log( "keypress %s %s %s %s %s", event.keyCode, event.charCode, event.ctrlKey, event.shiftKey, event.altKey );

    let eventArgs: $.KeyMouseTrackerEvent | null = null;

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'keypress',
        pointerType: '',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.keyHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        eventArgs = {
            eventSource:          tracker,
            keyCode:              event.keyCode ? event.keyCode : event.charCode,
            ctrl:                 event.ctrlKey,
            shift:                event.shiftKey,
            alt:                  event.altKey,
            meta:                 event.metaKey,
            originalEvent:        event,
            preventDefault:       eventInfo.preventDefault || eventInfo.defaultPrevented,
            userData:             tracker.userData
        };

        tracker.keyHandler( eventArgs );
    }

    if ( ( eventArgs && eventArgs.preventDefault ) || ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onFocus(tracker: MouseTracker, event: FocusEvent): void {
    //$.console.log('focus  ' + (tracker.userData ? tracker.userData.toString() : ''));

    // focus doesn't bubble and is not cancelable, but we call
    //   preProcessEvent() so it's dispatched to preProcessEventHandler
    //   if necessary
    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'focus',
        pointerType: '',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.focusHandler && !eventInfo.preventGesture ) {
        tracker.focusHandler(
            {
                eventSource:          tracker,
                originalEvent:        event,
                userData:             tracker.userData
            }
        );
    }
}


/**
 * @private
 * @inner
 */
export function onBlur(tracker: MouseTracker, event: FocusEvent): void {
    //$.console.log('blur  ' + (tracker.userData ? tracker.userData.toString() : ''));

    // blur doesn't bubble and is not cancelable, but we call
    //   preProcessEvent() so it's dispatched to preProcessEventHandler
    //   if necessary
    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'blur',
        pointerType: '',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.blurHandler && !eventInfo.preventGesture ) {
        tracker.blurHandler(
            {
                eventSource:          tracker,
                originalEvent:        event,
                userData:             tracker.userData
            }
        );
    }
}


/**
 * @private
 * @inner
 */
export function onContextMenu(tracker: MouseTracker, event: MouseEvent): void {
    //$.console.log('contextmenu ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    let eventArgs: $.ContextMenuMouseTrackerEvent | null = null;

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'contextmenu',
        pointerType: 'mouse',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    // ContextMenu
    if ( tracker.contextMenuHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        eventArgs = {
            eventSource:          tracker,
            position:             getPointRelativeToAbsolute( getMouseAbsolute( event ), tracker.element ),
            originalEvent:        eventInfo.originalEvent,
            preventDefault:       eventInfo.preventDefault || eventInfo.defaultPrevented,
            userData:             tracker.userData
        };

        tracker.contextMenuHandler( eventArgs as $.ContextMenuMouseTrackerEvent );
    }

    if ( ( eventArgs && eventArgs.preventDefault ) || ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * Handler for 'wheel' events
 *
 * @private
 * @inner
 */
export function onWheel(tracker: MouseTracker, event: WheelEvent): void {
    handleWheelEvent( tracker, event, event );
}


/**
 * Handler for 'mousewheel', 'DOMMouseScroll', and 'MozMousePixelScroll' events
 *
 * @private
 * @inner
 */
export function onMouseWheel(tracker: MouseTracker, event: LegacyWheelEvent): void {
    // Simulate a 'wheel' event
    const simulatedEvent = <$.SimulatedWheelEvent>{
        target:     event.target || event.srcElement,
        type:       "wheel",
        shiftKey:   event.shiftKey || false,
        clientX:    event.clientX,
        clientY:    event.clientY,
        pageX:      event.pageX ? event.pageX : event.clientX,
        pageY:      event.pageY ? event.pageY : event.clientY,
        deltaMode:  event.type === "MozMousePixelScroll" ? 0 : 1, // 0=pixel, 1=line, 2=page
        deltaX:     0,
        deltaZ:     0
    };

    // Calculate deltaY
    if ( $.MouseTracker.wheelEventName === "mousewheel" ) {
        simulatedEvent.deltaY = -event.wheelDelta / ( $.DEFAULT_SETTINGS.pixelsPerWheelLine as number );
    } else {
        simulatedEvent.deltaY = event.detail;
    }

    handleWheelEvent( tracker, simulatedEvent, event );
}


/**
 * Handles 'wheel' events.
 * The event may be simulated by the legacy mouse wheel event handler (onMouseWheel()).
 *
 * @private
 * @inner
 */
export function handleWheelEvent(tracker: MouseTracker, event: WheelEvent | $.SimulatedWheelEvent, originalEvent: Event): void {
    let eventArgs: $.ScrollMouseTrackerEvent | null = null;

    // The nDelta variable is gated to provide smooth z-index scrolling
    //   since the mouse wheel allows for substantial deltas meant for rapid
    //   y-index scrolling.
    // event.deltaMode: 0=pixel, 1=line, 2=page
    // TODO: Deltas in pixel mode should be accumulated then a scroll value computed after $.DEFAULT_SETTINGS.pixelsPerWheelLine threshold reached
    const nDelta = event.deltaY ? (event.deltaY < 0 ? 1 : -1) : 0;

    const eventInfo = <EventInfo>{
        originalEvent: event as AnyDomEvent,
        eventType: 'wheel',
        pointerType: 'mouse',
        isEmulated: event !== originalEvent
    };
    preProcessEvent( tracker, eventInfo );

    if ( tracker.scrollHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        eventArgs = {
            eventSource:          tracker,
            pointerType:          'mouse',
            position:             getMouseRelative( event, tracker.element ),
            scroll:               nDelta,
            shift:                event.shiftKey,
            isTouchEvent:         false,
            // The DOM event, also for a simulated one (the published type says otherwise).
            originalEvent:        originalEvent as WheelEvent,
            preventDefault:       eventInfo.preventDefault || eventInfo.defaultPrevented,
            userData:             tracker.userData
        };


        tracker.scrollHandler( eventArgs );
    }

    handlePropagation( eventInfo, originalEvent );

    if ( ( eventArgs && eventArgs.preventDefault ) || ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) ) {
            dom.cancelEvent( originalEvent );
    }
}


/**
 * TODO Never actually seen this event fired, and documentation is tough to find
 * @private
 * @inner
 */
export function onLoseCapture(tracker: MouseTracker, event: Event): void {
    //$.console.log('losecapture ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const gPoint = <GesturePoint><unknown>{
        id: $.MouseTracker.mousePointerId,
        type: 'mouse'
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'lostpointercapture',
        pointerType: 'mouse',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( event.target === tracker.element ) {
        updatePointerCaptured( tracker, gPoint, false );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onTouchStart(tracker: MouseTracker, event: TouchEvent): void {
    const touchCount = event.changedTouches.length;
    const pointsList = tracker.getActivePointersListByType( 'touch' );

    const time = $.now();

    //$.console.log('touchstart ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    if ( pointsList.getLength() > event.touches.length - touchCount ) {
        $.console.warn('Tracked touch contact count doesn\'t match event.touches.length');
    }

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerdown',
        pointerType: 'touch',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    for ( let i = 0; i < touchCount; i++ ) {
        const gPoint = <GesturePoint>{
            id: event.changedTouches[ i ].identifier,
            type: 'touch',
            // Simulate isPrimary
            isPrimary: pointsList.getLength() === 0,
            currentPos: getMouseAbsolute( event.changedTouches[ i ] ),
            currentTime: time
        };

        // simulate touchenter on our tracked element
        updatePointerEnter( tracker, eventInfo, gPoint );

        updatePointerDown( tracker, eventInfo, gPoint, 0 );

        updatePointerCaptured( tracker, gPoint, true );
    }

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onTouchEnd(tracker: MouseTracker, event: TouchEvent): void {
    const touchCount = event.changedTouches.length;
    const time = $.now();

    //$.console.log('touchend ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerup',
        pointerType: 'touch',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    for ( let i = 0; i < touchCount; i++ ) {
        const gPoint = <GesturePoint>{
            id: event.changedTouches[ i ].identifier,
            type: 'touch',
            currentPos: getMouseAbsolute( event.changedTouches[ i ] ),
            currentTime: time
        };

        updatePointerUp( tracker, eventInfo, gPoint, 0 );

        updatePointerCaptured( tracker, gPoint, false );

        // simulate touchleave on our tracked element
        updatePointerLeave( tracker, eventInfo, gPoint );
    }

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onTouchMove(tracker: MouseTracker, event: TouchEvent): void {
    const touchCount = event.changedTouches.length;
    const time = $.now();

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointermove',
        pointerType: 'touch',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    for ( let i = 0; i < touchCount; i++ ) {
        const gPoint = <GesturePoint>{
            id: event.changedTouches[ i ].identifier,
            type: 'touch',
            currentPos: getMouseAbsolute( event.changedTouches[ i ] ),
            currentTime: time
        };

        updatePointerMove( tracker, eventInfo, gPoint );
    }

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * Blocks the browser's native two-finger page scroll in cooperative gesture mode. Bound as a
 * non-passive listener (called in startTracking) because preventDefault()
 * reliably stops native two-finger scroll on iOS Safari, which seems to ignore mid-gesture
 * touch-action changes. Single-finger touches are left alone so the page can still scroll.
 * @private
 * @inner
 */
export function onCooperativeTouchMove(tracker: MouseTracker, event: TouchEvent): void {
    if ( event.touches && event.touches.length >= 2 ) {
        event.preventDefault();
    }
}


/**
 * @private
 * @inner
 */
export function onTouchCancel(tracker: MouseTracker, event: TouchEvent): void {
    const touchCount = event.changedTouches.length;
    //$.console.log('touchcancel ' + (tracker.userData ? tracker.userData.toString() : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointercancel',
        pointerType: 'touch',
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    for ( let i = 0; i < touchCount; i++ ) {
        const gPoint = <GesturePoint>{
            id: event.changedTouches[ i ].identifier,
            type: 'touch'
        };

        //TODO need to only do this if our element is target?
        updatePointerCancel( tracker, eventInfo, gPoint );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onGestureStart(tracker: MouseTracker, event: Event): boolean {
    if ( !dom.eventIsCanceled( event ) ) {
        event.preventDefault();
    }
    return false;
}


/**
 * @private
 * @inner
 */
export function onGestureChange(tracker: MouseTracker, event: Event): boolean {
    if ( !dom.eventIsCanceled( event ) ) {
        event.preventDefault();
    }
    return false;
}


/**
 * @private
 * @inner
 */
export function onGotPointerCapture(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('gotpointercapture ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'gotpointercapture',
        pointerType: getPointerType( event ),
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( event.target === tracker.element ) {
        //$.console.log('gotpointercapture ' + (tracker.userData ? tracker.userData.toString() : ''));
        updatePointerCaptured( tracker, <GesturePoint>{
            id: event.pointerId,
            type: getPointerType( event )
        }, true );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onLostPointerCapture(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('lostpointercapture ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'lostpointercapture',
        pointerType: getPointerType( event ),
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    if ( event.target === tracker.element ) {
        //$.console.log('lostpointercapture ' + (tracker.userData ? tracker.userData.toString() : ''));
        updatePointerCaptured( tracker, <GesturePoint>{
            id: event.pointerId,
            type: getPointerType( event )
        }, false );
    }

    handlePropagation( eventInfo, event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerEnter(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointerenter ' + (tracker.userData ? tracker.userData.toString() : ''));

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    // pointerenter doesn't bubble and is not cancelable, but we call
    //   preProcessEvent() so it's dispatched to preProcessEventHandler
    //   if necessary
    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerenter',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerEnter( tracker, eventInfo, gPoint );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerLeave(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointerleave ' + (tracker.userData ? tracker.userData.toString() : ''));

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    // pointerleave doesn't bubble and is not cancelable, but we call
    //   preProcessEvent() so it's dispatched to preProcessEventHandler
    //   if necessary
    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerleave',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerLeave( tracker, eventInfo, gPoint );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerOver(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointerover ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerover',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerOver( tracker, eventInfo, gPoint );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerOut(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointerout ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerout',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerOut( tracker, eventInfo, gPoint );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerDown(tracker: MouseTracker, event: PointerEvent): void {
    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    // Most browsers implicitly capture touch pointer events
    // Note no IE versions (unsupported) have element.hasPointerCapture() so
    //    no implicit pointer capture possible
    // var implicitlyCaptured = ($.MouseTracker.havePointerEvents &&
    //                         event.target.hasPointerCapture &&
    //                         $.Browser.vendor !== $.BROWSERS.IE) ?
    //                         event.target.hasPointerCapture(event.pointerId) : false;
    const implicitlyCaptured = $.MouseTracker.havePointerEvents &&
                            gPoint.type === 'touch';

    //$.console.log('pointerdown ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerdown',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerDown( tracker, eventInfo, gPoint, event.button );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );

    if ( eventInfo.shouldCapture ) {
        if ( implicitlyCaptured ) {
            updatePointerCaptured( tracker, gPoint, true );
        } else {
            capturePointer( tracker, gPoint );
        }
    }
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerUp(tracker: MouseTracker, event: PointerEvent): void {
    handlePointerUp( tracker, event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * This handler is attached to the window object (on the capture phase) to emulate mouse capture.
 * onPointerUp is still attached to the tracked element, so stop propagation to avoid processing twice.
 *
 * @private
 * @inner
 */
export function onPointerUpCaptured(tracker: MouseTracker, event: PointerEvent): void {
    const pointsList = tracker.getActivePointersListByType( getPointerType( event ) );
    if ( pointsList.getById( event.pointerId ) ) {
        handlePointerUp( tracker, event );
    }
    dom.stopEvent( event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function handlePointerUp(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointerup ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointerup',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerUp( tracker, eventInfo, gPoint, event.button );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );

    // Per spec, pointerup events are supposed to release capture. Not all browser
    //   versions have adhered to the spec, and there's no harm in releasing
    //   explicitly. Always call releasePointer: with emulated capture it removes
    //   the document listeners; only clearing the flag left them swallowing moves.
    if ( eventInfo.shouldReleaseCapture ) {
        releasePointer( tracker, gPoint );
    }
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function onPointerMove(tracker: MouseTracker, event: PointerEvent): void {
    handlePointerMove( tracker, event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * This handler is attached to the window object (on the capture phase) to emulate mouse capture.
 * onPointerMove is still attached to the tracked element, so stop propagation to avoid processing twice.
 *
 * @private
 * @inner
 */
export function onPointerMoveCaptured(tracker: MouseTracker, event: PointerEvent): void {
    const pointsList = tracker.getActivePointersListByType( getPointerType( event ) );
    if ( pointsList.getById( event.pointerId ) ) {
        handlePointerMove( tracker, event );
    }
    dom.stopEvent( event );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 *
 * @private
 * @inner
 */
export function handlePointerMove(tracker: MouseTracker, event: PointerEvent): void {
    // Pointer changed coordinates, button state, pressure, tilt, or contact geometry (e.g. width and height)

    const gPoint = <GesturePoint>{
        id: getPointerId( event ),
        type: getPointerType( event ),
        isPrimary: getIsPrimary( event ),
        currentPos: getMouseAbsolute( event ),
        currentTime: $.now()
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointermove',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    updatePointerMove( tracker, eventInfo, gPoint );

    if ( eventInfo.preventDefault && !eventInfo.defaultPrevented ) {
        dom.cancelEvent( event );
    }

    handlePropagation( eventInfo, event );
}


/**
 * @private
 * @inner
 */
export function onPointerCancel(tracker: MouseTracker, event: PointerEvent): void {
    //$.console.log('pointercancel ' + (tracker.userData ? tracker.userData.toString() : '') + ' ' + (event.target === tracker.element ? 'tracker.element' : ''));

    const gPoint = <GesturePoint>{
        id: event.pointerId,
        type: getPointerType( event )
    };

    const eventInfo = <EventInfo>{
        originalEvent: event,
        eventType: 'pointercancel',
        pointerType: gPoint.type,
        isEmulated: false
    };
    preProcessEvent( tracker, eventInfo );

    //TODO need to only do this if our element is target?
    updatePointerCancel( tracker, eventInfo, gPoint );

    handlePropagation( eventInfo, event );
}


/**
 * @function
 * @private
 * @inner
 */
export function getEventProcessDefaults(tracker: MouseTracker, eventInfo: EventInfo): void {
    eventInfo.stopPropagation = false;
    eventInfo.stopImmediatePropagation = false;

    switch ( eventInfo.eventType ) {
        case 'pointermove':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = false;
            eventInfo.preventGesture = !tracker.hasGestureHandlers;
            break;
        case 'pointerover':
        case 'pointerout':
        case 'contextmenu':
        case 'keydown':
        case 'keyup':
        case 'keypress':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = false; // onContextMenu(), onKeyDown(), onKeyUp(), onKeyPress() may set true
            eventInfo.preventGesture = false;
            break;
        case 'pointerdown':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = false; // updatePointerDown() may set true (tracker.hasGestureHandlers)
            eventInfo.preventGesture = !tracker.hasGestureHandlers;
            break;
        case 'pointerup':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = false;
            eventInfo.preventGesture = !tracker.hasGestureHandlers;
            break;
        case 'wheel':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = false; // handleWheelEvent() may set true
            eventInfo.preventGesture = !tracker.hasScrollHandler;
            break;
        case 'gotpointercapture':
        case 'lostpointercapture':
        case 'pointercancel':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = false;
            eventInfo.preventDefault = false;
            eventInfo.preventGesture = false;
            break;
        case 'click':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = !!tracker.clickHandler;
            eventInfo.preventGesture = false;
            break;
        case 'dblclick':
            eventInfo.isStoppable = true;
            eventInfo.isCancelable = true;
            eventInfo.preventDefault = !!tracker.dblClickHandler;
            eventInfo.preventGesture = false;
            break;
        case 'focus':
        case 'blur':
        case 'pointerenter':
        case 'pointerleave':
        default:
            eventInfo.isStoppable = false;
            eventInfo.isCancelable = false;
            eventInfo.preventDefault = false;
            eventInfo.preventGesture = false;
            break;
    }
}


/**
 * Sets up for and calls preProcessEventHandler. Call with the following parameters -
 * this function will fill in the rest of the preProcessEventHandler event object
 * properties
 *
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 * @param {Object} eventInfo.originalEvent
 * @param {String} eventInfo.eventType
 * @param {String} eventInfo.pointerType
 * @param {Boolean} eventInfo.isEmulated
 */
export function preProcessEvent(tracker: MouseTracker, eventInfo: EventInfo): void {
    eventInfo.eventSource = tracker;
    eventInfo.eventPhase = eventInfo.originalEvent ?
                    ((typeof eventInfo.originalEvent.eventPhase !== 'undefined') ?
                                        eventInfo.originalEvent.eventPhase as $.EventPhase : 0) : 0;
    eventInfo.defaultPrevented = dom.eventIsCanceled( eventInfo.originalEvent );
    eventInfo.shouldCapture = false;
    eventInfo.shouldReleaseCapture = false;
    eventInfo.userData = tracker.userData;

    getEventProcessDefaults( tracker, eventInfo );

    if ( tracker.preProcessEventHandler ) {
        tracker.preProcessEventHandler( eventInfo );
    }
}
