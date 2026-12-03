import { describe, expect, test } from "vitest";
import { callAsFunction } from "../../src/internal/inherit";

// callAsFunction runs a base constructor on an object that does not inherit
// from it, the way ES5 mixins use `$.EventSource.call(this)`.
describe('Inherit', function() {
    test('runs a converted (TypeScript) class as a base constructor, as DisplayRect does', function() {
        // Rect's constructor calls its own prototype methods (rotation
        // normalisation), so the subclass copies Rect.prototype first.
        function Box(this: OpenSeadragon.Rect, x: number, y: number, width: number, height: number, degrees: number) {
            callAsFunction(OpenSeadragon.Rect, this, [x, y, width, height, degrees]);
        }
        OpenSeadragon.extend(Box.prototype, OpenSeadragon.Rect.prototype);

        const box = new (Box as unknown as new (...args: number[]) => OpenSeadragon.Rect)(1, 2, 3, 4, 0);
        expect([box.x, box.y, box.width, box.height, box.degrees], 'fields set by the Rect constructor').toStrictEqual([1, 2, 3, 4, 0]);
        const turned = new (Box as unknown as new (...args: number[]) => OpenSeadragon.Rect)(0, 0, 2, 1, 90);
        expect(turned.degrees, 'rotation normalised through the copied prototype').toBe(0);
        expect([turned.width, turned.height], 'width and height swapped by the normalisation').toStrictEqual([1, 2]);
    });

    test('mixes EventSource into a plain constructor, as Viewer and World do', function() {
        function Widget(this: OpenSeadragon.EventSource) {
            callAsFunction(OpenSeadragon.EventSource, this);
        }
        OpenSeadragon.extend(Widget.prototype, OpenSeadragon.EventSource.prototype);

        const widget = new (Widget as unknown as new () => OpenSeadragon.EventSource)();
        let received = null;
        widget.addHandler('ping', event => {
            received = event.value;
        });
        widget.raiseEvent('ping', { value: 42 });
        expect(received, 'handler registered on the mixed-in event source ran').toBe(42);
    });

    test('defaults to no arguments', function() {
        const self = {} as { x?: number };
        callAsFunction(OpenSeadragon.Point, self);
        expect(self.x, 'Point() without arguments').toBe(0);
    });

    test('accepts class constructors only (type check)', function() {
        const plainFunction = function(this: object) {};
        // @ts-expect-error -- a plain function has no construct signature
        callAsFunction(plainFunction, {});
        expect(true).toBe(true);
    });
});
