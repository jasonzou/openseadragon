/*
 * OpenSeadragon - iteration helpers (internal)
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

// Iteration over Set, Map, strings and other iterables, for TypeScript modules.
//
// The bundle is ES5: vite.config.mjs lowers TypeScript with `downlevelIteration`,
// so `for...of` and spread go through Symbol.iterator. Without it they compile
// to index loops, which return nothing for a Set or Map and break on strings;
// test/modules/es5-lowering.ts checks the lowering through these helpers.
//
// A TS-only import with no side effects: not listed in src/index.ts, and not
// on the OpenSeadragon namespace.

/**
 * @private
 * Copies the items of an iterable into a new array.
 */
export function toArray<T>(items: Iterable<T>): T[] {
    return [...items];
}

/**
 * @private
 * Returns the first item of an iterable without copying it, or undefined if it
 * is empty.
 */
export function firstOf<T>(items: Iterable<T>): T | undefined {
    for (const item of items) {
        return item;
    }
    return undefined;
}
