import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global testLog, Util */

//Testing of TileSource with getTileUrl that returns a function

describe('TileSourceDynamicUrl', function() {
    let testActive = false;
    let done = null;
    let DYNAMIC_URL = "";
    let viewer = null;
    const OriginalAjax = OpenSeadragon.makeAjaxRequest;
    const OriginalTileGetUrl = OpenSeadragon.Tile.prototype.getUrl;
    // These variables allow tracking when the first request for data has finished
    let firstUrlPromise = null;
    let isFirstUrlPromiseResolved = false;
    let firstUrlPromiseResolver = null;

    /**
     * Set up shared variables for test
     */
    const configure = function(url, testDone) {
        testActive = true;
        DYNAMIC_URL = url;
        done = testDone;
        firstUrlPromise = new Promise<void>(resolve => {
            firstUrlPromiseResolver = () => {
                isFirstUrlPromiseResolved = true;
                resolve();
            };
        });
    };

    beforeEach(function () {
        testLog.reset();
        Dom.setHtml(document.getElementById("test-fixture")!, "<div id='example'></div>");

        // Add test tile source to OSD
        // an ES5 subclass, the way legacy plugins write them
        OpenSeadragon.DynamicUrlTestTileSource = function(this: OpenSeadragon.TileSource, options) {
            OpenSeadragon.TileSource.apply(this, [options]);
        };

        OpenSeadragon.extend( OpenSeadragon.DynamicUrlTestTileSource.prototype, OpenSeadragon.TileSource.prototype, {
            supports: function(_data, url){
                return url.indexOf('dynamic') !== -1;
            },

            configure: function(_data, url, postData){
                //some default data to trigger painting
                return {
                    postData: postData,
                    tilesUrl: url,
                    fileFormat: "jpg",
                    sizeData: {Width: 55, Height: 55},
                    width: 55,
                    height: 55,
                    tileSize: 55,
                    tileOverlap: 55,
                    minLevel: 1,
                    maxLevel: 1,
                    displayRects: []
                };
            },

            // getTileUrl return a function that must be called by Tile.getUrl
            getTileUrl: function(_level, _x, _y) {
                // Assert that custom tile source is called correctly
                expect.soft(true, 'DynamicUrlTileSource.getTileUrl called').toBeTruthy();
                return () => DYNAMIC_URL;
            },

            tileExists: function (_level, _x, _y) {
                return true;
            }
        });

        let hasCompletedImageInfoRequest = false;
        // The mock reads the options object and answers with a stand-in for the XMLHttpRequest.
        OpenSeadragon.makeAjaxRequest = function(url: any, onSuccess, onError) {
            // Note that our preferred API is that you pass in a single object; the named
            // arguments are for legacy support.
            if( OpenSeadragon.isPlainObject(url)){
                let withCredentials, headers, responseType, postData, options;
                onSuccess = url.success;
                onError = url.error;
                withCredentials = url.withCredentials;
                headers = url.headers;
                responseType = url.responseType || null;
                postData = url.postData || null;
                options = url; //save original stuff
                url = url.url;
            }

            //first AJAX firing is the image info getter, second is the first tile request: can exit
            if (hasCompletedImageInfoRequest) {
                // Assert dynamic url from tileSource is called
                expect.soft(url, 'Called dynamic url correctly: ' + DYNAMIC_URL).toBe(DYNAMIC_URL);
                // If we've only queried for one url, resolve that promise to set up second query
                // Otherwise close viewer
                if (isFirstUrlPromiseResolved) {
                    viewer.close();
                    done();
                } else {
                    firstUrlPromiseResolver();
                }

                return null;
            }

            hasCompletedImageInfoRequest = true;

            const request: Promise<string> & { responseText?: string; status?: number } = Promise.resolve(url);
            //some required properties to pass through processResponse(...)
            request.responseText = "some text";
            request.status = 200;

            onSuccess(request);
            return request;
        } as unknown as typeof OpenSeadragon.makeAjaxRequest;

        // Override Tile::getUrl to ensure getUrl is called successfully.
        OpenSeadragon.Tile.prototype.getUrl = function () {
            // only while the test is running: once the viewer has been
            // destroyed and testActive reset, ignore this
            if (testActive) {
                expect.soft(true, 'Tile.getUrl called').toBeTruthy();
            }
            return OriginalTileGetUrl.call(this);
        };
    });

    afterEach(function () {
        testActive = false;

        if (viewer){
            viewer.destroy();
        }

        viewer = null;

        OpenSeadragon.makeAjaxRequest = OriginalAjax;
        OpenSeadragon.Tile.prototype.getUrl = OriginalTileGetUrl;
    });


    /**
     * Create viewer for test
     */
    const testUrlCall = function(tileSourceUrl) {
        const timeWatcher = Util.timeWatcher(7000);

        viewer = OpenSeadragon({
            id: 'example',
            prefixUrl: '/build/openseadragon/images/',
            tileSources: tileSourceUrl,
            loadTilesWithAjax: true,
        });

        const failHandler = function (event) {
            expect.soft(false, "open failed: " + event.message).toBeTruthy();
            viewer.removeHandler('open-failed', failHandler);
            viewer.close();
        };
        viewer.addHandler('open-failed', failHandler);


        const openHandler = function(_event) {
            viewer.removeHandler('open', openHandler);
            expect.soft(true, 'Open event was sent').toBeTruthy();
            viewer.addHandler('close', closeHandler);
            viewer.world.draw();
        };

        const closeHandler = function(_event) {
            viewer.removeHandler('close', closeHandler);
            Dom.empty(document.getElementById("example")!);
            expect.soft(true, 'Close event was sent').toBeTruthy();
            timeWatcher.done();
        };
        viewer.addHandler('open', openHandler);

        return { viewer, finished: timeWatcher.finished };
    };

    // ----------
    test('TileSource.getTileUrl supports returning a function', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        configure('dynamicUrl', done);
        const { viewer, finished: closed } = testUrlCall('dynamicUrl');
        firstUrlPromise.then(() => {
            // after querying with first dynamic url, update the url and trigger new request
            DYNAMIC_URL = 'dynamicUrl2';
            delete viewer.world.getItemAt(0).tilesMatrix[1][0][0];
        })
        await Promise.all([finished, closed]);
    });
});
