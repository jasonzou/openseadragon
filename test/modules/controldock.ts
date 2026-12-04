import { beforeEach, describe, expect, test } from "vitest";
import { Dom } from "../helpers/dom";

function makeDock(options: OpenSeadragon.ControlDockOptions): OpenSeadragon.ControlDock {
    return new OpenSeadragon.ControlDock(options);
}

describe('ControlDock', function() {
    const Anchor = OpenSeadragon.ControlAnchor;
    let host: HTMLElement;

    beforeEach(function() {
        host = Dom.appendTo('<div id="dock-host"></div>', '#test-fixture');
    });

    function button(id?: string) {
        const element = document.createElement('button');
        if (id) {
            element.id = id;
            host.appendChild(element);
        }
        return element;
    }

    test('without an element: a detached container with the four layout corners', function() {
        const dock = makeDock({});
        expect(dock.container.tagName, 'a div').toBe('DIV');
        expect(dock.container.parentNode, 'not attached').toBe(null);
        expect(dock.id, 'generated id').toMatch(/^controldock-\d+-\d+$/);
        expect(dock.controls.length, 'no controls').toBe(0);

        const corners = ['topleft', 'topright', 'bottomright', 'bottomleft'];
        expect(Array.from(dock.container.children), 'corner order').toStrictEqual(corners.map(name => dock.controls[name]));
        const sides: Record<string, string[]> = {
            topleft: ['top', 'left'], topright: ['top', 'right'],
            bottomright: ['bottom', 'right'], bottomleft: ['bottom', 'left']
        };
        for (const name of corners) {
            const style = dock.controls[name].style;
            expect(style.position, name + ' position').toBe('absolute');
            for (const side of ['top', 'right', 'bottom', 'left']) {
                expect(style.getPropertyValue(side), name + ' ' + side).toBe(sides[name].includes(side) ? '0px' : '');
            }
        }
        expect(Object.keys(dock.controls), 'the corners are named properties, not items').toStrictEqual(corners);
        expect(dock.container.onsubmit.call(dock.container, new SubmitEvent('submit')), 'submit is disabled').toBe(false);
    });

    test('works without options', function() {
        const dock = new OpenSeadragon.ControlDock();
        expect(dock.controls.length, 'no controls').toBe(0);
    });

    test('with an element: the container fills it, a static element becomes relative', function() {
        const dock = makeDock({ element: 'dock-host' });
        expect(dock.element, 'the id is resolved').toBe(host);
        expect(dock.container.parentNode, 'attached').toBe(host);
        expect(host.style.position, 'static → relative').toBe('relative');
        expect(dock.container.style.width, 'width').toBe('100%');
        expect(dock.container.style.height, 'height').toBe('100%');

        const positioned = Dom.appendTo('<div style="position: absolute"></div>', '#test-fixture');
        makeDock({ element: positioned });
        expect(positioned.style.position, 'a positioned element is kept').toBe('absolute');
    });

    test('options are deep-copied onto the dock', function() {
        const container = document.createElement('div');
        const extra = { nested: { a: 1 } };
        const dock = makeDock({ id: 'mine', container, extra });
        expect(dock.id, 'id').toBe('mine');
        expect(dock.container, 'a given container is used').toBe(container);
        expect((dock as unknown as { extra: typeof extra }).extra, 'copied').toStrictEqual(extra);
        expect((dock as unknown as { extra: typeof extra }).extra, 'deep-copied').not.toBe(extra);
    });

    test('addControl puts each anchor in its corner, with its styles', function() {
        const dock = makeDock({ element: host });
        const cases: [OpenSeadragon.ControlAnchor, HTMLElement, Record<string, string>][] = [
            [Anchor.TOP_LEFT, dock.controls.topleft, { position: 'relative', paddingLeft: '0px', paddingTop: '0px' }],
            [Anchor.TOP_RIGHT, dock.controls.topright, { position: 'relative', paddingRight: '0px', paddingTop: '0px' }],
            [Anchor.BOTTOM_RIGHT, dock.controls.bottomright, { position: 'relative', paddingRight: '0px', paddingBottom: '0px' }],
            [Anchor.BOTTOM_LEFT, dock.controls.bottomleft, { position: 'relative', paddingLeft: '0px', paddingBottom: '0px' }],
            [Anchor.ABSOLUTE, dock.container, { margin: '0px', padding: '0px' }],
            [Anchor.NONE, dock.container, { margin: '0px', padding: '0px' }],
            [99 as OpenSeadragon.ControlAnchor, dock.container, { margin: '0px', padding: '0px' }]
        ];
        for (const [anchor, corner, styles] of cases) {
            const element = button();
            element.style.padding = '5px';
            element.style.margin = '5px';
            dock.addControl(element, { anchor });
            const control = dock.controls[dock.controls.length - 1];
            expect(control, anchor + ': a Control').toBeInstanceOf(OpenSeadragon.Control);
            expect(control.element, anchor + ': its element').toBe(element);
            expect(control.anchor, anchor + ': its anchor').toBe(anchor);
            expect(control.wrapper.parentNode, anchor + ': in its corner').toBe(corner);
            expect(element.style.display, anchor + ': shown inline').toBe('inline-block');
            for (const [name, value] of Object.entries(styles)) {
                expect(element.style[name as 'position'], anchor + ': ' + name).toBe(value);
            }
        }
        expect(dock.controls.length, 'all added').toBe(cases.length);
    });

    test('addControl takes an id, and ignores an element it already has', function() {
        const dock = makeDock({});
        const element = button('dock-button');
        dock.addControl('dock-button', { anchor: Anchor.TOP_LEFT });
        expect(dock.controls[0].element, 'resolved').toBe(element);
        expect(dock.addControl(element, { anchor: Anchor.BOTTOM_LEFT }), 'returns nothing').toBe(undefined);
        expect(dock.controls.length, 'not added twice').toBe(1);
        expect(dock.controls[0].anchor, 'the first one stays').toBe(Anchor.TOP_LEFT);
    });

    test('the right corners put new controls first', function() {
        const dock = makeDock({});
        const first = button();
        const second = button();
        dock.addControl(first, { anchor: Anchor.TOP_RIGHT });
        dock.addControl(second, { anchor: Anchor.TOP_RIGHT });
        expect(dock.controls.topright.firstChild, 'the newest first').toBe(dock.controls[1].wrapper);
        dock.addControl(button(), { anchor: Anchor.TOP_LEFT });
        dock.addControl(button(), { anchor: Anchor.TOP_LEFT });
        expect(dock.controls.topleft.lastChild, 'left corners append').toBe(dock.controls[3].wrapper);
    });

    test('removeControl destroys the control and is chainable', function() {
        // In the document, so that the id resolves.
        const dock = makeDock({ element: host });
        const kept = button();
        const removed = button('dock-removed');
        dock.addControl(kept, { anchor: Anchor.TOP_LEFT });
        dock.addControl(removed, { anchor: Anchor.TOP_LEFT });
        const wrapper = dock.controls[1].wrapper;

        expect(dock.removeControl('dock-removed'), 'chainable').toBe(dock);
        expect(dock.controls.length, 'one left').toBe(1);
        expect(dock.controls[0].element, 'the other one').toBe(kept);
        expect(wrapper.parentNode, 'wrapper detached').toBe(null);
        expect(removed.parentNode, 'element out of the wrapper').toBe(null);

        expect(dock.removeControl(document.createElement('div')), 'an unknown element: chainable').toBe(dock);
        expect(dock.controls.length, 'nothing removed').toBe(1);
    });

    test('clearControls destroys every control and is chainable', function() {
        const dock = makeDock({});
        const wrappers = [Anchor.TOP_LEFT, Anchor.BOTTOM_RIGHT, Anchor.NONE].map(anchor => {
            dock.addControl(button(), { anchor });
            return dock.controls[dock.controls.length - 1].wrapper;
        });
        expect(dock.clearControls(), 'chainable').toBe(dock);
        expect(dock.controls.length, 'empty').toBe(0);
        expect(wrappers.every(wrapper => wrapper.parentNode === null), 'all detached').toBe(true);
        expect(dock.controls.topleft, 'the corners stay').toBeInstanceOf(HTMLElement);
    });

    test('areControlsEnabled is true while any control is visible; setControlsEnabled sets all', function() {
        const dock = makeDock({});
        expect(dock.areControlsEnabled(), 'no controls').toBe(false);
        dock.addControl(button(), { anchor: Anchor.TOP_LEFT });
        dock.addControl(button(), { anchor: Anchor.ABSOLUTE });
        expect(dock.areControlsEnabled(), 'visible').toBe(true);

        expect(dock.setControlsEnabled(false), 'chainable').toBe(dock);
        expect(dock.controls.map(control => control.wrapper.style.display), 'hidden').toStrictEqual(['none', 'none']);
        expect(dock.areControlsEnabled(), 'none visible').toBe(false);

        dock.controls[1].setVisible(true);
        expect(dock.areControlsEnabled(), 'one is enough').toBe(true);

        dock.setControlsEnabled(true);
        expect(dock.controls.map(control => control.wrapper.style.display), 'shown per anchor').toStrictEqual(['inline-block', 'block']);
    });

    test('works as a mixin: called on another object and copied with $.extend (the Viewer pattern)', function() {
        function Host(this: Record<string, unknown>, options: OpenSeadragon.ControlDockOptions) {
            OpenSeadragon.ControlDock.call(this as unknown as OpenSeadragon.ControlDock, options);
        }
        OpenSeadragon.extend(Host.prototype, OpenSeadragon.ControlDock.prototype);
        const methods = ['addControl', 'removeControl', 'clearControls', 'areControlsEnabled', 'setControlsEnabled'];
        for (const name of methods) {
            expect(Host.prototype[name], name + ' copied').toBe(OpenSeadragon.ControlDock.prototype[name as 'addControl']);
        }
        const mixed = new (Host as unknown as new (options: OpenSeadragon.ControlDockOptions) => OpenSeadragon.ControlDock)({ element: host });
        expect(mixed.container.parentNode, 'container attached').toBe(host);
        const element = button();
        mixed.addControl(element, { anchor: Anchor.BOTTOM_LEFT });
        expect(mixed.controls[0].wrapper.parentNode, 'works').toBe(mixed.controls.bottomleft);
        expect(mixed.setControlsEnabled(false), 'chainable on the host').toBe(mixed);
    });

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        // ControlAnchor: the runtime values (the published enum numbered
        // BOTTOM_LEFT/BOTTOM_RIGHT the other way round), not frozen.
        expect({ ...Anchor }, 'values').toStrictEqual({
            NONE: 0, TOP_LEFT: 1, TOP_RIGHT: 2, BOTTOM_RIGHT: 3, BOTTOM_LEFT: 4, ABSOLUTE: 5
        });
        expect(Object.isFrozen(Anchor), 'not frozen, as before').toBe(false);

        const shapes: [Function, string[]][] = [
            [OpenSeadragon.Control, ['destroy', 'isVisible', 'setVisible', 'setOpacity']],
            [OpenSeadragon.ControlDock, ['addControl', 'removeControl', 'clearControls', 'areControlsEnabled', 'setControlsEnabled']]
        ];
        for (const [Ctor, methods] of shapes) {
            expect(Object.keys(Ctor.prototype), Ctor.name + ': enumerable methods').toStrictEqual(methods);
            expect(Ctor.prototype.constructor, Ctor.name + ': prototype.constructor (was Object)').toBe(Ctor);
            expect(Object.getOwnPropertyDescriptor(Ctor.prototype, 'constructor').enumerable,
                Ctor.name + ': constructor not enumerable').toBe(false);
        }

        // Callable without `new`, as Viewer does with ControlDock.
        const target = {} as OpenSeadragon.ControlDock;
        OpenSeadragon.ControlDock.call(target, { id: 'called' });
        expect(target.id, 'ControlDock.call').toBe('called');
        expect(target.controls.topleft, 'corners').toBeInstanceOf(HTMLElement);

        const wrapped = {} as OpenSeadragon.Control;
        const container = document.createElement('div');
        OpenSeadragon.Control.call(wrapped, button(), { anchor: Anchor.TOP_LEFT }, container);
        expect(wrapped.wrapper.parentNode, 'Control.call').toBe(container);
    });
});
