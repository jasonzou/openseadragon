import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('ViewerRetrieval', function() {
    let viewer1;
    let viewer2;

    beforeEach(function () {
        document.getElementById("test-fixture")!.insertAdjacentHTML("beforeend",
            '<div id="example1"></div><div id="example2"></div>');

        testLog.reset();

        viewer1 = OpenSeadragon({
            id: 'example1',
            prefixUrl: 'build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        });

        viewer2 = OpenSeadragon({
            id: 'example2',
            prefixUrl: 'build/openseadragon/images/',
            springStiffness: 100
        });
    });

    afterEach(function () {
        if (viewer1){
            viewer1.destroy();
        }
        if (viewer2){
            viewer2.destroy();
        }
        viewer1 = viewer2 = null;
    });

    test('Get Viewers by Id', function() {
        const retrievedViewer1 = OpenSeadragon.getViewer('example1');
        expect(retrievedViewer1, 'Attached viewer retrieved').toBeTruthy();
        expect(retrievedViewer1, 'Viewers are same instance').toBe(viewer1);

        const retrievedViewer2 = OpenSeadragon.getViewer('example2');
        expect(retrievedViewer2, 'Attached viewer retrieved').toBeTruthy();
        expect(retrievedViewer2, 'Viewers are same instance').toBe(viewer2);

        // Internal state
        expect(OpenSeadragon._viewers.size, 'Correct amount of viewers').toBe(2);
    });

    test('Get Viewers by Element', function() {
        const retrievedViewer1 = OpenSeadragon.getViewer(
            document.getElementById('example1'));
        expect(retrievedViewer1, 'Attached viewer retrieved').toBeTruthy();
        expect(retrievedViewer1, 'Viewers are same instance').toBe(viewer1);

        const retrievedViewer2 = OpenSeadragon.getViewer(
            document.getElementById('example2'));
        expect(retrievedViewer2, 'Attached viewer retrieved').toBeTruthy();
        expect(retrievedViewer2, 'Viewers are same instance').toBe(viewer2);

        // Internal state
        expect(OpenSeadragon._viewers.size, 'Correct amount of viewers').toBe(2);
    });

    test('Undefined on Get Non-Existent Viewer by Id', function() {
        const notFoundViewer = OpenSeadragon.getViewer('no-viewer');
        expect(notFoundViewer, "Not found viewer is undefined").toBe(undefined);
    });

    test('Undefined on Get Non-Existent Viewer by Element', function() {
        const element = document.createElement('div');
        element.id = 'no-viewer';
        document.body.appendChild(element);

        const notFoundViewer = OpenSeadragon.getViewer(element);
        expect(notFoundViewer, "Not found viewer is undefined").toBe(undefined);
    });

    test('Cleanup Viewers Registration', function() {
        viewer1.destroy();
        viewer2.destroy();
        viewer1 = viewer2 = null;

        const retrievedViewer1 = OpenSeadragon.getViewer('example1');
        const retrievedViewer2 = OpenSeadragon.getViewer('example2');
        expect(retrievedViewer1, 'Viewer was destroyed').toBe(undefined);
        expect(retrievedViewer2, 'Viewer was destroyed').toBe(undefined);

        // Internal state
        expect(OpenSeadragon._viewers.size, 'No viewers are registered').toBe(0);
    });
});
