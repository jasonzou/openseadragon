import { afterEach, describe, expect, test } from "vitest";

describe('ButtonGroup', function() {
    const State = OpenSeadragon.ButtonState;
    const imageBase = '/build/openseadragon/images/zoomin_';
    let groups: OpenSeadragon.ButtonGroup[] = [];

    // types/index.d.ts declares neither the options group/labelText/thresholds
    // nor emulateEnter/emulateLeave (used by the Viewer), and `buttons` is
    // required there.
    type Group = OpenSeadragon.ButtonGroup & {
        labelText: string;
        emulateEnter(): void;
        emulateLeave(): void;
    };

    function makeButton(tooltip = 'b') {
        return new OpenSeadragon.Button({
            tooltip,
            srcRest: imageBase + 'rest.png',
            srcGroup: imageBase + 'grouphover.png',
            srcHover: imageBase + 'hover.png',
            srcDown: imageBase + 'pressed.png'
        });
    }

    function makeGroup(options: object): Group {
        const group = new OpenSeadragon.ButtonGroup(options as { buttons: OpenSeadragon.Button[] }) as Group;
        groups.push(group);
        return group;
    }

    afterEach(function() {
        for (const group of groups) {
            if (group.element) {
                group.destroy();
            }
        }
        groups = [];
    });

    test('defaults: a div holding the buttons, the viewer thresholds, a tracker on the div', function() {
        const buttons = [makeButton('one'), makeButton('two')];
        const group = makeGroup({ buttons });
        expect(group.element.tagName, 'a div').toBe('DIV');
        expect(group.element.style.display, 'inline-block').toBe('inline-block');
        expect(group.element.style.touchAction, 'no touch action').toBe('none');
        expect(Array.from(group.element.children), 'the button elements, in order').toStrictEqual(buttons.map(b => b.element));
        expect(group.buttons, 'the buttons').toStrictEqual(buttons);
        expect(group.buttons, 'in a copied array').not.toBe(buttons);
        expect(group.clickTimeThreshold, 'clickTimeThreshold').toBe(OpenSeadragon.DEFAULT_SETTINGS.clickTimeThreshold);
        expect(group.clickDistThreshold, 'clickDistThreshold').toBe(OpenSeadragon.DEFAULT_SETTINGS.clickDistThreshold);
        expect(group.labelText, 'labelText').toBe('');

        expect(group.tracker, 'a MouseTracker').toBeInstanceOf(OpenSeadragon.MouseTracker);
        expect(group.tracker.element, 'on the group element').toBe(group.element);
        expect(group.tracker.userData, 'userData').toBe('ButtonGroup.tracker');
        expect(group.tracker.clickTimeThreshold, 'tracker clickTimeThreshold').toBe(group.clickTimeThreshold);
    });

    test('works without buttons, and takes the thresholds from the options', function() {
        const group = makeGroup({ clickTimeThreshold: 50, clickDistThreshold: 3, labelText: 'Paging' });
        expect(group.buttons, 'no buttons').toStrictEqual([]);
        expect(group.element.children.length, 'empty').toBe(0);
        expect(group.tracker.clickTimeThreshold, 'clickTimeThreshold').toBe(50);
        expect(group.tracker.clickDistThreshold, 'clickDistThreshold').toBe(3);
        expect(group.labelText, 'labelText').toBe('Paging');
    });

    test('uses a given element', function() {
        const element = document.createElement('span');
        const button = makeButton();
        const group = makeGroup({ buttons: [button], element });
        expect(group.element, 'the element').toBe(element);
        expect(button.element.parentNode, 'the button is added').toBe(element);
        expect(element.style.display, 'inline-block').toBe('inline-block');
    });

    test('with options.group the buttons are not added and the element is not styled', function() {
        const button = makeButton();
        const group = makeGroup({ buttons: [button], group: true });
        expect(group.element.children.length, 'no buttons added').toBe(0);
        expect(group.element.style.display, 'display left alone').toBe('');
        expect(group.element.style.touchAction, 'touch action still set').toBe('none');
        expect(group.buttons, 'still listed').toStrictEqual([button]);

        // Pinned, not fixed: destroy() removes each button element from the
        // group element, where options.group never put them, so it throws.
        expect(() => group.destroy(), 'destroy throws').toThrow(/removeChild/);
        groups.splice(groups.indexOf(group), 1);
    });

    test('addButton lists the button and appends its element', function() {
        const group = makeGroup({ buttons: [makeButton('one')] });
        const added = makeButton('two');
        expect(group.addButton(added), 'returns nothing').toBe(undefined);
        expect(group.buttons[1], 'listed').toBe(added);
        expect(group.element.lastChild, 'appended').toBe(added.element);
    });

    test('entering the group raises every button to GROUP, leaving returns them to REST', function() {
        const buttons = [makeButton('one'), makeButton('two')];
        const group = makeGroup({ buttons });
        expect(buttons.map(b => b.currentState), 'at rest').toStrictEqual([State.REST, State.REST]);

        group.emulateEnter();
        expect(buttons.map(b => b.currentState), 'entered').toStrictEqual([State.GROUP, State.GROUP]);

        group.emulateLeave();
        expect(buttons.map(b => b.currentState), 'left').toStrictEqual([State.REST, State.REST]);

        // A button added later is notified too.
        const added = makeButton('three');
        group.addButton(added);
        group.tracker.enterHandler({ eventSource: group.tracker } as unknown as OpenSeadragon.EnterLeaveMouseTrackerEvent);
        expect(added.currentState, 'the added button').toBe(State.GROUP);
    });

    test('leaving while a pointer is pressed inside keeps the group state', function() {
        const button = makeButton();
        const group = makeGroup({ buttons: [button] });
        group.emulateEnter();
        group.tracker.leaveHandler({ eventSource: group.tracker, insideElementPressed: true } as unknown as OpenSeadragon.EnterLeaveMouseTrackerEvent);
        expect(button.currentState, 'still GROUP').toBe(State.GROUP);
        group.tracker.leaveHandler({ eventSource: group.tracker, insideElementPressed: false } as unknown as OpenSeadragon.EnterLeaveMouseTrackerEvent);
        expect(button.currentState, 'REST').toBe(State.REST);
    });

    test('destroy removes and destroys every button, then its tracker', function() {
        const buttons = [makeButton('one'), makeButton('two')];
        const elements = buttons.map(b => b.element);
        const group = makeGroup({ buttons });
        const tracker = group.tracker;
        const element = group.element;

        group.destroy();
        expect(group.buttons.length, 'no buttons').toBe(0);
        expect(element.children.length, 'elements removed').toBe(0);
        expect(elements.every(e => e.parentNode === null), 'detached').toBe(true);
        expect(buttons.map(b => b.element), 'buttons destroyed').toStrictEqual([null, null]);
        expect(tracker.element, 'tracker destroyed').toBe(null);
        expect(group.element, 'element released').toBe(null);
    });
});
