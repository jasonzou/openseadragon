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

// Gesture recognition for MouseTracker (src/mousetracker.ts): turns the state
// changes of tracked pointers (enter, leave, over, out, down, up, move, cancel)
// into the tracker's handler calls (press, release, click, double click, drag,
// pinch, stop, ...). Imported by the facade, never listed in src/index.ts.

import $ from "../openseadragon.js";
import type { GesturePoint, MouseTracker } from "../mousetracker";
import {
    THIS, type EventInfo, getCenterPoint, getMouseRelative, getPointRelativeToAbsolute,
    capturePointer, startTrackingPointer, stopTrackingPointer
} from "./state";

/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point associated with the event.
 */
export function updatePointerEnter(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        // Already tracking the pointer...update it
        updateGPoint.insideElement = true;
        updateGPoint.lastPos = updateGPoint.currentPos;
        updateGPoint.lastTime = updateGPoint.currentTime;
        updateGPoint.currentPos = gPoint.currentPos;
        updateGPoint.currentTime = gPoint.currentTime;

        gPoint = updateGPoint;
    } else {
        // Initialize for tracking and add to the tracking list
        gPoint.captured = false; // Handled by updatePointerCaptured()
        gPoint.insideElementPressed = false;
        gPoint.insideElement = true;
        startTrackingPointer( pointsList, gPoint );
    }

    // Enter (doesn't bubble and not cancelable)
    if ( tracker.enterHandler ) {
        tracker.enterHandler(
            {
                eventSource:          tracker,
                pointerType:          gPoint.type as $.PointerType,
                position:             getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
                buttons:              pointsList.buttons,
                pointers:             tracker.getActivePointerCount(),
                insideElementPressed: gPoint.insideElementPressed,
                buttonDownAny:        pointsList.buttons !== 0,
                isTouchEvent:         gPoint.type === 'touch',
                originalEvent:        eventInfo.originalEvent,
                userData:             tracker.userData
            }
        );
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point associated with the event.
 */
export function updatePointerLeave(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const pointsList = tracker.getActivePointersListByType(gPoint.type);
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        // Already tracking the pointer. If captured then update it, else stop tracking it
        if ( updateGPoint.captured ) {
            updateGPoint.insideElement = false;
            updateGPoint.lastPos = updateGPoint.currentPos;
            updateGPoint.lastTime = updateGPoint.currentTime;
            updateGPoint.currentPos = gPoint.currentPos;
            updateGPoint.currentTime = gPoint.currentTime;
        } else {
            stopTrackingPointer( tracker, pointsList, updateGPoint );
        }

        gPoint = updateGPoint;
    } else {
        gPoint.captured = false; // Handled by updatePointerCaptured()
        gPoint.insideElementPressed = false;
    }

    // Leave (doesn't bubble and not cancelable)
    //   Note: exitHandler is deprecated (v2.5.0), replaced by leaveHandler
    if ( tracker.leaveHandler || tracker.exitHandler ) {
        const dispatchEventObj = {
            eventSource:          tracker,
            pointerType:          gPoint.type as $.PointerType,
            // GitHub PR: https://github.com/openseadragon/openseadragon/pull/1754 (gPoint.currentPos && )
            position:             gPoint.currentPos && getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
            buttons:              pointsList.buttons,
            pointers:             tracker.getActivePointerCount(),
            insideElementPressed: gPoint.insideElementPressed,
            buttonDownAny:        pointsList.buttons !== 0,
            isTouchEvent:         gPoint.type === 'touch',
            originalEvent:        eventInfo.originalEvent,
            userData:             tracker.userData
        };

        if ( tracker.leaveHandler ) {
            tracker.leaveHandler( dispatchEventObj );
        }
        // Deprecated
        if ( tracker.exitHandler ) {
            tracker.exitHandler( dispatchEventObj );
        }
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point associated with the event.
 */
export function updatePointerOver(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        gPoint = updateGPoint;
    } else {
        gPoint.captured = false;
        gPoint.insideElementPressed = false;
        //gPoint.insideElement = true; // Tracked by updatePointerEnter
    }

    if ( tracker.overHandler ) {
        // Over
        tracker.overHandler(
            {
                eventSource:          tracker,
                pointerType:          gPoint.type as $.PointerType,
                position:             getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
                buttons:              pointsList.buttons,
                pointers:             tracker.getActivePointerCount(),
                insideElementPressed: gPoint.insideElementPressed,
                buttonDownAny:        pointsList.buttons !== 0,
                isTouchEvent:         gPoint.type === 'touch',
                originalEvent:        eventInfo.originalEvent,
                userData:             tracker.userData
            }
        );
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point associated with the event.
 */
export function updatePointerOut(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const pointsList = tracker.getActivePointersListByType(gPoint.type);
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        gPoint = updateGPoint;
    } else {
        gPoint.captured = false;
        gPoint.insideElementPressed = false;
        //gPoint.insideElement = true; // Tracked by updatePointerEnter
    }

    if ( tracker.outHandler ) {
        // Out
        tracker.outHandler( {
            eventSource:          tracker,
            pointerType:          gPoint.type as $.PointerType,
            position:             gPoint.currentPos && getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
            buttons:              pointsList.buttons,
            pointers:             tracker.getActivePointerCount(),
            insideElementPressed: gPoint.insideElementPressed,
            buttonDownAny:        pointsList.buttons !== 0,
            isTouchEvent:         gPoint.type === 'touch',
            originalEvent:        eventInfo.originalEvent,
            userData:             tracker.userData
        } );
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture point associated with the event.
 * @param {Number} buttonChanged
 *      The button involved in the event: -1: none, 0: primary/left, 1: aux/middle, 2: secondary/right, 3: X1/back, 4: X2/forward, 5: pen eraser.
 *      Note on chorded button presses (a button pressed when another button is already pressed): In the W3C Pointer Events model,
 *      only one pointerdown/pointerup event combo is fired. Chorded button state changes instead fire pointermove events.
 */
export function updatePointerDown(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint, buttonChanged: number): void {
    const delegate = THIS[ tracker.hash ];
    const pointsList = tracker.getActivePointersListByType( gPoint.type );

    if ( typeof eventInfo.originalEvent.buttons !== 'undefined' ) {
        pointsList.buttons = eventInfo.originalEvent.buttons;
    } else {
        if ( buttonChanged === 0 ) {
            // Primary
            pointsList.buttons |= 1;
        } else if ( buttonChanged === 1 ) {
            // Aux
            pointsList.buttons |= 4;
        } else if ( buttonChanged === 2 ) {
            // Secondary
            pointsList.buttons |= 2;
        } else if ( buttonChanged === 3 ) {
            // X1 (Back)
            pointsList.buttons |= 8;
        } else if ( buttonChanged === 4 ) {
            // X2 (Forward)
            pointsList.buttons |= 16;
        } else if ( buttonChanged === 5 ) {
            // Pen Eraser
            pointsList.buttons |= 32;
        }
    }

    // Only capture and track primary button, pen, and touch contacts
    if ( buttonChanged !== 0 ) {
        eventInfo.shouldCapture = false;
        eventInfo.shouldReleaseCapture = false;

        // Aux Press
        if ( tracker.nonPrimaryPressHandler &&
                            !eventInfo.preventGesture &&
                            !eventInfo.defaultPrevented ) {
            eventInfo.preventDefault = true;

            tracker.nonPrimaryPressHandler(
                {
                    eventSource:          tracker,
                    pointerType:          gPoint.type as $.PointerType,
                    position:             getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
                    button:               buttonChanged,
                    buttons:              pointsList.buttons,
                    isTouchEvent:         gPoint.type === 'touch',
                    originalEvent:        eventInfo.originalEvent,
                    userData:             tracker.userData
                }
            );
        }

        return;
    }

    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        // Already tracking the pointer...update it
        //updateGPoint.captured = true; // Handled by updatePointerCaptured()
        updateGPoint.insideElementPressed = true;
        updateGPoint.insideElement = true;
        updateGPoint.originalTarget = eventInfo.originalEvent.target;
        updateGPoint.contactPos = gPoint.currentPos;
        updateGPoint.contactTime = gPoint.currentTime;
        updateGPoint.lastPos = updateGPoint.currentPos;
        updateGPoint.lastTime = updateGPoint.currentTime;
        updateGPoint.currentPos = gPoint.currentPos;
        updateGPoint.currentTime = gPoint.currentTime;

        gPoint = updateGPoint;
    } else {
        // Initialize for tracking and add to the tracking list (no pointerenter event occurred before this)
        // NOTE: pointerdown event on untracked pointer
        gPoint.captured = false; // Handled by updatePointerCaptured()
        gPoint.insideElementPressed = true;
        gPoint.insideElement = true;
        gPoint.originalTarget = eventInfo.originalEvent.target;
        startTrackingPointer( pointsList, gPoint );
    }

    pointsList.addContact();
    //$.console.log('contacts++ ', pointsList.contacts);

    if ( !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        // cooperativeGestureHandling:
        // leave a single touch contact to the browser (so the page can scroll past the viewer).
        // Only engage  once a second finger lands, at which point the gesture becomes a pinch.
        const deferToBrowser = tracker.cooperativeGestureHandling &&
                               gPoint.type === 'touch' &&
                               pointsList.contacts < 2;

        if ( !deferToBrowser ) {
            eventInfo.shouldCapture = true;
            eventInfo.shouldReleaseCapture = false;
            eventInfo.preventDefault = true;
        }

        if ( tracker.dragHandler || tracker.dragEndHandler || tracker.pinchHandler ) {
            $.MouseTracker.gesturePointVelocityTracker.addPoint( tracker, gPoint );
        }

        if ( pointsList.contacts === 1 ) {
            // Press
            if ( tracker.pressHandler && !eventInfo.preventGesture ) {
                tracker.pressHandler(
                    {
                        eventSource:          tracker,
                        pointerType:          gPoint.type as $.PointerType,
                        position:             getPointRelativeToAbsolute( gPoint.contactPos, tracker.element ),
                        buttons:              pointsList.buttons,
                        isTouchEvent:         gPoint.type === 'touch',
                        originalEvent:        eventInfo.originalEvent,
                        userData:             tracker.userData
                    }
                );
            }
        } else if ( pointsList.contacts === 2 ) {
            if ( tracker.pinchHandler && gPoint.type === 'touch' ) {
                // cooperativeGestureHandling:
                // The first finger was left uncaptured so the page could scroll; now that a
                // second finger has started the pinch, capture any uncaptured contact so the
                // viewer keeps receiving its events for the rest of the gesture.
                if ( tracker.cooperativeGestureHandling ) {
                    const capturePoints = pointsList.asArray();
                    for ( let p = 0; p < capturePoints.length; p++ ) {
                        if ( !capturePoints[ p ].captured ) {
                            capturePointer( tracker, capturePoints[ p ] );
                        }
                    }
                }
                // Initialize for pinch
                delegate.pinchGPoints = pointsList.asArray();
                delegate.lastPinchDist = delegate.currentPinchDist = delegate.pinchGPoints[ 0 ].currentPos.distanceTo( delegate.pinchGPoints[ 1 ].currentPos );
                delegate.lastPinchCenter = delegate.currentPinchCenter = getCenterPoint( delegate.pinchGPoints[ 0 ].currentPos, delegate.pinchGPoints[ 1 ].currentPos );
            }
        }
    } else {
        eventInfo.shouldCapture = false;
        eventInfo.shouldReleaseCapture = false;
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture points associated with the event.
 * @param {Number} buttonChanged
 *      The button involved in the event: -1: none, 0: primary/left, 1: aux/middle, 2: secondary/right, 3: X1/back, 4: X2/forward, 5: pen eraser.
 *      Note on chorded button presses (a button pressed when another button is already pressed): In the W3C Pointer Events model,
 *      only one pointerdown/pointerup event combo is fired. Chorded button state changes instead fire pointermove events.
 */
export function updatePointerUp(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint, buttonChanged: number): void {
    const delegate = THIS[ tracker.hash ];
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    // Set when the pointer is tracked, the only case that reads them.
    let releasePoint!: $.Point;
    let releaseTime!: number;
    let wasCaptured = false;
    let quick: boolean;

    if ( typeof eventInfo.originalEvent.buttons !== 'undefined' ) {
        pointsList.buttons = eventInfo.originalEvent.buttons;
    } else {
        if ( buttonChanged === 0 ) {
            // Primary
            pointsList.buttons ^= ~1;
        } else if ( buttonChanged === 1 ) {
            // Aux
            pointsList.buttons ^= ~4;
        } else if ( buttonChanged === 2 ) {
            // Secondary
            pointsList.buttons ^= ~2;
        } else if ( buttonChanged === 3 ) {
            // X1 (Back)
            pointsList.buttons ^= ~8;
        } else if ( buttonChanged === 4 ) {
            // X2 (Forward)
            pointsList.buttons ^= ~16;
        } else if ( buttonChanged === 5 ) {
            // Pen Eraser
            pointsList.buttons ^= ~32;
        }
    }

    eventInfo.shouldCapture = false;

    // Only capture and track primary button, pen, and touch contacts
    if ( buttonChanged !== 0 ) {
        eventInfo.shouldReleaseCapture = false;

        // Aux Release
        if ( tracker.nonPrimaryReleaseHandler &&
                            !eventInfo.preventGesture &&
                            !eventInfo.defaultPrevented ) {
            eventInfo.preventDefault = true;

            tracker.nonPrimaryReleaseHandler(
                {
                    eventSource:           tracker,
                    pointerType:           gPoint.type as $.PointerType,
                    position:              getPointRelativeToAbsolute(gPoint.currentPos, tracker.element),
                    button:                buttonChanged,
                    buttons:               pointsList.buttons,
                    isTouchEvent:          gPoint.type === 'touch',
                    originalEvent:         eventInfo.originalEvent,
                    userData:              tracker.userData
                }
            );
        }

        return;
    }

    let updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        pointsList.removeContact();
        //$.console.log('contacts-- ', pointsList.contacts);

        // Update the pointer, stop tracking it if not still in this element
        if ( updateGPoint.captured ) {
            //updateGPoint.captured = false; // Handled by updatePointerCaptured()
            wasCaptured = true;
        }
        updateGPoint.lastPos = updateGPoint.currentPos;
        updateGPoint.lastTime = updateGPoint.currentTime;
        updateGPoint.currentPos = gPoint.currentPos;
        updateGPoint.currentTime = gPoint.currentTime;
        if ( !updateGPoint.insideElement ) {
            stopTrackingPointer( tracker, pointsList, updateGPoint );
        }

        releasePoint = updateGPoint.currentPos;
        releaseTime = updateGPoint.currentTime;
    } else {
        // NOTE: updatePointerUp(): pointerup on untracked gPoint
        // ...we'll start to track pointer again
        gPoint.captured = false; // Handled by updatePointerCaptured()
        gPoint.insideElementPressed = false;
        gPoint.insideElement = true;
        startTrackingPointer( pointsList, gPoint );

        updateGPoint = gPoint;
    }

    if ( !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
        if ( wasCaptured ) {
            // Pointer was activated in our element but could have been removed in any element since events are captured to our element

            eventInfo.shouldReleaseCapture = true;
            eventInfo.preventDefault = true;

            if ( tracker.dragHandler || tracker.dragEndHandler || tracker.pinchHandler ) {
                $.MouseTracker.gesturePointVelocityTracker.removePoint( tracker, updateGPoint );
            }

            if ( pointsList.contacts === 0 ) {

                // Release (pressed in our element)
                if ( tracker.releaseHandler && releasePoint ) {
                    tracker.releaseHandler(
                        {
                            eventSource:           tracker,
                            pointerType:           updateGPoint.type as $.PointerType,
                            position:              getPointRelativeToAbsolute( releasePoint, tracker.element ),
                            buttons:               pointsList.buttons,
                            insideElementPressed:  updateGPoint.insideElementPressed,
                            insideElementReleased: updateGPoint.insideElement,
                            isTouchEvent:          updateGPoint.type === 'touch',
                            originalEvent:         eventInfo.originalEvent,
                            userData:              tracker.userData
                        }
                    );
                }

                // Drag End
                if ( tracker.dragEndHandler && delegate.sentDragEvent ) {
                    tracker.dragEndHandler(
                        {
                            eventSource:          tracker,
                            pointerType:          updateGPoint.type as $.PointerType,
                            position:             getPointRelativeToAbsolute( updateGPoint.currentPos, tracker.element ),
                            speed:                updateGPoint.speed,
                            direction:            updateGPoint.direction,
                            shift:                eventInfo.originalEvent.shiftKey,
                            isTouchEvent:         updateGPoint.type === 'touch',
                            originalEvent:        eventInfo.originalEvent,
                            userData:             tracker.userData
                        }
                    );
                }

                // We want to clear this flag regardless of whether we fired the dragEndHandler
                delegate.sentDragEvent = false;

                // Click / Double-Click
                if ( ( tracker.clickHandler || tracker.dblClickHandler ) && updateGPoint.insideElement ) {
                    quick = releaseTime - updateGPoint.contactTime <= tracker.clickTimeThreshold &&
                                    updateGPoint.contactPos.distanceTo( releasePoint ) <= tracker.clickDistThreshold;

                    // Click
                    if ( tracker.clickHandler ) {
                        tracker.clickHandler(
                            {
                                eventSource:          tracker,
                                pointerType:          updateGPoint.type as $.PointerType,
                                position:             getPointRelativeToAbsolute( updateGPoint.currentPos, tracker.element ),
                                quick:                quick,
                                shift:                eventInfo.originalEvent.shiftKey,
                                isTouchEvent:         updateGPoint.type === 'touch',
                                originalEvent:        eventInfo.originalEvent,
                                originalTarget:       updateGPoint.originalTarget as Element,
                                userData:             tracker.userData
                            }
                        );
                    }

                    // Double-Click
                    if ( tracker.dblClickHandler && quick ) {
                        pointsList.clicks++;
                        if ( pointsList.clicks === 1 ) {
                            delegate.lastClickPos = releasePoint;
                            /*jshint loopfunc:true*/
                            delegate.dblClickTimeOut = setTimeout( function() {
                                pointsList.clicks = 0;
                            }, tracker.dblClickTimeThreshold );
                            /*jshint loopfunc:false*/
                        } else if ( pointsList.clicks === 2 ) {
                            clearTimeout( delegate.dblClickTimeOut as ReturnType<typeof setTimeout> );
                            pointsList.clicks = 0;
                            if ( ( delegate.lastClickPos as $.Point ).distanceTo( releasePoint ) <= tracker.dblClickDistThreshold ) {
                                tracker.dblClickHandler(
                                    {
                                        eventSource:          tracker,
                                        pointerType:          updateGPoint.type as $.PointerType,
                                        position:             getPointRelativeToAbsolute( updateGPoint.currentPos, tracker.element ),
                                        shift:                eventInfo.originalEvent.shiftKey,
                                        isTouchEvent:         updateGPoint.type === 'touch',
                                        originalEvent:        eventInfo.originalEvent,
                                        userData:             tracker.userData
                                    }
                                );
                            }
                            delegate.lastClickPos = null;
                        }
                    }
                }
            } else if ( pointsList.contacts === 2 ) {
                if ( tracker.pinchHandler && updateGPoint.type === 'touch' ) {
                    // Reset for pinch
                    delegate.pinchGPoints = pointsList.asArray();
                    delegate.lastPinchDist = delegate.currentPinchDist = delegate.pinchGPoints[ 0 ].currentPos.distanceTo( delegate.pinchGPoints[ 1 ].currentPos );
                    delegate.lastPinchCenter = delegate.currentPinchCenter = getCenterPoint( delegate.pinchGPoints[ 0 ].currentPos, delegate.pinchGPoints[ 1 ].currentPos );
                }
            }
        } else {
            // Pointer was activated in another element but removed in our element

            eventInfo.shouldReleaseCapture = false;

            // Release (pressed in another element)
            if ( tracker.releaseHandler && releasePoint ) {
                tracker.releaseHandler(
                    {
                        eventSource:           tracker,
                        pointerType:           updateGPoint.type as $.PointerType,
                        position:              getPointRelativeToAbsolute( releasePoint, tracker.element ),
                        buttons:               pointsList.buttons,
                        insideElementPressed:  updateGPoint.insideElementPressed,
                        insideElementReleased: updateGPoint.insideElement,
                        isTouchEvent:          updateGPoint.type === 'touch',
                        originalEvent:         eventInfo.originalEvent,
                        userData:              tracker.userData
                    }
                );
                eventInfo.preventDefault = true;
            }
        }
    }
}


/**
 * Call when pointer(s) change coordinates, button state, pressure, tilt, or contact geometry (e.g. width and height)
 *
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture points associated with the event.
 */
export function updatePointerMove(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const delegate = THIS[ tracker.hash ];
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    let delta;

    if ( typeof eventInfo.originalEvent.buttons !== 'undefined' ) {
        pointsList.buttons = eventInfo.originalEvent.buttons;
    }

    let updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        // Already tracking the pointer...update it
        updateGPoint.lastPos = updateGPoint.currentPos;
        updateGPoint.lastTime = updateGPoint.currentTime;
        updateGPoint.currentPos = gPoint.currentPos;
        updateGPoint.currentTime = gPoint.currentTime;
    } else {
        // Should never get here, but due to user agent bugs (e.g. legacy touch) it sometimes happens
        return;
    }

    eventInfo.shouldCapture = false;
    eventInfo.shouldReleaseCapture = false;

    // Stop (mouse only)
    if ( tracker.stopHandler && gPoint.type === 'mouse' ) {
        clearTimeout( tracker.stopTimeOut );
        tracker.stopTimeOut = setTimeout( function() {
            handlePointerStop( tracker, eventInfo.originalEvent, gPoint.type );
        }, tracker.stopDelay );
    }

    if ( pointsList.contacts === 0 ) {
        // Move (no contacts: hovering mouse or other hover-capable device)
        if ( tracker.moveHandler ) {
            tracker.moveHandler(
                {
                    eventSource:          tracker,
                    pointerType:          gPoint.type as $.PointerType,
                    position:             getPointRelativeToAbsolute( gPoint.currentPos, tracker.element ),
                    buttons:              pointsList.buttons,
                    isTouchEvent:         gPoint.type === 'touch',
                    originalEvent:        eventInfo.originalEvent,
                    userData:             tracker.userData
                }
            );
        }
    } else if ( pointsList.contacts === 1 ) {
        // Move (1 contact)
        if ( tracker.moveHandler ) {
            updateGPoint = pointsList.asArray()[ 0 ];
            tracker.moveHandler(
                {
                    eventSource:          tracker,
                    pointerType:          updateGPoint.type as $.PointerType,
                    position:             getPointRelativeToAbsolute( updateGPoint.currentPos, tracker.element ),
                    buttons:              pointsList.buttons,
                    isTouchEvent:         updateGPoint.type === 'touch',
                    originalEvent:        eventInfo.originalEvent,
                    userData:             tracker.userData
                }
            );
        }

        // Drag
        if ( tracker.dragHandler && !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
            updateGPoint = pointsList.asArray()[ 0 ];
            delta = updateGPoint.currentPos.minus( updateGPoint.lastPos );
            tracker.dragHandler(
                {
                    eventSource:          tracker,
                    pointerType:          updateGPoint.type as $.PointerType,
                    position:             getPointRelativeToAbsolute( updateGPoint.currentPos, tracker.element ),
                    buttons:              pointsList.buttons,
                    delta:                delta,
                    speed:                updateGPoint.speed,
                    direction:            updateGPoint.direction,
                    shift:                eventInfo.originalEvent.shiftKey,
                    isTouchEvent:         updateGPoint.type === 'touch',
                    originalEvent:        eventInfo.originalEvent,
                    userData:             tracker.userData
                }
            );
            // In cooperative mode a single touch is left to the browser, so don't
            // preventDefault its move or we'd block the native page scroll.
            if ( !( tracker.cooperativeGestureHandling && updateGPoint.type === 'touch' ) ) {
                eventInfo.preventDefault = true;
            }
            delegate.sentDragEvent = true;
        }
    } else if ( pointsList.contacts === 2 ) {
        // Move (2 contacts, use center)
        if ( tracker.moveHandler ) {
            const gPointArray = pointsList.asArray();
            tracker.moveHandler(
                {
                    eventSource:          tracker,
                    pointerType:          gPointArray[ 0 ].type as $.PointerType,
                    position:             getPointRelativeToAbsolute( getCenterPoint( gPointArray[ 0 ].currentPos, gPointArray[ 1 ].currentPos ), tracker.element ),
                    buttons:              pointsList.buttons,
                    isTouchEvent:         gPointArray[ 0 ].type === 'touch',
                    originalEvent:        eventInfo.originalEvent,
                    userData:             tracker.userData
                }
            );
        }

        // Pinch
        if ( tracker.pinchHandler && gPoint.type === 'touch' &&
                            !eventInfo.preventGesture && !eventInfo.defaultPrevented ) {
            delta = delegate.pinchGPoints[ 0 ].currentPos.distanceTo( delegate.pinchGPoints[ 1 ].currentPos );
            if ( delta !== delegate.currentPinchDist ) {
                delegate.lastPinchDist = delegate.currentPinchDist;
                delegate.currentPinchDist = delta;
                delegate.lastPinchCenter = delegate.currentPinchCenter;
                delegate.currentPinchCenter = getCenterPoint( delegate.pinchGPoints[ 0 ].currentPos, delegate.pinchGPoints[ 1 ].currentPos );
                tracker.pinchHandler(
                    {
                        eventSource:          tracker,
                        pointerType:          'touch',
                        gesturePoints:        delegate.pinchGPoints,
                        lastCenter:           getPointRelativeToAbsolute( delegate.lastPinchCenter as $.Point, tracker.element ),
                        center:               getPointRelativeToAbsolute( delegate.currentPinchCenter, tracker.element ),
                        lastDistance:         delegate.lastPinchDist,
                        distance:             delegate.currentPinchDist,
                        shift:                eventInfo.originalEvent.shiftKey,
                        originalEvent:        eventInfo.originalEvent,
                        userData:             tracker.userData
                    }
                );
                eventInfo.preventDefault = true;
            }
        }
    }
}


/**
 * @function
 * @private
 * @inner
 * @param {OpenSeadragon.MouseTracker} tracker
 *     A reference to the MouseTracker instance.
 * @param {OpenSeadragon.MouseTracker.EventProcessInfo} eventInfo
 *     Processing info for originating DOM event.
 * @param {OpenSeadragon.MouseTracker.GesturePoint} gPoint
 *      Gesture points associated with the event.
 */
export function updatePointerCancel(tracker: MouseTracker, eventInfo: EventInfo, gPoint: GesturePoint): void {
    const pointsList = tracker.getActivePointersListByType( gPoint.type );
    const updateGPoint = pointsList.getById( gPoint.id );

    if ( updateGPoint ) {
        stopTrackingPointer( tracker, pointsList, updateGPoint );
    }
}


/**
 * @private
 * @inner
 */
export function handlePointerStop(tracker: MouseTracker, originalMoveEvent: PointerEvent, pointerType: string): void {
    if ( tracker.stopHandler ) {
        // Only a mouse stops (see updatePointerMove).
        tracker.stopHandler( <$.StopMouseTrackerEvent>{
            eventSource:          tracker,
            pointerType:          pointerType,
            position:             getMouseRelative( originalMoveEvent, tracker.element ),
            buttons:              tracker.getActivePointersListByType( pointerType ).buttons,
            isTouchEvent:         pointerType === 'touch',
            originalEvent:        originalMoveEvent,
            userData:             tracker.userData
        } );
    }
}
