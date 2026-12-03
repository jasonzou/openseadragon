import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, Util, testLog */

describe('TypeConversion', function() {
    const Converter = OpenSeadragon.converter;
    // The converter takes the tile it works for, but only reads it for
    // bookkeeping; these tests convert detached data with an empty one.
    const noTile = () => ({}) as OpenSeadragon.Tile;

    let viewer;

    //we override jobs: remember original function
    const originalJob = OpenSeadragon.ImageLoader.prototype.addJob;

    //event awaiting
    function waitFor(predicate) {
        const time = setInterval(() => {
            if (predicate()) {
                clearInterval(time);
            }
        }, 20);
    }

    //hijack conversion paths
    //count jobs: how many items we process?
    let jobCounter = 0;
    OpenSeadragon.ImageLoader.prototype.addJob = function (options) {
        jobCounter++;
        return originalJob.call(this, options);
    };

    // Replace conversion with our own system and test: __TEST__ prefix must be used, otherwise
    // other tests will interfere
    // Note: this is not the same as in the production conversion, where CANVAS on its own does not exist
    let imageToCanvas = 0, srcToImage = 0, context2DtoImage = 0, canvasToContext2D = 0, imageToUrl = 0,
        canvasToUrl = 0;
    //set all same costs to get easy testing, know which path will be taken
    Converter.learn("__TEST__canvas", "__TEST__url", (tile, canvas) => {
        canvasToUrl++;
        return canvas.toDataURL();
    }, 1, 1);
    Converter.learn("__TEST__image", "__TEST__url", (tile,image) => {
        imageToUrl++;
        return image.url;
    }, 1, 1);
    Converter.learn("__TEST__canvas", "__TEST__context2d", (tile,canvas) => {
        canvasToContext2D++;
        return canvas.getContext("2d");
    }, 1, 1);
    Converter.learn("__TEST__context2d", "__TEST__canvas", (tile,context2D) => {
        context2DtoImage++;
        return context2D.canvas;
    }, 1, 1);
    Converter.learn("__TEST__image", "__TEST__canvas", (tile,image) => {
        imageToCanvas++;
        const canvas = document.createElement( 'canvas' );
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');
        context.drawImage( image, 0, 0 );
        return canvas;
    }, 1, 1);
    Converter.learn("__TEST__url", "__TEST__image", (tile, url) => {
        return new Promise((resolve, reject) => {
            srcToImage++;
            const img = new Image();
            img.onerror = img.onabort = (e: Event | string) => reject(typeof e === "string" ? e : (e as ErrorEvent).message || e);
            img.onload = () => resolve(img);
            img.src = url;
        });
    }, 1, 1);

    let canvasDestroy = 0, imageDestroy = 0, contex2DDestroy = 0, urlDestroy = 0;
    //also learn destructors
    Converter.learnDestroy("__TEST__canvas", canvas => {
        canvas.width = canvas.height = 0;
        canvasDestroy++;
    });
    Converter.learnDestroy("__TEST__image", () => {
        imageDestroy++;
    });
    Converter.learnDestroy("__TEST__context2d", () => {
        contex2DDestroy++;
    });
    Converter.learnDestroy("__TEST__url", () => {
        urlDestroy++;
    });



    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200, //should be enough to fit test inside the cache
            springStiffness: 100 // Faster animation = faster tests
        });
        OpenSeadragon.ImageLoader.prototype.addJob = originalJob;
    });

    afterEach(function () {
        if (viewer && viewer.close) {
            viewer.close();
        }

        viewer = null;
        imageToCanvas = 0; srcToImage = 0; context2DtoImage = 0;
        canvasToContext2D = 0; imageToUrl = 0; canvasToUrl = 0;
        canvasDestroy = 0; imageDestroy = 0; contex2DDestroy = 0; urlDestroy = 0;
    });


    // ----------
    // Names the types visited by a conversion path, e.g. "rasterBlob -> imageBitmap -> context2d".
    function describePath(from, to) {
        const path = Converter.getConversionPath(from, to);
        if (!path) {
            return undefined;
        }
        return [from].concat(path.map(edge => edge.target.value)).join(" -> ");
    }

    test('Edge weights order conversions by declared cost', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // 'learn' used to build weights with '^', which is XOR in JS and not exponentiation, so a cheaper
        // costPower could produce a heavier edge. Weights must be monotonic in costPower for Dijkstra to
        // mean anything.
        Converter.learn("__COST__a", "__COST__b", (tile, x) => x, 1, 1);
        Converter.learn("__COST__a", "__COST__c", (tile, x) => x, 3, 1);
        Converter.learn("__COST__b", "__COST__d", (tile, x) => x, 1, 1);
        Converter.learn("__COST__c", "__COST__d", (tile, x) => x, 1, 1);
        // Cheap two-hop route must beat the expensive one, despite having the same number of steps.
        expect(describePath("__COST__a", "__COST__d"), "Cheaper costPower wins over an equally long but more expensive path.").toBe("__COST__a -> __COST__b -> __COST__d");

        // Also monotonic within a single power class, via costMultiplier.
        Converter.learn("__COST__e", "__COST__f", (tile, x) => x, 1, 1);
        Converter.learn("__COST__e", "__COST__g", (tile, x) => x, 1, 50);
        Converter.learn("__COST__f", "__COST__h", (tile, x) => x, 1, 1);
        Converter.learn("__COST__g", "__COST__h", (tile, x) => x, 1, 1);
        expect(describePath("__COST__e", "__COST__h"), "Smaller costMultiplier wins within the same cost class.").toBe("__COST__e -> __COST__f -> __COST__h");

        done();
        await finished;
    });

    test('Built-in conversion routes prefer imageBitmap decoding', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // What the WebGL drawer asks for. A blob must be decoded straight to an ImageBitmap: that is the only
        // hop that can run off the main thread, and texImage2D uploads an ImageBitmap directly.
        expect(describePath("rasterBlob", ["context2d", "image", "imageBitmap"]), "WebGL-style targets decode a blob straight to an ImageBitmap.").toBe("rasterBlob -> imageBitmap");

        // What the canvas drawer asks for. It cannot take an ImageBitmap, but going through one still beats
        // the objectURL + Image round trip.
        expect(describePath("rasterBlob", ["context2d"]), "Canvas-style targets still decode via ImageBitmap before rasterizing.").toBe("rasterBlob -> imageBitmap -> context2d");

        done();
        await finished;
    });

    test('Conversion path deduction', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        expect(Converter.getConversionPath("__TEST__url", "__TEST__image"), "Type conversion ok between TEST types.").toBeTruthy();
        expect(Converter.getConversionPath("image", "context2d"), "Type conversion ok between real types.").toBeTruthy();

        expect(Converter.getConversionPath("image", "__TEST__image"), "Type conversion not possible between TEST and real types.").toBe(undefined);
        expect(Converter.getConversionPath("__TEST__canvas", "context2d"), "Type conversion not possible between TEST and real types.").toBe(undefined);

        done();
        await finished;
    });

    test('PriorityQueue insert, insertAll and clone', function () {
        const queue = new OpenSeadragon.PriorityQueue();
        queue.insert(3, "c");
        queue.insert(1, "a");
        queue.insert(2, "b");
        expect(queue.peek(), "insert keeps the lowest key at the root").toBe("a");

        const copy = queue.clone();
        expect(copy.getCount(), "clone copies every item").toBe(3);

        const merged = new OpenSeadragon.PriorityQueue();
        merged.insert(0, "z");
        merged.insertAll(queue);
        expect([merged.remove().value, merged.remove().value, merged.remove().value, merged.remove().value], "insertAll into a non-empty queue keeps key order").toStrictEqual(["z", "a", "b", "c"]);
    });

    test('guessType names unknown DOM elements', function () {
        expect(Converter.guessType(document.createElement("foo"))).toBe("foo");
    });

    test('Copy of build-in types', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        //prepare data
        const URL = "/test/data/A.png";
        const image = new Image();
        image.onerror = image.onabort = () => {
            expect.soft(false, "Image data preparation failed to load!").toBeTruthy();
            done();
        };
        const canvas = document.createElement( 'canvas' );
        //test when ready
        image.onload = async () => {
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d');
            context.drawImage( image, 0, 0 );

            //copy context
            const context2 = await Converter.copy(noTile(), context, "context2d");
            expect.soft(context, "Copy is not the same as original canvas.").not.toBe(context2);
            expect.soft(typeof context, "Type of copies equals.").toBe(typeof context2);
            expect.soft(context.canvas.toDataURL(), "Data is equal.").toBe(context2.canvas.toDataURL());

            //copy image: an Image has no API to write pixels into it, so the copy is the original
            const image2 = await Converter.copy(noTile(), image, "image");
            expect.soft(image, "Copy of an image is the original, images are immutable.").toBe(image2);
            expect.soft(image.src, "Data is equal.").toBe(image2.src);

            done();
        };
        image.src = URL;
        await finished;
    });

    // ----------
    test('Manual Data Converters: testing conversion, copies & destruction', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        //load image object: url -> image
        Converter.convert(null, "/test/data/A.png", "__TEST__url", "__TEST__image").then(i => {
            expect.soft(OpenSeadragon.type(i), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion happened.").toBe(1);

            expect.soft(urlDestroy, "Url destructor not called automatically.").toBe(0);
            Converter.destroy("/test/data/A.png", "__TEST__url");
            expect.soft(urlDestroy, "Url destructor called.").toBe(1);

            expect.soft(imageDestroy, "Image destructor not called.").toBe(0);
            return Converter.convert(noTile(), i, "__TEST__image", "__TEST__canvas");
        }).then(c => { //path image -> canvas
            expect.soft(OpenSeadragon.type(c), "Got canvas object after conversion.").toBe("canvas");
            expect.soft(srcToImage, "Conversion ulr->image did not happen.").toBe(1);
            expect.soft(imageToCanvas, "Conversion image->canvas happened.").toBe(1);
            expect.soft(urlDestroy, "Url destructor not called.").toBe(1);
            expect.soft(imageDestroy, "Image destructor not called unless we ask it.").toBe(0);
            return Converter.convert(noTile(), c, "__TEST__canvas", "__TEST__image");
        }).then(i => { //path canvas, image: canvas -> url -> image
            expect.soft(OpenSeadragon.type(i), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion ulr->image happened.").toBe(2);
            expect.soft(imageToCanvas, "Conversion image->canvas did not happened.").toBe(1);
            expect.soft(context2DtoImage, "Conversion c2d->image did not happened.").toBe(0);
            expect.soft(canvasToContext2D, "Conversion canvas->c2d did not happened.").toBe(0);
            expect.soft(canvasToUrl, "Conversion canvas->url happened.").toBe(1);
            expect.soft(imageToUrl, "Conversion image->url did not happened.").toBe(0);

            expect.soft(urlDestroy, "Url destructor called.").toBe(2);
            expect.soft(imageDestroy, "Image destructor not called.").toBe(0);
            expect.soft(canvasDestroy, "Canvas destructor called.").toBe(0);
            expect.soft(contex2DDestroy, "Image destructor not called.").toBe(0);
            done();
        });
        await finished;
    });

    test('Data Converters via Cache object: testing conversion & destruction', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const dummyTile = MockSeadragon.getTile("", MockSeadragon.getTiledImage(), {cacheKey: "key"});
        const cache = MockSeadragon.getCacheRecord();
        cache.addTile(dummyTile, "/test/data/A.png", "__TEST__url");

        //load image object: url -> image
        cache.transformTo("__TEST__image").then(_ => {
            expect.soft(OpenSeadragon.type(cache.data), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion happened.").toBe(1);
            expect.soft(urlDestroy, "Url destructor called.").toBe(1);
            expect.soft(imageDestroy, "Image destructor not called.").toBe(0);
            return cache.transformTo("__TEST__canvas");
        }).then(_ => { //path image -> canvas
            expect.soft(OpenSeadragon.type(cache.data), "Got canvas object after conversion.").toBe("canvas");
            expect.soft(srcToImage, "Conversion ulr->image did not happen.").toBe(1);
            expect.soft(imageToCanvas, "Conversion image->canvas happened.").toBe(1);
            expect.soft(urlDestroy, "Url destructor not called.").toBe(1);
            expect.soft(imageDestroy, "Image destructor called.").toBe(1);
            return cache.transformTo("__TEST__image");
        }).then(_ => { //path canvas, image: canvas -> url -> image
            expect.soft(OpenSeadragon.type(cache.data), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion ulr->image happened.").toBe(2);
            expect.soft(imageToCanvas, "Conversion image->canvas did not happened.").toBe(1);
            expect.soft(context2DtoImage, "Conversion c2d->image did not happened.").toBe(0);
            expect.soft(canvasToContext2D, "Conversion canvas->c2d did not happened.").toBe(0);
            expect.soft(canvasToUrl, "Conversion canvas->url happened.").toBe(1);
            expect.soft(imageToUrl, "Conversion image->url did not happened.").toBe(0);

            expect.soft(urlDestroy, "Url destructor called.").toBe(2);
            expect.soft(imageDestroy, "Image destructor not called.").toBe(1);
            expect.soft(canvasDestroy, "Canvas destructor called.").toBe(1);
            expect.soft(contex2DDestroy, "Image destructor not called.").toBe(0);
        }).then(_ => {
            cache.destroy();

            expect.soft(urlDestroy, "Url destructor not called.").toBe(2);
            expect.soft(imageDestroy, "Image destructor called.").toBe(2);
            expect.soft(canvasDestroy, "Canvas destructor not called.").toBe(1);
            expect.soft(contex2DDestroy, "Image destructor not called.").toBe(0);

            done();
        });
        await finished;
    });

    test('Data Converters via Cache object: testing set/get', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const dummyTile = MockSeadragon.getTile("", MockSeadragon.getTiledImage(), {cacheKey: "key"});
        const cache = MockSeadragon.getCacheRecord({
            testGetSet: async function(type) {
                const value = await cache.getDataAs(type, false);
                await cache.setDataAs(value, type);
                return value;
            }
        });
        cache.addTile(dummyTile, "/test/data/A.png", "__TEST__url");

        //load image object: url -> image
        cache.testGetSet("__TEST__image").then(_ => {
            expect.soft(OpenSeadragon.type(cache.data), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion happened.").toBe(1);
            expect.soft(urlDestroy, "Url destructor called.").toBe(1);
            expect.soft(imageDestroy, "Image destructor not called.").toBe(0);
            return cache.testGetSet("__TEST__canvas");
        }).then(_ => { //path image -> canvas
            expect.soft(OpenSeadragon.type(cache.data), "Got canvas object after conversion.").toBe("canvas");
            expect.soft(srcToImage, "Conversion ulr->image did not happen.").toBe(1);
            expect.soft(imageToCanvas, "Conversion image->canvas happened.").toBe(1);
            expect.soft(urlDestroy, "Url destructor not called.").toBe(1);
            expect.soft(imageDestroy, "Image destructor called.").toBe(1);
            return cache.testGetSet("__TEST__image");
        }).then(_ => { //path canvas, image: canvas -> url -> image
            expect.soft(OpenSeadragon.type(cache.data), "Got image object after conversion.").toBe("image");
            expect.soft(srcToImage, "Conversion ulr->image happened.").toBe(2);
            expect.soft(imageToCanvas, "Conversion image->canvas did not happened.").toBe(1);
            expect.soft(context2DtoImage, "Conversion c2d->image did not happened.").toBe(0);
            expect.soft(canvasToContext2D, "Conversion canvas->c2d did not happened.").toBe(0);
            expect.soft(canvasToUrl, "Conversion canvas->url happened.").toBe(1);
            expect.soft(imageToUrl, "Conversion image->url did not happened.").toBe(0);

            expect.soft(urlDestroy, "Url destructor called.").toBe(2);
            expect.soft(imageDestroy, "Image destructor not called.").toBe(1);
            expect.soft(canvasDestroy, "Canvas destructor called.").toBe(1);
            expect.soft(contex2DDestroy, "Image destructor not called.").toBe(0);
        }).then(_ => {
            cache.destroy();

            expect.soft(urlDestroy, "Url destructor not called.").toBe(2);
            expect.soft(imageDestroy, "Image destructor called.").toBe(2);
            expect.soft(canvasDestroy, "Canvas destructor not called.").toBe(1);
            expect.soft(contex2DDestroy, "Image destructor not called.").toBe(0);

            done();
        });
        await finished;
    });

    test('Deletion cache after a copy was requested but not yet processed.', async function () {
        const { promise: doneFinished, resolve: done } = Promise.withResolvers<void>();

        let conversionHappened = false;
        Converter.learn("__TEST__url", "__TEST__longConversionProcessForTesting", (tile, value) => {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    conversionHappened = true;
                    resolve("modified " + value);
                }, 20);
            });
        }, 1, 1);
        let longConversionDestroy = 0;
        Converter.learnDestroy("__TEST__longConversionProcessForTesting", _ => {
            longConversionDestroy++;
        });

        const dummyTile = MockSeadragon.getTile("", MockSeadragon.getTiledImage(), {cacheKey: "key"});
        const cache = MockSeadragon.getCacheRecord();
        cache.addTile(dummyTile, "/test/data/A.png", "__TEST__url");
        cache.getDataAs("__TEST__longConversionProcessForTesting").then(convertedData => {
            expect.soft(longConversionDestroy, "Copy already destroyed.").toBe(1);
            expect.soft(cache.loaded, "Cache was destroyed.").toBeFalsy();
            expect.soft(cache.data, "Already destroyed cache does not return data.").toBeNull();
            expect.soft(urlDestroy, "Url was destroyed.").toBe(1);
            expect.soft(conversionHappened, "Conversion was fired.").toBeTruthy();
            //destruction will likely happen after we finish current async callback
            setTimeout(async () => {
                expect.soft(longConversionDestroy, "Copy destroyed.").toBe(1);
                done();
            }, 25);
        });
        expect(cache.loaded, "Cache is still not loaded.").toBeTruthy();
        expect(cache.data, "Get data does not override cache.").toBe("/test/data/A.png");
        expect(cache.type, "Cache did not change its type.").toBe("__TEST__url");
        cache.destroy();
        expect(cache.type, "Type erased immediatelly as the data copy is out.").toBeFalsy();
        expect(urlDestroy, "We destroyed cache before copy conversion finished.").toBe(1);
        await doneFinished;
    });

    test('Deletion cache while being in the conversion process', async function () {
        const { promise: doneFinished, resolve: done } = Promise.withResolvers<void>();

        let conversionHappened = false;
        Converter.learn("__TEST__url", "__TEST__longConversionProcessForTesting", (tile, value) => {
            return new Promise((resolve, reject) => {
                setTimeout(() => {
                    conversionHappened = true;
                    resolve("modified " + value);
                }, 20);
            });
        }, 1, 1);
        let destructionHappened = false;
        Converter.learnDestroy("__TEST__longConversionProcessForTesting", _ => {
            destructionHappened = true;
        });

        const dummyTile = MockSeadragon.getTile("", MockSeadragon.getTiledImage(), {cacheKey: "key"});
        const cache = MockSeadragon.getCacheRecord();
        cache.addTile(dummyTile, "/test/data/A.png", "__TEST__url");
        cache.transformTo("__TEST__longConversionProcessForTesting").then(_ => {
            expect.soft(conversionHappened, "Interrupted conversion finished.").toBeTruthy();
            expect.soft(cache.loaded, "Cache is loaded.").toBeTruthy();
            expect.soft(cache.data, "We got the correct data.").toBe("modified /test/data/A.png");
            expect.soft(cache.type, "Cache declares new type.").toBe("__TEST__longConversionProcessForTesting");
            expect.soft(urlDestroy, "Url was destroyed.").toBe(1);

            //destruction will likely happen after we finish current async callback
            setTimeout(() => {
                expect.soft(destructionHappened, "Interrupted conversion finished.").toBeTruthy();
                done();
            }, 25);
        });
        expect(!cache.loaded, "Cache is still not loaded.").toBeTruthy();
        expect(cache.data, "Cache is still not loaded.").toBe(undefined);
        expect(cache.type, "Cache already declares new type.").toBe("__TEST__longConversionProcessForTesting");
        cache.destroy();
        expect(cache.type, "Type not erased immediatelly as we still process the data.").toBe("__TEST__longConversionProcessForTesting");
        expect(!conversionHappened, "We destroyed cache before conversion finished.").toBeTruthy();
        await doneFinished;
    });

    test('ImageBitmap is closed when destroyed', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const bitmap = await OpenSeadragon.converter.convert(noTile(), "/test/data/A.png", "__private__imageUrl", "imageBitmap");
        expect(bitmap.width > 0 && bitmap.height > 0, "Decoded bitmap has dimensions.").toBeTruthy();

        // Without a registered destructor the pixels would sit around until the collector runs, long after the
        // cache decided to evict them. close() zeroes the dimensions.
        OpenSeadragon.converter.destroy(bitmap, "imageBitmap");
        expect(bitmap.width, "Destroyed bitmap released its width.").toBe(0);
        expect(bitmap.height, "Destroyed bitmap released its height.").toBe(0);

        done();
        await finished;
    });

    test('A failing tile is not fetched twice', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const originalFetch = window.fetch;
        let fetchCount = 0;
        window.fetch = function (...args: Parameters<typeof fetch>) {
            fetchCount++;
            return originalFetch.apply(window, args);
        };

        let rejected = false;
        try {
            await OpenSeadragon.converter.convert(noTile(), "/test/data/this-tile-does-not-exist.png",
                "__private__imageUrl", "imageBitmap");
        } catch (e) {
            rejected = true;
        } finally {
            window.fetch = originalFetch;
        }

        expect(rejected, "A missing tile rejects instead of resolving with nothing.").toBeTruthy();
        // The worker reports HTTP and decode errors by rejecting, just like a dead worker does. Falling back
        // on every rejection re-fetched broken tiles on the main thread, doubling the failed traffic - and
        // multiplying it further once tile retries kick in. Only worker death is worth falling back for.
        // (Counted on the main thread: when the worker is used this is 0, when it is unavailable it is 1.)
        expect(fetchCount <= 1, "The missing tile is requested at most once, was " + fetchCount + ".").toBeTruthy();

        done();
        await finished;
    });

    // A main-thread stall makes every in-flight conversion's 15 s timer fire in the same tick. Counting each
    // of them as a separate strike retired a perfectly healthy worker for the rest of the session, after
    // which every tile decoded on the main thread.
    test('Simultaneous worker timeouts do not retire the worker', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const originalFetch = window.fetch;
        const originalSetTimeout = window.setTimeout;
        const originalNow = OpenSeadragon.now;
        let fetchCount = 0;
        window.fetch = function (...args: Parameters<typeof fetch>) {
            fetchCount++;
            return originalFetch.apply(window, args);
        };

        // Probe: the worker fetches on its own thread, so a main-thread fetch means there is no worker here
        // (no createImageBitmap, a CSP that blocks blob: workers, ...) and there is nothing to test.
        await OpenSeadragon.converter.convert(noTile(), "/test/data/A.png", "__private__imageUrl", "imageBitmap");
        if (fetchCount > 0) {
            window.fetch = originalFetch;
            expect(true, "No decoding worker in this environment, nothing to retire.").toBeTruthy();
            done();
            return finished;
        }

        // Conversion reaches postWorker() synchronously (converter.convert calls the first edge's transform
        // directly), so the three timers below are all captured in one turn - no worker reply can land in
        // between and reset the strike count.
        const captured = [];
        window.setTimeout = function (fn, delay, ...rest) {
            if (delay === 15000) {
                captured.push(fn);
                return -1;
            }
            return originalSetTimeout.call(window, fn, delay, ...rest);
        };

        const pending = [];
        for (let i = 0; i < 3; i++) {
            pending.push(OpenSeadragon.converter.convert(
                noTile(), "/test/data/A.png", "__private__imageUrl", "imageBitmap").catch(() => undefined));
        }
        window.setTimeout = originalSetTimeout;
        expect(captured.length, "Three conversions are waiting on the worker.").toBe(3);

        // Freeze the clock so all three timeouts are indistinguishable in time, which is exactly the stall
        // case: they say nothing about the worker's health and must collapse into a single strike.
        const frozen = originalNow.call(OpenSeadragon);
        OpenSeadragon.now = function () { return frozen; };
        try {
            for (let i = 0; i < captured.length; i++) {
                captured[i]();
            }
        } finally {
            OpenSeadragon.now = originalNow;
        }
        await Promise.all(pending);

        fetchCount = 0;
        const bitmap = await OpenSeadragon.converter.convert(
            noTile(), "/test/data/A.png", "__private__imageUrl", "imageBitmap");
        window.fetch = originalFetch;

        expect(bitmap && bitmap.width > 0, "Conversion still works after the burst of timeouts.").toBeTruthy();
        expect(fetchCount, "The worker survived: decoding did not fall back to the main thread, fetches was " + fetchCount + ".").toBe(0);

        OpenSeadragon.converter.destroy(bitmap, "imageBitmap");
        done();
        await finished;
    });

    // For AJAX tiles the download already succeeded by the time the blob is decoded, so tile retries never
    // revisit this step. A timeout rejected as an ordinary failure marked a valid tile as missing for good.
    test('A worker timeout on blob decoding falls back to the main thread', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const originalFetch = window.fetch;
        const originalSetTimeout = window.setTimeout;
        let fetchCount = 0;
        window.fetch = function (...args: Parameters<typeof fetch>) {
            fetchCount++;
            return originalFetch.apply(window, args);
        };
        const blob = await OpenSeadragon.converter.convert(noTile(), "/test/data/A.png", "__private__imageUrl", "rasterBlob");
        window.fetch = originalFetch;
        if (fetchCount > 0) {
            expect(true, "No decoding worker in this environment, nothing to time out.").toBeTruthy();
            done();
            return finished;
        }

        const captured = [];
        window.setTimeout = function (fn, delay, ...rest) {
            if (delay === 15000) {
                captured.push(fn);
                return -1;
            }
            return originalSetTimeout.call(window, fn, delay, ...rest);
        };
        const pending = OpenSeadragon.converter.convert(noTile(), blob, "rasterBlob", "imageBitmap");
        window.setTimeout = originalSetTimeout;
        expect(captured.length, "The blob conversion is waiting on the worker.").toBe(1);

        captured[0]();
        let bitmap;
        try {
            bitmap = await pending;
        } catch (e) {
            bitmap = undefined;
        }
        expect(bitmap && bitmap.width > 0, "The timed out tile was decoded on the main thread instead of failing.").toBeTruthy();

        if (bitmap) {
            OpenSeadragon.converter.destroy(bitmap, "imageBitmap");
        }
        done();
        await finished;
    });

    test('A blob the worker cannot decode still rejects', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const garbage = new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/png" });
        let rejected = false;
        try {
            await OpenSeadragon.converter.convert(noTile(), garbage, "rasterBlob", "imageBitmap");
        } catch (e) {
            rejected = true;
        }
        expect(rejected, "Undecodable data is reported as a failure, not retried into a tile.").toBeTruthy();
        done();
        await finished;
    });

    test('Real types conversion', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const imageUrl = "/test/data/A.png";
        // note: __private__imageUrl is used internally
        const image1 = await OpenSeadragon.converter.convert(noTile(), imageUrl, "__private__imageUrl", "image");

        const blob = await OpenSeadragon.converter.convert(noTile(), imageUrl, "__private__imageUrl", "rasterBlob");
        const bitmap = await OpenSeadragon.converter.convert(noTile(), blob, "rasterBlob", "imageBitmap");
        const image2 =  await OpenSeadragon.converter.convert(noTile(), bitmap, "imageBitmap", "image");

        const bitmap2 = await OpenSeadragon.converter.convert(noTile(), imageUrl, "__private__imageUrl", "imageBitmap");
        const image3 = await OpenSeadragon.converter.convert(noTile(), bitmap2, "imageBitmap", "image");

        const test1 = await compareImages(image1, image2);
        expect(test1.passed, "Images 1-2 are equal.").toBeTruthy();

        const test2 = await compareImages(image1, image3);
        expect(test2.passed, "Images 1-3 are equal.").toBeTruthy();
        done();
        await finished;
    });

    test('Conversion failures reject instead of resolving or hanging', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // A conversion that cannot be routed must NOT reject: a missing path is a static property of the
        // conversion graph, so rejecting would report it per tile and take each of those tiles down for
        // good. It reports the problem and resolves with nothing, leaving the caller its existing data.
        let noPathRejected = false;
        let noPathResult = "not resolved";
        try {
            noPathResult = await Converter.convert(noTile(), "whatever", "__TEST__url", "context2d");
        } catch (e) {
            noPathRejected = true;
        }
        expect(noPathRejected, "Conversion without a known path does not reject.").toBeFalsy();
        expect(noPathResult, "Conversion without a known path resolves with nothing.").toBe(undefined);

        // Copying a closed ImageBitmap used to leave the promise pending forever: the copy went through
        // createImageBitmap() without a rejection handler, and a closed bitmap reports zero dimensions.
        const imageUrl = "/test/data/A.png";
        const bitmap = await Converter.convert(noTile(), imageUrl, "__private__imageUrl", "imageBitmap");
        const bitmapCopy = await Converter.copy(noTile(), bitmap, "imageBitmap");
        expect(bitmap, "Copy of an ImageBitmap is a new object.").not.toBe(bitmapCopy);
        expect(bitmapCopy.width, "Copy of an ImageBitmap keeps its width.").toBe(bitmap.width);
        expect(bitmapCopy.height, "Copy of an ImageBitmap keeps its height.").toBe(bitmap.height);

        // The copy must be independent of the original: closing one must not close the other.
        bitmap.close();
        expect(bitmapCopy.width > 0, "Copy survives closing the original.").toBe(true);

        let closedRejected = false;
        await Promise.race([
            Converter.copy(noTile(), bitmap, "imageBitmap").catch(() => {
                closedRejected = true;
            }),
            new Promise(resolve => setTimeout(resolve, 2000))
        ]);
        expect(closedRejected, "Copy of a closed ImageBitmap rejects rather than never settling.").toBeTruthy();
        bitmapCopy.close();

        // toBlob() reports failure by passing null, which used to be resolved as if it were valid data.
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d');
        const originalToBlob = canvas.toBlob;
        canvas.toBlob = function (callback) {
            callback(null);
        };
        let toBlobRejected = false;
        try {
            await Converter.convert(noTile(), context, "context2d", "rasterBlob");
        } catch (e) {
            toBlobRejected = true;
        }
        canvas.toBlob = originalToBlob;
        expect(toBlobRejected, "Failing canvas.toBlob() rejects rather than resolving with null.").toBeTruthy();

        done();
        await finished;
    });

    test('Copy of an image never re-decodes or re-downloads', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const response = await fetch("/test/data/A.png");
        const blob = await response.blob();
        const image = await Converter.convert(noTile(), blob, "rasterBlob", "image");
        expect(image.naturalWidth > 0, "Blob decoded into a usable image.").toBeTruthy();

        // The object URL is revoked once the image has decoded, so a copy going through image.src would
        // have nothing to load from. It does not need to: copying an image hands back the same element.
        const copy = await Converter.copy(noTile(), image, "image");
        expect(copy, "Copy of a blob-backed image is the original element.").toBe(image);
        expect(copy.naturalWidth > 0, "Copy is still usable after the object URL was revoked.").toBeTruthy();

        done();
        await finished;
    });

    async function compareImages(imgA, imgB, {
        perChannel = false,       // compare RGBA channels individually
        tolerancePct = 1.0,       // allowed % of pixels that differ (0 - 100)
        threshold = 10            // per-pixel per-channel threshold (0 - 255)
    } = {}) {
        const w = imgA.naturalWidth, h = imgA.naturalHeight;
        if (!w || !h) throw new Error("imgA has no size");

        const ctxA = await OpenSeadragon.converter.convert(noTile(), imgA, "image", "context2d");
        const a = ctxA.getImageData(0, 0, w, h).data;

        const ctxB = await OpenSeadragon.converter.convert(noTile(), imgB, "image", "context2d");
        const b = ctxB.getImageData(0, 0, w, h).data;

        // Compare
        const nPx = w * h;
        let diffPixels = 0;
        let sqErrSum = 0;

        for (let i = 0; i < a.length; i += 4) {
            const dr = Math.abs(a[i  ] - b[i  ]);
            const dg = Math.abs(a[i+1] - b[i+1]);
            const db = Math.abs(a[i+2] - b[i+2]);
            const da = Math.abs(a[i+3] - b[i+3]);

            const d = perChannel ? Math.max(dr, dg, db, da)
                : Math.abs(0.2126*(a[i]-b[i]) + 0.7152*(a[i+1]-b[i+1]) + 0.0722*(a[i+2]-b[i+2]));

            if (d > threshold) diffPixels++;
            sqErrSum += dr*dr + dg*dg + db*db;  //RMSE
        }

        const diffPct = (diffPixels / nPx) * 100;
        const rmse = Math.sqrt(sqErrSum / (nPx * 3));
        const passed = diffPct <= tolerancePct;

        return { passed, diffPct, rmse, width: w, height: h };
    }

    test('imageBitmap lifecycle: destroy closes bitmap and zero-dimensions it, copies are independent', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        if (typeof createImageBitmap === 'undefined') {
            expect.assertions(0);
            done();
            return finished;
        }

        const base64Png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
        const byteCharacters = atob(base64Png);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: "image/png" });

        // 1. Convert rasterBlob -> imageBitmap
        const bmp = await OpenSeadragon.converter.convert(noTile(), blob, "rasterBlob", "imageBitmap");
        expect(bmp instanceof ImageBitmap, "Got ImageBitmap instance from conversion.").toBeTruthy();
        expect(bmp.width, "ImageBitmap width is positive before destroy.").toBe(1);
        expect(bmp.height, "ImageBitmap height is positive before destroy.").toBe(1);

        // 2. Copy the ImageBitmap
        const bmpCopy = await OpenSeadragon.converter.copy(noTile(), bmp, "imageBitmap");
        expect(bmpCopy instanceof ImageBitmap, "Copy returned an ImageBitmap instance.").toBeTruthy();
        expect(bmp, "Copy is an independent instance.").not.toBe(bmpCopy);
        expect(bmpCopy.width, "Copied ImageBitmap width is valid.").toBe(1);
        expect(bmpCopy.height, "Copied ImageBitmap height is valid.").toBe(1);

        // 3. Destroy original ImageBitmap
        await OpenSeadragon.converter.destroy(bmp, "imageBitmap");
        expect(bmp.width, "Original ImageBitmap width is 0 after destroy (bmp.close() called).").toBe(0);
        expect(bmp.height, "Original ImageBitmap height is 0 after destroy (bmp.close() called).").toBe(0);

        // 4. Verify the copy remains open and independent
        expect(bmpCopy.width, "Copied ImageBitmap width remains 1 after original was destroyed.").toBe(1);
        expect(bmpCopy.height, "Copied ImageBitmap height remains 1 after original was destroyed.").toBe(1);

        // 5. Destroy the copy
        await OpenSeadragon.converter.destroy(bmpCopy, "imageBitmap");
        expect(bmpCopy.width, "Copied ImageBitmap width is 0 after destroy (bmp.close() called).").toBe(0);
        expect(bmpCopy.height, "Copied ImageBitmap height is 0 after destroy (bmp.close() called).").toBe(0);

        done();
        await finished;
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const DataTypeConverter = OpenSeadragon.DataTypeConverter;
        expect(typeof DataTypeConverter, 'a constructor function').toBe('function');
        expect(Object.keys(DataTypeConverter.prototype).sort(), 'public methods are own enumerable prototype members')
            .toStrictEqual(['convert', 'copy', 'destroy', 'existsType', 'getConversionPath',
                'getConversionPathFinalType', 'getKnownTypes', 'guessType', 'learn', 'learnDestroy']);
        expect(DataTypeConverter.prototype.constructor, 'prototype.constructor').toBe(DataTypeConverter);
        expect(Converter instanceof DataTypeConverter, 'the global converter is an instance').toBe(true);

        const fresh = new DataTypeConverter();
        expect(fresh.getKnownTypes().sort(), 'a new converter knows the built-in types')
            .toStrictEqual(['context2d', 'image', 'imageBitmap', 'rasterBlob']);
        expect(fresh.existsType('__private__imageUrl'), 'the private URL edge belongs to the global converter only').toBe(false);
        const path = fresh.getConversionPath('image', 'rasterBlob');
        expect(path && path.map(step => step.target.value), 'cheapest image -> rasterBlob path').toStrictEqual(['context2d', 'rasterBlob']);
        expect(fresh.getConversionPathFinalType(path), 'final type of the path').toBe('rasterBlob');
    });
});
