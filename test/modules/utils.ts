import { describe, expect, test } from "vitest";
/* global Util */

describe("utils", function() {


    // ----------
    test("addRemoveClass", function() {
        const div = OpenSeadragon.makeNeutralElement('div');
        expect(div.className, "makeNeutralElement set no classes").toBe('');

        OpenSeadragon.addClass(div, 'foo');
        expect(div.className, "Added first class").toBe('foo');
        OpenSeadragon.addClass(div, 'bar');
        expect(div.className, "Added second class").toBe('foo bar');
        OpenSeadragon.addClass(div, 'baz');
        expect(div.className, "Added third class").toBe('foo bar baz');
        OpenSeadragon.addClass(div, 'plugh');
        expect(div.className, "Added fourth class").toBe('foo bar baz plugh');

        OpenSeadragon.addClass(div, 'foo');
        expect(div.className, "Re-added first class").toBe('foo bar baz plugh');
        OpenSeadragon.addClass(div, 'bar');
        expect(div.className, "Re-added middle class").toBe('foo bar baz plugh');
        OpenSeadragon.addClass(div, 'plugh');
        expect(div.className, "Re-added last class").toBe('foo bar baz plugh');

        OpenSeadragon.removeClass(div, 'xyzzy');
        expect(div.className, "Removed nonexistent class").toBe('foo bar baz plugh');
        OpenSeadragon.removeClass(div, 'ba');
        expect(div.className, "Removed nonexistent class with existent substring").toBe('foo bar baz plugh');

        OpenSeadragon.removeClass(div, 'bar');
        expect(div.className, "Removed middle class").toBe('foo baz plugh');
        OpenSeadragon.removeClass(div, 'plugh');
        expect(div.className, "Removed last class").toBe('foo baz');
        OpenSeadragon.removeClass(div, 'foo');
        expect(div.className, "Removed first class").toBe('baz');
        OpenSeadragon.removeClass(div, 'baz');
        expect(div.className, "Removed only class").toBe('');
    });

    // ----------
    test("makeAjaxRequest", async function() {
        const timeWatcher = Util.timeWatcher();

        OpenSeadragon.makeAjaxRequest('/test/data/testpattern.dzi',
            // @ts-expect-error -- types/index.d.ts: misses the legacy (url, onSuccess, onError) signature
            function(xhr) {
                expect.soft(xhr.status, 'Success callback called for HTTP 200').toBe(200);
                expect.soft(/deepzoom/.test(xhr.responseText), 'Success function called').toBeTruthy();
                timeWatcher.done();
            },
            function(xhr) {
                expect.soft(false, 'Error callback should not be called').toBeTruthy();
                timeWatcher.done();
            }
        );
        await timeWatcher.finished;
    });

    test("makeAjaxRequest for invalid file", async function() {
        const timeWatcher = Util.timeWatcher();

        OpenSeadragon.makeAjaxRequest('not-a-real-dzi-file',
            // @ts-expect-error -- types/index.d.ts: misses the legacy (url, onSuccess, onError) signature
            function(xhr) {
                expect.soft(false, 'Success function should not be called for errors').toBeTruthy();
                timeWatcher.done();
            },
            function(xhr) {
                expect.soft(xhr.status, 'Error callback called for HTTP 404').toBe(404);
                expect.soft(true, 'Error function should be called for errors').toBeTruthy();
                timeWatcher.done();
            }
        );
        await timeWatcher.finished;
    });

    test("getUrlProtocol", function() {

        expect(OpenSeadragon.getUrlProtocol("test"), "'test' url protocol should be window.location.protocol").toBe(window.location.protocol);

        expect(OpenSeadragon.getUrlProtocol("/test"), "'/test' url protocol should be window.location.protocol").toBe(window.location.protocol);

        expect(OpenSeadragon.getUrlProtocol("//test"), "'//test' url protocol should be window.location.protocol").toBe(window.location.protocol);

        expect(OpenSeadragon.getUrlProtocol("http://test"), "'http://test' url protocol should be http:").toBe("http:");

        expect(OpenSeadragon.getUrlProtocol("https://test"), "'https://test' url protocol should be https:").toBe("https:");

        expect(OpenSeadragon.getUrlProtocol("file://test"), "'file://test' url protocol should be file:").toBe("file:");

        expect(OpenSeadragon.getUrlProtocol("FTP://test"), "'FTP://test' url protocol should be ftp:").toBe("ftp:");
    });

    // ----------
    test("requestAnimationFrame", async function() {
        const timeWatcher = Util.timeWatcher();

        OpenSeadragon.requestAnimationFrame(function() {
            expect.soft(true, 'frame fired').toBeTruthy();
            timeWatcher.done();
        });
        await timeWatcher.finished;
    });

    // ----------
    test("cancelAnimationFrame", async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        let frameFired = false;

        setTimeout(function() {
            expect.soft(frameFired, 'the frame never fired').toBe(false);
            done();
        }, 150);

        const frameId = OpenSeadragon.requestAnimationFrame(function() {
            frameFired = true;
        });

        OpenSeadragon.cancelAnimationFrame(frameId);
        await finished;
    });

});
