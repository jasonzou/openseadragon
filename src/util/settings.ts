/*
 * OpenSeadragon
 *
 * Copyright (C) 2009 CodePlex Foundation
 * Copyright (C) 2010-2025 OpenSeadragon contributors
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * - Redistributions of source code must retain the above copyright notice,
 *   this list of conditions and the following disclaimer.
 *
 * - Redistributions in binary form must reproduce the above copyright
 *   notice, this list of conditions and the following disclaimer in the
 *   documentation and/or other materials provided with the distribution.
 *
 * - Neither the name of CodePlex Foundation nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * Portions of this source file taken from jQuery:
 *
 * Copyright 2011 John Resig
 *
 * Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to
 * the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

/*
 * Portions of this source file taken from mattsnider.com:
 *
 * Copyright (c) 2006-2013 Matt Snider
 *
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense,
 * and/or sell copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 * OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
 * IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
 * CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT
 * OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
 * THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */


// The default settings and the enumerations defined with them.

function isIOSDevice(): boolean {
    if (typeof navigator !== 'object') {
        return false;
    }
    const userAgent = navigator.userAgent;
    if (typeof userAgent !== 'string') {
        return false;
    }
    return userAgent.indexOf('iPhone') !== -1 ||
           userAgent.indexOf('iPad') !== -1 ||
           userAgent.indexOf('iPod') !== -1;
}

/**
 * The default values for the optional settings documented at {@link OpenSeadragon.Options}.
 * @member {Object} DEFAULT_SETTINGS
 * @memberof OpenSeadragon
 * @static
 * @type {Object}
 */
export const DEFAULT_SETTINGS = {
    //DATA SOURCE DETAILS
    xmlPath:                null,
    tileSources:            null,
    tileHost:               null,
    initialPage:            0,
    crossOriginPolicy:      false,
    ajaxWithCredentials:    false,
    loadTilesWithAjax:      false,
    ajaxHeaders:            {},
    splitHashDataForPost:   false,
    callTileLoadedWithCachedData: false,

    //PAN AND ZOOM SETTINGS AND CONSTRAINTS
    panHorizontal:          true,
    panVertical:            true,
    constrainDuringPan:     false,
    wrapHorizontal:         false,
    wrapVertical:           false,
    visibilityRatio:        0.5, //-> how much of the viewer can be negative space
    minPixelRatio:          0.5, //->closer to 0 draws tiles meant for a higher zoom at this zoom
    discardLevelsBelowDownsampleRatio: 1,
    defaultZoomLevel:       0,
    minZoomLevel:           null,
    maxZoomLevel:           null,
    homeFillsViewer:        false,

    //UI RESPONSIVENESS AND FEEL
    clickTimeThreshold:     300,
    clickDistThreshold:     5,
    dblClickTimeThreshold:  300,
    dblClickDistThreshold:  20,
    springStiffness:        6.5,
    animationTime:          1.2,
    loadDestinationTilesOnAnimation: true,
    gestureSettingsMouse:   {
        dragToPan: true,
        scrollToZoom: true,
        clickToZoom: true,
        dblClickToZoom: false,
        dblClickDragToZoom: false,
        pinchToZoom: false,
        zoomToRefPoint: true,
        flickEnabled: false,
        flickMinSpeed: 120,
        flickMomentum: 0.25,
        pinchRotate: false
    },
    gestureSettingsTouch:   {
        dragToPan: true,
        scrollToZoom: false,
        clickToZoom: false,
        dblClickToZoom: true,
        dblClickDragToZoom: true,
        pinchToZoom: true,
        zoomToRefPoint: true,
        flickEnabled: true,
        flickMinSpeed: 120,
        flickMomentum: 0.25,
        pinchRotate: false
    },
    gestureSettingsPen:     {
        dragToPan: true,
        scrollToZoom: false,
        clickToZoom: true,
        dblClickToZoom: false,
        dblClickDragToZoom: false,
        pinchToZoom: false,
        zoomToRefPoint: true,
        flickEnabled: false,
        flickMinSpeed: 120,
        flickMomentum: 0.25,
        pinchRotate: false
    },
    gestureSettingsUnknown: {
        dragToPan: true,
        scrollToZoom: false,
        clickToZoom: false,
        dblClickToZoom: true,
        dblClickDragToZoom: false,
        pinchToZoom: true,
        zoomToRefPoint: true,
        flickEnabled: true,
        flickMinSpeed: 120,
        flickMomentum: 0.25,
        pinchRotate: false
    },
    cooperativeGestures:    false,
    zoomPerClick:           2,
    zoomPerScroll:          1.2,
    zoomPerDblClickDrag:    1.2,
    zoomPerSecond:          1.0,
    blendTime:              0,
    alwaysBlend:            false,
    autoHideControls:       true,
    immediateRender:        false,
    minZoomImageRatio:      0.9, //-> closer to 0 allows zoom out to infinity
    maxZoomPixelRatio:      1.1, //-> higher allows 'over zoom' into pixels
    smoothTileEdgesMinZoom: 1.1, //-> higher than maxZoomPixelRatio disables it
    iOSDevice:              isIOSDevice(),
    pixelsPerWheelLine:     40,
    pixelsPerArrowPress:    40,
    autoResize:             true,
    preserveImageSizeOnResize: false, // requires autoResize=true
    minScrollDeltaTime:     50,
    rotationIncrement:      90,
    maxTilesPerFrame:       1,

    //DEFAULT CONTROL SETTINGS
    showSequenceControl:     true,  //SEQUENCE
    sequenceControlAnchor:   null,  //SEQUENCE
    preserveViewport:        false, //SEQUENCE
    preserveOverlays:        false, //SEQUENCE
    navPrevNextWrap:         false, //SEQUENCE
    showNavigationControl:   true,  //ZOOM/HOME/FULL/ROTATION
    navigationControlAnchor: null,  //ZOOM/HOME/FULL/ROTATION
    showZoomControl:         true,  //ZOOM
    showHomeControl:         true,  //HOME
    showFullPageControl:     true,  //FULL
    showRotationControl:     false, //ROTATION
    showFlipControl:         false,  //FLIP
    controlsFadeDelay:       2000,  //ZOOM/HOME/FULL/SEQUENCE
    controlsFadeLength:      1500,  //ZOOM/HOME/FULL/SEQUENCE
    mouseNavEnabled:         true,  //GENERAL MOUSE INTERACTIVITY
    keyboardNavEnabled:      true,  //GENERAL KEYBOARD INTERACTIVITY

    //VIEWPORT NAVIGATOR SETTINGS
    showNavigator:              false,
    navigatorElement:           null,
    navigatorId:                null,
    navigatorPosition:          null,
    navigatorSizeRatio:         0.2,
    navigatorMaintainSizeRatio: false,
    navigatorTop:               null,
    navigatorLeft:              null,
    navigatorHeight:            null,
    navigatorWidth:             null,
    navigatorAutoFade:          true,
    navigatorRotate:            true,
    navigatorBackground:        '#000',
    navigatorOpacity:           0.8,
    navigatorBorderColor:       '#555',
    navigatorDisplayRegionColor: '#900',
    navigatorDrawer:            null,

    // INITIAL ROTATION
    degrees:                    0,

    // INITIAL FLIP STATE
    flipped:                          false,
    overlayPreserveContentDirection:  true,

    // APPEARANCE
    opacity:                           1, // to be passed into each TiledImage
    compositeOperation:                null, // to be passed into each TiledImage

    // DRAWER SETTINGS
    drawer:                            ['auto', 'webgl', 'canvas', 'html'], // prefer using auto, then webgl (with WebGL2 if available), then canvas (i.e. context2d), then fallback to html
    // DRAWER CONFIGURATIONS
    drawerOptions: {
        // [drawer-id]: {options} map
    },

    // TILED IMAGE SETTINGS
    preload:                           false, // to be passed into each TiledImage
    imageSmoothingEnabled:             true,  // to be passed into each TiledImage
    placeholderFillStyle:              null,  // to be passed into each TiledImage
    subPixelRoundingForTransparency:   null,  // to be passed into each TiledImage

    //REFERENCE STRIP SETTINGS
    showReferenceStrip:          false,
    referenceStripScroll:       'horizontal',
    referenceStripElement:       null,
    referenceStripHeight:        null,
    referenceStripWidth:         null,
    referenceStripPosition:      'BOTTOM_LEFT',
    referenceStripSizeRatio:     0.2,

    //COLLECTION VISUALIZATION SETTINGS
    collectionRows:         3, //or columns depending on layout
    collectionColumns:      0, //columns in horizontal layout, rows in vertical layout
    collectionLayout:       'horizontal', //vertical
    collectionMode:         false,
    collectionTileSize:     800,
    collectionTileMargin:   80,

    //PERFORMANCE SETTINGS
    imageLoaderLimit:       0,
    maxImageCacheCount:     200,
    wasm:                   "auto",
    wasmUrl:                null,
    timeout:                30000,
    tileRetryMax:           0,
    tileRetryDelay:         2500,

    //INTERFACE RESOURCE SETTINGS
    prefixUrl:              "/images/",
    buttonColors: {
        background: "#f4f5f7",
        icon:       "#1f2329"
    },

    //DEVELOPER SETTINGS
    debugMode:              false,
    debugGridColor:         ['#437AB2', '#1B9E77', '#D95F02', '#7570B3', '#E7298A', '#66A61E', '#E6AB02', '#A6761D', '#666666'],
    silenceMultiImageWarnings: false

};

/**
 * An enumeration of Browser vendors.
 * @member {Object} BROWSERS
 * @memberof OpenSeadragon
 * @static
 * @type {Object}
 * @property {Number} UNKNOWN
 * @property {Number} IE
 * @property {Number} FIREFOX
 * @property {Number} SAFARI
 * @property {Number} CHROME
 * @property {Number} OPERA
 * @property {Number} EDGE
 * @property {Number} CHROMEEDGE
 */
export const BROWSERS = {
    UNKNOWN:    0,
    IE:         1,
    FIREFOX:    2,
    SAFARI:     3,
    CHROME:     4,
    OPERA:      5,
    EDGE:       6,
    CHROMEEDGE: 7
};

/**
 * An enumeration of when subpixel rounding should occur.
 * @member {Object} SUBPIXEL_ROUNDING_OCCURRENCES
 * @memberof OpenSeadragon
 * @static
 * @type {Object}
 * @property {Number} NEVER Never apply subpixel rounding for transparency.
 * @property {Number} ONLY_AT_REST Do not apply subpixel rounding for transparency during animation (panning, zoom, rotation) and apply it once animation is over.
 * @property {Number} ALWAYS Apply subpixel rounding for transparency during animation and when animation is over.
 */
export const SUBPIXEL_ROUNDING_OCCURRENCES = {
    NEVER:        0,
    ONLY_AT_REST: 1,
    ALWAYS:       2
};
