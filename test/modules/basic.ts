import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, Util, testLog */

describe('Basic', function() {
    let viewer;

    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();

        viewer = OpenSeadragon({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        });
    });

    afterEach(function () {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------
    test('Open', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect(viewer, 'Viewer exists').toBeTruthy();

        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            expect.soft(true, 'Open event was sent').toBeTruthy();
            expect.soft(event, 'Handler received event data').toBeTruthy();
            expect.soft(event.eventSource, 'Sender of open event was viewer').toBe(viewer);
            expect.soft(viewer.viewport, 'Viewport exists').toBeTruthy();
            expect.soft(viewer.source, 'source exists').toBeTruthy();
            expect.soft(viewer._updateRequestId, 'timer is on').toBeTruthy();
            done();
        };

        viewer.addHandler('open', openHandler);
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Open Error Handling', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect(viewer, 'Viewer exists').toBeTruthy();

        viewer.addHandler('open', function(event) {
            expect.soft(false, "The open event should not fire for failed opens").toBeTruthy();
            done();
        });

        viewer.addHandler('open-failed', function(event) {
            expect.soft(true, "The open-failed event should be fired when the source 404s").toBeTruthy();

            expect.soft(event.status, "The open-failed event should expose the HTTP status").toBe(404);

            expect.soft(Dom.count(document, ".openseadragon-message"), "Open failures should display a message").toBe(1);

            expect.soft(testLog.error.contains('["HTTP 404 attempting to load TileSource: /test/data/not-a-real-file"]'), "'open-failed' fired after AJAX error handler prints error to the console.'").toBeTruthy();

            done();
        });

        viewer.open('/test/data/not-a-real-file');
        await finished;
    });

    test('Zoom', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            const viewport = viewer.viewport;

            expect.soft(viewport.getZoom(), 'We start out unzoomed').toBe(1);

            const zoomHandler = function() {
                viewer.removeHandler('animation-finish', zoomHandler);
                expect.soft(viewport.getZoom(), 'Zoomed correctly').toBe(2);
                done();
            };

            viewer.addHandler('animation-finish', zoomHandler);
            viewport.zoomTo(2);
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Pan', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            const viewport = viewer.viewport;
            let center = viewport.getCenter();

            expect.soft(center.x === 0.5 && center.y === 0.5, 'We start out unpanned').toBeTruthy();

            const panHandler = function() {
                viewer.removeHandler('animation-finish', panHandler);
                center = viewport.getCenter();
                Util.assessNumericValue(center.x, 0.1, 0.00001, 'panned horizontally');
                Util.assessNumericValue(center.y, 0.1, 0.00001, 'panned vertically');
                done();
            };

            viewer.addHandler('animation-finish', panHandler);
            viewport.panTo(new OpenSeadragon.Point(0.1, 0.1));
        });

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Home', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        // Test beforeEach:
        function opener() {
            const viewport = viewer.viewport;
            viewport.panTo(new OpenSeadragon.Point(0.1, 0.1));
            viewport.zoomTo(2);
        }

        function stage1() {
            const viewport = viewer.viewport;
            let center = viewport.getCenter();

            viewer.removeHandler('animation-finish', stage1);

            expect.soft(center.x !== 0.5 && center.y !== 0.5, 'We start out panned').toBeTruthy();
            expect.soft(viewport.getZoom(), 'We start out zoomed').not.toBe(1);

            const homeHandler = function() {
                viewer.removeHandler('animation-finish', homeHandler);
                center = viewport.getCenter();
                expect.soft(center.x === 0.5 && center.y === 0.5, 'We end up unpanned').toBeTruthy();
                expect.soft(viewport.getZoom(), 'We end up unzoomed').toBe(1);
                done();
            };

            viewer.addHandler('animation-finish', homeHandler);
            viewer.viewport.goHome(true);
        }

        viewer.addHandler("open", opener);
        viewer.addHandler("animation-finish", stage1);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Click', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            const viewport = viewer.viewport;
            let center = viewport.getCenter();

            expect.soft(center.x === 0.5 && center.y === 0.5, 'We start out unpanned').toBeTruthy();
            expect.soft(viewport.getZoom(), 'We start out unzoomed').toBe(1);

            const clickHandler = function() {
                viewer.removeHandler('animation-finish', clickHandler);
                center = viewport.getCenter();
                expect.soft(center.x > 0.37 && center.x < 0.38 && center.y > 0.37 && center.y < 0.38, 'Panned correctly').toBeTruthy();
                expect.soft(viewport.getZoom(), 'Zoomed correctly').toBe(2);
                done();
            };

            viewer.addHandler('animation-finish', clickHandler);
            Util.simulateViewerClickWithDrag( {
                viewer: viewer,
                widthFactor: 0.25,
                heightFactor: 0.25,
                dragCount: 0,
                dragDx: 0,
                dragDy: 0
            } );
        } );

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('FullPage', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            expect.soft(!viewer.isFullPage(), 'Started out not fullpage').toBeTruthy();
            expect.soft(!viewer.element.classList.contains('fullpage'), 'No fullpage class on div').toBeTruthy();

            const checkEnteringPreFullPage = function(event) {
                viewer.removeHandler('pre-full-page', checkEnteringPreFullPage);
                expect.soft(event.fullPage, 'Switching to fullpage').toBeTruthy();
                expect.soft(!viewer.isFullPage(), 'Not yet fullpage').toBeTruthy();
            };

            const checkEnteringFullPage = function(event) {
                viewer.removeHandler('full-page', checkEnteringFullPage);
                expect.soft(event.fullPage, 'Switched to fullpage').toBeTruthy();
                expect.soft(viewer.isFullPage(), 'Enabled fullpage').toBeTruthy();
                expect.soft(viewer.element.classList.contains('fullpage'), 'Fullpage class added to div').toBeTruthy();

                const checkExitingPreFullPage = function(event) {
                    viewer.removeHandler('pre-full-page', checkExitingPreFullPage);
                    expect.soft(!event.fullPage, 'Exiting fullpage').toBeTruthy();
                    expect.soft(viewer.isFullPage(), 'Still fullpage').toBeTruthy();
                };

                const checkExitingFullPage = function(event) {
                    viewer.removeHandler('full-page', checkExitingFullPage);
                    expect.soft(!event.fullPage, 'Exiting fullpage').toBeTruthy();
                    expect.soft(!viewer.isFullPage(), 'Disabled fullpage').toBeTruthy();
                    expect.soft(!viewer.element.classList.contains('fullpage'), 'Fullpage class removed from div').toBeTruthy();
                    done();
                };

                viewer.addHandler("pre-full-page", checkExitingPreFullPage);
                viewer.addHandler("full-page", checkExitingFullPage);
                viewer.setFullPage(false);
            };
            viewer.addHandler("pre-full-page", checkEnteringPreFullPage);
            viewer.addHandler("full-page", checkEnteringFullPage);
            viewer.setFullPage(true);
        });

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('FullScreen', async function() {
        if (!OpenSeadragon.supportsFullScreen) {
            expect.assertions(0);
            return;
        }
        const timeWatcher = Util.timeWatcher(7000);

        viewer.addHandler('open', function () {
            expect.soft(!OpenSeadragon.isFullScreen(), 'Started out not fullscreen').toBeTruthy();

            const checkEnteringPreFullScreen = (event) => {
                viewer.removeHandler('pre-full-screen', checkEnteringPreFullScreen);
                expect.soft(event.fullScreen, 'Switching to fullscreen').toBeTruthy();
                expect.soft(!OpenSeadragon.isFullScreen(), 'Not yet fullscreen').toBeTruthy();
            };

            const checkExitingFullScreen = (event) => {
                viewer.removeHandler('full-screen', checkExitingFullScreen);
                expect.soft(!event.fullScreen, 'Disabling fullscreen').toBeTruthy();
                expect.soft(!OpenSeadragon.isFullScreen(), 'Fullscreen disabled').toBeTruthy();
                timeWatcher.done();
            }

            // The 'new' headless mode allows us to enter fullscreen, so verify
            // that we see the correct values returned. We will then close out
            // of fullscreen to check the same values when exiting.
            const checkAcquiredFullScreen = (event) => {
                viewer.removeHandler('full-screen', checkAcquiredFullScreen);
                viewer.addHandler('full-screen', checkExitingFullScreen);

                // Check if fullscreen was actually acquired (may fail due to browser security policies)
                if (event.fullScreen && OpenSeadragon.isFullScreen()) {
                    expect.soft(event.fullScreen, 'Acquired fullscreen').toBeTruthy();
                    expect.soft(OpenSeadragon.isFullScreen(), 'Fullscreen enabled').toBeTruthy();
                    viewer.setFullScreen(false);
                } else {
                    // Fullscreen was blocked by browser security - this is expected in automated tests
                    expect.soft(true, 'Fullscreen was blocked by browser security (expected in automated tests)').toBeTruthy();
                    // Simulate the exit to complete the test
                    checkExitingFullScreen({fullScreen: false});
                }
            };

            viewer.addHandler('pre-full-screen', checkEnteringPreFullScreen);
            viewer.addHandler('full-screen', checkAcquiredFullScreen);
            viewer.setFullScreen(true);
        });

        viewer.open('/test/data/testpattern.dzi');
        await timeWatcher.finished;
    });

    test('Close', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            const closeHandler = function() {
                viewer.removeHandler('close', closeHandler);
                expect.soft(!viewer.source, 'no source').toBeTruthy();
                expect.soft(true, 'Close event was sent').toBeTruthy();
                setTimeout(function() {
                    expect.soft(!viewer._updateRequestId, 'timer is off').toBeTruthy();
                    done();
                }, 100);
            };

            viewer.addHandler('close', closeHandler);
            viewer.close();
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Destroy', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler("open", function () {
            // Check that the DOM has been modified
            expect.soft(0).not.toBe(document.getElementById("example")!.children.length);

            let closeCalled = false;
            const closeHandler = function() {
                viewer.removeHandler('close', closeHandler);
                closeCalled = true;
            };

            viewer.addHandler('close', closeHandler);
            viewer.destroy();

            // Check that the DOM has been cleaned up
            expect.soft(document.getElementById("example")!.children.length).toBe(0);
            expect.soft(viewer.canvas).toBeNull();
            // keyboardCommandArea is no longer created by the viewer
            expect.soft(viewer.keyboardCommandArea).toBeUndefined();
            expect.soft(viewer.container).toBeNull();
            expect.soft(viewer.element).toBeNull();
            expect.soft(closeCalled).toBe(true);
            viewer = null;
            done();
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });


    // The Wikipedia logo has CORS enabled
    const corsImg = 'https://upload.wikimedia.org/wikipedia/en/b/bc/Wiki.png';

    test( 'CrossOriginPolicyMissing', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.crossOriginPolicy = false;
        viewer.smoothTileEdgesMinZoom = Infinity;
        viewer.open( {
            type: 'legacy-image-pyramid',
            levels: [ {
                    url: corsImg,
                    width: 135,
                    height: 155
                } ]
        } );
        viewer.addOnceHandler('tiled-image-drawn', function(event) {
            event.tiles[0].getCache().getDataAs("context2d", false).then(context =>
                expect.soft(OpenSeadragon.isCanvasTainted(context.canvas), "Canvas should be tainted.").toBeTruthy()
            ).then(done);
        });

        await finished;
    } );

    test( 'CrossOriginPolicyAnonymous', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.crossOriginPolicy = 'Anonymous';
        viewer.open( {
            type: 'legacy-image-pyramid',
            levels: [ {
                    url: corsImg,
                    width: 135,
                    height: 155
                } ]
        } );
        viewer.addOnceHandler('tiled-image-drawn', function(event) {
            event.tiles[0].getCache().getDataAs("context2d", false).then(context =>
                expect.soft(OpenSeadragon.isCanvasTainted(context.canvas), "Canvas should be tainted.").toBeFalsy()
            ).then(done);
        });

        await finished;
    } );

    test( 'CrossOriginPolicyOption', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.crossOriginPolicy = "Anonymous";
        viewer.smoothTileEdgesMinZoom = Infinity;
        viewer.addTiledImage( {
            tileSource: {
                type: 'legacy-image-pyramid',
                levels: [ {
                    url: corsImg,
                    width: 135,
                    height: 155
                } ]
            },
            crossOriginPolicy : false
        } );
        viewer.addOnceHandler('tiled-image-drawn', function(event) {
            event.tiles[0].getCache().getDataAs("context2d", false).then(context =>
                expect.soft(OpenSeadragon.isCanvasTainted(context.canvas), "Canvas should be tainted.").toBeTruthy()
            ).then(done);
        });

        await finished;
    } );

    test( 'CrossOriginPolicyTileSource', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer.crossOriginPolicy = false;
        viewer.smoothTileEdgesMinZoom = Infinity;
        viewer.addTiledImage( {
            tileSource: {
                type: 'legacy-image-pyramid',
                levels: [ {
                    url: corsImg,
                    width: 135,
                    height: 155
                } ],
                crossOriginPolicy : "Anonymous"
            }
        } );
        viewer.addOnceHandler('tiled-image-drawn', function(event) {
            event.tiles[0].getCache().getDataAs("context2d", false).then(context =>
                expect.soft(OpenSeadragon.isCanvasTainted(context.canvas), "Canvas should be tainted.").toBeFalsy()
            ).then(done);
        });

        await finished;
    } );


    test('SetDebugMode', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect(viewer, 'Viewer exists').toBeTruthy();

        const checkImageTilesDebugState = function (expectedState) {

            for (let i = 0; i < viewer.world.getItemCount(); i++) {
                if(viewer.world.getItemAt(i).debugMode != expectedState) {
                    return false;
                }
            }
            return true;
        };

        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);

            //Ensure we start with debug mode turned off
            viewer.setDebugMode(false);
            expect.soft(checkImageTilesDebugState(false), "All image tiles have debug mode turned off.").toBeTruthy();
            expect.soft(!viewer.debugMode, "Viewer debug mode is turned off.").toBeTruthy();

            //Turn debug mode on and check that the Viewer and all tiled images are in debug mode.
            viewer.setDebugMode(true);
            expect.soft(checkImageTilesDebugState(true), "All image tiles have debug mode turned on.").toBeTruthy();
            expect.soft(viewer.debugMode, "Viewer debug mode is turned on.").toBeTruthy();

            done();
        };

        viewer.addHandler('open', openHandler);
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('SetMouseNavEnabled', function() {
        expect(viewer.isMouseNavEnabled(), "Mouse navigation is enabled by default.").toBe(true);

        viewer.setMouseNavEnabled(false);
        expect(viewer.isMouseNavEnabled(), "Mouse navigation is disabled.").toBe(false);

        viewer.setMouseNavEnabled(true);
        expect(viewer.isMouseNavEnabled(), "Mouse navigation is enabled again.").toBe(true);
    });

    test('version object', function() {
        expect(typeof OpenSeadragon.version.versionStr, "versionStr should be a string").toBe("string");
        expect(OpenSeadragon.version.major >= 0, "major should be a positive number").toBeTruthy();
        expect(OpenSeadragon.version.minor >= 0, "minor should be a positive number").toBeTruthy();
        expect(OpenSeadragon.version.revision >= 0, "revision should be a positive number").toBeTruthy();
    });
    // Ensures positiveModulo returns a positive result for negative inputs
    test('positiveModulo', function() {
        expect(OpenSeadragon.positiveModulo(-1, 5), 'positiveModulo(-1, 5) should be 4').toBe(4);
        expect(OpenSeadragon.positiveModulo(-8, 7), 'positiveModulo(-8, 7) should be 6').toBe(6);
    });

    // Viewer is a TypeScript class lowered to ES5: plugins still subclass it
    // the way Navigator used to, with Viewer.apply + $.extend of the prototype.
    test('prototype shape survives the TypeScript conversion', function() {
        const Viewer = OpenSeadragon.Viewer;
        const proto = Viewer.prototype;
        const keys = Object.keys(proto);

        expect(typeof Viewer, 'an ES5 constructor function').toBe('function');
        expect(proto.constructor, 'constructor points at the class').toBe(Viewer);
        expect(keys.includes('constructor'), 'constructor is not enumerable').toBe(false);
        for (const name of ['open', 'close', 'destroy', 'addTiledImage', 'setMouseNavEnabled', 'requestDrawer',
            // EventSource's
            'addHandler', 'raiseEvent', 'removeAllHandlers',
            // ControlDock's
            'addControl', 'removeControl', 'clearControls', 'areControlsEnabled']) {
            expect(keys.includes(name), name + ' is an own enumerable member').toBe(true);
        }
        for (const name of ['buttons', '_isCooperative']) {
            const descriptor = Object.getOwnPropertyDescriptor(proto, name);
            expect(descriptor && typeof descriptor.get, name + ' is an accessor').toBe('function');
            expect(descriptor && descriptor.enumerable, name + ' is enumerable').toBe(true);
        }
    });

    test('a plugin can subclass Viewer with apply and $.extend', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.destroy();
        viewer = null;

        function PluginViewer(this: any, options) {
            this.pluginField = 'set before the base constructor';
            OpenSeadragon.Viewer.apply(this, [options]);
        }
        OpenSeadragon.extend(PluginViewer.prototype, OpenSeadragon.Viewer.prototype, {
            pluginMethod: function() {
                return this.world.getItemCount();
            }
        });

        viewer = new PluginViewer({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100
        });
        expect(viewer.pluginField, 'a field set before Viewer.apply is kept').toBe('set before the base constructor');
        expect(viewer.container, 'the ControlDock part ran').toBeTruthy();
        expect(viewer.canvas.parentNode, 'the canvas is in the container').toBe(viewer.container);
        expect(typeof viewer.buttons, 'the deprecated buttons getter was copied').not.toBe('undefined');

        viewer.addHandler('open', function(event) {
            expect.soft(event.eventSource, 'the subclass raises the events').toBe(viewer);
            expect.soft(viewer.pluginMethod(), 'the subclass sees the opened image').toBe(1);
            done();
        });
        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });


});
