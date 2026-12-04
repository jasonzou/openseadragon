/*
 * OpenSeadragon - pixel kernels (internal)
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

// The pixel kernels of OpenSeadragon.ImageOps, in TypeScript: the reference
// the WebAssembly twins in rust/osd-core/src/imageops.rs are tested against
// byte for byte (test/modules/wasm-imageops.ts). Every operation is a table
// lookup; the tables are computed by src/imageops.ts.
//
// No imports and no side effects: the decode worker inlines this module too
// (osd:inline-worker), to turn decoded samples into RGBA.

/**
 * @internal
 * Grey level of an RGB pixel: Rec. 601 weights in 8-bit fixed point
 * (77 + 150 + 29 = 256), rounded. `luminance` in osd-core.
 */
export function luminance(r: number, g: number, b: number): number {
    return (77 * r + 150 * g + 29 * b + 128) >> 8;
}

/**
 * @internal
 * Applies one 256-entry table per color channel (`lut` holds red, green,
 * then blue) to RGBA pixels, in place; alpha is left alone.
 */
export function applyLut(pixels: Uint8Array | Uint8ClampedArray, lut: Uint8Array): void {
    for (let i = 0; i + 3 < pixels.length; i += 4) {
        pixels[i] = lut[pixels[i]];
        pixels[i + 1] = lut[256 + pixels[i + 1]];
        pixels[i + 2] = lut[512 + pixels[i + 2]];
    }
}

/**
 * @internal
 * Replaces each RGBA pixel by the color `lut` (256 RGB triplets) gives for
 * its grey level, in place; alpha is left alone.
 */
export function colormap(pixels: Uint8Array | Uint8ClampedArray, lut: Uint8Array): void {
    for (let i = 0; i + 3 < pixels.length; i += 4) {
        const index = 3 * luminance(pixels[i], pixels[i + 1], pixels[i + 2]);
        pixels[i] = lut[index];
        pixels[i + 1] = lut[index + 1];
        pixels[i + 2] = lut[index + 2];
    }
}

/**
 * @internal
 * Converts samples to RGBA: each color sample goes through `lut` (one entry
 * per possible value), grey fills red, green and blue, a 16-bit alpha keeps
 * its high byte, and a missing alpha is opaque.
 */
export function rawToRgba(source: Uint8Array | Uint16Array, channels: number, lut: Uint8Array,
    target: Uint8Array | Uint8ClampedArray): void {
    const shift = source instanceof Uint16Array ? 8 : 0;
    const pixels = Math.min(source.length / channels, target.length / 4);
    for (let p = 0, s = 0, t = 0; p < pixels; p++, s += channels, t += 4) {
        if (channels < 3) {
            const grey = lut[source[s]];
            target[t] = grey;
            target[t + 1] = grey;
            target[t + 2] = grey;
            target[t + 3] = channels === 2 ? source[s + 1] >> shift : 255;
        } else {
            target[t] = lut[source[s]];
            target[t + 1] = lut[source[s + 1]];
            target[t + 2] = lut[source[s + 2]];
            target[t + 3] = channels === 4 ? source[s + 3] >> shift : 255;
        }
    }
}

/**
 * @internal
 * The table that keeps the top 8 bits of each sample: identity for 8 bits.
 */
export function highByteLut(bitDepth: number): Uint8Array {
    const size = bitDepth === 16 ? 65536 : 256;
    const lut = new Uint8Array(size);
    const shift = bitDepth === 16 ? 8 : 0;
    for (let i = 0; i < size; i++) {
        lut[i] = i >> shift;
    }
    return lut;
}
