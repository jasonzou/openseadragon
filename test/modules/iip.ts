import { beforeEach, describe, expect, test } from "vitest";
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
