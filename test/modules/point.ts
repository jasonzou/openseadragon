import { describe, expect, test } from "vitest";
/* global OpenSeadragon */
describe('Point', function() {
    'use strict';

    const Point = OpenSeadragon.Point;

    function assertPoint(point, x, y, message) {
        expect.soft(point instanceof Point, message + ' returns a Point').toBeTruthy();
        expect.soft(point.x, message + ' x').toBe(x);
        expect.soft(point.y, message + ' y').toBe(y);
    }


    test('constructor preserves numbers and defaults missing or nonnumeric coordinates', function () {
        assertPoint(new Point(), 0, 0, 'no arguments');
        assertPoint(new Point(4, -2.5), 4, -2.5, 'numeric arguments');
        // @ts-expect-error -- nonnumeric on purpose
        assertPoint(new Point('4', null), 0, 0, 'nonnumeric arguments');
        assertPoint(new Point(0, 5), 0, 5, 'explicit zero');
    });

    test('clone is independent and equality requires a Point with identical coordinates', function () {
        const original = new Point(2, -3);
        const clone = original.clone();

        expect(clone, 'clone has a distinct identity').not.toBe(original);
        expect(clone.equals(original), 'clone has identical coordinates').toBeTruthy();
        expect(original.equals(new Point(2, -3)), 'equal values compare equal').toBeTruthy();
        expect(original.equals(new Point(2, 3)), 'different coordinates compare unequal').toBeFalsy();
        // @ts-expect-error -- not a Point on purpose
        expect(original.equals({ x: 2, y: -3 }), 'plain objects are not Points').toBeFalsy();
        expect(original.equals(null), 'null is not a Point').toBeFalsy();

        clone.x = 9;
        assertPoint(original, 2, -3, 'mutating clone does not mutate original');
    });

    test('vector operations return new Points without changing their operands', function () {
        const original = new Point(4, -6);
        const other = new Point(-3, 2);

        assertPoint(original.plus(other), 1, -4, 'plus');
        assertPoint(original.minus(other), 7, -8, 'minus');
        assertPoint(original.times(-2), -8, 12, 'times negative factor');
        assertPoint(original.divide(2), 2, -3, 'divide');
        assertPoint(original.negate(), -4, 6, 'negate');
        assertPoint(original, 4, -6, 'original remains unchanged');
        assertPoint(other, -3, 2, 'other remains unchanged');
    });

    test('division by zero follows JavaScript numeric semantics', function () {
        const original = new Point(4, -6);
        assertPoint(original.divide(0), Infinity, -Infinity, 'division by zero');
        assertPoint(original, 4, -6, 'division does not mutate the input');
    });

    test('distance and squared distance use both coordinates', function () {
        const a = new Point(-1, 2);
        const b = new Point(2, 6);

        expect(a.distanceTo(b), '3-4-5 distance').toBe(5);
        expect(b.distanceTo(a), 'distance is symmetric').toBe(5);
        expect(a.squaredDistanceTo(b), 'squared distance is 9 + 16').toBe(25);
        expect(a.distanceTo(a), 'distance to self is zero').toBe(0);
        expect(a.squaredDistanceTo(a), 'squared distance to self is zero').toBe(0);
    });

    test('apply transforms both coordinates and toString rounds to hundredths', function () {
        const original = new Point(-1.2, 2.8);

        assertPoint(original.apply(Math.floor), -2, 2, 'floor each component');
        assertPoint(original, -1.2, 2.8, 'apply leaves the input intact');
        expect(new Point(1.239, -2.789).toString(), 'string representation rounds to two decimal places').toBe('(1.24,-2.79)');
    });

    test('right-angle rotations normalize turns and respect the pivot', function () {
        const original = new Point(3, 2);
        const pivot = new Point(1, 1);

        assertPoint(original.rotate(0, pivot), 3, 2, 'zero degrees');
        assertPoint(original.rotate(90, pivot), 0, 3, '90 degrees');
        assertPoint(original.rotate(-90, pivot), 2, -1, 'negative 90 degrees');
        assertPoint(original.rotate(450, pivot), 0, 3, '450 degrees');
        assertPoint(original, 3, 2, 'rotation leaves input intact');
        assertPoint(pivot, 1, 1, 'rotation leaves pivot intact');
    });

    test('non-right-angle rotation uses trigonometric coordinates', function () {
        const rotated = new Point(1, 0).rotate(45);

        expect(Math.abs(rotated.x - Math.SQRT1_2) < 1e-12, 'x is sqrt(2)/2').toBeTruthy();
        expect(Math.abs(rotated.y - Math.SQRT1_2) < 1e-12, 'y is sqrt(2)/2').toBeTruthy();
    });
});
