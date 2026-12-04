import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('World', function() {
    let viewer;

    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();

        viewer = OpenSeadragon({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        });
    });

    afterEach(function () {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------
    const checkBounds = function(expected, message) {
        const bounds = viewer.world.getHomeBounds();
        expect.soft(bounds.equals(expected), message + ' ' + bounds.toString()).toBeTruthy();
    };

    // ----------
    test('adding a tiled image', async function() {
    const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        expect(viewer.world, 'World exists').toBeTruthy();

        viewer.world.addHandler('add-item', function(event) {
            expect.soft(event, 'add-item handler received event data').toBeTruthy();
            expect.soft(event.eventSource, 'sender of add-item event was world').toBe(viewer.world);
            expect.soft(event.item, 'add-item event includes item').toBeTruthy();
            expect.soft(viewer.world.getItemCount(), 'there is now 1 item').toBe(1);
            expect.soft(event.item, 'item is accessible via getItemAt').toBe(viewer.world.getItemAt(0));
            expect.soft(viewer.world.getIndexOfItem(event.item), 'item index is 0').toBe(0);
            done();
        });

        expect(viewer.world.getItemCount(), 'no items to start with').toBe(0);

        viewer.open('/test/data/testpattern.dzi');
    await finished;
    });

    // ----------
    test('metrics', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('open', function(event) {
            checkBounds(new OpenSeadragon.Rect(0, 0, 4, 4), 'bounds after open');

            const expectedContentFactor = viewer.world.getItemAt(1).getContentSize().x / 2;
            expect.soft(viewer.world.getContentFactor(), 'content factor has changed').toBe(expectedContentFactor);

            viewer.world.addHandler('metrics-change', function metricsChangeHandler(event) {
                viewer.world.removeHandler('metrics-change', metricsChangeHandler);
                expect.soft(event, 'metrics-change handler received event data').toBeTruthy();
                expect.soft(event.eventSource, 'sender of metrics-change event was world').toBe(viewer.world);
                checkBounds(new OpenSeadragon.Rect(0, 0, 7, 12), 'bounds after position');
                viewer.world.getItemAt(0).setWidth(20);
                checkBounds(new OpenSeadragon.Rect(0, 0, 20, 20), 'bounds after size');

                done();
            });

            viewer.world.getItemAt(1).setPosition(new OpenSeadragon.Point(5, 10));
        });

        checkBounds(new OpenSeadragon.Rect(0, 0, 1, 1), 'default bounds');
        expect(viewer.world.getContentFactor(), 'default content factor').toBe(1);

        viewer.open([
            {
                tileSource: '/test/data/testpattern.dzi',
                width: 4
            }, {
                tileSource: '/test/data/testpattern.dzi',
                width: 2
            }
        ]);
        await finished;
    });

    // ----------
    test('remove/reorder tiled images', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let handlerCount = 0;

        viewer.addHandler('open', function(event) {
            expect.soft(viewer.world.getItemCount(), 'there are now 3 items').toBe(3);
            const item0 = viewer.world.getItemAt(0);
            const item1 = viewer.world.getItemAt(1);

            viewer.world.addHandler('item-index-change', function(event) {
                handlerCount++;
                expect.soft(event, 'item-index-change handler received event data').toBeTruthy();
                expect.soft(event.eventSource, 'sender of item-index-change event was world').toBe(viewer.world);
                expect.soft(event.item, 'item-index-change event includes correct item').toBe(item0);
                expect.soft(event.newIndex, 'item-index-change event includes correct newIndex').toBe(1);
                expect.soft(event.previousIndex, 'item-index-change event includes correct previousIndex').toBe(0);
                expect.soft(viewer.world.getItemAt(0), 'item1 is now at index 0').toBe(item1);
                expect.soft(viewer.world.getItemAt(1), 'item0 is now at index 1').toBe(item0);
            });

            viewer.world.setItemIndex(item0, 1);

            viewer.world.addHandler('remove-item', function removeHandler(event) {
                viewer.world.removeHandler('remove-item', removeHandler);
                handlerCount++;
                expect.soft(event, 'remove-item handler received event data').toBeTruthy();
                expect.soft(event.eventSource, 'sender of remove-item event was world').toBe(viewer.world);
                expect.soft(event.item, 'remove-item event includes correct item').toBe(item1);
                expect.soft(viewer.world.getItemCount(), 'after removal, only two items remain').toBe(2);
                expect.soft(viewer.world.getItemAt(0), 'item0 is now at index 0').toBe(item0);
            });

            viewer.world.removeItem(item1);

            let removeCount = 0;
            viewer.world.addHandler('remove-item', function() {
                removeCount++;
                if (removeCount === 2) {
                    handlerCount++;
                    expect.soft(viewer.world.getItemCount(), 'after removeAll, no items remain').toBe(0);
                }
            });

            viewer.world.removeAll();

            expect.soft(handlerCount, 'correct number of handlers called').toBe(3);
            done();
        });

        expect(viewer.world.getItemCount(), 'no items to start with').toBe(0);

        viewer.open([
            '/test/data/testpattern.dzi',
            '/test/data/testpattern.dzi',
            '/test/data/testpattern.dzi'
        ]);
        await finished;
    });

    // ----------
    test('draw', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let handlerCount = 0;

        viewer.addHandler('open', function(event) {
            expect.soft(viewer.world.needsDraw(), 'needs draw after open').toBe(true);

            viewer.addHandler('update-level', function updateHandler() {
                viewer.removeHandler('update-level', updateHandler);
                handlerCount++;
            });

            viewer.world.update();

            expect.soft(handlerCount, 'correct number of handlers called').toBe(1);
            done();
        });

        expect(viewer.world.needsDraw(), 'needs no draw at first').toBe(false);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('resetItems', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('tiled-image-drawn', function updateHandler() {
            viewer.removeHandler('tiled-image-drawn', updateHandler);
            expect.soft(viewer.tileCache.numTilesLoaded() > 0, 'we have tiles after tiled-image-drawn').toBeTruthy();
            viewer.world.resetItems();
            expect.soft(viewer.tileCache.numTilesLoaded(), 'no tiles after reset').toBe(0);
            done();
        });

        expect(viewer.tileCache.numTilesLoaded(), 'no tiles at start').toBe(0);

        viewer.open('/test/data/testpattern.dzi');
        await finished;
    });

    // ----------
    test('arrange', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        viewer.addHandler('open', function(event) {
            checkBounds(new OpenSeadragon.Rect(0, 0, 1, 1), 'all stacked');

            viewer.world.arrange({
                layout: 'horizontal',
                rows: 1,
                tileSize: 1,
                tileMargin: 0.5
            });

            checkBounds(new OpenSeadragon.Rect(0, 0, 4, 1), 'one horizontal row');

            viewer.world.arrange({
                layout: 'horizontal',
                rows: 2,
                tileSize: 1,
                tileMargin: 0.5
            });

            checkBounds(new OpenSeadragon.Rect(0, 0, 2.5, 2.5), 'grid');

            viewer.world.arrange({
                layout: 'vertical',
                rows: 1,
                tileSize: 1,
                tileMargin: 0.5
            });

            checkBounds(new OpenSeadragon.Rect(0, 0, 1, 4), 'one vertical column');

            viewer.world.arrange({
                layout: 'horizontal',
                rows: false,
                columns: 3,
                tileSize: 1,
                tileMargin: 0.5
            });

            checkBounds(new OpenSeadragon.Rect(0, 0, 4, 1), 'three horizontal columns (one horizontal row)');

            viewer.world.arrange({
                layout: 'vertical',
                rows: false,
                columns: 3,
                tileSize: 1,
                tileMargin: 0.5
            });

            checkBounds(new OpenSeadragon.Rect(0, 0, 1, 4), 'three vertical rows (one vertical column)');

            done();
        });

        viewer.open([
            '/test/data/testpattern.dzi',
            '/test/data/testpattern.dzi',
            '/test/data/testpattern.dzi'
        ]);
        await finished;
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const World = OpenSeadragon.World;
        // Its own methods plus EventSource's, all own and enumerable, as
        // $.extend( World.prototype, EventSource.prototype, {...} ) made them.
        const worldMethods = ['addItem', 'getItemAt', 'getIndexOfItem', 'getItemCount', 'setItemIndex', 'removeItem',
            'removeAll', 'requestInvalidate', 'requestTileInvalidateEvent', 'ensureTilesUpToDate', 'resetItems', 'update',
            'tileSelectionChanged', 'draw', 'needsDraw', 'getHomeBounds', 'getContentFactor', 'setAutoRefigureSizes',
            'arrange', '_figureSizes', '_raiseRemoveItem'];
        const eventSourceMethods = Object.keys(OpenSeadragon.EventSource.prototype);
        expect(Object.keys(World.prototype).sort(), 'enumerable methods')
            .toStrictEqual([...worldMethods, ...eventSourceMethods].sort());
        expect(World.prototype.constructor, 'prototype.constructor').toBe(World);
        expect(Object.getOwnPropertyDescriptor(World.prototype, 'constructor').enumerable,
            'constructor not enumerable').toBe(false);

        // An apply + $.extend subclass (the plugin pattern) works.
        function MyWorld(this: OpenSeadragon.World, options: { viewer: OpenSeadragon.Viewer }) {
            (World as unknown as (this: OpenSeadragon.World, options: { viewer: OpenSeadragon.Viewer }) => void).call(this, options);
        }
        OpenSeadragon.extend(MyWorld.prototype, World.prototype);
        const mine = new (MyWorld as unknown as new (options: { viewer: OpenSeadragon.Viewer }) => OpenSeadragon.World)({ viewer });
        expect(mine.viewer, 'viewer').toBe(viewer);
        expect(mine.getItemCount(), 'empty').toBe(0);
        expect(mine.getHomeBounds(), 'unit home bounds').toStrictEqual(new OpenSeadragon.Rect(0, 0, 1, 1));
        let metrics = 0;
        mine.addHandler('metrics-change', () => metrics++);
        mine.raiseEvent('metrics-change', {});
        expect(metrics, 'EventSource methods copied').toBe(1);

        // setAutoRefigureSizes(true) figures the sizes that were deferred.
        mine.setAutoRefigureSizes(false);
        mine._needsSizesFigured = true;
        mine.setAutoRefigureSizes(true);
        expect(mine._needsSizesFigured, 'figured').toBe(false);
    });

});
