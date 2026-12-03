// Phase 0 validation of the native helpers (no-jquery.md). The jQuery
// comparisons are temporary: Phase 2 removes them together with jQuery.
import { describe, expect, test } from "vitest";
import { Dom } from "../helpers/dom";
import { simulateMouse } from "../helpers/events";

declare const $: JQueryStatic;

describe("Phase0 DOM helpers", function () {
    test("size/offset/position/scroll match jQuery on a styled fixture", function () {
        const fixture = document.getElementById("test-fixture")!;
        const element = Dom.appendTo(
            '<div id="phase0-box" style="position: absolute; left: 37px; top: 19px; width: 120px; height: 80px; padding: 5px; border: 2px solid black;"></div>',
            fixture
        );
        const $element = $(element);

        expect(Dom.size(element)).toEqual({ width: $element.width(), height: $element.height() });
        expect(Dom.offset(element)).toEqual({ left: $element.offset()!.left, top: $element.offset()!.top });
        expect(Dom.position(element)).toEqual({ left: $element.position()!.left, top: $element.position()!.top });

        $element.width(64);
        $element.height(48);
        expect(Dom.size(element)).toEqual({ width: 64, height: 48 });
        Dom.setSize(element, 90, 70);
        expect(Dom.size(element)).toEqual({ width: $element.width(), height: $element.height() });

        document.documentElement.style.height = "2000px";
        Dom.scroll(document, 123, 456);
        expect(Dom.scrollPosition(document)).toEqual({ left: $(document).scrollLeft(), top: $(document).scrollTop() });
        Dom.scroll(document, 0, 0);
        document.documentElement.style.height = "";
    });
});

describe("Phase0 simulateMouse", function () {
    test("mousedown -> mousemove -> mouseup reaches MouseTracker with pageX/pageY", function () {
        const element = document.createElement("div");
        element.style.cssText = "width: 100px; height: 100px; position: absolute; left: 10px; top: 20px;";
        document.getElementById("test-fixture")!.appendChild(element);

        const events: string[] = [];
        const tracker = new OpenSeadragon.MouseTracker({
            element: element,
            pressHandler: (event: any) => {
                events.push("press:" + event.originalEvent.pageX + "," + event.originalEvent.pageY);
            },
            moveHandler: (event: any) => {
                events.push("move:" + event.originalEvent.pageX + "," + event.originalEvent.pageY);
            },
            releaseHandler: (event: any) => {
                events.push("release:" + event.originalEvent.pageX + "," + event.originalEvent.pageY);
            },
            dragHandler: (event: any) => {
                events.push("drag:" + event.originalEvent.pageX + "," + event.originalEvent.pageY);
            }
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
});
