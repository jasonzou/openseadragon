/*
 * OpenSeadragon - encoded image types (internal)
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

// Which tiles go to a WebAssembly codec (src/wasm/codecs.ts): by the magic
// bytes of a download, and by the extension of a tile URL (to download such a
// tile as bytes in the first place, since an <img> cannot decode it). No
// imports and no side effects: TileSource uses it before the codecs load.

/**
 * @internal
 * The converter data types of encoded tiles: an ArrayBuffer holding a JPEG
 * XL, JPEG 2000 or TIFF file.
 */
export type EncodedType = "jxlBytes" | "jp2Bytes" | "tiffBytes";

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
    if (bytes.length < offset + signature.length) {
        return false;
    }
    for (let i = 0; i < signature.length; i++) {
        if (bytes[offset + i] !== signature[i]) {
            return false;
        }
    }
    return true;
}

/**
 * @internal
 * The encoded type of a file, from its first bytes: JPEG XL (codestream
 * `FF 0A`, or the ISO-BMFF box `JXL `), JPEG 2000 (the JP2 signature box, or
 * a raw codestream `FF 4F FF 51`), TIFF (`II*\0`, `MM\0*`, and BigTIFF);
 * null for anything else.
 */
export function detectEncodedType(bytes: Uint8Array): EncodedType | null {
    if (startsWith(bytes, [0xFF, 0x0A]) || startsWith(bytes, [0, 0, 0, 0x0C, 0x4A, 0x58, 0x4C, 0x20, 0x0D, 0x0A, 0x87, 0x0A])) {
        return "jxlBytes";
    }
    if (startsWith(bytes, [0, 0, 0, 0x0C, 0x6A, 0x50, 0x20, 0x20]) || startsWith(bytes, [0xFF, 0x4F, 0xFF, 0x51])) {
        return "jp2Bytes";
    }
    if (startsWith(bytes, [0x49, 0x49, 0x2A, 0]) || startsWith(bytes, [0x4D, 0x4D, 0, 0x2A]) ||
        startsWith(bytes, [0x49, 0x49, 0x2B, 0]) || startsWith(bytes, [0x4D, 0x4D, 0, 0x2B])) {
        return "tiffBytes";
    }
    return null;
}

/**
 * @internal
 * The encoded type a tile URL announces by its extension (`.jxl`; `.jp2`,
 * `.j2k`, `.j2c`, `.jpf`, `.jpx`; `.tif`, `.tiff`), ignoring the query and
 * the fragment; null for anything else.
 */
export function encodedTypeForUrl(url: string): EncodedType | null {
    const match = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(String(url).split(/[?#]/)[0]);
    const extension = match ? match[1].toLowerCase() : "";
    if (extension === "jxl") {
        return "jxlBytes";
    }
    if (/^(?:jp2|j2k|j2c|jpf|jpx)$/.test(extension)) {
        return "jp2Bytes";
    }
    if (extension === "tif" || extension === "tiff") {
        return "tiffBytes";
    }
    return null;
}
