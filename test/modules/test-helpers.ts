// The DOM and mouse helpers the other tests rely on (test/helpers/dom.ts and
// test/helpers/events.ts): they replaced jQuery, jQuery UI and
// jquery.simulate, and keep jQuery 1.9's numbers so the assertions written
// for jQuery still hold.
import { describe, expect, test } from "vitest";
import { Dom } from "../helpers/dom";
import { simulateMouse } from "../helpers/events";

describe("TestHelpers", function () {
    test("Dom measures like jQuery: content box, page offset, offsetParent position", function () {
        const container = Dom.appendTo('<div style="position: relative; width: 400px; height: 300px;"></div>', "#test-fixture");
        const element = Dom.appendTo(
            '<div style="position: absolute; left: 37px; top: 19px; width: 120px; height: 80px; padding: 5px; border: 2px solid black;"></div>',
            container
        );

        // Padding and border are not part of the size.
        expect(Dom.size(element)).toEqual({ width: 120, height: 80 });
        expect(Dom.position(element)).toEqual({ left: 37, top: 19 });
        const containerOffset = Dom.offset(container);
        expect(Dom.offset(element)).toEqual({ left: containerOffset.left + 37, top: containerOffset.top + 19 });

        Dom.setSize(element, 64, 48);
        expect(Dom.size(element)).toEqual({ width: 64, height: 48 });

        // A transform changes neither the size nor the position.
        element.style.transform = "scale(2) rotate(30deg)";
        expect(Dom.size(element)).toEqual({ width: 64, height: 48 });
        expect(Dom.position(element)).toEqual({ left: 37, top: 19 });
    });

    test("Dom.size of an element that is not rendered is its CSS size, as in jQuery", function () {
        const hidden = Dom.appendTo('<div style="display: none;"><div style="width: 94px; height: 31px; border: 2px solid;"></div></div>', "#test-fixture");
        expect(Dom.size(hidden.firstElementChild as HTMLElement)).toEqual({ width: 94, height: 31 });
        // A rendered element of height 0 measures 0, not its inline 100%.
        const flat = Dom.appendTo('<div><div style="width: 100%; height: 100%;"></div></div>', "#test-fixture");
        expect(Dom.size(flat.firstElementChild as HTMLElement).height).toBe(0);
    });

    test("Dom.offset is in page coordinates, so scrolling the document leaves it alone", function () {
        const element = Dom.appendTo('<div style="width: 10px; height: 10px;"></div>', "#test-fixture");
        const before = Dom.offset(element);
        document.documentElement.style.height = "20000px";
        document.documentElement.style.width = "20000px";
        try {
            Dom.scroll(document, 123, 456);
            expect(Dom.scrollPosition(document)).toEqual({ left: 123, top: 456 });
            expect(window.scrollX).toBe(123);
            expect(window.scrollY).toBe(456);
            expect(Dom.offset(element)).toEqual(before);
        } finally {
            Dom.scroll(document, 0, 0);
            document.documentElement.style.height = "";
            document.documentElement.style.width = "";
        }
    });

    test("simulateMouse: mousedown, mousemove, mouseup reach MouseTracker as a drag, with pageX/pageY", function () {
        const element = Dom.appendTo('<div style="width: 100px; height: 100px; position: absolute; left: 10px; top: 20px;"></div>', "#test-fixture");

        const events: string[] = [];
        const record = (name: string) => (event: any) => {
            events.push(name + ":" + event.originalEvent.pageX + "," + event.originalEvent.pageY);
        };
        const tracker = new OpenSeadragon.MouseTracker({
            element: element,
            pressHandler: record("press"),
            moveHandler: record("move"),
            releaseHandler: record("release"),
            dragHandler: record("drag")
        });

        simulateMouse(element, "mousedown", { clientX: 30, clientY: 40, pageX: 130, pageY: 240, button: 0 });
        simulateMouse(element, "mousemove", { clientX: 35, clientY: 45, pageX: 135, pageY: 245, button: 0 });
        simulateMouse(element, "mouseup", { clientX: 35, clientY: 45, pageX: 135, pageY: 245, button: 0 });
        tracker.destroy();

        expect(events).toContain("press:130,240");
        expect(events).toContain("move:135,245");
        expect(events).toContain("release:135,245");
        expect(events.some(e => e.startsWith("drag:"))).toBe(true);
    });

    test("simulateMouse follows jquery.simulate's defaults", function () {
        const element = Dom.appendTo("<div></div>", "#test-fixture");
        const down = simulateMouse(element, "mousedown") as MouseEvent;
        expect([down.bubbles, down.cancelable, down.clientX, down.clientY, down.button]).toEqual([true, true, 1, 1, 0]);
        expect(down.relatedTarget).toBe(document.documentElement);
        // mousemove is not cancelable, so it cannot block a drag.
        expect(simulateMouse(element, "mousemove").cancelable).toBe(false);
    });
});
