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

// Pointer state tracking for MouseTracker (src/mousetracker.ts): the private
// state of each tracker, the gesture points it tracks, pointer capture, and the
// conversions from DOM events to gesture points and positions. Imported by the
// facade, never listed in src/index.ts.

import $ from "../openseadragon.js";
import type { GesturePoint, GesturePointList, MouseTracker } from "../mousetracker";

/**
 * Any DOM event a tracker handles, as the shared code reads it: each reads only
 * the fields its event has (or checks for them).
 */
export type AnyDomEvent = PointerEvent & TouchEvent & KeyboardEvent & WheelEvent & FocusEvent;

/** The processing info of a DOM event (MouseTracker.EventProcessInfo). */
export type EventInfo = Omit<$.PreProcessMouseTrackerEvent, "originalEvent"> & { originalEvent: AnyDomEvent };

/** A DOM listener bound to one tracker. */
export type Listener = (event: Event) => void;

/** The private state of a tracker, kept out of the instance. */
export interface TrackerState {
    /** The DOM listeners, by event name (plus the captured and cooperative ones). */
    listeners: Record<string, Listener>;
    /** Are we currently tracking pointer events for this element. */
    tracking: boolean;
    /**
     * Active pointers lists, one for each pointer device type, added each time a
     * pointer of a new device type is tracked (see getActivePointersListByType()).
     * Active pointers are any pointer being tracked for this element which are in the hit-test area
     * of the element (for hover-capable devices) and/or have contact or a button press initiated in the element.
     */
    activePointersLists: GesturePointList[];
    // Tracking for double-click gesture
    lastClickPos: $.Point | null;
    dblClickTimeOut: ReturnType<typeof setTimeout> | null;
    // Tracking for pinch gesture
    pinchGPoints: GesturePoint[];
    lastPinchDist: number;
    currentPinchDist: number;
    lastPinchCenter: $.Point | null;
    currentPinchCenter: $.Point | null;
    // Tracking for drag
    sentDragEvent: boolean;
}

/** Dictionary from a tracker's hash to its private state. */
export const THIS: Record<string, TrackerState> = {};

/** The document and window listeners that emulate pointer capture. */
interface CaptureEventParams {
    upName: string;
    upHandler: Listener;
    moveName: string;
    moveHandler: Listener;
}

interface TrackedPoint {
    guid: string;
    gPoint: GesturePoint;
    lastPos: $.Point;
}

/**
 * The DOM helpers of the namespace (src/util/) as these modules use them: their
 * published declarations take OpenSeadragon events and elements, not DOM
 * events and other event targets.
 */
export const dom = $ as unknown as {
    addEvent( target: EventTarget, eventName: string, handler: Listener, options?: boolean | AddEventListenerOptions ): void;
    removeEvent( target: EventTarget, eventName: string, handler: Listener, options?: boolean | EventListenerOptions ): void;
    cancelEvent( event: Event ): void;
    stopEvent( event: Event ): void;
    eventIsCanceled( event: object ): boolean;
    getMousePosition( event: object ): $.Point;
};

// https://github.com/openseadragon/openseadragon/pull/790
/**
 * True if inside an iframe, otherwise false.
 * @member {Boolean} isInIframe
 * @private
 * @inner
 */
const isInIframe = (function() {
    try {
        return window.self !== window.top;
    } catch (e) {
        return true;
    }
})();

// https://github.com/openseadragon/openseadragon/pull/790
/**
 * @function
 * @private
 * @inner
 * @returns {Boolean} True if the target supports DOM Level 2 event subscription methods, otherwise false.
 */
function canAccessEvents( target: Window | null ): boolean {
    try {
        return !!target && !!target.addEventListener && !!target.removeEventListener;
    } catch (e) {
        return false;
    }
}

/**
 * Provides continuous computation of velocity (speed and direction) of active pointers.
 * This is a singleton, used by all MouseTracker instances, as it is unlikely there will ever be more than
 * two active gesture pointers at a time.
 *
 * @private
 * @member gesturePointVelocityTracker
 * @memberof OpenSeadragon.MouseTracker
 */
export const gesturePointVelocityTracker = (function () {
    const trackerPoints: TrackedPoint[] = [];
    let intervalId = 0;
    let lastTime = 0;

    // Generates a unique identifier for a tracked gesture point
    const _generateGuid = function ( tracker: MouseTracker, gPoint: GesturePoint ): string {
        return tracker.hash.toString() + gPoint.type + gPoint.id.toString();
    };

    // Interval timer callback. Computes velocity for all tracked gesture points.
    const _doTracking = function () {
        const len = trackerPoints.length;
        const now = $.now();
        let distance;
        let speed;

        const elapsedTime = now - lastTime;
        lastTime = now;

        for ( let i = 0; i < len; i++ ) {
            const trackPoint = trackerPoints[ i ];
            const gPoint = trackPoint.gPoint;
            // Math.atan2 gives us just what we need for a velocity vector, as we can simply
            //   use cos()/sin() to extract the x/y velocity components.
            gPoint.direction = Math.atan2( gPoint.currentPos.y - trackPoint.lastPos.y, gPoint.currentPos.x - trackPoint.lastPos.x );
            // speed = distance / elapsed time
            distance = trackPoint.lastPos.distanceTo( gPoint.currentPos );
            trackPoint.lastPos = gPoint.currentPos;
            speed = 1000 * distance / ( elapsedTime + 1 );
            // Simple biased average, favors the most recent speed computation. Smooths out erratic gestures a bit.
            gPoint.speed = 0.75 * speed + 0.25 * gPoint.speed;
        }
    };

    // Public. Add a gesture point to be tracked
    const addPoint = function ( tracker: MouseTracker, gPoint: GesturePoint ): void {
        const guid = _generateGuid( tracker, gPoint );

        trackerPoints.push(
            {
                guid: guid,
                gPoint: gPoint,
                lastPos: gPoint.currentPos
            } );

        // Only fire up the interval timer when there's gesture pointers to track
        if ( trackerPoints.length === 1 ) {
            lastTime = $.now();
            intervalId = window.setInterval( _doTracking, 50 );
        }
    };

    // Public. Stop tracking a gesture point
    const removePoint = function ( tracker: MouseTracker, gPoint: GesturePoint ): void {
        const guid = _generateGuid( tracker, gPoint );
        let len = trackerPoints.length;

        for ( let i = 0; i < len; i++ ) {
            if ( trackerPoints[ i ].guid === guid ) {
                trackerPoints.splice( i, 1 );
                // Only run the interval timer if theres gesture pointers to track
                len--;
                if ( len === 0 ) {
                    window.clearInterval( intervalId );
                }
                break;
            }
        }
    };

    return {
        addPoint:    addPoint,
        removePoint: removePoint
    };
} )();


/**
 * Removes all tracked pointers.
 * @private
 * @inner
 */
export function clearTrackedPointers(tracker: MouseTracker): void {
    const delegate = THIS[ tracker.hash ];
    const pointerListCount = delegate.activePointersLists.length;

    for ( let i = 0; i < pointerListCount; i++ ) {
        const pointsList = delegate.activePointersLists[ i ];

        if ( pointsList.getLength() > 0 ) {
            // Make an array containing references to the gPoints in the pointer list
            //   (because calls to stopTrackingPointer() are going to modify the pointer list)
            const gPointsToRemove: GesturePoint[] = [];
            const gPoints = pointsList.asArray();
            for ( let j = 0; j < gPoints.length; j++ ) {
                gPointsToRemove.push( gPoints[ j ] );
            }

            // Release and remove all gPoints from the pointer list
            for ( let j = 0; j < gPointsToRemove.length; j++ ) {
                stopTrackingPointer( tracker, pointsList, gPointsToRemove[ j ] );
            }
        }
    }

    for ( let i = 0; i < pointerListCount; i++ ) {
        delegate.activePointersLists.pop();
    }

    delegate.sentDragEvent = false;
}


/**
 * Starts tracking pointer events on the tracked element.
 * @private
 * @inner
 */
export function startTracking(tracker: MouseTracker): void {
    const delegate = THIS[ tracker.hash ];

    if ( !delegate.tracking ) {
        for ( let i = 0; i < $.MouseTracker.subscribeEvents.length; i++ ) {
            const event = $.MouseTracker.subscribeEvents[ i ];
            dom.addEvent(
                tracker.element,
                event,
                delegate.listeners[ event ],
                event === $.MouseTracker.wheelEventName ? { passive: false, capture: false } : false
            );
        }

        // In cooperative mode, also listen for touchmove non-passively so we can block the
        // native two-finger page scroll that pointer events / touch-action can't reliably stop
        // on iOS. (Single-finger touches are left alone so the page can still scroll.)
        if ( tracker.cooperativeGestureHandling ) {
            dom.addEvent( tracker.element, 'touchmove', delegate.listeners.cooperativeTouchMove, { passive: false, capture: false } );
        }

        clearTrackedPointers( tracker );

        delegate.tracking = true;
    }
}


/**
 * Stops tracking pointer events on the tracked element.
 * @private
 * @inner
 */
export function stopTracking(tracker: MouseTracker): void {
    const delegate = THIS[ tracker.hash ];

    if ( delegate.tracking ) {
        for ( let i = 0; i < $.MouseTracker.subscribeEvents.length; i++ ) {
            const event = $.MouseTracker.subscribeEvents[ i ];
            dom.removeEvent(
                tracker.element,
                event,
                delegate.listeners[ event ],
                false
            );
        }

        if ( tracker.cooperativeGestureHandling ) {
            dom.removeEvent( tracker.element, 'touchmove', delegate.listeners.cooperativeTouchMove, false );
        }

        clearTrackedPointers( tracker );

        delegate.tracking = false;
    }
}


/**
 * @private
 * @inner
 */
export function getCaptureEventParams(tracker: MouseTracker, pointerType: string): CaptureEventParams {
    const delegate = THIS[ tracker.hash ];

    if ( pointerType === 'pointerevent' ) {
        return {
            upName: 'pointerup',
            upHandler: delegate.listeners.pointerupcaptured,
            moveName: 'pointermove',
            moveHandler: delegate.listeners.pointermovecaptured
        };
    } else if ( pointerType === 'mouse' ) {
        return {
            upName: 'pointerup',
            upHandler: delegate.listeners.pointerupcaptured,
            moveName: 'pointermove',
            moveHandler: delegate.listeners.pointermovecaptured
        };
    } else if ( pointerType === 'touch' ) {
        return {
            upName: 'touchend',
            upHandler: delegate.listeners.touchendcaptured,
            moveName: 'touchmove',
            moveHandler: delegate.listeners.touchmovecaptured
        };
    } else {
        throw new Error( "MouseTracker.getCaptureEventParams: Unknown pointer type." );
    }
}


/**
 * Begin capturing pointer events to the tracked element.
 * @private
 * @inner
 */
export function capturePointer(tracker: MouseTracker, gPoint: GesturePoint): void {
    if ( $.MouseTracker.havePointerCapture ) {
        if ( $.MouseTracker.havePointerEvents ) {
            // Can throw NotFoundError (InvalidPointerId Firefox < 82)
            //   (should never happen so we'll log a warning)
            try {
                tracker.element.setPointerCapture( gPoint.id );
                //$.console.log('element.setPointerCapture() called');
            } catch ( e ) {
                $.console.warn('setPointerCapture() called on invalid pointer ID');
                return;
            }
        } else {
            ( tracker.element as Element & { setCapture( retarget: boolean ): void } ).setCapture( true );
            //$.console.log('element.setCapture() called');
        }
    } else {
        // Emulate mouse capture by hanging listeners on the document object.
        //    (Note we listen on the capture phase so the captured handlers will get called first)
        //$.console.log('Emulated mouse capture set');
        const eventParams = getCaptureEventParams( tracker, $.MouseTracker.havePointerEvents ? 'pointerevent' : gPoint.type );
        // https://github.com/openseadragon/openseadragon/pull/790
        if (isInIframe && canAccessEvents(window.top)) {
            dom.addEvent(
                window.top as Window,
                eventParams.upName,
                eventParams.upHandler,
                true
            );
        }
        dom.addEvent(
            $.MouseTracker.captureElement,
            eventParams.upName,
            eventParams.upHandler,
            true
        );
        dom.addEvent(
            $.MouseTracker.captureElement,
            eventParams.moveName,
            eventParams.moveHandler,
            true
        );
    }

    updatePointerCaptured( tracker, gPoint, true );
}


/**
 * Stop capturing pointer events to the tracked element.
 * @private
 * @inner
 */
export function releasePointer(tracker: MouseTracker, gPoint: GesturePoint): void {
    if ( $.MouseTracker.havePointerCapture ) {
        if ( $.MouseTracker.havePointerEvents ) {
            const pointsList = tracker.getActivePointersListByType( gPoint.type );
            const cachedGPoint = pointsList.getById( gPoint.id );
            if ( !cachedGPoint || !cachedGPoint.captured ) {
                return;
            }
            // Can throw NotFoundError (InvalidPointerId Firefox < 82)
            //   (should never happen, but it does on Firefox 79 touch so we won't log a warning)
            try {
                tracker.element.releasePointerCapture( gPoint.id );
                //$.console.log('element.releasePointerCapture() called');
            } catch ( e ) {
                //$.console.warn('releasePointerCapture() called on invalid pointer ID');
            }
        } else {
            ( tracker.element as Element & { releaseCapture(): void } ).releaseCapture();
            //$.console.log('element.releaseCapture() called');
        }
    } else {
        // Emulate mouse capture by hanging listeners on the document object.
        //    (Note we listen on the capture phase so the captured handlers will get called first)
        //$.console.log('Emulated mouse capture release');
        const eventParams = getCaptureEventParams( tracker, $.MouseTracker.havePointerEvents ? 'pointerevent' : gPoint.type );
        // https://github.com/openseadragon/openseadragon/pull/790
        if (isInIframe && canAccessEvents(window.top)) {
            dom.removeEvent(
                window.top as Window,
                eventParams.upName,
                eventParams.upHandler,
                true
            );
        }
        dom.removeEvent(
            $.MouseTracker.captureElement,
            eventParams.moveName,
            eventParams.moveHandler,
            true
        );
        dom.removeEvent(
            $.MouseTracker.captureElement,
            eventParams.upName,
            eventParams.upHandler,
            true
        );
    }

    updatePointerCaptured( tracker, gPoint, false );
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 * @private
 * @inner
 */
export function getPointerId(event: PointerEvent): number {
    return ( $.MouseTracker.havePointerEvents ) ? event.pointerId : $.MouseTracker.mousePointerId as unknown as number;
}


/**
 * Gets a W3C Pointer Events model compatible pointer type string from a DOM pointer event.
 *
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 * @private
 * @inner
 */
export function getPointerType(event: PointerEvent): string {
    return $.MouseTracker.havePointerEvents && event.pointerType ? event.pointerType : 'mouse';
}


/**
 * Note: Called for both pointer events and legacy mouse events
 *         ($.MouseTracker.havePointerEvents determines which)
 * @private
 * @inner
 */
export function getIsPrimary(event: PointerEvent): boolean {
    return ( $.MouseTracker.havePointerEvents ) ? event.isPrimary : true;
}


/**
 * @private
 * @inner
 */
export function getMouseAbsolute(event: object): $.Point {
    return dom.getMousePosition( event );
}


/**
 * @private
 * @inner
 */
export function getMouseRelative(event: object, element: Element): $.Point {
    return getPointRelativeToAbsolute( getMouseAbsolute( event ), element );
}


/**
 * @private
 * @inner
 */
export function getPointRelativeToAbsolute(point: $.Point, element: Element): $.Point {
    const offset = $.getElementOffset( element );
    return point.minus( offset );
}


/**
 * @private
 * @inner
 */
export function getCenterPoint(point1: $.Point, point2: $.Point): $.Point {
    return new $.Point( ( point1.x + point2.x ) / 2, ( point1.y + point2.y ) / 2 );
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker.GesturePointList} pointsList
 *     The GesturePointList to track the pointer in.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point to track.
 * @returns {Number} Number of gesture points in pointsList.
 */
export function startTrackingPointer(pointsList: GesturePointList, gPoint: GesturePoint): number {
    //$.console.log('startTrackingPointer *** ' + pointsList.type + ' ' + gPoint.id.toString());
    gPoint.speed = 0;
    gPoint.direction = 0;
    gPoint.contactPos = gPoint.currentPos;
    gPoint.contactTime = gPoint.currentTime;
    gPoint.lastPos = gPoint.currentPos;
    gPoint.lastTime = gPoint.currentTime;

    return pointsList.add( gPoint );
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.GesturePointList} pointsList
 *     The GesturePointList to stop tracking the pointer on.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point to stop tracking.
 * @returns {Number} Number of gesture points in pointsList.
 */
export function stopTrackingPointer(tracker: MouseTracker, pointsList: GesturePointList, gPoint: GesturePoint): number {
    //$.console.log('stopTrackingPointer *** ' + pointsList.type + ' ' + gPoint.id.toString());
    let listLength: number;
    const trackedGPoint = pointsList.getById( gPoint.id );

    if ( trackedGPoint ) {
        if ( trackedGPoint.captured ) {
            // In cooperative mode the browser legitimately cancels pointers the viewer has
            // captured (it shares the touch stream to scroll the page), so reaching here is
            // expected and not worth warning about, but we still release to keep state clean.
            if ( !tracker.cooperativeGestureHandling ) {
                $.console.warn('stopTrackingPointer() called on captured pointer');
            }
            releasePointer( tracker, trackedGPoint );
        }

        // If child element relinquishes capture to a parent we may get here
        //   from a pointerleave event while a pointerup event will never be received.
        //   In that case, we'll clean up the contact count
        pointsList.removeContact();

        listLength = pointsList.removeById( gPoint.id );
    } else {
        listLength = pointsList.getLength();
    }

    return listLength;
}


/**
 * Sets or resets the captured property on the tracked pointer matching the passed gPoint's id/type
 *
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {Object} gPoint
 *     An object with id and type properties describing the pointer to update.
 * @param {Boolean} isCaptured
 *      Value to set the captured property to.
 */
export function updatePointerCaptured(tracker: MouseTracker, gPoint: GesturePoint, isCaptured: boolean): void {
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        if ( isCaptured && !updateGPoint.captured ) {
            updateGPoint.captured = true;
            pointsList.captureCount++;
        } else if ( !isCaptured && updateGPoint.captured ) {
            updateGPoint.captured = false;
            pointsList.captureCount--;
            if ( pointsList.captureCount < 0 ) {
                pointsList.captureCount = 0;
                $.console.warn('updatePointerCaptured() - pointsList.captureCount went negative');
            }
        }
    } else if ( !tracker.cooperativeGestureHandling ) {
        // Expected in cooperative mode: a capture/release event can arrive for a pointer the
        // browser already cancelled (and we stopped tracking) during the page-scroll handoff.
        $.console.warn('updatePointerCaptured() called on untracked pointer');
    }
}


/**
 * @function
 * @private
 * @inner
 */
export function uniqueHash(): string {
    let uniqueId = Date.now().toString(36) + Math.random().toString(36).substring(2);
    while (uniqueId in THIS) {
        // rehash when not unique
        uniqueId = Date.now().toString(36) + Math.random().toString(36).substring(2);
    }
    return uniqueId;
}
