import { afterEach, describe, expect, test, vi } from "vitest";

// The other test modules import src/ directly (test/vitest/globals.ts). This one
// checks the file that is actually published: the minified UMD bundle written
// by `npm run build`, loaded with a plain <script> tag in its own document, the
// way a page without a module system uses it.
type BundleWindow = Window & { OpenSeadragon: typeof OpenSeadragon };

// osd_core.wasm is only built where Rust is installed (scripts/build-wasm.mjs).
const coreBuilt = await fetch('/build/openseadragon/wasm/osd_core.wasm', { method: 'HEAD' }).then(response => response.ok, () => false);

describe('Bundle', function() {
    let frame: HTMLIFrameElement | null = null;

    afterEach(function () {
        if (frame) {
            frame.remove();
            frame = null;
        }
    });

    function loadBundle() {
        const { promise, resolve, reject } = Promise.withResolvers<BundleWindow>();
        frame = document.createElement('iframe');
        frame.style.width = '500px';
        frame.style.height = '500px';
        frame.srcdoc = '<!DOCTYPE html><html><body>' +
            '<div id="viewer" style="width: 400px; height: 400px"></div>' +
            '<script src="/build/openseadragon/openseadragon.min.js"><\/script>' +
            '</body></html>';
        frame.onload = () => resolve(frame.contentWindow as BundleWindow);
        frame.onerror = reject;
        document.getElementById('test-fixture').appendChild(frame);
        return promise;
    }

    test('the minified bundle exposes the OpenSeadragon global', async function() {
        const win = await loadBundle();
        const OSD = win.OpenSeadragon;

        expect(typeof OSD, 'OpenSeadragon is a global function').toBe('function');
        expect(OSD.version && OSD.version.versionStr, 'version placeholders were filled in').toMatch(/^\d+\.\d+\.\d+/);
        expect(typeof OSD.Viewer, 'classes are attached to the namespace').toBe('function');
        expect(typeof OSD.Point, 'converted TypeScript classes are attached too').toBe('function');
        // Converted classes are lowered to ES5 constructor functions, so legacy
        // code and plugins can still call them without `new`.
        const point: { x?: number } = {};
        OSD.Point.apply(point, [1, 2]);
        expect(point.x, 'Point is callable as a function').toBe(1);
    });

    test('the minified bundle opens an image', async function() {
        const win = await loadBundle();
        const { promise: opened, resolve } = Promise.withResolvers<string>();
        const viewer = win.OpenSeadragon({
            element: win.document.getElementById('viewer'),
            prefixUrl: '/build/openseadragon/images/',
            tileSources: '/test/data/testpattern.dzi'
        });
        viewer.addHandler('open', () => resolve('open'));
        viewer.addHandler('open-failed', event => resolve('open-failed: ' + event.message));

        expect(await opened, 'the viewer opened the DZI').toBe('open');
        expect(viewer.world.getItemCount(), 'one tiled image').toBe(1);
        viewer.destroy();
    });

    test.skipIf(!coreBuilt)('the bundle finds its wasm/ folder' + (coreBuilt ? '' :
        ' (skipped: build/openseadragon/wasm/osd_core.wasm was not built; no Rust toolchain?)'), async function() {
        // No wasmUrl: the bundle read the folder from document.currentScript
        // while it was executing.
        const win = await loadBundle();
        const viewer = win.OpenSeadragon({
            element: win.document.getElementById('viewer'),
            prefixUrl: '/build/openseadragon/images/',
            wasm: true
        });
        await vi.waitFor(() => expect(win.OpenSeadragon.wasmStatus().core).toBe('ready'));
        viewer.destroy();
    });
});
