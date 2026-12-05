import { describe, expect, test } from "vitest";
import { Profiler } from "../../src/profiler";

// The profiler is deliberately not part of the bundle (src/index.ts does not
// import it), so it is imported directly here.

describe('Profiler', function() {

    test('one update is counted, with consistent min/avg/max and no idle time yet', function() {
        const profiler = new Profiler();
        profiler.beginUpdate();
        profiler.endUpdate();

        expect(profiler.numUpdates, 'one update').toBe(1);
        expect(profiler.midUpdate, 'not updating anymore').toBe(false);
        expect(profiler.lastBeginTime, 'begin time set').not.toBe(null);
        expect(profiler.lastEndTime, 'end time set').not.toBe(null);
        expect(profiler.minUpdateTime, 'min = avg').toBe(profiler.avgUpdateTime);
        expect(profiler.avgUpdateTime, 'avg = max').toBe(profiler.maxUpdateTime);
        expect(profiler.avgUpdateTime, 'a real duration').toBeGreaterThanOrEqual(0);
        expect(profiler.minIdleTime, 'no idle time measured yet').toBe(Infinity);
        expect(profiler.avgIdleTime, 'no idle time averaged yet').toBe(0);
    });

    test('beginning while an update runs ends that update first', function() {
        const profiler = new Profiler();
        profiler.beginUpdate();
        profiler.beginUpdate();

        expect(profiler.numUpdates, 'the first update was ended').toBe(1);
        expect(profiler.midUpdate, 'the second update is running').toBe(true);

        profiler.endUpdate();
        expect(profiler.numUpdates, 'two updates').toBe(2);
    });

    test('ending without a running update does nothing', function() {
        const profiler = new Profiler();
        profiler.endUpdate();

        expect(profiler.numUpdates, 'nothing counted').toBe(0);
        expect(profiler.midUpdate, 'still idle').toBe(false);
    });

    test('idle time is measured between updates', function() {
        const profiler = new Profiler();
        profiler.beginUpdate();
        profiler.endUpdate();
        profiler.beginUpdate();
        profiler.endUpdate();

        expect(profiler.numUpdates, 'two updates').toBe(2);
        expect(profiler.minIdleTime, 'one idle measurement: min = avg').toBe(profiler.avgIdleTime);
        expect(profiler.avgIdleTime, 'avg = max').toBe(profiler.maxIdleTime);
        expect(profiler.avgIdleTime, 'a real duration').toBeGreaterThanOrEqual(0);
    });

    test('the first begin does not compute idle time against a missing end', function() {
        const profiler = new Profiler();
        profiler.beginUpdate();

        expect(profiler.avgIdleTime, 'no NaN from null lastEndTime').toBe(0);
        expect(profiler.minIdleTime, 'still untouched').toBe(Infinity);
    });

    test('clearProfile resets every field', function() {
        const profiler = new Profiler();
        profiler.beginUpdate();
        profiler.endUpdate();
        profiler.beginUpdate();
        profiler.endUpdate();
        profiler.clearProfile();

        expect(profiler.midUpdate).toBe(false);
        expect(profiler.numUpdates).toBe(0);
        expect(profiler.lastBeginTime).toBe(null);
        expect(profiler.lastEndTime).toBe(null);
        expect(profiler.minUpdateTime).toBe(Infinity);
        expect(profiler.avgUpdateTime).toBe(0);
        expect(profiler.maxUpdateTime).toBe(0);
        expect(profiler.minIdleTime).toBe(Infinity);
        expect(profiler.avgIdleTime).toBe(0);
        expect(profiler.maxIdleTime).toBe(0);
    });
});
