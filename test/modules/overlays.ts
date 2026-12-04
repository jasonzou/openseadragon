import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global Util, $, console, testLog */

describe("Overlays", function() {
    let viewer;
    // jQuery.position can give results quite different than what set in style.left
    const epsilon = 1;

    beforeEach(function() {
        const example = Dom.appendTo('<div id="example-overlays"></div>', "#test-fixture");
        const fixedOverlay = Dom.appendTo('<div id="fixed-overlay"></div>', example);
        Dom.setSize(fixedOverlay, 70, Dom.size(fixedOverlay).height);
        Dom.setSize(fixedOverlay, Dom.size(fixedOverlay).width, 60);

        testLog.reset();
    });

    afterEach(function() {
        resetTestVariables();

        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    const resetTestVariables = function() {
        if (viewer){
            const errors = viewer.drawer._numGlMaxTextureErrors;
            if(errors > 0){
                console.log('Number of times MAX_TEXTURE_IMAGE_UNITS had a bad value:', errors);
            }
            viewer.destroy();
        }
    };

    function waitForViewer(handler, count?) {
        if (typeof count !== "number") {
            count = 0;
        }
        const ready = viewer.isOpen() &&
            viewer.drawer !== null &&
            !viewer.world.needsDraw() &&
            Util.equalsWithVariance(viewer.viewport.getBounds(true).x,
                viewer.viewport.getBounds().x, 0.000) &&
            Util.equalsWithVariance(viewer.viewport.getBounds(true).y,
                viewer.viewport.getBounds().y, 0.000) &&
            Util.equalsWithVariance(viewer.viewport.getBounds(true).width,
                viewer.viewport.getBounds().width, 0.000);

        if (ready) {
            handler();
        } else if (count < 50) {
            count++;
            setTimeout(function() {
                waitForViewer(handler, count);
            }, 100);
        } else {
            console.log("waitForViewer:" + viewer.isOpen( ) + ":" + viewer.drawer +
                ":" + viewer.world.needsDraw());
            handler();
        }
    }

    test('Overlays via viewer options', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: ['/test/data/testpattern.dzi', '/test/data/testpattern.dzi'],
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: 0.1,
                    y: 0.4,
                    width: 0.09,
                    height: 0.09,
                    id: "overlay"
                }]
        });
        viewer.addHandler('open', openHandler);

        function openHandler() {
            viewer.removeHandler('open', openHandler);

            expect.soft(viewer.overlays.length, "Global overlay should be added.").toBe(1);
            expect.soft(viewer.currentOverlays.length, "Global overlay should be open.").toBe(1);

            viewer.addHandler('open', openPageHandler);
            viewer.goToPage(1);
        }

        function openPageHandler() {
            viewer.removeHandler('open', openPageHandler);

            expect.soft(viewer.overlays.length, "Global overlay should stay after page switch.").toBe(1);
            expect.soft(viewer.currentOverlays.length, "Global overlay should re-open after page switch.").toBe(1);

            viewer.addHandler('close', closeHandler);
            viewer.close();
        }

        function closeHandler() {
            viewer.removeHandler('close', closeHandler);

            expect.soft(viewer.overlays.length, "Global overlay should not be removed on close.").toBe(1);
            expect.soft(viewer.currentOverlays.length, "Global overlay should be closed on close.").toBe(0);

            done();
        }
        await finished;
    });

    test('Page Overlays via viewer options', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: [{
                    // @ts-expect-error -- types/index.d.ts: tileSources lacks the inline DZI ({ Image: ... }) form
                    Image: {
                        xmlns: "http://schemas.microsoft.com/deepzoom/2008",
                        Url: "/test/data/testpattern_files/",
                        Format: "jpg",
                        Overlap: "1",
                        TileSize: "254",
                        Size: {
                            Width: 1000,
                            Height: 1000
                        }
                    },
                    overlays: [{
                            x: 0.1,
                            y: 0.4,
                            width: 0.09,
                            height: 0.09,
                            id: "overlay"
                        }]
                }, {
                    // @ts-expect-error -- types/index.d.ts: tileSources lacks the inline DZI ({ Image: ... }) form
                    Image: {
                        xmlns: "http://schemas.microsoft.com/deepzoom/2008",
                        Url: "/test/data/testpattern_files/",
                        Format: "jpg",
                        Overlap: "1",
                        TileSize: "254",
                        Size: {
                            Width: 1000,
                            Height: 1000
                        }
                    }
                }],
            springStiffness: 100 // Faster animation = faster tests
        });
        viewer.addHandler('open', openHandler);

        function openHandler() {
            viewer.removeHandler('open', openHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "Page overlay should be open.").toBe(1);

            viewer.addHandler('open', openPageHandler);
            viewer.goToPage(1);
        }

        function openPageHandler() {
            viewer.removeHandler('open', openPageHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added after page switch.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "No page overlay should be opened after page switch.").toBe(0);

            viewer.addHandler('close', closeHandler);
            viewer.close();
        }

        function closeHandler() {
            viewer.removeHandler('close', closeHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added on close.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "Page overlay should be closed on close.").toBe(0);

            done();
        }
        await finished;
    });

    test('Overlays via addOverlay method', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: ['/test/data/testpattern.dzi', '/test/data/testpattern.dzi'],
            springStiffness: 100 // Faster animation = faster tests
        });
        viewer.addHandler('open', openHandler);

        function openHandler() {
            viewer.removeHandler('open', openHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "No overlay should be open.").toBe(0);

            const rect = new OpenSeadragon.Rect(0.1, 0.1, 0.1, 0.1);
            const overlay = document.createElement("div");
            overlay.id = "overlay";
            viewer.addOverlay(overlay, rect);
            expect.soft(viewer.overlays.length, "No manual overlay should be added as global overlay.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "A manual overlay should be open.").toBe(1);

            viewer.addHandler('open', openPageHandler);
            viewer.goToPage(1);
        }

        function openPageHandler() {
            viewer.removeHandler('open', openPageHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added after page switch.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "Manual overlay should be removed after page switch.").toBe(0);

            viewer.addHandler('close', closeHandler);
            viewer.close();
        }

        function closeHandler() {
            viewer.removeHandler('close', closeHandler);

            expect.soft(viewer.overlays.length, "No global overlay should be added on close.").toBe(0);
            expect.soft(viewer.currentOverlays.length, "Manual overlay should be removed on close.").toBe(0);

            done();
        }

        await finished;
    });

    test('Overlays size in pixels', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    px: 13,
                    py: 120,
                    width: 124,
                    height: 132,
                    id: "overlay"
                }, {
                    px: 400,
                    py: 500,
                    id: "fixed-overlay",
                    placement: "TOP_LEFT"
                }]
        });

        function checkOverlayPosition(contextMessage) {
            const viewport = viewer.viewport;

            let expPosition = viewport.imageToViewerElementCoordinates(
                new OpenSeadragon.Point(13, 120));
            let actPosition = viewport.pixelFromPoint(viewer.getOverlayById("overlay").position, true);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Y position mismatch " + contextMessage);

            const zoom = viewport.viewportToImageZoom(viewport.getZoom(true));
            const expectedWidth = 124 * zoom;
            const expectedHeight = 132 * zoom;
            Util.assessNumericValue(Dom.size(document.getElementById("overlay")!).width, expectedWidth, epsilon,
                "Width mismatch " + contextMessage);
            Util.assessNumericValue(Dom.size(document.getElementById("overlay")!).height, expectedHeight, epsilon,
                "Height mismatch " + contextMessage);


            expPosition = viewport.imageToViewerElementCoordinates(
                new OpenSeadragon.Point(400, 500));
            actPosition = viewport.pixelFromPoint(viewer.getOverlayById("fixed-overlay").position, true);;
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "Fixed overlay X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Fixed overlay Y position mismatch " + contextMessage);

            Util.assessNumericValue(Dom.size(document.getElementById("fixed-overlay")!).width, 70, epsilon,
                "Fixed overlay width mismatch " + contextMessage);
            Util.assessNumericValue(Dom.size(document.getElementById("fixed-overlay")!).height, 60, epsilon,
                "Fixed overlay height mismatch " + contextMessage);
        }

        waitForViewer(function() {
            checkOverlayPosition("after opening using image coordinates");

            viewer.viewport.zoomBy(1.1).panBy(new OpenSeadragon.Point(0.1, 0.2));
            waitForViewer(function() {
                checkOverlayPosition("after zoom and pan using image coordinates");

                viewer.viewport.goHome();
                waitForViewer(function() {
                    checkOverlayPosition("after goHome using image coordinates");
                    done();
                });
            });

        });
        await finished;
    });

    test('Overlays size in points', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: 0.2,
                    y: 0.1,
                    width: 0.5,
                    height: 0.1,
                    id: "overlay"
                }, {
                    x: 0.5,
                    y: 0.6,
                    id: "fixed-overlay",
                    placement: "TOP_LEFT"
                }]
        });

        function checkOverlayPosition(contextMessage) {
            const viewport = viewer.viewport;

            let expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.2, 0.1));
            let actPosition = viewport.pixelFromPoint(viewer.getOverlayById("overlay").position, true);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Y position mismatch " + contextMessage);

            const expectedSize = viewport.deltaPixelsFromPoints(
                new OpenSeadragon.Point(0.5, 0.1));
            Util.assessNumericValue(Dom.size(document.getElementById("overlay")!).width, expectedSize.x, epsilon,
                "Width mismatch " + contextMessage);
            Util.assessNumericValue(Dom.size(document.getElementById("overlay")!).height, expectedSize.y, epsilon,
                "Height mismatch " + contextMessage);


            expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.5, 0.6));
            actPosition = viewport.pixelFromPoint(viewer.getOverlayById("fixed-overlay").position, true);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "Fixed overlay X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Fixed overlay Y position mismatch " + contextMessage);

            Util.assessNumericValue(Dom.size(document.getElementById("fixed-overlay")!).width, 70, epsilon,
                "Fixed overlay width mismatch " + contextMessage);
            Util.assessNumericValue(Dom.size(document.getElementById("fixed-overlay")!).height, 60, epsilon,
                "Fixed overlay height mismatch " + contextMessage);
        }

        waitForViewer(function() {
            checkOverlayPosition("after opening using viewport coordinates");

            viewer.viewport.zoomBy(1.1).panBy(new OpenSeadragon.Point(0.1, 0.2));
            waitForViewer(function() {
                checkOverlayPosition("after zoom and pan using viewport coordinates");

                viewer.viewport.goHome();
                waitForViewer(function() {
                    checkOverlayPosition("after goHome using viewport coordinates");
                    done();
                });
            });

        });
        await finished;
    });

    test('Overlays placement', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const scalableOverlayLocation = new OpenSeadragon.Rect(0.2, 0.1, 0.5, 0.1);
        const fixedOverlayLocation = new OpenSeadragon.Point(0.5, 0.6);

        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: scalableOverlayLocation.x,
                    y: scalableOverlayLocation.y,
                    width: scalableOverlayLocation.width,
                    height: scalableOverlayLocation.height,
                    id: "overlay",
                    placement: "TOP_LEFT"
                }, {
                    x: fixedOverlayLocation.x,
                    y: fixedOverlayLocation.y,
                    id: "fixed-overlay",
                    placement: "TOP_LEFT"
                }]
        });

        // Scalable overlays are always TOP_LEFT
        function checkScalableOverlayPosition(contextMessage) {
            const viewport = viewer.viewport;

            const expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.2, 0.1));
            const actPosition = viewport.pixelFromPoint(viewer.getOverlayById("overlay").position, true);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Y position mismatch " + contextMessage);
        }

        function checkFixedOverlayPosition(expectedOffset, contextMessage) {
            const viewport = viewer.viewport;

            const expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.5, 0.6))
                .plus(expectedOffset);

            const actPosition = viewport.pixelFromPoint(viewer.getOverlayById("fixed-overlay").position, true).plus(expectedOffset);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "Fixed overlay X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Fixed overlay Y position mismatch " + contextMessage);
        }

        waitForViewer(function() {

            checkScalableOverlayPosition("with TOP_LEFT placement.");
            checkFixedOverlayPosition(new OpenSeadragon.Point(0, 0),
                "with TOP_LEFT placement.");

            // Check that legacy OpenSeadragon.OverlayPlacement is still working
            viewer.updateOverlay("overlay", scalableOverlayLocation,
                OpenSeadragon.OverlayPlacement.CENTER);
            viewer.updateOverlay("fixed-overlay", fixedOverlayLocation,
                OpenSeadragon.OverlayPlacement.CENTER);

            setTimeout(function() {
                checkScalableOverlayPosition("with CENTER placement.");
                checkFixedOverlayPosition(new OpenSeadragon.Point(-35, -30),
                    "with CENTER placement.");

                // Check that new OpenSeadragon.Placement is working
                viewer.updateOverlay("overlay", scalableOverlayLocation,
                    OpenSeadragon.Placement.BOTTOM_RIGHT);
                viewer.updateOverlay("fixed-overlay", fixedOverlayLocation,
                    OpenSeadragon.Placement.BOTTOM_RIGHT);
                setTimeout(function() {
                    checkScalableOverlayPosition("with BOTTOM_RIGHT placement.");
                    checkFixedOverlayPosition(new OpenSeadragon.Point(-70, -60),
                        "with BOTTOM_RIGHT placement.");

                    done();
                }, 100);

            }, 100);

        });
        await finished;
    });

    test('Overlays placement and resizing check', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fixedOverlayLocation = new OpenSeadragon.Point(0.5, 0.6);

        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: fixedOverlayLocation.x,
                    y: fixedOverlayLocation.y,
                    id: "fixed-overlay",
                    placement: "CENTER",
                    checkResize: true
                }]
        });

        function checkFixedOverlayPosition(expectedOffset, contextMessage) {
            const viewport = viewer.viewport;

            const expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.5, 0.6))
                .plus(expectedOffset);
            const actPosition = viewport.pixelFromPoint(viewer.getOverlayById("fixed-overlay").position, true).plus(expectedOffset);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "Fixed overlay X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Fixed overlay Y position mismatch " + contextMessage);
        }

        waitForViewer(function() {
            checkFixedOverlayPosition(new OpenSeadragon.Point(-35, -30),
                "with overlay of size 70,60.");

            Dom.setSize(document.getElementById("fixed-overlay")!, 50, Dom.size(document.getElementById("fixed-overlay")!).height);
            Dom.setSize(document.getElementById("fixed-overlay")!, Dom.size(document.getElementById("fixed-overlay")!).width, 40);

            // The resizing of the overlays is not detected by the viewer's loop.
            viewer.forceRedraw();

            setTimeout(function() {
                checkFixedOverlayPosition(new OpenSeadragon.Point(-25, -20),
                    "with overlay of size 50,40.");

                // Restore original size
                Dom.setSize(document.getElementById("fixed-overlay")!, 70, Dom.size(document.getElementById("fixed-overlay")!).height);
                Dom.setSize(document.getElementById("fixed-overlay")!, Dom.size(document.getElementById("fixed-overlay")!).width, 60);

                done();
            }, 100);
        });

        await finished;
    });

    test('Overlays placement and no resizing check', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fixedOverlayLocation = new OpenSeadragon.Point(0.5, 0.6);

        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: fixedOverlayLocation.x,
                    y: fixedOverlayLocation.y,
                    id: "fixed-overlay",
                    placement: "CENTER",
                    checkResize: false
                }]
        });

        function checkFixedOverlayPosition(expectedOffset, contextMessage) {
            const viewport = viewer.viewport;

            const expPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.5, 0.6))
                .plus(expectedOffset);
            const actPosition = viewport.pixelFromPoint(viewer.getOverlayById("fixed-overlay").position, true).plus(expectedOffset);
            Util.assessNumericValue(actPosition.x, expPosition.x, epsilon,
                "Fixed overlay X position mismatch " + contextMessage);
            Util.assessNumericValue(actPosition.y, expPosition.y, epsilon,
                "Fixed overlay Y position mismatch " + contextMessage);
        }

        waitForViewer(function() {
            checkFixedOverlayPosition(new OpenSeadragon.Point(-35, -30),
                "with overlay of size 70,60.");

            Dom.setSize(document.getElementById("fixed-overlay")!, 50, Dom.size(document.getElementById("fixed-overlay")!).height);
            Dom.setSize(document.getElementById("fixed-overlay")!, Dom.size(document.getElementById("fixed-overlay")!).width, 40);

            // The resizing of the overlays is not detected by the viewer's loop.
            viewer.forceRedraw();

            setTimeout(function() {
                checkFixedOverlayPosition(new OpenSeadragon.Point(-35, -30),
                    "with overlay of size 50,40.");

                // Restore original size
                Dom.setSize(document.getElementById("fixed-overlay")!, 70, Dom.size(document.getElementById("fixed-overlay")!).height);
                Dom.setSize(document.getElementById("fixed-overlay")!, Dom.size(document.getElementById("fixed-overlay")!).width, 60);

                done();
            }, 100);
        });

        await finished;
    });

    // ----------
    test('overlays appear immediately', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect(Dom.count(document, "#immediate-overlay0"), 'overlay 0 does not exist').toBe(0);
        expect(Dom.count(document, "#immediate-overlay1"), 'overlay 1 does not exist').toBe(0);

        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            overlays: [{
                    x: 0,
                    y: 0,
                    id: "immediate-overlay0"
                }]
        });

        viewer.addHandler('open', function() {
            expect.soft(Dom.count(document, "#immediate-overlay0"), 'overlay 0 exists').toBe(1);

            viewer.addOverlay({
                x: 0,
                y: 0,
                id: "immediate-overlay1"
            });

            expect.soft(Dom.count(document, "#immediate-overlay1"), 'overlay 1 exists').toBe(1);
            done();
        });
        await finished;
    });

    // ----------
    test('Overlay scaled horizontally only', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100 // Faster animation = faster tests
        });

        viewer.addHandler('open', function() {
            viewer.addOverlay({
                id: "horizontally-scaled-overlay",
                x: 0,
                y: 0,
                width: 1
            });

            const width = Dom.size(document.getElementById("horizontally-scaled-overlay")!).width;
            const height = 100;
            const zoom = 1.1;
            document.getElementById("horizontally-scaled-overlay")!.style.height = height + "px";

            viewer.viewport.zoomBy(zoom);

            waitForViewer(function() {
                const newWidth = Dom.size(document.getElementById("horizontally-scaled-overlay")!).width;
                const newHeight = Dom.size(document.getElementById("horizontally-scaled-overlay")!).height;
                expect.soft(newWidth, "Width should be scaled.").toBe(width * zoom);
                expect.soft(newHeight, "Height should not be scaled.").toBe(height);

                done();
            });
        });
        await finished;
    });

    // ----------
    test('Overlay scaled vertically only', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100 // Faster animation = faster tests
        });

        viewer.addHandler('open', function() {
            viewer.addOverlay({
                id: "vertically-scaled-overlay",
                x: 0,
                y: 0,
                height: 1
            });

            const width = 100;
            const height = Dom.size(document.getElementById("vertically-scaled-overlay")!).height;
            const zoom = 1.1;
            document.getElementById("vertically-scaled-overlay")!.style.width = width + "px";

            viewer.viewport.zoomBy(zoom);

            waitForViewer(function() {
                const newWidth = Dom.size(document.getElementById("vertically-scaled-overlay")!).width;
                const newHeight = Dom.size(document.getElementById("vertically-scaled-overlay")!).height;
                expect.soft(newWidth, "Width should not be scaled.").toBe(width);
                expect.soft(newHeight, "Height should be scaled.").toBe(height * zoom);

                done();
            });
        });
        await finished;
    });

    // ----------
    test('Overlay.getBounds', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100 // Faster animation = faster tests
        });

        viewer.addHandler('open', function() {
            viewer.addOverlay({
                id: "fully-scaled-overlay",
                x: 1,
                y: 1,
                width: 1,
                height: 1,
                placement: OpenSeadragon.Placement.BOTTOM_RIGHT
            });
            viewer.addOverlay({
                id: "horizontally-scaled-overlay",
                x: 0.5,
                y: 0.5,
                width: 1,
                placement: OpenSeadragon.Placement.CENTER
            });
            viewer.addOverlay({
                id: "vertically-scaled-overlay",
                x: 0,
                y: 0.5,
                height: 1,
                placement: OpenSeadragon.Placement.LEFT
            });
            viewer.addOverlay({
                id: "not-scaled-overlay",
                x: 1,
                y: 0,
                placement: OpenSeadragon.Placement.TOP_RIGHT
            });

            const notScaledWidth = 100;
            const notScaledHeight = 100;
            document.getElementById("horizontally-scaled-overlay")!.style.height = notScaledHeight + "px";
            document.getElementById("vertically-scaled-overlay")!.style.width = notScaledWidth + "px";
            document.getElementById("not-scaled-overlay")!.style.width = notScaledWidth + "px";
            document.getElementById("not-scaled-overlay")!.style.height = notScaledHeight + "px";

            const notScaledSize = viewer.viewport.deltaPointsFromPixelsNoRotate(
                new OpenSeadragon.Point(notScaledWidth, notScaledHeight));

            // Force refresh to takes new dimensions into account.
            viewer._drawOverlays();

            let actualBounds = viewer.getOverlayById("fully-scaled-overlay")
                .getBounds(viewer.viewport);
            let expectedBounds = new OpenSeadragon.Rect(0, 0, 1, 1);
            expect.soft(expectedBounds.equals(actualBounds), "The fully scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();


            actualBounds = viewer.getOverlayById("horizontally-scaled-overlay")
                .getBounds(viewer.viewport);
            expectedBounds = new OpenSeadragon.Rect(
                0, 0.5 - notScaledSize.y / 2, 1, notScaledSize.y);
            expect.soft(expectedBounds.equals(actualBounds), "The horizontally scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            actualBounds = viewer.getOverlayById("vertically-scaled-overlay")
                .getBounds(viewer.viewport);
            expectedBounds = new OpenSeadragon.Rect(
                0, 0, notScaledSize.x, 1);
            expect.soft(expectedBounds.equals(actualBounds), "The vertically scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            actualBounds = viewer.getOverlayById("not-scaled-overlay")
                .getBounds(viewer.viewport);
            expectedBounds = new OpenSeadragon.Rect(
                1 - notScaledSize.x, 0, notScaledSize.x, notScaledSize.y);
            expect.soft(expectedBounds.equals(actualBounds), "The not scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    // ----------
    test('Fully scaled overlay rotation mode NO_ROTATION', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "fully-scaled-overlay",
                    x: 1,
                    y: 1,
                    width: 1,
                    height: 1,
                    placement: OpenSeadragon.Placement.BOTTOM_RIGHT,
                    rotationMode: OpenSeadragon.OverlayRotationMode.NO_ROTATION
                }]
        });

        viewer.addOnceHandler('open', function() {
            const viewport = viewer.viewport;

            const $overlay = document.getElementById("fully-scaled-overlay")!;
            const expectedSize = viewport.deltaPixelsFromPointsNoRotate(
                new OpenSeadragon.Point(1, 1));
            const expectedPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(1, 1))
                .minus(expectedSize);
            const actualPosition = viewport.pixelFromPoint(viewer.getOverlayById("fully-scaled-overlay").position, true).minus(expectedSize);
            Util.assessNumericValue(actualPosition.x, expectedPosition.x, epsilon,
                "Scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(actualPosition.y, expectedPosition.y, epsilon,
                "Scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, expectedSize.x, epsilon,
                "Scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, expectedSize.y, epsilon,
                "Scaled overlay height should not adjust to rotation.");

            const actualBounds = viewer.getOverlayById("fully-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(0, 0, 1, 1)
                .rotate(-45, new OpenSeadragon.Point(1, 1));
            expect.soft(expectedBounds.equals(actualBounds), "The fully scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    // ----------
    test('Horizontally scaled overlay rotation mode NO_ROTATION', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "horizontally-scaled-overlay",
                    x: 0.5,
                    y: 0.5,
                    width: 1,
                    placement: OpenSeadragon.Placement.CENTER,
                    rotationMode: OpenSeadragon.OverlayRotationMode.NO_ROTATION
                }]
        });

        viewer.addOnceHandler('open', function() {
            const $overlay = document.getElementById("horizontally-scaled-overlay")!;
            const notScaledWidth = 100;
            const notScaledHeight = 100;
            $overlay.style.height = notScaledHeight + "px";

            const viewport = viewer.viewport;
            const notScaledSize = viewport.deltaPointsFromPixelsNoRotate(
                new OpenSeadragon.Point(notScaledWidth, notScaledHeight));

            // Force refresh to takes new dimensions into account.
            viewer._drawOverlays();

            const expectedWidth = viewport.deltaPixelsFromPointsNoRotate(
                new OpenSeadragon.Point(1, 1)).x;
            const expectedPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0.5, 0.5))
                .minus(new OpenSeadragon.Point(expectedWidth / 2, notScaledHeight / 2));
            const actualPosition = viewport.pixelFromPoint(viewer.getOverlayById("horizontally-scaled-overlay").position, true).minus(new OpenSeadragon.Point(expectedWidth / 2, notScaledHeight / 2));
            Util.assessNumericValue(actualPosition.x, expectedPosition.x, epsilon,
                "Horizontally scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(actualPosition.y, expectedPosition.y, epsilon,
                "Horizontally scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, expectedWidth, epsilon,
                "Horizontally scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, notScaledHeight, epsilon,
                "Horizontally scaled overlay height should not adjust to rotation.");

            const actualBounds = viewer.getOverlayById("horizontally-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(
                0, 0.5 - notScaledSize.y / 2, 1, notScaledSize.y)
                .rotate(-45, new OpenSeadragon.Point(0.5, 0.5));
            expect.soft(expectedBounds.equals(actualBounds), "The horizontally scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    // ----------
    test('Vertically scaled overlay rotation mode NO_ROTATION', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "vertically-scaled-overlay",
                    x: 0,
                    y: 0.5,
                    height: 1,
                    placement: OpenSeadragon.Placement.LEFT,
                    rotationMode: OpenSeadragon.OverlayRotationMode.NO_ROTATION
                }]
        });

        viewer.addOnceHandler('open', function() {
            const $overlay = document.getElementById("vertically-scaled-overlay")!;
            const notScaledWidth = 100;
            const notScaledHeight = 100;
            $overlay.style.width = notScaledWidth + "px";

            const viewport = viewer.viewport;
            const notScaledSize = viewport.deltaPointsFromPixelsNoRotate(
                new OpenSeadragon.Point(notScaledWidth, notScaledHeight));

            // Force refresh to takes new dimensions into account.
            viewer._drawOverlays();

            const expectedHeight = viewport.deltaPixelsFromPointsNoRotate(
                new OpenSeadragon.Point(1, 1)).y;
            const expectedPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(0, 0.5))
                .minus(new OpenSeadragon.Point(0, expectedHeight / 2));
            const actualPosition= viewport.pixelFromPoint(viewer.getOverlayById("vertically-scaled-overlay").position).minus(new OpenSeadragon.Point(0, expectedHeight / 2));
            Util.assessNumericValue(actualPosition.x, expectedPosition.x, epsilon,
                "Vertically scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(actualPosition.y, expectedPosition.y, epsilon,
                "Vertically scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, notScaledWidth, epsilon,
                "Vertically scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, expectedHeight, epsilon,
                "Vertically scaled overlay height should not adjust to rotation.");

            const actualBounds = viewer.getOverlayById("vertically-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(
                0, 0, notScaledSize.x, 1)
                .rotate(-45, new OpenSeadragon.Point(0, 0.5));
            expect.soft(expectedBounds.equals(actualBounds), "The vertically scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    // ----------
    test('Not scaled overlay rotation mode NO_ROTATION', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "not-scaled-overlay",
                    x: 1,
                    y: 0,
                    placement: OpenSeadragon.Placement.TOP_RIGHT,
                    rotationMode: OpenSeadragon.OverlayRotationMode.NO_ROTATION
                }]
        });

        viewer.addOnceHandler('open', function() {
            const $overlay = document.getElementById("not-scaled-overlay")!;
            const notScaledWidth = 100;
            const notScaledHeight = 100;
            $overlay.style.width = notScaledWidth + "px";
            $overlay.style.height = notScaledHeight + "px";

            const viewport = viewer.viewport;
            const notScaledSize = viewport.deltaPointsFromPixelsNoRotate(
                new OpenSeadragon.Point(notScaledWidth, notScaledHeight));

            // Force refresh to takes new dimensions into account.
            viewer._drawOverlays();

            const expectedPosition = viewport.viewportToViewerElementCoordinates(
                new OpenSeadragon.Point(1, 0))
                .minus(new OpenSeadragon.Point(notScaledWidth, 0));
            const actualPosition= viewport.pixelFromPoint(viewer.getOverlayById("not-scaled-overlay").position).minus(new OpenSeadragon.Point(notScaledWidth, 0));
            Util.assessNumericValue(actualPosition.x, expectedPosition.x, epsilon,
                "Not scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(actualPosition.y, expectedPosition.y, epsilon,
                "Not scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, notScaledWidth, epsilon,
                "Not scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, notScaledHeight, epsilon,
                "Not scaled overlay height should not adjust to rotation.");

            const actualBounds = viewer.getOverlayById("not-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(
                1 - notScaledSize.x, 0, notScaledSize.x, notScaledSize.y)
                .rotate(-45, new OpenSeadragon.Point(1, 0));
            expect.soft(expectedBounds.equals(actualBounds), "Not scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    // ----------
    test('Fully scaled overlay rotation mode BOUNDING_BOX', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "fully-scaled-overlay",
                    x: 1,
                    y: 1,
                    width: 1,
                    height: 1,
                    placement: OpenSeadragon.Placement.BOTTOM_RIGHT,
                    rotationMode: OpenSeadragon.OverlayRotationMode.BOUNDING_BOX
                }]
        });

        viewer.addOnceHandler('open', function() {
            const viewport = viewer.viewport;

            const $overlay = document.getElementById("fully-scaled-overlay")!;
            const expectedRect = viewport.viewportToViewerElementRectangle(
                new OpenSeadragon.Rect(0, 0, 1, 1)).getBoundingBox();
            const actualPosition = Dom.position($overlay);
            Util.assessNumericValue(actualPosition.left, expectedRect.x, epsilon,
                "Scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(actualPosition.top, expectedRect.y, epsilon,
                "Scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, expectedRect.width, epsilon,
                "Scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, expectedRect.height, epsilon,
                "Scaled overlay height should not adjust to rotation.");

            const actualBounds = viewer.getOverlayById("fully-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(
                    0.5, -0.5, Math.sqrt(2), Math.sqrt(2), 45);
            const boundsEpsilon = 0.000001;
            Util.assessNumericValue(actualBounds.x, expectedBounds.x, boundsEpsilon,
                "The fully scaled overlay should have adjusted bounds.x");
            Util.assessNumericValue(actualBounds.y, expectedBounds.y, boundsEpsilon,
                "The fully scaled overlay should have adjusted bounds.y");
            Util.assessNumericValue(actualBounds.width, expectedBounds.width, boundsEpsilon,
                "The fully scaled overlay should have adjusted bounds.width");
            Util.assessNumericValue(actualBounds.height, expectedBounds.height, boundsEpsilon,
                "The fully scaled overlay should have adjusted bounds.height");
            Util.assessNumericValue(actualBounds.degrees, expectedBounds.degrees, boundsEpsilon,
                "The fully scaled overlay should have adjusted bounds.degrees");

            done();
        });
        await finished;
    });


    // ----------
    test('Remove Child from Overlay', async function(){
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi'
        });

        viewer.addOnceHandler('open', function() {
            const $overlay = document.createElement("div");
            const something = document.createElement("p");
            $overlay.appendChild(something);
            viewer.addOverlay($overlay);
            $overlay.removeChild(something);
            something.innerHTML = '...';
            expect.soft(something.innerHTML).toBe('...');
            done();
        });
        await finished;
    });

    // ----------
    test('Fully scaled overlay rotation mode EXACT', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer = OpenSeadragon({
            id: 'example-overlays',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi',
            springStiffness: 100, // Faster animation = faster tests
            degrees: 45,
            overlays: [{
                    id: "fully-scaled-overlay",
                    x: 1,
                    y: 1,
                    width: 1,
                    height: 1,
                    placement: OpenSeadragon.Placement.BOTTOM_RIGHT,
                    rotationMode: OpenSeadragon.OverlayRotationMode.EXACT
                }]
        });

        viewer.addOnceHandler('open', function() {
            const viewport = viewer.viewport;
            const $overlay = document.getElementById("fully-scaled-overlay")!;
            const expectedSize = viewport.deltaPixelsFromPointsNoRotate(
                new OpenSeadragon.Point(1, 1));
            const expectedPosition = viewport.pixelFromPoint(
                new OpenSeadragon.Point(1, 1))
                .minus(expectedSize);
            // We can't rely on jQuery.position with transforms.
            const actualStyle= viewer.getOverlayById("fully-scaled-overlay").style;
            const left = Number(actualStyle.left.replace("px", ""));
            const top = Number(actualStyle.top.replace("px", ""));
            Util.assessNumericValue(left, expectedPosition.x, epsilon,
                "Scaled overlay position.x should adjust to rotation.");
            Util.assessNumericValue(top, expectedPosition.y, epsilon,
                "Scaled overlay position.y should adjust to rotation.");

            const actualWidth = Dom.size($overlay).width;
            const actualHeight = Dom.size($overlay).height;
            Util.assessNumericValue(actualWidth, expectedSize.x, epsilon,
                "Scaled overlay width should not adjust to rotation.");
            Util.assessNumericValue(actualHeight, expectedSize.y, epsilon,
                "Scaled overlay height should not adjust to rotation.");

            const transformOriginProp = OpenSeadragon.getCssPropertyWithVendorPrefix(
                'transformOrigin');
            const transformProp = OpenSeadragon.getCssPropertyWithVendorPrefix(
                'transform');
            const transformOrigin = actualStyle[transformOriginProp];
            // Some browsers replace "right bottom" by "100% 100%"
            expect.soft(transformOrigin.match(/(100% 100%)|(right bottom)/), "Transform origin should be right bottom. Got: " + transformOrigin).toBeTruthy();
            expect.soft(actualStyle[transformProp], "Transform should be rotate(45deg).").toBe("rotate(45deg)");

            const actualBounds = viewer.getOverlayById("fully-scaled-overlay")
                .getBounds(viewport);
            const expectedBounds = new OpenSeadragon.Rect(0, 0, 1, 1);
            expect.soft(expectedBounds.equals(actualBounds), "The fully scaled overlay should have bounds " +
                expectedBounds + " but found " + actualBounds).toBeTruthy();

            done();
        });
        await finished;
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const Overlay = OpenSeadragon.Overlay;
        expect(typeof Overlay, 'Overlay is a constructor function').toBe('function');
        expect(Object.keys(Overlay.prototype).sort(), 'methods are own enumerable prototype members').toStrictEqual([
            '_adjustBoundsForRotation', '_getBoundingBox', '_getOverlayPositionAndSize', '_getPlacementPoint',
            '_getSizeInPixels', '_getTransformOrigin', '_init', 'adjust', 'destroy', 'drawHTML', 'getBounds', 'update']);
        expect(Overlay.prototype.constructor, 'prototype.constructor (was Object, the prototype was a literal)')
            .toBe(Overlay);

        // Called without new, the way $.Base.apply(this, args) subclasses do.
        const element = document.createElement('div');
        element.id = 'shape-test';
        const overlay = Object.create(Overlay.prototype);
        expect(() => (Overlay as Function).apply(overlay, [element, new OpenSeadragon.Rect(0.1, 0.2, 0.3, 0.4)]),
            'callable without new').not.toThrow();
        expect(overlay.element, 'element kept').toBe(element);
        expect(overlay.elementWrapper.id, 'wrapper id').toBe('overlay-wrapper-shape-test');
        expect(overlay.location, 'a Rect location becomes its top left').toStrictEqual(new OpenSeadragon.Point(0.1, 0.2));
        expect([overlay.width, overlay.height], 'and its size').toStrictEqual([0.3, 0.4]);
        expect(overlay.placement, 'with placement TOP_LEFT').toBe(OpenSeadragon.Placement.TOP_LEFT);
        expect(overlay.rotationMode, 'rotation mode defaults to EXACT').toBe(OpenSeadragon.OverlayRotationMode.EXACT);
        expect(overlay.scales, 'deprecated scales').toBe(true);

        // The two enums
        expect(OpenSeadragon.OverlayPlacement, 'OverlayPlacement is Placement').toBe(OpenSeadragon.Placement);
        expect(Object.isFrozen(OpenSeadragon.OverlayRotationMode), 'OverlayRotationMode frozen').toBe(true);
        expect({ ...OpenSeadragon.OverlayRotationMode }, 'OverlayRotationMode values, no reverse keys')
            .toStrictEqual({ NO_ROTATION: 1, EXACT: 2, BOUNDING_BOX: 3 });
    });
});
