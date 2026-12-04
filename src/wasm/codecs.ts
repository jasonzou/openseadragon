/*
 * OpenSeadragon - WebAssembly codecs
 *
 * Copyright (C) 2026 OpenSeadragon contributors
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
 * - Neither the name of OpenSeadragon nor the names of its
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

// Tiles in formats browsers do not decode - JPEG XL, JPEG 2000, TIFF (8 and
// 16 bits) - decoded by the codec modules built from rust/osd-jxl, osd-jp2
// and osd-tiff. TileSource downloads such a tile as bytes and tags it with
// its encoded type (src/internal/encoded-types.ts); the converter edges below
// decode it, in the decode worker when there is one:
//
//   jxlBytes, jp2Bytes → imageBitmap
//   tiffBytes → rawPixels (samples at their own bit depth) → imageBitmap
//   (through ImageOps.windowLevel and the tiled image's rawPixelsWindow)
//
// A codec loads on first use, following the viewer's `wasm` and `wasmUrl`
// options. Without it (wasm: false, blocked, missing), the browser's own
// decoder is tried (Safari decodes JPEG XL and TIFF), and the tile fails with
// a message naming the cause if it cannot decode the format either.

import $ from "../openseadragon.js";
import { decodeWasmInWorker } from "../datatypeconverter";
import { ImageOps } from "../imageops";
import type { RawPixels } from "../imageops";
import { decodeWithCodec, isTrap } from "../internal/wasm-abi";
import type { CodecExports, DecodedSamples } from "../internal/wasm-abi";
import { highByteLut, rawToRgba } from "../internal/pixels";
import type { EncodedType } from "../internal/encoded-types";
import { dropModule, loadCodec } from "./loader";
import type { LoadedWasmModule, WasmMode } from "./loader";

interface Codec {
    /** The module name: `<name>.wasm`. */
    module: string;
    /** The format, for messages. */
    label: string;
    /** The MIME type, for the browser's decoder. */
    mime: string;
    /** What the decoder delivers: RGBA, or samples at their own depth. */
    output: "bitmap" | "raw";
}

const CODECS: Record<EncodedType, Codec> = {
    jxlBytes: { module: "osd_jxl", label: "JPEG XL", mime: "image/jxl", output: "bitmap" },
    jp2Bytes: { module: "osd_jp2", label: "JPEG 2000", mime: "image/jp2", output: "bitmap" },
    tiffBytes: { module: "osd_tiff", label: "TIFF", mime: "image/tiff", output: "raw" }
};

function wasmOptions(tile: $.Tile): { mode: WasmMode; url: string | null } {
    const viewer = tile && tile.tiledImage && tile.tiledImage.viewer;
    return {
        mode: viewer && viewer.wasm !== undefined ? viewer.wasm : "auto",
        url: viewer ? viewer.wasmUrl || null : null
    };
}

function toBitmap(samples: DecodedSamples): Promise<ImageBitmap> {
    const rgba = new Uint8ClampedArray(samples.width * samples.height * 4);
    rawToRgba(samples.data, samples.channels, highByteLut(samples.bitDepth), rgba);
    return createImageBitmap(new ImageData(rgba, samples.width, samples.height), { colorSpaceConversion: "none" });
}

// The decode on the main thread, with the loader's instance: when there is no
// worker, or it died or stalled.
function decodeHere(loaded: LoadedWasmModule, codec: Codec, bytes: ArrayBuffer, url: string | null): DecodedSamples {
    try {
        return decodeWithCodec(loaded.instance.exports as unknown as CodecExports, new Uint8Array(bytes));
    } catch (error) {
        if (isTrap(error)) {
            dropModule(codec.module, url);
        }
        throw error;
    }
}

function decodeNatively(codec: Codec, bytes: ArrayBuffer, reason: string): Promise<ImageBitmap> {
    return createImageBitmap(new Blob([bytes], { type: codec.mime }), { colorSpaceConversion: "none" })
        .catch(() => {
            throw new Error(codec.label + " tiles need WebAssembly, and " + reason +
                " (see OpenSeadragon.wasmStatus()); this browser cannot decode them either.");
        });
}

/**
 * @internal
 * Decodes an encoded tile: an ImageBitmap, or for TIFF the samples.
 */
export function decodeEncoded(tile: $.Tile, bytes: ArrayBuffer, type: EncodedType): Promise<ImageBitmap | RawPixels> {
    const codec = CODECS[type];
    const { mode, url } = wasmOptions(tile);
    return loadCodec(codec.module, mode, url).then(loaded => {
        if (!loaded) {
            return decodeNatively(codec, bytes, mode === false ? "the wasm option is false" :
                codec.module + ".wasm could not be loaded");
        }
        return decodeWasmInWorker<ImageBitmap | DecodedSamples>(type, loaded.module, bytes, codec.output).then(result => {
            if (result) {
                return result as ImageBitmap | RawPixels;
            }
            const samples = decodeHere(loaded, codec, bytes, url);
            return codec.output === "raw" ? samples as RawPixels : toBitmap(samples);
        });
    });
}

function decodeError(type: EncodedType, error: unknown): Error {
    const message = error instanceof Error ? error.message : String(error);
    return new Error(message.indexOf(CODECS[type].label) === 0 ? message : CODECS[type].label + ": " + message);
}

function learnCodec(type: EncodedType, to: "imageBitmap" | "rawPixels"): void {
    $.converter.learn(type, to, (tile: $.Tile, bytes: ArrayBuffer) => {
        if (!$.supportsAsync) {
            return $.Promise.reject("Not supported in sync mode!");
        }
        return decodeEncoded(tile, bytes, type).catch(error => {
            throw decodeError(type, error);
        });
    }, 1, 1);
    // The bytes are never written to: a copy can share them, like a Blob.
    $.converter.learn(type, type, (tile: $.Tile, bytes: ArrayBuffer) => bytes, 0, 1);
}

learnCodec("jxlBytes", "imageBitmap");
learnCodec("jp2Bytes", "imageBitmap");
learnCodec("tiffBytes", "rawPixels");

$.converter.learn("rawPixels", "imageBitmap", (tile: $.Tile, raw: RawPixels) => {
    if (!$.supportsAsync) {
        return $.Promise.reject("Not supported in sync mode!");
    }
    const window = tile && tile.tiledImage && tile.tiledImage.rawPixelsWindow;
    const converted = window ?
        ImageOps.windowLevelAsync(raw, window.center, window.width) :
        ImageOps.windowLevelAsync(raw);
    return converted.then(img => createImageBitmap(img, { colorSpaceConversion: "none" }));
}, 1, 1);
$.converter.learn("rawPixels", "rawPixels", (tile: $.Tile, raw: RawPixels) => ({
    width: raw.width,
    height: raw.height,
    channels: raw.channels,
    bitDepth: raw.bitDepth,
    data: raw.data.slice()
}), 1, 1);

// Tile sources that check the format (Deep Zoom, IIIF preferredFormats)
// accept these where WebAssembly exists. A viewer with wasm: false then gets
// tiles that fail with the reason above, unless the browser decodes them.
if (typeof WebAssembly === "object") {
    $.setImageFormatsSupported({ jxl: true, jp2: true, j2k: true, jpf: true, jpx: true, tif: true, tiff: true });
}
