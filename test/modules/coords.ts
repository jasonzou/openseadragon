import { describe, expect, test } from "vitest";
import {
    constrainAxis, homeZoom, imageToViewportDelta, imageToViewportZoom, pixelFromPoint, pointFromPixel,
    positiveModulo, rotationStart, viewportToImageDelta, viewportToImageZoom
} from "../../src/internal/coords";

// A seeded generator, so a failure can be reproduced.
function random(seed: number) {
    return function() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
    };
}

describe('coords', function() {
    test('constrainAxis: the visibilityRatio cases', function() {
        // Visible range smaller than the content, inside it: unchanged.
        expect(constrainAxis(20, 50, 0, 100, 1)).toStrictEqual({ start: 20, constrained: false });
        // Past the end: moved back so that the whole range is on the content.
        expect(constrainAxis(80, 50, 0, 100, 1)).toStrictEqual({ start: 50, constrained: true });
        // Before the start: moved forward.
        expect(constrainAxis(-30, 50, 0, 100, 1)).toStrictEqual({ start: 0, constrained: true });
        // With ratio 0.5, half the range may leave the content.
        expect(constrainAxis(-25, 50, 0, 100, 0.5)).toStrictEqual({ start: -25, constrained: false });
        expect(constrainAxis(-26, 50, 0, 100, 0.5)).toStrictEqual({ start: -25, constrained: true });
        // Range larger than the content: the threshold is a share of the content.
        expect(constrainAxis(-100, 300, 0, 100, 1)).toStrictEqual({ start: -100, constrained: false });
        expect(constrainAxis(-250, 300, 0, 100, 1)).toStrictEqual({ start: -200, constrained: true });
        // A ratio above 1 centers the range on the content.
        expect(constrainAxis(10, 50, 0, 100, 2.5)).toStrictEqual({ start: 25, constrained: true });
    });

    test('constrainAxis matches the viewport.js code bit for bit', function() {
        const next = random(42);
        for (let i = 0; i < 2000; i++) {
            const start = next() * 400 - 200;
            const size = next() * 300;
            const contentStart = next() * 100 - 50;
            const contentSize = next() * 300;
            const ratio = next() * 1.5;

            // viewport.js _applyBoundaryConstraints, one axis.
            let x = start;
            let constrained = false;
            const boundsRight = start + size;
            const contentRight = contentStart + contentSize;
            const threshold = size > contentSize ? ratio * contentSize : ratio * size;
            const leftDx = contentStart - boundsRight + threshold;
            const rightDx = contentRight - start - threshold;
            if (threshold > contentSize) {
                x += (leftDx + rightDx) / 2;
                constrained = true;
            } else if (rightDx < 0) {
                x += rightDx;
                constrained = true;
            } else if (leftDx > 0) {
                x += leftDx;
                constrained = true;
            }

            expect(constrainAxis(start, size, contentStart, contentSize, ratio)).toStrictEqual({ start: x, constrained });
        }
    });

    test('homeZoom: fit or fill, divided by the content width', function() {
        // Content twice as wide as the viewer.
        expect(homeZoom(2, 1, false, 1)).toBe(1);
        expect(homeZoom(2, 1, true, 1)).toBe(2);
        // Content half as wide.
        expect(homeZoom(0.5, 1, false, 1)).toBe(0.5);
        expect(homeZoom(0.5, 1, true, 1)).toBe(1);
        expect(homeZoom(0.5, 1, false, 2)).toBe(0.25);
    });

    test('positiveModulo and rotationStart: the short way round', function() {
        expect(positiveModulo(-90, 360)).toBe(270);
        expect(positiveModulo(725, 360)).toBe(5);
        // 350 → 10 goes forward through 360: start at -10.
        expect(rotationStart(350, 10)).toBe(-10);
        // 10 → 350 goes back through 0: start at 370.
        expect(rotationStart(10, 350)).toBe(370);
        // Within 180: start where it is (in the target's turn).
        expect(rotationStart(0, 90)).toBe(0);
        expect(rotationStart(720, 90)).toBe(0);
        expect(rotationStart(45, 765)).toBe(765);
    });

    test('pixelFromPoint and pointFromPixel are inverses, and match the Point arithmetic', function() {
        const next = random(7);
        for (let i = 0; i < 500; i++) {
            const point = new OpenSeadragon.Point(next() * 4 - 2, next() * 4 - 2);
            const topLeft = new OpenSeadragon.Point(next() - 0.5, next() - 0.5);
            const scale = 100 + next() * 1000;
            const margins = new OpenSeadragon.Point(next() * 50, next() * 50);

            const pixel = point.minus(topLeft).times(scale).plus(margins);
            expect(pixelFromPoint(point.x, topLeft.x, scale, margins.x), 'x').toBe(pixel.x);
            expect(pixelFromPoint(point.y, topLeft.y, scale, margins.y), 'y').toBe(pixel.y);

            const back = pixel.minus(margins).divide(scale).plus(topLeft);
            expect(pointFromPixel(pixel.x, topLeft.x, scale, margins.x), 'back x').toBe(back.x);
            expect(pointFromPixel(pixel.x, topLeft.x, scale, margins.x), 'round trip').toBeCloseTo(point.x, 10);
        }
    });

    test('image and viewport deltas and zooms', function() {
        // A 2000px wide image shown 1 unit wide.
        expect(viewportToImageDelta(0.5, 2000, 1)).toBe(1000);
        expect(imageToViewportDelta(1000, 2000, 1)).toBe(0.5);
        expect(viewportToImageDelta(0.5, 2000, 2)).toBe(500);
        expect(imageToViewportDelta(500, 2000, 2)).toBe(0.5);

        // A 1000px container: viewport zoom 1 shows the image at half size.
        expect(viewportToImageZoom(1, 1000, 2000, 1)).toBe(0.5);
        expect(imageToViewportZoom(0.5, 1000, 2000, 1)).toBe(1);
        expect(viewportToImageZoom(3, 1000, 2000, 2)).toBe(3 * ((1000 / 2000) * 2));
        expect(imageToViewportZoom(3, 1000, 2000, 2)).toBe(3 * ((2000 / 1000) / 2));
    });
});
