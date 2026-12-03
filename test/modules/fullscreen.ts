import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { detectFullScreenApi, type PrefixedFullScreenDocument } from "../../src/fullscreen";
/* global testLog */

// Chromium has the standard (unprefixed) API, so these tests cover that
// branch of the detection; the stubs below stand in for the browser's
// full screen machinery, which a headless page cannot enter.
describe('fullscreen', function() {
    const restore: Array<() => void> = [];

    // Replaces a member of an object for the current test.
    function stub<T extends object>(target: T, key: string, value: unknown) {
        const own = Object.getOwnPropertyDescriptor(target, key);
        Object.defineProperty(target, key, { configurable: true, writable: true, value });
        restore.push(() => {
            if (own) {
                Object.defineProperty(target, key, own);
            } else {
                delete (target as Record<string, unknown>)[key];
            }
        });
    }

    const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

    beforeEach(function() {
        testLog.reset();
    });

    afterEach(function() {
        while (restore.length) {
            restore.pop()();
        }
    });

    test('detects the standard API', function() {
        expect(OpenSeadragon.supportsFullScreen, 'supported').toBe(true);
        expect(OpenSeadragon.fullScreenEventName, 'change event').toBe('fullscreenchange');
        expect(OpenSeadragon.fullScreenErrorEventName, 'error event').toBe('fullscreenerror');
    });

    test('getFullScreenElement and isFullScreen follow document.fullscreenElement', function() {
        expect(OpenSeadragon.getFullScreenElement(), 'nothing in full screen').toBe(null);
        expect(OpenSeadragon.isFullScreen(), 'not full screen').toBe(false);

        const element = document.createElement('div');
        stub(document, 'fullscreenElement', element);
        expect(OpenSeadragon.getFullScreenElement(), 'the full screen element').toBe(element);
        expect(OpenSeadragon.isFullScreen(), 'full screen').toBe(true);
    });

    test('requestFullScreen asks the element and logs a refusal', async function() {
        const calls: string[] = [];
        const element = {
            requestFullscreen() {
                calls.push('request');
                return Promise.reject('denied');
            }
        };
        await OpenSeadragon.requestFullScreen(element as unknown as HTMLElement);
        expect(calls, 'element asked once').toStrictEqual(['request']);
        expect(testLog.error.contains('["Fullscreen request failed: ","denied"]'), 'refusal logged').toBe(true);
    });

    test('exitFullScreen asks the document and logs a failure', async function() {
        let calls = 0;
        stub(document, 'exitFullscreen', () => {
            calls++;
            return Promise.reject('not in full screen');
        });
        expect(OpenSeadragon.exitFullScreen(), 'returns nothing').toBe(undefined);
        await nextTask();
        expect(calls, 'document asked once').toBe(1);
        expect(testLog.error.contains('["Error while exiting fullscreen: ","not in full screen"]'), 'failure logged').toBe(true);
    });

    test('cancelFullScreen is deprecated and exits', async function() {
        let calls = 0;
        stub(document, 'exitFullscreen', () => {
            calls++;
            return Promise.resolve();
        });
        OpenSeadragon.cancelFullScreen();
        await nextTask();
        expect(calls, 'exited').toBe(1);
        expect(testLog.error.contains('["cancelFullScreen is deprecated. Use exitFullScreen instead."]'), 'deprecation logged').toBe(true);
    });

    test('the namespace members are those of fullScreenApi', function() {
        const api = OpenSeadragon.fullScreenApi;
        expect(Object.keys(api).sort(), 'members').toStrictEqual(['cancelFullScreen', 'exitFullScreen', 'fullScreenErrorEventName',
            'fullScreenEventName', 'getFullScreenElement', 'isFullScreen', 'requestFullScreen', 'supportsFullScreen']);
        for (const key of Object.keys(api)) {
            expect(OpenSeadragon[key], key).toBe(api[key]);
        }
    });

    test('without an API, nothing is supported', function() {
        const api = detectFullScreenApi({});
        expect([api.supportsFullScreen, api.fullScreenEventName, api.fullScreenErrorEventName], 'unsupported').toStrictEqual([false, '', '']);
        expect([api.getFullScreenElement(), api.isFullScreen()], 'never full screen').toStrictEqual([null, false]);
        expect(api.requestFullScreen(document.createElement('div')), 'request does nothing').toBe(undefined);
        expect(api.exitFullScreen(), 'exit does nothing').toBe(undefined);
    });

    // One prefixed API per row: the document's exit method and element
    // property, the element's request method, and the event prefix.
    const prefixes: Array<[string, string, string, string, string]> = [
        ['IE 11', 'msExitFullscreen', 'msFullscreenElement', 'msRequestFullscreen', 'MSFullscreen'],
        ['recent WebKit', 'webkitExitFullscreen', 'webkitFullscreenElement', 'webkitRequestFullscreen', 'webkitfullscreen'],
        ['old WebKit', 'webkitCancelFullScreen', 'webkitCurrentFullScreenElement', 'webkitRequestFullScreen', 'webkitfullscreen'],
        ['Firefox', 'mozCancelFullScreen', 'mozFullScreenElement', 'mozRequestFullScreen', 'mozfullscreen']
    ];
    prefixes.forEach(([browser, exit, current, request, events]) => {
        test('detects the ' + browser + ' API', function() {
            const calls: string[] = [];
            const doc = {
                [exit]() {
                    calls.push('exit');
                },
                [current]: null
            } as PrefixedFullScreenDocument;
            const element = { [request]: () => calls.push('request') } as unknown as Element;
            const api = detectFullScreenApi(doc);

            expect(api.supportsFullScreen, 'supported').toBe(true);
            const ms = events === 'MSFullscreen';
            expect(api.fullScreenEventName, 'change event').toBe(events + (ms ? 'Change' : 'change'));
            expect(api.fullScreenErrorEventName, 'error event').toBe(events + (ms ? 'Error' : 'error'));
            expect(api.isFullScreen(), 'not full screen').toBe(false);
            doc[current] = element;
            expect(api.getFullScreenElement(), 'the full screen element').toBe(element);
            expect(api.isFullScreen(), 'full screen').toBe(true);

            api.requestFullScreen(element);
            api.exitFullScreen();
            api.cancelFullScreen();
            expect(calls, 'request, exit, exit').toStrictEqual(['request', 'exit', 'exit']);
            expect(testLog.error.contains('["cancelFullScreen is deprecated. Use exitFullScreen instead."]'), 'deprecation logged').toBe(true);
        });
    });

    test('the standard API wins over a prefixed one', function() {
        const api = detectFullScreenApi({
            exitFullscreen: () => Promise.resolve(),
            webkitExitFullscreen() {}
        });
        expect(api.fullScreenEventName, 'standard event').toBe('fullscreenchange');
    });
});
