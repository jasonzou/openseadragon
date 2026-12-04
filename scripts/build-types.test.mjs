// Unit tests of build-types.mjs, run with `node --test` (npm run
// test:scripts, and as part of npm test). The alias inlining cases write the
// declarations tsc would emit for a fake source and inline them into a small
// namespace; the alias generation cases write fake sources.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { generateAliases, inlineGeneratedDeclarations, moduleExports, publishedModules } from "./build-types.mjs";

let emittedDir;

beforeEach(() => {
    emittedDir = fs.mkdtempSync(path.join(os.tmpdir(), "osd-build-types-"));
    fs.mkdirSync(path.join(emittedDir, "src"));
});

afterEach(() => {
    fs.rmSync(emittedDir, { recursive: true, force: true });
});

function emit(source, text) {
    const file = path.join(emittedDir, "src", source + ".d.ts");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
}

function handWritten(imports, members) {
    return imports.join("\n") + "\n\ndeclare namespace OpenSeadragon {\n" +
        members.map(line => "    " + line + "\n").join("") +
        "    const kept: number;\n}\n";
}

test("a class alias pair", () => {
    emit("foo", "export declare class Foo {\n    bar(): void;\n}\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { Foo as TS$Foo } from "../src/foo";'],
        ["var Foo: typeof TS$Foo;", "type Foo = TS$Foo;"]
    ), emittedDir);
    assert.equal(output, "\ndeclare namespace OpenSeadragon {\n" +
        "    class Foo {\n        bar(): void;\n    }\n" +
        "    const kept: number;\n}\n");
});

test("a generic class with an alias namespace", () => {
    emit("queue", "import $ from \"./openseadragon.js\";\n" +
        "export declare class Queue<K = any> {\n    peek(): K;\n}\n" +
        "export declare namespace Queue {\n    class Node<K = any> {\n        key: K;\n    }\n}\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { Queue as TS$Queue } from "../src/queue";'],
        [
            "var Queue: typeof TS$Queue;",
            "type Queue<K = any> = TS$Queue<K>;",
            "namespace Queue {",
            "    type Node<K = any> = TS$Queue.Node<K>;",
            "}"
        ]
    ), emittedDir);
    assert.match(output, /^ {4}class Queue<K = any> \{$/m);
    assert.match(output, /^ {4}namespace Queue \{\n {8}class Node<K = any> \{$/m);
    assert.doesNotMatch(output, /TS\$|import /);
    assert.match(output, /const kept: number;/);
});

test("an enum object: a const and a type of the same name", () => {
    emit("place", "export declare const Place: Readonly<{\n    readonly A: 0;\n    readonly B: 1;\n}>;\n" +
        "export type Place = (typeof Place)[keyof typeof Place];\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { Place as TS$Place } from "../src/place";'],
        ["var Place: typeof TS$Place;", "type Place = TS$Place;"]
    ), emittedDir);
    assert.match(output, /^ {4}const Place: Readonly<\{$/m);
    assert.match(output, /^ {4}type Place = \(typeof Place\)\[keyof typeof Place\];$/m);
    assert.doesNotMatch(output, /TS\$|export /);
});

test("a value-only alias for a function", () => {
    emit("strings", "/** Gets a string. */\nexport declare function getString(prop: string): string;\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { getString as TS$getString } from "../src/strings";'],
        ["var getString: typeof TS$getString;"]
    ), emittedDir);
    assert.match(output, /^ {4}\/\*\* Gets a string\. \*\/\n {4}function getString\(prop: string\): string;$/m);
    assert.doesNotMatch(output, /TS\$|var getString/);
});

test("a source with several exports is inlined once", () => {
    emit("strings", "export declare function getString(prop: string): string;\n" +
        "export declare function setString(prop: string, value: string): void;\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { getString as TS$getString, setString as TS$setString } from "../src/strings";'],
        ["var getString: typeof TS$getString;", "const between: string;", "var setString: typeof TS$setString;"]
    ), emittedDir);
    assert.equal(output.match(/function getString/g).length, 1);
    assert.equal(output.match(/function setString/g).length, 1);
    assert.ok(output.indexOf("function setString") < output.indexOf("const between"),
        "all declarations replace the first alias");
    assert.doesNotMatch(output, /TS\$/);
});

test("a type-only alias for an interface exported next to a value", () => {
    emit("place", "export interface PlaceFlags {\n    isTop: boolean;\n}\n" +
        "export declare const Place: Readonly<{\n    readonly A: 0;\n}>;\n" +
        "export type Place = 0;\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { Place as TS$Place, PlaceFlags as TS$PlaceFlags } from "../src/place";'],
        ["var Place: typeof TS$Place;", "type Place = TS$Place;", "type PlaceFlags = TS$PlaceFlags;"]
    ), emittedDir);
    assert.match(output, /^ {4}interface PlaceFlags \{$/m);
    assert.match(output, /^ {4}const Place: Readonly<\{$/m);
    assert.equal(output.match(/interface PlaceFlags/g).length, 1);
    assert.doesNotMatch(output, /TS\$/);
});

test("modifiers are dropped after several leading comments", () => {
    emit("events", "/**\n * @typedef {Object} OpenSeadragon.Event\n */\n/**\n * @typedef {function} OpenSeadragon.EventHandler\n */\n" +
        "/** A handler. */\nexport type EventHandler<T> = (event: T) => void;\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { EventHandler as TS$EventHandler } from "../src/events";'],
        ["type EventHandler<T> = TS$EventHandler<T>;"]
    ), emittedDir);
    assert.match(output, /^ {4}\/\*\* A handler\. \*\/\n {4}type EventHandler<T> = \(event: T\) => void;$/m);
    assert.match(output, /@typedef \{Object\} OpenSeadragon\.Event/, "the comments are kept");
    assert.doesNotMatch(output, /export |TS\$/);
});

test("the namespace import qualifier is dropped from types, not from comments", () => {
    emit("source", "import $ from \"./openseadragon.js\";\n" +
        "/** Extends $.Base with $.extend. */\n" +
        "export declare class Source extends Base<$.SourceEvents> {\n" +
        "    dimensions: $.Point;\n" +
        "    open(viewer: $.Viewer, map: Record<string, $.Point>): typeof $.Rect;\n" +
        "}\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { Source as TS$Source } from "../src/source";'],
        ["var Source: typeof TS$Source;", "type Source = TS$Source;"]
    ), emittedDir);
    assert.match(output, /^ {4}class Source extends Base<SourceEvents> \{$/m);
    assert.match(output, /^ {8}dimensions: Point;$/m);
    assert.match(output, /^ {8}open\(viewer: Viewer, map: Record<string, Point>\): typeof Rect;$/m);
    assert.match(output, /Extends \$\.Base with \$\.extend\./, "comments are left alone");
});

test("the qualifier of the namespace imported from internal/namespace is dropped too", () => {
    emit("util/dom", "import $ from \"../internal/namespace.js\";\n" +
        "export declare function getElementSize(element: Element | string): $.Point;\n");
    const output = inlineGeneratedDeclarations(handWritten(
        ['import { getElementSize as TS$getElementSize } from "../src/util/dom";'],
        ["var getElementSize: typeof TS$getElementSize;"]
    ), emittedDir);
    assert.match(output, /^ {4}function getElementSize\(element: Element \| string\): Point;$/m);
});

test("a declaration the source does not export is an error", () => {
    emit("sized", "interface Size {\n    width: number;\n}\nexport declare class Sized {\n    size: Size;\n}\nexport {};\n");
    assert.throws(() => inlineGeneratedDeclarations(handWritten(
        ['import { Sized as TS$Sized } from "../src/sized";'],
        ["var Sized: typeof TS$Sized;", "type Sized = TS$Sized;"]
    ), emittedDir), /Size is not exported, but an exported declaration uses it/);
});

test("a missing alias is an error", () => {
    emit("foo", "export declare class Foo {}\n");
    assert.throws(() => inlineGeneratedDeclarations(handWritten(
        ['import { Foo as TS$Foo } from "../src/foo";'],
        ["class Foo {}"]
    ), emittedDir), /missing alias for Foo/);
});

// ---- alias generation (types/index.d.ts) ----

function source(file, text) {
    const full = path.join(emittedDir, "src", file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
    return full;
}

test("each kind of export gets its alias lines", () => {
    const file = source("kinds.ts", [
        "export class Box<T = any> {}",
        "export function make(): void {}",
        "export function over(a: string): void;",
        "export function over(a: number): void;",
        "export function over(a: unknown): void {}",
        "export const Place = { TOP: 0 } as const;",
        "export type Place = (typeof Place)[keyof typeof Place];",
        "export interface Options<K extends string> { key: K }",
        "export declare namespace Box { class Node<T = any> {} interface Item {} }",
        "/** @internal */",
        "export function hidden(): void {}",
        "function notExported(): void {}"
    ].join("\n"));
    assert.deepEqual(moduleExports(file).map(e => [e.name, e.value, e.type && e.type.declared, e.nested.map(n => n.name)]), [
        ["Box", true, "<T = any>", ["Node", "Item"]],
        ["make", true, null, []],
        ["over", true, null, []],
        ["Place", true, "", []],
        ["Options", false, "<K extends string>", []]
    ]);
});

test("re-exports are refused", () => {
    const file = source("reexport.ts", "export { Point } from \"./point\";\n");
    assert.throws(() => moduleExports(file), /not supported in a published module/);
});

test("the published modules and the generated namespace", () => {
    source("index.ts", "import $ from \"./openseadragon\";\nimport \"./point\";\nimport \"./empty\";\nexport default $;\n");
    source("openseadragon.ts", "import $ from \"./internal/namespace.js\";\nimport { now } from \"./util/misc\";\nexport default $;\n");
    source("point.ts", "export class Point {}\nexport interface PointLike { x: number }\n");
    source("empty.ts", "/** @internal */\nexport const nothing = 0;\n");
    source("util/misc.ts", "export function now(): number { return 0; }\n");
    source("types/options.ts", "export interface Options { id?: string }\n");
    const srcDir = path.join(emittedDir, "src");
    assert.deepEqual(publishedModules(srcDir), ["point", "empty", "util/misc", "types/options"]);
    const generated = generateAliases(srcDir);
    assert.match(generated, /^import \{ Point as TS\$Point, PointLike as TS\$PointLike \} from "\.\.\/src\/point";$/m);
    assert.doesNotMatch(generated, /src\/empty/);
    assert.match(generated, /^ {4}\/\/ src\/point\.ts\n {4}var Point: typeof TS\$Point;\n {4}type Point = TS\$Point;\n {4}type PointLike = TS\$PointLike;$/m);
    assert.match(generated, /^ {4}var now: typeof TS\$now;$/m);
    assert.match(generated, /^declare function OpenSeadragon\(/m);
});
