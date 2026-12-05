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

    test('legacy ( initialValue, config ) constructor', function() {
        const Spring = OpenSeadragon.Spring as unknown as new (initial?: number, config?: { springStiffness: number; animationTime: number }) => OpenSeadragon.Spring;

        const configured = new Spring(3, { springStiffness: 2, animationTime: 0.5 });
        expect(configured.current.value, 'initial value').toBe(3);
        expect([configured.springStiffness, configured.animationTime], 'config').toStrictEqual([2, 0.5]);

        const defaults = new Spring(7);
        expect(defaults.current.value, 'initial value without config').toBe(7);
        expect([defaults.springStiffness, defaults.animationTime], 'default config').toStrictEqual([5, 1.5]);

        expect(new Spring().current.value, 'no arguments: linear springs start at 1').toBe(1);
    });

    test('options are copied onto the spring and exponential is consumed', function() {
        const options = { initial: 2, animationTime: 1, springStiffness: 3, exponential: true };
        const spring = new OpenSeadragon.Spring(options);

        expect([spring.springStiffness, spring.animationTime], 'copied options').toStrictEqual([3, 1]);
        expect('exponential' in options, 'exponential is deleted from the caller\'s options').toBe(false);
        expect(spring.current.time, 'times come from OpenSeadragon.now()').toBe(0);
    });

    test('resetTo jumps without animating', function() {
        const spring = new OpenSeadragon.Spring({ initial: 1, animationTime: 1, springStiffness: 5 });
        now = 250;
        spring.resetTo(4);

        expect([spring.start.value, spring.current.value, spring.target.value], 'all values').toStrictEqual([4, 4, 4]);
        expect([spring.start.time, spring.current.time, spring.target.time], 'all times').toStrictEqual([250, 250, 250]);
        expect(spring.update(), 'nothing left to animate').toBe(false);
        expect(spring.isAtTargetValue(), 'at target').toBe(true);
    });

    test('update at rest skips the clock and springTo starts from now', function() {
        const spring = new OpenSeadragon.Spring({ initial: 1, animationTime: 1, springStiffness: 5 });
        let nowCalls = 0;
        OpenSeadragon.now = function() {
            nowCalls += 1;
            return now;
        };

        now = 100;
        expect(spring.update(), 'already at rest').toBe(false);
        expect(nowCalls, 'idle update does not call now()').toBe(0);
        expect(spring.current.time, 'current.time stays at construction time').toBe(0);

        now = 500;
        spring.springTo(3);
        expect(spring.start.time, 'springTo stamps a fresh start.time').toBe(500);
        expect(spring.target.time, 'target.time is start plus animationTime').toBe(1500);
        expect(nowCalls, 'springTo reads now() once').toBe(1);

        now = 1000;
        expect(spring.update(), 'animating').toBe(true);
        expect(nowCalls, 'animating update reads now()').toBe(2);
    });

    test('shiftBy moves start and target, keeping the animation going', function() {
        const spring = new OpenSeadragon.Spring({ initial: 0, animationTime: 1, springStiffness: 0.000001 });
        spring.springTo(10);
        spring.shiftBy(5);

        expect([spring.start.value, spring.target.value], 'shifted').toStrictEqual([5, 15]);
        now = 500;
        expect(spring.update(), 'still animating').toBe(true);
        Util.assessNumericValue(spring.current.value, 10, 0.0001, 'half way between the shifted ends');
        expect(spring.isAtTargetValue(), 'not at target yet').toBe(false);
    });

    test('setExponential switches the interpolation', function() {
        const spring = new OpenSeadragon.Spring({ initial: 1, animationTime: 1, springStiffness: 0.000001 });
        spring.setExponential(true);
        spring.springTo(4);
        now = 500;
        spring.update();
        Util.assessNumericValue(spring.current.value, 2, 0.0001, 'geometric midpoint of 1 and 4');

        spring.setExponential(false);
        spring.resetTo(1);
        spring.springTo(4);
        now = 1000;
        spring.update();
        Util.assessNumericValue(spring.current.value, 2.5, 0.0001, 'arithmetic midpoint once linear again');
    });

    test('keeps the ES5 runtime shape legacy code relies on', function() {
        const Spring = OpenSeadragon.Spring;
        expect(typeof Spring, 'a constructor function').toBe('function');
        expect(Object.keys(Spring.prototype).sort(), 'public methods are own enumerable prototype members')
            .toStrictEqual(['isAtTargetValue', 'resetTo', 'setExponential', 'shiftBy', 'springTo', 'update']);
        const self = {} as Record<string, unknown>;
        expect(() => (Spring as unknown as (options: object) => void).call(self, { initial: 2, animationTime: 1, springStiffness: 5 }),
            'callable without new').not.toThrow();
        expect(self.springStiffness, 'fields set through call').toBe(5);
    });
});
