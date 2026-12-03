import { describe, expect, test } from "vitest";
/* global OpenSeadragon */
describe('OsmTileSource', function() {

    test('default constructor creates the standard OSM pyramid', function() {
        const source = new OpenSeadragon.OsmTileSource({});

        expect(source.width, 'default width is 2^18 tiles of 256 pixels').toBe(67108864);
        expect(source.height, 'default height matches width').toBe(67108864);
        expect(source.getTileWidth(8), 'default tile width is 256').toBe(256);
        expect(source.getTileHeight(8), 'default tile height is 256').toBe(256);
        expect(source.tileOverlap, 'default tiles do not overlap').toBe(0);
        expect(source.minLevel, 'OSM zoom zero is Deep Zoom level eight').toBe(8);
        expect(source.maxLevel, '2^26-pixel image ends at Deep Zoom level 26').toBe(26);
        expect(source.tilesUrl, 'default tile URL uses the standard OSM service').toBe('http://tile.openstreetmap.org/');
        const tiles = source.getNumTiles(8);
        expect(tiles.x, 'lowest supported level has one tile column').toBe(1);
        expect(tiles.y, 'lowest supported level has one tile row').toBe(1);
    });

    test('object options preserve custom tiles and dimensions', function() {
        const source = new OpenSeadragon.OsmTileSource({
            width: 1024,
            height: 512,
            tileSize: 128,
            tileOverlap: 3,
            minLevel: 4,
            tilesUrl: '/custom/'
        });

        expect(source.width, 'custom width is preserved').toBe(1024);
        expect(source.height, 'custom height is preserved').toBe(512);
        expect(source.getTileWidth(10), 'custom tile width is preserved').toBe(128);
        expect(source.getTileHeight(10), 'custom tile height is preserved').toBe(128);
        expect(source.tileOverlap, 'custom overlap is preserved').toBe(3);
        expect(source.minLevel, 'OSM overrides a custom minimum level').toBe(8);
        expect(source.maxLevel, '1024-pixel image has max Deep Zoom level ten').toBe(10);
        expect(source.tilesUrl, 'custom URL is preserved').toBe('/custom/');
        const low = source.getNumTiles(8);
        const high = source.getNumTiles(10);
        expect(low.x, 'level eight has two 128-pixel columns').toBe(2);
        expect(low.y, 'level eight has one 128-pixel row').toBe(1);
        expect(high.x, 'full resolution has eight columns').toBe(8);
        expect(high.y, 'full resolution has four rows').toBe(4);
    });

    test('positional constructor preserves arguments', function() {
        const source = new OpenSeadragon.OsmTileSource(1024, 512, 512, 5, '/positional/');

        expect(source.width, 'positional width is preserved').toBe(1024);
        expect(source.height, 'positional height is preserved').toBe(512);
        expect(source.getTileWidth(10), 'positional tile size is preserved').toBe(512);
        expect(source.tileOverlap, 'positional overlap is preserved').toBe(5);
        expect(source.tilesUrl, 'positional URL is preserved').toBe('/positional/');
        expect(source.minLevel, 'minimum level is eight').toBe(8);
        expect(source.maxLevel, 'maximum level follows supplied dimensions').toBe(10);
    });

    test('missing one dimension selects both default dimensions', function() {
        const source = new OpenSeadragon.OsmTileSource({
            width: 1024,
            tilesUrl: '/partial/'
        });

        expect(source.width, 'partial width falls back to default').toBe(67108864);
        expect(source.height, 'missing height falls back to default').toBe(67108864);
        expect(source.maxLevel, 'default image produces full zoom range').toBe(26);
        expect(source.tilesUrl, 'explicit URL survives fallback').toBe('/partial/');
    });

    test('supports exact OSM type and configure returns the input', function() {
        const source = new OpenSeadragon.OsmTileSource({ width: 1024, height: 512 });
        const config = { type: 'openstreetmaps', width: 1024, height: 512 };

        expect(source.supports(config, '/map.json'), 'OSM type is accepted').toBe(true);
        expect(source.supports({ type: 'tiledmapservice' }), 'TMS type is rejected').toBeFalsy();
        expect(source.supports({ type: 'OpenStreetMaps' }), 'type is case sensitive').toBeFalsy();
        expect(source.supports({}), 'missing type is rejected').toBeFalsy();
        expect(source.configure(config, '/map.json', 'a=1'), 'configure returns the identical input object').toBe(config);
    });

    test('tile URLs subtract eight levels without reversing Y', function() {
        const source = new OpenSeadragon.OsmTileSource({
            width: 1024,
            height: 512,
            tileSize: 256,
            tilesUrl: '/osm/'
        });
        const low = source.getNumTiles(9);
        const high = source.getNumTiles(10);

        expect(low.x, 'level nine has two tile columns').toBe(2);
        expect(low.y, 'level nine has one tile row').toBe(1);
        expect(high.x, 'level ten has four tile columns').toBe(4);
        expect(high.y, 'level ten has two tile rows').toBe(2);
        expect(source.getTileUrl(8, 0, 0), 'Deep Zoom level eight maps to OSM zoom zero').toBe('/osm/0/0/0.png');
        expect(source.getTileUrl(9, 1, 0), 'Deep Zoom level nine maps to OSM zoom one').toBe('/osm/1/1/0.png');
        expect(source.getTileUrl(10, 3, 0), 'highest-level top row retains Y zero').toBe('/osm/2/3/0.png');
        expect(source.getTileUrl(10, 3, 1), 'highest-level bottom row retains Y one').toBe('/osm/2/3/1.png');
    });

    test('equals compares tile URL prefixes', function() {
        const first = new OpenSeadragon.OsmTileSource({ width: 1024, height: 512, tilesUrl: '/a/' });
        const sameUrl = new OpenSeadragon.OsmTileSource({ width: 2048, height: 2048, tilesUrl: '/a/' });
        const otherUrl = new OpenSeadragon.OsmTileSource({ width: 1024, height: 512, tilesUrl: '/b/' });

        expect(first.equals(sameUrl), 'identical URLs compare equal despite dimensions').toBeTruthy();
        expect(first.equals(otherUrl), 'different URLs compare unequal').toBeFalsy();
        expect(first.equals(null), 'null is not equal').toBeFalsy();
    });
});
