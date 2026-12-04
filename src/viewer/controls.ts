/*
 * OpenSeadragon - Viewer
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


// The navigation controls of Viewer (src/viewer.ts): the default button
// images and the button actions. An internal part of Viewer, never listed in
// src/index.ts.

import $ from "../openseadragon.js";
import type { Viewer } from "../viewer";
import { THIS } from "./state";

/** The colors of the default button images. */
export interface ButtonColors {
    background?: string;
    icon?: string;
}

export function resolveUrl( prefix: string, url: string ): string {
    return prefix && !url.startsWith( "data:" ) ? prefix + url : url;
}


// Icon paths on a 24x24 grid, drawn as strokes.
const ROTATE_ICON = '<path d="M12 6A6.5 6.5 0 1 1 5.5 12.5"/><path d="M14.5 3.5 12 6l2.5 2.5"/>';


const ARROW_ICON = '<path d="M18 12H6"/><path d="M11 7l-5 5 5 5"/>';


const MIRROR = '<g transform="matrix(-1 0 0 1 24 0)">';


const NAV_ICONS: Record<string, string> = {
    zoomIn:      '<path d="M12 6.5v11M6.5 12h11"/>',
    zoomOut:     '<path d="M6.5 12h11"/>',
    home:        '<path d="M4.5 11.5 12 5l7.5 6.5"/><path d="M7 10v9h4v-5h2v5h4v-9"/>',
    fullpage:    '<path d="M5 9.5V5h4.5M14.5 5H19v4.5M19 14.5V19h-4.5M9.5 19H5v-4.5"/>',
    rotateleft:  ROTATE_ICON,
    rotateright: MIRROR + ROTATE_ICON + '</g>',
    flip:        '<path d="M12 4v16" stroke-dasharray="2 2.5"/><path d="M9 7.5 4 17h5z"/><path d="M15 7.5 20 17h-5z"/>',
    previous:    ARROW_ICON,
    next:        MIRROR + ARROW_ICON + '</g>'
};


const navImagesCache: Record<string, $.NavImages> = {};


// Builds the default button images as SVG data URLs, cached per color pair.
// The result is shared, so callers must not mutate it; the Viewer options merge deep-copies it.
export function makeNavImages( colors: ButtonColors ): $.NavImages {
    const bg = colors.background;
    const fg = colors.icon;
    const key = bg + "|" + fg;
    if ( navImagesCache[ key ] ) {
        return navImagesCache[ key ];
    }
    const states: Record<string, { fill?: string; fillOpacity: number; ring?: string; ringOpacity: number; icon?: string; shade: number }> = {
        REST:  { fill: bg, fillOpacity: 0.6, ring: fg, ringOpacity: 0.2, icon: fg, shade: 0 },
        GROUP: { fill: bg, fillOpacity: 0.8, ring: fg, ringOpacity: 0.3, icon: fg, shade: 0 },
        HOVER: { fill: fg, fillOpacity: 0.92, ring: bg, ringOpacity: 0.35, icon: bg, shade: 0 },
        DOWN:  { fill: fg, fillOpacity: 1, ring: bg, ringOpacity: 0.35, icon: bg, shade: 0.12 }
    };
    const navImages: Record<string, Record<string, string>> = {};
    Object.keys( NAV_ICONS ).forEach( name => {
        navImages[ name ] = {};
        Object.keys( states ).forEach( state => {
            const s = states[ state ];
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="35" height="34" viewBox="0 0 35 34">` +
                `<circle cx="17.5" cy="17" r="15.5" fill="${s.fill}" fill-opacity="${s.fillOpacity}" stroke="${s.ring}" stroke-opacity="${s.ringOpacity}"/>` +
                `<circle cx="17.5" cy="17" r="15.5" fill="${bg}" fill-opacity="${s.shade}"/>` +
                `<g transform="translate(5.5 5)" fill="none" stroke="${s.icon}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${NAV_ICONS[ name ]}</g>` +
                `</svg>`;
            navImages[ name ][ state ] = "data:image/svg+xml," + encodeURIComponent( svg );
        } );
    } );
    navImagesCache[ key ] = navImages as unknown as $.NavImages;
    return navImagesCache[ key ];
}


// Constrained zooms recompute zoom from bounds width, so they can stop one ULP (unit in the last place) short of the limit.
export function isAtZoomLimit( zoom: number, limit: number ): boolean {
    return Math.abs( zoom / limit - 1 ) < 1e-8;
}


export function setButtonAtZoomLimit( viewer: Viewer, button: $.Button | string | Element, atZoomLimit: boolean ): void {
    // Without the zoom control, zoomInButton/zoomOutButton keep the raw id or element from the options.
    if ( !( button instanceof $.Button ) ) {
        return;
    }
    if ( atZoomLimit && !button.isDisabled() ) {
        // A disabled button ignores pointer release, so a press-and-hold zoom would never end.
        viewer.endZoomAction();
    }
    button._setAtZoomLimit( atZoomLimit );
}


export function scheduleZoom( viewer: Viewer ): void {
    $.requestAnimationFrame( $.delegate( viewer, doZoom ) );
}


export function doZoom(this: Viewer): void {
    if ( THIS[ this.hash ].zooming && this.viewport) {
        const currentTime     = $.now();
        const deltaTime       = currentTime - ( THIS[ this.hash ].lastZoomTime as number );
        const adjustedFactor  = Math.pow( THIS[ this.hash ].zoomFactor as number, deltaTime / 1000 );

        this.viewport.zoomBy( adjustedFactor );
        this.viewport.applyConstraints();
        THIS[ this.hash ].lastZoomTime = currentTime;
        scheduleZoom( this );
    }
}


export function lightUp(this: Viewer): void {
    if (this.buttonGroup) {
        this.buttonGroup.emulateEnter();
        this.buttonGroup.emulateLeave();
    }
}


export function onHome(this: Viewer): void {
    if ( this.viewport ) {
        this.viewport.goHome();
    }
}


export function onFullScreen(this: Viewer): void {
    if ( this.isFullPage() && !$.isFullScreen() ) {
        // Is fullPage but not fullScreen
        this.setFullPage( false );
    } else {
        this.setFullScreen( !this.isFullPage() );
    }
    // correct for no mouseout event on change
    if ( this.buttonGroup ) {
        this.buttonGroup.emulateLeave();
    }
    this.fullPageButton.element.focus();
    if ( this.viewport ) {
        this.viewport.applyConstraints();
    }
}


export function onRotateLeft(this: Viewer): void {
    if ( this.viewport ) {
        let currRotation = this.viewport.getRotation();

        if ( this.viewport.flipped ){
          currRotation += this.rotationIncrement;
        } else {
          currRotation -= this.rotationIncrement;
        }
        this.viewport.setRotation(currRotation);
    }
}


export function onRotateRight(this: Viewer): void {
    if ( this.viewport ) {
        let currRotation = this.viewport.getRotation();

        if ( this.viewport.flipped ){
          currRotation -= this.rotationIncrement;
        } else {
          currRotation += this.rotationIncrement;
        }
        this.viewport.setRotation(currRotation);
    }
}


/**
 * Note: When pressed flip control button
 */
export function onFlip(this: Viewer): void {
   this.viewport.toggleFlip();
}
