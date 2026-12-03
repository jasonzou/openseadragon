import { Dom } from "../helpers/dom";
import { describe, expect, test } from "vitest";
/* global $, testLog */

describe('ImageTileSource', function() {

    test('supports', function() {
        expect(OpenSeadragon.ImageTileSource.prototype.supports({ type: 'image' }), 'should return true for type image').toBeTruthy();
        expect(OpenSeadragon.ImageTileSource.prototype.supports({ type: 'dzi' }), 'should return false for non-image type').toBeFalsy();
        expect(OpenSeadragon.ImageTileSource.prototype.supports({}), 'should return false for empty object').toBeFalsy();
    });

    test('configure', function() {
        var options = { url: 'test.jpg', buildPyramid: false };
        var result = OpenSeadragon.ImageTileSource.prototype.configure(options, 'http://test', null);
        expect(result, 'should return the options object').toBe(options);
    });

    test('equals', function() {
        var source1 = new OpenSeadragon.ImageTileSource({ url: 'test.jpg' });
        var source2 = new OpenSeadragon.ImageTileSource({ url: 'test.jpg' });
        var source3 = new OpenSeadragon.ImageTileSource({ url: 'other.jpg' });

        expect(source1.equals(source2), 'same url should be equal').toBeTruthy();
        expect(source1.equals(source3), 'different url should not be equal').toBeFalsy();
    });

    test('getTilePostData', function() {
        var source = new OpenSeadragon.ImageTileSource({ url: 'test.jpg' });
        var postData = source.getTilePostData(2, 3, 4);
        expect(postData.level, 'level should be set').toBe(2);
        expect(postData.x, 'x should be set').toBe(3);
        expect(postData.y, 'y should be set').toBe(4);
    });

    test('getContext2D deprecated', function() {
    var source = new OpenSeadragon.ImageTileSource({ url: 'test.jpg' });

    source._createContext2D = function() {
        return null;
    };

    var originalError = OpenSeadragon.console.error;
    var errorLogged = false;
    OpenSeadragon.console.error = function(msg, ...rest) {
        if (typeof msg === 'string' && msg.indexOf('deprecated') !== -1) {
            errorLogged = true;
        }
        originalError.call(this, msg, ...rest);
    };

    source.getContext2D(0, 0, 0);

    OpenSeadragon.console.error = originalError;

    expect(errorLogged, 'should log deprecation warning').toBeTruthy();
});

    test('downloadTileAbort', function() {
        var source = new OpenSeadragon.ImageTileSource({ url: 'test.jpg' });
        source.downloadTileAbort({} as OpenSeadragon.ImageJob);
        expect(true, 'downloadTileAbort should not throw').toBeTruthy();
    });

    test('getTileUrl for non-max level', function() {
        var source = new OpenSeadragon.ImageTileSource({
            url: '/test/data/A.png',
            buildPyramid: false
        });

        source.maxLevel = 1; // Set a fake max level

        var url = source.getTileUrl(0, 0, 0) as string;
        // Non-max levels get query params appended even with buildPyramid: false
        expect(url.indexOf('/test/data/A.png') === 0, 'non-max level URL starts with original url').toBeTruthy();
        expect(url.indexOf('?l=0') !== -1, 'non-max level URL includes level parameter').toBeTruthy();
    });

    test('builds a pyramid by default', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        var source = new OpenSeadragon.ImageTileSource({ url: '/test/data/A.png' });
        source.addHandler('ready', function() {
            expect.soft(source.levels.length > 1, 'should build lower levels').toBeTruthy();
            expect.soft(source.maxLevel, 'maxLevel should be the top level').toBe(source.levels.length - 1);
            done();
        });
        await finished;
    });

    test('buildPyramid: false keeps a single level', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        var source = new OpenSeadragon.ImageTileSource({ url: '/test/data/A.png', buildPyramid: false });
        source.addHandler('ready', function() {
            expect.soft(source.levels.length, 'should only have the full-size level').toBe(1);
            done();
        });
        await finished;
    });

    test('builds a pyramid when opened by the viewer', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        Dom.appendTo('<div id="imageTileSourceViewer"></div>', "#test-fixture");
        var viewer = OpenSeadragon({
            id: 'imageTileSourceViewer',
            prefixUrl: '/build/openseadragon/images/'
        });
        viewer.addHandler('open', function() {
            var source = viewer.world.getItemAt(0).source;
            expect.soft(source.levels.length > 1, 'should build lower levels').toBeTruthy();
            viewer.destroy();
            done();
        });
        // @ts-expect-error -- types/index.d.ts: TileSourceSpecifier lacks the { type: 'image', url } form
        viewer.open({ type: 'image', url: '/test/data/A.png' });
        await finished;
    });

    test('lower levels are downscaled from the level above', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        var source = new OpenSeadragon.ImageTileSource({ url: '/test/data/A.png' });
        source.addHandler('ready', function() {
            expect.soft(source.maxLevel >= 2, 'needs at least three levels').toBeTruthy();
            var level = source.maxLevel - 2;
            var sourceWidths = [];
            var createContext2D = source._createContext2D;
            source._createContext2D = function(data, w, h) {
                sourceWidths.push(data.width);
                return createContext2D.call(this, data, w, h);
            };

            var result = null;
            // a stand-in for the ImageJob the loader would pass
            source.downloadTileStart(<OpenSeadragon.ImageJob><unknown>{
                postData: source.getTilePostData(level, 0, 0),
                finish: function(data) {
                    result = data;
                },
                fail: function(message) {
                    expect.soft(false, message).toBeTruthy();
                }
            });

            expect.soft(sourceWidths, 'each level should be drawn from the level above it').toStrictEqual([
                source.levels[source.maxLevel].width,
                source.levels[source.maxLevel - 1].width
            ]);
            expect.soft(result.canvas.width, 'tile width').toBe(source.levels[level].width);
            expect.soft(result.canvas.height, 'tile height').toBe(source.levels[level].height);
            done();
        });
        await finished;
    });

    test('getTileUrl for max level returns original url', function() {
        var source = new OpenSeadragon.ImageTileSource({
            url: '/test/data/A.png',
            buildPyramid: false
        });

        source.maxLevel = 0;

        var url = source.getTileUrl(source.maxLevel, 0, 0);
        expect(url, 'max level should return original url').toBe('/test/data/A.png');
    });

});

describe('ImageTileSourceLoading', function() {

    function job(source, level, outcome) {
        // a stand-in for the ImageJob the loader would pass
        return <OpenSeadragon.ImageJob><unknown>{
            postData: source.getTilePostData(level, 0, 0),
            finish: (data, request, type) => outcome.push(['finish', data, type]),
            fail: message => outcome.push(['fail', message])
        };
    }

    test('a missing image raises open-failed and clears the image', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const source = new OpenSeadragon.ImageTileSource({ url: '/test/data/does-not-exist.png' });
        source.addHandler('open-failed', function(event) {
            expect.soft([event.message, event.source], 'message and source')
                .toStrictEqual(['Error loading image at /test/data/does-not-exist.png', '/test/data/does-not-exist.png']);
            expect.soft(source.image, 'no image').toBe(null);
            done();
        });
        await finished;
    });

    test('downloadTileStart gives the image itself at full size and fails outside the pyramid', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const source = new OpenSeadragon.ImageTileSource({ url: '/test/data/A.png', crossOriginPolicy: 'Anonymous' });
        source.addHandler('ready', function() {
            expect.soft(source.image.crossOrigin, 'crossOriginPolicy reaches the image').toBe('anonymous');
            expect.soft([source.width, source.height, source.tileOverlap, source.minLevel], 'configured from the image')
                .toStrictEqual([source.image.naturalWidth, source.image.naturalHeight, 0, 0]);
            const outcome = [];
            source.downloadTileStart(job(source, source.maxLevel, outcome));
            source.downloadTileStart(job(source, source.maxLevel + 1, outcome));
            expect.soft(outcome, 'image, then a failure').toStrictEqual([
                ['finish', source.image, 'image'],
                ['fail', 'Invalid level ' + (source.maxLevel + 1) + ' for plain image source. Did you forget to set buildPyramid=true?']
            ]);
            done();
        });
        await finished;
    });

    test('supports and equals', function() {
        const source = new OpenSeadragon.ImageTileSource({ url: 'a.jpg' });
        expect(source.supports({ type: 'image' }), 'image').toBe(true);
        expect(source.supports({ type: 'dzi' }), 'other type').toBe(false);
        expect(source.supports({}), 'no type').toBe(false);
    });

    test('is an ES5 constructor since the conversion: apply + $.extend subclasses work', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        testLog.reset();
        const Image = OpenSeadragon.ImageTileSource;
        const own = Object.keys(Image.prototype);
        for (const member of ['getTileUrl', 'configure', 'supports', 'getImageInfo', 'downloadTileStart',
            'getTileBounds', 'addHandler', 'raiseEvent']) {
            expect(own, member + ' is an own enumerable prototype member').toContain(member);
        }
        expect(own, 'constructor is not enumerable').not.toContain('constructor');
        expect(new Image({ url: 'a.png' }) instanceof OpenSeadragon.TileSource, 'still a TileSource').toBe(true);

        function Sub(this: any, options) {
            (Image as unknown as (options: object) => void).apply(this, [options]);
        }
        OpenSeadragon.extend(Sub.prototype, Image.prototype);
        const sub = new Sub({ url: '/test/data/A.png', buildPyramid: false });
        sub.addHandler('ready', function() {
            expect.soft([sub.levels.length, sub.getTileUrl(0, 0, 0)], 'loaded through apply').toStrictEqual([1, '/test/data/A.png']);
            done();
        });
        await finished;
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
