import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { appendTo } from "../helpers/dom";

// Direct tests of MouseTracker's DOM event paths that the viewer-level tests
// (events, navigator, cooperative gestures) do not reach: keyboard, context
// menu, double click, the legacy wheel and touch events, pointer capture
// (real and emulated), pointer out and cancel, and two-pointer moves.
describe('MouseTracker', function() {
    const MT = OpenSeadragon.MouseTracker;
    let element: HTMLElement;
    let trackers: OpenSeadragon.MouseTracker[] = [];
    let saved: { events: string[]; wheel: string; capture: boolean; pointerEvents: boolean };

    beforeEach(function() {
        element = appendTo(
            '<div style="position: absolute; left: 10px; top: 20px; width: 100px; height: 100px"></div>',
            '#test-fixture');
        saved = {
            events: MT.subscribeEvents.slice(), wheel: MT.wheelEventName,
            capture: MT.havePointerCapture, pointerEvents: MT.havePointerEvents
        };
        // test/helpers/legacy.mouse.shim forces the legacy mouse model for the other
        // files; these tests use the pointer event model a current browser gets.
        MT.subscribeEvents.length = 0;
        MT.subscribeEvents.push("click", "dblclick", "keydown", "keyup", "keypress", "focus", "blur", "contextmenu", "wheel",
            "pointerenter", "pointerleave", "pointerover", "pointerout", "pointerdown", "pointerup", "pointermove",
            "pointercancel", "gotpointercapture", "lostpointercapture");
        MT.wheelEventName = "wheel";
        MT.havePointerEvents = true;
        MT.havePointerCapture = true;
    });

    afterEach(function() {
        for (const tracker of trackers) {
            tracker.destroy();
        }
        trackers = [];
        MT.subscribeEvents.length = 0;
        MT.subscribeEvents.push(...saved.events);
        MT.wheelEventName = saved.wheel;
        MT.havePointerCapture = saved.capture;
        MT.havePointerEvents = saved.pointerEvents;
    });

    function track(options: Partial<OpenSeadragon.MouseTrackerOptions>): OpenSeadragon.MouseTracker {
        const tracker = new MT(Object.assign({ element, userData: 'ud' }, options) as OpenSeadragon.MouseTrackerOptions);
        trackers.push(tracker);
        return tracker;
    }

    // The position of a client point relative to the element, as the tracker computes it.
    function relative(x: number, y: number) {
        return new OpenSeadragon.Point(x, y).minus(OpenSeadragon.getElementOffset(element));
    }

    function key(type: string, keyCode: number, init: KeyboardEventInit = {}) {
        const event = new KeyboardEvent(type, Object.assign({ bubbles: true, cancelable: true }, init));
        Object.defineProperty(event, 'keyCode', { value: keyCode });
        return event;
    }

    function pointer(type: string, init: PointerEventInit = {}) {
        return new PointerEvent(type, Object.assign({
            pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true,
            clientX: 30, clientY: 50, button: 0, buttons: 0
        }, init));
    }

    test('the default handlers are no-ops on the prototype; unset options are null on the instance', function() {
        const names = ['preProcessEventHandler', 'contextMenuHandler', 'enterHandler', 'leaveHandler', 'exitHandler',
            'overHandler', 'outHandler', 'pressHandler', 'nonPrimaryPressHandler', 'releaseHandler',
            'nonPrimaryReleaseHandler', 'moveHandler', 'scrollHandler', 'clickHandler', 'dblClickHandler', 'dragHandler',
            'dragEndHandler', 'pinchHandler', 'stopHandler', 'keyDownHandler', 'keyUpHandler', 'keyHandler',
            'focusHandler', 'blurHandler'];
        const tracker = track({});
        for (const name of names) {
            const handler = MT.prototype[name];
            expect(typeof handler, name + ' on the prototype').toBe('function');
            expect(handler.call(tracker, {}), name + ' does nothing').toBe(undefined);
            expect(tracker[name], name + ' unset: null on the instance').toBe(null);
        }
    });

    test('keydown and keyup: handler arguments; preventDefault from the handler or the preprocessor', function() {
        const calls = [];
        const tracker = track({
            keyDownHandler: (event) => {
                calls.push(event);
                event.preventDefault = event.keyCode === 65;
            },
            keyUpHandler: (event) => {
                calls.push(event);
            }
        });

        const down = key('keydown', 65, { ctrlKey: true, shiftKey: true });
        element.dispatchEvent(down);
        expect(calls[0], 'keydown arguments').toMatchObject({
            eventSource: tracker, keyCode: 65, ctrl: true, shift: true, alt: false, meta: false,
            originalEvent: down, userData: 'ud'
        });
        expect(down.defaultPrevented, 'the handler prevented the default').toBe(true);

        const up = key('keyup', 66, { altKey: true, metaKey: true });
        element.dispatchEvent(up);
        expect(calls[1], 'keyup arguments').toMatchObject({ keyCode: 66, alt: true, meta: true, preventDefault: false });
        expect(up.defaultPrevented, 'not prevented').toBe(false);

        // The preprocessor can skip the handler and prevent the default itself.
        tracker.preProcessEventHandler = (info) => {
            info.preventGesture = true;
            info.preventDefault = true;
        };
        const skippedDown = key('keydown', 67);
        const skippedUp = key('keyup', 67);
        element.dispatchEvent(skippedDown);
        element.dispatchEvent(skippedUp);
        expect(calls.length, 'no handler call').toBe(2);
        expect([skippedDown.defaultPrevented, skippedUp.defaultPrevented], 'prevented by the preprocessor').toStrictEqual([true, true]);
    });

    test('contextmenu: the position relative to the element; preventDefault from the handler', function() {
        const calls = [];
        track({
            contextMenuHandler: (event) => {
                calls.push(event);
                event.preventDefault = true;
            }
        });
        const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 60 });
        element.dispatchEvent(event);
        expect(calls.length, 'one call').toBe(1);
        expect(calls[0].position, 'position').toStrictEqual(relative(40, 60));
        expect(calls[0].originalEvent, 'originalEvent').toBe(event);
        expect(event.defaultPrevented, 'prevented').toBe(true);

        // Without a handler nothing is prevented.
        trackers.pop().destroy();
        track({});
        const unhandled = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        element.dispatchEvent(unhandled);
        expect(unhandled.defaultPrevented, 'not prevented').toBe(false);
    });

    test('dblclick is preprocessed: its default is prevented when there is a dblClickHandler', function() {
        const seen = [];
        track({
            dblClickHandler: () => undefined,
            preProcessEventHandler: (info) => {
                seen.push([info.eventType, info.preventDefault, info.isCancelable]);
            }
        });
        const event = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
        element.dispatchEvent(event);
        expect(seen, 'preprocessed as dblclick').toStrictEqual([['dblclick', true, true]]);
        expect(event.defaultPrevented, 'prevented').toBe(true);

        trackers.pop().destroy();
        track({});
        const unhandled = new MouseEvent('dblclick', { bubbles: true, cancelable: true });
        element.dispatchEvent(unhandled);
        expect(unhandled.defaultPrevented, 'no handler: not prevented').toBe(false);
    });

    test('legacy wheel events are turned into wheel events', function() {
        MT.wheelEventName = 'mousewheel';
        MT.subscribeEvents.push('mousewheel', 'DOMMouseScroll', 'MozMousePixelScroll');
        const calls = [];
        track({
            scrollHandler: (event) => {
                calls.push(event);
                event.preventDefault = true;
            }
        });

        function legacy(type: string, props: Record<string, number | boolean>) {
            const event = new Event(type, { bubbles: true, cancelable: true });
            Object.assign(event, { clientX: 35, clientY: 45 });
            for (const name of Object.keys(props)) {
                Object.defineProperty(event, name, { value: props[name] });
            }
            element.dispatchEvent(event);
            return event;
        }

        // mousewheel: deltaY = -wheelDelta / pixelsPerWheelLine; up is scroll 1.
        const up = legacy('mousewheel', { wheelDelta: 120, shiftKey: true });
        expect(calls[0], 'mousewheel').toMatchObject({ scroll: 1, shift: true, pointerType: 'mouse', originalEvent: up });
        expect(up.defaultPrevented, 'prevented').toBe(true);

        // Other legacy events read detail.
        MT.wheelEventName = 'DOMMouseScroll';
        legacy('DOMMouseScroll', { detail: 3 });
        expect(calls[1].scroll, 'DOMMouseScroll down').toBe(-1);
        legacy('MozMousePixelScroll', { detail: 0 });
        expect(calls[2].scroll, 'no delta').toBe(0);
    });

    test('gotpointercapture and lostpointercapture mark the tracked pointer captured or not', function() {
        const tracker = track({ pressHandler: () => undefined, releaseHandler: () => undefined });
        element.dispatchEvent(pointer('pointerdown', { buttons: 1 }));
        const gPoint = tracker.getActivePointersListByType('mouse').getById(1);
        expect(gPoint, 'tracked').toBeTruthy();

        element.dispatchEvent(pointer('gotpointercapture'));
        expect(gPoint.captured, 'captured').toBe(true);
        element.dispatchEvent(pointer('lostpointercapture'));
        expect(gPoint.captured, 'released').toBe(false);

        // Captures of other elements are ignored.
        const other = appendTo('<div></div>', '#test-fixture');
        element.appendChild(other);
        other.dispatchEvent(pointer('gotpointercapture'));
        expect(gPoint.captured, 'still released').toBe(false);
    });

    test('losecapture (legacy) releases the mouse pointer', function() {
        MT.subscribeEvents.push('losecapture');
        const tracker = track({ pressHandler: () => undefined });
        // The legacy mouse pointer, as the legacy mouse events track it.
        const list = tracker.getActivePointersListByType('mouse');
        const gPoint = { id: MT.mousePointerId, type: 'mouse', captured: true } as unknown as OpenSeadragon.GesturePoint;
        list.add(gPoint);
        list.captureCount = 1;
        const seen = [];
        tracker.preProcessEventHandler = (info) => seen.push(info.eventType);
        element.dispatchEvent(new Event('losecapture', { bubbles: true }));
        expect(seen, 'preprocessed as lostpointercapture').toStrictEqual(['lostpointercapture']);
        expect(gPoint.captured, 'released').toBe(false);
        expect(list.captureCount, 'capture count').toBe(0);
    });

    test('pointerout calls outHandler with the pointer state', function() {
        const calls = [];
        const tracker = track({ outHandler: (event) => calls.push(event), pressHandler: () => undefined });
        const out = pointer('pointerout', { clientX: 70, clientY: 80 });
        element.dispatchEvent(out);
        expect(calls[0], 'an untracked pointer').toMatchObject({
            eventSource: tracker, pointerType: 'mouse', position: relative(70, 80), buttons: 0,
            insideElementPressed: false, buttonDownAny: false, isTouchEvent: false, originalEvent: out, userData: 'ud'
        });

        element.dispatchEvent(pointer('pointerdown', { buttons: 1 }));
        element.dispatchEvent(pointer('pointerout', { buttons: 1 }));
        expect(calls[1], 'a pressed, tracked pointer').toMatchObject({ insideElementPressed: true, buttons: 1, buttonDownAny: true });
    });

    test('pointercancel stops tracking the pointer', function() {
        const tracker = track({ pressHandler: () => undefined });
        element.dispatchEvent(pointer('pointerdown', { pointerType: 'pen', pointerId: 5, buttons: 1 }));
        expect(tracker.getActivePointerCount(), 'tracked').toBe(1);
        const seen = [];
        tracker.preProcessEventHandler = (info) => seen.push([info.eventType, info.isCancelable]);
        element.dispatchEvent(pointer('pointercancel', { pointerType: 'pen', pointerId: 5 }));
        expect(seen, 'preprocessed').toStrictEqual([['pointercancel', false]]);
        expect(tracker.getActivePointerCount(), 'no longer tracked').toBe(0);
        // An unknown pointer is ignored.
        element.dispatchEvent(pointer('pointercancel', { pointerId: 9 }));
        expect(tracker.getActivePointerCount(), 'still none').toBe(0);
    });

    test('emulated capture: moves on the document reach the tracker until the release', function() {
        MT.havePointerCapture = false;
        const calls = [];
        track({
            pressHandler: (event) => calls.push(['press', event.position]),
            dragHandler: (event) => calls.push(['drag', event.delta]),
            releaseHandler: (event) => calls.push(['release', event.insideElementReleased])
        });
        element.dispatchEvent(pointer('pointerdown', { buttons: 1, clientX: 30, clientY: 50 }));
        // Dispatched on the document: only the capture-phase listeners on it see these.
        document.dispatchEvent(pointer('pointermove', { buttons: 1, clientX: 300, clientY: 50 }));
        element.dispatchEvent(pointer('pointerup', { clientX: 300, clientY: 50 }));
        expect(calls.map(call => call[0]), 'press, drag, release').toStrictEqual(['press', 'drag', 'release']);
        expect(calls[1][1], 'drag delta').toStrictEqual(new OpenSeadragon.Point(270, 0));
        // No pointerleave arrived, so the tracker still thinks the pointer is inside.
        expect(calls[2][1], 'insideElementReleased').toBe(true);

        // After the release the document listeners are gone.
        document.dispatchEvent(pointer('pointermove', { buttons: 1, clientX: 310, clientY: 50 }));
        expect(calls.length, 'no more calls').toBe(3);
    });

    test('emulated capture: a pointerup whose target is not the element still releases', function() {
        MT.havePointerCapture = false;
        const calls = [];
        track({
            pressHandler: () => calls.push('press'),
            dragHandler: () => calls.push('drag'),
            releaseHandler: () => calls.push('release')
        });
        element.dispatchEvent(pointer('pointerdown', { buttons: 1, clientX: 30, clientY: 50 }));
        document.dispatchEvent(pointer('pointermove', { buttons: 1, clientX: 40, clientY: 50 }));
        // Capture-phase document listener sees this; target is document, not the element.
        document.dispatchEvent(pointer('pointerup', { clientX: 40, clientY: 50 }));
        expect(calls, 'press, drag, release').toStrictEqual(['press', 'drag', 'release']);

        document.dispatchEvent(pointer('pointermove', { buttons: 1, clientX: 50, clientY: 50 }));
        expect(calls.length, 'document listeners removed').toBe(3);
    });

    test('two touch pointers: moves are reported at their center, and pinches', function() {
        const moves = [];
        const pinches = [];
        track({
            pressHandler: () => undefined,
            moveHandler: (event) => moves.push(event),
            pinchHandler: (event) => pinches.push(event)
        });
        const touch = (type: string, id: number, x: number, y: number, buttons = 1) =>
            element.dispatchEvent(pointer(type, { pointerType: 'touch', pointerId: id, isPrimary: id === 2, clientX: x, clientY: y, buttons }));
        touch('pointerdown', 2, 20, 40);
        touch('pointerdown', 3, 60, 40);
        touch('pointermove', 3, 80, 40);
        expect(moves.length, 'one move').toBe(1);
        expect(moves[0], 'at the center of the two contacts').toMatchObject({ pointerType: 'touch', isTouchEvent: true, position: relative(50, 40) });
        expect(pinches.length, 'one pinch').toBe(1);
        expect(pinches[0], 'pinch distances').toMatchObject({ distance: 60, pointerType: 'touch' });
        expect(pinches[0].center, 'pinch center').toStrictEqual(relative(50, 40));
        touch('pointerup', 2, 20, 40, 0);
        touch('pointerup', 3, 80, 40, 0);
    });

    test('legacy touch events: touchmove moves the contact and touchcancel drops it', function() {
        MT.subscribeEvents.push('touchstart', 'touchmove', 'touchend', 'touchcancel', 'gesturestart', 'gesturechange');
        const drags = [];
        const tracker = track({ pressHandler: () => undefined, dragHandler: (event) => drags.push(event) });

        const makeTouch = (x: number, y: number) => new Touch({ identifier: 7, target: element, clientX: x, clientY: y, pageX: x, pageY: y });
        const touchEvent = (type: string, touch: Touch, active: Touch[]) =>
            new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [touch], touches: active, targetTouches: active });

        const start = makeTouch(30, 50);
        element.dispatchEvent(touchEvent('touchstart', start, [start]));
        expect(tracker.getActivePointersListByType('touch').getLength(), 'tracked').toBe(1);

        const moved = makeTouch(45, 50);
        element.dispatchEvent(touchEvent('touchmove', moved, [moved]));
        expect(drags.length, 'dragged').toBe(1);
        expect(drags[0].delta, 'delta').toStrictEqual(new OpenSeadragon.Point(15, 0));

        element.dispatchEvent(touchEvent('touchcancel', moved, []));
        expect(tracker.getActivePointersListByType('touch').getLength(), 'dropped').toBe(0);

        // Safari's gesture events are cancelled so that the page does not zoom.
        for (const type of ['gesturestart', 'gesturechange']) {
            const gesture = new Event(type, { bubbles: true, cancelable: true });
            element.dispatchEvent(gesture);
            expect(gesture.defaultPrevented, type).toBe(true);
        }
    });

    test('cooperative gestures: a two-finger touchmove is cancelled, a one-finger one is not', function() {
        track({ cooperativeGestureHandling: true });
        const one = new Touch({ identifier: 1, target: element, clientX: 1, clientY: 1 });
        const two = new Touch({ identifier: 2, target: element, clientX: 2, clientY: 2 });
        const single = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [one], changedTouches: [one] });
        element.dispatchEvent(single);
        expect(single.defaultPrevented, 'one finger').toBe(false);
        const double = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [one, two], changedTouches: [two] });
        element.dispatchEvent(double);
        expect(double.defaultPrevented, 'two fingers').toBe(true);
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const keys = Object.keys(MT.prototype);
        for (const name of ['destroy', 'isTracking', 'setTracking', 'setCooperativeGestureHandling',
            'getActivePointersListByType', 'getActivePointerCount', 'pressHandler', 'blurHandler']) {
            expect(keys, name + ' is an own, enumerable member').toContain(name);
        }
        for (const name of ['hasGestureHandlers', 'hasScrollHandler']) {
            const descriptor = Object.getOwnPropertyDescriptor(MT.prototype, name);
            expect(descriptor && descriptor.enumerable, name + ' enumerable').toBe(true);
            expect(typeof descriptor.get, name + ' getter').toBe('function');
        }
        expect(Object.keys(MT.GesturePointList.prototype), 'GesturePointList methods').toEqual(expect.arrayContaining(
            ['getLength', 'asArray', 'add', 'removeById', 'getByIndex', 'getById', 'getPrimary', 'addContact', 'removeContact']));
        expect(typeof MT.gesturePointVelocityTracker.addPoint, 'the velocity tracker').toBe('function');
    });

    test('an apply + $.extend subclass (the plugin pattern) works, accessors included', function() {
        function MyTracker(this: OpenSeadragon.MouseTracker, options: OpenSeadragon.MouseTrackerOptions) {
            (MT as unknown as (this: OpenSeadragon.MouseTracker, options: OpenSeadragon.MouseTrackerOptions) => void)
                .call(this, options);
        }
        OpenSeadragon.extend(MyTracker.prototype, MT.prototype);
        const clicks = [];
        const mine = new (MyTracker as unknown as new (options: OpenSeadragon.MouseTrackerOptions) => OpenSeadragon.MouseTracker)(
            { element, clickHandler: (event) => clicks.push(event) });
        trackers.push(mine);
        expect([mine.hasGestureHandlers, mine.hasScrollHandler], 'the copied accessors').toStrictEqual([true, false]);
        expect(mine.isTracking(), 'tracking').toBe(true);
        element.dispatchEvent(pointer('pointerdown', { buttons: 1 }));
        element.dispatchEvent(pointer('pointerup'));
        expect(clicks.length, 'a click').toBe(1);
        expect(clicks[0].eventSource, 'from the subclass instance').toBe(mine);
    });

    test('the deprecated positional constructor', function() {
        const tracker = new MT(element, 123, 4);
        trackers.push(tracker);
        expect([tracker.element, tracker.clickTimeThreshold, tracker.clickDistThreshold]).toStrictEqual([element, 123, 4]);
    });
});
