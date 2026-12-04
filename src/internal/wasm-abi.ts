/*
 * OpenSeadragon - WebAssembly calling helpers (internal)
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

// The calling discipline of the raw ABI (rust/osd-abi, "Conventions"), in one
// place: allocate the input, copy it in, call, take a fresh view of the
// memory (any call may grow it, which detaches older views), read the last
// error on the documented error value, and free in a `finally`.
//
// No imports and no side effects: the decode worker uses this module too (the
// osd:inline-worker plugin inlines it into the worker script), so it must not
// reach the namespace.

/**
 * @internal
 * The exports every OpenSeadragon module has (rust/osd-abi).
 */
export interface AbiExports {
    memory: WebAssembly.Memory;
    osd_abi_version(): number;
    osd_alloc(len: number): number;
    osd_free(ptr: number, len: number): void;
    osd_last_error_ptr(): number;
    osd_last_error_len(): number;
}

/**
 * @internal
 * The exports of a codec module (osd_jxl, osd_tiff, osd_jp2): `osd_decode`
 * and the decoded-image handles of rust/osd-abi/src/image.rs.
 */
export interface CodecExports extends AbiExports {
    osd_decode(ptr: number, len: number): number;
    osd_image_width(handle: number): number;
    osd_image_height(handle: number): number;
    osd_image_channels(handle: number): number;
    osd_image_bit_depth(handle: number): number;
    osd_image_data_ptr(handle: number): number;
    osd_image_data_len(handle: number): number;
    osd_image_free(handle: number): void;
}

/**
 * @internal
 * Decoded samples: interleaved, rows top to bottom, 1 to 4 channels (grey,
 * grey + alpha, RGB, RGBA; alpha not premultiplied), 8 or 16 bits. The public
 * twin is `OpenSeadragon.RawPixels` (src/imageops.ts).
 */
export interface DecodedSamples {
    width: number;
    height: number;
    channels: 1 | 2 | 3 | 4;
    bitDepth: 8 | 16;
    data: Uint8Array | Uint16Array;
}

/**
 * @internal
 * The module's last error message, or `fallback` if it left none.
 */
export function lastError(abi: AbiExports, fallback: string): string {
    const len = abi.osd_last_error_len();
    if (!len) {
        return fallback;
    }
    const bytes = new Uint8Array(abi.memory.buffer, abi.osd_last_error_ptr(), len);
    let text = "";
    try {
        text = new TextDecoder().decode(bytes);
    } catch {
        for (let i = 0; i < bytes.length; i++) {
            text += String.fromCharCode(bytes[i]);
        }
    }
    return text || fallback;
}

/**
 * @internal
 * Whether `error` is a trap (a Rust panic, an out-of-bounds access): the
 * instance must then be dropped, since its allocator may be mid-update.
 */
export function isTrap(error: unknown): boolean {
    return typeof WebAssembly === "object" && error instanceof WebAssembly.RuntimeError;
}

/**
 * @internal
 * Allocates one buffer per size, runs `body` with their addresses, and frees
 * them all afterwards, even when `body` throws. Throws if the memory cannot
 * grow.
 */
export function withAllocations<T>(abi: AbiExports, sizes: number[], body: (pointers: number[]) => T): T {
    const pointers: number[] = [];
    try {
        for (const size of sizes) {
            const pointer = abi.osd_alloc(size);
            if (!pointer && size > 0) {
                throw new Error("WebAssembly memory exhausted (" + size + " bytes)");
            }
            pointers.push(pointer);
        }
        return body(pointers);
    } finally {
        for (let i = 0; i < pointers.length; i++) {
            abi.osd_free(pointers[i], sizes[i]);
        }
    }
}

/**
 * @internal
 * A view of `len` bytes at `pointer`, on the memory as it is now. Take it
 * after the last call that may grow the memory, and copy out of it before
 * the next one.
 */
export function view(abi: AbiExports, pointer: number, len: number): Uint8Array {
    return new Uint8Array(abi.memory.buffer, pointer, len);
}

/**
 * @internal
 * Throws the module's last error if `status` is negative.
 */
export function checkStatus(abi: AbiExports, status: number, what: string): void {
    if (status < 0) {
        throw new Error(lastError(abi, what + " failed"));
    }
}

/**
 * @internal
 * Decodes `bytes` with a codec module and copies the samples out (16-bit
 * samples as a Uint16Array, wasm being little-endian like every browser).
 * Throws the decoder's message on bad input.
 */
export function decodeWithCodec(abi: CodecExports, bytes: Uint8Array): DecodedSamples {
    const handle = withAllocations(abi, [bytes.length], ([input]) => {
        view(abi, input, bytes.length).set(bytes);
        return abi.osd_decode(input, bytes.length);
    });
    if (!handle) {
        throw new Error(lastError(abi, "the image could not be decoded"));
    }
    try {
        const width = abi.osd_image_width(handle);
        const height = abi.osd_image_height(handle);
        const channels = abi.osd_image_channels(handle) as DecodedSamples["channels"];
        const bitDepth = abi.osd_image_bit_depth(handle) as DecodedSamples["bitDepth"];
        const len = abi.osd_image_data_len(handle);
        const copy = view(abi, abi.osd_image_data_ptr(handle), len).slice();
        const data = bitDepth === 16 ? new Uint16Array(copy.buffer, 0, len / 2) : copy;
        return { width, height, channels, bitDepth, data };
    } finally {
        abi.osd_image_free(handle);
    }
}
