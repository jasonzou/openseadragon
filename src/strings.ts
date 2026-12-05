/*
 * OpenSeadragon - getString/setString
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

/** A table of strings, nested by the dotted parts of their names. */
interface StringTable {
    [name: string]: string | StringTable;
}

//TODO: I guess this is where the i18n needs to be reimplemented.  I'll look
//      into existing patterns for i18n in javascript but i think that mimicking
//      pythons gettext might be a reasonable approach.
const I18N: StringTable = {
    Errors: {
        Dzc:            "Sorry, we don't support Deep Zoom Collections!",
        Dzi:            "Hmm, this doesn't appear to be a valid Deep Zoom Image.",
        Xml:            "Hmm, this doesn't appear to be a valid Deep Zoom Image.",
        ImageFormat:    "Sorry, we don't support {0}-based Deep Zoom Images.",
        Security:       "It looks like a security restriction stopped us from " +
                        "loading this Deep Zoom Image.",
        Status:         "This space unintentionally left blank ({0} {1}).",
        OpenFailed:     "Unable to open {0}: {1}",
        IIIF:           "Hmm, this doesn't appear to be a valid IIIF Image API info.json."
    },

    Tooltips: {
        FullPage:       "Toggle full page",
        Home:           "Go home",
        ZoomIn:         "Zoom in",
        ZoomOut:        "Zoom out",
        NextPage:       "Next page",
        PreviousPage:   "Previous page",
        RotateLeft:     "Rotate left",
        RotateRight:    "Rotate right",
        Flip:           "Flip Horizontally"
    },

    GestureHints: {
        Touch:          "Use two fingers to pan the image",
        Scroll:         "Use {0} + scroll to zoom the image"
    }
};

/**
 * Looks up a string by its dotted name (e.g. `"Errors.OpenFailed"`) and
 * replaces each placeholder `{n}` with the n-th of the replacement arguments
 * (an empty string if there is none). Logs an error and returns an empty
 * string if the name is not a string.
 * @function getString
 * @memberof OpenSeadragon
 * @param {String} prop The dotted name of the string.
 * @param {...*} args The replacements for `{0}`, `{1}`, ...
 * @returns {String}
 */
export function getString(prop: string, ...args: unknown[]): string {
    const props = prop.split('.');
    let container: unknown = I18N;
    let i;

    for (i = 0; i < props.length - 1; i++) {
        // in case not a subproperty
        container = (container as Record<string, unknown>)[props[i]] || {};
    }
    let string = (container as Record<string, unknown>)[props[i]];

    if (typeof string !== "string") {
        $.console.error("Untranslated source string:", prop);
        string = ""; // FIXME: this breaks gettext()-style convention, which would return source
    }

    return (string as string).replace(/\{\d+\}/g, function(capture) {
        const index = parseInt((capture.match(/\d+/) as RegExpMatchArray)[0], 10);
        return index < args.length ? String(args[index]) : "";
    });
}

/**
 * Sets the string with the given dotted name, creating the tables on the way.
 * @function setString
 * @memberof OpenSeadragon
 * @param {String} prop The dotted name of the string.
 * @param {*} value
 */
export function setString(prop: string, value: string): void {
    const props = prop.split('.');
    let container = I18N;
    let i;

    for (i = 0; i < props.length - 1; i++) {
        if (!container[props[i]]) {
            container[props[i]] = {};
        }
        container = container[props[i]] as StringTable;
    }

    container[props[i]] = value;
}

$.extend($, { getString, setString });
