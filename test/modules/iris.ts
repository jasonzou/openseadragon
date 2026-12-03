import { afterEach, beforeEach, describe, expect, test } from "vitest";
describe('Iris', function() {

    const mockMetadata = {
        extent: {
            width: 1983,
            height: 1381,
            layers: [
                { x_tiles: 8, y_tiles: 6, scale: 1 },
                { x_tiles: 31, y_tiles: 22, scale: 4.0005 },
                { x_tiles: 124, y_tiles: 87, scale: 16.0035 },
                { x_tiles: 496, y_tiles: 346, scale: 64.0141 }
            ]
        }
    };

    test('IrisTileSource getMetadataUrl', function() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        const test = new OpenSeadragon.IrisTileSource({
            serverUrl: "http://localhost",
            slideId: "12345",
            metadata: mockMetadata
        });

        expect(test.ready, "IrisTileSource should be ready after metadata").toBeTruthy();

        const expectedWidth = Math.ceil(
            mockMetadata.extent.width * mockMetadata.extent.layers[mockMetadata.extent.layers.length - 1].scale
        );

        expect(test.width, "Width should be correctly parsed from metadata").toBe(expectedWidth);

        const expectedUrl = "http://localhost/slides/12345/metadata";
        expect(test.getMetadataUrl(), "Metadata URL should match expected format").toBe(expectedUrl);
    });

    test('IrisTileSource metadata parsing', function() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        const test = new OpenSeadragon.IrisTileSource({
            serverUrl: "http://localhost",
            slideId: "12345",
            metadata: mockMetadata
        });

        // Check dimensions
        const expectedWidth = Math.ceil(
            mockMetadata.extent.width * mockMetadata.extent.layers[mockMetadata.extent.layers.length - 1].scale
        );
        const expectedHeight = Math.ceil(
            mockMetadata.extent.height * mockMetadata.extent.layers[mockMetadata.extent.layers.length - 1].scale
        );

        expect(test.width, "Width exists").toBeTruthy();
        expect(test.width, "Parsing width correctly").toBe(expectedWidth);
        expect(test.height, "Parsing height correctly").toBe(expectedHeight);

        // Check level sizes and scales
        expect(test.levelSizes, "Level sizes exist").toBeTruthy();
        expect(Array.isArray(test.levelSizes), "Level sizes is an array").toBeTruthy();
        expect(test.levelSizes.length, "Number of levels is correct").toBe(mockMetadata.extent.layers.length);
        expect(test.maxLevel, "Max level is correctly set").toBe(mockMetadata.extent.layers.length - 1);

        expect(test.levelScales, "Level scales exist").toBeTruthy();
        expect(test.levelScales.length, "Number of scales matches number of levels").toBe(4);
        expect(test.levelScales, "Parsing scales correctly").toStrictEqual([
                (mockMetadata.extent.layers[0].scale / mockMetadata.extent.layers[3].scale),
                (mockMetadata.extent.layers[1].scale / mockMetadata.extent.layers[3].scale),
                (mockMetadata.extent.layers[2].scale / mockMetadata.extent.layers[3].scale),
                (mockMetadata.extent.layers[3].scale / mockMetadata.extent.layers[3].scale)
            ]);
    });

    test('IrisTileSource getTileUrl', function() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        const test = new OpenSeadragon.IrisTileSource({
            serverUrl: "http://localhost",
            slideId: "12345",
            metadata: mockMetadata
        });

        expect(test.getTileUrl(0, 0, 0), "Tile URL for level 0, x=0, y=0 should match expected format").toBe("http://localhost/slides/12345/layers/0/tiles/0");
        expect(test.getTileUrl(1, 1, 0), "Tile URL for level 1, x=1, y=0 should match expected format").toBe("http://localhost/slides/12345/layers/1/tiles/1");
        expect(test.getTileUrl(2, 1, 1), "Tile URL for level 2, x=1, y=1 should match expected format").toBe("http://localhost/slides/12345/layers/2/tiles/125");
        expect(test.getTileUrl(3, 2, 2), "Tile URL for level 3, x=2, y=2 should match expected format").toBe("http://localhost/slides/12345/layers/3/tiles/994");
        expect(test.getTileUrl(3, 3, 2), "Tile URL for level 3, x=3, y=2 should match expected format").toBe("http://localhost/slides/12345/layers/3/tiles/995");
    });

    test('IrisTileSource throws without serverUrl', function() {
        expect(function() {
            // @ts-expect-error -- a required option is missing on purpose
            return new OpenSeadragon.IrisTileSource({
                slideId: "12345",
                metadata: mockMetadata
            });
        }, 'should throw error').toThrow(/requires serverUrl and slideId/);
    });

    test('IrisTileSource throws without slideId', function() {
        expect(function() {
            // @ts-expect-error -- a required option is missing on purpose
            return new OpenSeadragon.IrisTileSource({
                serverUrl: "http://localhost",
                metadata: mockMetadata
            });
        }, 'should throw error').toThrow(/requires serverUrl and slideId/);
    });

    test('IrisTileSource supports', function() {
        expect(OpenSeadragon.IrisTileSource.prototype.supports({
                type: "iris",
                serverUrl: "http://localhost",
                slideId: "12345"
            }), 'should return true (boolean) for valid iris data').toBe(true);

        expect(OpenSeadragon.IrisTileSource.prototype.supports({
                type: "dzi"
            }), 'should return false (boolean) for non-iris type').toBe(false);

        expect(OpenSeadragon.IrisTileSource.prototype.supports(null), 'should return false (boolean) for null').toBe(false);

        expect(OpenSeadragon.IrisTileSource.prototype.supports({}), 'should return false (boolean) for empty object').toBe(false);

        expect(OpenSeadragon.IrisTileSource.prototype.supports({
                type: "iris"
            }), 'should return false (boolean) without serverUrl').toBe(false);
    });

    test('IrisTileSource getNumTiles', function() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        const test = new OpenSeadragon.IrisTileSource({
            serverUrl: "http://localhost",
            slideId: "12345",
            metadata: mockMetadata
        });

        // Valid levels
        var tiles0 = test.getNumTiles(0);
        expect(tiles0.x, 'level 0 x tiles').toBe(8);
        expect(tiles0.y, 'level 0 y tiles').toBe(6);

        var tiles3 = test.getNumTiles(3);
        expect(tiles3.x, 'level 3 x tiles').toBe(496);
        expect(tiles3.y, 'level 3 y tiles').toBe(346);

        // Invalid levels - should return Point(0, 0)
        var invalidLow = test.getNumTiles(-1);
        expect(invalidLow.x, 'invalid low level x should be 0').toBe(0);
        expect(invalidLow.y, 'invalid low level y should be 0').toBe(0);

        var invalidHigh = test.getNumTiles(99);
        expect(invalidHigh.x, 'invalid high level x should be 0').toBe(0);
        expect(invalidHigh.y, 'invalid high level y should be 0').toBe(0);
    });

    test('IrisTileSource getLevelScale', function() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        const test = new OpenSeadragon.IrisTileSource({
            serverUrl: "http://localhost",
            slideId: "12345",
            metadata: mockMetadata
        });

        var maxScale = mockMetadata.extent.layers[3].scale;

        expect(test.getLevelScale(0), 'level 0 scale').toBe(mockMetadata.extent.layers[0].scale / maxScale);
        expect(test.getLevelScale(3), 'max level scale should be 1').toBe(1);
    });

    test('IrisTileSource configure', function() {
        var options = { test: 'value' };
        var result = OpenSeadragon.IrisTileSource.prototype.configure(options);
        expect(result, 'configure should return the options object').toBe(options);
    });
});

describe('IrisMetadataRequest', function() {

    const metadata = {
        extent: {
            width: 100,
            height: 50,
            layers: [
                { x_tiles: 1, y_tiles: 1, scale: 1 },
                { x_tiles: 2, y_tiles: 1, scale: 4 }
            ]
        }
    };
    const original = OpenSeadragon.makeAjaxRequest;
    let requests;

    beforeEach(function() {
        testLog.reset();
        requests = [];
        OpenSeadragon.makeAjaxRequest = function(options) {
            requests.push(options);
            return null;
        };
    });

    afterEach(function() {
        OpenSeadragon.makeAjaxRequest = original;
    });

    function create() {
        // @ts-expect-error -- types/index.d.ts: the constructor does not need options.type
        return new OpenSeadragon.IrisTileSource({ serverUrl: "http://iris", slideId: "7" });
    }

    test('without metadata the constructor requests it asynchronously', function() {
        const source = create();
        expect(requests.length, 'one request').toBe(1);
        expect([requests[0].url, requests[0].postData], 'a GET of the metadata URL')
            .toStrictEqual(["http://iris/slides/7/metadata", undefined]);
        expect(source.ready, 'not ready yet').toBe(false);
    });

    test('the answer configures the source and raises ready', function() {
        const source = create();
        const events = [];
        source.addHandler('ready', event => events.push(event.tileSource === source));
        requests[0].success({ responseText: JSON.stringify(metadata) });
        expect(events, 'ready raised with the source').toStrictEqual([true]);
        expect([source.ready, source.width, source.height, source.maxLevel, source.getTileWidth(1)], 'configured')
            .toStrictEqual([true, 400, 200, 1, 256]);
        expect(source.getTileUrl(1, 1, 0), 'tile URL').toBe("http://iris/slides/7/layers/1/tiles/1");
    });

    test('an unparsable answer raises open-failed', function() {
        const source = create();
        const failures = [];
        source.addHandler('open-failed', event => failures.push([event.message.split(":")[0], event.source]));
        requests[0].success({ responseText: "{}" });
        expect(failures, 'parse error').toStrictEqual([["IrisTileSource", "http://iris/slides/7/metadata"]]);
        expect(source.ready, 'not ready').toBe(false);
        expect(testLog.error.some(entry => entry.includes("IrisTileSource: Error parsing metadata")), 'logged').toBe(true);
    });

    test('a failed request raises open-failed with the status', function() {
        const source = create();
        const failures = [];
        source.addHandler('open-failed', event => failures.push([event.message, event.status]));
        requests[0].error({ status: 500 });
        expect(failures, 'request error').toStrictEqual([
            ["IrisTileSource: Unable to get metadata from http://iris/slides/7/metadata", 500]
        ]);
    });

    test('keeps the ES5 shape subclasses rely on', function() {
        const Iris = OpenSeadragon.IrisTileSource;
        const own = Object.keys(Iris.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'parseMetadata', 'getImageInfo', 'getTileBounds',
            'downloadTileStart', 'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(Iris.prototype.constructor, 'constructor').toBe(Iris);
        expect(new Iris({ type: 'iris', serverUrl: 'http://iris', slideId: '9', metadata: metadata }) instanceof OpenSeadragon.TileSource,
            'a TileSource since the conversion').toBe(true);

        function Sub(this: any, options) {
            Iris.apply(this, [options]);
        }
        OpenSeadragon.extend(Sub.prototype, Iris.prototype);
        const source = new Sub({ serverUrl: "http://iris", slideId: "8", metadata: metadata });
        expect([source.ready, source.width], 'configured through apply').toStrictEqual([true, 400]);
        expect(source.getTileUrl(1, 1, 0), 'inherited getTileUrl').toBe("http://iris/slides/8/layers/1/tiles/1");
        expect(requests.length, 'no request with metadata').toBe(0);
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
