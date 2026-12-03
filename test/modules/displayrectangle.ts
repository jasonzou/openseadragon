import { describe, expect, test } from "vitest";
/* global OpenSeadragon */
describe('DisplayRect', function() {
    'use strict';

    const DisplayRect = OpenSeadragon.DisplayRect;
    const Point = OpenSeadragon.Point;

    function assertPoint(point, x, y, message) {
        expect.soft(point instanceof Point, message + ' returns a Point').toBeTruthy();
        expect.soft(point.x, message + ' x').toBe(x);
        expect.soft(point.y, message + ' y').toBe(y);
    }


    test('zero and reversed zoom bounds are retained without normalization', function () {
        const zero = new DisplayRect(-7, 4, 0, 6, 0, 0);
        const reversed = new DisplayRect(1, 2, 3, 4, 8, 2);

        expect(zero.x, 'negative x is preserved').toBe(-7);
        expect(zero.y, 'y is preserved').toBe(4);
        expect(zero.width, 'zero width is preserved').toBe(0);
        expect(zero.height, 'height is preserved').toBe(6);
        expect(zero.minLevel, 'zero minimum zoom level is preserved').toBe(0);
        expect(zero.maxLevel, 'zero maximum zoom level is preserved').toBe(0);
        expect(reversed.minLevel, 'minimum is not reordered').toBe(8);
        expect(reversed.maxLevel, 'maximum is not reordered').toBe(2);
    });

    test('omitted zoom levels remain optional', function () {
        // @ts-expect-error -- types/index.d.ts: DisplayRect minLevel/maxLevel are optional
        const rect = new DisplayRect(0, 0, 1, 1);

        expect(rect.minLevel, 'missing minLevel is undefined').toBe(undefined);
        expect(rect.maxLevel, 'missing maxLevel is undefined').toBe(undefined);
    });

    test('rectangle geometry methods are available alongside zoom metadata', function () {
        const rect = new DisplayRect(-10, 3, 8, 6, 2, 7);

        assertPoint(rect.getTopLeft(), -10, 3, 'top left');
        assertPoint(rect.getCenter(), -6, 6, 'center');
        assertPoint(rect.getBottomRight(), -2, 9, 'bottom right');
        expect(rect.minLevel, 'geometry queries preserve minLevel').toBe(2);
        expect(rect.maxLevel, 'geometry queries preserve maxLevel').toBe(7);
    });

    test('zoom metadata belongs to each rectangle instance', function () {
        const first = new DisplayRect(0, 0, 10, 10, 1, 4);
        const second = new DisplayRect(0, 0, 10, 10, 3, 9);

        first.minLevel = -1;
        first.maxLevel = 5;

        expect(first.minLevel, 'first minimum is writable').toBe(-1);
        expect(first.maxLevel, 'first maximum is writable').toBe(5);
        expect(second.minLevel, 'second minimum is independent').toBe(3);
        expect(second.maxLevel, 'second maximum is independent').toBe(9);
    });
});
