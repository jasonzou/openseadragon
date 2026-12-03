import { beforeEach, describe, expect, test } from "vitest";
/* global OpenSeadragon, testLog */
describe('ZoomifyTileSource', function() {

    beforeEach(function() {
        testLog.reset();
    });

    test('builds the pyramid by halving down to one tile', function() {
        const source = new OpenSeadragon.ZoomifyTileSource({
            width: 1000,
            height: 1000,
            tilesUrl: '/zoomify/'
        });

        expect(source.ready, 'ready without a request').toBe(true);
        expect(source.minLevel, 'levels start at zero').toBe(0);
        expect(source.maxLevel, '1000 -> 500 -> 250 is three levels').toBe(2);
        expect(source.getTileWidth(2), 'default tile size').toBe(256);
        expect(source.fileFormat, 'default format').toBe('jpg');
        expect(source.dimensions, 'full size').toStrictEqual(new OpenSeadragon.Point(1000, 1000));
    });

    test('keeps an explicit tile size and file format', function() {
        const source = new OpenSeadragon.ZoomifyTileSource({
            width: 1000,
            height: 600,
            tileSize: 512,
            fileFormat: 'png',
            tilesUrl: '/zoomify/'
        });

        expect(source.maxLevel, '1000x600 -> 500x300 fits in 512').toBe(1);
        expect(source.getTileWidth(1), 'tile size kept').toBe(512);
        expect(source.fileFormat, 'format kept').toBe('png');
        expect(source.getTileUrl(1, 1, 1), 'png tiles').toBe('/zoomify/TileGroup0/1-1-1.png');
    });

    test('numbers tiles across levels and groups them by 256', function() {
        // Levels (columns x rows): 1x1, 2x1, 4x2, 8x4, 16x8, 32x16; 171 tiles below level 5.
        const source = new OpenSeadragon.ZoomifyTileSource({
            width: 8192,
            height: 4096,
            tilesUrl: '/z/'
        });

        expect(source.maxLevel, 'six levels').toBe(5);
        expect(source.getTileUrl(0, 0, 0), 'first tile').toBe('/z/TileGroup0/0-0-0.jpg');
        expect(source.getTileUrl(2, 3, 1), 'tile 1 + 2 + 4 + 3 = 10').toBe('/z/TileGroup0/2-3-1.jpg');
        expect(source.getTileUrl(5, 20, 2), 'tile 255 is the last of group 0').toBe('/z/TileGroup0/5-20-2.jpg');
        expect(source.getTileUrl(5, 21, 2), 'tile 256 starts group 1').toBe('/z/TileGroup1/5-21-2.jpg');
        expect(source.getTileUrl(5, 31, 15), 'tile 682 is in group 2').toBe('/z/TileGroup2/5-31-15.jpg');
    });

    test('rounds odd sizes down when halving', function() {
        const source = new OpenSeadragon.ZoomifyTileSource({
            width: 1025,
            height: 257,
            tilesUrl: '/z/'
        });

        // 1025x257 (5x2 tiles) -> 512x128 (2x1) -> 256x64 (1x1)
        expect(source.maxLevel, 'three levels').toBe(2);
        expect(source.getTileUrl(2, 4, 1), '1 + 2 + 5 + 4 = 12').toBe('/z/TileGroup0/2-4-1.jpg');
    });

    test('supports, configure and equals', function() {
        const source = new OpenSeadragon.ZoomifyTileSource({ width: 512, height: 512, tilesUrl: '/a/' });
        const config = { type: 'zoomifytileservice', width: 512, height: 512, tilesUrl: '/a/' };

        expect(source.supports(config), 'zoomify type').toBeTruthy();
        expect(source.supports({ type: 'tiledmapservice' }), 'other type').toBeFalsy();
        expect(source.supports({}), 'no type').toBeFalsy();
        expect(source.configure(config, '/a/', null), 'configure returns the data').toBe(config);
        expect(source.equals(new OpenSeadragon.ZoomifyTileSource({ width: 256, height: 256, tilesUrl: '/a/' })),
            'same tiles URL').toBeTruthy();
        expect(source.equals(new OpenSeadragon.ZoomifyTileSource({ width: 512, height: 512, tilesUrl: '/b/' })),
            'other tiles URL').toBeFalsy();
        expect(source.equals(null), 'no source').toBeFalsy();
    });

    test('is chosen by determineType', function() {
        const source = new OpenSeadragon.TileSource({ width: 1, height: 1 });
        const type = OpenSeadragon.TileSource.determineType(source, { type: 'zoomifytileservice' });
        expect(type, 'the Zoomify class').toBe(OpenSeadragon.ZoomifyTileSource);
    });
});

describe('TileSourceSubclasses', function() {

    beforeEach(function() {
        testLog.reset();
    });

    // How plugins derive from a format: apply the constructor, copy the prototype with $.extend.
    const cases: Array<[string, () => unknown[], number, string]> = [
        ['TmsTileSource', () => [{ width: 512, height: 512, tilesUrl: '/t/' }], 0, '/t/0/0/1.png'],
        ['OsmTileSource', () => [{ tilesUrl: '/o/' }], 9, '/o/1/0/0.png'],
        ['ZoomifyTileSource', () => [{ width: 512, height: 512, tilesUrl: '/z/' }], 1, '/z/TileGroup0/1-0-0.jpg'],
        ['LegacyTileSource', () => [[{ url: 'a.jpg', width: 10, height: 10 }, { url: 'b.jpg', width: 20, height: 20 }]], 1, 'b.jpg'],
    ];

    test.each(cases)('%s keeps the ES5 shape', function(name, args, level, url) {
        const Base = OpenSeadragon[name];
        const own = Object.keys(Base.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'equals', 'getTileBounds', 'downloadTileStart',
            'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(Base.prototype.constructor, 'constructor').toBe(Base);

        function Sub(this: any, ...rest: unknown[]) {
            Base.apply(this, rest);
        }
        OpenSeadragon.extend(Sub.prototype, Base.prototype, {
            mine: () => 'mine'
        });
        const source = new Sub(...args());
        expect(source.ready, 'configured through apply').toBe(true);
        expect(source.getTileUrl(level, 0, 0), 'inherited getTileUrl').toBe(url);
        expect(source.mine(), 'own member').toBe('mine');
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);

        const instance = new Base(...args());
        expect(instance.supports({ type: 'nothing' }), 'supports returns a boolean').toBe(false);
        expect(instance instanceof OpenSeadragon.TileSource, 'a TileSource since the conversion').toBe(true);
    });
});
