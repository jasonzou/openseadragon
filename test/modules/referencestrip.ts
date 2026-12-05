import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global testLog */

describe('ReferenceStrip', function() {
    let viewer;

    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();
    });

    afterEach(function () {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------
    const createViewer = function(options?) {
        options = options || {};
        viewer = OpenSeadragon(OpenSeadragon.extend({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        }, options));
    };

    // ----------
    test('basics', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        createViewer({
            sequenceMode: true,
            showReferenceStrip: true,
            tileSources: [
                '/test/data/tall.dzi',
                '/test/data/wide.dzi',
            ]
        });

        expect(viewer.referenceStrip, 'referenceStrip exists').toBeTruthy();
        done();
        await finished;
    });

    // ----------
    test('shadow dom', function() {
        if (document.head && document.head.attachShadow) {
            const shadowDiv = document.createElement('div');
            shadowDiv.attachShadow({
                mode: 'open'
            });
            shadowDiv.shadowRoot.innerHTML = `<div id="shadow-example"></div>`

            createViewer({
                element: shadowDiv.shadowRoot.querySelector('#shadow-example'),
                sequenceMode: true,
                showReferenceStrip: true,
                tileSources: [
                    '/test/data/tall.dzi',
                    '/test/data/wide.dzi'
                ]
            });

            document.getElementById("test-fixture")!.appendChild(shadowDiv);

            expect(viewer.referenceStrip, 'referenceStrip exists').toBeTruthy();
        } else {
            expect.assertions(0);
        }
    })


    // ---------- direct tests of the strip (it had only the two above) ----------

    type Strip = OpenSeadragon.ReferenceStrip;
    type Handler = (event: object) => void;

    const SOURCES = 10;

    function makeStrip(options?: object): Strip {
        Dom.setSize(document.getElementById('example'), 500, 400);
        createViewer(Object.assign({
            sequenceMode: true,
            showReferenceStrip: true,
            tileSources: Array.from({ length: SOURCES }, () => '/test/data/testpattern.dzi')
        }, options));
        return viewer.referenceStrip as Strip;
    }

    function px(value: string) {
        return Number(value.replace('px', ''));
    }

    function call(strip: Strip, name: string, event: object) {
        (strip.tracker[name as keyof OpenSeadragon.MouseTracker] as unknown as Handler)(
            Object.assign({ eventSource: strip.tracker }, event));
    }

    test('a horizontal strip: sizes, panels, anchor and the first panels loaded', function() {
        const strip = makeStrip();
        const size = OpenSeadragon.getElementSize(viewer.element);
        expect(strip.id, 'generated id').toMatch(/^referencestrip-\d+$/);
        expect(strip.element.id, 'on the element').toBe(strip.id);
        expect(strip.element.className, 'class').toBe('referencestrip');
        expect(strip.element.tabIndex, 'focusable').toBe(0);
        expect(strip.element.style.touchAction, 'no touch action').toBe('none');
        expect(strip.scroll, 'default scroll').toBe('horizontal');
        expect(strip.sizeRatio, 'default size ratio').toBe(OpenSeadragon.DEFAULT_SETTINGS.referenceStripSizeRatio);
        expect(strip.minPixelRatio, 'from the viewer').toBe(viewer.minPixelRatio);

        expect(px(strip.element.style.width), 'width: one panel per source').toBe(size.x * strip.sizeRatio * SOURCES + 12 * SOURCES);
        expect(px(strip.element.style.height), 'height').toBe(size.y * strip.sizeRatio);
        expect(strip.panelWidth, 'panelWidth').toBe(size.x * strip.sizeRatio + 8);
        expect(strip.panelHeight, 'panelHeight').toBe(size.y * strip.sizeRatio + 8);
        expect(strip.element.parentNode.parentNode, 'anchored bottom left').toBe(viewer.controls.bottomleft);

        expect(strip.panels.length, 'a panel per source').toBe(SOURCES);
        strip.panels.forEach((panel, i) => {
            expect(panel.id, 'panel id').toBe(strip.id + '-' + i);
            expect(panel.parentNode, 'in the strip').toBe(strip.element);
            expect(px(panel.style.width), 'panel width').toBe(strip.panelWidth);
            expect(panel.style.pointerEvents, 'no pointer events').toBe('none');
        });

        // Panels within the view, plus one, get a mini viewer.
        const loaded = Math.ceil(size.x / strip.panelWidth) + 1;
        expect(Object.keys(strip.miniViewers), 'mini viewers').toStrictEqual(strip.panels.slice(0, loaded).map(p => p.id));
        expect(strip.panels.map(p => p.activePanel), 'active panels')
            .toStrictEqual(strip.panels.map((p, i) => i < loaded));
        const mini = strip.miniViewers[strip.panels[0].id];
        expect(mini.drawer.getType(), 'canvas drawer').toBe('canvas');
        expect(mini.innerTracker.isTracking(), 'inner tracker off').toBe(false);
        expect(mini.canvas.style.pointerEvents, 'canvas without pointer events').toBe('none');

        expect(strip.currentPage, 'focused on the first page').toBe(0);
        expect(strip.currentSelected, 'its panel').toBe(strip.panels[0]);
        expect(strip.currentSelected.style.background, 'highlighted').toMatch(/rgb\(153, 153, 153\)/);
        expect(strip.update(), 'update: not animating').toBe(false);
    });

    test('a vertical strip and an explicit size', function() {
        let strip = makeStrip({ referenceStripScroll: 'vertical' });
        let size = OpenSeadragon.getElementSize(viewer.element);
        expect(px(strip.element.style.height), 'height: one panel per source').toBe(size.y * strip.sizeRatio * SOURCES + 12 * SOURCES);
        expect(px(strip.element.style.width), 'width').toBe(size.x * strip.sizeRatio);
        expect(strip.element.parentNode.parentNode, 'anchored top left').toBe(viewer.controls.topleft);
        expect(Object.keys(strip.miniViewers).length, 'mini viewers by height')
            .toBe(Math.ceil(size.y / strip.panelHeight) + 1);
        viewer.destroy();

        Dom.empty(document.getElementById('test-fixture'));
        Dom.appendTo('<div id="example"></div>', '#test-fixture');
        strip = makeStrip({ referenceStripWidth: 300, referenceStripHeight: 70, referenceStripSizeRatio: 0.1 });
        size = OpenSeadragon.getElementSize(viewer.element);
        expect(strip.element.style.width, 'given width').toBe('300px');
        expect(strip.element.style.height, 'given height').toBe('70px');
        expect(strip.panelWidth, 'panels still from the ratio').toBe(size.x * 0.1 + 8);
        expect(strip.element.parentNode.parentNode, 'anchored bottom left')
            .toBe(viewer.controls.bottomleft);
    });

    test('setFocus highlights the page and scrolls the strip to it', function() {
        const strip = makeStrip();
        const canvas = OpenSeadragon.getElementSize(viewer.canvas);
        const scrollWidth = px(strip.element.style.width);
        strip.setFocus(8);
        expect(strip.currentPage, 'page').toBe(8);
        expect(strip.panels[0].style.background, 'old panel reset').toMatch(/rgb\(0, 0, 0\)/);
        expect(strip.panels[8].style.background, 'new panel highlighted').toMatch(/rgb\(153, 153, 153\)/);
        const forward = Math.min(8 * (strip.panelWidth + 3), scrollWidth - canvas.x);
        expect(strip.element.style.marginLeft, 'scrolled forward').toBe(-forward + 'px');
        expect(strip.panels.every(p => p.activePanel), 'every panel loaded by now').toBe(true);

        strip.setFocus(1);
        expect(strip.element.style.marginLeft, 'scrolled back to the start').toBe('0px');

        const before = strip.element.style.marginLeft;
        strip.setFocus(1);
        expect(strip.element.style.marginLeft, 'the same page: nothing').toBe(before);
    });

    test('a quick click goes to the page under the pointer and focuses the strip', function() {
        const strip = makeStrip();
        const pages: number[] = [];
        viewer.goToPage = function(page: number) { pages.push(page); return viewer; };
        call(strip, 'clickHandler', { quick: true, position: new OpenSeadragon.Point(2.5 * (strip.panelWidth + 4), 5) });
        call(strip, 'clickHandler', { quick: false, position: new OpenSeadragon.Point(0, 0) });
        expect(pages, 'only the quick click').toStrictEqual([2]);
        expect(document.activeElement, 'focused').toBe(strip.element);
    });

    test('a vertical click picks the page by height', function() {
        const strip = makeStrip({ referenceStripScroll: 'vertical' });
        const pages: number[] = [];
        viewer.goToPage = function(page: number) { pages.push(page); return viewer; };
        call(strip, 'clickHandler', { quick: true, position: new OpenSeadragon.Point(5, 3.5 * strip.panelHeight) });
        expect(pages, 'page').toStrictEqual([3]);
    });

    test('dragging moves the strip by twice the delta, within its range', function() {
        const strip = makeStrip();
        call(strip, 'dragHandler', { delta: new OpenSeadragon.Point(10, 0) });
        expect(strip.dragging, 'dragging').toBe(true);
        expect(px(strip.element.style.marginLeft), 'not before the start').toBe(0);
        call(strip, 'dragHandler', { delta: new OpenSeadragon.Point(-10, 0) });
        expect(strip.element.style.marginLeft, 'forward').toBe('-20px');
        call(strip, 'dragHandler', { delta: new OpenSeadragon.Point(5, 0) });
        expect(strip.element.style.marginLeft, 'back').toBe('-10px');

        const vertical = makeStripAgain({ referenceStripScroll: 'vertical' });
        call(vertical, 'dragHandler', { delta: new OpenSeadragon.Point(0, -10) });
        expect(vertical.element.style.marginTop, 'down').toBe('-20px');
        call(vertical, 'dragHandler', { delta: new OpenSeadragon.Point(0, 10) });
        expect(vertical.element.style.marginTop, 'up').toBe('0px');
    });

    function makeStripAgain(options: object): Strip {
        viewer.destroy();
        Dom.empty(document.getElementById('test-fixture'));
        Dom.appendTo('<div id="example"></div>', '#test-fixture');
        return makeStrip(options);
    }

    test('the wheel scrolls by 60 pixels a step and is consumed', function() {
        const strip = makeStrip();
        const event = { scroll: 1, preventDefault: false };
        call(strip, 'scrollHandler', event);
        expect(strip.element.style.marginLeft, 'forward').toBe('-60px');
        call(strip, 'scrollHandler', { scroll: -1 });
        expect(strip.element.style.marginLeft, 'back').toBe('0px');
        call(strip, 'scrollHandler', { scroll: -1 });
        expect(strip.element.style.marginLeft, 'not before the start').toBe('0px');

        const vertical = makeStripAgain({ referenceStripScroll: 'vertical' });
        call(vertical, 'scrollHandler', { scroll: -1 });
        expect(vertical.element.style.marginTop, 'scroll up moves it up').toBe('-60px');
        call(vertical, 'scrollHandler', { scroll: 1 });
        expect(vertical.element.style.marginTop, 'scroll down').toBe('0px');
    });

    test('the preprocessor consumes wheel events only', function() {
        const strip = makeStrip();
        const wheel = { eventType: 'wheel', preventDefault: false };
        const key = { eventType: 'keydown', preventDefault: false };
        (strip.tracker.preProcessEventHandler as unknown as Handler)(wheel);
        (strip.tracker.preProcessEventHandler as unknown as Handler)(key);
        expect([wheel.preventDefault, key.preventDefault], 'consumed').toStrictEqual([true, false]);
    });

    test('arrow keys and letter keys scroll the strip; others pass through', function() {
        const strip = makeStrip();
        const keys: [string, number, string][] = [
            ['keyDownHandler', 39, '-60px'], ['keyDownHandler', 37, '0px'],
            ['keyDownHandler', 38, '-60px'], ['keyDownHandler', 40, '0px'],
            ['keyHandler', 100, '-60px'], ['keyHandler', 97, '0px'],
            ['keyHandler', 61, '-60px'], ['keyHandler', 45, '0px'],
            ['keyHandler', 119, '-60px'], ['keyHandler', 115, '0px'],
            ['keyHandler', 87, '-60px'], ['keyHandler', 83, '0px'],
            ['keyHandler', 48, '-60px']
        ];
        for (const [handler, keyCode, margin] of keys) {
            // Forward steps start at the beginning, backward ones one step in.
            strip.element.style.marginLeft = margin === '0px' ? '-60px' : '0px';
            const event = { eventSource: strip.tracker, keyCode, ctrl: false, alt: false, meta: false, preventDefault: false };
            (strip.tracker[handler as 'keyHandler'] as unknown as Handler)(event);
            expect(strip.element.style.marginLeft, handler + ' ' + keyCode).toBe(margin);
            expect(event.preventDefault, handler + ' ' + keyCode + ' consumed').toBe(true);
        }
        for (const handler of ['keyDownHandler', 'keyHandler']) {
            const other = { eventSource: strip.tracker, keyCode: 13, ctrl: false, alt: false, meta: false, preventDefault: true };
            (strip.tracker[handler as 'keyHandler'] as unknown as Handler)(other);
            expect(other.preventDefault, handler + ': another key passes').toBe(false);
            const modified = { eventSource: strip.tracker, keyCode: 39, ctrl: true, alt: false, meta: false, preventDefault: true };
            (strip.tracker[handler as 'keyHandler'] as unknown as Handler)(modified);
            expect(modified.preventDefault, handler + ': with a modifier it passes').toBe(false);
        }
    });

    test('leaving tucks half the strip away, entering shows it', function() {
        const strip = makeStrip();
        const height = OpenSeadragon.getElementSize(strip.element).y;
        call(strip, 'leaveHandler', {});
        expect(strip.element.style.marginBottom, 'half tucked').toBe('-' + height / 2 + 'px');
        call(strip, 'enterHandler', {});
        expect(strip.element.style.marginBottom, 'shown').toBe('0px');

        const vertical = makeStripAgain({ referenceStripScroll: 'vertical' });
        const width = OpenSeadragon.getElementSize(vertical.element).x;
        call(vertical, 'leaveHandler', {});
        expect(vertical.element.style.marginLeft, 'vertical: to the left').toBe('-' + width / 2 + 'px');
        call(vertical, 'enterHandler', {});
        expect(vertical.element.style.marginLeft, 'vertical: shown').toBe('0px');
    });

    test('a thumbnail URL replaces the tile source in the mini viewer', function() {
        const thumb = '/test/data/BBlue.png';
        const strip = makeStrip({
            tileSources: [
                { type: 'image', url: '/test/data/A.png', referenceStripThumbnailUrl: thumb },
                '/test/data/testpattern.dzi'
            ]
        });
        const minis = Object.keys(strip.miniViewers).map(key => strip.miniViewers[key]);
        expect(minis.length, 'both panels').toBe(2);
        expect(minis[0].tileSources, 'the thumbnail').toStrictEqual([{ type: 'image', url: thumb }]);
        expect(minis[1].tileSources, 'the source itself').toStrictEqual(['/test/data/testpattern.dzi']);
    });

    test('destroy destroys the mini viewers and removes the strip; the viewer can add it again', function() {
        const strip = makeStrip();
        const minis = Object.keys(strip.miniViewers).map(key => strip.miniViewers[key]);
        let destroyed = 0;
        for (const mini of minis) {
            const original = mini.destroy;
            mini.destroy = function() { destroyed++; return original.call(this); };
        }
        const element = strip.element;
        viewer.removeReferenceStrip();
        expect(destroyed, 'every mini viewer').toBe(minis.length);
        expect(element.isConnected, 'removed').toBe(false);
        expect(viewer.referenceStrip, 'released').toBe(null);

        viewer.addReferenceStrip();
        expect(viewer.referenceStrip, 'a new one').toBeTruthy();
        expect(viewer.referenceStrip, 'not the old one').not.toBe(strip);
    });

    test('an id resolves an existing element; a missing id throws', function() {
        makeStrip();
        const host = document.createElement('div');
        host.id = 'given-strip';
        document.getElementById('test-fixture').appendChild(host);

        const strip = new OpenSeadragon.ReferenceStrip({ id: 'given-strip', viewer });
        expect(strip.element, 'resolved').toBe(host);
        expect(host.tabIndex, 'focusable').toBe(0);
        strip.destroy();

        expect(() => new OpenSeadragon.ReferenceStrip({ id: 'missing-strip', viewer }), 'missing')
            .toThrow(/element not found/);
    });

    test('an element passed as id (referenceStripElement) is used', function() {
        makeStrip();
        const host = document.createElement('div');
        document.getElementById('test-fixture').appendChild(host);

        const strip = new OpenSeadragon.ReferenceStrip({ id: host, viewer });
        expect(strip.element, 'the given element').toBe(host);
        expect(host.id, 'got an id').toMatch(/^referencestrip-/);
        strip.destroy();
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        makeStrip();
        const Ctor = OpenSeadragon.ReferenceStrip;
        expect(Object.keys(Ctor.prototype), 'enumerable methods').toStrictEqual(['setFocus', 'update', 'destroy']);
        expect(Ctor.prototype.constructor, 'prototype.constructor (was Object)').toBe(Ctor);
        expect(Object.getOwnPropertyDescriptor(Ctor.prototype, 'constructor').enumerable, 'not enumerable').toBe(false);

        // Callable without `new`, on an object of the caller's.
        const target = Object.create(Ctor.prototype) as Strip;
        Ctor.call(target, { viewer });
        expect(target.panels.length, 'built').toBe(SOURCES);
        target.destroy();
    });
});
