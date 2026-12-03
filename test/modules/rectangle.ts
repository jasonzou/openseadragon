import { describe, expect, test } from "vitest";
/* global Util */

(function() {

    describe('Rectangle', function() {
        const precision = 0.000000001;

        test('Constructor', function() {
            let rect = new OpenSeadragon.Rect(1, 2, 3, 4, 5);
            expect(rect.x, 'rect.x should be 1').toBe(1);
            expect(rect.y, 'rect.y should be 2').toBe(2);
            expect(rect.width, 'rect.width should be 3').toBe(3);
            expect(rect.height, 'rect.height should be 4').toBe(4);
            expect(rect.degrees, 'rect.degrees should be 5').toBe(5);

            rect = new OpenSeadragon.Rect();
            expect(rect.x, 'rect.x should be 0').toBe(0);
            expect(rect.y, 'rect.y should be 0').toBe(0);
            expect(rect.width, 'rect.width should be 0').toBe(0);
            expect(rect.height, 'rect.height should be 0').toBe(0);
            expect(rect.degrees, 'rect.degrees should be 0').toBe(0);

            rect = new OpenSeadragon.Rect(0, 0, 1, 2, -405);
            Util.assessNumericValue(rect.x, Math.sqrt(2) / 2, precision, 'rect.x should be sqrt(2)/2');
            Util.assessNumericValue(rect.y, -Math.sqrt(2) / 2, precision, 'rect.y should be -sqrt(2)/2');
            Util.assessNumericValue(rect.width, 2, precision, 'rect.width should be 2');
            Util.assessNumericValue(rect.height, 1, precision, 'rect.height should be 1');
            expect(rect.degrees, 'rect.degrees should be 45').toBe(45);

            rect = new OpenSeadragon.Rect(0, 0, 1, 2, 135);
            Util.assessNumericValue(rect.x, -Math.sqrt(2), precision, 'rect.x should be -sqrt(2)');
            Util.assessNumericValue(rect.y, -Math.sqrt(2), precision, 'rect.y should be -sqrt(2)');
            Util.assessNumericValue(rect.width, 2, precision, 'rect.width should be 2');
            Util.assessNumericValue(rect.height, 1, precision, 'rect.height should be 1');
            expect(rect.degrees, 'rect.degrees should be 45').toBe(45);

            rect = new OpenSeadragon.Rect(0, 0, 1, 1, 585);
            Util.assessNumericValue(rect.x, 0, precision, 'rect.x should be 0');
            Util.assessNumericValue(rect.y, -Math.sqrt(2), precision, 'rect.y should be -sqrt(2)');
            Util.assessNumericValue(rect.width, 1, precision, 'rect.width should be 1');
            Util.assessNumericValue(rect.height, 1, precision, 'rect.height should be 1');
            expect(rect.degrees, 'rect.degrees should be 45').toBe(45);

        });

        test('getTopLeft', function() {
            const rect = new OpenSeadragon.Rect(1, 2, 3, 4, 5);
            const expected = new OpenSeadragon.Point(1, 2);
            expect(expected.equals(rect.getTopLeft()), "Incorrect top left point.").toBeTruthy();
        });

        test('getTopRight', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 1, 3);
            let expected = new OpenSeadragon.Point(1, 0);
            expect(expected.equals(rect.getTopRight()), "Incorrect top right point.").toBeTruthy();

            rect.degrees = 45;
            expected = new OpenSeadragon.Point(1 / Math.sqrt(2), 1 / Math.sqrt(2));
            Util.assertPointsEquals(expected, rect.getTopRight(), precision,
                "Incorrect top right point with rotation.");
        });

        test('getBottomLeft', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 3, 1);
            let expected = new OpenSeadragon.Point(0, 1);
            expect(expected.equals(rect.getBottomLeft()), "Incorrect bottom left point.").toBeTruthy();

            rect.degrees = 45;
            expected = new OpenSeadragon.Point(-1 / Math.sqrt(2), 1 / Math.sqrt(2));
            Util.assertPointsEquals(expected, rect.getBottomLeft(), precision,
                "Incorrect bottom left point with rotation.");
        });

        test('getBottomRight', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 1, 1);
            let expected = new OpenSeadragon.Point(1, 1);
            expect(expected.equals(rect.getBottomRight()), "Incorrect bottom right point.").toBeTruthy();

            rect.degrees = 45;
            expected = new OpenSeadragon.Point(0, Math.sqrt(2));
            Util.assertPointsEquals(expected, rect.getBottomRight(), precision,
                "Incorrect bottom right point with 45 rotation.");

            rect.degrees = 90;
            expected = new OpenSeadragon.Point(-1, 1);
            Util.assertPointsEquals(expected, rect.getBottomRight(), precision,
                "Incorrect bottom right point with 90 rotation.");

            rect.degrees = 135;
            expected = new OpenSeadragon.Point(-Math.sqrt(2), 0);
            Util.assertPointsEquals(expected, rect.getBottomRight(), precision,
                "Incorrect bottom right point with 135 rotation.");
        });

        test('getCenter', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 1, 1);
            let expected = new OpenSeadragon.Point(0.5, 0.5);
            expect(expected.equals(rect.getCenter()), "Incorrect center point.").toBeTruthy();

            rect.degrees = 45;
            expected = new OpenSeadragon.Point(0, 0.5 * Math.sqrt(2));
            Util.assertPointsEquals(expected, rect.getCenter(), precision,
                "Incorrect bottom right point with 45 rotation.");

            rect.degrees = 90;
            expected = new OpenSeadragon.Point(-0.5, 0.5);
            Util.assertPointsEquals(expected, rect.getCenter(), precision,
                "Incorrect bottom right point with 90 rotation.");

            rect.degrees = 135;
            expected = new OpenSeadragon.Point(-0.5 * Math.sqrt(2), 0);
            Util.assertPointsEquals(expected, rect.getCenter(), precision,
                "Incorrect bottom right point with 135 rotation.");
        });

        test('times', function() {
            const rect = new OpenSeadragon.Rect(1, 2, 3, 4, 45);
            const expected = new OpenSeadragon.Rect(2, 4, 6, 8, 45);
            const actual = rect.times(2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect x2 rectangles.");
        });

        test('translate', function() {
            const rect = new OpenSeadragon.Rect(1, 2, 3, 4, 45);
            const expected = new OpenSeadragon.Rect(2, 4, 3, 4, 45);
            const actual = rect.translate(new OpenSeadragon.Point(1, 2));
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect translation.");
        });

        test('union', function() {
            let rect1 = new OpenSeadragon.Rect(2, 2, 2, 3);
            let rect2 = new OpenSeadragon.Rect(0, 1, 1, 1);
            let expected = new OpenSeadragon.Rect(0, 1, 4, 4);
            let actual = rect1.union(rect2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect union with horizontal rectangles.");

            rect1 = new OpenSeadragon.Rect(0, -Math.sqrt(2), 2, 2, 45);
            rect2 = new OpenSeadragon.Rect(1, 0, 2, 2, 0);
            expected = new OpenSeadragon.Rect(
                -Math.sqrt(2),
                -Math.sqrt(2),
                3 + Math.sqrt(2),
                2 + Math.sqrt(2));
            actual = rect1.union(rect2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect union with non horizontal rectangles.");
        });

        test('intersection', function() {
            let rect1 = new OpenSeadragon.Rect(2, 2, 2, 3);
            let rect2 = new OpenSeadragon.Rect(0, 1, 1, 1);
            let expected = null;
            let actual = rect1.intersection(rect2);
            expect(expected, "Rectangle " + rect2 + " should not intersect " + rect1).toBe(actual);
            actual = rect2.intersection(rect1);
            expect(expected, "Rectangle " + rect1 + " should not intersect " + rect2).toBe(actual);

            rect1 = new OpenSeadragon.Rect(0, 0, 2, 1);
            rect2 = new OpenSeadragon.Rect(1, 0, 2, 2);
            expected = new OpenSeadragon.Rect(1, 0, 1, 1);
            actual = rect1.intersection(rect2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect2 + " with " + rect1 + " should be " +
                expected);
            actual = rect2.intersection(rect1);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect1 + " with " + rect2 + " should be " +
                expected);

            rect1 = new OpenSeadragon.Rect(0, 0, 3, 3);
            rect2 = new OpenSeadragon.Rect(1, 1, 1, 1);
            expected = new OpenSeadragon.Rect(1, 1, 1, 1);
            actual = rect1.intersection(rect2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect2 + " with " + rect1 + " should be " +
                expected);
            actual = rect2.intersection(rect1);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect1 + " with " + rect2 + " should be " +
                expected);


            rect1 = new OpenSeadragon.Rect(2, 2, 2, 3, 45);
            rect2 = new OpenSeadragon.Rect(0, 1, 1, 1);
            expected = null;
            actual = rect1.intersection(rect2);
            expect(expected, "Rectangle " + rect2 + " should not intersect " + rect1).toBe(actual);
            actual = rect2.intersection(rect1);
            expect(expected, "Rectangle " + rect1 + " should not intersect " + rect2).toBe(actual);

            rect1 = new OpenSeadragon.Rect(2, 0, 2, 3, 45);
            rect2 = new OpenSeadragon.Rect(0, 1, 1, 1);
            expected = new OpenSeadragon.Rect(0, 1, 1, 1);
            actual = rect1.intersection(rect2);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect2 + " with " + rect1 + " should be " +
                expected);
            actual = rect2.intersection(rect1);
            Util.assertRectangleEquals(expected, actual, precision,
                "Intersection of " + rect1 + " with " + rect2 + " should be " +
                expected);
        });

        test('rotate', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 2, 1);

            let expected = new OpenSeadragon.Rect(
                1 - 1 / (2 * Math.sqrt(2)),
                0.5 - 3 / (2 * Math.sqrt(2)),
                2,
                1,
                45);
            let actual = rect.rotate(-675);
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect rectangle after rotation of -675deg around center.");

            expected = new OpenSeadragon.Rect(0, 0, 2, 1, 33);
            actual = rect.rotate(33, rect.getTopLeft());
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect rectangle after rotation of 33deg around topLeft.");

            expected = new OpenSeadragon.Rect(0, 0, 2, 1, 101);
            actual = rect.rotate(101, rect.getTopLeft());
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect rectangle after rotation of 187deg around topLeft.");

            expected = new OpenSeadragon.Rect(0, 0, 2, 1, 187);
            actual = rect.rotate(187, rect.getTopLeft());
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect rectangle after rotation of 187deg around topLeft.");

            expected = new OpenSeadragon.Rect(0, 0, 2, 1, 300);
            actual = rect.rotate(300, rect.getTopLeft());
            Util.assertRectangleEquals(expected, actual, precision,
                "Incorrect rectangle after rotation of 300deg around topLeft.");
        });

        test('getBoundingBox', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 2, 3);

            const bb = rect.getBoundingBox();
            expect(rect.equals(bb), "Bounding box of horizontal rectangle should be " +
                "identical to rectangle.").toBeTruthy();

            rect.degrees = 90;
            let expected = new OpenSeadragon.Rect(-3, 0, 3, 2);
            Util.assertRectangleEquals(expected, rect.getBoundingBox(), precision,
                "Bounding box of rect rotated 90deg.");

            rect.degrees = 180;
            expected = new OpenSeadragon.Rect(-2, -3, 2, 3);
            Util.assertRectangleEquals(expected, rect.getBoundingBox(), precision,
                "Bounding box of rect rotated 180deg.");

            rect.degrees = 270;
            expected = new OpenSeadragon.Rect(0, -2, 3, 2);
            Util.assertRectangleEquals(expected, rect.getBoundingBox(), precision,
                "Bounding box of rect rotated 270deg.");
        });

        test('containsPoint', function() {
            const rect = new OpenSeadragon.Rect(0, 0, 1, 1, 45);

            expect(rect.containsPoint(new OpenSeadragon.Point(0, 0)), 'Point 0,0 should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(rect.getTopRight()), 'Top right vertex should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(rect.getBottomRight()), 'Bottom right vertex should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(rect.getBottomLeft()), 'Bottom left vertex should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(rect.getCenter()), 'Center should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(new OpenSeadragon.Point(1, 0)), 'Point 1,0 should not be inside ' + rect).toBeFalsy();
            expect(rect.containsPoint(new OpenSeadragon.Point(0.5, 0.5)), 'Point 0.5,0.5 should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(new OpenSeadragon.Point(0.4, 0.5)), 'Point 0.4,0.5 should be inside ' + rect).toBeTruthy();
            expect(rect.containsPoint(new OpenSeadragon.Point(0.6, 0.5)), 'Point 0.6,0.5 should not be inside ' + rect).toBeFalsy();
        });
    });

    describe('DisplayRect', function() {
        test('constructor with minLevel and maxLevel', function() {
            var rect = new OpenSeadragon.DisplayRect(10, 20, 100, 200, 2, 5);

            expect(rect.x, 'x is set').toBe(10);
            expect(rect.y, 'y is set').toBe(20);
            expect(rect.width, 'width is set').toBe(100);
            expect(rect.height, 'height is set').toBe(200);
            expect(rect.minLevel, 'minLevel is set').toBe(2);
            expect(rect.maxLevel, 'maxLevel is set').toBe(5);
        });

        test('has Rect properties', function() {
            var rect = new OpenSeadragon.DisplayRect(0, 0, 50, 50, 0, 10);

            // DisplayRect has Rect-like properties but doesn't use prototype inheritance
            expect(rect instanceof OpenSeadragon.DisplayRect, 'is a DisplayRect').toBeTruthy();
            expect(typeof rect.x, 'has x property').toBe('number');
            expect(typeof rect.y, 'has y property').toBe('number');
            expect(typeof rect.width, 'has width property').toBe('number');
            expect(typeof rect.height, 'has height property').toBe('number');
            expect(rect.x, 'x is correct').toBe(0);
            expect(rect.y, 'y is correct').toBe(0);
            expect(rect.width, 'width is correct').toBe(50);
            expect(rect.height, 'height is correct').toBe(50);
            expect(rect.minLevel, 'minLevel is correct').toBe(0);
            expect(rect.maxLevel, 'maxLevel is correct').toBe(10);
        });
    });

})();
