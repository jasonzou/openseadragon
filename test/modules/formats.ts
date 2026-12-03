import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global Util */

(function() {

    // This module tests whether our various file formats can be opened.
    // TODO: Add more file formats (with corresponding test data).

    let viewer = null;

    describe('Formats', function() {
        beforeEach(function () {
            const example = document.createElement("div");
            example.id = "example";
            document.getElementById("test-fixture").appendChild(example);
        });

        afterEach(function () {
            if (viewer){
                viewer.destroy();
            }

            viewer = null;
        });

        // ----------
        const testOpenUrl = function(relativeUrl) {
            return testOpen('/test/data/' + relativeUrl);
        };

        const testOpen = function(tileSource) {
            const { promise, resolve: done } = Promise.withResolvers<void>();

            viewer = OpenSeadragon({
                id:            'example',
                prefixUrl:     '/build/openseadragon/images/',
                tileSources:   tileSource
            });

            expect.soft(viewer, 'Viewer exists').toBeTruthy();

            const openHandler = function(event) {
                viewer.removeHandler('open', openHandler);
                expect.soft(true, 'Open event was sent').toBeTruthy();
                viewer.addHandler('tiled-image-drawn', tileDrawnHandler);
            };

            const tileDrawnHandler = function(event) {
                viewer.removeHandler('tiled-image-drawn', tileDrawnHandler);
                expect.soft(true, 'A tiled image has been drawn').toBeTruthy();
                viewer.addHandler('close', closeHandler);
                viewer.close();
            };

            const closeHandler = function(event) {
                viewer.removeHandler('close', closeHandler);
                Dom.empty(document.getElementById("example")!);
                expect.soft(true, 'Close event was sent').toBeTruthy();
                done();
            };
            viewer.addHandler('open', openHandler);
            return promise;
        };

        // ----------
        test('DZI', function() {
            return testOpenUrl('testpattern.dzi');
        });

        // ----------
        test('DZI JSONp', function() {
            return testOpenUrl('testpattern.js');
        });

        // ----------
        test('DZI XML', function() {
            return testOpenUrl('testpattern.xml');
        });

        // ----------
        test('DZI XML with query parameter', function() {
            return testOpenUrl('testpattern.xml?param=value');
        });

         // ----------
        test('IIIF 1.0 JSON', function() {
            return testOpenUrl('iiif_1_0_files/info.json');
        });

        // ----------
        test('IIIF 1.0 XML', function() {
            return testOpenUrl('iiif_1_0_files/info.xml');
        });

        // ----------
        test('IIIF 1.1 JSON', function() {
            return testOpenUrl('iiif_1_1_tiled/info.json');
        });

        // ----------
        test('IIIF No Tiles, Less than 256', function() {
            return testOpenUrl('iiif_1_1_no_tiles_255/info.json');
        });

        // ----------
        test('IIIF No Tiles, Bet. 256 and 512', function() {
            return testOpenUrl('iiif_1_1_no_tiles_384/info.json');
        });

        // ----------
        test('IIIF No Tiles, Bet. 512 and 1024', function() {
            return testOpenUrl('iiif_1_1_no_tiles_768/info.json');
        });

        // ----------
        test('IIIF No Tiles, Larger than 1024', function() {
            return testOpenUrl('iiif_1_1_no_tiles_1048/info.json');
        });

        // ----------
        test('IIIF 2.0 JSON', function() {
            return testOpenUrl('iiif_2_0_tiled/info.json');
        });

        // ----------
        test('IIIF 2.0 JSON scaleFactors [1]', function() {
            return testOpenUrl('iiif_2_0_tiled_sf1/info.json');
        });

        // ----------
        test('IIIF 2.0 JSON, sizes array only', function() {
            return testOpenUrl('iiif_2_0_sizes/info.json');
        });

        // ----------
        test('IIIF 2.0 JSON String', function() {
            return testOpen(
                '{' +
                '  "@context": "http://iiif.io/api/image/2/context.json",' +
                '  "@id": "http://localhost:8001/test/data/iiif_2_0_tiled",' +
                '  "protocol": "http://iiif.io/api/image",' +
                '  "height": 1024,' +
                '  "width": 775,' +
                '  "tiles" : [{"width":256, "scaleFactors":[1,2,4,8]}],' +
                '  "profile": ["http://iiif.io/api/image/2/level1.json",' +
                '    {' +
                '      "qualities": [' +
                '        "native",' +
                '        "bitonal",' +
                '        "grey",' +
                '        "color"' +
                '      ],' +
                '      "formats": [' +
                '        "jpg",' +
                '        "png",' +
                '        "gif"' +
                '      ]' +
                '    }' +
                '  ]' +
                '}');
        });

        test('IIIF 3.0 JSON', function() {
            return testOpenUrl('iiif_3_0_tiled/info.json');
        });

        // ----------
        test('IIIF 3.0 JSON scaleFactors [1]', function() {
            return testOpenUrl('iiif_3_0_tiled_sf1/info.json');
        });

        // ----------
        test('IIIF 3.0 JSON, sizes array only', function() {
            return testOpenUrl('iiif_3_0_sizes/info.json');
        });

        // ----------
        test('ImageTileSource', function() {
            return testOpen({
                type: "image",
                url: "/test/data/A.png"
            });
        });
        // ----------
        test('Zoomify', function() {
            return testOpen({
                type: "zoomifytileservice",
                tileSize: 256,
                width: 1000,
                height: 1000,
                tilesUrl: "/test/data/zoomify/"
               });
        });


        // ----------
        test('Legacy Image Pyramid', function() {
            // Although it is using image paths that happen to be in IIIF format, this is not a IIIFTileSource.
            // The url values are opaque, just image locations.
            // When emulating a legacy pyramid, IIIFTileSource calls functions from LegacyTileSource, so this
            // adds a test for the legacy functionality too.
            return testOpen({
                type: 'legacy-image-pyramid',
                levels: [{
                    url: '/test/data/iiif_2_0_sizes/full/400,/0/default.jpg',
                    height: 291,
                    width:  400
                }, {
                    url: '/test/data/iiif_2_0_sizes/full/800,/0/default.jpg',
                    height: 582,
                    width:  800
                }, {
                    url: '/test/data/iiif_2_0_sizes/full/1600,/0/default.jpg',
                    height: 1164,
                    width:  1600
                }, {
                    url: '/test/data/iiif_2_0_sizes/full/3200,/0/default.jpg',
                    height: 2328,
                    width:  3200
                }, {
                    url: '/test/data/iiif_2_0_sizes/full/6976,/0/default.jpg',
                    height: 5074,
                    width:  6976
                }]
            });
        });
    });

    // ---------- LegacyTileSource specific tests ----------

    describe('LegacyTileSource', function() {
        beforeEach(function () {
            const example = document.createElement("div");
            example.id = "example";
            document.getElementById("test-fixture").appendChild(example);
        });

        afterEach(function () {
            if (viewer) {
                viewer.destroy();
            }
            viewer = null;
        });

        test('supports with legacy-image-pyramid type', function() {
            expect(OpenSeadragon.LegacyTileSource.prototype.supports({ type: 'legacy-image-pyramid' }), 'should return true for legacy-image-pyramid type').toBeTruthy();
        });

        test('supports with XML document', function() {
            var parser = new DOMParser();
            var xml = '<image type="legacy-image-pyramid"></image>';
            var doc = parser.parseFromString(xml, "text/xml");

            expect(OpenSeadragon.LegacyTileSource.prototype.supports(doc), 'should return true for XML with legacy-image-pyramid type').toBeTruthy();
        });

        test('supports with invalid data', function() {
            expect(OpenSeadragon.LegacyTileSource.prototype.supports({ type: 'dzi' }), 'should return false for wrong type').toBeFalsy();
            expect(OpenSeadragon.LegacyTileSource.prototype.supports({}), 'should return false for empty object').toBeFalsy();
            // Note: Cannot test with null because LegacyTileSource.supports()
            // dereferences data.type before checking data, causing a crash.
            // A null guard would need to be added to the library code first.
        });

        test('constructor with empty levels', function() {
            var source = new OpenSeadragon.LegacyTileSource([]);
            expect(source.width, 'width should be 0').toBe(0);
            expect(source.height, 'height should be 0').toBe(0);
            expect(source.levels.length, 'levels should be empty').toBe(0);
        });

        test('constructor filters invalid levels', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'valid.jpg', width: 100, height: 100 },
                // @ts-expect-error -- invalid on purpose
                { url: 'invalid.jpg', width: 50 },  // missing height
                // @ts-expect-error -- invalid on purpose
                { url: 'invalid2.jpg', height: 50 },  // missing width
                // @ts-expect-error -- invalid on purpose
                { width: 50, height: 50 },  // missing url
                { url: 'valid2.jpg', width: 200, height: 200 }
            ]);

            expect(source.levels.length, 'should filter to 2 valid levels').toBe(2);
            expect(source.levels[0].width, 'first level width').toBe(100);
            expect(source.levels[1].width, 'second level width').toBe(200);
        });

        test('getLevelScale', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'small.jpg', width: 100, height: 100 },
                { url: 'large.jpg', width: 200, height: 200 }
            ]);

            expect(source.getLevelScale(0), 'level 0 scale').toBe(0.5);
            expect(source.getLevelScale(1), 'level 1 scale (max)').toBe(1);
            expect(isNaN(source.getLevelScale(-1)), 'invalid low level should return NaN').toBeTruthy();
            expect(isNaN(source.getLevelScale(99)), 'invalid high level should return NaN').toBeTruthy();
        });

        test('getNumTiles', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'small.jpg', width: 100, height: 100 },
                { url: 'large.jpg', width: 200, height: 200 }
            ]);

            var tiles0 = source.getNumTiles(0);
            expect(tiles0.x, 'level 0 x tiles').toBe(1);
            expect(tiles0.y, 'level 0 y tiles').toBe(1);

            var tiles1 = source.getNumTiles(1);
            expect(tiles1.x, 'level 1 x tiles').toBe(1);
            expect(tiles1.y, 'level 1 y tiles').toBe(1);

            var invalidTiles = source.getNumTiles(99);
            expect(invalidTiles.x, 'invalid level x should be 0').toBe(0);
            expect(invalidTiles.y, 'invalid level y should be 0').toBe(0);
        });

        test('getTileUrl', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'small.jpg', width: 100, height: 100 },
                { url: 'large.jpg', width: 200, height: 200 }
            ]);

            expect(source.getTileUrl(0, 0, 0), 'level 0 url').toBe('small.jpg');
            expect(source.getTileUrl(1, 0, 0), 'level 1 url').toBe('large.jpg');
            expect(source.getTileUrl(-1, 0, 0), 'invalid level should return null').toBe(null);
            expect(source.getTileUrl(99, 0, 0), 'invalid high level should return null').toBe(null);
        });

        test('equals', function() {
            var source1 = new OpenSeadragon.LegacyTileSource([
                { url: 'a.jpg', width: 100, height: 100 },
                { url: 'b.jpg', width: 200, height: 200 }
            ]);
            var source2 = new OpenSeadragon.LegacyTileSource([
                { url: 'a.jpg', width: 100, height: 100 },
                { url: 'b.jpg', width: 200, height: 200 }
            ]);
            var source3 = new OpenSeadragon.LegacyTileSource([
                { url: 'c.jpg', width: 100, height: 100 },
                { url: 'd.jpg', width: 200, height: 200 }
            ]);

            expect(source1.equals(source2), 'same urls should be equal').toBeTruthy();
            expect(source1.equals(source3), 'different urls should not be equal').toBeFalsy();
            expect(source1.equals(null), 'null should not be equal').toBeFalsy();
            // @ts-expect-error -- not a TileSource on purpose
            expect(source1.equals({}), 'empty object should not be equal').toBeFalsy();
        });

        test('configure from object', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            var config = { type: 'legacy-image-pyramid', levels: [
                { url: 'a.jpg', width: 50, height: 50 },
                { url: 'b.jpg', width: 100, height: 100 }
            ]};

            var result = source.configure(config);
            expect(result, 'should return levels array').toBe(config.levels);
        });

        test('configure from XML - valid', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            var parser = new DOMParser();
            var xml = '<image type="legacy-image-pyramid">' +
                '<level url="small.jpg" width="100" height="100"/>' +
                '<level url="large.jpg" width="200" height="200"/>' +
                '</image>';
            var doc = parser.parseFromString(xml, "text/xml");

            var result = source.configure(doc);
            expect(Array.isArray(result), 'should return an array').toBeTruthy();
            expect(result.length, 'should have 2 levels').toBe(2);
            expect(result[0].url, 'first level url').toBe('small.jpg');
            expect(result[1].url, 'second level url').toBe('large.jpg');
        });

        test('configure from XML - collection', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            var parser = new DOMParser();
            var xml = '<collection type="legacy-image-pyramid"></collection>';
            var doc = parser.parseFromString(xml, "text/xml");

            expect(function() {
                source.configure(doc);
            }, 'should throw collection error').toThrow(/Collections not yet supported/);
        });

        test('configure from XML - error element', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            var parser = new DOMParser();
            var xml = '<error type="legacy-image-pyramid">Something went wrong</error>';
            var doc = parser.parseFromString(xml, "text/xml");

            expect(function() {
                source.configure(doc);
            }, 'should throw error element error').toThrow(/Error:/);
        });

        test('configure from XML - unknown element', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            var parser = new DOMParser();
            var xml = '<unknown type="legacy-image-pyramid"></unknown>';
            var doc = parser.parseFromString(xml, "text/xml");

            expect(function() {
                source.configure(doc);
            }, 'should throw unknown element error').toThrow(/Unknown element/);
        });

        test('configure from invalid XML', function() {
            var source = new OpenSeadragon.LegacyTileSource([
                { url: 'test.jpg', width: 100, height: 100 }
            ]);

            expect(function() {
                source.configure(null);
            }, 'should throw error for null').toThrow(Error);

            expect(function() {
                source.configure('invalid');
            }, 'should throw error for invalid string').toThrow(Error);
        });
    });

})();