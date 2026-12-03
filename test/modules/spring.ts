import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global Util, console */

describe("spring", function() {

    let originalNow;
    let now;

    beforeEach(function () {
        now = 0;
        originalNow = OpenSeadragon.now;

        OpenSeadragon.now = function() {
            return now;
        };
    });

    afterEach(function () {
        OpenSeadragon.now = originalNow;
    });

    test('regular spring', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const spring = new OpenSeadragon.Spring({
            initial: 5,
            animationTime: 1,
            springStiffness: 0.000001
        });

        expect(spring.current.value, 'initial current value').toBe(5);
        expect(spring.target.value, 'initial target value').toBe(5);

        spring.springTo(6);
        expect(spring.current.value, 'current value after springTo').toBe(5);
        expect(spring.target.value, 'target value after springTo').toBe(6);

        now = 500;
        spring.update();
        Util.assessNumericValue(spring.current.value, 5.5, 0.00001, 'current value after first update');
        expect(spring.target.value, 'target value after first update').toBe(6);

        now = 1000;
        spring.update();
        expect(spring.current.value, 'current value after second update').toBe(6);
        expect(spring.target.value, 'target value after second update').toBe(6);

        done();
        await finished;
    });

    test('exponential spring', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        const spring = new OpenSeadragon.Spring({
            exponential: true,
            initial: 1,
            animationTime: 1,
            springStiffness: 0.000001
        });

        expect(spring.current.value, 'initial current value').toBe(1);
        expect(spring.target.value, 'initial target value').toBe(1);

        spring.springTo(2);
        expect(spring.current.value, 'current value after springTo').toBe(1);
        expect(spring.target.value, 'target value after springTo').toBe(2);

        now = 500;
        spring.update();
        Util.assessNumericValue(spring.current.value, 1.41421, 0.00001, 'current value after first update');
        expect(spring.target.value, 'target value after first update').toBe(2);

        now = 1000;
        spring.update();
        expect(spring.current.value, 'current value after second update').toBe(2);
        expect(spring.target.value, 'target value after second update').toBe(2);

        done();
        await finished;
    });

});
