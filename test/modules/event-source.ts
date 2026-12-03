import { beforeEach, describe, expect, test } from "vitest";
/* global $, TouchUtil, Util, testLog */

describe('EventSource', function() {
    let context, result=[], eName = "test", eventCounter = 0, finished = false;

    function evaluateTest(e) {
        if (finished) return;
        finished = true;
        expect.soft(JSON.stringify(result), e.message).toBe(JSON.stringify(e.expected));
        e.done();
    }

    function executor(i, ms?) {
        if (ms === undefined) return function (e) {
            eventCounter++;
            result.push(i);
            if (eventCounter === context.numberOfHandlers(eName)) {
                evaluateTest(e);
            }
        };

        return function (e) {
            return new Promise<void>(function (resolve) {
                setTimeout(function () {
                    eventCounter++;
                    result.push(i);
                    if (eventCounter === context.numberOfHandlers(eName)) {
                        evaluateTest(e);
                    }
                    resolve();
                }, ms);
            });
        }
    }

    function runTest(e, async=false) {
        context.raiseEvent(eName, e);
    }

    function runTestAwaiting(e, async=false) {
        context.raiseEventAwaiting(eName, e);
    }

    beforeEach(function () {
        context = new OpenSeadragon.EventSource();
        eventCounter = 0;
        result = [];
        finished = false;
    });

    // ----------
    test('EventSource: no events', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, evaluateTest);
        runTest({
            done,
            expected: [],
            message: 'No handlers registered - arrays should be empty.'
        });
        await promise;
    });

    test('EventSource: simple callbacks order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1));
        context.addHandler(eName, executor(2));
        context.addHandler(eName, executor(3));
        runTest({
            done,
            expected: [1, 2, 3],
            message: 'Simple callback order should follow [1,2,3].'
        });
        await promise;
    });

    test('EventSource: priority callbacks order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1), undefined, 20);
        context.addHandler(eName, executor(2), undefined, 124);
        context.addHandler(eName, executor(3), undefined, -5);
        context.addHandler(eName, executor(4));
        context.addHandler(eName, executor(5), undefined, -2);
        runTest({
            done,
            expected: [2, 1, 4, 5, 3],
            message: 'Prioritized callback order should follow [2,1,4,5,3].'
        });
        await promise;
    });

    test('EventSource: async non-synchronized order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1, 5));
        context.addHandler(eName, executor(2, 50));
        context.addHandler(eName, executor(3));
        context.addHandler(eName, executor(4));
        runTest({
            done,
            expected: [3, 4, 1, 2],
            message: 'Async callback order should follow [3,4,1,2].'
        });
        await promise;
    });

    test('EventSource: async non-synchronized priority order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1, 5));
        context.addHandler(eName, executor(2, 50), undefined, -100);
        context.addHandler(eName, executor(3), undefined, -500);
        context.addHandler(eName, executor(4), undefined, 675);
        runTest({
            done,
            expected: [4, 3, 1, 2],
            message: 'Async callback order with priority should follow [4,3,1,2]. Async functions do not respect priority.'
        });
        await promise;
    });

    test('EventSource: async synchronized order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1, 5));
        context.addHandler(eName, executor(2, 50));
        context.addHandler(eName, executor(3));
        context.addHandler(eName, executor(4));
        runTestAwaiting({
            waitForPromiseHandlers: true,
            done,
            expected: [1, 2, 3, 4],
            message: 'Async callback order should follow [1,2,3,4], since it is synchronized.'
        });
        await promise;
    });

    test('EventSource: async synchronized priority order', async function() {
        const { promise, resolve: done } = Promise.withResolvers<void>();
        context.addHandler(eName, executor(1, 5));
        context.addHandler(eName, executor(2), undefined, -500);
        context.addHandler(eName, executor(3, 50), undefined, -200);
        context.addHandler(eName, executor(4), undefined, 675);
        runTestAwaiting({
            waitForPromiseHandlers: true,
            done,
            expected: [4, 1, 3, 2],
            message: 'Async callback order with priority should follow [4,1,3,2], since priority is respected when synchronized.'
        });
        await promise;
    });

    test('keeps the ES5 shape the mixins rely on', function() {
        const EventSource = OpenSeadragon.EventSource;
        expect(Object.keys(EventSource.prototype).sort(), 'methods are own enumerable prototype members').toStrictEqual([
            'addHandler', 'addOnceHandler', 'allowEventHandler', 'getAwaitingHandler', 'getHandler', 'numberOfHandlers',
            'raiseEvent', 'raiseEventAwaiting', 'rejectEventHandler', 'removeAllHandlers', 'removeHandler'
        ]);

        // The mixin pattern of Button, World, TileSource...: call the
        // constructor on the instance, copy the prototype with $.extend.
        function Mixed(this: Record<string, unknown>) {
            (EventSource as unknown as () => void).call(this);
        }
        OpenSeadragon.extend(Mixed.prototype, EventSource.prototype);
        const mixed = new Mixed();
        expect([mixed.events, mixed._rejectedEventList], 'fields set through call').toStrictEqual([{}, {}]);
        const seen = [];
        mixed.addHandler('ping', event => seen.push(event.eventSource === mixed));
        mixed.raiseEvent('ping', {});
        expect(seen, 'handled, with the mixed object as source').toStrictEqual([true]);
        expect(testLog.warn.contains('Could not copy inherited property'), 'nothing inherited').toBe(false);
    });
});
