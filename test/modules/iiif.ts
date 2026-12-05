import { describe, expect, test } from "vitest";
describe('IIIF', function() {

    const id = "http://example.com/identifier";

    const configure = function(data) {
        return OpenSeadragon.IIIFTileSource.prototype.configure.apply(
            // @ts-expect-error -- types/index.d.ts: tile source options are optional
            new OpenSeadragon.TileSource(), [ data, 'http://example.com/identifier' ]
        );
    };

    const getSource = function( data ) {
        const options = configure( data );
        return new OpenSeadragon.IIIFTileSource( options );
    };

    const infoXml10level0 = new DOMParser().parseFromString('<?xml version="1.0" encoding="UTF-8"?>' +
            '<info xmlns="http://library.stanford.edu/iiif/image-api/ns/">' +
            '<identifier>http://example.com/identifier</identifier>' +
            '<width>6000</width>' +
            '<height>4000</height>' +
            '<scale_factors>' +
            '<scale_factor>1</scale_factor>' +
            '<scale_factor>2</scale_factor>' +
            '<scale_factor>4</scale_factor>' +
            '</scale_factors>' +
            '<profile>http://library.stanford.edu/iiif/image-api/compliance.html#level0</profile>' +
            '</info>',
            'text/xml'
        ),
        infoXml10level1 = new DOMParser().parseFromString('<?xml version="1.0" encoding="UTF-8"?>' +
            '<info xmlns="http://library.stanford.edu/iiif/image-api/ns/">' +
            '<identifier>http://example.com/identifier</identifier>' +
            '<width>6000</width>' +
            '<height>4000</height>' +
            '<profile>http://library.stanford.edu/iiif/image-api/compliance.html#level1</profile>' +
            '</info>',
            'text/xml'
        ),
        infoJson10level0 = {
            "identifier": id,
            "width": 2000,
            "height": 1000,
            "profile" : "http://library.stanford.edu/iiif/image-api/compliance.html#level0"
        },
        infoJson10level1 = {
            "identifier": id,
            "width": 2000,
            "height": 1000,
            "profile" : "http://library.stanford.edu/iiif/image-api/compliance.html#level1"
        },
        infoJson11level0 = {
            "@context": "http://library.stanford.edu/iiif/image-api/1.1/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "profile": "http://library.stanford.edu/iiif/image-api/1.1/compliance.html#level0"
        },
        infoJson11level1 = {
            "@context": "http://library.stanford.edu/iiif/image-api/1.1/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "profile": "http://library.stanford.edu/iiif/image-api/1.1/compliance.html#level1"
        },
        infoJson11level1WithTiles = {
            "@context": "http://library.stanford.edu/iiif/image-api/1.1/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "tile_width": 512,
            "tile_height": 256,
            "profile": "http://library.stanford.edu/iiif/image-api/1.1/compliance.html#level1"
        },
        infoJson2level0 = {
            "@context": "http://iiif.io/api/image/2/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "sizes": [
                { width: 2000, height: 1000 },
                { width: 1000, height: 500 }
            ],
            "profile": ["http://iiif.io/api/image/2/level0.json"]
        },
        infoJson2level0sizeByW = {
            "@context": "http://iiif.io/api/image/2/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "profile": ["http://iiif.io/api/image/2/level0.json", {"supports": "sizeByW"} ]
        },
        infoJson2level1 = {
            "@context": "http://iiif.io/api/image/2/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "profile": ["http://iiif.io/api/image/2/level1.json"]
        },
        infoJson2level1EmptySizes = {
            "@context": "http://iiif.io/api/image/2/context.json",
            "@id": id,
            "width": 2000,
            "height": 1000,
            "sizes": [],
            "profile": ["http://iiif.io/api/image/2/level1.json"]
        },
        infoJson3level0 = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "sizes": [
                { width: 2000, height: 1000 },
                { width: 1000, height: 500 }
            ],
            "profile": "level0"
        },
        infoJson3level0WithTiles = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "tiles": [
                { "width": 256, "scaleFactors": [ 2, 4, 1 ] }
            ],
            "sizes": [
                { width: 2000, height: 1000 },
                { width: 1000, height: 500 },
                { width: 500, height: 250 }
            ],
            "profile": "level0"
        },
        infoJson3level0ContextExtension = {
            "@context": [
                "http://iiif.io/api/image/3/context.json",
                {
                    "example": "http://example.com/vocab"
                }
            ],
            "id": id,
            "width": 2000,
            "height": 1000,
            "profile": "level0"
        },
        infoJson3level0sizeByW = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "profile": "level0",
            "extraFeatures": "sizeByW"
        },
        infoJson3level0sizeByWh = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "profile": "level0",
            "extraFeatures": "sizeByWh"
        },
        infoJson3level1 = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "profile": "level1"
        },
        infoJson3DescendingSizeOrder = {
            "@context": "http://iiif.io/api/image/3/context.json",
            "id": id,
            "width": 2000,
            "height": 1000,
            "tiles": [
                { "width": 512, "scaleFactors": [ 1, 2, 4 ] }
            ],
            "sizes": [
                { width: 2000, height: 1000 },
                { width: 1000, height: 500 },
                { width: 500, height: 250 }
            ],
            "profile": "level1",
        };


    test('IIIFTileSource.configure determines correct version', function() {
        const options1_0xml = configure(infoXml10level0);
        expect(options1_0xml.version).toBeTruthy();
        expect(options1_0xml.version, 'Version is 1 for version 1.0 info.xml').toBe(1);

        const options1_0 = configure(infoJson10level0);
        expect(options1_0.version).toBeTruthy();
        expect(options1_0.version, 'Version is 1 for version 1.0 info.json').toBe(1);

        const options1_1 = configure(infoJson11level0);
        expect(options1_1.version).toBeTruthy();
        expect(options1_1.version, 'Version is 1 for version 1.1 info.json').toBe(1);

        const options2 = configure(infoJson2level0);
        expect(options2.version).toBeTruthy();
        expect(options2.version, 'Version is 2 for version 2 info.json').toBe(2);

        const options3 = configure(infoJson3level0);
        expect(options3.version).toBeTruthy();
        expect(options3.version, 'Version is 3 for version 3 info.json').toBe(3);

        const options3withContextExtension = configure(infoJson3level0ContextExtension);
        expect(options3withContextExtension.version).toBeTruthy();
        expect(options3withContextExtension.version, 'Version is 3 for version 3 info.json').toBe(3);
    });

    test('IIIFTileSource private function canBeTiled works as expected', function() {
        const canBeTiled = function( data ) {
            const source = getSource( data );
            return source.__testonly__.canBeTiled( source );
        };

        expect(canBeTiled(infoXml10level0)).toBeFalsy();
        expect(canBeTiled(infoXml10level1)).toBeTruthy();
        expect(canBeTiled(infoJson10level0)).toBeFalsy();
        expect(canBeTiled(infoJson10level1)).toBeTruthy();
        expect(canBeTiled(infoJson11level0)).toBeFalsy();
        expect(canBeTiled(infoJson11level1)).toBeTruthy();
        expect(canBeTiled(infoJson2level0)).toBeFalsy();
        expect(canBeTiled(infoJson2level0sizeByW)).toBeTruthy();
        expect(canBeTiled(infoJson2level1)).toBeTruthy();
        expect(canBeTiled(infoJson3level0)).toBeFalsy();
        expect(canBeTiled(infoJson3level0sizeByW)).toBeFalsy();
        expect(canBeTiled(infoJson3level0sizeByWh)).toBeTruthy();
        expect(canBeTiled(infoJson3level1)).toBeTruthy();
    });

    test('IIIFTileSource private function constructLevels creates correct URLs for legacy pyramid', function(  ) {
        const constructLevels = function( data ) {
            const source = getSource( data );
            return source.__testonly__.constructLevels( source );
        };
        const levelsVersion2 = constructLevels(infoJson2level0);
        expect(Array.isArray(levelsVersion2)).toBeTruthy();
        expect(levelsVersion2.length, 'Constructed levels contain 2 entries').toBe(2);
        expect(levelsVersion2[0].url).toBe('http://example.com/identifier/full/1000,/0/default.jpg');
        expect(levelsVersion2[1].url).toBe('http://example.com/identifier/full/2000,/0/default.jpg');
        // FIXME see below
        // expect(levelsVersion2[1].url).toBe('http://example.com/identifier/full/full/0/default.jpg');

        const levelsVersion3 = constructLevels(infoJson3level0);
        expect(Array.isArray(levelsVersion3)).toBeTruthy();
        expect(levelsVersion3.length, 'Constructed levels contain 2 entries').toBe(2);
        expect(levelsVersion3[0].url).toBe('http://example.com/identifier/full/1000,500/0/default.jpg');
        expect(levelsVersion3[1].url).toBe('http://example.com/identifier/full/2000,1000/0/default.jpg');
        /*
         * FIXME: following https://iiif.io/api/image/3.0/#47-canonical-uri-syntax and
         * https://iiif.io/api/image/2.1/#canonical-uri-syntax, I'd expect 'max' to be required to
         * be served by a level 0 compliant service instead of 'w,h', 'full' instead of 'w,' respectively.
         */
        //expect(levelsVersion3[1].url).toBe('http://example.com/identifier/full/max/0/default.jpg');
    });

    test('IIIFTileSource.getTileUrl returns the correct URLs', function(  ) {
        // 2000×1000 without scale factors: maxLevel = round(log2(2000)) = 11.
        // Levels below are the same sizes the suite used when maxLevel was ln-based 8
        // (old L → new L+3).
        const source11Level1 = getSource(infoJson11level1);
        expect(source11Level1.maxLevel, 'log2 pyramid').toBe(11);
        expect(source11Level1.getTileUrl(3, 0, 0)).toBe("http://example.com/identifier/full/8,/0/native.jpg");
        expect(source11Level1.getTileUrl(10, 0, 0)).toBe("http://example.com/identifier/0,0,1024,1000/512,500/0/native.jpg");
        expect(source11Level1.getTileUrl(10, 1, 0)).toBe("http://example.com/identifier/1024,0,976,1000/488,500/0/native.jpg");
        expect(source11Level1.getTileUrl(11, 0, 0)).toBe("http://example.com/identifier/0,0,512,512/512,512/0/native.jpg");

        const source2Level1 = getSource(infoJson2level1);
        expect(source2Level1.getTileUrl(3, 0, 0)).toBe("http://example.com/identifier/full/8,/0/default.jpg");
        expect(source2Level1.getTileUrl(10, 0, 0)).toBe("http://example.com/identifier/0,0,1024,1000/512,500/0/default.jpg");
        expect(source2Level1.getTileUrl(10, 1, 0)).toBe("http://example.com/identifier/1024,0,976,1000/488,500/0/default.jpg");
        expect(source2Level1.getTileUrl(11, 0, 0)).toBe("http://example.com/identifier/0,0,512,512/512,512/0/default.jpg");
        expect(source2Level1.getTileUrl(11, 3, 0)).toBe("http://example.com/identifier/1536,0,464,512/464,512/0/default.jpg");
        expect(source2Level1.getTileUrl(11, 0, 1)).toBe("http://example.com/identifier/0,512,512,488/512,488/0/default.jpg");
        expect(source2Level1.getTileUrl(11, 3, 1)).toBe("http://example.com/identifier/1536,512,464,488/464,488/0/default.jpg");

        const source2Level0 = getSource(infoJson2level0);
        expect(source2Level0.getTileUrl(0, 0, 0)).toBe("http://example.com/identifier/full/1000,/0/default.jpg");
        expect(source2Level0.getTileUrl(1, 0, 0)).toBe("http://example.com/identifier/full/2000,/0/default.jpg");

        const source3Level0WithTiles = getSource(infoJson3level0WithTiles);
        expect(source3Level0WithTiles.getTileUrl(0, 0, 0)).toBe("http://example.com/identifier/0,0,1024,1000/256,250/0/default.jpg");
        expect(source3Level0WithTiles.getTileUrl(1, 1, 0)).toBe("http://example.com/identifier/512,0,512,512/256,256/0/default.jpg");
        expect(source3Level0WithTiles.getTileUrl(2, 0, 0)).toBe("http://example.com/identifier/0,0,256,256/256,256/0/default.jpg");

        const source3Level1 = getSource(infoJson3level1);
        expect(source3Level1.getTileUrl(3, 0, 0)).toBe("http://example.com/identifier/full/8,4/0/default.jpg");
        expect(source3Level1.getTileUrl(10, 0, 0)).toBe("http://example.com/identifier/0,0,1024,1000/512,500/0/default.jpg");
        expect(source3Level1.getTileUrl(10, 1, 0)).toBe("http://example.com/identifier/1024,0,976,1000/488,500/0/default.jpg");
        expect(source3Level1.getTileUrl(11, 0, 0)).toBe("http://example.com/identifier/0,0,512,512/512,512/0/default.jpg");
        expect(source3Level1.getTileUrl(11, 3, 0)).toBe("http://example.com/identifier/1536,0,464,512/464,512/0/default.jpg");
        expect(source3Level1.getTileUrl(11, 0, 1)).toBe("http://example.com/identifier/0,512,512,488/512,488/0/default.jpg");
        expect(source3Level1.getTileUrl(11, 3, 1)).toBe("http://example.com/identifier/1536,512,464,488/464,488/0/default.jpg");

        const source3DescendingSizeOrder = getSource(infoJson3DescendingSizeOrder);
        expect(source3DescendingSizeOrder.getTileUrl(0, 0, 0)).toBe("http://example.com/identifier/full/500,250/0/default.jpg");
        expect(source3DescendingSizeOrder.getTileUrl(1, 1, 0)).toBe("http://example.com/identifier/1024,0,976,1000/488,500/0/default.jpg");
        expect(source3DescendingSizeOrder.getTileUrl(2, 0, 0)).toBe("http://example.com/identifier/0,0,512,512/512,512/0/default.jpg");
    });

    test('IIIFTileSource ignores an empty sizes array', function(  ) {
        const source = getSource(infoJson2level1EmptySizes);
        const reference = getSource(infoJson2level1);

        expect(source.levelSizes, 'No resolution levels are derived from an empty sizes array').toBe(undefined);
        expect(source.emulateLegacyImagePyramid, 'An empty sizes array does not trigger a legacy pyramid').toBeFalsy();
        expect(source.maxLevel, 'Max level matches a source with no sizes array').toBe(reference.maxLevel);
        expect(source.getTileWidth(source.maxLevel), 'Tile width matches a source with no sizes array').toBe(reference.getTileWidth(reference.maxLevel));
        expect(source.getTileUrl(source.maxLevel, 0, 0), 'Tile URLs match a source with no sizes array')
            .toBe(reference.getTileUrl(reference.maxLevel, 0, 0));
    });

    test('IIIFTileSource.getTileUrl honours tileQuality option', function(  ) {
        const withQuality = function( info, quality ) {
            return OpenSeadragon.extend({}, info, { tileQuality: quality });
        };

        // Level 3 is size 8 on a 2000-wide log₂ pyramid (see getTileUrl test).
        const source11Grey = getSource(withQuality(infoJson11level1, "grey"));
        expect(source11Grey.getTileUrl(3, 0, 0), "Version 1 source uses supplied tileQuality instead of 'native'").toBe("http://example.com/identifier/full/8,/0/grey.jpg");

        const source2Gray = getSource(withQuality(infoJson2level1, "gray"));
        expect(source2Gray.getTileUrl(3, 0, 0), "Version 2 source uses supplied tileQuality instead of 'default'").toBe("http://example.com/identifier/full/8,/0/gray.jpg");

        const source3Bitonal = getSource(withQuality(infoJson3level1, "bitonal"));
        expect(source3Bitonal.getTileUrl(3, 0, 0), "Version 3 source uses supplied tileQuality instead of 'default'").toBe("http://example.com/identifier/full/8,4/0/bitonal.jpg");

        const source2Level0Gray = getSource(withQuality(infoJson2level0, "gray"));
        expect(source2Level0Gray.getTileUrl(0, 0, 0), "Version 2 legacy pyramid uses supplied tileQuality instead of 'default'").toBe("http://example.com/identifier/full/1000,/0/gray.jpg");

        const source3Level0Bitonal = getSource(withQuality(infoJson3level0, "bitonal"));
        expect(source3Level0Bitonal.getTileUrl(0, 0, 0), "Version 3 legacy pyramid uses supplied tileQuality instead of 'default'").toBe("http://example.com/identifier/full/1000,500/0/bitonal.jpg");
    });

    test('IIIFTileSource warns on unknown tileQuality but still uses it', function(  ) {
        const originalWarn = OpenSeadragon.console.warn;
        const calls = [];
        OpenSeadragon.console.warn = function() {
            calls.push(Array.prototype.slice.call(arguments));
        };
        try {
            const data = OpenSeadragon.extend({}, infoJson3level1, { tileQuality: "sepia" });
            const source = getSource(data);
            expect(calls.length, "Unknown quality triggers exactly one warning").toBe(1);
            expect(calls[0][0].indexOf("[IIIFTileSource]") === 0, "Warning is namespaced").toBeTruthy();
            expect(source.getTileUrl(3, 0, 0), "Unknown quality is still used in tile URL").toBe("http://example.com/identifier/full/8,4/0/sepia.jpg");
        } finally {
            OpenSeadragon.console.warn = originalWarn;
        }
    });

    test('IIIFTileSource accepts extraQualities (v3) without warning', function(  ) {
        const originalWarn = OpenSeadragon.console.warn;
        const calls = [];
        OpenSeadragon.console.warn = function() {
            calls.push(Array.prototype.slice.call(arguments));
        };
        try {
            const data = OpenSeadragon.extend({}, infoJson3level1, {
                extraQualities: [ "sepia", "infrared" ],
                tileQuality: "sepia"
            });
            const source = getSource(data);
            expect(calls.length, "Quality listed in extraQualities does not warn").toBe(0);
            expect(source.getTileUrl(3, 0, 0), "extraQualities value is used in tile URL").toBe("http://example.com/identifier/full/8,4/0/sepia.jpg");
        } finally {
            OpenSeadragon.console.warn = originalWarn;
        }
    });

    test('IIIFTileSource accepts profile.qualities (v2) without warning', function(  ) {
        const originalWarn = OpenSeadragon.console.warn;
        const calls = [];
        OpenSeadragon.console.warn = function() {
            calls.push(Array.prototype.slice.call(arguments));
        };
        try {
            const base = OpenSeadragon.extend(true, {}, infoJson2level1);
            base.profile = [
                "http://iiif.io/api/image/2/level1.json",
                { qualities: [ "sepia" ] }
            ];
            base.tileQuality = "sepia";
            const source = getSource(base);
            expect(calls.length, "Quality listed in profile.qualities does not warn").toBe(0);
            expect(source.getTileUrl(3, 0, 0), "profile.qualities value is used in tile URL").toBe("http://example.com/identifier/full/8,/0/sepia.jpg");
        } finally {
            OpenSeadragon.console.warn = originalWarn;
        }
    });

});

describe('IIIFTileSourceDetails', function() {

    const id = "http://example.com/identifier";

    function configure(data, url = id + "/info.json") {
        return OpenSeadragon.IIIFTileSource.prototype.configure.apply(
            new OpenSeadragon.TileSource({ width: 1, height: 1 }), [ data, url ]
        );
    }

    function create(data) {
        return new OpenSeadragon.IIIFTileSource(configure(data));
    }

    function v2(extra) {
        return Object.assign({
            "@context": "http://iiif.io/api/image/2/context.json",
            "@id": id,
            "protocol": "http://iiif.io/api/image",
            "width": 2000,
            "height": 1000,
            "profile": ["http://iiif.io/api/image/2/level1.json"]
        }, extra);
    }

    test('supports every IIIF version marker and nothing else', function() {
        const supports = data => OpenSeadragon.IIIFTileSource.prototype.supports(data);
        expect(supports({ protocol: "http://iiif.io/api/image" }), '2.0+ protocol').toBe(true);
        expect(supports({ "@context": "http://library.stanford.edu/iiif/image-api/1.1/context.json" }), '1.1 context').toBe(true);
        expect(supports({ "@context": "http://iiif.io/api/image/1/context.json" }), '1.1 iiif.io context').toBe(true);
        expect(supports({ profile: "http://library.stanford.edu/iiif/image-api/compliance.html#level1" }), '1.0 profile').toBe(true);
        expect(supports({ identifier: "x", width: 1, height: 1 }), 'identifier and size').toBe(true);
        const xml = new DOMParser().parseFromString(
            '<info xmlns="http://library.stanford.edu/iiif/image-api/ns/"><identifier>x</identifier></info>', 'text/xml');
        expect(supports(xml), '1.0 XML').toBe(true);
        expect(supports({ type: "image" }), 'not IIIF').toBe(false);
    });

    test('configure reads a 1.0 info.xml', function() {
        const xml = new DOMParser().parseFromString(
            '<info xmlns="http://library.stanford.edu/iiif/image-api/ns/">' +
            '<identifier>' + id + '</identifier><width>6000</width><height>4000</height>' +
            '<scale_factors><scale_factor>1</scale_factor><scale_factor>2</scale_factor><scale_factor>4</scale_factor></scale_factors>' +
            '<profile>http://library.stanford.edu/iiif/image-api/compliance.html#level1</profile></info>', 'text/xml');
        const options = configure(xml, id + "/info.xml");
        expect([options["@context"], options["@id"], options.version], 'version 1')
            .toStrictEqual(["http://iiif.io/api/image/1.0/context.json", id, 1]);
        expect([options.identifier, options.width, options.height], 'values, numbers converted')
            .toStrictEqual([id, 6000, 4000]);
        expect(options.scale_factor, 'repeated elements become an array').toStrictEqual([1, 2, 4]);
        const notInfo = new DOMParser().parseFromString('<other/>', 'text/xml');
        expect(() => configure(notInfo, id + "/info.xml"), 'other root').toThrow(Error);
    });

    test('configure fills in or detects the version from @context', function() {
        const noContext = configure({ identifier: "x", width: 10, height: 10 }, "http://example.com/a/info.json");
        expect([noContext["@context"], noContext["@id"], noContext.version], 'no context: 1.0')
            .toStrictEqual(["http://iiif.io/api/image/1.0/context.json", "http://example.com/a", 1]);

        const inArray = configure(v2({ "@context": ["http://example.com/extension.json", "http://library.stanford.edu/iiif/image-api/1.1/context.json"] }));
        expect(inArray.version, 'the IIIF entry of a context array').toBe(1);

        testLog.reset();
        const unknown = configure(v2({ "@context": "http://example.com/context.json" }));
        expect(unknown.version, 'unknown context: no version').toBeUndefined();
        expect(testLog.error.contains(JSON.stringify(["Data has a @context property which contains no known IIIF context URI."])),
            'logged').toBe(true);
    });

    test('configure picks the first supported preferred format as tileFormat', function() {
        const options = configure(v2({ tileFormat: "gif", preferredFormats: ["xyz", "png", "jpg"] }));
        expect(options.tileFormat, 'first supported, over tileFormat').toBe("png");
        const source = new OpenSeadragon.IIIFTileSource(options);
        expect(String(source.getTileUrl(source.maxLevel, 0, 0)).endsWith("/default.png"), 'used in tile URLs').toBe(true);

        const none = create(v2({ preferredFormats: ["xyz"] }));
        expect(none.tileFormat, 'none supported: the default').toBe("jpg");
    });

    test('the constructor requires an id, a width and a height', function() {
        expect(() => new OpenSeadragon.IIIFTileSource({ width: 10, height: 10 }), 'no id')
            .toThrow('IIIF required parameters (width, height, or id) not provided.');
        expect(new OpenSeadragon.IIIFTileSource({ id: id, width: 10, height: 10 })._id, 'v3 id').toBe(id);
        expect(new OpenSeadragon.IIIFTileSource({ identifier: id, width: 10, height: 10 })._id, '1.0 identifier').toBe(id);
    });

    test('tile sizes from tile_width/tile_height (1.x)', function() {
        const both = create({ "@context": "http://iiif.io/api/image/1/context.json", "@id": id, width: 2000, height: 1000,
            tile_width: 512, tile_height: 256, profile: "http://library.stanford.edu/iiif/image-api/1.1/compliance.html#level1" });
        expect([both.getTileWidth(3), both.getTileHeight(3)], 'both given').toStrictEqual([512, 256]);
        const one = create({ "@context": "http://iiif.io/api/image/1/context.json", "@id": id, width: 2000, height: 1000,
            tile_height: 300, profile: "http://library.stanford.edu/iiif/image-api/1.1/compliance.html#level1" });
        expect([one.getTileWidth(3), one.getTileHeight(3)], 'one given: square').toStrictEqual([300, 300]);
    });

    test('tile sizes per scale factor (several tiles entries)', function() {
        const source = create(v2({
            width: 4000, height: 3000,
            tiles: [{ width: 256, scaleFactors: [1, 2] }, { width: 512, height: 384, scaleFactors: [4, 8] }]
        }));
        expect(source.scale_factors, 'all scale factors').toStrictEqual([1, 2, 4, 8]);
        expect(source.maxLevel, 'log2 of the largest').toBe(3);
        expect([source.getTileWidth(3), source.getTileHeight(3)], 'scale factor 1').toStrictEqual([256, 256]);
        expect([source.getTileWidth(2), source.getTileHeight(2)], 'scale factor 2').toStrictEqual([256, 256]);
        expect([source.getTileWidth(1), source.getTileHeight(1)], 'scale factor 4').toStrictEqual([512, 384]);
        expect([source.getTileWidth(0), source.getTileHeight(0)], 'scale factor 8').toStrictEqual([512, 384]);
    });

    test('without tiles, a tileable service gets the largest standard tile that fits', function() {
        const medium = create(v2({ width: 1000, height: 600 }));
        expect(medium.getTileWidth(medium.maxLevel), 'short side 600: 512').toBe(512);
        // log2(1000) ≈ 9.97 → 10.
        expect(medium.maxLevel, 'maxLevel from log2(1000)').toBe(10);
        const small = create(v2({ width: 200, height: 100 }));
        expect(small.getTileWidth(small.maxLevel), 'short side below 256: itself').toBe(100);
    });

    test('a level 0 service with only sizes is emulated as a legacy pyramid', function() {
        const source = create(v2({
            sizes: [{ width: 2000, height: 1000 }, { width: 1000, height: 500 }],
            profile: ["http://iiif.io/api/image/2/level0.json"]
        }));
        expect(source.emulateLegacyImagePyramid, 'emulated').toBe(true);
        expect([source.minLevel, source.maxLevel], 'one level per size').toStrictEqual([0, 1]);
        expect([source.getLevelScale(0), source.getLevelScale(1)], 'scales').toStrictEqual([0.5, 1]);
        expect(isNaN(source.getLevelScale(2)), 'no such level').toBe(true);
        expect([source.getNumTiles(1), source.getNumTiles(5)], 'one tile per level')
            .toStrictEqual([new OpenSeadragon.Point(1, 1), new OpenSeadragon.Point(0, 0)]);
        expect(source.getTileAtPoint(1, new OpenSeadragon.Point(0.9, 0.4)), 'always the one tile')
            .toStrictEqual(new OpenSeadragon.Point(0, 0));
        expect(source.getTileUrl(0, 0, 0), 'level URL').toBe(id + "/full/1000,/0/default.jpg");
        expect(source.getTileUrl(3, 0, 0), 'no such level').toBe(null);
        expect(source.getTileWidth(1), 'the whole image is one tile').toBe(2000);
    });

    test('a sizes list matching the levels drives tile counts and lookups', function() {
        const source = create(v2({
            tiles: [{ width: 512, scaleFactors: [1, 2, 4] }],
            sizes: [{ width: 500, height: 250 }, { width: 1000, height: 500 }]
        }));
        expect(source.levelSizes, 'the full size is added').toStrictEqual([
            { width: 500, height: 250 }, { width: 1000, height: 500 }, { width: 2000, height: 1000 }
        ]);
        expect([source.getNumTiles(0), source.getNumTiles(2)], 'tile counts')
            .toStrictEqual([new OpenSeadragon.Point(1, 1), new OpenSeadragon.Point(4, 2)]);
        expect(source.getTileAtPoint(2, new OpenSeadragon.Point(0.5, 0.25)), 'inside')
            .toStrictEqual(new OpenSeadragon.Point(1, 0));
        expect(source.getTileAtPoint(2, new OpenSeadragon.Point(1, 0.5)), 'bottom right corner: the last tile')
            .toStrictEqual(new OpenSeadragon.Point(3, 1));

        const mismatched = create(v2({
            tiles: [{ width: 512, scaleFactors: [1, 2, 4] }],
            sizes: [{ width: 600, height: 300 }, { width: 1000, height: 500 }]
        }));
        expect(mismatched.levelSizes, 'sizes that do not match the scale factors are ignored').toBeUndefined();
    });

    test('equals compares ids', function() {
        const a = create(v2({}));
        expect(a.equals(create(v2({ width: 10, height: 10 }))), 'same id').toBeTruthy();
        expect(a.equals(create(v2({ "@id": id + "2" }))), 'other id').toBeFalsy();
        expect(a.equals(null), 'none').toBeFalsy();
    });

    test('keeps the ES5 shape: TileSource methods are own, constructor hidden', function() {
        const IIIF = OpenSeadragon.IIIFTileSource;
        const own = Object.keys(IIIF.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'getTileWidth', 'getTileHeight', 'getLevelScale',
            'getNumTiles', 'getTileAtPoint', 'equals', '__testonly__', 'getTileBounds', 'downloadTileStart',
            'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(IIIF.prototype.constructor, 'constructor').toBe(IIIF);
        expect(create(v2({})) instanceof OpenSeadragon.TileSource, 'TileSource is mixed in, not inherited').toBe(false);

        testLog.reset();
        function Sub(this: any, options) {
            IIIF.apply(this, [options]);
        }
        OpenSeadragon.extend(Sub.prototype, IIIF.prototype);
        const source = new Sub(configure(v2({})));
        expect([source.ready, source._id], 'configured through apply').toStrictEqual([true, id]);
        const plain = create(v2({}));
        expect(source.getTileUrl(source.maxLevel, 0, 0), 'inherited getTileUrl')
            .toBe(plain.getTileUrl(plain.maxLevel, 0, 0));
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
