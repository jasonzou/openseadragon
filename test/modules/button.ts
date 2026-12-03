import { afterEach, describe, expect, test } from "vitest";
describe('Button', function() {
    const imageBase = '/build/openseadragon/images/zoomin_';
    let button;
    let pageStyle;

    function makeButton(options?) {
        button = new OpenSeadragon.Button(Object.assign({
            tooltip: 'Zoom in',
            srcRest: imageBase + 'rest.png',
            srcGroup: imageBase + 'grouphover.png',
            srcHover: imageBase + 'hover.png',
            srcDown: imageBase + 'pressed.png'
        }, options));
        document.getElementById('test-fixture').appendChild(button.element);
        return button;
    }

    afterEach(function () {
        if (button) {
            button.destroy();
        }
        button = null;
        if (pageStyle) {
            pageStyle.remove();
            pageStyle = null;
        }
    });

    test('disable and enable toggle aria-disabled', function () {
        makeButton();

        expect(button.isDisabled(), 'starts enabled').toBeFalsy();
        expect(button.element.hasAttribute('aria-disabled'), 'no aria-disabled while enabled').toBeFalsy();

        button.disable();
        expect(button.isDisabled(), 'isDisabled after disable()').toBeTruthy();
        expect(button.element.getAttribute('aria-disabled'), 'aria-disabled set').toBe('true');
        expect(button.element.disabled, 'native disabled not set on an OSD-created element').toBeFalsy();

        button.enable();
        expect(button.isDisabled(), 'isDisabled false after enable()').toBeFalsy();
        expect(button.element.hasAttribute('aria-disabled'), 'aria-disabled removed').toBeFalsy();
    });

    test('disable keeps native disabled on a page-supplied element', function () {
        const element = document.createElement('button');
        makeButton({ element: element });

        button.disable();
        expect(element.disabled, 'native disabled set').toBeTruthy();
        expect(element.getAttribute('aria-disabled'), 'aria-disabled set').toBe('true');

        button.enable();
        expect(element.disabled, 'native disabled cleared').toBeFalsy();
    });

    test('page-supplied element that starts disabled reports disabled', function () {
        const element = document.createElement('button');
        element.disabled = true;
        makeButton({ element: element });
        expect(button.isDisabled(), 'isDisabled true').toBeTruthy();
    });

    test('disabled button ignores state changes', function () {
        makeButton();
        button.disable();
        const state = button.currentState;

        button.notifyGroupEnter();
        expect(button.currentState, 'state unchanged while disabled').toBe(state);
    });

    test('Enter and Space raise click and release', function () {
        makeButton();
        const events = [];
        button.addHandler('click', function () {
            events.push('click');
        });
        button.addHandler('release', function () {
            events.push('release');
        });

        [13, 32, 65].forEach(function (keyCode) {
            button.element.dispatchEvent(new KeyboardEvent('keypress', {
                keyCode: keyCode,
                charCode: keyCode,
                bubbles: true,
                cancelable: true
            }));
        });

        expect(events, 'Enter and Space activate, other keys do not').toStrictEqual(['click', 'release', 'click', 'release']);
    });

    test('held Space activates once', function () {
        makeButton();
        let clicks = 0;
        button.addHandler('click', function () {
            clicks++;
        });

        [false, true, true].forEach(function (repeat) {
            button.element.dispatchEvent(new KeyboardEvent('keypress', {
                keyCode: 32,
                charCode: 32,
                repeat: repeat,
                bubbles: true,
                cancelable: true
            }));
        });

        expect(clicks, 'repeats are ignored').toBe(1);
    });

    test('native click does not raise Button events', function () {
        makeButton();
        let raised = 0;
        button.addHandler('click', function () {
            raised++;
        });
        button.addHandler('release', function () {
            raised++;
        });

        button.element.click();
        expect(raised, 'no click or release from a DOM click').toBe(0);
    });

    test('creates a non-submitting button named by its title', function () {
        const form = document.createElement('form');
        let submitted = false;
        form.addEventListener('submit', function (event) {
            submitted = true;
            event.preventDefault();
        });
        document.getElementById('test-fixture').appendChild(form);
        makeButton();
        form.appendChild(button.element);

        expect(button.element.tagName, 'element is a button').toBe('BUTTON');
        expect(button.element.type, 'type is button').toBe('button');
        expect([button.imgRest.alt, button.imgGroup.alt, button.imgHover.alt, button.imgDown.alt], 'images leave title as the name').toStrictEqual(['', '', '', '']);
        expect(button.element.title, 'title kept').toBe('Zoom in');

        button.element.click();
        expect(submitted, 'click does not submit the form').toBeFalsy();
    });

    test('page button styles do not reach the button', function () {
        pageStyle = document.createElement('style');
        pageStyle.textContent = 'button { padding: 20px; margin: 8px; background: red; ' +
            'border: 3px solid blue; border-radius: 9px; min-width: 80px; ' +
            'transform: scale(2); transition: opacity 1s; }';
        document.head.appendChild(pageStyle);
        makeButton();

        const computed = getComputedStyle(button.element);
        expect(computed.paddingTop, 'padding reset').toBe('0px');
        expect(computed.marginTop, 'margin reset').toBe('0px');
        expect(computed.borderTopWidth, 'border reset').toBe('0px');
        expect(computed.borderTopLeftRadius, 'radius reset').toBe('0px');
        expect(computed.minWidth, 'min-width reset').toBe('0px');
        expect(computed.backgroundColor, 'background reset').toBe('rgba(0, 0, 0, 0)');
        expect(computed.transform, 'transform reset').toBe('none');
        expect(computed.transitionDuration, 'transition reset').toBe('0s');
    });

    test('disabled button stays focusable', function () {
        makeButton();
        button.disable();
        button.element.focus();
        expect(document.activeElement, 'focus kept while disabled').toBe(button.element);
    });

    test('disabled button raises focus but not click', function () {
        makeButton();
        button.disable();
        const events = [];
        ['focus', 'click', 'release'].forEach(function (name) {
            button.addHandler(name, function () {
                events.push(name);
            });
        });

        button.element.focus();
        button.element.dispatchEvent(new KeyboardEvent('keypress', {
            keyCode: 13,
            charCode: 13,
            bubbles: true,
            cancelable: true
        }));
        expect(events, 'only focus raised').toStrictEqual(['focus']);
    });

    test('page-supplied element is left as it is', function () {
        const element = document.createElement('div');
        makeButton({ element: element });
        expect(button.element, 'element used as given').toBe(element);
        expect(element.hasAttribute('aria-label'), 'no aria-label added').toBeFalsy();
    });

});
