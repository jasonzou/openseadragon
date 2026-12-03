import { beforeEach, describe, expect, test } from "vitest";
/* global testLog, Util */
describe('TileSource', function() {

    beforeEach(function() {
        testLog.reset();
    });


    test("should set sane tile size defaults", function() {
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        const source = new OpenSeadragon.TileSource();

        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileWidth(), "getTileWidth() should return 0 if not provided a size").toBe(0);
        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileHeight(), "getTileHeight() should return 0 if not provided a size").toBe(0);
    });

    test("providing tileSize", function(){
        const tileSize = 256;
        const source = new OpenSeadragon.TileSource({
                tileSize: tileSize
            });

        expect(source.tileSize, "tileSize should not be set on the tileSource").toBe(undefined);
        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileWidth(), "getTileWidth() should equal tileSize").toBe(tileSize);
        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileHeight(), "getTileHeight() should equal tileSize").toBe(tileSize);
    });


    test("providing tileWidth and tileHeight", function(){
        const tileWidth = 256;
        const tileHeight = 512;
        const source = new OpenSeadragon.TileSource({
                tileWidth: tileWidth,
                tileHeight: tileHeight
            });

        expect(source._tileWidth, "tileWidth option should set _tileWidth").toBe(tileWidth);
        expect(source._tileHeight, "tileHeight option should set _tileHeight").toBe(tileHeight);
        expect(source.tileWidth, "tileWidth should be renamed _tileWidth").toBe(undefined);
        expect(source.tileHeight, "tileHeight should be renamed _tileHeight").toBe(undefined);
        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileWidth(), "getTileWidth() should equal tileWidth").toBe(tileWidth);
        // @ts-expect-error -- types/index.d.ts: level is optional
        expect(source.getTileHeight(), "getTileHeight() should equal tileHeight").toBe(tileHeight);
    });

    test('getTileSize() deprecation', function() {
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        const source = new OpenSeadragon.TileSource();
        Util.testDeprecation(source, 'getTileSize');
    });

    test('getTileAtPoint', function() {
        let tileSource = new OpenSeadragon.TileSource({
            width: 1500,
            height: 1000,
            tileWidth: 200,
            tileHeight: 150,
            tileOverlap: 1,
        });

        expect(tileSource.maxLevel, "The max level should be 11.").toBe(11);

        function assertTileAtPoint(level, position, expected) {
            const actual = tileSource.getTileAtPoint(level, position);
            expect.soft(actual.equals(expected), "The tile at level " + level +
                ", position " + position.toString() +
                " should be tile " + expected.toString() +
                " got " + actual.toString()).toBeTruthy();
        }

        assertTileAtPoint(11, new OpenSeadragon.Point(0, 0), new OpenSeadragon.Point(0, 0));
        assertTileAtPoint(11, new OpenSeadragon.Point(0.5, 0.5), new OpenSeadragon.Point(3, 5));
        assertTileAtPoint(11, new OpenSeadragon.Point(1, 10 / 15), new OpenSeadragon.Point(7, 6));

        assertTileAtPoint(10, new OpenSeadragon.Point(0, 0), new OpenSeadragon.Point(0, 0));
        assertTileAtPoint(10, new OpenSeadragon.Point(0.5, 0.5), new OpenSeadragon.Point(1, 2));
        assertTileAtPoint(10, new OpenSeadragon.Point(1, 10 / 15), new OpenSeadragon.Point(3, 3));

        assertTileAtPoint(9, new OpenSeadragon.Point(0, 0), new OpenSeadragon.Point(0, 0));
        assertTileAtPoint(9, new OpenSeadragon.Point(0.5, 0.5), new OpenSeadragon.Point(0, 1));
        assertTileAtPoint(9, new OpenSeadragon.Point(1, 10 / 15), new OpenSeadragon.Point(1, 1));

        // For all other levels, there is only one tile.
        for (let level = 8; level >= 0; level--) {
            assertTileAtPoint(level, new OpenSeadragon.Point(0, 0), new OpenSeadragon.Point(0, 0));
            assertTileAtPoint(level, new OpenSeadragon.Point(0.5, 0.5), new OpenSeadragon.Point(0, 0));
            assertTileAtPoint(level, new OpenSeadragon.Point(1, 10 / 15), new OpenSeadragon.Point(0, 0));
        }

        // Test for issue #1113
        tileSource = new OpenSeadragon.TileSource({
            width: 1006,
            height: 1009,
            tileWidth: 1006,
            tileHeight: 1009,
            tileOverlap: 0,
            maxLevel: 0,
        });
        assertTileAtPoint(0, new OpenSeadragon.Point(1, 1009 / 1006), new OpenSeadragon.Point(0, 0));

        // Test for issue #1276
        tileSource = new OpenSeadragon.TileSource({
            width: 4036,
            height: 1239,
            tileWidth: 4036,
            tileHeight: 1239,
            tileOverlap: 0,
            maxLevel: 0,
        });
        assertTileAtPoint(0, new OpenSeadragon.Point(1, 1239 / 4036), new OpenSeadragon.Point(0, 0));

        // Test for issue #1362
        tileSource = new OpenSeadragon.TileSource({
            width: 2000,
            height: 3033,
            tileWidth: 2000,
            tileHeight: 3033,
            tileOverlap: 0,
            maxLevel: 0,
        });
        assertTileAtPoint(0, new OpenSeadragon.Point(1, 3033 / 2000), new OpenSeadragon.Point(0, 0));
    });

    test('changing maxLevel', function() {
        const tileSource = new OpenSeadragon.TileSource({
            width: 4096,
            height: 4096,
        });

        expect(tileSource.maxLevel, 'The initial max level should be 12.').toBe(12);

        function assertLevelScale(level, expected) {
            const actual = tileSource.getLevelScale(level);
            expect.soft(Math.abs(actual - expected) < Number.EPSILON, "The scale at level " + level +
                " should be " + expected.toString() +
                " got " + actual.toString()).toBeTruthy();
        }

        assertLevelScale(12, 1);
        assertLevelScale(10, 1 / 4);
        assertLevelScale(8, 1 / 16);
        assertLevelScale(6, 1 / 64);

        tileSource.setMaxLevel(9);

        assertLevelScale(9, 1);
        assertLevelScale(7, 1 / 4);
        assertLevelScale(5, 1 / 16);
        assertLevelScale(3, 1 / 64);
    });


    test('batch loading: respects TileSource.batchEnabled()', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = new CountingBatchTileSource({
            enabled: false,  // explicitly disabled
            timeout: 1,
            maxJobs: 10,
            group: 'A'
        });

        const loader = new OpenSeadragon.ImageLoader({
            jobLimit: 0,                 // unlimited so jobs start immediately
            timeout: 1000,
            // @ts-expect-error -- not ImageLoader options: the loader ignores them, batching is up to the tile source
            batchImageLoading: true,     // globally on
            batchWaitTimeout: 999,       // should NOT matter if TileSource-driven
            batchMaxJobs: 999
        });

        for (let i = 0; i < 3; i++) {
            loader.addJob({
                src: 'test://' + i,
                source: source,
                callback: function () {}
            });
        }

        // Let any timers/queue settle
        setTimeout(function () {
            expect.soft(source.singleRequests, 'disabled batch => 3 single requests').toBe(3);
            expect.soft(source.batchRequests, 'disabled batch => 0 batch requests').toBe(0);
            done();
        }, 25);
        await finished;
    });


    test('batch loading: TileSource.batchTimeout() overrides ImageLoader.batchWaitTimeout', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = new CountingBatchTileSource({
            enabled: true,
            timeout: 1,   // flush quickly
            maxJobs: -1,  // no max-jobs flush
            group: 'A'
        });

        const loader = new OpenSeadragon.ImageLoader({
            jobLimit: 0,
            timeout: 1000,
        });

        for (let i = 0; i < 3; i++) {
            loader.addJob({
                src: 'test://t' + i,
                source: source,
                callback: function () {}
            });
        }

        setTimeout(function () {
            expect.soft(source.singleRequests, 'enabled batch => 0 single requests').toBe(0);
            expect.soft(source.batchRequests, 'TileSource timeout => single batch request').toBe(1);
            expect.soft(source.batchSizes, 'all 3 tiles should be in one batch').toStrictEqual([3]);
            done();
        }, 25);
        await finished;
    });


    test('batch loading: TileSource.batchMaxJobs() overrides ImageLoader.batchMaxJobs', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = new CountingBatchTileSource({
            enabled: true,
            timeout: 1,  // flush remainder quickly
            maxJobs: 2,  // force split into batches of 2
            group: 'A'
        });

        const loader = new OpenSeadragon.ImageLoader({
            jobLimit: 0,
            timeout: 1000,
        });

        for (let i = 0; i < 3; i++) {
            loader.addJob({
                src: 'test://m' + i,
                source: source,
                callback: function () {}
            });
        }

        setTimeout(function () {
            expect.soft(source.singleRequests, 'enabled batch => 0 single requests').toBe(0);
            expect.soft(source.batchRequests, 'maxJobs=2 => two batch requests (2 + 1)').toBe(2);
            expect.soft(source.batchSizes, 'batch sizes should be [2, 1]').toStrictEqual([2, 1]);
            done();
        }, 25);
        await finished;
    });


    test('batch loading: TileSource.batchCompatible() splits incompatible sources into separate requests', async function () {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const sourceA = new CountingBatchTileSource({
            enabled: true,
            timeout: 1,
            maxJobs: -1,
            group: 'A'
        });

        const sourceB = new CountingBatchTileSource({
            enabled: true,
            timeout: 1,
            maxJobs: -1,
            group: 'B' // incompatible with A
        });

        const loader = new OpenSeadragon.ImageLoader({
            jobLimit: 0,
            timeout: 1000,
            // @ts-expect-error -- not ImageLoader options: the loader ignores them
            batchImageLoading: true,
            batchWaitTimeout: 999,
            batchMaxJobs: 999
        });

        loader.addJob({ src: 'test://a0', source: sourceA, callback: function () {} });
        loader.addJob({ src: 'test://b0', source: sourceB, callback: function () {} });

        setTimeout(function () {
            const totalBatch = sourceA.batchRequests + sourceB.batchRequests;
            expect.soft(totalBatch, 'incompatible sources => two separate batch requests').toBe(2);
            done();
        }, 25);
        await finished;
    });

    type BatchConfig = { enabled?: boolean; timeout?: number; maxJobs?: number; group?: unknown };

    class CountingBatchTileSource extends OpenSeadragon.TileSource{
        _cfg: BatchConfig;
        singleRequests: number;
        batchRequests: number;
        batchSizes: number[];

        constructor(cfg?: BatchConfig) {
            super({
                width: 1,
                height: 1,
                tileWidth: 1,
                tileHeight: 1
            });
            this._cfg = cfg || {};
            this.singleRequests = 0;
            this.batchRequests = 0;
            this.batchSizes = [];
        }

        override batchEnabled() {
            return !!this._cfg.enabled;
        }

        override batchTimeout() {
            return (typeof this._cfg.timeout === 'number') ? this._cfg.timeout : 5;
        }

        override batchMaxJobs() {
            return (typeof this._cfg.maxJobs === 'number') ? this._cfg.maxJobs : -1;
        }

        // Default behavior we want for the tests:
        // - compatible with itself
        // - compatible with other CountingBatchTileSource instances that share the same group id
        override batchCompatible(otherSource) {
            if (!otherSource) {
                return false;
            }
            if (otherSource === this) {
                return true;
            }
            return otherSource instanceof CountingBatchTileSource &&
                this._cfg.group != null &&
                otherSource._cfg &&
                otherSource._cfg.group === this._cfg.group;
        }

        // Count a single "request" and immediately finish the job.
        override downloadTileStart(job) {
            this.singleRequests++;
            job.finish({ ok: true }, null, 'test');
        }

        override downloadTileAbort() {
        }

        // Count ONE "request" for the entire batch and finish each child job.
        override downloadTileBatchStart(batchJob) {
            this.batchRequests++;
            this.batchSizes.push(batchJob.jobs.length);

            for (let i = 0; i < batchJob.jobs.length; i++) {
                batchJob.jobs[i].finish({ ok: true }, null, 'test');
            }
        }

        override downloadTileBatchAbort() {
            // no-op for tests
        }
    }

    test('keeps the ES5 shape subclasses and plugins rely on', function() {
        const TileSource = OpenSeadragon.TileSource;
        const own = Object.keys(TileSource.prototype);
        for (const name of ['getTileUrl', 'configure', 'supports', 'downloadTileStart', 'getTileBounds',
            'addHandler', 'raiseEvent', 'raiseEventAwaiting', 'removeHandler']) {
            expect(own, name + ' is an own enumerable prototype member').toContain(name);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(typeof TileSource.determineType, 'the static stays').toBe('function');

        // How the remaining ES5 subclasses (and plugins) inherit.
        function Sub(this: any, options) {
            (TileSource as unknown as (options: object) => void).apply(this, [options]);
        }
        OpenSeadragon.extend(Sub.prototype, TileSource.prototype, {
            getTileUrl: (level, x, y) => level + "/" + x + "_" + y
        });
        const source = new Sub({ width: 1000, height: 500, tileSize: 256 });
        expect([source.ready, source.dimensions.x, source.dimensions.y, source.getTileWidth(0), source.maxLevel],
            'configured through apply').toStrictEqual([true, 1000, 500, 256, 10]);
        expect(source.getTileUrl(3, 1, 2), 'own override').toBe('3/1_2');
        expect(source.getNumTiles(10).x, 'inherited method').toBe(4);
        const seen = [];
        source.addHandler('ping', event => seen.push(event.eventSource === source));
        source.raiseEvent('ping', {});
        expect(seen, 'events work on the subclass').toStrictEqual([true]);
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });

    test('getPixelRatio and getTileAtPoint return points', function() {
        const source = new OpenSeadragon.TileSource({ width: 1000, height: 1000, tileSize: 256 });
        expect(source.getPixelRatio(10) instanceof OpenSeadragon.Point, 'getPixelRatio').toBe(true);
        expect(source.getTileAtPoint(10, new OpenSeadragon.Point(0.5, 0.5)), 'getTileAtPoint')
            .toStrictEqual(new OpenSeadragon.Point(1, 1));
        expect(source.hasTransparency(null, 'a.png', {}, null), 'png: a boolean').toBe(true);
        expect(source.hasTransparency(null, 'a.jpg', {}, null), 'jpg').toBe(false);
    });
});
