import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

// The specifier is reused with a different level url, index and replace flag.
type LegacyPyramidSpecifier = OpenSeadragon.TileSourceSpecifier & {
    tileSource: { type: string; levels: { url: string; width: number; height: number }[] };
};
/* global $, testLog */

( function() {
    let viewer;
    const drawerTypes = ['webgl','canvas'];
    drawerTypes.forEach(runDrawerTests);

    function runDrawerTests(drawerType){

        describe('Multi-Image-'+drawerType, function() {
            beforeEach(function() {
                Dom.appendTo('<div id="example"></div>', "#test-fixture");

                testLog.reset();

                viewer = OpenSeadragon( {
                    id: 'example',
                    prefixUrl: '/build/openseadragon/images/',
                    springStiffness: 100, // Faster animation = faster tests
                    drawer: drawerType
                });
            });

            afterEach(function() {
                if (viewer){
                    viewer.destroy();
                }

                viewer = null;
                Dom.remove(document.getElementById("example")!);
            });

            // ----------
            test( 'Multi-image operations', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                expect.assertions( 24 );
                viewer.addHandler( "open", function( ) {
                    expect.soft(1, "One item should be present after opening.").toBe(viewer.world.getItemCount( ));
                    const options: LegacyPyramidSpecifier = {
                        tileSource: {
                            type: 'legacy-image-pyramid',
                            levels: [ {
                                    url: "/test/data/A.png",
                                    width: 1000,
                                    height: 1000
                                } ]
                        }
                    };
                    viewer.addTiledImage( options );
                    viewer.world.addHandler( "add-item", function addFirstItemHandler( event ) {
                        viewer.world.removeHandler( "add-item", addFirstItemHandler );
                        const item1 = event.item;
                        expect.soft(viewer.world.getItemCount( ), "2 items should be present after adding a item.").toBe(2);
                        expect.soft(viewer.world.getIndexOfItem( item1 ), "The first added item should have a index of 1").toBe(1);
                        expect.soft(viewer.world.getItemAt( 1 ), "The item at index 1 should be the first added item.").toBe(item1);

                        viewer.addTiledImage( options );
                        viewer.world.addHandler( "add-item", function addSecondItemHandler( event ) {
                            viewer.world.removeHandler( "add-item", addSecondItemHandler );
                            const item2 = event.item;
                            expect.soft(viewer.world.getItemCount( ), "3 items should be present after adding a second item.").toBe(3);
                            expect.soft(viewer.world.getIndexOfItem( item2 ), "If not specified, a item should be added with the highest index.").toBe(2);
                            expect.soft(viewer.world.getItemAt( 2 ), "The item at index 2 should be the second added item.").toBe(item2);

                            viewer.world.addHandler( "item-index-change",
                                function itemIndexChangedHandler( event ) {
                                    viewer.world.removeHandler( "item-index-change",
                                        itemIndexChangedHandler );
                                    expect.soft(event.item, "The item which changed index should be item2").toBe(item2);
                                    expect.soft(event.previousIndex, "Previous index should be 2.").toBe(2);
                                    expect.soft(event.newIndex, "New index should be 1.").toBe(1);
                                });
                            viewer.world.setItemIndex( item2, 1 );
                            expect.soft(viewer.world.getIndexOfItem( item2 ), "Item2 index should be 1 after setItemIndex.").toBe(1);
                            expect.soft(viewer.world.getIndexOfItem( item1 ), "Item1 index should be 2 after setItemIndex.").toBe(2);
                            expect.soft(viewer.world.getItemAt( 1 ), "The item at index 1 should be item2.").toBe(item2);
                            expect.soft(viewer.world.getItemAt( 2 ), "The item at index 2 should be item1.").toBe(item1);

                            options.index = 2;
                            options.tileSource.levels[0].url = "/test/data/CCyan.png";
                            viewer.addTiledImage( options );
                            viewer.world.addHandler( "add-item", function addThirdItemHandler( event ) {
                                viewer.world.removeHandler( "add-item", addThirdItemHandler );
                                const item3 = event.item;
                                expect.soft(viewer.world.getItemCount( ), "4 items should be present after adding a third item.").toBe(4);
                                expect.soft(viewer.world.getIndexOfItem( item3 ), "Item 3 should be added with index 2.").toBe(2);
                                expect.soft(viewer.world.getIndexOfItem( item2 ), "Item 2 should stay at index 1.").toBe(1);

                                options.index = 2;
                                options.replace = true;
                                viewer.addTiledImage( options );
                                viewer.world.addHandler( "add-item", function replaceAddItemHandler( event ) {
                                    viewer.world.removeHandler( "add-item", replaceAddItemHandler );
                                    const item4 = event.item;
                                    expect.soft(viewer.world.getItemCount( ), "4 items should still be present after replacing the second item.").toBe(4);
                                    expect.soft(viewer.world.getIndexOfItem( item4 ), "Item 4 should be added with index 2.").toBe(2);
                                    expect.soft(viewer.world.getIndexOfItem( item3 ), "Item 3 should be at index -1.").toBe(-1);

                                    viewer.world.addHandler( "remove-item", function removeItemHandler( event ) {
                                        viewer.world.removeHandler( "remove-item", removeItemHandler );

                                        expect.soft(item2, "Removed item should be item2.").toBe(event.item);

                                        expect.soft(viewer.world.getIndexOfItem( item1 ), "Item 1 should be at index 2.").toBe(2);
                                        expect.soft(viewer.world.getIndexOfItem( item2 ), "Item 2 should be at index -1.").toBe(-1);
                                        expect.soft(viewer.world.getIndexOfItem( item4 ), "Item 4 should be at index 1.").toBe(1);

                                        done();
                                    });

                                    viewer.world.removeItem( item2 );
                                });
                            });
                        });
                    });
                });
                viewer.open( '/test/data/testpattern.dzi' );
                await finished;
            });

            // ----------
            test( 'Sequences as items', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                const options = {
                    tileSource: [{
                            type: 'legacy-image-pyramid',
                            levels: [{
                                    url: "/test/data/A.png",
                                    width: 1000,
                                    height: 1000
                                }]
                        }, {
                            type: 'legacy-image-pyramid',
                            levels: [{
                                    url: "/test/data/BBlue.png",
                                    width: 1000,
                                    height: 1000
                                }]
                        }]
                };

                viewer.addHandler( "open", function openHandler() {
                    viewer.removeHandler( "open", openHandler );

                    viewer.addHandler( "add-item-failed",
                        function addItemFailedHandler( event ) {
                            viewer.removeHandler( "add-item-failed", addItemFailedHandler );
                            expect.soft(event.message).toBe("[Viewer.addTiledImage] Sequences can not be added; add them one at a time instead.");
                            expect.soft(event.options, "Item failed event should give the options.").toBe(options);
                            done();
                        } );
                    viewer.addTiledImage( options );

                });
                viewer.open( '/test/data/testpattern.dzi' );
                await finished;
            });

            // ----------
            test('items are added in order', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                viewer.addHandler('open', function(event) {
                    expect.soft(viewer.world.getItemAt(0).getContentSize().y, 'first image is tall').toBe(2000);
                    expect.soft(viewer.world.getItemAt(0).getBounds().width, 'first image has 4 width').toBe(4);
                    expect.soft(viewer.world.getItemAt(1).getContentSize().x, 'second image is wide').toBe(2000);
                    expect.soft(viewer.world.getItemAt(1).getBounds().width, 'second image has 2 width').toBe(2);
                    done();
                });

                viewer.open([
                    {
                        tileSource: '/test/data/tall.dzi',
                        width: 4
                    }, {
                        tileSource: '/test/data/wide.dzi',
                        width: 2
                    }
                ]);
                await finished;
            });

            test('Viewer.addSimpleImage', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                viewer.addHandler("open", function openHandler() {
                    viewer.removeHandler("open", openHandler);
                    viewer.world.addHandler('add-item', function itemAdded(event) {
                        viewer.world.removeHandler('add-item', itemAdded);
                        expect.soft(event.item.opacity, 'Opacity option should be set when using addSimpleImage').toBe(0.5);
                        done();
                    });

                    viewer.addSimpleImage({
                        url: '/test/data/A.png',
                        opacity: 0.5
                    });
                });
                viewer.open('/test/data/testpattern.dzi');
                await finished;
            });

            test('Transparent image on top of others', async function() {
                const { promise: finished, resolve: done } = Promise.withResolvers<void>();
                viewer.open('/test/data/testpattern.dzi');

                function getPixelFromViewerScreenCoords(x, y) {
                    const density = OpenSeadragon.pixelDensityRatio;
                    const imageData = viewer.drawer.context.getImageData(x * density, y * density, 1, 1);
                    return {
                        r: imageData.data[0],
                        g: imageData.data[1],
                        b: imageData.data[2],
                        a: imageData.data[3]
                    };
                }

                viewer.addHandler('open', function() {
                    const firstImage = viewer.world.getItemAt(0);
                    firstImage.addHandler('fully-loaded-change', function() {
                        viewer.addOnceHandler('update-viewport', function(){
                            // Pixel 250,250 will be in the hole of the A
                            const expectedVal = getPixelFromViewerScreenCoords(250, 250);

                            expect.soft(expectedVal.r, 'Red channel should not be 0').not.toBe(0);
                            expect.soft(expectedVal.g, 'Green channel should not be 0').not.toBe(0);
                            expect.soft(expectedVal.b, 'Blue channel should not be 0').not.toBe(0);
                            expect.soft(expectedVal.a, 'Alpha channel should not be 0').not.toBe(0);

                            viewer.addSimpleImage({
                                url: '/test/data/A.png',
                                success: function() {
                                    const secondImage = viewer.world.getItemAt(1);
                                    secondImage.addHandler('fully-loaded-change',  function() {
                                        viewer.addOnceHandler('update-viewport', function(){
                                            const actualVal = getPixelFromViewerScreenCoords(250, 250);

                                            expect.soft(actualVal.r, 'Red channel should not change in transparent part of the A').toBe(expectedVal.r);
                                            expect.soft(actualVal.g, 'Green channel should not change in transparent part of the A').toBe(expectedVal.g);
                                            expect.soft(actualVal.b, 'Blue channel should not change in transparent part of the A').toBe(expectedVal.b);
                                            expect.soft(actualVal.a, 'Alpha channel should not change in transparent part of the A').toBe(expectedVal.a);

                                            const onAVal = getPixelFromViewerScreenCoords(333 , 250);
                                            expect.soft(onAVal.r, 'Red channel should be 0 on the A').toBe(0);
                                            expect.soft(onAVal.g, 'Green channel should be 0 on the A').toBe(0);
                                            expect.soft(onAVal.b, 'Blue channel should be 0 on the A').toBe(0);
                                            expect.soft(onAVal.a, 'Alpha channel should be 255 on the A').toBe(255);

                                            done();
                                        });
                                        // trigger a redraw so the event fires
                                        firstImage.redraw();
                                    });
                                }
                            });
                        });
                    });
                });
                await finished;
            });
        });
    }
})();
