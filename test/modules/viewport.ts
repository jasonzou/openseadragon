import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* eslint-disable new-cap */
/* global $, Util, testLog */

describe("viewport", function() {
    let viewer;
    const VIEWER_ID = "example";
    const PREFIX_URL = "/build/openseadragon/images/";
    const SPRING_STIFFNESS = 100; // Faster animation = faster tests
    const EPSILON = 0.0000000001;

     beforeEach(function () {
            Dom.appendTo('<div id="example"></div>', "#test-fixture");

            testLog.reset();

            viewer = OpenSeadragon({
                id:            VIEWER_ID,
                prefixUrl:     PREFIX_URL,
                springStiffness: SPRING_STIFFNESS
            });
        });

     afterEach(function () {
            if (viewer){
                viewer.destroy();
            }

            viewer = null;
        });

    // helpers and constants

    const ZOOM_FACTOR = 2; // the image will be twice as large as the viewer.
    const VIEWER_PADDING = new OpenSeadragon.Point(0.25, 0.25);
    const DZI_PATH = '/test/data/testpattern.dzi';
    const TALL_PATH = '/test/data/tall.dzi';
    const WIDE_PATH = '/test/data/wide.dzi';

    const testZoomLevels = [0.1, 0.2, 0.5, 1, 4, 10];

    const testPoints = [
        new OpenSeadragon.Point(0, 0),
        new OpenSeadragon.Point(0.001, 0.001),
        new OpenSeadragon.Point(0.25, 0.5),
        new OpenSeadragon.Point(0.99, 0.99),
        new OpenSeadragon.Point(1, 1)
    ];

    const testRects = [
        new OpenSeadragon.Rect(0, 0, 0, 0),
        new OpenSeadragon.Rect(0.001, 0.005, 0.001, 0.003),
        new OpenSeadragon.Rect(0.25, 0.25, 0.25, 0.25),
        new OpenSeadragon.Rect(0.999, 0.999, 0.999, 0.999),
        new OpenSeadragon.Rect(1, 1, 1, 1)
    ];

    // Test helper - a lot of these tests loop through a few possible
    // values for zoom levels, and reopen the viewer for each iteration.
    const reopenViewerHelper = function(config) {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        let expected, level, actual;
        let i = 0;
        const openHandler = function(event) {
            const viewport = viewer.viewport;
            expected = config.processExpected(level, expected);
            actual = viewport[config.method]();

            expect.soft(actual, "Test " + config.method + " with zoom level of " + level + ". Expected : " + expected + ", got " + actual).toEqual(expected);
            i++;
            if (i < testZoomLevels.length) {
                level = expected = testZoomLevels[i];
                const viewerConfig = {
                    id:            VIEWER_ID,
                    prefixUrl:     PREFIX_URL,
                    springStiffness: SPRING_STIFFNESS
                };

                if (viewer){
                    viewer.destroy();
                }
                viewerConfig[config.property] = level;
                viewer = OpenSeadragon(viewerConfig);
                viewer.addOnceHandler('open', openHandler);
                viewer.open(DZI_PATH);
            } else {
                done();
            }
        };
        level = expected = testZoomLevels[i];
        const viewerConfig = {
            id: VIEWER_ID,
            prefixUrl: PREFIX_URL,
            springStiffness: SPRING_STIFFNESS
        };

        viewerConfig[config.property] = level;

        if (viewer){
            viewer.destroy();
        }
        viewer = OpenSeadragon(viewerConfig);
        viewer.addOnceHandler('open', openHandler);
        viewer.open(DZI_PATH);
        return promise;
    };

    // Test helper - a lot of these tests loop through a test data
    // array and test different values. This helper does not reopen the viewer.
    const loopingTestHelper = function(config) {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.zoomTo(ZOOM_FACTOR, null, true);

            let orig, expected, actual;
            for (let i = 0; i < config.testArray.length; i++){
                orig = config.getOrig(config.testArray[i], viewport);
                expected = config.getExpected(orig, viewport);
                actual = viewport[config.method](orig);
                if(config.compare) {
                    config.compare(
                        actual,
                        expected,
                        1e-15,
                        "Correctly converted coordinates " + orig
                    );
                } else {
                    expect.soft(actual, "Correctly converted coordinates " + orig).toEqual(expected);
                }

            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        return promise;
    };

    function assertPointsEquals(actual, expected, variance, message) {
        Util.assertPointsEquals(actual, expected, variance, message);
    }

// Tests start here.

    test('getContainerSize', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.zoomTo(ZOOM_FACTOR, null, true);

            expect.soft(viewport.getContainerSize(), "Test container size").toEqual(new OpenSeadragon.Point(500, 500));
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('getAspectRatio', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.zoomTo(ZOOM_FACTOR, null, true);

            expect.soft(viewport.getAspectRatio(), "Test aspect ratio").toBe(1);
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('getMinZoomDefault', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            expect.soft(viewport.getMinZoom(), "Test default min zoom level").toBe(0.9);
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('getMaxZoomDefault', async function() {
    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            expect.soft(viewport.getMaxZoom(), "Test default max zoom level").toBe(2.2);
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
    await finished;
    });

    test('getMinZoom', function() {
        return reopenViewerHelper({
            property: 'minZoomLevel',
            method: 'getMinZoom',
            processExpected: function(level, expected){
                if(level === 0) { // 0 means use the default
                    expected = 0.9;
                }
                // A minZoomLevel above the home zoom is used as is (allowed since
                // e4c3dfc8, 2015); the clamp to 1 this test used to expect is gone.
                return expected;
            }
        });
    });

    test('getMaxZoom', function() {
        return reopenViewerHelper({
            property: 'maxZoomLevel',
            method: 'getMaxZoom',
            processExpected: function(level, expected) {
                if(level === 0){ // 0 means use the default
                    expected = 2.2;
                } else if(level < 1){
                    expected = 1; // max zoom won't go smaller than 1.
                }
                return expected;
            }

        });
    });

    test('getHomeBounds', function() {
        return reopenViewerHelper({
            property: 'defaultZoomLevel',
            method: 'getHomeBounds',
            processExpected: function(level, expected) {
                const sideLength = 1.0 / viewer.defaultZoomLevel;  // it's a square in this case
                const position = 0.5 - (sideLength / 2.0);
                return new OpenSeadragon.Rect(position, position, sideLength, sideLength);
            }
        });
    });

    test('getHomeBoundsNoRotate with rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function openHandler() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.setRotation(-675, true);
            Util.assertRectangleEquals(
                viewport.getHomeBoundsNoRotate(),
                new OpenSeadragon.Rect(
                    (1 - Math.sqrt(2)) / 2,
                    (1 - Math.sqrt(2)) / 2,
                    Math.sqrt(2),
                    Math.sqrt(2)),
                0.00000001,
                "Test getHomeBoundsNoRotate with degrees = -675");
            done();
        }
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('getHomeBounds with rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function openHandler() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.setRotation(-675, true);
            Util.assertRectangleEquals(
                viewport.getHomeBounds(),
                new OpenSeadragon.Rect(
                    0.5,
                    -0.5,
                    Math.sqrt(2),
                    Math.sqrt(2),
                    45),
                0.00000001,
                "Test getHomeBounds with degrees = -675");
            done();
        }
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('getHomeBoundsWithMultiImages', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function openHandler() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(0, 0, 4, 4),
                viewport.getHomeBounds(),
                0.00000001,
                "Test getHomeBoundsWithMultiImages");
            done();
        }
        viewer.addHandler('open', openHandler);
        viewer.open([{
                tileSource: DZI_PATH,
                x: 0,
                y: 0,
                width: 2
        }, {
                tileSource: DZI_PATH,
                x: 3,
                y: 3,
                width: 1
        }]);
        await finished;
    });

    test('getHomeBoundsWithMultiImagesAndClipping', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        function openHandler() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(1, 1, 4, 4),
                viewport.getHomeBounds(),
                0.00000001,
                "Test getHomeBoundsWithMultiImagesAndClipping");
            done();
        }
        viewer.addHandler('open', openHandler);
        viewer.open([{
                tileSource: DZI_PATH,
                x: 0,
                y: 0,
                width: 2,
                clip: new OpenSeadragon.Rect(500, 500, 500, 500)
        }, {
                tileSource: DZI_PATH,
                x: 4,
                y: 4,
                width: 1
        }]);
        await finished;
    });

    test('getHomeZoom', function() {
        return reopenViewerHelper({
            property: 'defaultZoomLevel',
            method: 'getHomeZoom',
            processExpected: function(level, expected){
                // If the default zoom level is set to 0, then we expect the home zoom to be 1.
                if(expected === 0){
                    expected = 1;
                }
                return expected;
            }
        });
    });

    // I don't use the helper for this one because it sets a couple more
    // properties that would need special casing.
    test('getHomeZoomWithHomeFillsViewer', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let i = 0;
        const openHandler = function(event) {
            const viewport = viewer.viewport;
            viewport.zoomTo(ZOOM_FACTOR, null, true);

            expect.soft(viewport.getHomeZoom(), "Test getHomeZoom with homeFillsViewer = true and default zoom level of " + testZoomLevels[i]).toBe(testZoomLevels[i]);
            i++;
            if (i < testZoomLevels.length) {
                if (viewer){
                    viewer.destroy();
                }
                viewer = OpenSeadragon({
                    id: VIEWER_ID,
                    prefixUrl: PREFIX_URL,
                    springStiffness: SPRING_STIFFNESS,
                    defaultZoomLevel: testZoomLevels[i],
                    homeFillsViewer: true
                });
                viewer.addOnceHandler('open', openHandler);
                viewer.open(TALL_PATH);  // use a different image for homeFillsViewer
            } else {
                done();
            }
        };
        if (viewer){
            viewer.destroy();
        }
        viewer = OpenSeadragon({
            id: VIEWER_ID,
            prefixUrl: PREFIX_URL,
            springStiffness: SPRING_STIFFNESS,
            defaultZoomLevel: testZoomLevels[i],
            homeFillsViewer: true
        });
        viewer.addOnceHandler('open', openHandler);
        viewer.open(TALL_PATH); // use a different image for homeFillsViewer
        await finished;
    });

    test('resetContentSize', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for(let i = 0; i < testRects.length; i++){
                const rect = testRects[i].times(viewport.getContainerSize());
                viewport.resetContentSize(rect.getSize());
                expect.soft(viewport._contentSize, "Reset content size correctly.").toEqual(rect.getSize());
            }
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('goHome', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            // zoom/pan somewhere
            viewport.zoomTo(ZOOM_FACTOR, true);

            viewport.goHome(true);
            expect.soft(viewport.getBounds(), "Went home.").toEqual(viewport.getHomeBounds());
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('ensureVisible', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            // zoom/pan so that the image is out of view
            viewport.zoomTo(ZOOM_FACTOR * -50, true);
            viewport.panBy(new OpenSeadragon.Point(5000, 5000), null, true);

            viewport.ensureVisible(true);
            const bounds = viewport.getBounds();
            expect.soft(bounds.getSize().x > 1 && bounds.getSize().y > 1, "Moved viewport so that image is visible.").toBeTruthy();
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('applyConstraints', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.fitBounds(new OpenSeadragon.Rect(1, 1, 1, 1), true);
            viewport.visibilityRatio = 0.3;
            viewport.applyConstraints(true);
            const bounds = viewport.getBounds();
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(0.7, 0.7, 1, 1),
                bounds,
                EPSILON,
                "Viewport.applyConstraints should move viewport.");

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('applyConstraints flipped', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            viewport.fitBounds(new OpenSeadragon.Rect(1, 1, 1, 1), true);
            viewport.visibilityRatio = 0.3;
            viewport.applyConstraints(true);
            const bounds = viewport.getBounds();
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(0.7, 0.7, 1, 1),
                bounds,
                EPSILON,
                "Viewport.applyConstraints should move flipped viewport.");

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('applyConstraints with visibilityRatio = 1 shouldn\'t bounce around', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.visibilityRatio = 1;
            viewport.zoomTo(0.5, undefined, true);
            viewport.panBy(new OpenSeadragon.Point(0.75, 0), true);
            viewport.applyConstraints(true);
            const bounds = viewport.getBounds();
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(0, 1, 2, 2),
                bounds,
                EPSILON,
                "Viewport.applyConstraints should move viewport to the center, not to a side.");
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(TALL_PATH);
        await finished;
    });

    test('applyConstraints with rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.setRotation(45, true);
            viewport.fitBounds(new OpenSeadragon.Rect(1, 1, 1, 1), true);
            viewport.applyConstraints(true);
            const bounds = viewport.getBounds();
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(1.0, 0.0, Math.sqrt(2), Math.sqrt(2), 45),
                bounds,
                EPSILON,
                "Viewport.applyConstraints with rotation should move viewport.");

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('applyConstraints flipped with rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);
            viewport.setRotation(45, true);

            viewport.fitBounds(new OpenSeadragon.Rect(1, 1, 1, 1), true);
            viewport.applyConstraints(true);
            const bounds = viewport.getBounds();
            Util.assertRectangleEquals(
                new OpenSeadragon.Rect(1.0, 0.0, Math.sqrt(2), Math.sqrt(2), 45),
                bounds,
                EPSILON,
                "Viewport.applyConstraints flipped and with rotation should move viewport.");

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    // Fit bounds tests
    const testRectsFitBounds = [
        new OpenSeadragon.Rect(0, -0.75, 0.5, 1),
        new OpenSeadragon.Rect(0.5, 0, 0.5, 0.8),
        new OpenSeadragon.Rect(0.75, 0.75, 0.5, 0.5),
        new OpenSeadragon.Rect(-0.3, -0.3, 0.5, 0.5),
        new OpenSeadragon.Rect(0.5, 0.25, Math.sqrt(0.125), Math.sqrt(0.125), 45)
    ];

    const expectedRectsFitBounds = [
        new OpenSeadragon.Rect(-0.25, -0.75, 1, 1),
        new OpenSeadragon.Rect(0.35, 0, 0.8, 0.8),
        new OpenSeadragon.Rect(0.75, 0.75, 0.5, 0.5),
        new OpenSeadragon.Rect(-0.3, -0.3, 0.5, 0.5),
        new OpenSeadragon.Rect(0.25, 0.25, 0.5, 0.5)
    ];

    const expectedRectsFitBoundsWithRotation = [
        new OpenSeadragon.Rect(
            0.25,
            -1,
            Math.sqrt(0.125) + Math.sqrt(0.5),
            Math.sqrt(0.125) + Math.sqrt(0.5),
            45),
        new OpenSeadragon.Rect(
            0.75,
            -0.25,
            Math.sqrt(0.125) + Math.sqrt(8 / 25),
            Math.sqrt(0.125) + Math.sqrt(8 / 25),
            45),
        new OpenSeadragon.Rect(
            1,
            0.5,
            Math.sqrt(0.125) * 2,
            Math.sqrt(0.125) * 2,
            45),
        new OpenSeadragon.Rect(
            -0.05,
            -0.55,
            Math.sqrt(0.125) * 2,
            Math.sqrt(0.125) * 2,
            45),
        new OpenSeadragon.Rect(
            0.5,
            0.25,
            Math.sqrt(0.125),
            Math.sqrt(0.125),
            45)
    ];

    const expectedRectsFitBoundsWithConstraints = [
        new OpenSeadragon.Rect(-0.25, -0.5, 1, 1),
        new OpenSeadragon.Rect(0.35, 0, 0.8, 0.8),
        new OpenSeadragon.Rect(0.75, 0.75, 0.5, 0.5),
        new OpenSeadragon.Rect(-0.25, -0.25, 0.5, 0.5),
        new OpenSeadragon.Rect(0.25, 0.25, 0.5, 0.5)
    ];

    test('fitBounds', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for(let i = 0; i < testRectsFitBounds.length; i++){
                const rect = testRectsFitBounds[i];
                viewport.fitBounds(rect, true);
                expect.soft(viewport.getBounds(), "Fit bounds correctly.").toEqual(expectedRectsFitBounds[i]);
            }
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('fitBounds with viewport rotation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.setRotation(45, true);

            for(let i = 0; i < testRectsFitBounds.length; i++){
                const rect = testRectsFitBounds[i];
                viewport.fitBounds(rect, true);
                Util.assertRectangleEquals(
                    viewport.getBounds(),
                    expectedRectsFitBoundsWithRotation[i],
                    EPSILON,
                    "Fit bounds correctly."
                );
            }
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('fitBoundsWithConstraints', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.zoomTo(ZOOM_FACTOR, null, true);
            for(let i = 0; i < testRectsFitBounds.length; i++){
                const rect = testRectsFitBounds[i];

                viewport.fitBoundsWithConstraints(rect, true);
                expect.soft(viewport.getBounds(), "Fit bounds correctly.").toEqual(expectedRectsFitBoundsWithConstraints[i]);
            }
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('fitBounds with almost same zoom', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            const viewport = viewer.viewport;
            const rect1 = new OpenSeadragon.Rect(0, 0, 1, 1);
            viewport.fitBounds(rect1, true);
            Util.assertRectangleEquals(rect1, viewport.getBounds(), 1e-6,
                'Bounds should be ' + rect1);

            // Zoom and pan
            const rect2 = new OpenSeadragon.Rect(1, 1, 1 + 1e-8, 1 + 1e-8);
            viewport.fitBounds(rect2);
            Util.assertRectangleEquals(rect2, viewport.getBounds(), 1e-6,
                'Bounds should be ' + rect2);
            done();
        };
        viewer.addOnceHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('fitBounds with big rectangle', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function() {
            const viewport = viewer.viewport;
            const rect1 = new OpenSeadragon.Rect(0, 0, 1e9, 1e9);
            viewport.fitBounds(rect1, true);
            Util.assertRectangleEquals(rect1, viewport.getBounds(), 1e-6,
                'Bounds should be ' + rect1);

            // Zoom and pan
            const rect2 = new OpenSeadragon.Rect(1, 1, 2e9, 2e9);
            viewport.fitBounds(rect2);
            Util.assertRectangleEquals(rect2, viewport.getBounds(), 1e-6,
                'Bounds should be ' + rect2);
            done();
        };
        viewer.addOnceHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('fitHorizontally', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.fitHorizontally(true);
            expect.soft(viewport.getBounds(), "Viewport fit a tall image horizontally.").toEqual(new OpenSeadragon.Rect(0, 1.5, 1, 1));
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(TALL_PATH);
        await finished;
    });

    test('fitVertically', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;
            viewport.fitVertically(true);
            expect.soft(viewport.getBounds(), "Viewport fit a wide image vertically.").toEqual(new OpenSeadragon.Rect(0.375, 0, 0.25, 0.25));
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(WIDE_PATH);
        await finished;
    });
    // End fitBounds tests.

    test('panBy', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for (let i = 0; i < testPoints.length; i++){
                const expected = viewport.getCenter().plus(testPoints[i]);
                viewport.panBy(testPoints[i], true);
                expect.soft(viewport.getCenter(), "Panned by the correct amount.").toEqual(expected);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('panBy flipped', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            for (let i = 0; i < testPoints.length; i++){
                const expected = viewport.getCenter().plus(testPoints[i]);
                viewport.panBy(testPoints[i], true);
                expect.soft(viewport.getCenter(), "Panned flipped by the correct amount.").toEqual(expected);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('panTo', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for (let i = 0; i < testPoints.length; i++){
                viewport.panTo(testPoints[i], true);
                expect.soft(viewport.getCenter(), "Panned to the correct location.").toEqual(testPoints[i]);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('panTo flipped', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            for (let i = 0; i < testPoints.length; i++){
                viewport.panTo(testPoints[i], true);
                expect.soft(viewport.getCenter(), "Panned flipped to the correct location.").toEqual(testPoints[i]);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomBy no ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for (let i = 0; i < testZoomLevels.length; i++) {
                const previousZoom = viewport.getZoom();
                viewport.zoomBy(testZoomLevels[i], null, true);
                expect.soft(viewport.getZoom(), "Zoomed by the correct amount.").toBeCloseTo(previousZoom * testZoomLevels[i], 12);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomBy with ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            const expectedCenters = [
                new OpenSeadragon.Point(5, 5),
                new OpenSeadragon.Point(6.996, 6.996),
                new OpenSeadragon.Point(7.246, 6.996),
                new OpenSeadragon.Point(7.246, 6.996),
                new OpenSeadragon.Point(7.621, 7.371),
                new OpenSeadragon.Point(7.621, 7.371),
            ];

            for (let i = 0; i < testZoomLevels.length; i++) {
                const previousZoom = viewport.getZoom();
                viewport.zoomBy(testZoomLevels[i], testPoints[i], true);
                expect.soft(viewport.getZoom(), "Zoomed by the correct amount.").toBeCloseTo(previousZoom * testZoomLevels[i], 12);
                assertPointsEquals(
                    viewport.getCenter(),
                    expectedCenters[i],
                    1e-14,
                    "Panned to the correct location."
                );
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomBy flipped with ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            const expectedFlippedCenters = [
                new OpenSeadragon.Point(5, 5),
                new OpenSeadragon.Point(6.996, 6.996),
                new OpenSeadragon.Point(7.246, 6.996),
                new OpenSeadragon.Point(7.246, 6.996),
                new OpenSeadragon.Point(7.621, 7.371),
                new OpenSeadragon.Point(7.621, 7.371),
            ];

            for (let i = 0; i < testZoomLevels.length; i++) {
                const previousZoom = viewport.getZoom();
                viewport.zoomBy(testZoomLevels[i], testPoints[i], true);
                expect.soft(viewport.getZoom(), "Zoomed flipped by the correct amount.").toBeCloseTo(previousZoom * testZoomLevels[i], 12);
                assertPointsEquals(
                    expectedFlippedCenters[i],
                    viewport.getCenter(),
                    1e-6,
                    "Panned flipped to the correct location."
                );
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomTo no ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for (let i = 0; i < testZoomLevels.length; i++) {
                viewport.zoomTo(testZoomLevels[i], null, true);
                expect.soft(viewport.getZoom(), "Zoomed to the correct level.").toEqual(testZoomLevels[i]);
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomTo with ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            const expectedCenters = [
                new OpenSeadragon.Point(5, 5),
                new OpenSeadragon.Point(4.7505, 4.7505),
                new OpenSeadragon.Point(4.6005, 4.7505),
                new OpenSeadragon.Point(4.8455, 4.9955),
                new OpenSeadragon.Point(5.2205, 5.3705),
                new OpenSeadragon.Point(5.2205, 5.3705),
            ];

            for (let i = 0; i < testZoomLevels.length; i++) {
                viewport.zoomTo(testZoomLevels[i], testPoints[i], true);
                expect.soft(viewport.getZoom(), "Zoomed to the correct level.").toEqual(testZoomLevels[i]);
                assertPointsEquals(
                    expectedCenters[i],
                    viewport.getCenter(),
                    1e-14,
                    "Panned to the correct location."
                );
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('zoomTo flipped with ref point', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            const expectedFlippedCenters = [
                new OpenSeadragon.Point(5, 5),
                new OpenSeadragon.Point(4.7505, 4.7505),
                new OpenSeadragon.Point(4.6005, 4.7505),
                new OpenSeadragon.Point(4.8455, 4.9955),
                new OpenSeadragon.Point(5.2205, 5.3705),
                new OpenSeadragon.Point(5.2205, 5.3705),
            ];

            for (let i = 0; i < testZoomLevels.length; i++) {
                viewport.zoomTo(testZoomLevels[i], testPoints[i], true);
                expect.soft(viewport.getZoom(), "Zoomed flipped to the correct level.").toEqual(testZoomLevels[i]);
                assertPointsEquals(
                    expectedFlippedCenters[i],
                    viewport.getCenter(),
                    1e-14,
                    "Panned flipped to the correct location."
                );
            }

            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('rotation', async function(){
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            expect.soft(viewport.getRotation(), "Original rotation should be 0 degrees").toEqual(0);
            viewport.setRotation(90, true);
            expect.soft(viewport.getRotation(), "Rotation should be 90 degrees").toEqual(90);
            viewport.setRotation(-75, true);
            expect.soft(viewport.getRotation(), "Rotation should be -75 degrees").toEqual(-75);

            viewport.setRotation(0, true);
            expect.soft(viewport.getRotation(true), 'viewport has default current rotation').toBe(0);
            expect.soft(viewport.getRotation(false), 'viewport has default target rotation').toBe(0);

            viewport.setRotation(33);
            expect.soft(viewport.getRotation(true), 'current rotation is not changed').toBe(0);
            expect.soft(viewport.getRotation(false), 'target rotation is set correctly').toBe(33);

            viewport.setRotation(200, true);
            expect.soft(viewport.getRotation(true), 'current rotation is set correctly').toBe(200);
            expect.soft(viewport.getRotation(false), 'target rotation is set correctly').toBe(200);

            done();
        };

        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('rotation (flipped)', async function(){
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            viewport.setFlip(true);

            expect.soft(viewport.getRotation(), "Original flipped rotation should be 0 degrees").toEqual(0);
            viewport.setRotation(90, true);
            expect.soft(viewport.getRotation(), "Flipped rotation should be 90 degrees").toEqual(90);
            viewport.setRotation(-75, true);
            expect.soft(viewport.getRotation(), "Flipped rotation should be -75 degrees").toEqual(-75);

            done();
        };

        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('resize', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            const viewport = viewer.viewport;

            for(let i = 0; i < testPoints.length; i++){
                const newSize = testPoints[i].times(viewer.source.dimensions.x);
                viewport.resize(newSize);
                expect.soft(viewport.getContainerSize(), "Viewport resized successfully.").toEqual(newSize);
            }
            done();
        };
        viewer.addHandler('open', openHandler);
        viewer.open(DZI_PATH);
        await finished;
    });

    test('deltaPixelsFromPoints', function() {
         loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport){
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport){
                return orig.times(viewport.getContainerSize().x * ZOOM_FACTOR);
            },
            method: 'deltaPixelsFromPoints'
        });
    });

    test('deltaPointsFromPixels', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewport.getContainerSize().x);
            },
            getExpected: function(orig, viewport) {
                return orig.divide(viewport.getContainerSize().x * ZOOM_FACTOR);
            },
            method: 'deltaPointsFromPixels'
        });
    });

    test('pixelFromPoint', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                return orig.plus(VIEWER_PADDING).times(viewport.getContainerSize().x * ZOOM_FACTOR).minus(viewport.getContainerSize());
            },
            method: 'pixelFromPoint'
        });
    });

    test('pointFromPixel', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewport.getContainerSize().x);
            },
            getExpected: function(orig, viewport) {
                return orig.divide(viewer.source.dimensions.x).plus(VIEWER_PADDING);
            },
            method: 'pointFromPixel'
        });
    });

    test('viewportToImageCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewport.getContainerSize().x);
            },
            getExpected: function(orig, viewport) {
                return orig.divide(viewer.source.dimensions.x);
            },
            method: 'imageToViewportCoordinates',
            compare: assertPointsEquals
        });
    });

    test('imageToViewportCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                return orig.divide(ZOOM_FACTOR * viewport.getContainerSize().x);
            },
            method: 'imageToViewportCoordinates',
            compare: assertPointsEquals
        });
    });
    test('imageToViewportRectangle', function() {
        return loopingTestHelper({
            testArray: testRects,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                return new OpenSeadragon.Rect(
                    orig.x / viewer.source.dimensions.x,
                    orig.y / viewer.source.dimensions.x,
                    orig.width / viewer.source.dimensions.x,
                    orig.height / viewer.source.dimensions.x
                );
            },
            method: 'imageToViewportRectangle',
            compare: assertPointsEquals
        });
    });

    test('viewportToImageRectangle', function() {
        return loopingTestHelper({
            testArray: testRects,
            getOrig: function(el, viewport) {
                return el.times(viewport.getContainerSize().x);
            },
            getExpected: function(orig, viewport) {
                return new OpenSeadragon.Rect(
                    orig.x * viewer.source.dimensions.x,
                    orig.y * viewer.source.dimensions.x,
                    orig.width * viewer.source.dimensions.x,
                    orig.height * viewer.source.dimensions.x
                );
            },
            method: 'viewportToImageRectangle'
        });
    });

    test('viewerElementToImageCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewport.getContainerSize().x);
            },
            getExpected: function(orig, viewport) {
                return orig.plus(viewport.getContainerSize().divide(2));
            },
            method: 'viewerElementToImageCoordinates'
        });
    });

    test('imageToViewerElementCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                return orig.minus(viewport.getContainerSize().divide(2));
            },
            method: 'imageToViewerElementCoordinates'
        });
    });

    test('windowToImageCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                const windowBoundary = Math.min(window.innerWidth, window.innerHeight);
                return el.times(windowBoundary);
            },
            getExpected: function(orig, viewport) {
                const posPoint = OpenSeadragon.getElementOffset(viewer.container);
                return orig.minus(posPoint).divide(viewport.getContainerSize().x * ZOOM_FACTOR).plus(VIEWER_PADDING);
            },
            method: 'windowToViewportCoordinates'
        });
    });

    test('imageToWindowCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                const posPoint = OpenSeadragon.getElementOffset(viewer.container);
                return orig.plus(posPoint).minus(VIEWER_PADDING.times(viewport.getContainerSize().x * ZOOM_FACTOR));
            },
            method: 'imageToWindowCoordinates'
        });
    });

    test('windowToViewportCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                const windowBoundary = Math.min(window.innerWidth, window.innerHeight);
                return el.times(windowBoundary);
            },
            getExpected: function(orig, viewport) {
                const posPoint = OpenSeadragon.getElementOffset(viewer.container);
                return orig.minus(posPoint).divide(viewport.getContainerSize().x * ZOOM_FACTOR).plus(VIEWER_PADDING);
            },
            method: 'windowToViewportCoordinates'
        });
    });

    test('viewportToWindowCoordinates', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el.times(viewer.source.dimensions.x);
            },
            getExpected: function(orig, viewport) {
                const posPoint = OpenSeadragon.getElementOffset(viewer.container);
                return orig.minus(VIEWER_PADDING).times(viewport.getContainerSize().x * ZOOM_FACTOR).plus(posPoint);
            },
            method: 'viewportToWindowCoordinates'
        });
    });

    test('viewportToImageZoom', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el;
            },
            getExpected: function(orig, viewport) {
                return orig / ZOOM_FACTOR;
            },
            method: 'viewportToImageZoom'
        });
    });

    test('imageToViewportZoom', function() {
        return loopingTestHelper({
            testArray: testPoints,
            getOrig: function(el, viewport) {
                return el;
            },
            getExpected: function(orig, viewport) {
                return orig * ZOOM_FACTOR;
            },
            method: 'imageToViewportZoom'
        });
    });

    test('toggleFlipState', async function() {
      const { promise: finished, resolve: done } = Promise.withResolvers<void>();
      const openHandler = function(event) {
          viewer.removeHandler('open', openHandler);
          const viewport = viewer.viewport;

          expect.soft(viewport.getFlip(), "Get original flip state should be false").toStrictEqual(false);

          viewport.toggleFlip();
          expect.soft(viewport.getFlip(), "Toggling flip state variable, viewport should be true").toStrictEqual(true);

          viewport.toggleFlip();
          expect.soft(viewport.getFlip(), "Toggling back flip state variable, viewport should be false again").toStrictEqual(false);

          done();
      };
      viewer.addHandler('open', openHandler);
      viewer.open(DZI_PATH);
      await finished;
    });

    test('setFlipState', async function() {
      const { promise: finished, resolve: done } = Promise.withResolvers<void>();
      const openHandler = function(event) {
          viewer.removeHandler('open', openHandler);
          const viewport = viewer.viewport;

          expect.soft(viewport.getFlip(), "Get original flip state should be false").toStrictEqual(false);

          viewport.setFlip(true);
          expect.soft(viewport.getFlip(), "Setting flip state variable should be true").toStrictEqual(true);

          viewport.setFlip(false);
          expect.soft(viewport.getFlip(), "Unsetting flip state variable, viewport should be false again").toStrictEqual(false);

          done();
      };
      viewer.addHandler('open', openHandler);
      viewer.open(DZI_PATH);
      await finished;
    });

    test('setMaxZoomPixelRatio', async function() {
      const { promise: finished, resolve: done } = Promise.withResolvers<void>();
      const openHandler = function(event) {
          viewer.removeHandler('open', openHandler);
          const viewport = viewer.viewport;

          for (let i = 0; i < testZoomLevels.length; i++) {
              viewport.setMaxZoomPixelRatio(testZoomLevels[i])
              expect.soft(viewport.getMaxZoomPixelRatio(), "Max zoom pixel ratio is set correctly.").toBe(testZoomLevels[i]);
          }

          viewport.zoomTo(viewport.getMaxZoom())
          viewport.setMaxZoomPixelRatio(testZoomLevels[0], true)
          expect.soft(viewport.getZoom(), "Zoom should be adjusted to max zoom level.").toBe(viewport.getMaxZoom());

          done();
      };
      viewer.addHandler('open', openHandler);
      viewer.open(DZI_PATH);
      await finished;
    });

    test('standalone: options, the deprecated positional form and degrees accessor', function() {
        const viewport = new OpenSeadragon.Viewport({
            containerSize: new OpenSeadragon.Point(400, 300),
            margins: { left: 20, right: 30 },
            config: { visibilityRatio: 0.25 },
            degrees: 0
        });
        expect(viewport.viewer, 'no viewer').toBe(null);
        expect(viewport.visibilityRatio, 'config merged').toBe(0.25);
        expect(viewport.getMargins(), 'margins').toStrictEqual({ left: 20, top: 0, right: 30, bottom: 0 });
        expect(viewport._containerInnerSize, 'inner size').toStrictEqual(new OpenSeadragon.Point(350, 300));
        expect(viewport.getHomeZoom(), 'home zoom fits the square content').toBe(300 / 350);
        expect(viewport.springStiffness, 'defaults').toBe(OpenSeadragon.DEFAULT_SETTINGS.springStiffness);

        // The constraint flags are set on the returned Rect.
        viewport.panTo(new OpenSeadragon.Point(10, 10), true);
        const constrained = viewport.getConstrainedBounds();
        expect([constrained.xConstrained, constrained.yConstrained, constrained.constraintApplied], 'flags')
            .toStrictEqual([true, true, true]);
        viewport.goHome(true);
        expect(viewport.getConstrainedBounds().constraintApplied, 'at home').toBe(false);

        // Rotation needs a viewer whose drawer can rotate; without one it is ignored.
        expect(viewport.rotateTo(90, null, true), 'chainable').toBe(viewport);
        testLog.reset();
        expect(viewport.degrees, 'degrees reads getRotation').toBe(0);

        const positional = new OpenSeadragon.Viewport(new OpenSeadragon.Point(200, 100), new OpenSeadragon.Point(1, 1),
            { wrapHorizontal: true });
        expect(positional.containerSize, 'containerSize').toStrictEqual(new OpenSeadragon.Point(200, 100));
        expect(positional.wrapHorizontal, 'config').toBe(true);
        expect(positional.getAspectRatio(), 'aspect').toBe(2);

        // Pinned, not fixed: without a degrees option the rotation spring
        // starts at Spring's fallback, 1 (the Viewer always passes degrees).
        expect(positional.getRotation(), 'rotation without degrees').toBe(1);
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const Viewport = OpenSeadragon.Viewport;
        const keys = Object.keys(Viewport.prototype);
        expect(keys[0], 'the deprecated accessor first, as in the prototype literal').toBe('degrees');
        expect(keys.length, 'every method enumerable').toBeGreaterThan(75);
        for (const name of ['getZoom', 'zoomTo', '_fitBounds', '_applyBoundaryConstraints', 'viewportToImageZoom', 'setMaxZoomPixelRatio']) {
            expect(keys, name).toContain(name);
        }
        const descriptor = Object.getOwnPropertyDescriptor(Viewport.prototype, 'degrees');
        expect(descriptor.enumerable, 'degrees enumerable').toBe(true);
        expect(typeof descriptor.get, 'getter').toBe('function');
        expect(Viewport.prototype.constructor, 'prototype.constructor').toBe(Viewport);
        expect(Object.getOwnPropertyDescriptor(Viewport.prototype, 'constructor').enumerable,
            'constructor not enumerable').toBe(false);

        // An apply + $.extend subclass (the plugin pattern) works, accessor included.
        function MyViewport(this: OpenSeadragon.Viewport, options: OpenSeadragon.ViewportOptions) {
            (Viewport as unknown as (this: OpenSeadragon.Viewport, options: OpenSeadragon.ViewportOptions) => void).call(this, options);
        }
        OpenSeadragon.extend(MyViewport.prototype, Viewport.prototype);
        const mine = new (MyViewport as unknown as new (options: OpenSeadragon.ViewportOptions) => OpenSeadragon.Viewport)({
            containerSize: new OpenSeadragon.Point(100, 100),
            degrees: 0
        });
        expect(mine.getZoom(), 'constructed and at home').toBe(1);
        expect(mine.degrees, 'the accessor was copied').toBe(0);
    });

});
