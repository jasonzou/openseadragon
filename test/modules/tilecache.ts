import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global testLog */

describe('TileCache', function() {
    const Converter = OpenSeadragon.converter,
        T_A = "__TEST__typeA", T_B = "__TEST__typeB", T_C = "__TEST__typeC", T_D = "__TEST__typeD", T_E = "__TEST__typeE";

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
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // Replace conversion with our own system and test: __TEST__ prefix must be used, otherwise
    // other tests will interfere
    let typeAtoB = 0, typeBtoC = 0, typeCtoA = 0, typeDtoA = 0, typeCtoE = 0;
    //set all same costs to get easy testing, know which path will be taken
    Converter.learn(T_A, T_B, (tile, x) => {
        typeAtoB++;
        return x + 1;
    });
    // Costly conversion to C simulation
    Converter.learn(T_B, T_C, async (tile, x) => {
        typeBtoC++;
        await sleep(5);
        return x + 1;
    });
    Converter.learn(T_C, T_A, (tile, x) => {
        typeCtoA++;
        return x + 1;
    });
    Converter.learn(T_D, T_A, (tile, x) => {
        typeDtoA++;
        return x + 1;
    });
    Converter.learn(T_C, T_E, (tile, x) => {
        typeCtoE++;
        return x + 1;
    });
    //'Copy constructors'
    let copyA = 0, copyB = 0, copyC = 0, copyD = 0, copyE = 0;
    //also learn destructors
    Converter.learn(T_A, T_A, (tile, x) => {
        copyA++;
        return x + 1;
    });
    Converter.learn(T_B, T_B, (tile, x) => {
        copyB++;
        return x + 1;
    });
    Converter.learn(T_C, T_C, (tile, x) => {
        copyC++;
        return x - 1;
    });
    Converter.learn(T_D, T_D, (tile, x) => {
        copyD++;
        return x + 1;
    });
    Converter.learn(T_E, T_E, (tile, x) => {
        copyE++;
        return x + 1;
    });
    let destroyA = 0, destroyB = 0, destroyC = 0, destroyD = 0, destroyE = 0;
    //also learn destructors
    Converter.learnDestroy(T_A, () => {
        destroyA++;
    });
    Converter.learnDestroy(T_B, () => {
        destroyB++;
    });
    Converter.learnDestroy(T_C, () => {
        destroyC++;
    });
    Converter.learnDestroy(T_D, () => {
        destroyD++;
    });
    Converter.learnDestroy(T_E, () => {
        destroyE++;
    });

    const awaitDataGetForRendering = async function (cache, drawer, tile) {
        let result = cache.getDataForRendering(drawer, tile);
        while (!result) {
            await sleep(10);
            result = cache.getDataForRendering(drawer, tile);
        }
        return result;
    }

    // ----------
    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();
        OpenSeadragon.ImageLoader.prototype.addJob = originalJob;

        // Reset counters
        typeAtoB = 0, typeBtoC = 0, typeCtoA = 0, typeDtoA = 0, typeCtoE = 0;
        copyA = 0, copyB = 0, copyC = 0, copyD = 0, copyE = 0;
        destroyA = 0, destroyB = 0, destroyC = 0, destroyD = 0, destroyE = 0;

        OpenSeadragon.TestCacheDrawer = class extends OpenSeadragon.DrawerBase {
            testEvents: OpenSeadragon.EventSource;

            constructor(opts) {
                super(opts);
                this.testEvents = new OpenSeadragon.EventSource();
            }

            static override isSupported() {
                return true;
            }

            override _createDrawingElement() {
                return document.createElement("div");
            }

            override draw(tiledImages) {
                for (const image of tiledImages) {
                    const tilesDoDraw = image.getTilesToDraw().map(info => info.tile);
                    for (const tile of tilesDoDraw) {
                        const data = this.getDataToDraw(tile);
                        this.testEvents.raiseEvent('test-tile', {
                            tile: tile,
                            dataToDraw: data,
                        });
                    }
                }
            }

            override internalCacheFree(data) {
                this.testEvents.raiseEvent('free-data');
            }

            override canRotate() {
                return true;
            }

            override destroy() {
                this.destroyInternalCache();
            }

            override setImageSmoothingEnabled(imageSmoothingEnabled) {
                //noop
            }

            override drawDebuggingRect(rect) {
                //noop
            }

            override clear() {
                //noop
            }
        }

        OpenSeadragon.SyncInternalCacheDrawer = class extends OpenSeadragon.TestCacheDrawer {

            getType() {
                return "test-cache-drawer-sync";
            }

            getSupportedDataFormats() {
                return [T_C, T_E];
            }

            // Make test use private cache
            get defaultOptions() {
                return {
                    usePrivateCache: true,
                    preloadCache: false,
                };
            }

            internalCacheCreate(cache, tile) {
                this.testEvents.raiseEvent('create-data');
                return cache.data;
            }
        }

        OpenSeadragon.AsnycInternalCacheDrawer = class extends OpenSeadragon.TestCacheDrawer {

            getType() {
                return "test-cache-drawer-async";
            }

            getSupportedDataFormats() {
                return [T_A];
            }

            // Make test use private cache
            get defaultOptions() {
                return {
                    usePrivateCache: true,
                    preloadCache: true,
                };
            }

            internalCacheCreate(cache, tile) {
                this.testEvents.raiseEvent('create-data');
                return cache.getDataAs(T_C, true);
            }

            internalCacheFree(data) {
                super.internalCacheFree(data);
                // Be nice and truly destroy the data copy
                OpenSeadragon.converter.destroy(data, T_C);
            }
        }

        OpenSeadragon.EmptyTestT_ATileSource = class extends OpenSeadragon.TileSource {

            override supports(data, url) {
                return data && data.isTestSource;
            }

            override configure(data, url, postData) {
                return {
                    width: 512, /* width *required */
                    height: 512, /* height *required */
                    tileSize: 128, /* tileSize *required */
                    tileOverlap: 0, /* tileOverlap *required */
                    minLevel: 0, /* minLevel */
                    maxLevel: 3, /* maxLevel */
                    tilesUrl: "", /* tilesUrl */
                    fileFormat: "", /* fileFormat */
                    displayRects: null /* displayRects */
                }
            }

            override getTileUrl(level, x, y) {
                return String(level); //treat each tile on level same to introduce cache overlaps
            }

            override downloadTileStart(context) {
                context.finish(0, null, T_A);
            }

            override getClosestLevel() {
                // Tile invalidation is forced to fire for all tiles since we set cutoff to infinity here.
                // This is because invalidation routine tests against getClosestLevel() return value.
                return Infinity;
            }
        }
    });

    afterEach(function () {
        if (viewer && viewer.close) {
            viewer.close();
        }

        // Some tests test all drawers - remove test drawers to avoid collision with other tests
        OpenSeadragon.EmptyTestT_ATileSource = null;
        OpenSeadragon.AsnycInternalCacheDrawer = null;
        OpenSeadragon.SyncInternalCacheDrawer = null;
        OpenSeadragon.TestCacheDrawer = null;

        viewer = null;
    });

    // ----------
    test('basics', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fakeViewer = MockSeadragon.getViewer(
            MockSeadragon.getDrawer({
                // tile in safe mode inspects the supported formats upon cache set
                getSupportedDataFormats() {
                    return [T_A, T_B, T_C, T_D, T_E];
                }
            })
        );
        const fakeTiledImage0 = MockSeadragon.getTiledImage(fakeViewer);
        const fakeTiledImage1 = MockSeadragon.getTiledImage(fakeViewer);

        const tile0 = MockSeadragon.getTile('foo.jpg', fakeTiledImage0);
        const tile1 = MockSeadragon.getTile('foo.jpg', fakeTiledImage1);

        const cache = new OpenSeadragon.TileCache();
        expect(cache.numTilesLoaded(), 'no tiles to begin with').toBe(0);

        tile0._caches[tile0.cacheKey] = cache.cacheTile({
            tile: tile0,
            tiledImage: fakeTiledImage0,
            data: 3,
            dataType: T_A
        });
        tile0._cacheSize++;

        expect(cache.numTilesLoaded(), 'tile count after cache').toBe(1);

        tile1._caches[tile1.cacheKey] = cache.cacheTile({
            tile: tile1,
            tiledImage: fakeTiledImage1,
            data: 55,
            dataType: T_B
        });
        tile1._cacheSize++;
        expect(cache.numTilesLoaded(), 'tile count after second cache').toBe(2);

        cache.clearTilesFor(fakeTiledImage0);

        expect(cache.numTilesLoaded(), 'tile count after first clear').toBe(1);

        cache.clearTilesFor(fakeTiledImage1);

        expect(cache.numTilesLoaded(), 'tile count after second clear').toBe(0);

        done();
        await finished;
    });

    // ----------
    test('clear', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fakeViewer = MockSeadragon.getViewer(
            MockSeadragon.getDrawer({
                getSupportedDataFormats() {
                    return [T_A, T_B, T_C, T_D, T_E];
                }
            })
        );
        const fakeTiledImage = MockSeadragon.getTiledImage(fakeViewer);

        const tileA = MockSeadragon.getTile('a.jpg', fakeTiledImage);
        const tileB = MockSeadragon.getTile('b.jpg', fakeTiledImage);
        const zombieTile = MockSeadragon.getTile('zombie.jpg', fakeTiledImage);
        const orphanTile = MockSeadragon.getTile('orphan.jpg', fakeTiledImage);

        const cache = new OpenSeadragon.TileCache();

        // cache size must be increased only after caching: the tile is registered in _tilesLoaded
        // only while it still reports no caches
        const cacheFor = (tile, data, dataType) => {
            tile._caches[tile.cacheKey] = cache.cacheTile({
                tile: tile,
                tiledImage: fakeTiledImage,
                data: data,
                dataType: dataType
            });
            tile._cacheSize++;
        };

        // two ordinary records, each reachable through its tile
        cacheFor(tileA, 1, T_A);
        cacheFor(tileB, 2, T_B);

        // a zombie: its only tile released it without destroying the record
        cacheFor(zombieTile, 3, T_C);
        cache.unloadCacheForTile(zombieTile, zombieTile.cacheKey, false, false);
        delete zombieTile._caches[zombieTile.cacheKey];

        // an orphan: a record still listed in _cachesLoaded that no tile points at anymore, so the
        // tile loop cannot reach it and only the _cachesLoaded sweep can free its data
        cacheFor(orphanTile, 4, T_D);
        const orphanRecord = orphanTile._caches[orphanTile.cacheKey];
        orphanRecord.removeTile(orphanTile);
        delete orphanTile._caches[orphanTile.cacheKey];

        expect(cache.numTilesLoaded(), 'four tiles registered').toBe(4);
        expect(cache.numCachesLoaded(), 'three records plus one zombie').toBe(4);

        let unloadedTiles = 0;
        fakeViewer.addHandler('tile-unloaded', () => unloadedTiles++);

        cache.clear();

        // A for..in over _tilesLoaded hands out index strings instead of tiles, so no tile is touched:
        // the records get freed by the _cachesLoaded sweep, but the tiles keep their data references.
        expect(unloadedTiles, 'every registered tile was unloaded').toBe(4);
        expect(tileA.loaded, 'tile was marked as unloaded').toBe(false);
        expect(tileA.tiledImage, 'tile released its tiled image').toBe(null);
        expect(Object.keys(tileA._caches).length, 'tile released its cache references').toBe(0);

        expect(destroyA, 'ordinary record destroyed exactly once').toBe(1);
        expect(destroyB, 'second ordinary record destroyed exactly once').toBe(1);
        expect(destroyC, 'zombie record destroyed exactly once').toBe(1);
        expect(destroyD, 'orphan record destroyed exactly once').toBe(1);

        expect(cache.numTilesLoaded(), 'no tiles left').toBe(0);
        expect(cache.numCachesLoaded(), 'no records left').toBe(0);

        done();
        await finished;
    });

    // ----------
    test('maxImageCacheCount', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fakeViewer = MockSeadragon.getViewer(
            MockSeadragon.getDrawer({
                // tile in safe mode inspects the supported formats upon cache set
                getSupportedDataFormats() {
                    return [T_A, T_B, T_C, T_D, T_E];
                }
            })
        );
        const fakeTiledImage0 = MockSeadragon.getTiledImage(fakeViewer);
        const tile0 = MockSeadragon.getTile('different.jpg', fakeTiledImage0);
        const tile1 = MockSeadragon.getTile('same.jpg', fakeTiledImage0);
        const tile2 = MockSeadragon.getTile('same.jpg', fakeTiledImage0);

        const cache = new OpenSeadragon.TileCache({
            maxImageCacheCount: 1
        });

        expect(cache.numTilesLoaded(), 'no tiles to begin with').toBe(0);

        tile0._caches[tile0.cacheKey] = cache.cacheTile({
            tile: tile0,
            tiledImage: fakeTiledImage0,
            data: 55,
            dataType: T_B
        });
        tile0._cacheSize++;

        expect(cache.numTilesLoaded(), 'tile count after add').toBe(1);

        tile1._caches[tile1.cacheKey] = cache.cacheTile({
            tile: tile1,
            tiledImage: fakeTiledImage0,
            data: 55,
            dataType: T_B
        });
        tile1._cacheSize++;

        expect(cache.numTilesLoaded(), 'tile count after add of second image').toBe(1);

        tile2._caches[tile2.cacheKey] = cache.cacheTile({
            tile: tile2,
            tiledImage: fakeTiledImage0,
            data: 55,
            dataType: T_B
        });
        tile2._cacheSize++;

        expect(cache.numTilesLoaded(), 'tile count after additional same image').toBe(2);

        done();
        await finished;
    });

    // Tile API and cache interaction
    test('Tile: basic rendering & test setup (sync drawer)', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200, //should be enough to fit test inside the cache
            springStiffness: 100, // Faster animation = faster tests
            // @ts-expect-error -- types/index.d.ts: DrawerType lacks drawers registered at runtime
            drawer: 'test-cache-drawer-sync',
        });

        const tileCache = viewer.tileCache;
        const drawer = viewer.drawer;

        let testTileCalled = false;
        let countFreeCalled = 0;
        let countCreateCalled = 0;
        drawer.testEvents.addHandler('test-tile', e => {
            testTileCalled = true;
            expect.soft(e.dataToDraw, "Tile data is ready to be drawn").toBeTruthy();
        });
        drawer.testEvents.addHandler('create-data', e => {
            countCreateCalled++;
        });
        drawer.testEvents.addHandler('free-data', e => {
            countFreeCalled++;
        });

        viewer.addHandler('open', async () => {
            await viewer.waitForFinishedJobsForTest();
            while (!testTileCalled) {
                await sleep(10);
            }

            expect.soft(viewer.world.getItemAt(0).source instanceof OpenSeadragon.EmptyTestT_ATileSource, "Tests are done with empty test source type T_A.").toBeTruthy();
            expect.soft(viewer.world.getItemAt(1).source instanceof OpenSeadragon.EmptyTestT_ATileSource, "Tests are done with empty test source type T_A.").toBeTruthy();
            expect.soft(testTileCalled, "Drawer tested at least one tile.").toBeTruthy();

            expect.soft(typeAtoB > 1, "At least one conversion was triggered.").toBeTruthy();
            expect.soft(typeAtoB, "A->B = B->C, since we need to move all data to T_C for the drawer.").toBe(typeBtoC);

            for (const tile of tileCache._tilesLoaded) {
                const cache = tile.getCache();
                expect.soft(cache.type, "Cache data was affected, the drawer supports only T_C since there is no way to get to T_E.").toBe(T_C);

                // We need to wait once the data is ready to be tested
                const internalCache = await awaitDataGetForRendering(cache, drawer, tile);
                expect.soft(internalCache.type, "Sync conversion routine means T_C is also internal since dataCreate only creates data. However, internal cache keeps type of the drawer ID.").toBe(viewer.drawer.getId());
                expect.soft(internalCache.loaded, "Internal cache ready.").toBeTruthy();
            }

            expect.soft(countCreateCalled > 0, "Internal cache creation called.").toBeTruthy();
            viewer.drawer.destroyInternalCache();
            expect.soft(countCreateCalled, "Free called as many times as create.").toBe(countFreeCalled);

            done();
        });
        viewer.open([
            { isTestSource: true },
            { isTestSource: true },
        ]);
        await finished;
    });

    test('Tile & Invalidation API: basic conversion & preprocessing', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200, //should be enough to fit test inside the cache
            springStiffness: 100, // Faster animation = faster tests
            // @ts-expect-error -- types/index.d.ts: DrawerType lacks drawers registered at runtime
            drawer: 'test-cache-drawer-async',
        });
        const tileCache = viewer.tileCache;
        const drawer = viewer.drawer;

        let testTileCalled = false;
        let tileLoaded = false;

        let _currentTestVal = undefined;
        drawer.testEvents.addHandler('test-tile', e => {
            expect.soft(e.dataToDraw, "Tile data is ready to be drawn").toBeTruthy();
            if (_currentTestVal !== undefined) {
                testTileCalled = true;
                expect.soft(e.dataToDraw, "Value is correct on the drawn data.").toBe(_currentTestVal);
            }
            tileLoaded = true;
        });

        function testDrawingRoutine(value) {
            _currentTestVal = value;
            viewer.world.needsDraw();
            viewer.world.draw();
            _currentTestVal = undefined;
        }

        viewer.addHandler('open', async () => {
            await viewer.waitForFinishedJobsForTest();
            while (!tileLoaded) {
                await sleep(10);
            }

            // Test simple data set -> creates main cache
            let testHandler = async e => {
                // data comes in as T_A
                expect.soft(typeDtoA, "No conversion needed to get type A.").toBe(0);
                expect.soft(typeCtoA, "No conversion needed to get type A.").toBe(0);

                const data = await e.getData(T_A);
                expect.soft(data, "Copy: creation of a working cache.").toBe(1);
                e.tile.__TEST_PROCESSED = true;

                // Test value 2 since we set T_C no need to convert
                await e.setData(2, T_C);
                expect.soft(e.outdated(), "Event is still valid.").toBeFalsy();

                e.tile._processed = true;
            };

            viewer.addHandler('tile-invalidated', testHandler);
            await viewer.world.requestInvalidate(true);

            //test for each level only single cache was processed
            const processedLevels = {};
            for (const tile of tileCache._tilesLoaded) {
                const level = tile.level;

                if (tile.__TEST_PROCESSED) {
                    expect.soft(!processedLevels[level], "Only single tile processed per level.").toBeTruthy();
                    processedLevels[level] = true;
                    delete tile.__TEST_PROCESSED;
                }

                const origCache = tile.getCache(tile.originalCacheKey);
                expect.soft(origCache.type, "Original cache data was not affected, the drawer uses internal cache.").toBe(T_A);
                expect.soft(origCache.data, "Original cache data was not affected, the drawer uses internal cache.").toBe(0);

                const cache = tile.getCache();
                expect.soft(cache.type, "Main Cache Converted T_C -> T_A (drawer supports type A) (suite 1)").toBe(T_A);
                expect.soft(cache.data, "Conversion step increases plugin-stored value 2 to 3").toBe(3);

                const internalCache = await awaitDataGetForRendering(cache, drawer, tile);
                expect.soft(internalCache.type, "Internal cache has type of the drawer ID.").toBe(viewer.drawer.getId());
                expect.soft(internalCache.loaded, "Internal cache ready.").toBeTruthy();

            }
            // Internal cache will have value 5: main cache is 3, type is T_A,
            testDrawingRoutine(5); // internal cache transforms to T_C: two steps, TA->TB->TC 3+2

            // Test that basic scenario with reset data false starts from the main cache data of previous round
            const modificationConstant = 50;
            viewer.removeHandler('tile-invalidated', testHandler);
            testHandler = async e => {
                const data = await e.getData(T_B);
                expect.soft(data, "A -> B conversion happened, we started from value 3 in the main cache.").toBe(4);
                await e.setData(data + modificationConstant, T_B);
                expect.soft(e.outdated(), "Event is still valid.").toBeFalsy();
            };

            viewer.addHandler('tile-invalidated', testHandler);
            await viewer.world.requestInvalidate(false);

            // We set data as TB - there is required T_A: T_B -> T_C -> T_A conversion round on the main cache
            const newValue = modificationConstant + 4 + 2;
            // and there is still requirement of T_C on internal data, +2 steps
            testDrawingRoutine(newValue + 2);

            for (const tile of tileCache._tilesLoaded) {
                const cache = tile.getCache();
                expect.soft(cache.type, "Main Cache Updated (suite 2).").toBe(T_A);
                expect.soft(cache.data, "Main Cache Updated (suite 2).").toBe(newValue);
            }

            // Now test whether data reset works, value 1 -> copy perfomed due to internal cache cration
            viewer.removeHandler('tile-invalidated', testHandler);
            testHandler = async e => {
                const data = await e.getData(T_B);
                expect.soft(data, "Copy: creation of a working cache.").toBe(1);
                await e.setData(-8, T_E);
                e.resetData();
            };
            viewer.addHandler('tile-invalidated', testHandler);
            await viewer.world.requestInvalidate(true);
            await sleep(20);  // necessary to make space for a draw call
            testDrawingRoutine(2); // Value +2 rendering from original data

            for (const tile of tileCache._tilesLoaded) {
                const origCache = tile.getCache(tile.originalCacheKey);
                expect.soft(tile.getCache() === origCache, "Main cache is now original cache.").toBeTruthy();
            }

            // Now force main cache creation that differs
            viewer.removeHandler('tile-invalidated', testHandler);
            testHandler = async e => {
                await e.setData(41, T_B);
            };
            viewer.addHandler('tile-invalidated', testHandler);
            await viewer.world.requestInvalidate(true);

            // Now test whether data reset works, even with non-original data
            viewer.removeHandler('tile-invalidated', testHandler);
            testHandler = async e => {
                const data = await e.getData(T_B);
                expect.soft(data, "Copy: 41 +2 (previous request invalidate ends at T_A) + 1 (we request type B).").toBe(44);
                await e.setData(data, T_E); // there is no way to convert T_E -> T_A, this would throw an error
                e.resetData(); // reset data will revert to original cache
            };
            viewer.addHandler('tile-invalidated', testHandler);

            // The data will be 45 since no change has been made:
            // last main cache set was 41 T_B, supported T_A = +2
            //  and internal requirement T_C = +2
            const checkNotCalled = e => {
                expect.soft(false, "Create data must not be called when there is no change!").toBeTruthy();
            };
            drawer.testEvents.addHandler('create-data', checkNotCalled);

            await viewer.world.requestInvalidate(false);
            testDrawingRoutine(45);

            for (const tile of tileCache._tilesLoaded) {
                const origCache = tile.getCache(tile.originalCacheKey);
                expect.soft(origCache.type, "Original cache data was not affected, the drawer uses main cache even after refresh.").toBe(T_A);
                expect.soft(origCache.data, "Original cache data was not affected, the drawer uses main cache even after refresh.").toBe(0);
            }

            expect.soft(testTileCalled, "Drawer tested at least one tile.").toBeTruthy();
            viewer.destroy();
            done();
        });
        viewer.open([
            { isTestSource: true },
            { isTestSource: true },
        ]);
        await finished;
    });

    //Tile API and cache interaction
    test('Tile API Cache Interaction', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const fakeViewer = MockSeadragon.getViewer(
            MockSeadragon.getDrawer({
                // tile in safe mode inspects the supported formats upon cache set
                getSupportedDataFormats() {
                    return [T_A, T_B, T_C, T_D, T_E];
                }
            })
        );
        const tileCache = fakeViewer.tileCache;
        const fakeTiledImage0 = MockSeadragon.getTiledImage(fakeViewer);
        const fakeTiledImage1 = MockSeadragon.getTiledImage(fakeViewer);

        //load data
        const tile00 = MockSeadragon.getTile('foo.jpg', fakeTiledImage0);
        tile00.addCache(tile00.cacheKey, 0, T_A, false, false);
        const tile01 = MockSeadragon.getTile('foo2.jpg', fakeTiledImage0);
        tile01.addCache(tile01.cacheKey, 0, T_B, false, false);
        const tile10 = MockSeadragon.getTile('foo3.jpg', fakeTiledImage1);
        tile10.addCache(tile10.cacheKey, 0, T_C, false, false);
        const tile11 = MockSeadragon.getTile('foo3.jpg', fakeTiledImage1);
        tile11.addCache(tile11.cacheKey, 0, T_C, false, false);
        const tile12 = MockSeadragon.getTile('foo.jpg', fakeTiledImage1);
        tile12.addCache(tile12.cacheKey, 0, T_A, false, false);

        //test set/get data in async env
        (async function () {
            expect.soft(tileCache.numTilesLoaded(), "We loaded 5 tiles").toBe(5);
            expect.soft(tileCache.numCachesLoaded(), "We loaded 3 cache objects - three different urls").toBe(3);

            const c00 = tile00.getCache(tile00.cacheKey);
            const c12 = tile12.getCache(tile12.cacheKey);

            //now test multi-cache within tile
            const theTileKey = tile00.cacheKey;
            tile00.addCache(tile00.buildDistinctMainCacheKey(), 42, T_E, true, false);
            expect.soft(tile00.cacheKey, "New cache rendered.").not.toBe(tile00.originalCacheKey);

            //now add artifically another record
            tile00.addCache("my_custom_cache", 128, T_C);
            expect.soft(tileCache.numTilesLoaded(), "We still loaded only 5 tiles.").toBe(5);
            expect.soft(tileCache.numCachesLoaded(), "The cache has now 5 items (two new added already).").toBe(5);

            expect.soft(c00.getTileCount(), "The cache still has only two tiles attached.").toBe(2);
            expect.soft(tile00.getCacheSize(), "The tile has three cache objects (original data, main cache & custom.").toBe(3);
            //related tile not affected
            expect.soft(tile12.cacheKey, "Original cache change not reflected on shared caches.").toBe(tile12.originalCacheKey);
            expect.soft(tile12.originalCacheKey, "Original cache key also preserved.").toBe(theTileKey);
            expect.soft(c12.getTileCount(), "The original data cache still has only two tiles attached.").toBe(2);

            //add and delete cache nothing changes (+1 destroy T_C)
            tile00.addCache("my_custom_cache2", 128, T_C);
            tile00.removeCache("my_custom_cache2");
            expect.soft(tileCache.numTilesLoaded(), "We still loaded only 5 tiles.").toBe(5);
            expect.soft(tileCache.numCachesLoaded(), "The cache has now 5 items.").toBe(5);
            expect.soft(tile00.getCacheSize(), "The tile has three cache objects.").toBe(3);

            //delete cache as a zombie  (+0 destroy)
            tile00.addCache("my_custom_cache2", 17, T_D);
            //direct access shoes correct value although we set key!
            const myCustomCache2Data = tile00.getCache("my_custom_cache2").data;
            expect.soft(myCustomCache2Data, "Previously defined cache does not intervene.").toBe(17);
            expect.soft(tileCache.numCachesLoaded(), "The cache size is 6.").toBe(6);
            //keep zombie
            tile00.removeCache("my_custom_cache2", false);
            expect.soft(tileCache.numCachesLoaded(), "The cache is 5 + 1 zombie, no change.").toBe(6);
            expect.soft(tile00.getCacheSize(), "The tile has three cache objects.").toBe(3);
            expect.soft(tileCache._zombiesLoadedCount, "One zombie.").toBe(1);

            //revive zombie
            tile01.addCache("my_custom_cache2", 18, T_D);
            const myCustomCache2OtherData = tile01.getCache("my_custom_cache2").data;
            expect.soft(myCustomCache2OtherData, "Caches are equal because revived.").toBe(myCustomCache2Data);
            expect.soft(tileCache._cachesLoadedCount, "Zombie revived, original state restored.").toBe(6);
            expect.soft(tileCache._zombiesLoadedCount, "No zombies.").toBe(0);

            //again, keep zombie
            tile01.removeCache("my_custom_cache2", false);

            //first create additional cache so zombie is not the youngest
            tile01.addCache("some weird cache", 11, T_A);
            expect.soft(tile01.cacheKey === tile01.originalCacheKey, "Custom cache does not touch tile cache keys.").toBeTruthy();

            //insertion aadditional cache clears the zombie first although it is not the youngest one
            expect.soft(tileCache.numCachesLoaded(), "The cache has now 7 items.").toBe(7);
            expect.soft(tileCache._cachesLoadedCount, "New cache created -> 5+1.").toBe(6);
            expect.soft(tileCache._zombiesLoadedCount, "One zombie remains.").toBe(1);

            //Test CAP
            tileCache._maxCacheItemCount = 7;

            // Zombie destroyed before other caches (+1 destroy T_D)
            tile12.addCache("someKey", 43, T_B);
            expect.soft(tileCache.numCachesLoaded(), "The cache has now 7 items.").toBe(7);
            expect.soft(tileCache._zombiesLoadedCount, "One zombie sacrificed, preferred over living cache.").toBe(0);
            expect.soft([tile00, tile01, tile10, tile11, tile12].find(x => !x.loaded), "All tiles sill loaded since zombie was sacrificed.").toBeFalsy();

            // test destructors called as expected
            expect.soft(destroyA, "No destructors for A called.").toBe(0);
            expect.soft(destroyB, "No destructors for B called.").toBe(0);
            expect.soft(destroyC, "One destruction for C called.").toBe(1);
            expect.soft(destroyD, "One destruction for D called.").toBe(1);
            expect.soft(destroyE, "No destructors for E called.").toBe(0);


            //try to revive zombie will fail: the zombie was deleted, we will find new vaue there
            tile01.addCache("my_custom_cache2", -849613, T_C);
            const myCustomCache2RecreatedData = tile01.getCache("my_custom_cache2").data;
            expect.soft(myCustomCache2RecreatedData, "Caches are not equal because zombie was killed.").not.toBe(myCustomCache2Data);
            expect.soft(myCustomCache2RecreatedData, "Cache data is actually as set to 18.").toBe(-849613);
            expect.soft(tileCache.numCachesLoaded(), "The cache has still 7 items.").toBe(7);

            // some tile has been selected as a sacrifice since we triggered cap control
            expect.soft([tile00, tile01, tile10, tile11, tile12].find(x => !x.loaded), "One tile has been sacrificed.").toBeTruthy();
            done();
        })();
        await finished;
    });

    test('Zombie Cache', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200, //should be enough to fit test inside the cache
            springStiffness: 100, // Faster animation = faster tests
            // @ts-expect-error -- types/index.d.ts: DrawerType lacks drawers registered at runtime
            drawer: 'test-cache-drawer-sync',
        });

        //test jobs by coverage: fail if cached coverage not fully re-stored without jobs
        let jobCounter = 0, coverage = undefined;
        OpenSeadragon.ImageLoader.prototype.addJob = function (options) {
            jobCounter++;
            if (coverage) {
                //old coverage of previous tiled image: if loaded, fail --> should be in cache
                const coverageItem = coverage[options.tile.level][options.tile.x][options.tile.y];
                expect.soft(!coverageItem, "Attempt to add job for tile that should be already in memory.").toBeTruthy();
            }
            return originalJob.call(this, options);
        };

        let tilesFinished = 0;
        const tileCounter = function (event) { tilesFinished++; }

        const openHandler = function (event) {
            event.item.allowZombieCache(true);

            viewer.world.removeHandler('add-item', openHandler);
            expect.soft(jobCounter === 0, 'Initial state, no images loaded').toBeTruthy();

            waitFor(() => {
                if (tilesFinished === jobCounter && event.item._fullyLoaded) {
                    coverage = $.extend(true, {}, event.item.coverage);
                    viewer.world.removeAll();
                    return true;
                }
                return false;
            });
        };

        let jobsAfterRemoval = 0;
        const removalHandler = function (event) {
            viewer.world.removeHandler('remove-item', removalHandler);
            expect.soft(jobCounter > 0, 'Tiled image removed after 100 ms, should load some images.').toBeTruthy();
            jobsAfterRemoval = jobCounter;

            viewer.world.addHandler('add-item', reopenHandler);
            viewer.addTiledImage({
                tileSource: '/test/data/testpattern.dzi'
            });
        }

        const reopenHandler = function (event) {
            event.item.allowZombieCache(true);

            viewer.removeHandler('add-item', reopenHandler);
            expect.soft(jobCounter, 'Reopening image does not fetch any tiles imemdiatelly.').toBe(jobsAfterRemoval);

            waitFor(() => {
                if (event.item._fullyLoaded) {
                    viewer.removeHandler('tile-unloaded', unloadTileHandler);
                    viewer.removeHandler('tile-loaded', tileCounter);
                    coverage = undefined;

                    //console test needs here explicit removal to finish correctly
                    OpenSeadragon.ImageLoader.prototype.addJob = originalJob;
                    done();
                    return true;
                }
                return false;
            });
        };

        const unloadTileHandler = function (event) {
            expect.soft(event.destroyed, "Tile unload event should not delete with zombies!").toBe(false);
        }

        viewer.world.addHandler('add-item', openHandler);
        viewer.world.addHandler('remove-item', removalHandler);
        viewer.addHandler('tile-unloaded', unloadTileHandler);
        viewer.addHandler('tile-loaded', tileCounter);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('Zombie Cache Replace Item', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200, //should be enough to fit test inside the cache
            springStiffness: 100, // Faster animation = faster tests
            // @ts-expect-error -- types/index.d.ts: DrawerType lacks drawers registered at runtime
            drawer: 'test-cache-drawer-sync',
        });

        let jobCounter = 0, coverage = undefined;
        OpenSeadragon.ImageLoader.prototype.addJob = function (options) {
            jobCounter++;
            if (coverage) {
                //old coverage of previous tiled image: if loaded, fail --> should be in cache
                const coverageItem = coverage[options.tile.level][options.tile.x][options.tile.y];
                if (!coverageItem) {
                    console.warn(coverage, coverage[options.tile.level][options.tile.x], options.tile);
                }
                expect.soft(!coverageItem, "Attempt to add job for tile data that was previously loaded.").toBeTruthy();
            }
            return originalJob.call(this, options);
        };

        let tilesFinished = 0;
        const tileCounter = function (event) { tilesFinished++; }

        const openHandler = function (event) {
            event.item.allowZombieCache(true);
            viewer.world.removeHandler('add-item', openHandler);
            viewer.world.addHandler('add-item', reopenHandler);

            waitFor(() => {
                if (tilesFinished === jobCounter && event.item._fullyLoaded) {
                    coverage = $.extend(true, {}, event.item.coverage);
                    viewer.addTiledImage({
                        tileSource: '/test/data/testpattern.dzi',
                        index: 0,
                        replace: true
                    });
                    return true;
                }
                return false;
            });
        };

        const reopenHandler = function (event) {
            event.item.allowZombieCache(true);

            viewer.removeHandler('add-item', reopenHandler);
            waitFor(() => {
                if (event.item._fullyLoaded) {
                    viewer.removeHandler('tile-unloaded', unloadTileHandler);
                    viewer.removeHandler('tile-loaded', tileCounter);

                    //console test needs here explicit removal to finish correctly
                    OpenSeadragon.ImageLoader.prototype.addJob = originalJob;
                    done();
                    return true;
                }
                return false;
            });
        };

        const unloadTileHandler = function (event) {
            expect.soft(event.destroyed, "Tile unload event should not delete with zombies!").toBe(false);
        }

        viewer.world.addHandler('add-item', openHandler);
        viewer.addHandler('tile-unloaded', unloadTileHandler);
        viewer.addHandler('tile-loaded', tileCounter);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const cases: Array<[string, Function, string[]]> = [
            ['CacheRecord', OpenSeadragon.CacheRecord, [
                '_checkAwaitsConvert', '_checkInternalCacheUpToDate', '_convert', '_destroySelfUnsafe',
                '_getInternalCacheRef', '_handleConversionError', '_overwriteData', '_rebuildInternalCache',
                '_refreshInternalCaches', '_safeDestroyInternal', '_safeInternalCacheCreate', '_storeFailedInternal',
                '_transformDataIfNeeded', '_triggerNeedsDraw', 'addTile', 'await', 'destroy', 'destroyInternalCache',
                'getDataAs', 'getDataForRendering', 'getImage', 'getRenderedContext', 'getTileCount',
                'isUsableForDrawer', 'prepareForRendering', 'prepareInternalCacheAsync', 'prepareInternalCacheSync',
                'removeTile', 'revive', 'setDataAs', 'toString', 'transformTo', 'withTileReference']],
            ['InternalCacheRecord', OpenSeadragon.InternalCacheRecord,
                ['_markFailed', 'await', 'destroy', 'withTileReference']],
            ['TileCache', OpenSeadragon.TileCache, [
                '_discardZombie', '_freeOldRecordRoutine', '_handleBrokenCacheRecord', '_unloadTile', 'cacheTile',
                'clear', 'clearDrawerInternalCache', 'clearTilesFor', 'cloneCache', 'getCacheRecord',
                'getLoadedTilesFor', 'injectCache', 'numCachesLoaded', 'numTilesLoaded', 'renameCache',
                'replaceCache', 'restoreTilesThatShareOriginalCache', 'safeUnloadCache', 'unloadCacheForTile',
                'unloadTile']],
        ];
        for (const [name, Ctor, methods] of cases) {
            expect(typeof Ctor, name + ' is a constructor function').toBe('function');
            expect(Object.keys(Ctor.prototype).sort(), name + ' methods are own enumerable prototype members')
                .toStrictEqual(methods.slice().sort());
            expect(Ctor.prototype.constructor, name + ' prototype.constructor').toBe(Ctor);
            // the accessors stay on the prototype, not enumerable (as with the native classes)
            if (name !== 'TileCache') {
                for (const accessor of ['data', 'type']) {
                    const descriptor = Object.getOwnPropertyDescriptor(Ctor.prototype, accessor);
                    expect(typeof descriptor?.get, name + '.' + accessor + ' is a getter').toBe('function');
                    expect(descriptor?.enumerable, name + '.' + accessor + ' is not enumerable').toBe(false);
                }
            }
        }

        // Called without new, the way $.Base.apply(this, args) subclasses do (native classes threw here).
        const record = {} as Record<string, unknown>;
        expect(() => (OpenSeadragon.CacheRecord as Function).apply(Object.create(OpenSeadragon.CacheRecord.prototype), []),
            'CacheRecord callable without new').not.toThrow();
        const cache = {} as Record<string, unknown>;
        expect(() => (OpenSeadragon.TileCache as Function).apply(cache, [{ maxImageCacheCount: 7 }]),
            'TileCache callable without new').not.toThrow();
        expect(cache._maxCacheItemCount, 'TileCache options applied').toBe(7);
        expect(() => (OpenSeadragon.InternalCacheRecord as Function).apply(record, ['payload', 'drawer-1']),
            'InternalCacheRecord callable without new').not.toThrow();
        expect(record.loaded, 'synchronous data is loaded at once').toBe(true);
        expect(record._data, 'synchronous data stored').toBe('payload');

        const fresh = new OpenSeadragon.CacheRecord();
        expect(fresh.loaded, 'a new record is not loaded').toBe(false);
        expect(fresh.getTileCount(), 'a new record has no tiles').toBe(0);
        expect(fresh.toString(), 'a record without tiles').toBe('Orphan cache!');
        expect(new OpenSeadragon.TileCache().numCachesLoaded(), 'options are optional').toBe(0);
    });

});
