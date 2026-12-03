import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('Cooperative Gestures', function() {
    let viewer;

    beforeEach(function () {
        $( '<div id="coopexample"></div>' ).appendTo( '#test-fixture' );

        testLog.reset();

        // eslint-disable-next-line new-cap
        viewer = OpenSeadragon( {
            id: 'coopexample',
            prefixUrl: '/build/openseadragon/images/',
            springStiffness: 100, // Faster animation = faster tests
            cooperativeGestures: true
        } );
    });

    afterEach(function () {
        if ( viewer ) {
            viewer.destroy();
        }
        viewer = null;
    });

    // Dispatches a native wheel event over the viewer canvas.
    const simulateWheel = function ( viewer, options ) {
        options = options || {};
        // Resets the scroll throttle so back-to-back synthetic wheels in one test aren't dropped
        viewer._lastScrollTime = 0;
        const offset = $( viewer.canvas ).offset();
        const event = new WheelEvent( 'wheel', {
            bubbles: true,
            cancelable: true,
            clientX: offset.left + 10,
            clientY: offset.top + 10,
            deltaY: 'deltaY' in options ? options.deltaY : -120,
            ctrlKey: !!options.ctrlKey,
            metaKey: !!options.metaKey
        } );
        viewer.canvas.dispatchEvent( event );
    };

    // ----------
    // Touch is checked via config state rather than a simulated drag (TouchUtil cannot reproduce this)
    test( 'cooperativeGestures wires touch-action, tracker, and the getter', function (  ) {
        expect(viewer.cooperativeGestures, 'option is set on the instance').toBe(true);
        expect(viewer._isCooperative, '_isCooperative is true outside fullscreen').toBe(true);
        expect(viewer.canvas.style.touchAction, 'canvas touch-action allows page pan').toBe('pan-x pan-y');
        expect(viewer.container.style.touchAction, 'container touch-action allows page pan').toBe('pan-x pan-y');
        expect(viewer.innerTracker.cooperativeGestureHandling, 'inner tracker is cooperative').toBe(true);
    } );

    // ----------
    test( 'a non-cooperative viewer keeps touch-action none', function (  ) {
        $( '<div id="coopexample2"></div>' ).appendTo( '#test-fixture' );
        // eslint-disable-next-line new-cap
        const plain = OpenSeadragon( {
            id: 'coopexample2',
            prefixUrl: '/build/openseadragon/images/',
            springStiffness: 100
        } );

        expect(plain.cooperativeGestures, 'option defaults to false').toBe(false);
        expect(plain._isCooperative, '_isCooperative is false').toBe(false);
        expect(plain.canvas.style.touchAction, 'canvas captures all touches').toBe('none');
        expect(plain.innerTracker.cooperativeGestureHandling, 'inner tracker is not cooperative').toBe(false);

        plain.destroy();
    } );

    // ----------
    test( 'modifier-less wheel does not zoom and raises canvas-cooperative-gesture', async function (  ) {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addOnceHandler( 'open', function () {
            let raised = null;
            viewer.addHandler( 'canvas-cooperative-gesture', function ( e ) {
                raised = e;
            } );

            const zoomBefore = viewer.viewport.getZoom();
            simulateWheel( viewer, { ctrlKey: false } );

            expect.soft(raised, 'the event was raised').toBeTruthy();
            expect.soft(raised.gesture, 'gesture is "scroll"').toBe('scroll');
            // @ts-expect-error -- types/index.d.ts: getString takes replacement arguments
            expect.soft(raised.message, 'message is the default scroll hint').toBe(OpenSeadragon.getString( 'GestureHints.Scroll', /Mac/i.test( navigator.platform || navigator.userAgent || '' ) ? '⌘' : 'Ctrl' ));
            expect.soft(raised.preventDefaultAction, 'preventDefaultAction defaults to false').toBe(false);
            expect.soft(viewer.viewport.getZoom(), 'the viewport did not zoom').toBe(zoomBefore);

            done();
        } );
        viewer.open( '/test/data/testpattern.dzi' );
        await finished;
    } );

    // ----------
    test( 'ctrl+wheel zooms and does not raise the event', async function (  ) {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addOnceHandler( 'open', function () {
            let raised = false;
            viewer.addHandler( 'canvas-cooperative-gesture', function () {
                raised = true;
            } );

            const zoomBefore = viewer.viewport.getZoom();
            simulateWheel( viewer, { ctrlKey: true } );

            expect.soft(raised, 'the event was not raised').toBeFalsy();
            expect.soft(viewer.viewport.getZoom(), 'the viewport zoomed').not.toBe(zoomBefore);

            done();
        } );
        viewer.open( '/test/data/testpattern.dzi' );
        await finished;
    } );

    // ----------
    test( 'a subscriber can replace the hint message or suppress the overlay', async function (  ) {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addOnceHandler( 'open', function () {
            // First: suppress the built-in overlay entirely.
            const suppress = function ( e ) {
                e.preventDefaultAction = true;
            };
            viewer.addHandler( 'canvas-cooperative-gesture', suppress );
            simulateWheel( viewer, { ctrlKey: false } );
            expect.soft(viewer.cooperativeOverlay, 'no overlay is created when preventDefaultAction is set').toBeFalsy();
            viewer.removeHandler( 'canvas-cooperative-gesture', suppress );

            // Then: replace the message and let the overlay show it.
            viewer.addHandler( 'canvas-cooperative-gesture', function ( e ) {
                e.message = 'Custom hint';
            } );
            simulateWheel( viewer, { ctrlKey: false } );
            expect.soft(viewer.cooperativeOverlay, 'an overlay is created').toBeTruthy();
            expect.soft(viewer.cooperativeOverlay.firstChild.textContent, 'the overlay shows the custom message').toBe('Custom hint');
            expect.soft(viewer.cooperativeOverlay.style.opacity, 'the overlay is visible').toBe('1');

            done();
        } );
        viewer.open( '/test/data/testpattern.dzi' );
        await finished;
    } );

    // ----------
    test( 'composition: scrollToZoom:false raises no cooperative event', async function (  ) {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addOnceHandler( 'open', function () {
            viewer.gestureSettingsMouse.scrollToZoom = false;

            let raised = false;
            viewer.addHandler( 'canvas-cooperative-gesture', function () {
                raised = true;
            } );

            const zoomBefore = viewer.viewport.getZoom();
            simulateWheel( viewer, { ctrlKey: false } );

            expect.soft(raised, 'no event when the underlying gesture is already disabled').toBeFalsy();
            expect.soft(viewer.viewport.getZoom(), 'the viewport did not zoom').toBe(zoomBefore);

            done();
        } );
        viewer.open( '/test/data/testpattern.dzi' );
        await finished;
    } );

    // ----------
    test( 'setCooperativeGestures toggles state at runtime', function (  ) {
        viewer.setCooperativeGestures( false );
        expect(viewer._isCooperative, 'disabled: _isCooperative false').toBe(false);
        expect(viewer.canvas.style.touchAction, 'disabled: canvas captures all touches').toBe('none');
        expect(viewer.innerTracker.cooperativeGestureHandling, 'disabled: inner tracker not cooperative').toBe(false);

        viewer.setCooperativeGestures( true );
        expect(viewer._isCooperative, 're-enabled: _isCooperative true').toBe(true);
        expect(viewer.canvas.style.touchAction, 're-enabled: canvas allows page pan').toBe('pan-x pan-y');
        expect(viewer.innerTracker.cooperativeGestureHandling, 're-enabled: inner tracker cooperative').toBe(true);
    } );

    // ----------
    test( 'cooperative mode is suspended in full-page', function (  ) {
        viewer.setFullPage( true );
        expect(viewer.isFullPage(), 'viewer is in full-page').toBe(true);
        expect(viewer._isCooperative, 'cooperative is suspended in full-page').toBe(false);
        expect(viewer.canvas.style.touchAction, 'full-page: canvas captures all touches').toBe('none');
        expect(viewer.innerTracker.cooperativeGestureHandling, 'full-page: inner tracker not cooperative').toBe(false);

        viewer.setFullPage( false );
        expect(viewer._isCooperative, 'cooperative restored on exit').toBe(true);
        expect(viewer.canvas.style.touchAction, 'exit: canvas allows page pan again').toBe('pan-x pan-y');
        expect(viewer.innerTracker.cooperativeGestureHandling, 'exit: inner tracker cooperative again').toBe(true);
    } );

});
