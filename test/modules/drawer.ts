import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, Util, testLog */

// HTMLCanvasElement.getContext has one overload per context type; the patches
// below wrap all of them, so they see it as one loose signature.
const canvasPrototype = HTMLCanvasElement.prototype as unknown as {
    getContext(this: HTMLCanvasElement, contextId: string, options?: unknown): any;
};

(function() {
    let viewer;
    OpenSeadragon.getBuiltInDrawersForTest().forEach(runDrawerTests);

    function runDrawerTests(drawerType){
        let getContextPrototypeRestore = null;
        let initShaderProgramRestore = null;

        describe('Drawer-'+drawerType, function() {
            beforeEach(function () {
                Dom.appendTo('<div id="example"></div>', "#test-fixture");

                testLog.reset();
            });

            afterEach(function () {
                if (initShaderProgramRestore) {
                    initShaderProgramRestore();
                    initShaderProgramRestore = null;
                }
                if (getContextPrototypeRestore) {
                    getContextPrototypeRestore();
                    getContextPrototypeRestore = null;
                }
                if (viewer){
                    viewer.destroy();
                }
                viewer = null;
            });

            // ----------
            const createViewer = function(options?) {
                options = options || {};
                // eslint-disable-next-line new-cap
                viewer = OpenSeadragon(OpenSeadragon.extend({
                    id:            'example',
                    prefixUrl:     '/build/openseadragon/images/',
                    springStiffness: 100, // Faster animation = faster tests
                    drawer: drawerType,
                }, options));
            };

            // ----------
            test('basics', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                createViewer();
                expect(viewer.drawer, 'Drawer exists').toBeTruthy();
                expect(viewer.drawer.canRotate(), 'we can rotate if we have canvas or webgl').toBe(['webgl','canvas'].includes(drawerType));
                done();
                await finished;
            });

            // ----------
            test('prototype shape survives the TypeScript conversion', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                createViewer();
                const drawer = viewer.drawer;
                const Ctor = drawer.constructor;

                // The drawer classes are ES5 constructor functions again: the base methods are
                // own properties of the subclass prototype, so a prototype copied with
                // OpenSeadragon.extend (the plugin subclassing pattern) keeps the full API.
                const copy: Record<string, unknown> = {};
                OpenSeadragon.extend(copy, Ctor.prototype);
                expect(typeof copy.draw, 'draw is copied').toBe('function');
                expect(typeof copy.canRotate, 'canRotate is copied').toBe('function');
                expect(typeof copy.getId, 'base getId is copied').toBe('function');
                expect(typeof copy.viewportToDrawerRectangle, 'base utility is copied').toBe('function');
                expect(copy.canvas, 'accessors are inherited, not copied').toBeUndefined();
                expect(Ctor.prototype.constructor, 'constructor points at the drawer class').toBe(Ctor);
                expect(drawer instanceof OpenSeadragon.DrawerBase, 'drawer is a DrawerBase').toBe(true);
                done();
                await finished;
            });

            // ----------
            test('isWebGL2', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                createViewer();

                if (viewer.drawer.getType() !== 'webgl') {
                    expect.assertions(0);
                    done();
                    return finished;
                }

                const probeCanvas = document.createElement('canvas');
                const webgl2Context = probeCanvas.getContext('webgl2');
                const webgl2Supported = !!webgl2Context;
                if (webgl2Context && webgl2Context.getExtension) {
                    const ext = webgl2Context.getExtension('WEBGL_lose_context');
                    if (ext) {
                        ext.loseContext();
                    }
                }

                expect(viewer.drawer.isWebGL2(), 'isWebGL2 matches WebGL2 context availability').toBe(webgl2Supported);
                done();
                await finished;
            });

            // ----------
            // The WebGL drawer preloads its internal cache, so gl.texImage2D happens in the tile
            // invalidation routine. Uploading from the drawing loop stalls exactly the frames on which
            // new tiles arrive, which throttles tile downloads to maxTilesPerFrame * fps.
            test('webgl: textures are created outside of the drawing loop', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer();

                if (viewer.drawer.getType() !== 'webgl') {
                    expect.assertions(0);
                    done();
                    return finished;
                }

                const drawer = viewer.drawer;
                expect(drawer.options.preloadCache, 'webgl drawer preloads its internal cache').toBeTruthy();

                const originalDraw = drawer._draw;
                const originalCreate = drawer.internalCacheCreate;
                let drawing = false, created = 0, createdWhileDrawing = 0;

                drawer._draw = function() {
                    drawing = true;
                    try {
                        return originalDraw.apply(this, arguments);
                    } finally {
                        drawing = false;
                    }
                };
                drawer.internalCacheCreate = function() {
                    created++;
                    if (drawing) {
                        createdWhileDrawing++;
                    }
                    return originalCreate.apply(this, arguments);
                };

                viewer.addHandler('open', function() {
                    viewer.world.getItemAt(0).whenFullyLoaded(function() {
                        drawer._draw = originalDraw;
                        drawer.internalCacheCreate = originalCreate;

                        expect.soft(created > 0, 'textures were created for the loaded tiles').toBeTruthy();
                        expect.soft(createdWhileDrawing, 'no texture was created from inside the drawing loop').toBe(0);
                        done();
                    });
                });

                viewer.open('/test/data/testpattern.dzi');
                await finished;
            });

            // ----------
            test('rotation', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: '/test/data/testpattern.dzi'
                });

                // this test only makes sense for canvas drawer because of how it is
                // detected by watching for the canvas context rotate function
                // TODO: add test for actual rotation of the drawn image in a way that
                // applies to the webgl drawer as well as the canvas drawer.
                if(viewer.drawer.getType() !== 'canvas'){
                    expect.assertions(0);
                    done();
                };


                viewer.addHandler('open', function handler(event) {
                    viewer.viewport.setRotation(30, true);
                    Util.spyOnce(viewer.drawer.context, 'rotate', function() {
                        expect.soft(true, 'drawing with new rotation').toBeTruthy();
                        done();
                    });
                });
                await finished;
            });

            // ----------
            test('debug', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                createViewer({
                    tileSources: '/test/data/testpattern.dzi',
                    debugMode: true
                });

                // only test this for canvas and webgl drawers
                if( !['canvas','webgl'].includes(viewer.drawer.getType() )){
                    expect.assertions(0);
                    done()
                }
                Util.spyOnce(viewer.drawer, '_drawDebugInfo', function() {
                    expect.soft(true, '_drawDebugInfo is called').toBeTruthy();
                    done();
                });
                await finished;
            });

            // ----------
            test('sketchCanvas', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: '/test/data/testpattern.dzi',
                });
                const drawer = viewer.drawer;

                // this test only makes sense for canvas drawer
                if(viewer.drawer.getType() !== 'canvas'){
                    expect.assertions(0);
                    done();
                };

                viewer.addHandler('tile-drawn', function noOpacityHandler() {
                    viewer.removeHandler('tile-drawn', noOpacityHandler);
                    expect.soft(drawer.sketchCanvas, 'The sketch canvas should be null if no decimal opacity is used.').toBe(null);
                    expect.soft(drawer.sketchContext, 'The sketch context should be null if no decimal opacity is used.').toBe(null);
                    testOpacityDecimal();
                });

                function testOpacityDecimal() {
                    let tiledImage;
                    viewer.addTiledImage({
                        tileSource: '/test/data/testpattern.dzi',
                        opacity: 0.5,
                        success: function(event) {
                            tiledImage = event.item;
                        }
                    });

                    viewer.addHandler('tile-drawn', function opacityDecimalHandler(event) {
                        if (tiledImage !== event.tiledImage) {
                            return;
                        }
                        viewer.removeHandler('tile-drawn', opacityDecimalHandler);
                        expect.soft(drawer.sketchCanvas, 'The sketch canvas should not be null once a decimal opacity has been used.').not.toBeOneOf([null, undefined]);
                        expect.soft(drawer.sketchContext, 'The sketch context should not be null once a decimal opacity has been used.').not.toBeOneOf([null, undefined]);
                        done();
                    });
                }
                await finished;
            });

            // ----------
            test('imageSmoothingEnabled applies to the sketch canvas', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: '/test/data/testpattern.dzi',
                });
                const drawer = viewer.drawer;

                // this test only makes sense for canvas drawer, which is the only one with a sketch canvas
                if(drawer.getType() !== 'canvas'){
                    expect.assertions(0);
                    done();
                    return finished;
                }

                let tiledImage;
                viewer.addHandler('open', function openHandler() {
                    viewer.removeHandler('open', openHandler);
                    // a decimal opacity forces the drawer to render through the sketch canvas
                    viewer.addTiledImage({
                        tileSource: '/test/data/testpattern.dzi',
                        opacity: 0.5,
                        success: function(event) {
                            tiledImage = event.item;
                        }
                    });
                });

                viewer.addHandler('tile-drawn', function drawnHandler(event) {
                    if (tiledImage !== event.tiledImage) {
                        return;
                    }
                    viewer.removeHandler('tile-drawn', drawnHandler);

                    expect.soft(drawer.sketchContext, 'The sketch context exists once a decimal opacity has been used.').not.toBeOneOf([null, undefined]);

                    drawer.setImageSmoothingEnabled(false);
                    expect.soft(drawer.context.imageSmoothingEnabled, 'Disabling smoothing applies to the main context.').toBe(false);
                    expect.soft(drawer.sketchContext.imageSmoothingEnabled, 'Disabling smoothing applies to the sketch context as well.').toBe(false);

                    // resizing a canvas resets its 2d context state, so the rotation-triggered
                    // resize of the sketch canvas must re-apply the setting
                    viewer.viewport.setRotation(30, true);
                    expect.soft(drawer.sketchContext.imageSmoothingEnabled, 'Resizing the sketch canvas on rotation preserves the smoothing setting.').toBe(false);

                    drawer.setImageSmoothingEnabled(true);
                    expect.soft(drawer.context.imageSmoothingEnabled, 'Enabling smoothing applies to the main context.').toBe(true);
                    expect.soft(drawer.sketchContext.imageSmoothingEnabled, 'Enabling smoothing applies to the sketch context as well.').toBe(true);

                    done();
                });
                await finished;
            });

            // ----------
            test('canvas edge smoothing scales the sketch by the tile resolution', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: '/test/data/testpattern.dzi',
                    smoothTileEdgesMinZoom: 0,
                });
                const drawer = viewer.drawer;

                if (drawer.getType() !== 'canvas') {
                    expect.assertions(0);
                    done();
                    return finished;
                }

                viewer.addHandler('open', function openHandler() {
                    viewer.removeHandler('open', openHandler);
                    viewer.viewport.zoomTo(4, null, true);
                });

                viewer.world.addHandler('add-item', function addItemHandler(event) {
                    viewer.world.removeHandler('add-item', addItemHandler);
                    const tiledImage = event.item;

                    tiledImage.addHandler('fully-loaded-change', function loadedHandler(loadedEvent) {
                        if (!loadedEvent.fullyLoaded) {
                            return;
                        }
                        tiledImage.removeHandler('fully-loaded-change', loadedHandler);

                        const tile = tiledImage.getTilesToDraw()[0].tile;
                        const expected = drawer.getDataToDraw(tile).canvas.width /
                            (tile.size.x * OpenSeadragon.pixelDensityRatio);

                        const originalBlend = drawer.blendSketch;
                        let scale;
                        drawer.blendSketch = function(options) {
                            scale = options.scale;
                            return originalBlend.apply(this, arguments);
                        };
                        drawer.draw([tiledImage]);
                        drawer.blendSketch = originalBlend;

                        expect.soft(tiledImage.getTilesToDraw().length > 1, 'Several tiles are drawn').toBeTruthy();
                        expect.soft(scale, 'The sketch is not drawn at a scale of 1').not.toBe(1);
                        expect.soft(scale, 'The sketch scale is the native to displayed tile size ratio').toBe(expected);
                        done();
                    });
                });
                await finished;
            });

            // ----------
            test('html drawer clears the tile flip when unflipped', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: {
                        tileSource: '/test/data/testpattern.dzi',
                        flipped: true,
                    },
                });
                const drawer = viewer.drawer;

                if (drawer.getType() !== 'html') {
                    expect.assertions(0);
                    done();
                    return finished;
                }

                viewer.addHandler('tile-drawn', function flippedHandler(event) {
                    viewer.removeHandler('tile-drawn', flippedHandler);
                    const cacheKey = event.tile.cacheKey;
                    expect.soft(drawer.getDataToDraw(event.tile).style.transform, 'A flipped tile is mirrored').toBe('scaleX(-1)');

                    // Unflipping replaces the Tile, but the new one reuses the cached element
                    viewer.addHandler('tile-drawn', function unflippedHandler(unflippedEvent) {
                        if (unflippedEvent.tile.flipped || unflippedEvent.tile.cacheKey !== cacheKey) {
                            return;
                        }
                        viewer.removeHandler('tile-drawn', unflippedHandler);
                        expect.soft(drawer.getDataToDraw(unflippedEvent.tile).style.transform, 'The cached tile element is no longer mirrored once unflipped').toBe('');
                        done();
                    });
                    event.tiledImage.setFlip(false);
                });
                await finished;
            });

            // ----------
            test('deprecations', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();

                createViewer({
                    tileSources: '/test/data/testpattern.dzi'
                });
                viewer.world.addHandler('add-item', function() {
                    // no current deprecated methods
                    expect.assertions(0);
                    done();
                });
                await finished;
            });

            if (drawerType === 'webgl') {
                // ----------
                test('accepts imageBitmap tile data', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    createViewer();

                    if (typeof createImageBitmap !== 'function') {
                        expect.assertions(0);
                        done();
                        return finished;
                    }

                    // ImageBitmap is the only tile format that can be decoded off the main thread, and texImage2D
                    // uploads it directly. Advertising it is what lets the converter route blobs the fast way.
                    expect(viewer.drawer.getSupportedDataFormats().includes('imageBitmap'), 'WebGL drawer advertises imageBitmap support.').toBeTruthy();

                    const image = new Image();
                    image.onerror = image.onabort = function() {
                        expect.soft(false, 'Test image failed to load.').toBeTruthy();
                        done();
                    };
                    image.onload = function() {
                        createImageBitmap(image).then(function(bitmap) {
                            const tile = {
                                x: 0,
                                y: 0,
                                isRightMost: true,
                                isBottomMost: true,
                                sourceBounds: { width: bitmap.width, height: bitmap.height },
                                tiledImage: {
                                    getIssue: function() { return undefined; },
                                    source: { tileOverlap: 0 }
                                }
                            };
                            const textureInfo = viewer.drawer.internalCacheCreate({ data: bitmap }, tile);
                            expect.soft(textureInfo && textureInfo.texture, 'An ImageBitmap uploads to a WebGL texture directly.').toBeTruthy();
                            viewer.drawer.internalCacheFree(textureInfo);
                            done();
                        });
                    };
                    image.src = '/test/data/A.png';
                    await finished;
                });

                // ----------
                test('Webgl context recovery: enabled. Recreates webgl drawer and fires webgl-context-recovered', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(5000);

                    // Create viewer without tileSources so we can setup testing before we open and draw an image
                    createViewer();

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(true);

                    // Patch before opening an image
                    const oldDrawer = viewer.drawer;
                    const oldGlContext = oldDrawer._glContext;
                    const gl = oldDrawer._glContext.getContext();
                    const originalGetParameter = gl.getParameter;

                    gl.getParameter = function(param) {
                        if (param === gl.MAX_TEXTURE_IMAGE_UNITS) {
                            return 0;
                        }
                        return originalGetParameter.call(this, param);
                    };
                    // the value is queried once per context and cached, so invalidate the cached copy
                    oldGlContext._glNumTextures = 0;

                    // Set up event handler before opening an image
                    viewer.addOnceHandler('webgl-context-recovered', function(event) {
                        gl.getParameter = originalGetParameter;
                        timeout.done();

                        expect.soft(event.drawer, 'event.drawer is present').toBeTruthy();
                        expect.soft(event.drawer, 'event.drawer is the same drawer instance').toBe(oldDrawer);
                        expect.soft(viewer.drawer, 'viewer.drawer is the same drawer instance').toBe(oldDrawer);
                        expect.soft(viewer.drawer, 'viewer.drawer matches event.drawer').toBe(event.drawer);
                        expect.soft(viewer.drawer._glContext, 'glContext is a new instance').not.toBe(oldGlContext);
                        expect.soft(viewer.drawer._glContext.getContext(), 'new glContext has valid context').toBeTruthy();
                        expect.soft(viewer.drawer.getType(), 'viewer.drawer remains WebGL after recovery').toBe('webgl');
                        done();
                    });

                    // open the image - this will trigger draw cycle with patched code and event handlers in place
                    viewer.open('/test/data/testpattern.dzi');
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                test('Webgl context recovery: disabled. Rethrows on WebGL failure (no fallback)', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(5000);

                    // Create viewer without tileSources so we can setup testing before we open and draw an image
                    createViewer();

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(false);

                    // Patch before opening an image so getMaxTextures() returns 0 and draw throws
                    const oldDrawer = viewer.drawer;
                    const gl = oldDrawer._glContext.getContext();
                    const originalGetParameter = gl.getParameter;

                    gl.getParameter = function(param) {
                        if (param === gl.MAX_TEXTURE_IMAGE_UNITS) {
                            return 0;
                        }
                        return originalGetParameter.call(this, param);
                    };
                    oldDrawer._glContext._glNumTextures = 0;

                    const previousOnError = window.onerror;
                    window.onerror = function(message, ...rest) {
                        if (typeof message === 'string' && message.indexOf('MAX_TEXTURE_IMAGE_UNITS') !== -1) {
                            gl.getParameter = originalGetParameter;
                            window.onerror = previousOnError;
                            timeout.done();
                            expect.soft(viewer.drawer, 'viewer.drawer unchanged when recovery disabled (no fallback)').toBe(oldDrawer);
                            expect.soft(viewer.drawer.getType(), 'drawer remains WebGL when recovery disabled').toBe('webgl');
                            done();
                            return true;
                        }
                        if (previousOnError) {
                            return previousOnError.call(this, message, ...rest);
                        }
                        return false;
                    };

                    // open the image - this will trigger draw cycle with patched code; error will be caught by window.onerror
                    viewer.open('/test/data/testpattern.dzi');
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                test('Webgl context recovery: enabled. Falls back to canvas when recreation fails', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(5000);

                    // Create viewer with webgl and canvas so canvas fallback is allowed when recovery fails
                    createViewer({ drawer: ['webgl', 'canvas'] });

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(true);

                    // Patch before opening an image
                    const oldDrawer = viewer.drawer;
                    const gl = oldDrawer._glContext.getContext();
                    const originalGetParameter = gl.getParameter;
                    const originalRequestDrawer = viewer.requestDrawer;

                    gl.getParameter = function(param) {
                        if (param === gl.MAX_TEXTURE_IMAGE_UNITS) {
                            return 0;
                        }
                        return originalGetParameter.call(this, param);
                    };
                    oldDrawer._glContext._glNumTextures = 0;

                    // Patch canvasPrototype.getContext so _recreateContext()'s new canvas gets a context with invalid MAX_TEXTURE_IMAGE_UNITS
                    const originalGetContextProto = canvasPrototype.getContext;
                    getContextPrototypeRestore = function() {
                        canvasPrototype.getContext = originalGetContextProto;
                        getContextPrototypeRestore = null;
                    };
                    canvasPrototype.getContext = function(contextType, options) {
                        const ctx = originalGetContextProto.call(this, contextType, options);
                        if (ctx && typeof ctx.getParameter === 'function' && ctx.MAX_TEXTURE_IMAGE_UNITS !== undefined) {
                            const orig = ctx.getParameter.bind(ctx);
                            ctx.getParameter = function(p) {
                                if (p === ctx.MAX_TEXTURE_IMAGE_UNITS) {
                                    return 0;
                                }
                                return orig(p);
                            };
                        }
                        return ctx;
                    };

                    // Set up event handler before opening an image
                    viewer.addOnceHandler('webgl-context-recovery-failed', function(event) {
                        if (getContextPrototypeRestore) {
                            getContextPrototypeRestore();
                        }
                        viewer.requestDrawer = originalRequestDrawer;
                        gl.getParameter = originalGetParameter;
                        timeout.done();

                        expect.soft(event.drawer, 'event.drawer is the failing WebGL drawer').toBe(oldDrawer);
                        expect.soft(event.canvasDrawer, 'event.canvasDrawer is provided').toBeTruthy();
                        expect.soft(viewer.drawer, 'viewer.drawer is replaced with canvasDrawer').toBe(event.canvasDrawer);
                        expect.soft(viewer.drawer.getType(), 'viewer.drawer switches to CanvasDrawer on failed recovery').toBe('canvas');
                        done();
                    });

                    // open the image - this will trigger draw cycle with patched code and event handlers in place
                    viewer.open('/test/data/testpattern.dzi');
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                test('Webgl context recovery: enabled. Recovery succeeds when new context is valid', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(5000);

                    createViewer();

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(true);

                    // Patch only the current context so first draw throws; do NOT patch getContext,
                    // so the new context created in _recreateContext() will have valid MAX_TEXTURE_IMAGE_UNITS
                    const gl = viewer.drawer._glContext.getContext();
                    const originalGetParameter = gl.getParameter;

                    gl.getParameter = function(param) {
                        if (param === gl.MAX_TEXTURE_IMAGE_UNITS) {
                            return 0;
                        }
                        return originalGetParameter.call(this, param);
                    };
                    viewer.drawer._glContext._glNumTextures = 0;

                    viewer.addOnceHandler('webgl-context-recovered', function(event) {
                        gl.getParameter = originalGetParameter;
                        timeout.done();

                        expect.soft(event.drawer, 'event.drawer is the WebGL drawer').toBeTruthy();
                        expect.soft(event.drawer.getType(), 'drawer remains WebGL after recovery').toBe('webgl');
                        expect.soft(viewer.drawer, 'viewer.drawer is unchanged (same instance)').toBe(event.drawer);
                        expect.soft(viewer.drawer.getType(), 'viewer.drawer remains WebGL after successful recovery').toBe('webgl');
                        done();
                    });

                    viewer.open('/test/data/testpattern.dzi');
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                // Real context loss, as opposed to a patched MAX_TEXTURE_IMAGE_UNITS. The count is cached per context
                // and stays positive after the context is lost, so tiles that are already loaded kept drawing into
                // a dead context without ever triggering recovery. Opens the image, waits until it is fully loaded,
                // then loses the context and redraws. Returns false when WEBGL_lose_context is unavailable.
                const loseContextAfterLoad = function(onLost) {
                    viewer.addOnceHandler('open', function() {
                        viewer.whenFullyLoaded(function() {
                            const gl = viewer.drawer._glContext.getContext();
                            const ext = gl.getExtension('WEBGL_lose_context');
                            if (!ext) {
                                onLost(false);
                                return;
                            }
                            ext.loseContext();
                            expect.soft(gl.isContextLost(), 'context is lost').toBeTruthy();
                            expect.soft(viewer.drawer._glContext.getMaxTextures(), 'a lost context reports no texture units').toBe(0);
                            onLost(true);
                            viewer.forceRedraw();
                        });
                    });
                    viewer.open('/test/data/testpattern.dzi');
                };

                // ----------
                test('Webgl context recovery: enabled. Recovers from real context loss with loaded tiles', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(10000);

                    createViewer();

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(true);
                    const oldDrawer = viewer.drawer;
                    const oldGlContext = oldDrawer._glContext;

                    viewer.addOnceHandler('webgl-context-recovered', function(event) {
                        timeout.done();
                        expect.soft(event.drawer, 'event.drawer is the same drawer instance').toBe(oldDrawer);
                        expect.soft(viewer.drawer._glContext, 'glContext is a new instance').not.toBe(oldGlContext);
                        const gl = viewer.drawer._glContext.getContext();
                        expect.soft(gl && !gl.isContextLost(), 'new glContext is alive').toBeTruthy();
                        expect.soft(viewer.drawer.getType(), 'viewer.drawer remains WebGL after recovery').toBe('webgl');
                        done();
                    });

                    loseContextAfterLoad(function(lost) {
                        if (!lost) {
                            timeout.done();
                            expect.soft(true, 'WEBGL_lose_context unavailable, nothing to test.').toBeTruthy();
                            done();
                        }
                    });
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                test('Webgl context recovery: enabled. Falls back to canvas on real context loss when recreation fails', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(10000);

                    createViewer({ drawer: ['webgl', 'canvas'] });

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(true);
                    const oldDrawer = viewer.drawer;

                    viewer.addOnceHandler('webgl-context-recovery-failed', function(event) {
                        if (getContextPrototypeRestore) {
                            getContextPrototypeRestore();
                        }
                        timeout.done();
                        expect.soft(event.drawer, 'event.drawer is the failing WebGL drawer').toBe(oldDrawer);
                        expect.soft(event.canvasDrawer, 'event.canvasDrawer is provided').toBeTruthy();
                        expect.soft(viewer.drawer.getType(), 'viewer.drawer switches to CanvasDrawer').toBe('canvas');
                        done();
                    });

                    loseContextAfterLoad(function(lost) {
                        if (!lost) {
                            timeout.done();
                            expect.soft(true, 'WEBGL_lose_context unavailable, nothing to test.').toBeTruthy();
                            done();
                            return;
                        }
                        // Only the context recreated after the loss is broken.
                        const originalGetContextProto = canvasPrototype.getContext;
                        getContextPrototypeRestore = function() {
                            canvasPrototype.getContext = originalGetContextProto;
                            getContextPrototypeRestore = null;
                        };
                        canvasPrototype.getContext = function(contextType, options) {
                            const ctx = originalGetContextProto.call(this, contextType, options);
                            if (ctx && typeof ctx.getParameter === 'function' && ctx.MAX_TEXTURE_IMAGE_UNITS !== undefined) {
                                const orig = ctx.getParameter.bind(ctx);
                                ctx.getParameter = function(p) {
                                    return p === ctx.MAX_TEXTURE_IMAGE_UNITS ? 0 : orig(p);
                                };
                            }
                            return ctx;
                        };
                    });
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                test('Webgl context recovery: disabled. Rethrows on real context loss with loaded tiles', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const timeout = Util.timeWatcher(10000);

                    createViewer();

                    if (viewer.drawer.getType() !== 'webgl') {
                        expect.assertions(0);
                        timeout.done();
                        done();
                        return finished;
                    }

                    viewer.drawer.setContextRecoveryEnabled(false);
                    const oldDrawer = viewer.drawer;

                    const previousOnError = window.onerror;
                    const restoreOnError = function() {
                        window.onerror = previousOnError;
                    };
                    window.onerror = function(message, ...rest) {
                        if (typeof message === 'string' && message.indexOf('MAX_TEXTURE_IMAGE_UNITS') !== -1) {
                            restoreOnError();
                            timeout.done();
                            expect.soft(viewer.drawer, 'viewer.drawer unchanged when recovery disabled').toBe(oldDrawer);
                            done();
                            return true;
                        }
                        if (previousOnError) {
                            return previousOnError.call(this, message, ...rest);
                        }
                        return false;
                    };

                    loseContextAfterLoad(function(lost) {
                        if (!lost) {
                            restoreOnError();
                            timeout.done();
                            expect.soft(true, 'WEBGL_lose_context unavailable, nothing to test.').toBeTruthy();
                            done();
                        }
                    });
                    await Promise.all([finished, timeout.finished]);
                });

                // ----------
                // Bad shader (simulated) with fallback. isSupported() functional test rejects WebGL; viewer falls back to canvas. Mirrors demo scenario 3.
                test('Falls back to canvas when WebGL error is detected because of a shader error', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const originalInitShaderProgram = OpenSeadragon.WebGLDrawer.initShaderProgram;
                    let initShaderCallCount = 0;
                    OpenSeadragon.WebGLDrawer.initShaderProgram = function(gl, vsSource, fsSource) {
                        initShaderCallCount++;
                        const originalAttach = gl.attachShader.bind(gl);
                        let attachCount = 0;
                        gl.attachShader = function(program, shader) {
                            attachCount++;
                            if (initShaderCallCount === 1 && attachCount === 1) {
                                shader = null;
                            }
                            return originalAttach(program, shader);
                        };
                        try {
                            return originalInitShaderProgram(gl, vsSource, fsSource);
                        } finally {
                            gl.attachShader = originalAttach;
                        }
                    };
                    initShaderProgramRestore = function() {
                        OpenSeadragon.WebGLDrawer.initShaderProgram = originalInitShaderProgram;
                    };
                    createViewer({ drawer: ['webgl', 'canvas'] });
                    expect(viewer.drawer, 'viewer has a drawer').toBeTruthy();
                    expect(viewer.drawer.getType(), 'viewer uses canvas when WebGL shader fails').toBe('canvas');
                    done();
                    await finished;
                });

                // ----------
                // Simulates failure to draw correctly. isSupported() functional test rejects WebGL; viewer falls back to canvas. Mirrors demo scenario 4.
                test('Falls back to canvas when WebGL fails to correctly draw test pixels', async function() {
                    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                    const originalGetContext = canvasPrototype.getContext;
                    getContextPrototypeRestore = function() {
                        canvasPrototype.getContext = originalGetContext;
                    };
                    canvasPrototype.getContext = function(type, options) {
                        const gl = originalGetContext.call(this, type, options);
                        if (gl && (type === 'webgl2' || type === 'webgl')) {
                            const originalReadPixels = gl.readPixels.bind(gl);
                            gl.readPixels = function(x, y, width, height, format, pixelType, pixels) {
                                originalReadPixels(x, y, width, height, format, pixelType, pixels);
                                if (pixels && pixels.length) {
                                    for (let i = 0; i < pixels.length; i++) {
                                        pixels[i] = 0;
                                    }
                                }
                            };
                        }
                        return gl;
                    };
                    createViewer({ drawer: ['webgl', 'canvas'] });
                    expect(viewer.drawer, 'viewer has a drawer').toBeTruthy();
                    expect(viewer.drawer.getType(), 'viewer uses canvas when WebGL readback fails').toBe('canvas');
                    done();
                    await finished;
                });
            }
        });
    }

})();
