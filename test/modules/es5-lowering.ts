import { describe, expect, test } from "vitest";
import { firstOf, toArray } from "../../src/internal/iter";

// src/*.ts is lowered to ES5 by the osd:typescript-es5 plugin (vite.config.mjs),
// which Vitest runs too, so these helpers execute exactly as they do in the
// bundle. Without `downlevelIteration`, spread and for...of over anything but
// an array compile to index loops: a Set or Map yields nothing and a string
// throws.
describe('ES5Lowering', function() {
    test('spread copies a Set', function() {
        expect(toArray(new Set([1, 2, 3]))).toStrictEqual([1, 2, 3]);
    });

    test('spread copies Map entries, keys and values', function() {
        const map = new Map([["a", 1], ["b", 2]]);
        expect(toArray(map), 'entries').toStrictEqual([["a", 1], ["b", 2]]);
        expect(toArray(map.keys()), 'keys').toStrictEqual(["a", "b"]);
        expect(toArray(map.values()), 'values').toStrictEqual([1, 2]);
    });

    test('spread splits a string by code point', function() {
        expect(toArray("ab")).toStrictEqual(["a", "b"]);
        expect(toArray("a\u{1F600}"), 'astral character stays whole').toStrictEqual(["a", "\u{1F600}"]);
    });

    test('spread reads generators and arrays', function() {
        function* countTo(n: number) {
            for (let i = 1; i <= n; i++) {
                yield i;
            }
        }
        expect(toArray(countTo(3)), 'generator').toStrictEqual([1, 2, 3]);
        expect(toArray([4, 5]), 'array').toStrictEqual([4, 5]);
    });

    test('for...of visits a Set and a Map', function() {
        expect(firstOf(new Set(["x", "y"])), 'Set').toBe("x");
        expect(firstOf(new Map([["k", 1]])), 'Map').toStrictEqual(["k", 1]);
        expect(firstOf(new Set()), 'empty Set').toBe(undefined);
    });
});
