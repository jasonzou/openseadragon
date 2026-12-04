import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ABI_VERSION, loadCore, loadModule, resetWasmForTest, resolveWasmUrl } from "../../src/wasm/loader";
/* global testLog */

// The folder `npm run build` / `npm test` writes the modules to; empty when
// Rust is not installed (scripts/build-wasm.mjs).
const wasmUrl = '/build/openseadragon/wasm/';
const coreBuilt = await fetch(wasmUrl + 'osd_core.wasm', { method: 'HEAD' }).then(response => response.ok, () => false);
// The tests that load the real module: skipped, with the reason in their
// name, when it was not built (the console of passing files is silenced).
function withCore(name: string) {
    return coreBuilt ? name : name + ' (skipped: build/openseadragon/wasm/osd_core.wasm was not built; no Rust toolchain?)';
}

// A minimal module whose only export is `osd_abi_version`, returning
// `version` (0 to 63), or a module without exports when version is null.
function moduleBytes(version: number | null): Uint8Array<ArrayBuffer> {
    const header = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
    if (version === null) {
        return new Uint8Array(header);
    }
    const name = Array.from('osd_abi_version', c => c.charCodeAt(0));
    return new Uint8Array([
        ...header,
        0x01, 0x05, 0x01, 0x60, 0x00, 0x01, 0x7f,              // type: () -> i32
        0x03, 0x02, 0x01, 0x00,                                // function 0 has type 0
        0x07, name.length + 4, 0x01, name.length, ...name, 0x00, 0x00, // export function 0
        0x0a, 0x06, 0x01, 0x04, 0x00, 0x41, version, 0x0b      // body: i32.const version
    ]);
}

describe('WasmCore', function() {
    let viewer: OpenSeadragon.Viewer | null = null;
    const realFetch = window.fetch;
    let requested: string[] = [];

    // Records the URL of every request, and serves `routes` instead of the
    // network.
    function spyOnFetch(routes: Record<string, Uint8Array<ArrayBuffer>> = {}) {
        window.fetch = function(input: RequestInfo | URL, init?: RequestInit) {
            const url = String(input instanceof Request ? input.url : input);
            requested.push(url);
            for (const suffix of Object.keys(routes)) {
                if (url.endsWith(suffix)) {
                    return Promise.resolve(new Response(routes[suffix], { headers: { 'Content-Type': 'application/wasm' } }));
                }
            }
            return realFetch.call(window, input, init);
        };
    }

    function wasmRequests() {
        return requested.filter(url => /\.wasm$/.test(url));
    }

    function createViewer(options: OpenSeadragon.Options) {
        viewer = OpenSeadragon(Object.assign({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            springStiffness: 100,
            tileSources: '/test/data/testpattern.dzi'
        }, options));
        const { promise, resolve } = Promise.withResolvers<string>();
        viewer.addHandler('open', () => resolve('open'));
        viewer.addHandler('open-failed', event => resolve('open-failed: ' + event.message));
        return promise;
    }

    beforeEach(function() {
        Dom.appendTo('<div id="example"></div>', '#test-fixture');
        testLog.reset();
        resetWasmForTest();
        requested = [];
    });

    afterEach(async function() {
        window.fetch = realFetch;
        if (viewer) {
            // Let the tiles in flight finish first: one that completes after
            // destroy() logs "Ignoring tile ... loaded before reset", which a
            // slow run delivers into the next test's (reset) warning log.
            const loader = viewer.imageLoader;
            await vi.waitFor(() => expect(loader.jobsInProgress, 'tile jobs in flight').toBe(0),
                { timeout: 5000 });
            viewer.destroy();
            viewer = null;
        }
    });

    test('the options default to "auto" and the bundle folder', function() {
        expect(OpenSeadragon.DEFAULT_SETTINGS.wasm, 'wasm').toBe('auto');
        expect(OpenSeadragon.DEFAULT_SETTINGS.wasmUrl, 'wasmUrl').toBe(null);
        expect(OpenSeadragon.wasmStatus(), 'nothing loaded').toStrictEqual({ core: 'off', codecs: {} });
        expect(resolveWasmUrl('/somewhere'), 'a trailing slash is added').toBe('/somewhere/');
        expect(resolveWasmUrl('/somewhere/'), 'and kept').toBe('/somewhere/');
    });

    test.skipIf(!coreBuilt)(withCore('loads osd_core.wasm'), async function() {
        const core = await loadCore(true, wasmUrl);
        expect(core, 'loaded').not.toBe(null);
        expect(core.version(), 'version 0.1.0, packed').toBe(0x000100);
        expect(core.osd_abi_version(), 'ABI version').toBe(ABI_VERSION);
        expect(OpenSeadragon.wasmStatus().core, 'status').toBe('ready');
    });

    test.skipIf(!coreBuilt)(withCore('the memory ABI: alloc, write, free'), async function() {
        const core = await loadCore(true, wasmUrl);
        const ptr = core.osd_alloc(16);
        expect(ptr, 'an address').toBeGreaterThan(0);
        new Uint8Array(core.memory.buffer, ptr, 16).set([1, 2, 3]);
        expect(Array.from(new Uint8Array(core.memory.buffer, ptr, 3)), 'written').toStrictEqual([1, 2, 3]);
        core.osd_free(ptr, 16);
        expect(core.osd_last_error_len(), 'no error').toBe(0);
    });

    test.skipIf(!coreBuilt)(withCore('a module is fetched and compiled once'), async function() {
        spyOnFetch();
        const [first, second] = await Promise.all([loadModule('osd_core', wasmUrl), loadModule('osd_core', wasmUrl)]);
        expect(first, 'the same module').toBe(second);
        expect(wasmRequests().length, 'one request').toBe(1);
    });

    test.skipIf(!coreBuilt)(withCore('wasm: true loads the core when the viewer is created'), async function() {
        spyOnFetch();
        expect(await createViewer({ wasm: true, wasmUrl }), 'opened').toBe('open');
        await vi.waitFor(() => expect(OpenSeadragon.wasmStatus().core).toBe('ready'));
        expect(wasmRequests(), 'requested').toStrictEqual([wasmUrl + 'osd_core.wasm']);
    });

    test('a missing module fails, warns once with wasm: true, and the viewer still opens', async function() {
        expect(await createViewer({ wasm: true, wasmUrl: '/test/data/no-such-folder/' }), 'opened').toBe('open');
        await vi.waitFor(() => expect(OpenSeadragon.wasmStatus().core).toBe('failed'));
        expect(testLog.warn.length, 'one warning').toBe(1);
        expect(testLog.warn[0], 'says why').toMatch(/WebAssembly is not used for osd_core: HTTP 404/);

        await loadCore(true, '/test/data/no-such-folder/');
        expect(testLog.warn.length, 'not repeated').toBe(1);
    });

    test('wasm: "auto" fails silently', async function() {
        expect(await loadCore('auto', '/test/data/no-such-folder/'), 'no module').toBe(null);
        expect(OpenSeadragon.wasmStatus().core, 'failed').toBe('failed');
        expect(Array.from(testLog.warn), 'no warning').toStrictEqual([]);
    });

    test('a failed load is retried', async function() {
        spyOnFetch({ '/retry/osd_core.wasm': moduleBytes(ABI_VERSION) });
        await expect(loadModule('osd_core', '/test/data/no-such-folder/'), 'fails').rejects.toThrow(/HTTP 404/);
        expect(await loadCore(true, '/retry/'), 'loads elsewhere').not.toBe(null);
        await expect(loadModule('osd_core', '/test/data/no-such-folder/'), 'fetched again').rejects.toThrow(/HTTP 404/);
        expect(wasmRequests().filter(url => url.includes('no-such-folder')).length, 'two requests').toBe(2);
    });

    test('a module for another ABI version is refused', async function() {
        spyOnFetch({ '/v2/osd_core.wasm': moduleBytes(ABI_VERSION + 1), '/none/osd_core.wasm': moduleBytes(null) });
        await expect(loadModule('osd_core', '/v2/'), 'newer ABI').rejects.toThrow('ABI version ' + (ABI_VERSION + 1) + ', expected ' + ABI_VERSION);
        await expect(loadModule('osd_core', '/none/'), 'not ours').rejects.toThrow(/no osd_abi_version/);
        expect(await loadCore('auto', '/v2/'), 'the core falls back').toBe(null);
        expect(OpenSeadragon.wasmStatus().core, 'failed').toBe('failed');
    });

    test('wasm: false and "auto" request nothing when a viewer opens', async function() {
        spyOnFetch();
        expect(await createViewer({ wasm: false, wasmUrl }), 'opened with false').toBe('open');
        viewer.destroy();
        viewer = null;
        Dom.appendTo('<div id="example"></div>', '#test-fixture');
        expect(await createViewer({ wasmUrl }), 'opened with the default').toBe('open');
        expect(wasmRequests(), 'no .wasm request').toStrictEqual([]);
        expect(OpenSeadragon.wasmStatus().core, 'off').toBe('off');
        expect(await loadCore(false, wasmUrl), 'false loads nothing').toBe(null);
        expect(wasmRequests(), 'still none').toStrictEqual([]);
    });

    test('wasmStatus returns a copy', function() {
        const status = OpenSeadragon.wasmStatus();
        status.core = 'ready';
        expect(OpenSeadragon.wasmStatus().core, 'unchanged').toBe('off');
    });
});
