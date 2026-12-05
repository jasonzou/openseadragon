/*
 * OpenSeadragon - ButtonGroup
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
import type { Button } from "./button";

/** Options of a {@link OpenSeadragon.ButtonGroup}; every option is copied onto the group. */
export interface ButtonGroupOptions {
    /** The buttons; their elements are added to the group element. */
    buttons?: Button[];
    /** Element to use as the container; a div is created when omitted. */
    element?: Element;
    /** When set, the buttons are not added to the element and it is not styled. */
    group?: unknown;
    /** Click time threshold of the tracker (default from DEFAULT_SETTINGS). */
    clickTimeThreshold?: number;
    /** Click distance threshold of the tracker (default from DEFAULT_SETTINGS). */
    clickDistThreshold?: number;
    /** A label for the group (not shown yet). */
    labelText?: string;
}

/**
 * @class ButtonGroup
 * @classdesc Manages events on groups of buttons.
 *
 * @memberof OpenSeadragon
 * @param {Object} options - A dictionary of settings applied against the entire group of buttons.
 * @param {Array} options.buttons Array of buttons
 * @param {Element} [options.element] Element to use as the container
 **/
export class ButtonGroup {
    /**
     * An array containing the buttons themselves.
     * @member {Array} buttons
     * @memberof OpenSeadragon.ButtonGroup#
     */
    declare buttons: Button[];
    /** Click time threshold of the tracker. */
    declare clickTimeThreshold: number;
    /** Click distance threshold of the tracker. */
    declare clickDistThreshold: number;
    /** A label for the group (not shown yet). @internal */
    declare labelText: string;
    /**
     * The shared container for the buttons.
     * @member {Element} element
     * @memberof OpenSeadragon.ButtonGroup#
     */
    declare element: HTMLElement;
    /**
     * Tracks mouse/touch/key events across the group of buttons.
     * @member {OpenSeadragon.MouseTracker} tracker
     * @memberof OpenSeadragon.ButtonGroup#
     */
    declare tracker: $.MouseTracker;

    constructor( options: ButtonGroupOptions ) {

        $.extend( true, this, {
            buttons:            [],
            clickTimeThreshold: $.DEFAULT_SETTINGS.clickTimeThreshold,
            clickDistThreshold: $.DEFAULT_SETTINGS.clickDistThreshold,
            labelText:          ""
        }, options );

        // copy the button elements  TODO: Why?
        const buttons = this.buttons.concat([]);

        this.element = (options.element || $.makeNeutralElement( "div" )) as HTMLElement;

        // TODO What if there IS an options.group specified?
        if( !options.group ){
            this.element.style.display = "inline-block";
            //this.label   = $.makeNeutralElement( "label" );
            //TODO: support labels for ButtonGroups
            //this.label.innerHTML = this.labelText;
            //this.element.appendChild( this.label );
            for ( let i = 0; i < buttons.length; i++ ) {
                this.element.appendChild( buttons[ i ].element );
            }
        }

        $.setElementTouchActionNone( this.element );

        this.tracker = new $.MouseTracker({
            userData:           'ButtonGroup.tracker',
            element:            this.element,
            clickTimeThreshold: this.clickTimeThreshold,
            clickDistThreshold: this.clickDistThreshold,
            enterHandler: () => {
                for ( let i = 0; i < this.buttons.length; i++ ) {
                    this.buttons[ i ].notifyGroupEnter();
                }
            },
            leaveHandler: ( event: $.EnterLeaveMouseTrackerEvent ) => {
                if ( !event.insideElementPressed ) {
                    for ( let i = 0; i < this.buttons.length; i++ ) {
                        this.buttons[ i ].notifyGroupExit();
                    }
                }
            },
        });
    }

    /**
     * Adds the given button to this button group.
     *
     * @function
     * @param {OpenSeadragon.Button} button
     */
    addButton( button: Button ): void {
        this.buttons.push(button);
        this.element.appendChild(button.element);
    }

    /**
     * TODO: Figure out why this is used on the public API and if a more useful
     * api can be created.
     * @function
     * @private
     * @internal
     */
    emulateEnter(): void {
        // A minimal event, as before: the handler reads nothing from it.
        (this.tracker.enterHandler as $.EventHandler<$.EnterLeaveMouseTrackerEvent>)(
            { eventSource: this.tracker } as $.EnterLeaveMouseTrackerEvent );
    }

    /**
     * TODO: Figure out why this is used on the public API and if a more useful
     * api can be created.
     * @function
     * @private
     * @internal
     */
    emulateLeave(): void {
        // insideElementPressed is undefined, so the buttons are notified.
        (this.tracker.leaveHandler as $.EventHandler<$.EnterLeaveMouseTrackerEvent>)(
            { eventSource: this.tracker } as $.EnterLeaveMouseTrackerEvent );
    }

    /**
     * Removes the buttons from the group element and destroys them, then the
     * tracker. The group cannot be used afterwards; its element is released.
     * @function
     */
    destroy(): void {
        while (this.buttons.length) {
            const button = this.buttons.pop() as Button;
            // With options.group the buttons were never appended here.
            if (button.element.parentNode === this.element) {
                this.element.removeChild(button.element);
            }
            button.destroy();
        }
        this.tracker.destroy();
        // Released as before; the type keeps describing a live group.
        this.element = null as unknown as HTMLElement;
    }
}

$.ButtonGroup = ButtonGroup;
