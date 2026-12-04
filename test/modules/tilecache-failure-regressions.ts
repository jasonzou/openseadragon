import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/*
 * TileCache failure-regression tests
 *
 * Purpose: Ensure the system continues rendering even when:
 *  1) a tile-invalidated plugin throws
 *  2) a conversion step throws during invalidation working-cache conversion
 */

describe('TileCache failure regressions', function() {
    const Converter = OpenSeadragon.converter,
        T_A = "__TEST__typeA_fail", T_B = "__TEST__typeB_fail", T_C = "__TEST__typeC_fail";

    // Stand-ins for the tile and drawer a CacheRecord works with: only the
    // members these tests touch are filled in.
    const asTile = (tile: object) => tile as OpenSeadragon.Tile;
    const asDrawer = (drawer: object) => drawer as OpenSeadragon.DrawerBase;

    let viewer;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function awaitWithTimeout(promise, ms, label) {
        return Promise.race([
            promise,
            sleep(ms).then(() => { throw new Error(`Timeout waiting for: ${label || 'operation'} (${ms}ms)`); })
        ]);
    }

    async function pumpDraw(viewer, ms) {
        const deadline = Date.now() + ms;
        while (Date.now() < deadline) {
            if (viewer && viewer.world) {
                viewer.world.needsDraw();
                viewer.world.draw();
            }
            await sleep(30);
        }
    }

    // Capture unhandled errors during a test so QUnit doesn't abort the whole run.
    // The assertions below require these counters to be 0 for the test to pass.
    function withGlobalErrorCapture(fn) {
        const state = { unhandledRejections: 0, errors: 0, lastReason: null, lastError: null };

        function onUnhandledRejection(ev) {
            state.unhandledRejections += 1;
            state.lastReason = ev.reason;
            // Prevent the browser default handler (and QUnit) from treating it as fatal.
            if (ev && typeof ev.preventDefault === "function") {
                ev.preventDefault();
            }
            return true;
        }

        function onError(ev) {
            state.errors += 1;
            state.lastError = ev && (ev.error || ev.message || ev);
            if (ev && typeof ev.preventDefault === "function") {
                ev.preventDefault();
            }
            return true;
        }

        window.addEventListener('unhandledrejection', onUnhandledRejection);
        window.addEventListener('error', onError);

        const finalize = () => {
            window.removeEventListener('unhandledrejection', onUnhandledRejection);
            window.removeEventListener('error', onError);
            return state;
        };

        return Promise.resolve()
            .then(() => fn(state))
            .then((res) => ({ res, state: finalize() }))
            .catch((err) => {
                const s = finalize();
                // Re-throw while still returning captured state to the caller if needed
                err.__capturedState = s;
                throw err;
            });
    }


    // Dedicated converters for this file (unique type names => no interference)
    // A->B synchronous
    Converter.learn(T_A, T_B, (tile, x) => x + 1);
    // B->C async (simulate slow path)
    Converter.learn(T_B, T_C, async (tile, x) => {
        await sleep(5);
        return x + 1;
    });
    // Copy constructors
    Converter.learn(T_A, T_A, (tile, x) => x);
    Converter.learn(T_B, T_B, (tile, x) => x);
    Converter.learn(T_C, T_C, (tile, x) => x);
    // Destroyers (no-op but present)
    Converter.learnDestroy(T_A, () => {});
    Converter.learnDestroy(T_B, () => {});
    Converter.learnDestroy(T_C, () => {});

    // Minimal drawer that requests T_C and uses private cache with preload
    OpenSeadragon.__FailTestDrawer = class extends OpenSeadragon.DrawerBase {
        testEvents: OpenSeadragon.EventSource;

        constructor(opts) {
            super(opts);
            this.testEvents = new OpenSeadragon.EventSource();
        }
        static override isSupported() { return true; }
        override getType() { return "__fail-test-drawer"; }
        override getSupportedDataFormats() { return [T_A]; }
        override get defaultOptions() {
            return { usePrivateCache: true, preloadCache: true };
        }
        override _createDrawingElement() { return document.createElement("div"); }
        override draw(tiledImages) {
            for (const image of tiledImages) {
                const tilesDoDraw = image.getTilesToDraw().map(info => info.tile);
                for (const tile of tilesDoDraw) {
                    const data = this.getDataToDraw(tile);
                    this.testEvents.raiseEvent('test-tile', { tile, dataToDraw: data });
                }
            }
        }
        override internalCacheCreate(cache, tile) {
            // Internal cache requests T_C from the main cache, forcing conversion.
            return cache.getDataAs(T_C, true);
        }
        override internalCacheFree(data) {
            // Destroy internal data copy if converter supports it
            try { OpenSeadragon.converter.destroy(data, T_C); } catch (e) {}
        }
        override canRotate() { return true; }
        override destroy() { this.destroyInternalCache(); }
        override setImageSmoothingEnabled() {}
        override drawDebuggingRect() {}
        override clear() {}
    };

    // Empty test source that returns constant data (0) as T_A
    OpenSeadragon.__FailTestTileSource = class extends OpenSeadragon.TileSource {
        source: unknown;

        override supports(data) {
            const isSupported = !!(data && data.isFailTestSource);
            if (isSupported) this.source = data.isFailTestSource;
            return isSupported;
        }
        override configure() {
            return {
                width: 512,
                height: 512,
                tileSize: 128,
                tileOverlap: 0,
                minLevel: 0,
                maxLevel: 3,
                tilesUrl: String(this.source), // make unique tiles to have more than single tile in cache
                fileFormat: "",
                displayRects: null
            };
        }
        override getTileUrl(level, x, y) { return `${this.tilesUrl}/${level}`; } // overlap caches intentionally
        override downloadTileStart(context) { context.finish(0, null, T_A); }
        override getClosestLevel() { return Infinity; } // force invalidation for all tiles
    };

    beforeEach(function () {
        Dom.appendTo('<div id="example-fail"></div>', "#test-fixture");
        if (testLog && testLog.reset) testLog.reset();
    });

    afterEach(function () {
        if (viewer && viewer.close) viewer.close();
        viewer = null;
    });

    function makeViewer() {
        viewer = OpenSeadragon({
            id: 'example-fail',
            prefixUrl: '/build/openseadragon/images/',
            maxImageCacheCount: 200,
            springStiffness: 100,
            // @ts-expect-error -- types/index.d.ts: DrawerType lacks drawers registered at runtime
            drawer: '__fail-test-drawer'
        });
        return viewer;
    }

    async function waitForAnyTileDraw(viewer, drawer, timeoutMs = 3000) {
        let drew = false;
        const handler = () => { drew = true; };
        drawer.testEvents.addHandler('test-tile', handler);

        const deadline = Date.now() + timeoutMs;
        while (!drew && Date.now() < deadline) {
            viewer.forceRedraw();
            viewer.world.draw();
            await sleep(25);
        }

        drawer.testEvents.removeHandler('test-tile', handler);
        return drew;
    }

    test('plugin throws during invalidation, viewer still renders', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const v = makeViewer();
        const drawer = v.drawer;

        v.addHandler('open', async () => {
            withGlobalErrorCapture(async (cap) => {
                await awaitWithTimeout(v.waitForFinishedJobsForTest(), 8001, 'waitForFinishedJobsForTest');

                // Encourage initial draw/load
                await pumpDraw(v, 250);

                // Baseline draw should happen
                expect.soft(await waitForAnyTileDraw(v, drawer, 5000), "Baseline: tiles draw").toBeTruthy();

                let threw = false;
                const badPlugin = async (e) => {
                    if (!threw) {
                        threw = true;
                        await e.getData(T_B); // touch working cache
                        throw new Error("Injected plugin failure");
                    }
                };
                v.addHandler('tile-invalidated', badPlugin);

                // The important part: regardless of promise resolution, viewer must remain drawable.
                try { await awaitWithTimeout(v.world.requestInvalidate(true), 8001, 'world.requestInvalidate(true)'); } catch (e) {}

                expect.soft(threw, "Plugin threw at least once").toBeTruthy();

                // Disable plugin; draw again. Should still draw tiles.
                v.removeHandler('tile-invalidated', badPlugin);
                v.world.needsDraw();
                v.world.draw();

                expect.soft(await waitForAnyTileDraw(v, drawer), "After plugin failure: tiles still draw").toBeTruthy();
                v.destroy();

            }).then(({state}) => {
                expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
                expect.soft(state.errors, 'No uncaught errors').toBe(0);
            }).finally(done);
        });

        v.open([{ isFailTestSource: true }, { isFailTestSource: "1" }]);
        await finished;
    });

    test('conversion step throws in working cache, viewer still renders', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const v = makeViewer();
        const drawer = v.drawer;

        v.addHandler('open', async () => {
            withGlobalErrorCapture(async (cap) => {
                await awaitWithTimeout(v.waitForFinishedJobsForTest(), 8001, 'waitForFinishedJobsForTest');
                await pumpDraw(v, 250);
                expect.soft(await waitForAnyTileDraw(v, drawer, 5000), "Baseline: tiles draw").toBeTruthy();

                // Patch A->B to throw once.
                let failOnce = true;
                Converter.learn(T_A, T_B, (tile, x) => {
                    if (failOnce) {
                        failOnce = false;
                        throw new Error("Injected converter failure A->B");
                    }
                    return x + 1;
                });

                const handler = async (e) => {
                    // Forces A->B on working cache; first attempt throws.
                    await e.getData(T_B);
                };
                v.addHandler('tile-invalidated', handler);

                try { await awaitWithTimeout(v.world.requestInvalidate(true), 8001, 'world.requestInvalidate(true)'); } catch (e) {}

                expect.soft(failOnce, "Converter failure triggered").toBe(false);

                // Restore a healthy converter and ensure rendering continues.
                Converter.learn(T_A, T_B, (tile, x) => x + 1);
                v.removeHandler('tile-invalidated', handler);

                v.requestInvalidate();
                v.world.needsDraw();
                v.world.draw();

                expect.soft(await waitForAnyTileDraw(v, drawer), "After conversion failure: tiles still draw").toBeTruthy();

                v.destroy();

            }).then(({state}) => {
                expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
                expect.soft(state.errors, 'No uncaught errors').toBe(0);
            }).finally(done);
        });

        v.open([{ isFailTestSource: "1" }, { isFailTestSource: "2" }]);
        await finished;
    });

    test('throwing/null internal cache free does not crash or corrupt cache bookkeeping', function () {
        const throwingFree = () => { throw new TypeError("deleteTexture: parameter 1 is not of type 'WebGLTexture'"); };
        const rec = new OpenSeadragon.InternalCacheRecord({ texture: {} }, "drawer-unit", throwingFree);
        let escaped = false;
        try {
            rec.destroy();
        } catch (e) {
            escaped = true;
        }
        expect(escaped, "InternalCacheRecord.destroy() contains a throwing drawer destructor").toBeFalsy();
        expect(rec.loaded, "record marked unloaded after destroy").toBeFalsy();
        expect(rec.data, "record data cleared after destroy").toBe(null);

        // null-resolved data never reaches the drawer destructor. A null resolution counts as
        // 'the drawer declined', matching what a synchronous null return already does (a failed marker
        // is parked in the slot and the build is retried after a cool-off) rather than parking a
        // loaded-but-empty record in the slot.
        let freeCalled = false;
        const nullRec = new OpenSeadragon.InternalCacheRecord(
            OpenSeadragon.Promise.resolve(null), "drawer-unit", () => { freeCalled = true; });

        return nullRec.await().then(() => {
            expect.soft(nullRec.loaded, "null-backed record is not 'loaded'").toBeFalsy();
            expect.soft(nullRec.failed, "null-backed record is marked failed so it gets rebuilt").toBeTruthy();
            nullRec.destroy();
            expect.soft(freeCalled, "destructor not invoked when internal cache data is null").toBeFalsy();

            const fakeDrawer = asDrawer({
                _dataNeedsRefresh: 0,
                options: { usePrivateCache: true, preloadCache: false },
                getId() { return "drawer-unit"; },
                getSupportedDataFormats() { return [T_A]; },
                internalCacheCreate() { return { texture: {} }; },
                internalCacheFree() { throw new TypeError("deleteTexture: parameter 1 is not of type 'WebGLTexture'"); }
            });

            const fakeTile = asTile({ cacheKey: "unit-key" });
            const cache = new OpenSeadragon.CacheRecord();
            cache.addTile(fakeTile, 0, T_A);          // loaded, main data present
            cache.withTileReference(fakeTile);         // _tRef for internalCacheCreate
            cache.prepareInternalCacheSync(fakeDrawer); // installs internal cache with throwing free

            const tc = new OpenSeadragon.TileCache({ maxImageCacheCount: 200 });
            const key = "unit-key";
            cache.cacheKey = key;
            cache._ownerTileCache = tc;
            tc._cachesLoaded[key] = cache;
            tc._cachesLoadedCount++;

            const originalError = OpenSeadragon.console.error;
            let sawDoesNotBelong = false;
            OpenSeadragon.console.error = function (msg) {
                if (typeof msg === "string" && msg.indexOf("does not belong to") !== -1) {
                    sawDoesNotBelong = true;
                }
                // swallow (expected contained-destructor error is logged here too)
            };

            let unloadThrew = false;
            try {
                tc.unloadCacheForTile(fakeTile, key, true, false);
            } catch (e) {
                unloadThrew = true;
            } finally {
                OpenSeadragon.console.error = originalError;
            }

            expect.soft(unloadThrew, "unloadCacheForTile does not rethrow the drawer destructor error").toBeFalsy();
            expect.soft(sawDoesNotBelong, "no 'does not belong to' cascade emitted").toBeFalsy();
            expect.soft(tc._cachesLoaded[key], "cache record removed from _cachesLoaded").toBe(undefined);
            expect.soft(tc._cachesLoadedCount, "cache count decremented consistently").toBe(0);
            expect.soft(cache.loaded, "cache record fully destroyed").toBeFalsy();
        });
    });

    // Regression: in-place main-data overwrite (setDataAs) must rebuild each drawer's internal
    // (derived) cache from the new data. Double-buffered so preload/async drawers keep drawing the
    // old texture until the replacement is loaded (no blink), then free the old one. Previously the
    // code called a nonexistent InternalCacheRecord.setDataAs and threw.
    test('in-place data overwrite rebuilds internal cache (double-buffered, no blink)', function () {
        const stubTile = () => asTile({ cacheKey: "k", tiledImage: { viewer: { forceRedraw() {} } } });

        const syncFreed = [];
        const syncDrawer = asDrawer({
            _dataNeedsRefresh: 0,
            options: { usePrivateCache: true, preloadCache: false },
            getId() { return "sync-drawer"; },
            getSupportedDataFormats() { return [T_A]; },
            internalCacheCreate(cache) { return { tex: cache.data }; }, // derive from current main data
            internalCacheFree(data) { syncFreed.push(data); }
        });

        const syncTile = stubTile();
        const syncCache = new OpenSeadragon.CacheRecord();
        syncCache.addTile(syncTile, 10, T_A);
        syncCache.withTileReference(syncTile);
        const syncIc1 = syncCache.prepareInternalCacheSync(syncDrawer);
        expect(syncIc1.data, "internal cache built from initial data").toStrictEqual({ tex: 10 });

        syncCache.setDataAs(20, T_A); // in-place overwrite -> _refreshInternalCaches (sync path)
        const syncIc2 = syncCache._getInternalCacheRef(syncDrawer);
        expect(syncIc2, "new internal record swapped in for sync drawer").not.toBe(syncIc1);
        expect(syncIc2.data, "internal cache rebuilt from new data").toStrictEqual({ tex: 20 });
        expect(syncFreed.some(d => d && d.tex === 10), "old internal data freed after sync swap").toBeTruthy();

        const asyncFreed = [];
        const asyncDrawer = asDrawer({
            _dataNeedsRefresh: 0,
            options: { usePrivateCache: true, preloadCache: true },
            getId() { return "async-drawer"; },
            getSupportedDataFormats() { return [T_A]; },
            internalCacheCreate(cache) {
                const val = cache.data;
                return OpenSeadragon.Promise.resolve().then(() => ({ tex: val }));
            },
            internalCacheFree(data) { asyncFreed.push(data); }
        });

        const asyncTile = stubTile();
        const asyncCache = new OpenSeadragon.CacheRecord();
        asyncCache.addTile(asyncTile, 1, T_A);
        asyncCache.withTileReference(asyncTile);

        return asyncCache.prepareInternalCacheAsync(asyncDrawer).then(() => {
            const ic1 = asyncCache._getInternalCacheRef(asyncDrawer);
            expect.soft(ic1.data, "async internal cache built from initial data").toStrictEqual({ tex: 1 });

            asyncCache.setDataAs(2, T_A); // in-place overwrite -> async rebuild

            const during = asyncCache._getInternalCacheRef(asyncDrawer);
            expect.soft(during, "old internal cache kept in slot during async rebuild (no blink)").toBe(ic1);
            expect.soft(during.loaded, "old internal cache still loaded during rebuild").toBeTruthy();
            expect.soft(during.data, "old data still available during rebuild").toStrictEqual({ tex: 1 });

            return sleep(30).then(() => {
                const after = asyncCache._getInternalCacheRef(asyncDrawer);
                expect.soft(after, "new internal cache swapped in once loaded").not.toBe(ic1);
                expect.soft(after.data, "new internal cache holds new data").toStrictEqual({ tex: 2 });
                expect.soft(asyncFreed.some(d => d && d.tex === 1), "old async internal data freed after swap").toBeTruthy();
            });
        });
    });

    // Preloading drawers (usePrivateCache + preloadCache, e.g. the WebGL drawer) build their internal
    // cache ahead of the drawing loop. If it is missing or was invalidated outside of the invalidation
    // routine (setInternalCacheNeedsRefresh), getDataForRendering must still hand back drawable data
    // instead of dropping the tile for an unbounded number of frames.
    test('preloading drawer: getDataForRendering builds a missing/stale internal cache in place', function () {
        const tile = asTile({ cacheKey: "k", tiledImage: { viewer: { forceRedraw() {} } }, _unload() {} });
        let created = 0;
        const drawer = asDrawer({
            _dataNeedsRefresh: 0,
            options: { usePrivateCache: true, preloadCache: true },
            getId() { return "preload-drawer"; },
            getSupportedDataFormats() { return [T_A]; },
            internalCacheCreate(cache) { created++; return { tex: cache.data }; },
            internalCacheFree() {}
        });

        const cache = new OpenSeadragon.CacheRecord();
        cache.addTile(tile, 10, T_A);
        cache.withTileReference(tile);

        // nothing preloaded yet: the drawing loop must not come up empty
        const first = cache.getDataForRendering(drawer, tile);
        expect(first, "internal cache built on demand when preloading has not run").toBeTruthy();
        expect(first.data, "built from the current main data").toStrictEqual({ tex: 10 });
        expect(created, "internalCacheCreate called exactly once").toBe(1);

        // already prepared: no rebuild
        expect(cache.getDataForRendering(drawer, tile), "prepared internal cache reused").toBe(first);
        expect(created, "no rebuild while the internal cache is up to date").toBe(1);

        // the drawer invalidates its internal caches (context recreated, smoothing changed, ...)
        drawer._dataNeedsRefresh = OpenSeadragon.now() + 1;
        const refreshed = cache.getDataForRendering(drawer, tile);
        expect(refreshed, "stale internal cache rebuilt rather than skipped").toBeTruthy();
        expect(refreshed, "a new internal cache record is installed").not.toBe(first);
        expect(created, "internalCacheCreate called again for the stale record").toBe(2);

        cache.destroy();
    });

    // ---------------------------------------------------------------------------------------
    // internalCacheCreate may be synchronous or asynchronous. These guard the contract:
    // a throw must never reach the drawing loop, a rejection must never poison the slot or
    // escalate to the main cache, and only the async route may start asynchronous work.
    // ---------------------------------------------------------------------------------------

    const stubInternalDrawer = (opts) => Object.assign({
        _dataNeedsRefresh: 0,
        getId() { return "contract-drawer"; },
        getSupportedDataFormats() { return [T_A]; },
        internalCacheFree() {}
    }, opts);

    const stubTileFor = () => asTile({ cacheKey: "k", tiledImage: { viewer: { forceRedraw() {} } }, _unload() {} });

    function makeCache(tile, data = 10) {
        const cache = new OpenSeadragon.CacheRecord();
        cache.addTile(tile, data, T_A);
        cache.withTileReference(tile);
        return cache;
    }

    test('internalCacheCreate: a synchronous throw never escapes the drawing loop', function () {
        for (const preloadCache of [false, true]) {
            let created = 0, fail = true;
            const drawer = stubInternalDrawer({
                options: { usePrivateCache: true, preloadCache: preloadCache },
                internalCacheCreate() {
                    created++;
                    if (fail) { throw new Error("Injected internalCacheCreate failure"); }
                    return { tex: 1 };
                }
            });
            const tile = stubTileFor();
            const cache = makeCache(tile);

            let escaped = false, result: unknown = "unset";
            try {
                result = cache.getDataForRendering(drawer, tile);
            } catch (e) {
                escaped = true;
            }
            expect(escaped, "preloadCache=" + preloadCache + ": the throw is contained").toBeFalsy();
            expect(result, "preloadCache=" + preloadCache + ": tile is skipped this frame").toBe(undefined);

            // a failed marker occupies the slot: a drawer that throws deterministically must not be
            // re-invoked on every single frame
            const marker = cache._getInternalCacheRef(drawer);
            expect(marker, "preloadCache=" + preloadCache + ": a failed marker is stored").toBeTruthy();
            expect(marker.failed, "preloadCache=" + preloadCache + ": the marker is marked failed").toBeTruthy();
            expect(marker.loaded, "preloadCache=" + preloadCache + ": the marker is not drawable").toBeFalsy();

            fail = false;
            for (let i = 0; i < 5; i++) {
                expect(cache.getDataForRendering(drawer, tile), "preloadCache=" + preloadCache + ": tile stays skipped during the cool-off").toBe(undefined);
            }
            expect(created, "preloadCache=" + preloadCache + ": no rebuild while the marker cools off").toBe(1);

            // age the marker deterministically rather than sleeping out the real interval
            marker.tstamp -= 60000;
            const second = cache.getDataForRendering(drawer, tile);
            expect(created, "preloadCache=" + preloadCache + ": the build is retried once the cool-off elapsed").toBe(2);
            expect(second && second.data, "preloadCache=" + preloadCache + ": recovers once the drawer stops throwing").toStrictEqual({ tex: 1 });

            cache.destroy();
        }
    });

    test('internalCacheCreate: a rejected build settles cleanly instead of poisoning the record', function () {
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: true },
            internalCacheCreate() {
                return OpenSeadragon.Promise.reject(new Error("Injected async internalCacheCreate failure"));
            }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile);

        return withGlobalErrorCapture(() => {
            expect.soft(cache.getDataForRendering(drawer, tile), "tile skipped while the build is in flight").toBe(undefined);
            const record = cache._getInternalCacheRef(drawer);
            expect.soft(record, "the in-flight record occupies the slot").toBeTruthy();

            let rejected = false;
            return record.await().catch(() => { rejected = true; }).then(() => {
                expect.soft(rejected, "await() resolves rather than rejecting").toBeFalsy();
                expect.soft(record.failed, "the record is marked failed").toBeTruthy();
                expect.soft(record.loaded, "the record never becomes loaded").toBeFalsy();
                cache.destroy();
            });
        }).then(({ state }) => {
            expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
            expect.soft(state.errors, 'No uncaught errors').toBe(0);
        });
    });

    test('internalCacheCreate: an async failure does not destroy the main cache or kill the tile', function () {
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: true },
            getRequiredDataFormats() { return [T_A]; },
            internalCacheCreate() {
                return OpenSeadragon.Promise.reject(new Error("Injected async internalCacheCreate failure"));
            }
        });
        const tile = stubTileFor();
        tile.exists = true;
        const cache = makeCache(tile);

        let brokenReported = 0;
        cache.cacheKey = "contract-key";
        cache._ownerTileCache = { _handleBrokenCacheRecord() { brokenReported++; } } as unknown as OpenSeadragon.TileCache;

        return withGlobalErrorCapture(() => cache.prepareForRendering(drawer).then(() => {
            expect.soft(cache._destroyed, "main cache survives a drawer-side failure").toBeFalsy();
            expect.soft(cache.loaded, "main data is still loaded").toBeTruthy();
            expect.soft(cache.data, "main data is untouched").toBe(10);
            expect.soft(tile.exists, "the tile is not marked missing").not.toBe(false);
            expect.soft(brokenReported, "the failure is not escalated to the TileCache").toBe(0);
        })).then(({ state }) => {
            expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
            cache._ownerTileCache = null;
            cache.destroy();
        });
    });

    test('internalCacheCreate: a failed build is retried, but only after a cool-off', function () {
        let created = 0, fail = true;
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: true },
            internalCacheCreate() {
                created++;
                return fail ? OpenSeadragon.Promise.reject(new Error("Injected failure")) :
                    OpenSeadragon.Promise.resolve({ tex: 1 });
            }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile);

        return withGlobalErrorCapture(() => {
            cache.getDataForRendering(drawer, tile);
            const failedRecord = cache._getInternalCacheRef(drawer);

            return failedRecord.await().then(() => {
                // a deterministically failing drawer must not be re-invoked on every frame
                for (let i = 0; i < 5; i++) {
                    expect.soft(cache.getDataForRendering(drawer, tile), "tile stays skipped during the cool-off").toBe(undefined);
                }
                expect.soft(created, "no rebuild while the failed record is still cooling off").toBe(1);

                // age the record deterministically rather than sleeping out the real interval
                fail = false;
                failedRecord.tstamp -= 60000;
                expect.soft(cache.getDataForRendering(drawer, tile), "async rebuild is not drawable in the same frame").toBe(undefined);
                expect.soft(created, "the build is retried once the cool-off has elapsed").toBe(2);

                return cache._getInternalCacheRef(drawer).await().then(() => {
                    const good = cache.getDataForRendering(drawer, tile);
                    expect.soft(good && good.data, "the tile recovers once the drawer succeeds").toStrictEqual({ tex: 1 });
                    cache.destroy();
                });
            });
        }).then(({ state }) => {
            expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
        });
    });

    // A drawer may decline to build (return null/undefined) without throwing - the WebGL drawer does
    // exactly that while its GL context is lost. Nothing is drawable then either, so the build must be
    // throttled just like a failed one, yet must heal at once when the drawer says it is ready again.
    test('internalCacheCreate: a declining drawer is not re-invoked on every frame', function () {
        for (const preloadCache of [false, true]) {
            let created = 0, decline = true;
            const drawer = stubInternalDrawer({
                options: { usePrivateCache: true, preloadCache: preloadCache },
                internalCacheCreate() {
                    created++;
                    return decline ? null : { tex: 1 };
                }
            });
            const tile = stubTileFor();
            const cache = makeCache(tile);

            for (let i = 0; i < 5; i++) {
                expect(cache.getDataForRendering(drawer, tile), "preloadCache=" + preloadCache + ": nothing drawable while the drawer declines").toBe(undefined);
            }
            expect(created, "preloadCache=" + preloadCache + ": the declined build is not retried every frame").toBe(1);

            const marker = cache._getInternalCacheRef(drawer);
            expect(marker && marker.failed, "preloadCache=" + preloadCache + ": a failed marker holds the slot").toBeTruthy();
            expect(marker.loaded, "preloadCache=" + preloadCache + ": the marker is not drawable").toBeFalsy();
            expect(marker.data, "preloadCache=" + preloadCache + ": the marker holds no data").toBe(undefined);

            // the drawer announces it is ready again (context recovered, ...): no cool-off wait
            decline = false;
            drawer._dataNeedsRefresh = OpenSeadragon.now() + 1;
            const recovered = cache.getDataForRendering(drawer, tile);
            expect(created, "preloadCache=" + preloadCache + ": setInternalCacheNeedsRefresh retries at once").toBe(2);
            expect(recovered && recovered.data, "preloadCache=" + preloadCache + ": the tile recovers once the drawer stops declining").toStrictEqual({ tex: 1 });

            cache.destroy();
        }
    });

    // The same, without an explicit refresh signal: the marker must go stale on its own.
    test('internalCacheCreate: a declined build is retried after the cool-off', function () {
        let created = 0, decline = true;
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: false },
            internalCacheCreate() {
                created++;
                return decline ? undefined : { tex: 2 };
            }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile);

        expect(cache.getDataForRendering(drawer, tile), "nothing drawable while declined").toBe(undefined);
        const marker = cache._getInternalCacheRef(drawer);
        expect(marker && marker.failed, "a failed marker holds the slot").toBeTruthy();

        decline = false;
        marker.tstamp -= 60000; // age it rather than sleeping out the real interval
        const good = cache.getDataForRendering(drawer, tile);
        expect(created, "the build is retried once the cool-off has elapsed").toBe(2);
        expect(good && good.data, "the tile recovers").toStrictEqual({ tex: 2 });

        cache.destroy();
    });

    test('internalCacheCreate: a failed refresh keeps the previous working record', function () {
        let fail = false;
        const freed = [];
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: true },
            internalCacheCreate(cache) {
                const val = cache.data;
                return fail ? OpenSeadragon.Promise.reject(new Error("Injected refresh failure")) :
                    OpenSeadragon.Promise.resolve({ tex: val });
            },
            internalCacheFree(data) { freed.push(data); }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile, 1);

        return withGlobalErrorCapture(() => cache.prepareInternalCacheAsync(drawer).then(() => {
            const original = cache._getInternalCacheRef(drawer);
            expect.soft(original.data, "internal cache built from the initial data").toStrictEqual({ tex: 1 });

            fail = true;
            cache.setDataAs(2, T_A); // in-place overwrite -> _refreshInternalCaches

            return sleep(30).then(() => {
                expect.soft(cache._getInternalCacheRef(drawer), "the working record is kept when the refresh fails").toBe(original);
                expect.soft(original.data, "its data is still usable").toStrictEqual({ tex: 1 });
                expect.soft(freed.some(d => d && d.tex === 1), "the still-referenced data was not freed").toBeFalsy();
                cache.destroy();
            });
        })).then(({ state }) => {
            expect.soft(state.unhandledRejections, 'No unhandled promise rejections').toBe(0);
        });
    });

    test('internalCacheCreate: a foreign thenable is adopted, not stored as data', function () {
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: true },
            // deliberately not a native Promise nor an OpenSeadragon.Promise
            internalCacheCreate() {
                return { then(resolve) { setTimeout(() => resolve({ tex: 7 }), 0); } };
            }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile);

        expect(cache.getDataForRendering(drawer, tile), "not drawable while the thenable is pending").toBe(undefined);
        const record = cache._getInternalCacheRef(drawer);

        return record.await().then(() => {
            expect.soft(record.loaded, "the thenable was adopted and the record loaded").toBeTruthy();
            expect.soft(record.data, "the resolved value is stored, not the thenable itself").toStrictEqual({ tex: 7 });
            cache.destroy();
        });
    });

    test('internalCacheCreate: the drawing loop never starts an async build for a sync drawer', function () {
        let created = 0;
        const drawer = stubInternalDrawer({
            options: { usePrivateCache: true, preloadCache: false },
            internalCacheCreate() { created++; return { tex: 1 }; }
        });
        const tile = stubTileFor();
        const cache = makeCache(tile);

        const first = cache.getDataForRendering(drawer, tile);
        expect(first && first.data, "a synchronous creator is drawable in the same frame").toStrictEqual({ tex: 1 });
        expect(created, "built exactly once").toBe(1);
        expect(cache.getDataForRendering(drawer, tile), "the record is reused").toBe(first);
        expect(created, "no rebuild while up to date").toBe(1);

        cache.destroy();
    });

});
