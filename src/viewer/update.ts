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


// The render loop of Viewer (src/viewer.ts): the frame scheduler, the
// per-frame update (resize, keyboard navigation, springs, world update and
// draw) and the controls fade. An internal part of Viewer, never listed in
// src/index.ts.

import $ from "../openseadragon.js";
import type { Viewer } from "../viewer";
import { THIS, _getSafeElemSize } from "./state";

export function scheduleUpdate( viewer: Viewer, updateFunc: ( viewer: Viewer ) => void ): number {
    return $.requestAnimationFrame( function(){
        updateFunc( viewer );
    } );
}


//provides a sequence in the fade animation
export function scheduleControlsFade( viewer: Viewer, fadeId: number ): void {
    $.requestAnimationFrame( function(){
        updateControlsFade( viewer, fadeId );
    });
}


//initiates an animation to hide the controls
export function beginControlsAutoHide( viewer: Viewer ): void {
    if ( !viewer.autoHideControls || viewer.controlsShouldFade ) {
        return;
    }
    viewer.controlsShouldFade = true;
    viewer.controlsFadeBeginTime =
        $.now() +
        viewer.controlsFadeDelay;

    // An abort followed by a new begin can leave the previous timer or frame
    // loop pending; the id lets it see it has been superseded.
    const fadeId = viewer._controlsFadeId = ( viewer._controlsFadeId || 0 ) + 1;
    window.setTimeout( function(){
        scheduleControlsFade( viewer, fadeId );
    }, viewer.controlsFadeDelay );
}


//determines if fade animation is done or continues the animation
export function updateControlsFade( viewer: Viewer, fadeId: number ): void {
    if ( viewer.controlsShouldFade && fadeId === viewer._controlsFadeId ) {
        const currentTime = $.now();
        const deltaTime = currentTime - viewer.controlsFadeBeginTime;
        let opacity = 1.0 - deltaTime / viewer.controlsFadeLength;

        opacity = Math.min( 1.0, opacity );
        opacity = Math.max( 0.0, opacity );

        for ( let i = viewer.controls.length - 1; i >= 0; i--) {
            if (viewer.controls[ i ].autoFade) {
                viewer.controls[ i ].setOpacity( opacity );
            }
        }

        /**
         * Raised on each step of the controls fade animation, and with an opacity
         * of 1 when the controls are shown again. Use it to fade custom controls
         * in step with the built-in ones.
         *
         * @event controls-fade
         * @memberof $.Viewer
         * @type {object}
         * @property {$.Viewer} eventSource - A reference to the Viewer which raised the event.
         * @property {Number} opacity - The opacity applied to the controls, from 0 to 1.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        viewer._controlsOpacity = opacity;
        viewer.raiseEvent( 'controls-fade', { opacity: opacity } );

        if ( opacity > 0 ) {
            // fade again
            scheduleControlsFade( viewer, fadeId );
        }
    }
}


//stop the fade animation on the controls and show them
export function abortControlsAutoHide( viewer: Viewer ): void {
    viewer.controlsShouldFade = false;
    for ( let i = viewer.controls.length - 1; i >= 0; i-- ) {
        viewer.controls[ i ].setOpacity( 1.0 );
    }
    // Tracked on the viewer rather than read from the controls: custom buttons
    // are not in viewer.controls, so there may be none to ask.
    if ( viewer._controlsOpacity < 1 ) {
        viewer._controlsOpacity = 1;
        viewer.raiseEvent( 'controls-fade', { opacity: 1.0 } );
    }
}


export function updateMulti( viewer: Viewer ): void {
    updateOnce( viewer );

    // Request the next frame, unless we've been closed
    if ( viewer.isOpen() ) {
        viewer._updateRequestId = scheduleUpdate( viewer, updateMulti );
    } else {
        viewer._updateRequestId = false;
    }
}


export function doViewerResize(viewer: Viewer, containerSize: $.Point): void {
    const viewport = viewer.viewport;
    const zoom = viewport.getZoom();
    const center = viewport.getCenter();
    viewport.resize(containerSize, viewer.preserveImageSizeOnResize);
    viewport.panTo(center, true);
    let resizeRatio;
    if (viewer.preserveImageSizeOnResize) {
        resizeRatio = THIS[viewer.hash].prevContainerSize.x / containerSize.x;
    } else {
        const origin = new $.Point(0, 0);
        const prevDiag = new $.Point(THIS[viewer.hash].prevContainerSize.x, THIS[viewer.hash].prevContainerSize.y).distanceTo(origin);
        const newDiag = new $.Point(containerSize.x, containerSize.y).distanceTo(origin);
        resizeRatio = newDiag / prevDiag * THIS[viewer.hash].prevContainerSize.x / containerSize.x;
    }
    viewport.zoomTo(zoom * resizeRatio, null, true);
    THIS[viewer.hash].prevContainerSize = containerSize;
    THIS[viewer.hash].forceRedraw = true;
    THIS[viewer.hash].needsResize = false;
    THIS[viewer.hash].forceResize = false;
}


export function handleNavKeys(viewer: Viewer): void {
    // Iterate over all navigation actions.
    let anyDown = false;
    for (const action in viewer._activeActions) {
        if (viewer._activeActions[action] || viewer._navActionVirtuallyHeld[action]) {
            viewer._navActionFrames[action]++;
            if (viewer._navActionFrames[action] >= viewer._minNavActionFrames) {
                viewer._navActionVirtuallyHeld[action] = false;
            }
            anyDown = anyDown || viewer._activeActions[action] || viewer._navActionVirtuallyHeld[action];
        }
    }
    // This runs every frame for every viewer, so skip the allocations below when idle.
    if (!anyDown) {
        return;
    }

    // Helper for action state
    function isDown(action: string) {
        return viewer._activeActions[action] || viewer._navActionVirtuallyHeld[action];
    }

    // Use the viewer's configured pan amount
    const pixels = viewer.pixelsPerArrowPress / 10;
    const panDelta = viewer.viewport.deltaPointsFromPixels(new $.Point(pixels, pixels));

    // 1. Zoom actions (priority: zoom disables pan)
    if (isDown('zoomIn')) {
        viewer.viewport.zoomBy(1.01, null, true);
        viewer.viewport.applyConstraints();
        return;
    }
    if (isDown('zoomOut')) {
        viewer.viewport.zoomBy(0.99, null, true);
        viewer.viewport.applyConstraints();
        return;
    }

    // 2. Pan actions
    let dx = 0;
    let dy = 0;

    if (!viewer.preventVerticalPan) {
        if (isDown('panUp')) {
            dy -= panDelta.y;
        }
        if (isDown('panDown')) {
            dy += panDelta.y;
        }
    }

    if (!viewer.preventHorizontalPan) {
        if (isDown('panLeft')) {
            dx -= panDelta.x;
        }
        if (isDown('panRight')) {
            dx += panDelta.x;
        }
    }

    if (dx !== 0 || dy !== 0) {
        viewer.viewport.panBy(new $.Point(dx, dy), true);
        viewer.viewport.applyConstraints();
    }
}


export function updateOnce( viewer: Viewer ): void {

    handleNavKeys(viewer);

    //viewer.profiler.beginUpdate();

    if (viewer._opening || !THIS[viewer.hash]) {
        return;
    }

    let viewerWasResized = false;
    if (viewer.autoResize || THIS[viewer.hash].forceResize) {
        let containerSize;
        if (viewer._autoResizePolling) {
            containerSize = _getSafeElemSize(viewer.container);
            const prevContainerSize = THIS[viewer.hash].prevContainerSize;
            if (!containerSize.equals(prevContainerSize)) {
                THIS[viewer.hash].needsResize = true;
            }
        }
        if (THIS[viewer.hash].needsResize) {
            doViewerResize(viewer, containerSize || _getSafeElemSize(viewer.container));
            viewerWasResized = true;
        }
    }

    const viewportChange = viewer.viewport.update() || viewerWasResized;
    let animated = viewer.world.update(viewportChange) || viewportChange;
    // Whether the set of wanted tiles could have moved, so that queued jobs might be stale.
    const tileSelectionChanged = viewer.world.tileSelectionChanged() || viewportChange;

    if (viewportChange) {
        /**
         * Raised when any spring animation update occurs (zoom, pan, etc.),
         * before the viewer has drawn the new location.
         *
         * @event viewport-change
         * @memberof $.Viewer
         * @type {object}
         * @property {$.Viewer} eventSource - A reference to the Viewer which raised this event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        viewer.raiseEvent('viewport-change');
    }

    if( viewer.referenceStrip ){
        // The viewport argument is ignored by ReferenceStrip.update, passed as before.
        animated = ( viewer.referenceStrip as unknown as { update( viewport: $.Viewport ): boolean } ).update( viewer.viewport ) || animated;
    }

    const currentAnimating = THIS[ viewer.hash ].animating;

    if ( !currentAnimating && animated ) {
        /**
         * Raised when any spring animation starts (zoom, pan, etc.).
         *
         * @event animation-start
         * @memberof $.Viewer
         * @type {object}
         * @property {$.Viewer} eventSource - A reference to the Viewer which raised this event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        viewer.raiseEvent( "animation-start" );
        abortControlsAutoHide( viewer );
    }

    const isAnimationFinished = currentAnimating && !animated;

    if ( isAnimationFinished ) {
        THIS[ viewer.hash ].animating = false;
    }

    if ( animated || isAnimationFinished || THIS[ viewer.hash ].forceRedraw || viewer.world.needsDraw() ) {
        drawWorld( viewer, tileSelectionChanged );
        viewer._drawOverlays();
        if( viewer.navigator ){
          viewer.navigator.update( viewer.viewport );
        }

        THIS[ viewer.hash ].forceRedraw = false;

        if (animated) {
            /**
             * Raised when any spring animation update occurs (zoom, pan, etc.),
             * after the viewer has drawn the new location.
             *
             * @event animation
             * @memberof $.Viewer
             * @type {object}
             * @property {$.Viewer} eventSource - A reference to the Viewer which raised this event.
             * @property {?Object} userData - Arbitrary subscriber-defined object.
             */
            viewer.raiseEvent( "animation" );
        }
    }

    if ( isAnimationFinished ) {
        /**
         * Raised when any spring animation ends (zoom, pan, etc.).
         *
         * @event animation-finish
         * @memberof $.Viewer
         * @type {object}
         * @property {$.Viewer} eventSource - A reference to the Viewer which raised this event.
         * @property {?Object} userData - Arbitrary subscriber-defined object.
         */
        viewer.raiseEvent( "animation-finish" );

        if ( !THIS[ viewer.hash ].mouseInside ) {
            beginControlsAutoHide( viewer );
        }
    }

    THIS[ viewer.hash ].animating = animated;

    //viewer.profiler.endUpdate();
}


export function drawWorld( viewer: Viewer, tileSelectionChanged: boolean ): void {
    // Queued jobs are tiles that were selected for the view as it was when they were queued, so they only
    // go stale when that view changes - the viewport moved, an item's own transform did, or an item dropped
    // its tiles via reset(). Clearing unconditionally aborts jobs that are still wanted, and they can then
    // only be re-selected at the per-frame rate, which starves the loader whenever imageLoaderLimit is set.
    if ( tileSelectionChanged ) {
        viewer.imageLoader.clear();
    }
    viewer.world.draw();

    /**
     * <em>- Needs documentation -</em>
     *
     * @event update-viewport
     * @memberof $.Viewer
     * @type {object}
     * @property {$.Viewer} eventSource - A reference to the Viewer which raised the event.
     * @property {?Object} userData - Arbitrary subscriber-defined object.
     */
    viewer.raiseEvent( 'update-viewport', {} );
}
