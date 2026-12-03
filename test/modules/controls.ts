import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Dom } from "../helpers/dom";
/* global $, testLog */

(function () {
    let viewer;

    describe('Controls', function() {
        beforeEach(function () {
            const controlsDiv = Dom.appendTo('<div id="controlsTests"></div>', "#test-fixture");
            controlsDiv.style.width = "1000px";
            controlsDiv.style.height = "1000px";

            testLog.reset();

        });

        afterEach(function () {
            if (viewer){
                viewer.destroy();
            }

            viewer = null;
        });

        test('ButtonColors', function () {
            viewer = OpenSeadragon({
                id:           'controlsTests',
                prefixUrl:    '/build/openseadragon/images/',
                buttonColors: { icon: '#ff0000' },
                navImages:    { home: { REST: 'home_rest.png', GROUP: 'home_grouphover.png', HOVER: 'home_hover.png', DOWN: 'home_pressed.png' } }
            });

            const zoomInSrc = viewer.zoomInButton.imgRest.getAttribute('src');
            expect(zoomInSrc.startsWith('data:image/svg+xml,'), 'default buttons use data URLs without prefixUrl').toBeTruthy();
            expect(zoomInSrc.includes(encodeURIComponent('#ff0000')), 'icon color is applied').toBeTruthy();
            expect(zoomInSrc.includes(encodeURIComponent('#f4f5f7')), 'unset background keeps its default').toBeTruthy();
            expect(viewer.homeButton.imgRest.getAttribute('src'), 'navImages overrides one button and keeps prefixUrl').toBe('/build/openseadragon/images/home_rest.png');

            viewer.setButtonColors({ background: '#00ff00' });
            const newZoomInSrc = viewer.zoomInButton.imgRest.getAttribute('src');
            expect(newZoomInSrc.includes(encodeURIComponent('#00ff00')), 'setButtonColors rebuilds default buttons').toBeTruthy();
            expect(newZoomInSrc.includes(encodeURIComponent('#ff0000')), 'setButtonColors keeps the unchanged color').toBeTruthy();
            expect(viewer.homeButton.imgRest.getAttribute('src'), 'setButtonColors leaves navImages overrides alone').toBe('/build/openseadragon/images/home_rest.png');
        });

        test('ZoomControlOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(!viewer.showZoomControl, 'showZoomControl should be off').toBeTruthy();
                expect.soft(!viewer.zoomInButton, "zoomIn button should be null").toBeTruthy();
                expect.soft(!viewer.zoomOutButton, "zoomOut button should be null").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: false
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlOn', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(viewer.showZoomControl, 'showZoomControl should be on').toBeTruthy();
                expect.soft(!!viewer.zoomInButton, "zoomIn button should not be null").toBeTruthy();
                expect.soft(!!viewer.zoomOutButton, "zoomOut button should not be null").toBeTruthy();
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.zoomInButton), "The zoomIn button should be present").not.toBe(-1);
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.zoomOutButton), "The zoomOut button should be present").not.toBe(-1);

                let oldZoom = viewer.viewport.getZoom();
                viewer.zoomInButton.onClick();
                let newZoom = viewer.viewport.getZoom();
                expect.soft(oldZoom < newZoom, "OSD should have zoomed in.").toBeTruthy();
                oldZoom = newZoom;
                viewer.zoomOutButton.onClick();
                newZoom = viewer.viewport.getZoom();
                expect.soft(oldZoom > newZoom, "OSD should have zoomed out.").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlDisabledAtLimits', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const zoomAndWait = function (zoom, callback) {
                viewer.addOnceHandler('viewport-change', callback);
                viewer.viewport.zoomTo(zoom, null, true);
            };
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(!viewer.zoomInButton.isDisabled(), "zoomIn button should start enabled").toBeTruthy();
                expect.soft(!viewer.zoomOutButton.isDisabled(), "zoomOut button should start enabled").toBeTruthy();

                zoomAndWait(viewer.viewport.getMaxZoom(), function () {
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should be disabled at max zoom").toBeTruthy();
                    expect.soft(!viewer.zoomOutButton.isDisabled(), "zoomOut button should be enabled at max zoom").toBeTruthy();

                    zoomAndWait(viewer.viewport.getMinZoom(), function () {
                        expect.soft(!viewer.zoomInButton.isDisabled(), "zoomIn button should be enabled at min zoom").toBeTruthy();
                        expect.soft(viewer.zoomOutButton.isDisabled(), "zoomOut button should be disabled at min zoom").toBeTruthy();
                        done();
                    });
                });
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlDisabledAtConstrainedLimits', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            // An off-centre pivot makes the constrained zoom drift an ulp off the limit.
            const zoomRepeatedlyAndWait = function (factor, callback) {
                const pivot = new OpenSeadragon.Point(1, 1);
                for (let i = 0; i < 40; i++) {
                    viewer.viewport.zoomBy(factor, pivot, true);
                    viewer.viewport.applyConstraints(true);
                }
                viewer.addOnceHandler('viewport-change', callback);
            };
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                zoomRepeatedlyAndWait(2, function () {
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should be disabled at max zoom").toBeTruthy();

                    zoomRepeatedlyAndWait(0.5, function () {
                        expect.soft(viewer.zoomOutButton.isDisabled(), "zoomOut button should be disabled at min zoom").toBeTruthy();
                        done();
                    });
                });
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlUpdatesWhenWorldChanges', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                viewer.addOnceHandler('viewport-change', function () {
                    expect.soft(viewer.zoomOutButton.isDisabled(), "zoomOut button should be disabled at min zoom").toBeTruthy();

                    // Widening the world lowers the min zoom without moving the viewport.
                    viewer.addTiledImage({
                        tileSource: '/test/data/testpattern.dzi',
                        x: 10,
                        success: function () {
                            expect.soft(!viewer.zoomOutButton.isDisabled(), "zoomOut button should be enabled once the world grows").toBeTruthy();
                            done();
                        }
                    });
                });
                viewer.viewport.zoomTo(viewer.viewport.getMinZoom(), null, true);
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlUpdatesWhenMaxZoomPixelRatioChanges', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                viewer.addOnceHandler('viewport-change', function () {
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should be disabled at max zoom").toBeTruthy();
                    viewer.viewport.setMaxZoomPixelRatio(viewer.viewport.getMaxZoomPixelRatio() * 2);
                    expect.soft(!viewer.zoomInButton.isDisabled(), "zoomIn button should be enabled once max zoom rises").toBeTruthy();
                    done();
                });
                viewer.viewport.zoomTo(viewer.viewport.getMaxZoom(), null, true);
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlKeepsManualDisable', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                const viewport = viewer.viewport;
                viewer.addOnceHandler('viewport-change', function () {
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should be disabled at max zoom").toBeTruthy();
                    viewer.zoomInButton.disable();
                    viewer.addOnceHandler('viewport-change', function () {
                        expect.soft(viewer.zoomInButton.isDisabled(), "manually disabled zoomIn button should stay disabled").toBeTruthy();
                        done();
                    });
                    viewport.zoomTo((viewport.getMinZoom() + viewport.getMaxZoom()) / 2, null, true);
                });
                viewport.zoomTo(viewport.getMaxZoom(), null, true);
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlStaysDisabledAtLimitAfterEnable', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                const viewport = viewer.viewport;
                viewer.addOnceHandler('viewport-change', function () {
                    viewer.zoomInButton.enable();
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should stay disabled at max zoom after enable()").toBeTruthy();
                    viewer.addOnceHandler('viewport-change', function () {
                        expect.soft(!viewer.zoomInButton.isDisabled(), "zoomIn button should be enabled once zoomed away").toBeTruthy();
                        done();
                    });
                    viewport.zoomTo((viewport.getMinZoom() + viewport.getMaxZoom()) / 2, null, true);
                });
                viewport.zoomTo(viewport.getMaxZoom(), null, true);
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('ZoomControlUpdatesWhenReopenedAtLimit', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                viewer.addOnceHandler('viewport-change', function () {
                    expect.soft(viewer.zoomInButton.isDisabled(), "zoomIn button should be disabled at max zoom").toBeTruthy();
                    viewer.addOnceHandler('open', function () {
                        expect.soft(!viewer.zoomInButton.isDisabled(), "zoomIn button should be enabled after reopening at home zoom").toBeTruthy();
                        done();
                    });
                    viewer.open('/test/data/testpattern.dzi');
                });
                viewer.viewport.zoomTo(viewer.viewport.getMaxZoom(), null, true);
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showZoomControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('HomeControlOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(!viewer.showHomeControl, 'showHomeControl should be off').toBeTruthy();
                expect.soft(!viewer.homeButton, "Home button should be null").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showHomeControl: false
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('HomeControlOn', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(viewer.showHomeControl, 'showHomeControl should be on').toBeTruthy();
                expect.soft(!!viewer.homeButton, "Home button should not be null").toBeTruthy();
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.homeButton), "The home button should be present").not.toBe(-1);

                viewer.viewport.zoomBy(1.1);
                let bounds = viewer.viewport.getBounds();
                const homeBounds = viewer.viewport.getHomeBounds();
                expect.soft(bounds.x !== homeBounds.x ||
                    bounds.y !== homeBounds.y ||
                    bounds.width !== homeBounds.width ||
                    bounds.height !== homeBounds.height, "OSD should not be at home.").toBeTruthy();
                viewer.homeButton.onRelease();
                bounds = viewer.viewport.getBounds();
                expect.soft(bounds.x === homeBounds.x &&
                    bounds.y === homeBounds.y &&
                    bounds.width === homeBounds.width &&
                    bounds.height === homeBounds.height, "OSD should have get home.").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showHomeControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('FullPageControlOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(!viewer.showFullPageControl, 'showFullPageControl should be off').toBeTruthy();
                expect.soft(!viewer.fullPageButton, "FullPage button should be null").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showFullPageControl: false
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('FullPageControlOn', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(viewer.showHomeControl, 'showFullPageControl should be on').toBeTruthy();
                expect.soft(!!viewer.fullPageButton, "FullPage button should not be null").toBeTruthy();
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.fullPageButton), "The full page button should be present").not.toBe(-1);

                expect.soft(!viewer.isFullPage(), "OSD should not be in full page.").toBeTruthy();
                viewer.fullPageButton.onRelease();
                expect.soft(viewer.isFullPage(), "OSD should be in full page.").toBeTruthy();
                viewer.fullPageButton.onRelease();
                expect.soft(!viewer.isFullPage(), "OSD should not be in full page.").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showHomeControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('RotateControlOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function (event) {
                viewer.removeHandler('open', openHandler);
                expect.soft(true, 'Open event was sent').toBeTruthy();
                expect.soft(viewer.drawer, 'Drawer exists').toBeTruthy();
                expect.soft(viewer.drawer.canRotate(), 'drawer.canRotate needs to be true').toBeTruthy();
                expect.soft(!viewer.showRotationControl, 'showRotationControl should be off').toBeTruthy();
                expect.soft(!viewer.rotateLeftButton, "rotateLeft button should be null").toBeTruthy();
                expect.soft(!viewer.rotateRightButton, "rotateRight button should be null").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showRotationControl: false
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('RotateControlOn', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function (event) {
                viewer.removeHandler('open', openHandler);
                expect.soft(true, 'Open event was sent').toBeTruthy();
                expect.soft(viewer.drawer, 'Drawer exists').toBeTruthy();
                expect.soft(viewer.drawer.canRotate(), 'drawer.canRotate needs to be true').toBeTruthy();
                expect.soft(viewer.showRotationControl, 'showRotationControl should be true').toBeTruthy();
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.rotateLeftButton), "rotateLeft should be found").not.toBe(-1);
                expect.soft(viewer.buttonGroup.buttons.indexOf(viewer.rotateRightButton), "rotateRight should be found").not.toBe(-1);

                // Now simulate the left/right button clicks.
                // TODO: re-factor simulateViewerClickWithDrag so it'll accept any element, and use that.
                expect.soft(viewer.viewport.getRotation(), "Image should start at 0 degrees rotation").toBe(0);
                viewer.rotateLeftButton.onRelease();
                expect.soft(viewer.viewport.getRotation(), "Image should be -90 degrees rotation (left)").toBe(-90);
                viewer.rotateRightButton.onRelease();
                expect.soft(viewer.viewport.getRotation(), "Image should be 0 degrees rotation (right)").toBe(0);

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:            'controlsTests',
                prefixUrl:     '/build/openseadragon/images/',
                springStiffness: 100, // Faster animation = faster tests
                showRotationControl: true
            });
            viewer.addHandler('open', openHandler);
            viewer.open('/test/data/testpattern.dzi');
            await finished;
        });

        test('SequenceControlOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(!viewer.showSequenceControl, 'showSequenceControl should be off').toBeTruthy();
                expect.soft(!viewer.previousButton, "Previous button should be null").toBeTruthy();
                expect.soft(!viewer.nextButton, "Next button should be null").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                tileSources: [
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi'
                ],
                springStiffness: 100, // Faster animation = faster tests
                showSequenceControl: false
            });
            viewer.addHandler('open', openHandler);
            await finished;
        });

        test('SequenceControlOnPrevNextWrapOff', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(viewer.showSequenceControl, 'showSequenceControl should be on').toBeTruthy();
                expect.soft(!!viewer.previousButton, "Previous button should not be null").toBeTruthy();
                expect.soft(!!viewer.nextButton, "Next button should not be null").toBeTruthy();
                expect.soft(viewer.paging.buttons.indexOf(viewer.previousButton), "The previous button should be present").not.toBe(-1);
                expect.soft(viewer.paging.buttons.indexOf(viewer.nextButton), "The next button should be present").not.toBe(-1);

                expect.soft(viewer.currentPage(), "OSD should open on first page.").toBe(0);
                expect.soft(viewer.previousButton.isDisabled(), "Previous should be disabled on first page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on first page.").toBeTruthy();

                viewer.nextButton.onRelease();
                expect.soft(viewer.currentPage(), "OSD should be on second page.").toBe(1);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on second page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on second page.").toBeTruthy();

                viewer.nextButton.onRelease();
                expect.soft(viewer.currentPage(), "OSD should be on third page.").toBe(2);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on third page.").toBeTruthy();
                expect.soft(viewer.nextButton.isDisabled(), "Next should be disabled on third page.").toBeTruthy();

                viewer.previousButton.onRelease();
                expect.soft(viewer.currentPage(), "OSD should be on second page.").toBe(1);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on second page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on second page.").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                tileSources: [
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi'
                ],
                springStiffness: 100, // Faster animation = faster tests
                showSequenceControl: true,
                sequenceMode: true,
                navPrevNextWrap: false
            });
            viewer.addHandler('open', openHandler);
            await finished;
        });

        test('SequenceControlOnPrevNextWrapOn', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            const openHandler = function () {
                viewer.removeHandler('open', openHandler);
                expect.soft(viewer.showSequenceControl, 'showSequenceControl should be on').toBeTruthy();
                expect.soft(!!viewer.previousButton, "Previous button should not be null").toBeTruthy();
                expect.soft(!!viewer.nextButton, "Next button should not be null").toBeTruthy();
                expect.soft(viewer.paging.buttons.indexOf(viewer.previousButton), "The previous button should be present").not.toBe(-1);
                expect.soft(viewer.paging.buttons.indexOf(viewer.nextButton), "The next button should be present").not.toBe(-1);

                expect.soft(viewer.currentPage(), "OSD should open on first page.").toBe(0);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on first page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on first page.").toBeTruthy();

                viewer.previousButton.onRelease();
                expect.soft(viewer.currentPage(), "OSD should be on third page.").toBe(2);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on third page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on third page.").toBeTruthy();

                viewer.nextButton.onRelease();
                expect.soft(viewer.currentPage(), "OSD should be on first page.").toBe(0);
                expect.soft(!viewer.previousButton.isDisabled(), "Previous should be enabled on first page.").toBeTruthy();
                expect.soft(!viewer.nextButton.isDisabled(), "Next should be enabled on first page.").toBeTruthy();

                viewer.close();
                done();
            };

            viewer = OpenSeadragon({
                id:             'controlsTests',
                prefixUrl:      '/build/openseadragon/images/',
                tileSources: [
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi',
                    '/test/data/testpattern.dzi'
                ],
                springStiffness: 100, // Faster animation = faster tests
                showSequenceControl: true,
                sequenceMode: true,
                navPrevNextWrap: true
            });
            viewer.addHandler('open', openHandler);
            await finished;
        });

        function createFadeViewer(options?) {
            viewer = OpenSeadragon($.extend({
                id:                 'controlsTests',
                prefixUrl:          '/build/openseadragon/images/',
                controlsFadeDelay:  0,
                controlsFadeLength: 50
            }, options));
        }

        test('controls-fade event', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            createFadeViewer();

            let lastOpacity = 1;
            const fadeHandler = function (event) {
                expect.soft(event.opacity <= lastOpacity, 'opacity should only decrease while fading').toBeTruthy();
                lastOpacity = event.opacity;
                if (event.opacity === 0) {
                    viewer.removeHandler('controls-fade', fadeHandler);
                    const shown = [];
                    viewer.addHandler('controls-fade', function (showEvent) {
                        shown.push(showEvent.opacity);
                    });
                    viewer.setControlsEnabled(true);
                    viewer.setControlsEnabled(true);
                    setTimeout(function () {
                        expect.soft(shown, 'showing the controls should report full opacity once').toStrictEqual([1]);
                        done();
                    }, 100);
                }
            };
            viewer.addHandler('controls-fade', fadeHandler);
            viewer.setControlsEnabled(false);
            await finished;
        });

        test('controls-fade runs one fade after a restart', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            createFadeViewer({ controlsFadeLength: 10000 });

            let events = 0;
            let frames = 0;
            let counting = true;
            const countFrames = function () {
                if (counting) {
                    frames++;
                    requestAnimationFrame(countFrames);
                }
            };

            const firstHandler = function () {
                viewer.removeHandler('controls-fade', firstHandler);
                viewer.setControlsEnabled(true);
                viewer.setControlsEnabled(false);
                viewer.addHandler('controls-fade', function () {
                    events++;
                });
                requestAnimationFrame(countFrames);
                setTimeout(function () {
                    counting = false;
                    expect.soft(frames > 0, 'frames should have been drawn').toBeTruthy();
                    expect.soft(events <= frames + 1, 'should raise at most one event per frame (' + events + ' events, ' + frames + ' frames)').toBeTruthy();
                    done();
                }, 200);
            };
            viewer.addHandler('controls-fade', firstHandler);
            viewer.setControlsEnabled(false);
            await finished;
        });

        test('controls-fade not raised when shown before the fade starts', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            createFadeViewer({ controlsFadeDelay: 1000 });

            let events = 0;
            viewer.addHandler('controls-fade', function () {
                events++;
            });
            viewer.setControlsEnabled(false);
            viewer.setControlsEnabled(true);
            setTimeout(function () {
                expect.soft(events, 'no fade events should be raised').toBe(0);
                done();
            }, 100);
            await finished;
        });

        test('controls-fade not raised when autoHideControls is off', async function () {
            const { promise: finished, resolve: done } = Promise.withResolvers<void>();
            createFadeViewer({ autoHideControls: false });

            let events = 0;
            viewer.addHandler('controls-fade', function () {
                events++;
            });
            viewer.setControlsEnabled(false);
            viewer.setControlsEnabled(true);
            setTimeout(function () {
                expect.soft(events, 'no fade events should be raised').toBe(0);
                done();
            }, 100);
            await finished;
        });
    });

    describe('Control', function() {
        test('deprecated number anchor', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('button');

            var originalError = OpenSeadragon.console.error;
            var errorLogged = false;
            OpenSeadragon.console.error = function(msg, ...rest) {
                if (typeof msg === 'string' && msg.indexOf('deprecated') !== -1) {
                    errorLogged = true;
                }
                originalError.call(this, msg, ...rest);
            };

            // Pass the raw number 1 (TOP_LEFT value) to trigger the deprecated path
            // @ts-expect-error -- passes the deprecated raw anchor value on purpose
            var control = new OpenSeadragon.Control(element, 1, container);

            OpenSeadragon.console.error = originalError;

            expect(errorLogged, 'deprecation warning logged').toBeTruthy();
            expect(control.anchor, 'anchor set correctly').toBe(OpenSeadragon.ControlAnchor.TOP_LEFT);

            control.destroy();
        });

        test('ABSOLUTE anchor', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('div');
            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.ABSOLUTE,
                // @ts-expect-error -- types/index.d.ts: TControlOptions lacks top/left/width/height
                top: 10,
                left: 20,
                width: 100,
                height: 50
            }, container);

            expect(control.wrapper.style.position, 'position is absolute').toBe('absolute');
            expect(control.wrapper.style.top, 'top set').toBe('10px');
            expect(control.wrapper.style.left, 'left set').toBe('20px');
            expect(control.wrapper.style.width, 'width set').toBe('100px');
            expect(control.wrapper.style.height, 'height set').toBe('50px');
            expect(control.element.style.position, 'element position is relative').toBe('relative');

            control.destroy();
        });

        test('NONE anchor', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('button');
            // element must be in the DOM so parentNode isn't null when attachToViewer: false
            container.appendChild(element);

            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.NONE,
                attachToViewer: false
            }, container);

            expect(control.wrapper.style.width, 'width is 100%').toBe('100%');
            expect(control.wrapper.style.height, 'height is 100%').toBe('100%');

            control.destroy();
        });

        test('attachToViewer false', function() {
            var parent = document.createElement('div');
            document.getElementById('test-fixture').appendChild(parent);

            var element = document.createElement('button');
            // element must be a child of parent so parentNode is valid when attachToViewer: false
            parent.appendChild(element);

            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.NONE,
                attachToViewer: false
            }, parent);

            expect(parent.contains(control.wrapper), 'wrapper added to parent').toBeTruthy();

            control.destroy();
            expect(!parent.contains(control.wrapper), 'wrapper removed on destroy').toBeTruthy();
        });

        test('destroy with anchor', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('button');
            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.TOP_RIGHT
            }, container);

            expect(container.contains(control.wrapper), 'wrapper in container before destroy').toBeTruthy();
            control.destroy();
            expect(!container.contains(control.wrapper), 'wrapper removed from container after destroy').toBeTruthy();
            expect(!control.wrapper.contains(element), 'element removed from wrapper after destroy').toBeTruthy();
        });

        test('isVisible and setVisible', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('button');
            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.TOP_LEFT
            }, container);

            expect(control.isVisible(), 'visible by default').toBeTruthy();

            control.setVisible(false);
            expect(!control.isVisible(), 'hidden after setVisible(false)').toBeTruthy();

            control.setVisible(true);
            expect(control.isVisible(), 'visible after setVisible(true)').toBeTruthy();

            control.destroy();
        });

        test('setOpacity', function() {
            var container = document.createElement('div');
            document.getElementById('test-fixture').appendChild(container);

            var element = document.createElement('button');
            var control = new OpenSeadragon.Control(element, {
                anchor: OpenSeadragon.ControlAnchor.TOP_LEFT
            }, container);

            control.setOpacity(0.5);
            expect(control.wrapper.style.opacity, 'opacity is set').toBe('0.5');

            control.destroy();
        });
    });

})();
