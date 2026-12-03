import { describe, expect, test } from "vitest";
/* global OpenSeadragon */
describe('TmsTileSource', function() {

    test('object constructor pads dimensions and uses 256-pixel tiles', function() {
        const source = new OpenSeadragon.TmsTileSource({
            width: 257,
            height: 513,
            tileSize: 128,
            tileOverlap: 3,
            tilesUrl: '/tms/'
        });

        expect(source.width, 'width rounds up to a multiple of 256').toBe(512);
        expect(source.height, 'height rounds up to a multiple of 256').toBe(768);
        expect(source.maxLevel, 'three tiles on the long side require two levels').toBe(1);
        expect(source.minLevel, 'minimum level defaults to zero').toBe(0);
        expect(source.getTileWidth(1), 'TMS forces 256-pixel tile width').toBe(256);
        expect(source.getTileHeight(1), 'TMS forces 256-pixel tile height').toBe(256);
        expect(source.tileOverlap, 'tile overlap is preserved').toBe(3);
        expect(source.tilesUrl, 'URL prefix is preserved').toBe('/tms/');
    });

    test('positional constructor uses the same normalization', function() {
        const source = new OpenSeadragon.TmsTileSource(800, 300, 512, 2, '/positional/');

        expect(source.width, 'width is padded').toBe(1024);
        expect(source.height, 'height is padded').toBe(512);
        expect(source.maxLevel, 'four tiles across produce levels zero and one').toBe(1);
        expect(source.getTileWidth(1), 'provided tile size is overridden').toBe(256);
        expect(source.tileOverlap, 'positional overlap is preserved').toBe(2);
        expect(source.tilesUrl, 'positional URL is preserved').toBe('/positional/');
    });

    test('supports exact TMS type and configure returns the input', function() {
        const source = new OpenSeadragon.TmsTileSource({
            width: 512,
            height: 512,
            tilesUrl: '/tms/'
        });
        const config = { type: 'tiledmapservice', width: 512, height: 512 };

        expect(source.supports(config, '/tiles.json'), 'TMS type is accepted').toBe(true);
        expect(source.supports({ type: 'openstreetmaps' }), 'OSM type is rejected').toBeFalsy();
        expect(source.supports({ type: 'TiledMapService' }), 'type is case sensitive').toBeFalsy();
        expect(source.supports({}), 'missing type is rejected').toBeFalsy();
        expect(source.configure(config, '/tiles.json', 'a=1'), 'configure returns the same object without translating it').toBe(config);
    });

    test('tile URLs reverse Y at the highest level', function() {
        const source = new OpenSeadragon.TmsTileSource({
            width: 257,
            height: 513,
            tilesUrl: '/tms/'
        });
        const tiles = source.getNumTiles(1);

        expect(tiles.x, 'padded 512-pixel width gives two columns').toBe(2);
        expect(tiles.y, 'padded 768-pixel height gives three rows').toBe(3);
        expect(source.getTileUrl(1, 1, 0), 'top row maps to bottom-origin row two').toBe('/tms/1/1/2.png');
        expect(source.getTileUrl(1, 1, 1), 'middle row stays row one').toBe('/tms/1/1/1.png');
        expect(source.getTileUrl(1, 0, 2), 'bottom row maps to bottom-origin row zero').toBe('/tms/1/0/0.png');
    });

    test('tile URLs recalculate the Y flip at lower levels', function() {
        const source = new OpenSeadragon.TmsTileSource({
            width: 257,
            height: 513,
            tilesUrl: '/tms/'
        });
        const tiles = source.getNumTiles(0);

        expect(tiles.x, 'half-scale padded width needs one column').toBe(1);
        expect(tiles.y, 'half-scale padded height still needs two rows').toBe(2);
        expect(source.getTileUrl(0, 0, 0), 'top row flips using the lower-level row count').toBe('/tms/0/0/1.png');
        expect(source.getTileUrl(0, 0, 1), 'bottom row flips to zero at the lower level').toBe('/tms/0/0/0.png');
    });

    test('equals compares tile URL prefixes', function() {
        const first = new OpenSeadragon.TmsTileSource({ width: 512, height: 512, tilesUrl: '/a/' });
        const sameUrl = new OpenSeadragon.TmsTileSource({ width: 1024, height: 512, tilesUrl: '/a/' });
        const otherUrl = new OpenSeadragon.TmsTileSource({ width: 512, height: 512, tilesUrl: '/b/' });

        expect(first.equals(sameUrl), 'sources with the same URL compare equal').toBeTruthy();
        expect(first.equals(otherUrl), 'different URLs compare unequal').toBeFalsy();
        expect(first.equals(null), 'null is not equal').toBeFalsy();
    });
});
