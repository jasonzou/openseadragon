import { Dom } from "../helpers/dom";
import { beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('Polyfills', function() {

    beforeEach(function() {
        testLog.reset();
    });

    // ----------
    test( 'pageScroll', function() {
        // Setup
        const origWidth = Dom.size(document.body).width,
            origHeight = Dom.size(document.body).height;
        Dom.setSize(document.body, origWidth + 10000, Dom.size(document.body).height);
        Dom.setSize(document.body, Dom.size(document.body).width, origHeight + 10000);
        Dom.scroll(document, 0, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 0);
        // End setup

        // Test get
        const originalGetPageScroll = OpenSeadragon.getPageScroll;

        let scroll = OpenSeadragon.getPageScroll();
        expect(scroll.x, "Scroll should be 0 at beginning.").toBe(0);
        expect(scroll.y, "Scroll should be 0 at beginning.").toBe(0);

        // If window.pageXOffset is not supported, the getPageScroll method should
        // not have been redefined
        if ( typeof ( window.pageXOffset ) != "number" ) {
            expect(originalGetPageScroll, "OpenSeadragon.getPageScroll must not be redefined when on 0,0" +
                " and window API is not supported.").toBe(OpenSeadragon.getPageScroll);
        } else {
            expect(originalGetPageScroll, "OpenSeadragon.getPageScroll must be redefined when window API " +
                "is supported.").not.toBe(OpenSeadragon.getPageScroll);
        }

        Dom.scroll(document, 200, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 100);
        scroll = originalGetPageScroll();
        expect(scroll.x, "First call to getScroll.").toBe(200);
        expect(scroll.y, "First call to getScroll.").toBe(100);

        Dom.scroll(document, 500, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 600);
        scroll = OpenSeadragon.getPageScroll();
        expect(scroll.x, "Second call to getScroll.").toBe(500);
        expect(scroll.y, "Second call to getScroll.").toBe(600);



        // Test set, must be imperatively be done after tests for get to not
        // break them.
        const originalSetPageScroll = OpenSeadragon.setPageScroll;

        Dom.scroll(document, 0, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 0);
        scroll = new OpenSeadragon.Point( 0, 0 );
        OpenSeadragon.setPageScroll( scroll );
        expect(Dom.scrollPosition(document).left, "First call to 0,0 while already on 0,0.").toBe(0);
        expect(Dom.scrollPosition(document).top, "First call to 0,0 while already on 0,0.").toBe(0);

        // If window.pageXOffset is not supported, the getPageScroll method should
        // not have been redefined
        if ( typeof ( window.scrollTo ) === "undefined" ) {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must not be redefined when not moving.").toBe(OpenSeadragon.setPageScroll);
        } else {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must be redefined when window API is supported.").not.toBe(OpenSeadragon.setPageScroll);
        }


        OpenSeadragon.setPageScroll = originalSetPageScroll;
        Dom.scroll(document, 100, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 200);
        scroll = new OpenSeadragon.Point( 100, 200 );
        OpenSeadragon.setPageScroll( scroll );
        expect(Dom.scrollPosition(document).left, "First call to 100,200 while already on 100,200.").toBe(100);
        expect(Dom.scrollPosition(document).top, "First call to 100,200 while already on 100,200.").toBe(200);

        // If window.pageXOffset is not supported, the getPageScroll method should
        // not have been redefined
        if ( typeof ( window.scrollTo ) === "undefined" ) {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must not be redefined when not moving.").toBe(OpenSeadragon.setPageScroll);
        } else {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must be redefined when window API is supported.").not.toBe(OpenSeadragon.setPageScroll);
        }


        OpenSeadragon.setPageScroll = originalSetPageScroll;
        Dom.scroll(document, 20000, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 20000);
        const actualScrollLeft = Dom.scrollPosition(document).left;
        const actualScrollTop = Dom.scrollPosition(document).top;
        Dom.scroll(document, 0, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 0);
        scroll = new OpenSeadragon.Point( 20000, 20000 );
        OpenSeadragon.setPageScroll( scroll );
        expect(Dom.scrollPosition(document).left, "First call to position above limits.").toBe(actualScrollLeft);
        expect(Dom.scrollPosition(document).top, "First call to position above limits.").toBe(actualScrollTop);
        expect(originalSetPageScroll, "Even if outside scroll limits, OpenSeadragon.setPageScroll can be " +
            "reassigned on first call.").not.toBe(OpenSeadragon.setPageScroll);


        const currentSetPageScroll = OpenSeadragon.setPageScroll;
        scroll = new OpenSeadragon.Point( 200, 200 );
        OpenSeadragon.setPageScroll( scroll );
        expect(Dom.scrollPosition(document).left, "Second call.").toBe(200);
        expect(Dom.scrollPosition(document).top, "Second call.").toBe(200);
        expect(currentSetPageScroll, "OpenSeadragon.setPageScroll must not be reassigned after first call.").toBe(OpenSeadragon.setPageScroll);


        // Teardown
        Dom.setSize(document.body, origWidth, Dom.size(document.body).height);
        Dom.setSize(document.body, Dom.size(document.body).width, origHeight);
        Dom.scroll(document, 0, Dom.scrollPosition(document).top);
        Dom.scroll(document, Dom.scrollPosition(document).left, 0);
    } );

});
