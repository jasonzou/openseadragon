/*
 * OpenSeadragon - ControlDock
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

import $ from "./openseadragon.js";
import { Control, ControlAnchor, type TControlOptions } from "./control";

/** The four corner containers a dock lays its anchored controls out in. */
export interface ControlDockCorners {
    topleft: HTMLElement;
    topright: HTMLElement;
    bottomright: HTMLElement;
    bottomleft: HTMLElement;
}

/**
 * The controls of a {@link OpenSeadragon.ControlDock}: an array of
 * {@link OpenSeadragon.Control}s that also holds the corner containers as
 * named properties.
 */
export type ControlDockControls = Control[] & ControlDockCorners;

/** Options of a {@link OpenSeadragon.ControlDock}; every option is copied onto the dock. */
export interface ControlDockOptions {
    /** The element (or its id) the dock's container is added to. */
    element?: string | Element;
    /** The dock's id; generated when omitted. */
    id?: string;
    /** The container to lay the controls out in; a new div when omitted. */
    container?: HTMLElement;
    /** Any other option is deep-copied onto the dock, as the Viewer's options are. */
    [option: string]: unknown;
}

/**
 * @class ControlDock
 * @classdesc Provides a container element (a &lt;form&gt; element) with support for the layout of control elements.
 *
 * @memberof OpenSeadragon
 */
export class ControlDock {
    /** The dock's id. */
    declare id: string;
    /** The element the controls are laid out in. */
    declare container: HTMLElement;
    /** The controls, plus the corner containers as named properties. */
    declare controls: ControlDockControls;
    /** The element the container was added to, if one was given. */
    declare element?: HTMLElement;

    constructor( options?: ControlDockOptions ) {
        const layouts = [ 'topleft', 'topright', 'bottomright', 'bottomleft'] as const;

        $.extend( true, this, {
            id: 'controldock-' + $.now() + '-' + Math.floor(Math.random() * 1000000),
            container: $.makeNeutralElement( 'div' ),
            controls: []
        }, options );

        // Disable the form's submit; otherwise button clicks and return keys
        // can trigger it.
        this.container.onsubmit = function() {
            return false;
        };

        if( this.element ){
            this.element = $.getElement( this.element ) as HTMLElement;
            this.element.appendChild( this.container );
            if( $.getElementStyle(this.element).position === 'static' ){
                this.element.style.position = 'relative';
            }
            this.container.style.width = '100%';
            this.container.style.height = '100%';
        }

        for( let i = 0; i < layouts.length; i++ ){
            const layout = layouts[ i ];
            const corner = $.makeNeutralElement( "div" ) as HTMLElement;
            this.controls[ layout ] = corner;
            corner.style.position = 'absolute';
            if ( layout.match( 'left' ) ){
                corner.style.left = '0px';
            }
            if ( layout.match( 'right' ) ){
                corner.style.right = '0px';
            }
            if ( layout.match( 'top' ) ){
                corner.style.top = '0px';
            }
            if ( layout.match( 'bottom' ) ){
                corner.style.bottom = '0px';
            }
        }

        this.container.appendChild( this.controls.topleft );
        this.container.appendChild( this.controls.topright );
        this.container.appendChild( this.controls.bottomright );
        this.container.appendChild( this.controls.bottomleft );
    }

    /**
     * Adds a control, laid out by its anchor. An element that is already a
     * control of this dock is ignored.
     * @function
     * @param {Element|String} element - the control's element, or its id.
     * @param {Object} controlOptions - see {@link OpenSeadragon.Control}.
     */
    addControl( element: string | Element, controlOptions: TControlOptions ): void {
        const target = $.getElement( element ) as HTMLElement;
        let div;

        if ( getControlIndex( this, target ) >= 0 ) {
            return;     // they're trying to add a duplicate control
        }

        switch ( controlOptions.anchor ) {
            case ControlAnchor.TOP_RIGHT:
                div = this.controls.topright;
                target.style.position = "relative";
                target.style.paddingRight = "0px";
                target.style.paddingTop = "0px";
                break;
            case ControlAnchor.BOTTOM_RIGHT:
                div = this.controls.bottomright;
                target.style.position = "relative";
                target.style.paddingRight = "0px";
                target.style.paddingBottom = "0px";
                break;
            case ControlAnchor.BOTTOM_LEFT:
                div = this.controls.bottomleft;
                target.style.position = "relative";
                target.style.paddingLeft = "0px";
                target.style.paddingBottom = "0px";
                break;
            case ControlAnchor.TOP_LEFT:
                div = this.controls.topleft;
                target.style.position = "relative";
                target.style.paddingLeft = "0px";
                target.style.paddingTop = "0px";
                break;
            case ControlAnchor.ABSOLUTE:
                div = this.container;
                target.style.margin = "0px";
                target.style.padding = "0px";
                break;
            default:
            case ControlAnchor.NONE:
                div = this.container;
                target.style.margin = "0px";
                target.style.padding = "0px";
                break;
        }

        // Through the namespace, as before, so a replaced OpenSeadragon.Control is used.
        this.controls.push(
            new $.Control( target, controlOptions, div )
        );
        target.style.display = "inline-block";
    }

    /**
     * Removes a control and destroys it; an element that is not a control
     * of this dock is ignored.
     * @function
     * @param {Element|String} element - the control's element, or its id.
     * @returns {OpenSeadragon.ControlDock} Chainable.
     */
    removeControl( element: string | Element ): this {
        const target = $.getElement( element );
        const i = getControlIndex( this, target );

        if ( i >= 0 ) {
            this.controls[ i ].destroy();
            this.controls.splice( i, 1 );
        }

        return this;
    }

    /**
     * Removes and destroys every control.
     * @function
     * @returns {OpenSeadragon.ControlDock} Chainable.
     */
    clearControls(): this {
        while ( this.controls.length > 0 ) {
            (this.controls.pop() as Control).destroy();
        }

        return this;
    }

    /**
     * Whether any control is visible.
     * @function
     * @returns {Boolean}
     */
    areControlsEnabled(): boolean {
        for ( let i = this.controls.length - 1; i >= 0; i-- ) {
            if ( this.controls[ i ].isVisible() ) {
                return true;
            }
        }

        return false;
    }

    /**
     * Shows or hides every control.
     * @function
     * @param {Boolean} enabled
     * @returns {OpenSeadragon.ControlDock} Chainable.
     */
    setControlsEnabled( enabled: boolean ): this {
        for (let i = this.controls.length - 1; i >= 0; i-- ) {
            this.controls[ i ].setVisible( enabled );
        }

        return this;
    }
}

///////////////////////////////////////////////////////////////////////////////
// Utility methods
///////////////////////////////////////////////////////////////////////////////
function getControlIndex( dock: ControlDock, element: Element | null ): number {
    const controls = dock.controls;

    for (let i = controls.length - 1; i >= 0; i-- ) {
        if ( controls[ i ].element === element ) {
            return i;
        }
    }

    return -1;
}

$.ControlDock = ControlDock;
