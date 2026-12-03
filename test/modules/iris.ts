import { describe, expect, test } from "vitest";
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
