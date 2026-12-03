import { beforeEach, describe, expect, test } from "vitest";
/* global testLog */

describe('DziTileSource', function() {

    beforeEach(function() {
        testLog.reset();
    });

    function testImplicitTilesUrl(dziUrl, expected, msg) {
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        const source = new OpenSeadragon.DziTileSource();
        const options = source.configure({
            Image: {Size: {Width:0, Height: 0}}
        }, dziUrl);
        expect.soft(options.tilesUrl, msg).toBe(expected);
    }

    test('test implicit tilesUrl guessed from dzi url', function() {
        testImplicitTilesUrl(
            '/path/my.dzi', '/path/my_files/',
            'dzi extension should be stripped');
        testImplicitTilesUrl(
            '/path/my', '/path/my_files/',
            'no extension should still produce _files path');
        testImplicitTilesUrl(
            '/my/', '/my_files/',
            'no extension with trailing slash should preserve slash');
        testImplicitTilesUrl(
            'my.xml', 'my_files/',
            'relative link should stay the same');
        testImplicitTilesUrl(
            '/p/foo.dzi?a=1&b=2', '/p/foo_files/',
            'querystring in dzi url should be ignored after slashes');
        testImplicitTilesUrl(
            '/iiipsrv?DeepZoom=/path/my.dzi', '/iiipsrv?DeepZoom=/path/my_files/',
                'querystring in dzi url should not be ignored before slashes');
        testImplicitTilesUrl(
            '/fcg-bin/iipsrv.fcgi?Deepzoom=123test.tif.dzi', '/fcg-bin/iipsrv.fcgi?Deepzoom=123test.tif_files/',
                'filename in querystring does not have to contain slash');
    });


    const NS = "http://schemas.microsoft.com/deepzoom/2008";

    function xml(text: string): Document {
        return new DOMParser().parseFromString(text, "text/xml");
    }

    function blank() {
        // @ts-expect-error -- types/index.d.ts: tile source options are optional
        return new OpenSeadragon.DziTileSource();
    }

    test('supports the 2008 and 2009 namespaces, as objects and XML', function() {
        const source = blank();
        expect(source.supports({ Image: { xmlns: NS } }), '2008 object').toBe(true);
        expect(source.supports({ Image: { xmlns: "HTTP://SCHEMAS.MICROSOFT.COM/DEEPZOOM/2009" } }), '2009, any case').toBe(true);
        expect(source.supports({ Image: { xmlns: "http://example.com/other" } }), 'other namespace').toBe(false);
        expect(source.supports({ Image: {} }), 'no namespace').toBe(false);
        expect(source.supports({}), 'no Image').toBe(false);
        expect(source.supports(xml('<Image xmlns="' + NS + '"/>')), '2008 XML').toBe(true);
        expect(source.supports(xml('<Collection xmlns="' + NS + '"/>')), 'a collection').toBe(false);
        expect(source.supports(xml('<Image/>')), 'XML without namespace').toBe(false);
    });

    test('configure reads an XML descriptor with display rects', function() {
        const doc = xml('<Image TileSize="256" Overlap="1" Format="png" xmlns="' + NS + '">' +
            '<Size Width="1000" Height="500"/>' +
            '<DisplayRects><DisplayRect MinLevel="1" MaxLevel="9"><Rect X="10" Y="20" Width="500" Height="250"/></DisplayRect></DisplayRects>' +
            '</Image>');
        const options = blank().configure(doc, '/d/x.dzi');
        expect([options.width, options.height, options.tileSize, options.tileOverlap, options.fileFormat],
            'sizes and format').toStrictEqual([1000, 500, 256, 1, 'png']);
        expect([options.tilesUrl, options.queryParams, options.minLevel, options.maxLevel], 'derived')
            .toStrictEqual(['/d/x_files/', '', null, null]);
        expect(options.displayRects.length, 'one rect').toBe(1);
        const rect = options.displayRects[0];
        expect(rect instanceof OpenSeadragon.DisplayRect, 'a DisplayRect').toBe(true);
        expect([rect.x, rect.y, rect.width, rect.height, rect.minLevel, rect.maxLevel], 'rect values')
            .toStrictEqual([10, 20, 500, 250, 1, 9]);
        expect(options.Image.xmlns, 'the parsed descriptor is kept').toBe(NS);
    });

    test('configure reports collections, error documents and unsupported formats', function() {
        const source = blank();
        expect(() => source.configure(xml('<Collection xmlns="' + NS + '"/>')), 'collection')
            .toThrow(OpenSeadragon.getString("Errors.Dzc"));
        expect(() => source.configure(xml('<Error><Message>Not here</Message></Error>')), 'error document')
            .toThrow('Not here');
        expect(() => source.configure(xml('<Something/>')), 'unknown root')
            .toThrow(OpenSeadragon.getString("Errors.Dzi"));
        expect(() => source.configure(xml('<Image TileSize="256" Overlap="0" Format="xyz" xmlns="' + NS + '"><Size Width="1" Height="1"/></Image>')),
            'unsupported format').toThrow(OpenSeadragon.getString("Errors.ImageFormat", "XYZ"));
        expect(() => source.configure(xml('<Image TileSize="256" Overlap="0" Format="jpg" xmlns="' + NS + '"/>')),
            'no Size element').toThrow(TypeError);
        expect(() => source.configure(null), 'no document').toThrow(OpenSeadragon.getString("Errors.Xml"));
    });

    test('configure reads a JSON descriptor and keeps its Url', function() {
        const options = blank().configure({
            Image: {
                xmlns: NS, Url: '/t/', Format: 'jpg', Overlap: '1', TileSize: '254',
                Size: { Width: '1000', Height: '800' }
            }
        }, '/elsewhere/x.dzi');
        expect([options.width, options.height, options.tileSize, options.tileOverlap], 'numbers parsed')
            .toStrictEqual([1000, 800, 254, 1]);
        expect([options.tilesUrl, options.queryParams, options.displayRects], 'Url wins over the descriptor URL')
            .toStrictEqual(['/t/', undefined, []]);
    });

    test('query parameters of the descriptor URL are appended to tile URLs', function() {
        const options = blank().configure({
            Image: { xmlns: NS, Format: 'jpg', Overlap: '0', TileSize: '256', Size: { Width: '512', Height: '512' } }
        }, '/p/foo.dzi?token=abc');
        expect(options.tilesUrl, 'tiles URL').toBe('/p/foo_files/');
        // (A match array before the TypeScript conversion; tile URLs joined it to the same string.)
        expect(options.queryParams, 'the query string').toBe('?token=abc');
        const source = new OpenSeadragon.DziTileSource(options);
        expect(source.getTileUrl(9, 1, 0), 'query appended').toBe('/p/foo_files/9/1_0.jpg?token=abc');
    });

    test('positional constructor', function() {
        const rect = new OpenSeadragon.DisplayRect(0, 0, 100, 100, 0, 5);
        const source = new OpenSeadragon.DziTileSource(1000, 500, 256, 1, '/t/', 'png', [rect], 0, 9);
        expect([source.ready, source.dimensions.x, source.dimensions.y, source.getTileWidth(0), source.tileOverlap],
            'configured').toStrictEqual([true, 1000, 500, 256, 1]);
        expect([source.tilesUrl, source.fileFormat, source.queryParams, source.maxLevel], 'fields')
            .toStrictEqual(['/t/', 'png', '', 9]);
        expect(source.displayRects[0], 'the rect itself').toBe(rect);
        expect(source.getTileUrl(3, 2, 1), 'tile URL').toBe('/t/3/2_1.png');
    });

    test('tileExists honours display rects and level limits', function() {
        // Full size at level 10; the rect covers tile columns 0-1 and row 0 there.
        const source = new OpenSeadragon.DziTileSource({
            width: 1000, height: 500, tileSize: 256, tileOverlap: 0, tilesUrl: '/t/', fileFormat: 'jpg',
            displayRects: [new OpenSeadragon.DisplayRect(0, 0, 500, 250, 1, 10)]
        });
        expect(source.maxLevel, 'levels').toBe(10);
        expect([source.tileExists(10, 0, 0), source.tileExists(10, 1, 0)], 'inside the rect').toStrictEqual([true, true]);
        expect([source.tileExists(10, 2, 0), source.tileExists(10, 0, 1)], 'outside the rect').toStrictEqual([false, false]);
        expect(source.tileExists(9, 0, 0), 'half size, inside').toBe(true);
        expect(source.tileExists(0, 5, 5), 'a level no rect covers: everything exists').toBe(true);

        const limited = new OpenSeadragon.DziTileSource({
            width: 1000, height: 500, tileSize: 256, tileOverlap: 0, tilesUrl: '/t/', fileFormat: 'jpg',
            minLevel: 2, maxLevel: 8
        });
        expect([limited.tileExists(1, 0, 0), limited.tileExists(2, 0, 0), limited.tileExists(8, 0, 0), limited.tileExists(9, 0, 0)],
            'outside minLevel..maxLevel').toStrictEqual([false, true, true, false]);
    });

    test('equals compares tiles URLs', function() {
        const a = new OpenSeadragon.DziTileSource(10, 10, 256, 0, '/a/', 'jpg', []);
        expect(a.equals(new OpenSeadragon.DziTileSource(20, 20, 256, 0, '/a/', 'png', [])), 'same').toBeTruthy();
        expect(a.equals(new OpenSeadragon.DziTileSource(10, 10, 256, 0, '/b/', 'jpg', [])), 'different').toBeFalsy();
        expect(a.equals(null), 'none').toBe(false);
    });

    test('keeps the ES5 shape subclasses and plugins rely on', function() {
        const Dzi = OpenSeadragon.DziTileSource;
        const own = Object.keys(Dzi.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'tileExists', 'equals', 'getTileBounds',
            'downloadTileStart', 'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(Dzi.prototype.constructor, 'constructor').toBe(Dzi);

        function Sub(this: any, ...args: unknown[]) {
            (Dzi as unknown as (...a: unknown[]) => void).apply(this, args);
        }
        OpenSeadragon.extend(Sub.prototype, Dzi.prototype, {
            getTileUrl: function(this: any, level: number, x: number, y: number) {
                return Dzi.prototype.getTileUrl.call(this, level, x, y) + '#mine';
            }
        });
        const source = new Sub(1000, 500, 256, 0, '/s/', 'jpg', []);
        expect([source.ready, source.tilesUrl], 'configured through apply').toStrictEqual([true, '/s/']);
        expect(source.getTileUrl(1, 0, 0), 'own override calling the base').toBe('/s/1/0_0.jpg#mine');
        expect(source.tileExists(10, 0, 0), 'inherited tileExists').toBe(true);
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
