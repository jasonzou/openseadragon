import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('ReferenceStrip', function() {
    let viewer;

    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();
    });

    afterEach(function () {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------
    const createViewer = function(options?) {
        options = options || {};
        viewer = OpenSeadragon(OpenSeadragon.extend({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        }, options));
    };

    // ----------
    test('basics', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        createViewer({
            sequenceMode: true,
            showReferenceStrip: true,
            tileSources: [
                '/test/data/tall.dzi',
                '/test/data/wide.dzi',
            ]
        });

        expect(viewer.referenceStrip, 'referenceStrip exists').toBeTruthy();
        done();
        await finished;
    });

    // ----------
    test('shadow dom', function() {
        if (document.head && document.head.attachShadow) {
            const shadowDiv = document.createElement('div');
            shadowDiv.attachShadow({
                mode: 'open'
            });
            shadowDiv.shadowRoot.innerHTML = `<div id="shadow-example"></div>`

            createViewer({
                element: shadowDiv.shadowRoot.querySelector('#shadow-example'),
                sequenceMode: true,
                showReferenceStrip: true,
                tileSources: [
                    '/test/data/tall.dzi',
                    '/test/data/wide.dzi'
                ]
            });

            document.getElementById("test-fixture")!.appendChild(shadowDiv);

            expect(viewer.referenceStrip, 'referenceStrip exists').toBeTruthy();
        } else {
            expect.assertions(0);
        }
    })

});
