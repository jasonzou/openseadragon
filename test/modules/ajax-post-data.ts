import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global testLog, Util */

//Testing of POST data propagation through the system

describe('AjaxPostData', function() {
    let POST_CAN_BE_MISSING = false;
    let POST_DATA = "";
    let URL_USED = "";
    const testPostData = function(data, context) {
        expect.soft((POST_CAN_BE_MISSING && (data === undefined || data === null))
            || data === POST_DATA, `${context} ${POST_CAN_BE_MISSING ? "has no POST data" : "receives expected POST data"}`).toBeTruthy();
    };
    const testUrl = function (url, context) {
        expect.soft((!POST_CAN_BE_MISSING && URL_USED.startsWith(url) && (url.indexOf(POST_DATA) === -1 || POST_DATA === ""))
            || url === URL_USED, `${context} ${POST_CAN_BE_MISSING ? "URL was not modified" : "URL was stripped of POST data"}`).toBeTruthy();
    };

    //each test must call these
    const configure = function(postDataNotAccepted, postDataUsed, urlUsed) {
        POST_CAN_BE_MISSING = postDataNotAccepted;
        POST_DATA = postDataUsed;
        URL_USED = urlUsed;
    };

    let viewer = null;
    let DONE = false;
    const OriginalLoader = OpenSeadragon.ImageLoader;
    const OriginalAjax = OpenSeadragon.makeAjaxRequest;

    const closeViewer = function() {
        if (viewer && viewer.close) {
            DONE ? viewer.destroy () : viewer.close();
        }
    }

    beforeEach(function () {
        testLog.reset();
        Dom.setHtml(document.getElementById("test-fixture")!, "<div id='example'></div>");

        //Substitute OSD parts so that it reports what it is doing
        // ES5 subclasses, the way legacy plugins write them
        OpenSeadragon.PostTestTileSource = function( this: OpenSeadragon.TileSource, options ) {
            //double test, actually received from configure(...)
            testPostData(options.postData, "TileSource::constructor");
            OpenSeadragon.TileSource.apply( this, [ options ] );
        };

        OpenSeadragon.extend( OpenSeadragon.PostTestTileSource.prototype, OpenSeadragon.TileSource.prototype, {
            supports: function( data, url ){
                return url.indexOf('.post') !== -1;
            },

            configure: function( data, url, postData ){
                testUrl(url, "TileSource::configure");
                testPostData(postData, "TileSource::configure");
                //some default data to trigger painting
                return {
                    postData: postData, //!important, pass to options object in the constructor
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

            getTileUrl: function( level, x, y ) {
                return URL_USED;
            },

            getTileAjaxHeaders: function( level, x, y ) {
                return {'Content-type': 'application/x-www-form-urlencoded'};
            },

            getTilePostData: function(level, x, y) {
                return this.postData;
            },

            tileExists: function ( level, x, y ) {
                return true;
            },
        });

        const Loader = function(this: OpenSeadragon.ImageLoader, options) {
            OriginalLoader.apply(this, [options]);
        };

        OpenSeadragon.extend( Loader.prototype, OpenSeadragon.ImageLoader.prototype, {
            addJob: function(options) {
                testUrl(options.src, "ImageJob::addJob");
                testPostData(options.postData, "ImageJob::addJob");

                if (viewer.loadTilesWithAjax) {
                    OriginalLoader.prototype.addJob.apply(this, [options]);
                } else {
                    //no ajax means we would wait for invalid image link to load, close - passed
                    setTimeout(() => {
                        viewer.close();
                    });
                }
            }
        });
        OpenSeadragon.ImageLoader = Loader as unknown as typeof OpenSeadragon.ImageLoader;

        let ajaxCounter = 0;
        // The mock reads the options object and answers with a stand-in for the XMLHttpRequest.
        OpenSeadragon.makeAjaxRequest = function( url: any, onSuccess, onError ) {
            let withCredentials;
            let headers;
            let responseType;
            let postData;
            let options;

            // Note that our preferred API is that you pass in a single object; the named
            // arguments are for legacy support.
            if( OpenSeadragon.isPlainObject( url ) ){
                onSuccess = url.success;
                onError = url.error;
                withCredentials = url.withCredentials;
                headers = url.headers;
                responseType = url.responseType || null;
                postData = url.postData || null;
                options = url; //save original stuff
                url = url.url;

                //since we test that postData value equals to "" but here is correctly parsed to null
                //to avoid POST request
                if (options.postData === "") {
                    expect.soft(postData == null, "Empty post data is parsed as null").toBeTruthy();
                } else {
                    testPostData(postData, "AJAX");
                }
            } else {
                testPostData(postData, "AJAX");
            }

            testUrl(url, "AJAX");

            //first AJAX firing is the image info getter, second is the first tile request: can exit
            ajaxCounter++;
            if (ajaxCounter > 1) {
                setTimeout(() => {
                    viewer.close();
                });
                return null;
            }

            const request: Promise<string> & { responseText?: string; status?: number } = Promise.resolve(url);
            //some required properties to pass through processResponse(...)
            request.responseText = "some text";
            request.status = 200;

            onSuccess(request);
            return request;
        } as unknown as typeof OpenSeadragon.makeAjaxRequest;
    });

    afterEach(function () {
        viewer = null;

        OpenSeadragon.ImageLoader = OriginalLoader;
        OpenSeadragon.makeAjaxRequest = OriginalAjax;
        OpenSeadragon.PostTestTileSource = null;
    });


    // ----------
    const testOpenUrl = function(withPost, withAjax) {
        return testOpen(URL_USED, withPost, withAjax);
    };

    const testOpen = function(tileSource, withPost, withAjax) {
        const timeWatcher = Util.timeWatcher(7000);

        viewer = OpenSeadragon({
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            tileSources:   tileSource,
            loadTilesWithAjax: withAjax,
            splitHashDataForPost: withPost,
        });

        const failHandler = function (event) {
            expect.soft(false, 'Open-failed shoud not be called. We have custom function of fetching the data that succeeds.').toBeTruthy();
        };
        viewer.addHandler('open-failed', failHandler);

        let openHandlerCalled = false;
        const openHandler = function(event) {
            viewer.removeHandler('open', openHandler);
            openHandlerCalled = true;
            closeViewer();
        };

        const readyHandler = function (event) {
            testPostData(event.item.source.getTilePostData(0, 0, 0), "event: 'add-item'");
            viewer.world.removeHandler('add-item', readyHandler);
            viewer.addHandler('close', closeHandler);
        };

        const closeHandler = function(event) {
            expect.soft(openHandlerCalled, 'Open event was sent.').toBeTruthy();

            viewer.removeHandler('close', closeHandler);
            Dom.empty(document.getElementById("example")!);
            expect.soft(true, 'Close event was sent').toBeTruthy();
            timeWatcher.done();
        };

        //make sure we call add-item before the system default 0 priority, it fires download on tiles and removes
        // which calls internally viewer.close
        viewer.world.addHandler('add-item', readyHandler, null, Infinity);
        viewer.addHandler('open', openHandler);
        return timeWatcher.finished;
    };

    // ----------
    test('Without Post Data, Without Ajax', function() {
        configure(true, "", 'someURL.post#somePostData=1&key=2');
        return testOpenUrl(false, false);
    });

    test('Without Post Data: Ajax GET', function() {
        configure(true, "", 'someURL.post#somePostData=1&key=2');
        return testOpenUrl(false, true);
    });

    test('With Post Data: Ajax POST', function() {
        configure(false, "testingPostDataSimple", 'someURL.post#testingPostDataSimple');
        return testOpenUrl(true, true);
    });

    test('With Post Data But No Ajax', function() {
        configure(false, "somePostData=1&key=2", 'someURL.post#somePostData=1&key=2');
        return testOpenUrl(true, false);
    });

    test('With Post Data BUT no post data', function() {
        configure(false, null, 'someURL.post');
        return testOpenUrl(true, true);
    });

    test('With Post Data Empty post data', function() {
        configure(false, "", 'someURL.post#');
        return testOpenUrl(true, true);
    });

    test('CustomTileSource No Ajax', function() {
        configure(true, "", 'someURL.post');
        return testOpen({
            height: 512 * 256,
            width: 512 * 256,
            tileSize: 256,
            minLevel: 8,
            getTileUrl: function (level, x, y) {
                return "someURL.post";
            }
        }, false, true);
    });

    test('CustomTileSource With Ajax', function() {
        configure(false, "d1=a1&d2=a2###", 'someURL.post');
        return testOpen({
            height: 512 * 256,
            width: 512 * 256,
            tileSize: 256,
            minLevel: 8,
            getTileUrl: function (level, x, y) {
                return "someURL.post";
            },
            getTilePostData (level, x, y) {
                return "d1=a1&d2=a2###";
            },
        }, true, true);
        DONE = true; // mark the module as completed so the viewer can be destroyed
    });

});
