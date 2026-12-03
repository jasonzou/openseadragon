import { describe, expect, test } from "vitest";
import { callAsFunction, keepAccessorsEnumerable, keepEs5PrototypeShape, mixInMissing } from "../../src/internal/inherit";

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

    test('keepEs5PrototypeShape copies inherited members and hides constructor', function() {
        class Base {
            base() { return 'base'; }
            shared() { return 'base'; }
        }
        class Middle extends Base {
            middle() { return 'middle'; }
        }
        class Leaf extends Middle {
            override shared() { return 'leaf'; }
        }
        // Test files are not lowered to ES5: give these classes the shape the
        // lowering produces (enumerable methods, enumerable constructor).
        for (const [proto, names] of [[Base.prototype, ['base', 'shared']], [Middle.prototype, ['middle']], [Leaf.prototype, ['shared']]] as const) {
            for (const name of names) {
                Object.defineProperty(proto, name, { enumerable: true });
            }
        }
        Object.defineProperty(Leaf.prototype, 'constructor', { value: Leaf, enumerable: true, writable: true, configurable: true });

        keepEs5PrototypeShape(Leaf);

        expect(Object.keys(Leaf.prototype).sort(), 'own enumerable members').toStrictEqual(['base', 'middle', 'shared']);
        expect(new Leaf().shared(), 'own override is kept').toBe('leaf');
        expect(Object.getOwnPropertyDescriptor(Leaf.prototype, 'constructor').enumerable, 'constructor not enumerable').toBe(false);
        expect(new Leaf() instanceof Base, 'prototype chain unchanged').toBe(true);
    });

    test('keepAccessorsEnumerable makes a lowered accessor enumerable, as in a prototype literal', function() {
        // A native class accessor is non-enumerable, as the ES5-lowered one is;
        // give the method the enumerable flag the lowering gives methods.
        class Lowered {
            get key() { return 'key'; }
            set key(value: string) { this.stored = value; }
            method() { return 'method'; }
            stored = '';
        }
        Object.defineProperty(Lowered.prototype, 'method', { enumerable: true });

        const before = function () {};
        OpenSeadragon.extend(before.prototype, Lowered.prototype);
        expect(Object.keys(before.prototype), 'without the helper, $.extend skips the accessor').toStrictEqual(['method']);

        keepAccessorsEnumerable(Lowered);

        expect(Object.keys(Lowered.prototype), 'own enumerable members').toStrictEqual(['key', 'method']);
        const after = function () {};
        OpenSeadragon.extend(after.prototype, Lowered.prototype);
        const instance = new (after as unknown as new () => Lowered)();
        expect(instance.key, 'the accessor reached the $.extend copy').toBe('key');
        instance.key = 'set';
        expect(instance.stored, 'through the copied setter').toBe('set');
        expect(instance.method(), 'the method was copied too').toBe('method');
    });

    test('mixInMissing copies the members the target lacks and keeps its own', function() {
        function Base() { /* not run */ }
        Base.prototype.shared = function() { return 'base'; };
        Base.prototype.only = function() { return 'only'; };
        class Mixed {
            shared() { return 'mixed'; }
        }
        mixInMissing(Mixed, Base);
        const instance = new Mixed() as Mixed & { only(): string };
        expect([instance.shared(), instance.only()], 'own wins, missing copied').toStrictEqual(['mixed', 'only']);
        // (Mixed is a native class here: test files are not lowered to ES5, so its own method is not enumerable.)
        expect(Object.keys(Mixed.prototype), 'copied as enumerable, like $.extend').toStrictEqual(['only']);
        expect(instance instanceof (Base as unknown as typeof Mixed), 'no prototype chain').toBe(false);
    });
});
