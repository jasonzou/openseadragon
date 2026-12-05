// Drop-in replacement for jquery.simulate's mouse/focus events used by the
// tests. jquery.simulate dispatches MouseEvents with clientX/clientY, a button,
// relatedTarget and override pageX/pageY getters; mirror that contract so OSD's
// MouseTracker sees the same event data (src/mousetracker.js reads pageX/pageY,
// clientX/clientY, button and pointerId).
export type SimulatedMouseInit = MouseEventInit & {
    pageX?: number;
    pageY?: number;
    relatedTarget?: EventTarget | null;
};

const isMouseType = (type: string): boolean => /^(mouse|click|dblclick)/.test(type);

export function simulateMouse(target: Element, type: string, init: SimulatedMouseInit = {}): Event {
    const { pageX, pageY, ...mouseInit } = init;
    let event: Event;

    if (isMouseType(type)) {
        const relatedTarget = "relatedTarget" in mouseInit ? mouseInit.relatedTarget : document.body.parentNode;
        event = new MouseEvent(type, {
            bubbles: true,
            // jquery.simulate makes mousemove non-cancelable so it does not
            // interfere with dragging; every other mouse type is cancelable.
            cancelable: type !== "mousemove",
            view: window,
            detail: 0,
            screenX: 0,
            screenY: 0,
            clientX: 1,
            clientY: 1,
            button: 0,
            relatedTarget: relatedTarget as EventTarget | null,
            ...mouseInit
        });
        // MouseEvent.prototype.pageX/pageY are computed from clientX/clientY in
        // Chromium, but jquery.simulate let callers override them explicitly.
        if (pageX !== undefined) {
            Object.defineProperty(event, "pageX", { value: pageX, configurable: true });
        }
        if (pageY !== undefined) {
            Object.defineProperty(event, "pageY", { value: pageY, configurable: true });
        }
    } else if (type === "focus" || type === "blur") {
        // A plain bubbling Event, which reaches listeners without moving the
        // focus; call element.focus()/blur() to move it (jquery.simulate did).
        event = new Event(type, { bubbles: true, cancelable: false });
    } else {
        event = new Event(type, { bubbles: true, cancelable: true });
    }

    target.dispatchEvent(event);
    return event;
}

export function simulateMice(target: Element, type: string, init: SimulatedMouseInit = {}): Element {
    simulateMouse(target, type, init);
    return target;
}

window.simulateMouse = simulateMouse;
window.simulateMice = simulateMice;
