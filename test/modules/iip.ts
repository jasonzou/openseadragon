import { afterEach, beforeEach, describe, expect, test } from "vitest";
describe('IIP', function() {

    const metadata = `Max-size:8272 1712\r\nTile-size:256 256\r\nResolution-number:7\r\nResolutions:129 26,258 53,517 107,1034 214,2068 428,4136 856,8272 1712\r\n`;

    let source;

    beforeEach(function() {
        // Fresh, fully-initialized instance for every test so no test
        // depends on another test having run (works with test filtering)
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        source = new OpenSeadragon.IIPTileSource();
        source.iipsrv = "http://localhost/fcgi-bin/iipsrv.fcgi";
        source.image = "test.tif";
        source.parseIIP(metadata);
    });

    test('IIPTileSource metadata URL', function() {
        const url = source.iipsrv + '?FIF=' + source.image + '&obj=IIP,1.0&obj=Max-size&obj=Tile-size&obj=Resolution-number&obj=Resolutions';
        expect(source.getMetadataUrl(), "Info URL").toBe(url);
    });

    test('IIPTileSource metadata parsing', function() {

        // Re-parse here since this test is specifically about parsing
        source.parseIIP( metadata );

        // Check dimensions
        expect(source.width, "Width exists").toBeTruthy();
        expect(source.width, "Parsing width").toBe(8272);
        expect(source.height, "Parsing height").toBe(1712);

        // Check tile size
        expect(source._tileWidth, "Tile width provided").toBeTruthy();
        expect(source._tileWidth, "Parsing tile width").toBe(256);

        // Check resolution levels
        expect(source.levelSizes, "Resolution levels exist").toBeTruthy();
        expect(typeof source.levelSizes, "Resolution sizes array").toBe("object");
        expect(source.levelSizes.length, "Number of resolution sizes").toBe(7);
        expect(source.maxLevel, "Max levels equals number of resolution sizes").toBe(source.levelSizes.length-1);

    });

    test('IIPTileSource tile URLs', function() {

        // Basic tile URLs
        expect(source.getTileUrl(0,0,0)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&JTL=0,0`);
        expect(source.getTileUrl(1,1,0)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&JTL=1,1`);
        expect(source.getTileUrl(4,1,1)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&JTL=4,10`);

        // Test format change
        source.format = "webp";
        expect(source.getTileUrl(0,0,0)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&WTL=0,0`);

        // Test example transforms
        source.transform = { invert: true };
        expect(source.getTileUrl(0,0,0)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&INV&WTL=0,0`);

        source.transform = { contrast: 1.5 };
        expect(source.getTileUrl(0,0,0)).toBe(`http://localhost/fcgi-bin/iipsrv.fcgi?FIF=test.tif&CNT=1.5&WTL=0,0`);

    });

    test('IIPTileSource supports', function() {
        expect(OpenSeadragon.IIPTileSource.prototype.supports({
                iipsrv: "http://localhost/fcgi-bin/iipsrv.fcgi",
                image: "test.tif"
            }), 'should return true for valid IIP data').toBeTruthy();

        expect(OpenSeadragon.IIPTileSource.prototype.supports({
                type: "dzi"
            }), 'should return false for non-IIP data').toBeFalsy();

        expect(OpenSeadragon.IIPTileSource.prototype.supports(null), 'should return false for null').toBeFalsy();

        expect(OpenSeadragon.IIPTileSource.prototype.supports({}), 'should return false for empty object').toBeFalsy();

        expect(OpenSeadragon.IIPTileSource.prototype.supports({ iipsrv: "http://test" }), 'should return false without image').toBeFalsy();

        expect(OpenSeadragon.IIPTileSource.prototype.supports({ image: "test.tif" }), 'should return false without iipsrv').toBeFalsy();
    });

    test('IIPTileSource parseIIP errors', function() {
        // No Max-size
        expect(function() {
            source.parseIIP("Tile-size:256 256\r\nResolution-number:1\r\nResolutions:256 256\r\n");
        }, 'should throw when no Max-size').toThrow(/No Max-size returned/);

        // No Tile-size
        expect(function() {
            source.parseIIP("Max-size:256 256\r\nResolution-number:1\r\nResolutions:256 256\r\n");
        }, 'should throw when no Tile-size').toThrow(/No Tile-size returned/);
    });

    test('IIPTileSource configure', function() {
        var options = { iipsrv: "http://test", image: "test.tif" };
        var result = OpenSeadragon.IIPTileSource.prototype.configure(options, "http://url", null);
        expect(result, 'should return the options object').toBe(options);
    });

    test('IIPTileSource getNumTiles', function() {
        // levelSizes is initialized in beforeEach; no dependency on other tests

        // Level 0: 129x26 image, 256x256 tiles = 1x1 tiles
        var tiles0 = source.getNumTiles(0);
        expect(tiles0.x, 'level 0 x tiles').toBe(1);
        expect(tiles0.y, 'level 0 y tiles').toBe(1);

        // Level 6 (max): 8272x1712 image, 256x256 tiles = 33x7 tiles
        var tiles6 = source.getNumTiles(6);
        expect(tiles6.x, 'level 6 x tiles').toBe(33);
        expect(tiles6.y, 'level 6 y tiles').toBe(7);
    });

    test('IIPTileSource getTileUrl with all transforms', function() {
        source.format = "jpg";
        source.transform = {
            stack: "0,1,2",
            contrast: 1.5,
            gamma: 0.8,
            invert: true,
            color: "1,2,3",
            twist: 45,
            convolution: "sharpen",
            quality: 90,
            colormap: "hot",
            minmax: "0,255",
            hillshade: "azimuth=315,elevation=45"
        };

        var url = source.getTileUrl(0, 0, 0);

        expect(url.includes('SDS=0,1,2'), 'includes stack transform').toBeTruthy();
        expect(url.includes('CNT=1.5'), 'includes contrast transform').toBeTruthy();
        expect(url.includes('GAM=0.8'), 'includes gamma transform').toBeTruthy();
        expect(url.includes('INV'), 'includes invert transform').toBeTruthy();
        expect(url.includes('COL=1,2,3'), 'includes color transform').toBeTruthy();
        expect(url.includes('CTW=45'), 'includes twist transform').toBeTruthy();
        expect(url.includes('CNV=sharpen'), 'includes convolution transform').toBeTruthy();
        expect(url.includes('QLT=90'), 'includes quality transform').toBeTruthy();
        expect(url.includes('CMP=hot'), 'includes colormap transform').toBeTruthy();
        expect(url.includes('MINMAX=0,255'), 'includes minmax transform').toBeTruthy();
        expect(url.includes('SHD=azimuth=315,elevation=45'), 'includes hillshade transform').toBeTruthy();
        expect(url.includes('JTL=0,0'), 'includes tile coordinates').toBeTruthy();
    });

    test('IIPTileSource getTileUrl with png format', function() {
        source.format = "png";
        source.transform = null;
        var url = source.getTileUrl(0, 0, 0);
        expect(url.includes('PTL=0,0'), 'png format should use PTL').toBeTruthy();
    });

    test('IIPTileSource getTileUrl with avif format', function() {
        source.format = "avif";
        source.transform = null;
        var url = source.getTileUrl(0, 0, 0);
        expect(url.includes('ATL=0,0'), 'avif format should use ATL').toBeTruthy();
    });

});

describe('IIPMetadataRequest', function() {

    const metadata = `Max-size:1000 500\r\nTile-size:256 256\r\nResolution-number:3\r\nResolutions:250 125,500 250,1000 500\r\n`;
    const original = OpenSeadragon.makeAjaxRequest;
    let requests;

    beforeEach(function() {
        testLog.reset();
        requests = [];
        // Keeps the request; the test answers it.
        OpenSeadragon.makeAjaxRequest = function(options) {
            requests.push(options);
            return null;
        };
    });

    afterEach(function() {
        OpenSeadragon.makeAjaxRequest = original;
    });

    function create(extra = {}) {
        return new OpenSeadragon.IIPTileSource({ iipsrv: "/iipsrv", image: "a.tif", ...extra });
    }

    test('the constructor requests the metadata with the configured credentials and headers', function() {
        const source = create({ ajaxWithCredentials: true, ajaxHeaders: { "X-A": "1" } });
        expect(requests.length, 'one request').toBe(1);
        const request = requests[0];
        expect(request.url, 'metadata URL').toBe(source.getMetadataUrl());
        expect([request.withCredentials, request.headers, request.postData], 'request options')
            .toStrictEqual([true, { "X-A": "1" }, undefined]);
        expect([source.ready, source.aspectRatio, source.maxLevel, source.dimensions.x], 'placeholders until answered')
            .toStrictEqual([false, 1, 0, 10]);
    });

    test('a metadata answer configures the source and raises ready', function() {
        const source = create();
        const events = [];
        source.addHandler('ready', event => events.push(event.tileSource === source));
        requests[0].success({ responseText: metadata });
        expect(events, 'ready raised with the source').toStrictEqual([true]);
        expect([source.ready, source.width, source.height, source.maxLevel], 'configured')
            .toStrictEqual([true, 1000, 500, 2]);
        expect(source.getNumTiles(2), 'tiles at full size').toStrictEqual(new OpenSeadragon.Point(4, 2));
    });

    test('an unparsable answer raises open-failed', function() {
        const source = create();
        const failures = [];
        source.addHandler('open-failed', event => failures.push([event.message, event.source]));
        requests[0].success({ responseText: "nonsense" });
        expect(failures, 'parse error').toStrictEqual([
            ["IIPTileSource: Error parsing IIP metadata: No Max-size returned", requests[0].url]
        ]);
        expect(source.ready, 'not ready').toBe(false);
    });

    test('a failed request raises open-failed with the status', function() {
        const source = create();
        const failures = [];
        source.addHandler('open-failed', event => failures.push([event.message, event.source, event.status]));
        requests[0].error({ status: 404 });
        expect(failures, 'request error').toStrictEqual([
            ["IIPTileSource: Unable to get IIP metadata from " + requests[0].url, requests[0].url, 404]
        ]);
        expect(testLog.error.some(entry => entry.includes("Unable to get IIP metadata")), 'logged').toBe(true);
    });

    test('without iipsrv and image nothing is requested', function() {
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        const source = new OpenSeadragon.IIPTileSource();
        expect(requests.length, 'no request').toBe(0);
        expect(source.ready, 'not configured').toBeUndefined();
    });

    test('keeps the mixin shape: TileSource and EventSource methods are own, no TileSource constructor', function() {
        const IIP = OpenSeadragon.IIPTileSource;
        const own = Object.keys(IIP.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'parseIIP', 'getImageInfo', 'getTileBounds',
            'downloadTileStart', 'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(IIP.prototype.constructor, 'constructor').toBe(IIP);
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        expect(new IIP() instanceof OpenSeadragon.TileSource, 'mixed in, not inherited').toBe(false);

        function Sub(this: any, options) {
            IIP.apply(this, [options]);
        }
        OpenSeadragon.extend(Sub.prototype, IIP.prototype);
        const source = new Sub({ iipsrv: "/iipsrv", image: "b.tif" });
        requests[0].success({ responseText: metadata });
        expect([source.ready, source.width], 'configured through apply').toStrictEqual([true, 1000]);
        expect(source.getTileUrl(2, 1, 1), 'inherited getTileUrl').toBe("/iipsrv?FIF=b.tif&JTL=2,5");
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
