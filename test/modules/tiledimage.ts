import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global Util, testLog */

describe('TiledImage', function() {
    let viewer;

    const precision = 0.000000001;

    beforeEach(function() {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();

        // eslint-disable-next-line new-cap
        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            springStiffness: 100, // Faster animation = faster tests
            drawer: 'canvas', // always use canvas drawer for these tests
        });
    });

    afterEach(function() {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------
    const checkBounds = function(image, expected, message) {
        const bounds = image.getBounds();
        expect.soft(bounds.x, message + ' x').toBe(expected.x);
        expect.soft(bounds.y, message + ' y').toBe(expected.y);
        expect.soft(bounds.width, message + ' width').toBe(expected.width);
        expect.soft(bounds.height, message + ' height').toBe(expected.height);
    };

    // ----------
    test('metrics', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let handlerCount = 0;

        viewer.addHandler('open', function(event) {
            const image = viewer.world.getItemAt(0);
            const contentSize = image.getContentSize();
            const sizeInWindowCoords = image.getSizeInWindowCoordinates();
            expect.soft(contentSize.x, 'contentSize.x').toBe(500);
            expect.soft(contentSize.y, 'contentSize.y').toBe(2000);
            expect.soft(sizeInWindowCoords.x, 'sizeInWindowCoords.x').toBe(125);
            expect.soft(sizeInWindowCoords.y, 'sizeInWindowCoords.y').toBe(500);

            checkBounds(image, new OpenSeadragon.Rect(5, 6, 10, 40), 'initial bounds');

            const scale = image.getContentSize().x / image.getBounds().width;
            const viewportPoint = new OpenSeadragon.Point(10, 11);
            const imagePoint = viewportPoint.minus(image.getBounds().getTopLeft()).times(scale);

            expect.soft(image.viewportToImageCoordinates(viewportPoint), 'viewportToImageCoordinates').toEqual(imagePoint);
            expect.soft(image.imageToViewportCoordinates(imagePoint), 'imageToViewportCoordinates').toEqual(viewportPoint);

            const viewportRect = new OpenSeadragon.Rect(viewportPoint.x, viewportPoint.y, 6, 7);
            const imageRect = new OpenSeadragon.Rect(imagePoint.x, imagePoint.y,
                viewportRect.width * scale, viewportRect.height * scale);

            expect.soft(image.viewportToImageRectangle(viewportRect), 'viewportToImageRectangle').toEqual(imageRect);
            expect.soft(image.imageToViewportRectangle(imageRect), 'imageToViewportRectangle').toEqual(viewportRect);

            image.addHandler('bounds-change', function boundsChangeHandler(event) {
                image.removeHandler('bounds-change', boundsChangeHandler);
                handlerCount++;
            });

            image.setPosition(new OpenSeadragon.Point(7, 8));
            checkBounds(image, new OpenSeadragon.Rect(7, 8, 10, 40), 'bounds after position');

            image.setWidth(5);
            checkBounds(image, new OpenSeadragon.Rect(7, 8, 5, 20), 'bounds after width');

            image.setHeight(4);
            checkBounds(image, new OpenSeadragon.Rect(7, 8, 1, 4), 'bounds after width');

            viewer.addHandler('zoom', function zoomHandler(event) {
                const sizeInWindowCoords = image.getSizeInWindowCoordinates();
                viewer.removeHandler('zoom', zoomHandler);
                handlerCount++;
                expect.soft(sizeInWindowCoords.x, 'sizeInWindowCoords.x after zoom').toBe(4000);
                expect.soft(sizeInWindowCoords.y, 'sizeInWindowCoords.y after zoom').toBe(16000);
            });

            viewer.viewport.zoomTo(8, null, true);

            expect.soft(handlerCount, 'correct number of handlers called').toBe(2);

            done();
        });

        viewer.open({
            tileSource: '/test/data/tall.dzi',
            x: 5,
            y: 6,
            width: 10
        });
        await finished;
    });

    // ----------
    test('animation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function() {
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getBounds(), 'target bounds on open').toEqual(new OpenSeadragon.Rect(0, 0, 1, 1));
            expect.soft(image.getBounds(true), 'current bounds on open').toEqual(new OpenSeadragon.Rect(0, 0, 1, 1));

            image.setPosition(new OpenSeadragon.Point(1, 2));
            expect.soft(image.getBounds(), 'target bounds after position').toEqual(new OpenSeadragon.Rect(1, 2, 1, 1));
            expect.soft(image.getBounds(true), 'current bounds after position').toEqual(new OpenSeadragon.Rect(0, 0, 1, 1));

            image.setWidth(3);
            expect.soft(image.getBounds(), 'target bounds after width').toEqual(new OpenSeadragon.Rect(1, 2, 3, 3));
            expect.soft(image.getBounds(true), 'current bounds after width').toEqual(new OpenSeadragon.Rect(0, 0, 1, 1));

            viewer.addHandler('animation-finish', function animationHandler() {
                viewer.removeHandler('animation-finish', animationHandler);
                Util.assertRectangleEquals(new OpenSeadragon.Rect(1, 2, 3, 3), image.getBounds(), precision, 'target bounds after animation');
                Util.assertRectangleEquals(new OpenSeadragon.Rect(1, 2, 3, 3), image.getBounds(true), precision, 'target bounds after animation');
                done();
            });
        });

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('update', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let handlerCount = 0;
        const expectedHandlers = 4;

        viewer.addHandler('open', function(event) {
            const image = viewer.world.getItemAt(0);
            expect.soft(image.needsDraw(), 'needs draw after open').toBe(true);

            viewer.addHandler('update-level', function updateLevelHandler(event) {
                viewer.removeHandler('update-level', updateLevelHandler);
                handlerCount++;
                expect.soft(event.eventSource, 'sender of update-level event was viewer').toBe(viewer);
                expect.soft(event.tiledImage, 'tiledImage of update-level event is correct').toBe(image);
                expect.soft('havedrawn' in event, 'update-level event includes havedrawn').toBeTruthy();
                expect.soft('level' in event, 'update-level event includes level').toBeTruthy();
                expect.soft('opacity' in event, 'update-level event includes opacity').toBeTruthy();
                expect.soft('visibility' in event, 'update-level event includes visibility').toBeTruthy();
                expect.soft('topleft' in event, 'update-level event includes topleft').toBeTruthy();
                expect.soft('bottomright' in event, 'update-level event includes bottomright').toBeTruthy();
                expect.soft('currenttime' in event, 'update-level event includes currenttime').toBeTruthy();
                expect.soft('best' in event, 'update-level event includes best').toBeTruthy();
            });

            viewer.addHandler('update-tile', function updateTileHandler(event) {
                viewer.removeHandler('update-tile', updateTileHandler);
                handlerCount++;
                expect.soft(event.eventSource, 'sender of update-tile event was viewer').toBe(viewer);
                expect.soft(event.tiledImage, 'tiledImage of update-level event is correct').toBe(image);
                expect.soft(event.tile, 'update-tile event includes tile').toBeTruthy();
            });


            viewer.addHandler('tile-drawing', function tileDrawingHandler(event) {
                viewer.removeHandler('tile-drawing', tileDrawingHandler);
                handlerCount++;
                expect.soft(event.eventSource, 'sender of tile-drawing event was viewer').toBe(viewer);
                expect.soft(event.tiledImage, 'tiledImage of update-level event is correct').toBe(image);
                expect.soft(event.tile, 'tile-drawing event includes a tile').toBeTruthy();
                expect.soft(event.context, 'tile-drawing event includes a context').toBeTruthy();
                expect.soft(event.rendered, 'tile-drawing event includes a rendered').toBeTruthy();
            });



            viewer.addHandler('tiled-image-drawn', function tileDrawnHandler(event) {
                viewer.removeHandler('tiled-image-drawn', tileDrawnHandler);
                handlerCount++;
                expect.soft(event.eventSource, 'sender of tiled-image-drawn event was viewer').toBe(viewer);
                expect.soft(event.tiledImage, 'tiledImage of update-level event is correct').toBe(image);
                expect.soft(event.tiles, 'tiled-image-drawn event includes tiles').toBeTruthy();

                expect.soft(handlerCount, 'correct number of handlers called').toBe(expectedHandlers);
                done();
            });

            viewer.drawer.draw( [ image ] );
        });

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('reset', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('tiled-image-drawn', function updateHandler() {
            viewer.removeHandler('tiled-image-drawn', updateHandler);
            expect.soft(viewer.tileCache.numTilesLoaded() > 0, 'we have tiles after tiled-image-drawn').toBeTruthy();
            viewer.world.getItemAt(0).reset();
            expect.soft(viewer.tileCache.numTilesLoaded(), 'no tiles after reset').toBe(0);

            viewer.addHandler('tiled-image-drawn', function updateHandler2() {
                viewer.removeHandler('tiled-image-drawn', updateHandler2);

                setTimeout(() => {
                    expect.soft(viewer.tileCache.numTilesLoaded() > 0, 'more tiles load').toBeTruthy();
                    viewer.world.getItemAt(0).destroy();
                    expect.soft(viewer.tileCache.numTilesLoaded(), 'no tiles after destroy').toBe(0);
                    done();
                }, 20);
            });
        });

        expect(viewer.tileCache.numTilesLoaded(), 'no tiles at start').toBe(0);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('clip', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const clip = new OpenSeadragon.Rect(100, 100, 800, 800);

        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getClip(), 'image has correct clip').toEqual(clip);

            image.setClip(null);
            expect.soft(image.getClip(), 'clip is cleared').toBe(null);

            image.setClip(clip);
            expect.soft(image.getClip(), 'clip is set correctly').toEqual(clip);

            Util.spyOnce(viewer.drawer, '_setClip', function(rect) {
                const homeBounds = viewer.viewport.getHomeBounds();
                const canvasClip = viewer.drawer
                    .viewportToDrawerRectangle(homeBounds);
                const precision = 0.00000001;
                Util.assertRectangleEquals(rect, canvasClip, precision,
                    'clipping should be ' + canvasClip);
                done();
            });
        });

        viewer.open({
            tileSource: '/test/data/testpattern.dzi',
            clip: clip
        });
        await finished;
    });

    // ----------
    test('tile load rate boost decays once per frame, not once per level', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            const steady = image.maxTilesPerFrame;

            // _updateLevel runs once per pyramid level, so decaying there collapsed the whole boost within a
            // single frame and the boost never actually did anything.
            image._boostTileLoadingRate();
            const boosted = image._currentMaxTilesPerFrame;
            expect.soft(boosted, 'Boost raises the per-frame allowance tenfold.').toBe(steady * 10);

            image._updateLevelsForViewport();
            expect.soft(image._currentMaxTilesPerFrame, 'One frame halves the allowance exactly once, whatever the level count.').toBe(Math.ceil(boosted / 2));

            // And it must bottom out at the configured steady-state value rather than decaying to nothing.
            for (let i = 0; i < 20; i++) {
                image._updateLevelsForViewport();
            }
            expect.soft(image._currentMaxTilesPerFrame, 'The allowance decays down to maxTilesPerFrame and stops there.').toBe(steady);

            done();
        });

        viewer.open({
            tileSource: '/test/data/testpattern.dzi'
        });
        await finished;
    });

    // ----------
    test('tile load rate is re-boosted whenever tiles become needed', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);

            // Settle the allowance at its steady-state value.
            image._setFullyLoaded(true);
            for (let i = 0; i < 20; i++) {
                image._updateLevelsForViewport();
            }
            expect.soft(image._currentMaxTilesPerFrame, 'Allowance starts settled.').toBe(image.maxTilesPerFrame);

            // Discovering that the view is incomplete - what a pan or zoom does - must refill fast rather than
            // trickle at the steady-state rate. Before this, only reset() ever re-armed the boost.
            image._setFullyLoaded(false);
            expect.soft(image._currentMaxTilesPerFrame, 'Becoming not-fully-loaded re-boosts the per-frame allowance.').toBe(image.maxTilesPerFrame * 10);

            done();
        });

        viewer.open({
            tileSource: '/test/data/testpattern.dzi'
        });
        await finished;
    });

    // ----------
    test('clip-change event', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect.assertions(0);
        const clip = new OpenSeadragon.Rect(100, 100, 800, 800);

        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            image.addOnceHandler('clip-change', function() {
                image.addOnceHandler('clip-change', function() {
                    done();
                });
                image.setClip(clip);
            });
            image.setClip(null);
        });

        viewer.open({
            tileSource: '/test/data/testpattern.dzi'
        });
        await finished;
    });

    // ----------
    test('getClipBounds', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const clip = new OpenSeadragon.Rect(100, 200, 800, 500);

        viewer.addHandler('open', function() {
            let image = viewer.world.getItemAt(0);
            let bounds = image.getClippedBounds();
            let expectedBounds = new OpenSeadragon.Rect(1.2, 1.4, 1.6, 1);
            expect.soft(bounds, 'getClipBounds should take clipping into account.').toEqual(expectedBounds);

            image = viewer.world.getItemAt(1);
            bounds = image.getClippedBounds();
            expectedBounds = new OpenSeadragon.Rect(1, 2, 2, 2);
            expect.soft(bounds, 'getClipBounds should work when no clipping set.').toEqual(expectedBounds);

            done();
        });

        viewer.open([{
            tileSource: '/test/data/testpattern.dzi',
            clip: clip,
            x: 1,
            y: 1,
            width: 2
        }, {
            tileSource: '/test/data/testpattern.dzi',
            x: 1,
            y: 2,
            width: 2
        }]);
        await finished;
    });

    // ----------
    test('opacity', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function testDefaultOpacity() {
            viewer.removeHandler('open', testDefaultOpacity);
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getOpacity(), 'image has default opacity').toBe(0.5);

            image.setOpacity(1);
            expect.soft(image.getOpacity(), 'opacity is set correctly').toBe(1);

            viewer.addHandler('open', testTileSourceOpacity);
            viewer.open({
                tileSource: '/test/data/testpattern.dzi',
                opacity: 0.25
            });
        }

        function testTileSourceOpacity() {
            viewer.removeHandler('open', testTileSourceOpacity);
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getOpacity(), 'image has correct opacity').toBe(0.25);

            image.setOpacity(0);
            expect.soft(image.getOpacity(), 'opacity is set correctly').toBe(0);

            done();
        }

        viewer.addHandler('open', testDefaultOpacity);

        viewer.opacity = 0.5;
        viewer.open({
            tileSource: '/test/data/testpattern.dzi',
        });
        await finished;
    });

    // ----------
    test('level opacity ramp', function() {
        // Pure function of minPixelRatio: call it directly rather than driving a viewer to a scale.
        const opacityAt = (minPixelRatio, renderPixelRatio) =>
            OpenSeadragon.TiledImage.prototype._getLevelOpacity.call(
                { minPixelRatio: minPixelRatio }, renderPixelRatio);

        // Default ratio: the ramp spans [minPixelRatio, 2 * minPixelRatio), which is the range level
        // selection actually draws a level at.
        expect(opacityAt(0.5, 0.5), 'default: transparent at minPixelRatio').toBe(0);
        expect(opacityAt(0.5, 0.75), 'default: half way up the ramp').toBe(0.5);
        expect(opacityAt(0.5, 1), 'default: opaque at twice minPixelRatio').toBe(1);
        expect(opacityAt(0.5, 2), 'default: clamped above the ramp').toBe(1);
        expect(opacityAt(0.5, 0.25), 'default: clamped below the ramp, where the minimum level bypasses the selection gate').toBe(0);

        // A non-default minPixelRatio must move the ramp with it: a hard-coded 0.5 would report 0.41
        // instead of 0 at minRatio here, and reach full opacity before the level is done fading in.
        const minRatio = 1 / Math.SQRT2;
        expect(opacityAt(minRatio, minRatio), 'custom: transparent at minPixelRatio').toBe(0);
        expect(opacityAt(minRatio, 1.5 * minRatio), 'custom: half way up the ramp').toBe(0.5);
        expect(opacityAt(minRatio, 2 * minRatio), 'custom: opaque at twice minPixelRatio').toBe(1);

        // No ramp without a positive ratio - the division would be meaningless.
        expect(opacityAt(0, 0), 'zero minPixelRatio disables the ramp').toBe(1);
        expect(opacityAt(-1, 0.5), 'negative minPixelRatio disables the ramp').toBe(1);
    });

    // ----------
    test('rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function testDefaultRotation() {
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getRotation(true), 'image has default current rotation').toBe(0);
            expect.soft(image.getRotation(false), 'image has default target rotation').toBe(0);

            image.setRotation(400);
            expect.soft(image.getRotation(true), 'current rotation is not changed').toBe(0);
            expect.soft(image.getRotation(false), 'target rotation is set correctly').toBe(400);

            image.setRotation(200, true);
            expect.soft(image.getRotation(true), 'current rotation is set correctly').toBe(200);
            expect.soft(image.getRotation(false), 'target rotation is set correctly').toBe(200);

            viewer.addOnceHandler('open', testTileSourceRotation);
            viewer.open({
                tileSource: '/test/data/testpattern.dzi',
                degrees: -60
            });
        }

        function testTileSourceRotation() {
            const image = viewer.world.getItemAt(0);
            expect.soft(image.getRotation(true), 'image has correct current rotation').toBe(-60);
            expect.soft(image.getRotation(false), 'image has correct target rotation').toBe(-60);
            done();
        }

        viewer.addOnceHandler('open', testDefaultRotation);
        viewer.open({
            tileSource: '/test/data/testpattern.dzi',
        });
        await finished;
    });

    test('fitBounds', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function assertRectEquals(actual, expected, message) {
            expect.soft(actual.equals(expected), message + ' should be ' +
                expected.toString() + ', found ' + actual.toString()).toBeTruthy();
        }

        viewer.addHandler('open', function openHandler() {
            viewer.removeHandler('open', openHandler);

            const squareImage = viewer.world.getItemAt(0);
            squareImage.fitBounds(
                new OpenSeadragon.Rect(0, 0, 1, 2),
                OpenSeadragon.Placement.CENTER,
                true);
            let actualBounds = squareImage.getBounds(true);
            let expectedBounds = new OpenSeadragon.Rect(0, 0.5, 1, 1);
            assertRectEquals(actualBounds, expectedBounds, 'Square image bounds');

            const tallImage = viewer.world.getItemAt(1);
            tallImage.fitBounds(
                new OpenSeadragon.Rect(0, 0, 1, 2),
                OpenSeadragon.Placement.TOP_LEFT,
                true);
            actualBounds = tallImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(0, 0, 0.5, 2);
            assertRectEquals(actualBounds, expectedBounds, 'Tall image bounds');

            const wideImage = viewer.world.getItemAt(2);
            wideImage.fitBounds(
                new OpenSeadragon.Rect(0, 0, 1, 2),
                OpenSeadragon.Placement.BOTTOM_RIGHT,
                true);
            actualBounds = wideImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(0, 1.75, 1, 0.25);
            assertRectEquals(actualBounds, expectedBounds, 'Wide image bounds');
            done();
        });

        viewer.open([
            '/test/data/testpattern.dzi',
            '/test/data/tall.dzi',
            '/test/data/wide.dzi'
        ]);
        await finished;
    });

    // ----------
    test('fitBounds in constructor', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function assertRectEquals(actual, expected, message) {
            expect.soft(actual.equals(expected), message + ' should be ' +
                expected.toString() + ', found ' + actual.toString()).toBeTruthy();
        }

        viewer.addHandler('open', function openHandler() {
            viewer.removeHandler('open', openHandler);

            const squareImage = viewer.world.getItemAt(0);
            let actualBounds = squareImage.getBounds(true);
            let expectedBounds = new OpenSeadragon.Rect(0, 0.5, 1, 1);
            assertRectEquals(actualBounds, expectedBounds, 'Square image bounds');

            const tallImage = viewer.world.getItemAt(1);
            actualBounds = tallImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(0, 0, 0.5, 2);
            assertRectEquals(actualBounds, expectedBounds, 'Tall image bounds');

            const wideImage = viewer.world.getItemAt(2);
            actualBounds = wideImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(0, 1.75, 1, 0.25);
            assertRectEquals(actualBounds, expectedBounds, 'Wide image bounds');
            done();
        });

        viewer.open([{
                tileSource: '/test/data/testpattern.dzi',
                x: 1, // should be ignored
                y: 1, // should be ignored
                width: 2, // should be ignored
                fitBounds: new OpenSeadragon.Rect(0, 0, 1, 2)
                // No placement specified, should default to CENTER
            }, {
                tileSource: '/test/data/tall.dzi',
                fitBounds: new OpenSeadragon.Rect(0, 0, 1, 2),
                fitBoundsPlacement: OpenSeadragon.Placement.TOP_LEFT
            }, {
                tileSource: '/test/data/wide.dzi',
                fitBounds: new OpenSeadragon.Rect(0, 0, 1, 2),
                fitBoundsPlacement: OpenSeadragon.Placement.BOTTOM_RIGHT
            }]);
        await finished;
    });

    // ----------
    test('fitBounds with clipping', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function assertRectEquals(actual, expected, message) {
            expect.soft(actual.equals(expected), message + ' should be ' +
                expected.toString() + ', found ' + actual.toString()).toBeTruthy();
        }

        viewer.addHandler('open', function openHandler() {
            viewer.removeHandler('open', openHandler);

            const squareImage = viewer.world.getItemAt(0);
            let actualBounds = squareImage.getBounds(true);
            let expectedBounds = new OpenSeadragon.Rect(-1, -1, 2, 2);
            assertRectEquals(actualBounds, expectedBounds, 'Square image bounds');

            const tallImage = viewer.world.getItemAt(1);
            actualBounds = tallImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(1, 1, 2, 8);
            assertRectEquals(actualBounds, expectedBounds, 'Tall image bounds');

            const wideImage = viewer.world.getItemAt(2);
            actualBounds = wideImage.getBounds(true);
            expectedBounds = new OpenSeadragon.Rect(1, 1, 16, 4);
            assertRectEquals(actualBounds, expectedBounds, 'Wide image bounds');
            done();
        });

        viewer.open([{
                tileSource: '/test/data/testpattern.dzi',
                clip: new OpenSeadragon.Rect(500, 500, 500, 500),
                fitBounds: new OpenSeadragon.Rect(0, 0, 1, 1)
            }, {
                tileSource: '/test/data/tall.dzi',
                clip: new OpenSeadragon.Rect(0, 0, 250, 100),
                fitBounds: new OpenSeadragon.Rect(1, 1, 1, 2),
                fitBoundsPlacement: OpenSeadragon.Placement.TOP
            }, {
                tileSource: '/test/data/wide.dzi',
                clip: new OpenSeadragon.Rect(0, 0, 100, 250),
                fitBounds: new OpenSeadragon.Rect(1, 1, 1, 2),
                fitBoundsPlacement: OpenSeadragon.Placement.TOP_LEFT
            }]);
        await finished;
    });

    // ----------
    test('fullyLoaded', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('open', function openHandler() {
            viewer.removeHandler('open', openHandler);

            const image = viewer.world.getItemAt(0);
            expect.soft(image.getFullyLoaded(), 'not fully loaded at first').toBe(false);

            // Zoom out enough that we don't start out with all the tiles loaded.
            viewer.viewport.zoomBy(0.5, null, true);

            let count = 0;

            const fullyLoadedChangeHandler = function(event) {
                if (count === 0) {
                    expect.soft(event.fullyLoaded, 'event includes true fullyLoaded property').toBe(true);
                    expect.soft(image.getFullyLoaded(), 'image is fully loaded after event').toBe(true);

                    // Zoom in enough that it needs to load some new tiles.
                    viewer.viewport.zoomBy(5, null, true);
                } else if (count === 1) {
                    expect.soft(event.fullyLoaded, 'event includes false fullyLoaded property').toBe(false);
                    expect.soft(image.getFullyLoaded(), 'image is not fully loaded after zoom').toBe(false);
                } else {
                    image.removeHandler('fully-loaded-change', fullyLoadedChangeHandler);
                    expect.soft(image.getFullyLoaded(), 'image is once again fully loaded').toBe(true);
                    done();
                }

                count++;
            };

            image.addHandler('fully-loaded-change', fullyLoadedChangeHandler);
        });

        viewer.open([{
            tileSource: '/test/data/tall.dzi',
        }]);
        await finished;
    });

    test('_visitTiles matches Rect.intersection for every candidate tile', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            const level = image.source.maxLevel;
            const tile = image.getTileBounds(level, 1, 1);
            const left = tile.x / 2;
            const top = tile.y / 2;

            const areas = {
                interior: new OpenSeadragon.Rect(0.3, 0.3, 0.2, 0.2),
                'ending on a tile edge': new OpenSeadragon.Rect(left, tile.y + 0.01, left, 0.1),
                'ending on a tile corner': new OpenSeadragon.Rect(left, top, left, top),
                'zero width': new OpenSeadragon.Rect(tile.x, 0.1, 0, 0.5),
                'zero size': new OpenSeadragon.Rect(tile.x, tile.y, 0, 0),
                rotated: new OpenSeadragon.Rect(0.3, 0.3, 0.2, 0.2, 30),
                'past the right of the image': new OpenSeadragon.Rect(0.8, 0.2, 0.5, 0.3),
            };

            function check(label) {
                Object.keys(areas).forEach(function(name) {
                    const area = areas[name];
                    const candidates = [];
                    const getTileBounds = image.getTileBounds;
                    image.getTileBounds = function(l, x, y) {
                        const bounds = getTileBounds.apply(this, arguments);
                        candidates.push({ key: x + ',' + y, bounds: bounds });
                        return bounds;
                    };
                    const visited = new Set();
                    image._visitTiles(level, area, function(x, y) {
                        visited.add(x + ',' + y);
                    });
                    image.getTileBounds = getTileBounds;

                    const mismatches = candidates.filter(function(candidate) {
                        return visited.has(candidate.key) !== (area.intersection(candidate.bounds) !== null);
                    }).map(function(candidate) {
                        return candidate.key;
                    });
                    expect.soft(mismatches, label + ', ' + name + ': visits the tiles Rect.intersection reports').toStrictEqual([]);
                });
            }

            check('plain');
            image.wrapHorizontal = true;
            check('wrapped');
            image.wrapHorizontal = false;
            image.setFlip(true);
            check('flipped');
            done();
        });

        // Power-of-two sizes put tile edges on exact binary fractions, so an area can end exactly on one
        viewer.open({
            width: 1024,
            height: 1024,
            tileSize: 256,
            getTileUrl: function() {
                return '/test/data/testpattern_files/0/0_0.jpg';
            }
        });
        await finished;
    });

    test('_getCornerTiles without wrapping', function() {
        const tiledImageMock = MockSeadragon.getTiledImage(null, {
            wrapHorizontal: false,
            wrapVertical: false,
            source: MockSeadragon.getTileSource({
                width: 1500,
                height: 1000,
                tileWidth: 200,
                tileHeight: 150,
                tileOverlap: 1,
            })
        });
        const _getCornerTiles = OpenSeadragon.TiledImage.prototype._getCornerTiles.bind(tiledImageMock);

        function assertCornerTiles(topLeftBound, bottomRightBound,
            expectedTopLeft, expectedBottomRight) {
            const cornerTiles = _getCornerTiles(11, topLeftBound, bottomRightBound);
            expect.soft(cornerTiles.topLeft.equals(expectedTopLeft), 'Top left tile should be ' + expectedTopLeft.toString() +
                ' found ' + cornerTiles.topLeft.toString()).toBeTruthy();
            expect.soft(cornerTiles.bottomRight.equals(expectedBottomRight), 'Bottom right tile should be ' + expectedBottomRight.toString() +
                ' found ' + cornerTiles.bottomRight.toString()).toBeTruthy();
        }

        assertCornerTiles(
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(1, 10 / 15),
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(7, 6)
        );

        // Floating point errors should be handled
        assertCornerTiles(
            new OpenSeadragon.Point(-1e-14, -1e-14),
            new OpenSeadragon.Point(1 + 1e-14, 10 / 15 + 1e-14),
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(7, 6)
        );

        assertCornerTiles(
            new OpenSeadragon.Point(0.3, 0.5),
            new OpenSeadragon.Point(0.5, 0.6),
            new OpenSeadragon.Point(2, 5),
            new OpenSeadragon.Point(3, 6)
        );
    });

    test('_getCornerTiles with horizontal wrapping', function() {
        const tiledImageMock = MockSeadragon.getTiledImage(null, {
            wrapHorizontal: true,
            wrapVertical: false,
            source: MockSeadragon.getTileSource({
                tileOverlap: 1
            })
        });
        const _getCornerTiles = OpenSeadragon.TiledImage.prototype._getCornerTiles.bind(tiledImageMock);

        function assertCornerTiles(topLeftBound, bottomRightBound,
            expectedTopLeft, expectedBottomRight) {
            const cornerTiles = _getCornerTiles(11, topLeftBound, bottomRightBound);
            expect.soft(cornerTiles.topLeft.equals(expectedTopLeft), 'Top left tile should be ' + expectedTopLeft.toString() +
                ' found ' + cornerTiles.topLeft.toString()).toBeTruthy();
            expect.soft(cornerTiles.bottomRight.equals(expectedBottomRight), 'Bottom right tile should be ' + expectedBottomRight.toString() +
                ' found ' + cornerTiles.bottomRight.toString()).toBeTruthy();
        }

        assertCornerTiles(
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(1, 10 / 15),
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(8, 6)
        );

        assertCornerTiles(
            new OpenSeadragon.Point(-1, 0),
            new OpenSeadragon.Point(0.5, 10 / 15 + 1e-14),
            new OpenSeadragon.Point(-8, 0),
            new OpenSeadragon.Point(3, 6)
        );

        assertCornerTiles(
            new OpenSeadragon.Point(1.3, 0.5),
            new OpenSeadragon.Point(1.5, 0.6),
            new OpenSeadragon.Point(10, 5),
            new OpenSeadragon.Point(11, 6)
        );
    });

    test('_getCornerTiles with vertical wrapping', function() {
        const tiledImageMock = MockSeadragon.getTiledImage(null, {
            wrapHorizontal: false,
            wrapVertical: true,
            source: MockSeadragon.getTileSource({
                tileOverlap: 1
            })
        });
        const _getCornerTiles = OpenSeadragon.TiledImage.prototype._getCornerTiles.bind(tiledImageMock);

        function assertCornerTiles(topLeftBound, bottomRightBound,
            expectedTopLeft, expectedBottomRight) {
            const cornerTiles = _getCornerTiles(11, topLeftBound, bottomRightBound);
            expect.soft(cornerTiles.topLeft.equals(expectedTopLeft), 'Top left tile should be ' + expectedTopLeft.toString() +
                ' found ' + cornerTiles.topLeft.toString()).toBeTruthy();
            expect.soft(cornerTiles.bottomRight.equals(expectedBottomRight), 'Bottom right tile should be ' + expectedBottomRight.toString() +
                ' found ' + cornerTiles.bottomRight.toString()).toBeTruthy();
        }

        assertCornerTiles(
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(1, 10 / 15),
            new OpenSeadragon.Point(0, 0),
            new OpenSeadragon.Point(7, 7)
        );

        assertCornerTiles(
            new OpenSeadragon.Point(0, -10 / 15 / 2),
            new OpenSeadragon.Point(0.5, 0.5),
            new OpenSeadragon.Point(0, -4),
            new OpenSeadragon.Point(3, 5)
        );

        assertCornerTiles(
            new OpenSeadragon.Point(0, 10 / 15 + 0.1),
            new OpenSeadragon.Point(0.3, 10 / 15 + 0.3),
            new OpenSeadragon.Point(0, 7),
            new OpenSeadragon.Point(2, 9)
        );
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const TiledImage = OpenSeadragon.TiledImage;
        const keys = Object.keys(TiledImage.prototype);
        for (const name of Object.keys(OpenSeadragon.EventSource.prototype)) {
            expect(keys, 'EventSource.' + name + ' is an own, enumerable member').toContain(name);
        }
        for (const name of ['update', 'getBounds', '_updateLevelsForViewport', '_visitTiles', 'setIssue', 'getTilesToDraw']) {
            expect(keys, name).toContain(name);
        }
        // The accessors of the prototype literal stay enumerable, so $.extend copies them.
        for (const name of ['crossOriginPolicy', 'lastDrawn', 'flipped', 'wrapHorizontal', 'wrapVertical',
            'debugMode', 'opacity', 'compositeOperation']) {
            const descriptor = Object.getOwnPropertyDescriptor(TiledImage.prototype, name);
            expect(descriptor && descriptor.enumerable, name + ' enumerable').toBe(true);
            expect(typeof descriptor.get, name + ' getter').toBe('function');
        }
        expect(TiledImage.prototype.constructor, 'prototype.constructor').toBe(TiledImage);
        expect(Object.getOwnPropertyDescriptor(TiledImage.prototype, 'constructor').enumerable,
            'constructor not enumerable').toBe(false);
        expect(typeof TiledImage.computeVisibleTiles, 'private static').toBe('function');
    });

    test('an apply + $.extend subclass (the plugin pattern) works, accessors included', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            function MyImage(this: OpenSeadragon.TiledImage, options: OpenSeadragon.TiledImageInitOptions) {
                (OpenSeadragon.TiledImage as unknown as (this: OpenSeadragon.TiledImage, options: OpenSeadragon.TiledImageInitOptions) => void)
                    .call(this, options);
            }
            OpenSeadragon.extend(MyImage.prototype, OpenSeadragon.TiledImage.prototype);
            const mine = new (MyImage as unknown as new (options: OpenSeadragon.TiledImageInitOptions) => OpenSeadragon.TiledImage)({
                source: image.source,
                viewer: viewer,
                viewport: viewer.viewport,
                tileCache: viewer.tileCache,
                drawer: viewer.drawer,
                imageLoader: viewer.imageLoader,
                opacity: 0.5,
                crossOriginPolicy: 'Anonymous'
            });
            expect.soft(mine.getOpacity(), 'opacity through the copied accessor').toBe(0.5);
            expect.soft(mine.crossOriginPolicy, 'the setter lower-cases').toBe('anonymous');
            let changes = 0;
            mine.addHandler('opacity-change', () => changes++);
            mine.setOpacity(0.25);
            expect.soft([mine.opacity, changes], 'the setter raises opacity-change').toStrictEqual([0.25, 1]);
            expect.soft(mine.getBounds(), 'bounds').toStrictEqual(new OpenSeadragon.Rect(0, 0, 1, 1));
            done();
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('off-screen idle items count as fully loaded for the current view', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('open', function() {
            const image = viewer.world.getItemAt(0);
            // Far outside the home viewport; immediate=true settles springs now.
            image.setPosition(new OpenSeadragon.Point(100, 100), true);
            viewer.world.update(true);
            expect.soft(image.getFullyLoaded(), 'empty draw area marks fully loaded').toBe(true);
            expect.soft(image.hasContentToDraw(), 'drawers skip culled items').toBe(false);
            image.setDrawn();
            expect.soft(image.needsDraw(), 'setDrawn does not keep culled items dirty').toBe(false);

            // Idle frames must not reopen loading while still off-screen.
            viewer.world.update(false);
            expect.soft(image.getFullyLoaded(), 'stays fully loaded while culled').toBe(true);

            // Back into view: the next update with a viewport/item change loads again.
            image.setPosition(new OpenSeadragon.Point(0, 0), true);
            viewer.world.update(true);
            expect.soft(image.getBounds(true).x, 'back at the origin').toBe(0);
            expect.soft(image.hasContentToDraw() || !image.getFullyLoaded(),
                'visible again: either has tiles or is loading them').toBe(true);
            done();
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    describe('computeVisibleTiles (pure, per level)', function() {
        // A 4 x 2 grid of 0.25 tiles: the image is 1 wide and 0.5 high.
        function grid(overrides: Partial<OpenSeadragon.VisibleTilesParams>): OpenSeadragon.VisibleTilesParams {
            return OpenSeadragon.extend({
                area: new OpenSeadragon.Rect(0, 0, 1, 0.5),
                topLeftTile: { x: 0, y: 0 },
                bottomRightTile: { x: 3, y: 1 },
                numTiles: { x: 4, y: 2 },
                flip: false,
                wrapHorizontal: false,
                tileBounds: (x: number, y: number) => new OpenSeadragon.Rect(x * 0.25, y * 0.25, 0.25, 0.25)
            }, overrides);
        }
        const keys = (result: { tiles: { x: number; y: number }[] }) => result.tiles.map(t => t.x + ',' + t.y);

        test('visits columns, then rows, of the corner box; edges count as touching', function() {
            const all = OpenSeadragon.TiledImage.computeVisibleTiles(grid({}));
            expect(keys(all), 'every tile, x outer').toStrictEqual(['0,0', '0,1', '1,0', '1,1', '2,0', '2,1', '3,0', '3,1']);
            // Pinned: the count is that of the corner box without its last row and column
            // (a size hint for the tile array), (3 - 0) * (1 - 0).
            expect(all.total, 'total').toBe(3);

            const edge = OpenSeadragon.TiledImage.computeVisibleTiles(grid({
                area: new OpenSeadragon.Rect(0.25, 0, 0.25, 0.25),
                bottomRightTile: { x: 2, y: 1 }
            }));
            expect(keys(edge), 'tiles sharing an edge with the area are visible').toStrictEqual(['0,0', '0,1', '1,0', '1,1', '2,0', '2,1']);

            const inside = OpenSeadragon.TiledImage.computeVisibleTiles(grid({
                area: new OpenSeadragon.Rect(0.3, 0.05, 0.3, 0.1),
                topLeftTile: { x: 1, y: 0 },
                bottomRightTile: { x: 2, y: 0 }
            }));
            expect(keys(inside), 'inside two tiles').toStrictEqual(['1,0', '2,0']);
            expect(inside.total, 'one row: total 0').toBe(0);
        });

        test('flipped: columns are mirrored, with an extra column (kept in the grid unless wrapping)', function() {
            const flipped = OpenSeadragon.TiledImage.computeVisibleTiles(grid({ flip: true, bottomRightTile: { x: 3, y: 0 },
                area: new OpenSeadragon.Rect(0, 0, 1, 0.2) }));
            expect(keys(flipped), 'mirrored').toStrictEqual(['3,0', '2,0', '1,0', '0,0']);

            const partial = OpenSeadragon.TiledImage.computeVisibleTiles(grid({ flip: true, bottomRightTile: { x: 2, y: 1 } }));
            expect(partial.total, 'one extra column').toBe(3);
            const wrapped = OpenSeadragon.TiledImage.computeVisibleTiles(grid({ flip: true, wrapHorizontal: true }));
            expect(wrapped.total, 'beyond the grid when wrapping').toBe(4);
            expect(keys(wrapped), 'the extra column (x 4 → 7) is outside the area').toStrictEqual(
                ['3,0', '3,1', '2,0', '2,1', '1,0', '1,1', '0,0', '0,1']);
        });

        test('a rotated or zero-size area uses Rect.intersection', function() {
            for (const area of [new OpenSeadragon.Rect(0.4, 0, 0.3, 0.3, 45), new OpenSeadragon.Rect(0.25, 0.1, 0, 0.2)]) {
                const params = grid({ area });
                const expected = [];
                for (let x = 0; x <= 3; x++) {
                    for (let y = 0; y <= 1; y++) {
                        if (area.intersection(params.tileBounds(x, y)) !== null) {
                            expected.push(x + ',' + y);
                        }
                    }
                }
                expect(expected.length, 'some tiles').toBeGreaterThan(0);
                expect(keys(OpenSeadragon.TiledImage.computeVisibleTiles(params)), area.toString()).toStrictEqual(expected);
            }
        });

        test('forEachVisibleTile stops when the visitor returns false', function() {
            const seen = [];
            const result = OpenSeadragon.TiledImage.forEachVisibleTile(grid({}), (x, y, total) => {
                seen.push([x, y, total]);
                return seen.length < 2;
            });
            expect(result, 'stopped').toBe(false);
            expect(seen, 'two visits, with the total').toStrictEqual([[0, 0, 3], [0, 1, 3]]);
            expect(OpenSeadragon.TiledImage.forEachVisibleTile(grid({}), () => undefined), 'not stopped').toBe(true);
        });
    });

});
