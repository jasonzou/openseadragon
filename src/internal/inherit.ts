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
