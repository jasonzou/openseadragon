import { beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('Polyfills', function() {

    beforeEach(function() {
        testLog.reset();
    });

    // ----------
    test( 'pageScroll', function() {
        // Setup
        const origWidth = $( "body" ).width(),
            origHeight = $( "body" ).height();
        $( "body" ).width( origWidth + 10000 );
        $( "body" ).height( origHeight + 10000 );
        $( document ).scrollLeft( 0 );
        $( document ).scrollTop( 0 );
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

        $( document ).scrollLeft( 200 );
        $( document ).scrollTop( 100 );
        scroll = originalGetPageScroll();
        expect(scroll.x, "First call to getScroll.").toBe(200);
        expect(scroll.y, "First call to getScroll.").toBe(100);

        $( document ).scrollLeft( 500 );
        $( document ).scrollTop( 600 );
        scroll = OpenSeadragon.getPageScroll();
        expect(scroll.x, "Second call to getScroll.").toBe(500);
        expect(scroll.y, "Second call to getScroll.").toBe(600);



        // Test set, must be imperatively be done after tests for get to not
        // break them.
        const originalSetPageScroll = OpenSeadragon.setPageScroll;

        $( document ).scrollLeft( 0 );
        $( document ).scrollTop( 0 );
        scroll = new OpenSeadragon.Point( 0, 0 );
        OpenSeadragon.setPageScroll( scroll );
        expect($( document ).scrollLeft(), "First call to 0,0 while already on 0,0.").toBe(0);
        expect($( document ).scrollTop(), "First call to 0,0 while already on 0,0.").toBe(0);

        // If window.pageXOffset is not supported, the getPageScroll method should
        // not have been redefined
        if ( typeof ( window.scrollTo ) === "undefined" ) {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must not be redefined when not moving.").toBe(OpenSeadragon.setPageScroll);
        } else {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must be redefined when window API is supported.").not.toBe(OpenSeadragon.setPageScroll);
        }


        OpenSeadragon.setPageScroll = originalSetPageScroll;
        $( document ).scrollLeft( 100 );
        $( document ).scrollTop( 200 );
        scroll = new OpenSeadragon.Point( 100, 200 );
        OpenSeadragon.setPageScroll( scroll );
        expect($( document ).scrollLeft(), "First call to 100,200 while already on 100,200.").toBe(100);
        expect($( document ).scrollTop(), "First call to 100,200 while already on 100,200.").toBe(200);

        // If window.pageXOffset is not supported, the getPageScroll method should
        // not have been redefined
        if ( typeof ( window.scrollTo ) === "undefined" ) {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must not be redefined when not moving.").toBe(OpenSeadragon.setPageScroll);
        } else {
            expect(originalSetPageScroll, "OpenSeadragon.setPageScroll must be redefined when window API is supported.").not.toBe(OpenSeadragon.setPageScroll);
        }


        OpenSeadragon.setPageScroll = originalSetPageScroll;
        $( document ).scrollLeft( 20000 );
        $( document ).scrollTop( 20000 );
        const actualScrollLeft = $( document ).scrollLeft();
        const actualScrollTop = $( document ).scrollTop();
        $( document ).scrollLeft( 0 );
        $( document ).scrollTop( 0 );
        scroll = new OpenSeadragon.Point( 20000, 20000 );
        OpenSeadragon.setPageScroll( scroll );
        expect($( document ).scrollLeft(), "First call to position above limits.").toBe(actualScrollLeft);
        expect($( document ).scrollTop(), "First call to position above limits.").toBe(actualScrollTop);
        expect(originalSetPageScroll, "Even if outside scroll limits, OpenSeadragon.setPageScroll can be " +
            "reassigned on first call.").not.toBe(OpenSeadragon.setPageScroll);


        const currentSetPageScroll = OpenSeadragon.setPageScroll;
        scroll = new OpenSeadragon.Point( 200, 200 );
        OpenSeadragon.setPageScroll( scroll );
        expect($( document ).scrollLeft(), "Second call.").toBe(200);
        expect($( document ).scrollTop(), "Second call.").toBe(200);
        expect(currentSetPageScroll, "OpenSeadragon.setPageScroll must not be reassigned after first call.").toBe(OpenSeadragon.setPageScroll);


        // Teardown
        $( "body" ).width( origWidth );
        $( "body" ).height( origHeight );
        $( document ).scrollLeft( 0 );
        $( document ).scrollTop( 0 );
    } );

});
