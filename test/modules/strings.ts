import { beforeEach, describe, expect, test } from "vitest";
/* global testLog */

describe("strings", function() {

    beforeEach(function () {
        testLog.reset();
    });

    test("getSubString", function() {
        expect(OpenSeadragon.getString("Errors.Dzi"), "Read sub-string").toBe("Hmm, this doesn't appear to be a valid Deep Zoom Image.");
    });

    test("getStringWithPlaceholders", function() {
        // @ts-expect-error -- types/index.d.ts: getString takes replacement arguments
        expect(OpenSeadragon.getString("Errors.OpenFailed", "foo", "bar"), "String placeholder replacement").toBe("Unable to open foo: bar");
    });

    test("getString placeholders without an argument are emptied", function() {
        // @ts-expect-error -- types/index.d.ts: getString takes replacement arguments
        expect(OpenSeadragon.getString("Errors.Status", 404), "missing {1}").toBe("This space unintentionally left blank (404 ).");
        // @ts-expect-error -- types/index.d.ts: getString takes replacement arguments
        expect(OpenSeadragon.getString("Errors.OpenFailed", { toString: () => "x" }, null), "arguments are converted to strings").toBe("Unable to open x: null");
    });

    test("getInvalidString", function() {
        expect(OpenSeadragon.getString("Greeting"), "Handled unset string key").toBe("");
        expect(testLog.error.contains('["Untranslated source string:","Greeting"]'), 'Invalid string keys are logged').toBeTruthy();

        expect(OpenSeadragon.getString("Errors"), "Handled requesting parent key").toBe("");
        expect(testLog.error.contains('["Untranslated source string:","Errors"]'), 'Invalid string parent keys are logged').toBeTruthy();
    });

    test("setString", function() {
        OpenSeadragon.setString("Greeting", "Hello world");
        expect(OpenSeadragon.getString("Greeting"), "Set a string").toBe("Hello world");
    });

    test("setSubString", function() {
       OpenSeadragon.setString("CustomGreeting.Hello", "Hello world");
       expect(OpenSeadragon.getString("CustomGreeting.Hello"), "Set a sub-string").toBe("Hello world");
    });

});
