/*
 * OpenSeadragon - image operations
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

// OpenSeadragon.ImageOps: pixel operations for plugins (the tile-invalidated
// event's context2d data) and for high-bit-depth tiles. Each operation works
// in TypeScript, synchronously; the *Async variants may run the same kernel
// in osd_core.wasm (rust/osd-core/src/imageops.rs), where it measured faster
// (see WASM_KERNELS). Both twins apply tables computed here, so their
// results are identical byte for byte.

import $ from "./openseadragon.js";
import { applyLut, colormap as colormapKernel, rawToRgba } from "./internal/pixels";
import { checkStatus, isTrap, view, withAllocations } from "./internal/wasm-abi";
import { dropModule, loadCore } from "./wasm/loader";
import type { CoreExports, WasmMode } from "./wasm/loader";

/**
 * Samples at their own bit depth, as a high-bit-depth decoder delivers them
 * (the `rawPixels` data type of TIFF tiles): interleaved, rows top to
 * bottom, 1 to 4 channels (grey, grey + alpha, RGB, RGBA; alpha not
 * premultiplied), 8 or 16 bits per sample.
 */
export interface RawPixels {
    width: number;
    height: number;
    channels: 1 | 2 | 3 | 4;
    bitDepth: 8 | 16;
    data: Uint8Array | Uint16Array;
}

/**
 * The window of sample values mapped to 0..255 by
 * {@link OpenSeadragon.ImageOps.windowLevel}: `center - width / 2` maps to
 * 0 and `center + width / 2` to 255.
 */
export interface RawPixelsWindow {
    center: number;
    width: number;
}

type Kernel = "lut" | "colormap" | "raw";

// Which kernels the *Async variants run in WebAssembly: those at least twice
// as fast as TypeScript on 512 x 512 tiles, copies included (W2 go/no-go in
// myviewer.md; test/modules/imageops-benchmark.ts, Chromium, 2026-12-04):
// lut ~10x and colormap ~2.5x go; raw (window/level) ~0.7x stays in
// TypeScript, since copying 16-bit samples and a 64 KiB table in costs more
// than the loop it saves.
const WASM_KERNELS: Record<Kernel, boolean> = { lut: true, colormap: true, raw: false };

function clampByte(value: number): number {
    return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

// One table for red, green and blue: f applied to 0..255.
function channelLut(f: (value: number) => number): Uint8Array {
    const lut = new Uint8Array(768);
    for (let v = 0; v < 256; v++) {
        lut[v] = lut[256 + v] = lut[512 + v] = clampByte(f(v));
    }
    return lut;
}

// 256 RGB triplets: grey level → color.
function greyLut(f: (level: number) => number): Uint8Array {
    const lut = new Uint8Array(768);
    for (let level = 0; level < 256; level++) {
        lut[3 * level] = lut[3 * level + 1] = lut[3 * level + 2] = clampByte(f(level));
    }
    return lut;
}

function brightnessLut(amount: number): Uint8Array {
    return channelLut(v => v + amount);
}

function contrastLut(amount: number): Uint8Array {
    const a = Math.max(-255, Math.min(255, amount));
    const factor = (259 * (a + 255)) / (255 * (259 - a));
    return channelLut(v => factor * (v - 128) + 128);
}

function levelsLut(inLow: number, inHigh: number, gamma: number): Uint8Array {
    const range = inHigh - inLow;
    return channelLut(v => {
        const t = range > 0 ? Math.max(0, Math.min(1, (v - inLow) / range)) : (v >= inHigh ? 1 : 0);
        return 255 * Math.pow(t, 1 / (gamma > 0 ? gamma : 1));
    });
}

/**
 * The table of `windowLevel`: one entry per possible sample value.
 */
function windowLut(bitDepth: number, center: number, width: number): Uint8Array {
    const lut = new Uint8Array(bitDepth === 16 ? 65536 : 256);
    const low = center - width / 2;
    for (let v = 0; v < lut.length; v++) {
        lut[v] = width > 0 ? clampByte(((v - low) / width) * 255) : (v >= center ? 255 : 0);
    }
    return lut;
}

function checkColormap(lut: Uint8Array): void {
    if (!lut || lut.length !== 768) {
        throw new Error("[ImageOps.colormap] the table needs 256 RGB triplets (768 bytes)");
    }
}

function fullRange(raw: RawPixels): RawPixelsWindow {
    const max = raw.bitDepth === 16 ? 65535 : 255;
    return { center: max / 2, width: max };
}

function newImageData(width: number, height: number): ImageData {
    return new ImageData(width, height);
}

function checkRaw(raw: RawPixels): void {
    const expected = raw.width * raw.height * raw.channels;
    if (!(raw.channels >= 1 && raw.channels <= 4) || (raw.bitDepth !== 8 && raw.bitDepth !== 16) ||
        raw.data.length !== expected || (raw.bitDepth === 16) !== (raw.data instanceof Uint16Array)) {
        throw new Error("[ImageOps.windowLevel] the samples do not match " + raw.width + "x" + raw.height + "x" +
            raw.channels + " at " + raw.bitDepth + " bits");
    }
}

/**
 * Pixel operations on `ImageData` (for example the `context2d` data of the
 * `tile-invalidated` event, through `getImageData`/`putImageData`), and the
 * conversion of high-bit-depth samples to displayable RGBA.
 *
 * The operations change the color channels of the image in place, leave
 * alpha alone, and return the image. Each has an `…Async` variant that may
 * run in WebAssembly (`osd_core.wasm`, controlled by `ImageOps.wasm` and
 * `ImageOps.wasmUrl` like the viewer options `wasm` and `wasmUrl`) and gives
 * the same bytes.
 *
 * @namespace ImageOps
 * @memberof OpenSeadragon
 */
export const ImageOps = {
    /**
     * Whether the `…Async` variants may use WebAssembly: `"auto"` (default:
     * when it loads, silently falling back), `true` (warn if it cannot load)
     * or `false`.
     * @memberof OpenSeadragon.ImageOps
     */
    wasm: "auto" as WasmMode,
    /**
     * The folder of `osd_core.wasm`; null for the `wasm/` folder next to the
     * bundle script.
     * @memberof OpenSeadragon.ImageOps
     */
    wasmUrl: null as string | null,

    /**
     * Adds `amount` (-255 to 255) to red, green and blue.
     * @memberof OpenSeadragon.ImageOps
     */
    brightness(img: ImageData, amount: number): ImageData {
        applyLut(img.data, brightnessLut(amount));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.brightness}. */
    brightnessAsync(img: ImageData, amount: number): Promise<ImageData> {
        return lutAsync(img, brightnessLut(amount));
    },

    /**
     * Raises (`amount` up to 255) or lowers (down to -255) the contrast
     * around mid-grey.
     * @memberof OpenSeadragon.ImageOps
     */
    contrast(img: ImageData, amount: number): ImageData {
        applyLut(img.data, contrastLut(amount));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.contrast}. */
    contrastAsync(img: ImageData, amount: number): Promise<ImageData> {
        return lutAsync(img, contrastLut(amount));
    },

    /**
     * Inverts red, green and blue.
     * @memberof OpenSeadragon.ImageOps
     */
    invert(img: ImageData): ImageData {
        applyLut(img.data, channelLut(v => 255 - v));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.invert}. */
    invertAsync(img: ImageData): Promise<ImageData> {
        return lutAsync(img, channelLut(v => 255 - v));
    },

    /**
     * Replaces each color by its grey level (Rec. 601 weights).
     * @memberof OpenSeadragon.ImageOps
     */
    greyscale(img: ImageData): ImageData {
        colormapKernel(img.data, greyLut(level => level));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.greyscale}. */
    greyscaleAsync(img: ImageData): Promise<ImageData> {
        return colormapAsync(img, greyLut(level => level));
    },

    /**
     * Makes each pixel white if its grey level is at least `level` (0 to
     * 255), black otherwise.
     * @memberof OpenSeadragon.ImageOps
     */
    threshold(img: ImageData, level: number): ImageData {
        colormapKernel(img.data, greyLut(grey => (grey >= level ? 255 : 0)));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.threshold}. */
    thresholdAsync(img: ImageData, level: number): Promise<ImageData> {
        return colormapAsync(img, greyLut(grey => (grey >= level ? 255 : 0)));
    },

    /**
     * Maps `inLow`..`inHigh` (0 to 255) to the full range, with a gamma
     * correction (`gamma` > 1 brightens the mid-tones).
     * @memberof OpenSeadragon.ImageOps
     */
    levels(img: ImageData, inLow: number, inHigh: number, gamma = 1): ImageData {
        applyLut(img.data, levelsLut(inLow, inHigh, gamma));
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.levels}. */
    levelsAsync(img: ImageData, inLow: number, inHigh: number, gamma = 1): Promise<ImageData> {
        return lutAsync(img, levelsLut(inLow, inHigh, gamma));
    },

    /**
     * Colors each pixel by its grey level: `lut` holds 256 RGB triplets
     * (768 bytes), the color for grey 0 first (a false-color palette).
     * @memberof OpenSeadragon.ImageOps
     */
    colormap(img: ImageData, lut: Uint8Array): ImageData {
        checkColormap(lut);
        colormapKernel(img.data, lut);
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.colormap}. */
    colormapAsync(img: ImageData, lut: Uint8Array): Promise<ImageData> {
        checkColormap(lut);
        return colormapAsync(img, lut);
    },

    /**
     * Converts samples (8 or 16 bits) to a new RGBA image: values from
     * `center - width / 2` to `center + width / 2` are spread over 0..255,
     * grey fills red, green and blue, and a missing alpha is opaque. Without
     * a window, the whole range of the bit depth is used.
     * @memberof OpenSeadragon.ImageOps
     */
    windowLevel(raw: RawPixels, center?: number, width?: number): ImageData {
        checkRaw(raw);
        const window = center === undefined || width === undefined ? fullRange(raw) : { center, width };
        const img = newImageData(raw.width, raw.height);
        rawToRgba(raw.data, raw.channels, windowLut(raw.bitDepth, window.center, window.width), img.data);
        return img;
    },
    /** Asynchronous {@link OpenSeadragon.ImageOps.windowLevel}. */
    windowLevelAsync(raw: RawPixels, center?: number, width?: number): Promise<ImageData> {
        checkRaw(raw);
        const window = center === undefined || width === undefined ? fullRange(raw) : { center, width };
        const img = newImageData(raw.width, raw.height);
        return runAsync("raw", { raw, lut: windowLut(raw.bitDepth, window.center, window.width) }, img.data, img);
    }
};

// The kernels in osd_core.wasm, on a copy in its memory. Returns false if the
// call trapped (the module is dropped; the caller falls back).
function runWasm(core: CoreExports, kernel: Kernel, args: { pixels?: Uint8ClampedArray; raw?: RawPixels; lut: Uint8Array },
    target: Uint8ClampedArray): boolean {
    try {
        if (kernel === "raw") {
            const raw = args.raw as RawPixels;
            const source = new Uint8Array(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength);
            withAllocations(core, [source.length, args.lut.length, target.length], ([src, lut, dst]) => {
                view(core, src, source.length).set(source);
                view(core, lut, args.lut.length).set(args.lut);
                checkStatus(core, core.osd_raw_to_rgba(src, source.length, raw.channels, raw.bitDepth, lut, dst, target.length),
                    "ImageOps.windowLevel");
                target.set(view(core, dst, target.length));
            });
        } else {
            const pixels = args.pixels as Uint8ClampedArray;
            withAllocations(core, [pixels.length, 768], ([data, lut]) => {
                view(core, data, pixels.length).set(pixels);
                view(core, lut, 768).set(args.lut);
                const call = kernel === "lut" ? core.osd_apply_lut : core.osd_colormap;
                checkStatus(core, call(data, pixels.length, lut), "ImageOps");
                target.set(view(core, data, pixels.length));
            });
        }
        return true;
    } catch (error) {
        if (isTrap(error)) {
            dropModule("osd_core", ImageOps.wasmUrl);
            return false;
        }
        throw error;
    }
}

function runTs(kernel: Kernel, args: { pixels?: Uint8ClampedArray; raw?: RawPixels; lut: Uint8Array },
    target: Uint8ClampedArray): void {
    if (kernel === "raw") {
        const raw = args.raw as RawPixels;
        rawToRgba(raw.data, raw.channels, args.lut, target);
    } else if (kernel === "lut") {
        applyLut(target, args.lut);
    } else {
        colormapKernel(target, args.lut);
    }
}

function runAsync<T>(kernel: Kernel, args: { pixels?: Uint8ClampedArray; raw?: RawPixels; lut: Uint8Array },
    target: Uint8ClampedArray, result: T, wasm = WASM_KERNELS[kernel]): Promise<T> {
    if (!wasm || ImageOps.wasm === false) {
        runTs(kernel, args, target);
        return $.Promise.resolve(result);
    }
    return loadCore(ImageOps.wasm, ImageOps.wasmUrl).then(core => {
        if (!core || !runWasm(core, kernel, args, target)) {
            runTs(kernel, args, target);
        }
        return result;
    });
}

function lutAsync(img: ImageData, lut: Uint8Array): Promise<ImageData> {
    return runAsync("lut", { pixels: img.data, lut }, img.data, img);
}

function colormapAsync(img: ImageData, lut: Uint8Array): Promise<ImageData> {
    return runAsync("colormap", { pixels: img.data, lut }, img.data, img);
}

/**
 * Runs a kernel in WebAssembly regardless of the benchmark verdict, or
 * rejects if osd_core.wasm cannot be loaded; for the parity tests and the
 * benchmark.
 * @internal
 */
export function imageOpsWasmForTest(kernel: Kernel, img: ImageData | null, lut: Uint8Array, raw?: RawPixels): Promise<ImageData> {
    return loadCore(ImageOps.wasm === false ? "auto" : ImageOps.wasm, ImageOps.wasmUrl).then(core => {
        if (!core) {
            throw new Error("osd_core.wasm is not available");
        }
        const target = img || newImageData((raw as RawPixels).width, (raw as RawPixels).height);
        if (!runWasm(core, kernel, { pixels: target.data, raw, lut }, target.data)) {
            throw new Error("osd_core.wasm trapped");
        }
        return target;
    });
}

/**
 * The tables the operations apply, for the parity tests and the benchmark.
 * @internal
 */
export const imageOpsTablesForTest = { brightnessLut, contrastLut, levelsLut, greyLut, windowLut, channelLut };

$.ImageOps = ImageOps;
