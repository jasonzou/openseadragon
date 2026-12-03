import { beforeEach, describe, expect, test } from "vitest";
/* global OpenSeadragon, testLog */

// Focused unit tests for src/tile.ts: Tile had no test module of its own,
// only the coverage coming from TiledImage and TileCache (the tests-first PR
// of T4.1, myviewer.md §5 phase 4). These tests pin the constructor contract,
// the cache-key machinery (the part the conversion must not change) and the
// pure geometry helpers, plus the prototype shape a plugin's `$.extend`
// subclass relies on.

describe('Tile', function() {
    beforeEach(function () {
        testLog.reset();
    });

    const RECT = new OpenSeadragon.Rect(0.25, 0.5, 0.125, 0.25);

    function makeTile(overrides = {}) {
        const options = Object.assign({
            level: 2,
            x: 1,
            y: 3,
            bounds: new OpenSeadragon.Rect(0.25, 0.5, 0.125, 0.25),
            exists: true,
            url: 'http://example.com/tile.jpg',
            context2D: undefined,
            loadWithAjax: false,
            ajaxHeaders: null,
            sourceBounds: undefined,
            postData: null,
            cacheKey: 'tile-key'
        }, overrides);
        return new OpenSeadragon.Tile(
            options.level, options.x, options.y, options.bounds, options.exists,
            options.url, options.context2D, options.loadWithAjax, options.ajaxHeaders,
            options.sourceBounds, options.postData, options.cacheKey);
    }

    // A stand-in CacheRecord: the fields and methods of tile.js's cache API,
    // plus counters so the tests can see the calls.
    function makeRecord(overrides = {}) {
        const record = {
            type: 'image',
            loaded: true,
            data: {},
            withTileReferences: 0,
            addedTiles: 0,
            removedTiles: 0,
            destroyedInternal: 0,
            transformedTo: [],
            withTileReference(tile) {
                record.withTileReferences++;
            },
            addTile(tile) {
                record.addedTiles++;
            },
            removeTile(tile) {
                record.removedTiles++;
            },
            destroyInternalCache() {
                record.destroyedInternal++;
            },
            transformTo(type) {
                record.transformedTo.push(type);
            }
        };
        return Object.assign(record, overrides);
    }

    function asRecord(record) {
        return record as unknown as OpenSeadragon.CacheRecord;
    }

    // A stand-in TiledImage: enough of the surface Tile's cache API touches,
    // with the calls recorded for assertions.
    function makeTiledImage(
        options: { record?: unknown; unloadCacheResult?: boolean } = {}) {
        const calls = {
            cacheTile: [],
            unloadCacheForTile: [],
            unloadTile: [],
            safeUnloadCache: []
        };
        const tiledImage = {
            savedCutOffLevel: 0,
            _tileCache: {
                cacheTile(opts) {
                    calls.cacheTile.push(opts);
                    return asRecord(options.record || makeRecord());
                },
                unloadCacheForTile(tile, key, freeIfUnused, forced) {
                    calls.unloadCacheForTile.push({ tile, key, freeIfUnused, forced });
                    return options && 'unloadCacheResult' in options ?
                        options.unloadCacheResult : true;
                },
                unloadTile(tile, erase) {
                    calls.unloadTile.push({ tile, erase });
                },
                safeUnloadCache(record) {
                    calls.safeUnloadCache.push(record);
                }
            },
            getDrawer() {
                return {
                    getSupportedDataFormats() {
                        return ['image'];
                    }
                };
            }
        };
        return {
            tiledImage: tiledImage as unknown as OpenSeadragon.TiledImage,
            calls: calls
        };
    }

    // ----------
    test('constructor stores the arguments and the state defaults', function() {
        const bounds = new OpenSeadragon.Rect(0.25, 0.5, 0.125, 0.25);
        const tile = makeTile({
            bounds: bounds,
            loadWithAjax: true,
            ajaxHeaders: { 'X-Test': 'yes' },
            postData: 'a=b'
        });

        expect(tile.level, 'level').toBe(2);
        expect(tile.x, 'x').toBe(1);
        expect(tile.y, 'y').toBe(3);
        expect(tile.bounds, 'bounds').toBe(bounds);
        expect(tile.exists, 'exists').toBe(true);
        expect(tile.postData, 'postData').toBe('a=b');
        expect(tile.loadWithAjax, 'loadWithAjax').toBe(true);
        expect(tile.ajaxHeaders, 'ajaxHeaders').toEqual({ 'X-Test': 'yes' });
        expect(tile.cacheKey, 'cacheKey').toBe('tile-key');
        expect(tile.originalCacheKey, 'originalCacheKey').toBe('tile-key');

        expect(tile.loaded, 'starts unloaded').toBe(false);
        expect(tile.loading, 'starts not loading').toBe(false);
        expect(tile.position, 'position').toBe(null);
        expect(tile.size, 'size').toBe(null);
        expect(tile.flipped, 'flipped').toBe(false);
        expect(tile.blendStart, 'blendStart').toBe(null);
        expect(tile.opacity, 'opacity').toBe(null);
        expect(tile.visibility, 'visibility').toBe(null);
        expect(tile.hasTransparency, 'hasTransparency').toBe(false);
        expect(tile.beingDrawn, 'beingDrawn').toBe(false);
        expect(tile.lastTouchTime, 'lastTouchTime').toBe(0);
        expect(tile.isRightMost, 'isRightMost').toBe(false);
        expect(tile.isBottomMost, 'isBottomMost').toBe(false);
        expect(tile.tiledImage, 'tiledImage').toBe(null);
        expect(tile.getCacheSize(), 'no caches yet').toBe(0);
    });

    test('positionedBounds starts as a copy of bounds', function() {
        const tile = makeTile();
        expect(tile.positionedBounds.x).toBe(RECT.x);
        expect(tile.positionedBounds.y).toBe(RECT.y);
        expect(tile.positionedBounds.width).toBe(RECT.width);
        expect(tile.positionedBounds.height).toBe(RECT.height);

        tile.bounds.x = 0.9;
        expect(tile.positionedBounds.x, 'the copy is independent').toBe(0.25);
    });

    test('constructor without a cacheKey warns and derives one', function() {
        const url = 'http://example.com/tile.jpg';
        const tile = makeTile({ cacheKey: undefined });

        expect(testLog.warn.contains(JSON.stringify([
            "Tile constructor needs 'cacheKey' variable: creation tile cache" +
            " in Tile class is deprecated. TileSource.prototype.getTileHashKey will be used."])),
            'the deprecation is logged').toBe(true);
        expect(tile.cacheKey, 'the key is derived').toBe(
            OpenSeadragon.TileSource.prototype.getTileHashKey(2, 1, 3, url, null, null));
        expect(tile.originalCacheKey, 'the original key is the same').toBe(tile.cacheKey);
    });

    test('constructing with context2D throws: the setter runs too early', function() {
        const context = { canvas: { width: 10, height: 10 } };

        // Kept from the JavaScript version, and not only a matter of order:
        // the tile has no owner until the tile cache attaches it, so the
        // setter's addCache() would return null without storing anything
        // either. Core always passes undefined (the only Tile construction
        // does). Making the argument work, or removing it, is a behaviour
        // change for its own PR.
        expect(function() {
            makeTile({ context2D: context });
        }).toThrow(TypeError);
    });

    // ----------
    test('shape: the methods and the accessors are enumerable prototype members', function() {
        // In tile.js the prototype was a literal, where accessors are
        // enumerable like the methods, so `$.extend` copies both. The class
        // keeps that (keepAccessorsEnumerable). This is the literal's member
        // list, sorted.
        const expected = [
            'toString', 'cacheKey', 'originalCacheKey', 'image', 'url', 'element', 'imgElement',
            'style', 'getImage', 'getUrl', 'getCanvasContext', 'context2D', 'cacheImageRecord',
            'buildDistinctMainCacheKey', 'getCache', 'addCache', 'setCache', '_updateMainCacheKey',
            'getCacheSize', 'removeCache', 'getScaleForEdgeSmoothing', 'getTranslationForEdgeSmoothing',
            'reflectCacheRenamed', 'equals', 'unload', '_unload'
        ].sort();
        expect(Object.keys(OpenSeadragon.Tile.prototype).sort(), 'own enumerable members').toEqual(expected);
        expect(OpenSeadragon.Tile.prototype.constructor, 'the constructor is Tile (was Object)').toBe(OpenSeadragon.Tile);
        for (const name of ['cacheKey', 'originalCacheKey', 'context2D', 'cacheImageRecord']) {
            const descriptor = Object.getOwnPropertyDescriptor(OpenSeadragon.Tile.prototype, name);
            expect(typeof descriptor.get, name + ' is an accessor').toBe('function');
            expect(typeof descriptor.set, name + ' has a setter').toBe('function');
        }
    });

    test('shape: an apply + $.extend subclass keeps the methods and the accessors', function() {
        // The way plugins subclass (test/modules/ajax-post-data.ts): the base
        // constructor runs on the instance, then the prototype is copied.
        function SubTile(this: OpenSeadragon.Tile) {
            OpenSeadragon.Tile.apply(this, [2, 1, 3, RECT, true, 'http://example.com/tile.jpg',
                undefined, false, null, undefined, null, 'tile-key']);
        }
        OpenSeadragon.extend(SubTile.prototype, OpenSeadragon.Tile.prototype);

        const sub = new (SubTile as unknown as new () => OpenSeadragon.Tile)();
        expect(sub.toString(), 'a method was copied').toBe('2/1_3');
        expect(sub.getUrl(), 'another method was copied').toBe('http://example.com/tile.jpg');
        expect(sub.cacheKey, 'the cacheKey accessor was copied').toBe('tile-key');
        expect(sub.getCacheSize(), 'a method reading an accessor through this').toBe(0);
        expect(SubTile.prototype.constructor, '$.extend did not overwrite the constructor').toBe(SubTile);
        expect(sub instanceof OpenSeadragon.Tile, 'no prototype chain, as with any $.extend subclass').toBe(false);
    });

    test('toString is level/x_y', function() {
        expect(makeTile().toString()).toBe('2/1_3');
    });

    // ----------
    test('getUrl returns a plain url', function() {
        expect(makeTile().getUrl()).toBe('http://example.com/tile.jpg');
    });

    test('getUrl calls a url function', function() {
        const tile = makeTile({ url: () => 'http://example.com/dynamic.jpg' });
        expect(tile.getUrl()).toBe('http://example.com/dynamic.jpg');
    });

    test('the deprecated url getter still returns the url', function() {
        const tile = makeTile();
        expect(tile.url, 'the value').toBe('http://example.com/tile.jpg');
        expect(testLog.error.contains(JSON.stringify([
            '[Tile.url] property has been deprecated. Use [Tile.getUrl] instead.'])),
            'the deprecation is logged').toBe(true);
    });

    // ----------
    test('setting the cacheKey to the same value does nothing', function() {
        const tile = makeTile();
        tile.cacheKey = 'tile-key';
        expect(tile.cacheKey).toBe('tile-key');
        expect(testLog.warn.length, 'no warning').toBe(0);
    });

    test('setting the cacheKey to an unknown cache warns but switches', function() {
        const tile = makeTile();
        tile.cacheKey = 'other-key';

        expect(testLog.warn.contains(JSON.stringify([
            '[Tile.cacheKey] should not be set manually. Use addCache() with setAsMain=true.'])),
            'the warning is logged').toBe(true);
        expect(tile.cacheKey, 'the key switched').toBe('other-key');
        expect(tile.originalCacheKey, 'the original key stays').toBe('tile-key');
    });

    test('setting the cacheKey to an existing cache switches cleanly', function() {
        const tile = makeTile();
        const main = makeRecord();
        const other = makeRecord();
        tile._caches['tile-key'] = asRecord(main);
        tile._caches['other-key'] = asRecord(other);

        tile.cacheKey = 'other-key';

        expect(testLog.warn.length, 'no warning when the cache exists').toBe(0);
        expect(tile.cacheKey, 'the key switched').toBe('other-key');
        expect(main.destroyedInternal, 'the old main cache\'s internal cache was freed').toBe(1);
        expect(other.destroyedInternal, 'the new main cache was left alone').toBe(0);
    });

    test('the originalCacheKey cannot be assigned', function() {
        const tile = makeTile();
        expect(function() {
            tile.originalCacheKey = 'nope';
        }).toThrow();
        expect(tile.originalCacheKey).toBe('tile-key');
    });

    // ----------
    test('getCache reads the default and named caches', function() {
        const tile = makeTile();
        const main = makeRecord();
        const extra = makeRecord();
        tile._caches['tile-key'] = asRecord(main);
        tile._caches['extra'] = asRecord(extra);

        expect(tile.getCache(), 'the default key').toBe(asRecord(main));
        expect(tile.getCache('extra'), 'the named key').toBe(asRecord(extra));
        expect(tile.getCache('missing'), 'an unknown key').toBeUndefined();
        expect(main.withTileReferences, 'getCache registers the tile on the record').toBe(1);
        expect(extra.withTileReferences, 'getCache registers the tile on the record').toBe(1);
        expect(tile.getCacheSize(), 'both caches count').toBe(2);
    });

    // ----------
    test('setCache without a tiledImage refuses', function() {
        const tile = makeTile();
        expect(tile.setCache('key', asRecord(makeRecord()), false, false)).toBeNull();
        expect(tile.getCacheSize()).toBe(0);
    });

    test('setCache attaches a cache record', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();

        const attached = tile.setCache('extra', asRecord(record), false, false);

        expect(attached, 'the record is returned').toBe(asRecord(record));
        expect(tile.getCache('extra'), 'the record is stored').toBe(asRecord(record));
        expect(record.addedTiles, 'the record was told about the tile').toBe(1);
        expect(tile.cacheKey, 'the main key is untouched').toBe('tile-key');
    });

    test('setCache replaces a record and disconnects the old one', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const oldRecord = makeRecord();
        const newRecord = makeRecord();
        tile._caches['extra'] = asRecord(oldRecord);

        tile.setCache('extra', asRecord(newRecord), false, false);

        expect(tile.getCache('extra'), 'the new record is stored').toBe(asRecord(newRecord));
        expect(oldRecord.removedTiles, 'the old record was disconnected').toBe(1);
        expect(mock.calls.safeUnloadCache.length, 'the old record was offered to the cache').toBe(1);
    });

    test('setCache with setAsMain switches the main cache key', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();

        tile.setCache('main2', asRecord(record), true, false);

        expect(tile.cacheKey, 'the main key switched').toBe('main2');
        expect(tile.originalCacheKey, 'the original key stays').toBe('tile-key');
    });

    // ----------
    test('addCache without a tiledImage refuses', function() {
        const tile = makeTile();
        expect(tile.addCache('key', {}, 'image', false, false)).toBeNull();
        expect(tile.getCacheSize()).toBe(0);
    });

    test('addCache stores the data through the tile cache', function() {
        const tile = makeTile();
        const record = makeRecord();
        const mock = makeTiledImage({ record: record });
        tile.tiledImage = mock.tiledImage;

        const added = tile.addCache('extra', 'data', 'image', false, false);

        expect(added, 'the record from cacheTile is returned').toBe(asRecord(record));
        expect(tile.getCache('extra'), 'the record is stored').toBe(asRecord(record));
        expect(mock.calls.cacheTile.length).toBe(1);
        expect(mock.calls.cacheTile[0].data).toBe('data');
        expect(mock.calls.cacheTile[0].dataType).toBe('image');
        expect(mock.calls.cacheTile[0].cacheKey).toBe('extra');
        expect(mock.calls.cacheTile[0].cutoff).toBe(0);
    });

    test('addCache without a type warns once and guesses', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;

        tile.addCache('extra', 'data');
        tile.addCache('another', 'data');

        expect(testLog.warn.filter(function (entry) {
            return entry.indexOf('[Tile.addCache] called without type specification') !== -1;
        }).length, 'the warning is logged once per tile').toBe(1);
        expect(mock.calls.cacheTile[0].dataType, 'the type was guessed').toBe(
            OpenSeadragon.converter.guessType('data'));
    });

    test('addCache rejects function data without a type', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;

        tile.addCache('extra', function() {});

        expect(testLog.error.contains(JSON.stringify([
            '[TileCache.cacheTile] options.data as a callback requires type argument! Current is undefined'])),
            'the callback error is logged').toBe(true);
    });

    test('addCache with setAsMain switches the main cache key', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;

        tile.addCache('main2', 'data', 'image', true, false);

        expect(tile.cacheKey, 'the main key switched').toBe('main2');
    });

    test('addCache of a type the drawer cannot render throws inside its own assertion (kept)', function() {
        // Kept from the JavaScript version: the assertion message calls
        // toString() on the missing conversion path, so the TypeError comes
        // before the assertion can report anything.
        const tile = makeTile();
        tile.tiledImage = makeTiledImage().tiledImage;  // the drawer supports ['image']

        expect(function() {
            tile.addCache('tile-key', {}, 'no-such-type');
        }).toThrow(TypeError);
        expect(tile.getCacheSize(), 'nothing was stored').toBe(0);
    });

    // ----------
    test('buildDistinctMainCacheKey prefixes only the original key', function() {
        const tile = makeTile();
        expect(tile.buildDistinctMainCacheKey()).toBe('mod://tile-key');

        tile._cKey = 'modified';
        expect(tile.buildDistinctMainCacheKey()).toBe('modified');
    });

    test('reflectCacheRenamed moves the cache and the keys', function() {
        const tile = makeTile();
        const record = makeRecord();
        tile._caches['tile-key'] = asRecord(record);

        tile.reflectCacheRenamed('tile-key', 'renamed');

        expect(tile._caches['renamed'], 'the cache moved').toBe(asRecord(record));
        expect(tile._caches['tile-key'], 'the old entry is gone').toBeUndefined();
        expect(tile.cacheKey, 'the main key followed').toBe('renamed');
        expect(tile.originalCacheKey, 'the original key followed').toBe('renamed');
    });

    test('reflectCacheRenamed leaves keys it does not know', function() {
        const tile = makeTile();
        const record = makeRecord();
        tile._cKey = 'elsewhere';
        tile._ocKey = 'elsewhere';
        tile._caches['unrelated'] = asRecord(record);

        tile.reflectCacheRenamed('unrelated', 'renamed');

        expect(tile._caches['renamed']).toBe(asRecord(record));
        expect(tile.cacheKey, 'the main key is untouched').toBe('elsewhere');
        expect(tile.originalCacheKey, 'the original key is untouched').toBe('elsewhere');
    });

    test('equals compares the original cache keys', function() {
        const a = makeTile({ cacheKey: 'same' });
        const b = makeTile({ cacheKey: 'same' });
        const c = makeTile({ cacheKey: 'different' });

        expect(a.equals(b), 'same key').toBe(true);
        expect(a.equals(c), 'different key').toBe(false);
    });

    // ----------
    test('getTranslationForEdgeSmoothing applies the sketch-canvas offset', function() {
        const pdr = OpenSeadragon.pixelDensityRatio;
        const tile = makeTile();
        tile.position = new OpenSeadragon.Point(10.3, 20.7);

        const translation = tile.getTranslationForEdgeSmoothing(
            2,
            new OpenSeadragon.Point(100, 100),
            new OpenSeadragon.Point(110, 110));

        expect(translation.x).toBe(5 - (10.3 * pdr * 2) % 1);
        expect(translation.y).toBe(5 - (20.7 * pdr * 2) % 1);
    });

    test('getTranslationForEdgeSmoothing defaults the scale to 1', function() {
        const pdr = OpenSeadragon.pixelDensityRatio;
        const tile = makeTile();
        tile.position = new OpenSeadragon.Point(10.3, 20.7);

        const translation = tile.getTranslationForEdgeSmoothing(
            0,
            new OpenSeadragon.Point(100, 100),
            new OpenSeadragon.Point(100, 100));

        // canvasSize === sketchCanvasSize, so the offset clamps to 1.
        expect(translation.x).toBe(1 - (10.3 * pdr) % 1);
        expect(translation.y).toBe(1 - (20.7 * pdr) % 1);
    });

    test('getScaleForEdgeSmoothing returns 1 without a cache', function() {
        const tile = makeTile();
        tile.size = new OpenSeadragon.Point(100, 100);

        expect(tile.getScaleForEdgeSmoothing(), 'the fallback').toBe(1);
        expect(testLog.warn.contains(JSON.stringify([
            '[Tile.getScaleForEdgeSmoothing] is deprecated, the following error is the consequence:'])),
            'the deprecation is logged').toBe(true);
    });

    test('getScaleForEdgeSmoothing scales the canvas against the tile size', function() {
        const tile = makeTile();
        tile.size = new OpenSeadragon.Point(150, 150);
        const record = makeRecord({
            data: { canvas: { width: 300 } },
            transformTo(type) {
                record.transformedTo.push(type);
                record.data = { canvas: { width: 300 } };
            }
        });
        tile._caches['tile-key'] = asRecord(record);

        expect(tile.getScaleForEdgeSmoothing()).toBe(300 / (150 * OpenSeadragon.pixelDensityRatio));
        expect(record.transformedTo, 'the data was converted').toEqual(['context2d']);
    });

    // ----------
    test('the deprecated element, imgElement and style getters need a cache', function() {
        const tile = makeTile();

        expect(tile.element, 'element without a cache').toBe(null);
        expect(tile.imgElement, 'imgElement without a cache').toBe(null);
        expect(tile.style, 'style without a cache').toBe(null);
        expect(testLog.error.filter(function (entry) {
            return entry.indexOf('property is deprecated. Use cache API instead') !== -1;
        }).length, 'each getter logged its deprecation').toBe(3);
    });

    test('the deprecated element, imgElement and style getters stay null with a loaded cache (kept)', function() {
        // Kept from the JavaScript version: the type test reads `||` where
        // `&&` was meant, so even a loaded cache of the right type is never
        // accepted.
        const tile = makeTile();
        tile._caches['tile-key'] = asRecord(makeRecord({
            type: 'htmlDrawer[image]',
            data: { element: { nodeName: 'DIV' }, imgElement: { nodeName: 'IMG' }, style: {} }
        }));

        expect(tile.element, 'element').toBe(null);
        expect(tile.imgElement, 'imgElement').toBe(null);
        expect(tile.style, 'style').toBe(null);
        expect(testLog.error.filter(function (entry) {
            return entry.indexOf('HTMLDrawer must be used') !== -1;
        }).length, 'each getter reports the type mismatch').toBe(3);
    });

    test('getImage converts the cache data', function() {
        const tile = makeTile();
        const image = {};
        const record = makeRecord({ data: image });
        tile._caches['tile-key'] = asRecord(record);

        expect(tile.getImage(), 'the converted data').toBe(image);
        expect(record.transformedTo).toEqual(['image']);
    });

    test('cacheImageRecord reads the main cache', function() {
        const tile = makeTile();
        const record = makeRecord();
        tile._caches['tile-key'] = asRecord(record);

        expect(tile.cacheImageRecord, 'the main record').toBe(asRecord(record));
        expect(testLog.error.contains(JSON.stringify([
            '[Tile.cacheImageRecord] property has been deprecated. Use Tile::getCache.'])),
            'the deprecation is logged').toBe(true);
    });

    // ----------
    test('unload without data is a no-op', function() {
        const tile = makeTile();
        tile.unload(true);
        expect(tile.tiledImage, 'the tile cache is not touched').toBe(null);
    });

    test('unload delegates to the tile cache', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        tile.loaded = true;

        tile.unload(true);

        expect(mock.calls.unloadTile.length).toBe(1);
        expect(mock.calls.unloadTile[0].tile).toBe(tile);
        expect(mock.calls.unloadTile[0].erase).toBe(true);
    });

    test('_unload empties the tile and restores the original key', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        tile.loaded = true;
        tile.loading = true;
        tile._caches['tile-key'] = asRecord(makeRecord());
        tile._cKey = 'modified';

        tile._unload();

        expect(tile.tiledImage).toBe(null);
        expect(tile._caches).toEqual({});
        expect(tile.loaded).toBe(false);
        expect(tile.loading).toBe(false);
        expect(tile.cacheKey, 'the main key is restored').toBe('tile-key');
    });

    // ----------
    test('removeCache of a missing key attempts a forced unload', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;

        expect(tile.removeCache('missing'), 'nothing to return').toBeUndefined();
        expect(mock.calls.unloadCacheForTile.length).toBe(1);
        expect(mock.calls.unloadCacheForTile[0].key).toBe('missing');
        expect(mock.calls.unloadCacheForTile[0].forced, 'the stale entry is erased anyway').toBe(true);
    });

    test('removeCache of a missing key without an owner throws (kept)', function() {
        // Kept from the JavaScript version: unlike addCache() and setCache(),
        // removeCache() reads the owner's tile cache without checking for an
        // owner first.
        const tile = makeTile();

        expect(function() {
            tile.removeCache('missing');
        }).toThrow(TypeError);
    });

    test('removeCache refuses to remove the original data', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();
        tile._cKey = 'modified';
        tile._caches['tile-key'] = asRecord(record);

        expect(tile.removeCache('tile-key'), 'nothing to return').toBeUndefined();
        expect(tile._caches['tile-key'], 'the original data stays').toBeTruthy();
        expect(testLog.warn.filter(function (entry) {
            return entry.indexOf('[Tile.removeCache] original data must not be manually deleted') !== -1;
        }).length, 'the refusal is explained').toBe(1);
    });

    test('removeCache refuses to remove the only drawable cache', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();
        tile._caches['tile-key'] = asRecord(record);

        expect(tile.removeCache('tile-key'), 'nothing to return').toBeUndefined();
        expect(tile._caches['tile-key'], 'the cache stays').toBeTruthy();
        expect(testLog.warn.filter(function (entry) {
            return entry.indexOf('[Tile.removeCache] trying to remove the only cache') !== -1;
        }).length, 'the refusal is explained').toBe(1);
    });

    test('removeCache of the main key reverts to the original data', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const original = makeRecord();
        const modified = makeRecord();
        tile._caches['tile-key'] = asRecord(original);
        tile._caches['modified'] = asRecord(modified);
        tile._cKey = 'modified';

        const removed = tile.removeCache('modified');

        expect(removed, 'the removed record is returned').toBe(asRecord(modified));
        expect(tile.cacheKey, 'the main key reverted').toBe('tile-key');
        expect(modified.destroyedInternal, 'the internal cache of the removed record was freed').toBe(1);
        expect(tile._caches['modified'], 'the entry is gone').toBeUndefined();
        expect(tile._caches['tile-key'], 'the original data stays').toBeTruthy();
    });

    test('removeCache keeps the entry when the cache system refuses', function() {
        const tile = makeTile();
        const mock = makeTiledImage({ unloadCacheResult: false });
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();
        tile._caches['extra'] = asRecord(record);

        const removed = tile.removeCache('extra');

        expect(removed, 'the record is still returned').toBe(asRecord(record));
        expect(tile._caches['extra'], 'the entry stays while the record lives').toBeTruthy();
    });

    test('removeCache of a secondary key removes it', function() {
        const tile = makeTile();
        const mock = makeTiledImage();
        tile.tiledImage = mock.tiledImage;
        const record = makeRecord();
        tile._caches['extra'] = asRecord(record);

        const removed = tile.removeCache('extra');

        expect(removed, 'the record is returned').toBe(asRecord(record));
        expect(tile._caches['extra'], 'the entry is gone').toBeUndefined();
        expect(mock.calls.unloadCacheForTile[0].freeIfUnused, 'the default frees unused records').toBe(true);
        expect(mock.calls.unloadCacheForTile[0].forced).toBe(false);
    });
});
