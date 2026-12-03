/*
 * OpenSeadragon - inheritance helper (internal)
 *
 * Copyright (C) 2026 OpenSeadragon contributors
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * - Redistributions of source code must retain the above copyright notice,
 *   this list of conditions and the following disclaimer.
 *
 * - Redistributions in binary form must reproduce the above copyright
 *   notice, this list of conditions and the following disclaimer in the
 *   documentation and/or other materials provided with the distribution.
 *
 * - Neither the name of OpenSeadragon nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

// Mixins in the ES5 style: a class that does not `extends` its base still runs
// the base constructor on itself, as `$.EventSource.call(this)` does in
// viewer.js, world.js, button.js and others. A derived TypeScript class can't
// replace `super()` that way (TS2377/TS17009), and outside `extends` a direct
// `Base.call(this)` is untyped. This works because every class in the bundle
// is an ES5 constructor function, callable without `new`: the legacy ones by
// definition and the converted ones through osd:typescript-es5.
//
// A TS-only import with no side effects: not listed in src/index.ts, and not
// on the OpenSeadragon namespace.

/**
 * @private
 * Calls an ES5-lowered class as a function on `self`, for mixins.
 * Accepts class constructors only; `args` and `self` are not checked against
 * the constructor's signature.
 */
export function callAsFunction<T>(Ctor: abstract new (...args: never[]) => unknown, self: T, args: unknown[] = []): void {
    (Ctor as unknown as (this: T, ...a: unknown[]) => void).apply(self, args);
}

/**
 * @private
 * Restores the prototype shape an ES5 subclass had, after
 * `class Derived extends Base` has been lowered to ES5.
 *
 * ES5 subclasses copied the base prototype with `$.extend`, so the base methods
 * were own properties of the subclass prototype, and `constructor` was not
 * enumerable. The lowered `extends` (`__extends`) instead inherits the methods
 * through the prototype chain and leaves an enumerable `constructor` behind.
 * Code that copies prototypes with `$.extend`, as legacy sources and plugins
 * do, then loses the inherited methods (`$.extend` skips inherited
 * properties) and overwrites its own `constructor`.
 *
 * Copies every enumerable member found up the chain onto `Derived.prototype`
 * unless it already has its own, and makes `constructor` non-enumerable. The
 * prototype chain is left as is, so `instanceof Base` holds.
 */
export function keepEs5PrototypeShape(Derived: { prototype: object }): void {
    const target = Derived.prototype;
    for (let source = Object.getPrototypeOf(target); source && source !== Object.prototype; source = Object.getPrototypeOf(source)) {
        for (const name of Object.keys(source)) {
            if (!Object.prototype.hasOwnProperty.call(target, name)) {
                Object.defineProperty(target, name, Object.getOwnPropertyDescriptor(source, name) as PropertyDescriptor);
            }
        }
    }
    Object.defineProperty(target, "constructor", { value: Derived, enumerable: false, writable: true, configurable: true });
}

/**
 * @private
 * Keeps a class's accessors enumerable, as they were in a prototype literal.
 *
 * `Ctor.prototype = { get x() {...}, set x(v) {...}, method() {...} }` leaves
 * its accessors enumerable like its methods, so `$.extend` copies both.
 * TypeScript lowers a class accessor to
 * `Object.defineProperty(Ctor.prototype, "x", { ..., enumerable: false })`,
 * which `for…in` skips, so `$.extend` copies the methods and silently drops
 * the accessors: a subclass built with `$.extend(Sub.prototype,
 * Ctor.prototype)` then reads them as `undefined`.
 *
 * For a class whose accessors lived in a prototype literal (Tile, and
 * TiledImage when it is converted), call it after the class, before
 * `$.X = X;`.
 */
export function keepAccessorsEnumerable(Ctor: { prototype: object }): void {
    const prototype = Ctor.prototype;
    const names = Object.getOwnPropertyNames(prototype);
    for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const descriptor = Object.getOwnPropertyDescriptor(prototype, name);
        if (descriptor && (descriptor.get || descriptor.set) && !descriptor.enumerable) {
            Object.defineProperty(prototype, name, {
                get: descriptor.get,
                set: descriptor.set,
                enumerable: true,
                configurable: descriptor.configurable
            });
        }
    }
}

/**
 * @private
 * Mixes `Source.prototype` into `Target.prototype` the way
 * `$.extend(Target.prototype, Source.prototype, {own methods})` did in an ES5
 * source: copies every own enumerable member of the source prototype that
 * the target does not have itself, so the class's own methods win. (A plain
 * `$.extend` after the class body would overwrite them.)
 *
 * For a class that takes a base's methods without running its constructor
 * (IIPTileSource and TileSource); a class that runs the base constructor uses
 * `extends` and {@link keepEs5PrototypeShape}.
 */
export function mixInMissing(Target: { prototype: object }, Source: { prototype: object }): void {
    const target = Target.prototype;
    const source = Source.prototype;
    for (const name of Object.keys(source)) {
        if (!Object.prototype.hasOwnProperty.call(target, name)) {
            Object.defineProperty(target, name, Object.getOwnPropertyDescriptor(source, name) as PropertyDescriptor);
        }
    }
}
