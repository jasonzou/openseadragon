/*
 * OpenSeadragon - decode worker protocol (internal)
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

// The messages the decode worker and the main thread exchange.
//
// Types only: the file is erased at runtime, so the main thread side can
// share the protocol with the worker without pulling the worker code into the
// bundle. The worker itself lives in image-worker.ts, which the build inlines
// as a string and must therefore never be imported as a module.

import type { DecodedSamples } from "../internal/wasm-abi";

/**
 * @internal
 * Decode a blob that the main thread has already downloaded.
 */
export interface DecodeFromBlobRequest {
    id: number;
    op: "decodeFromBlob";
    blob: Blob;
}

/**
 * @internal
 * Decode encoded image bytes that the main thread has already downloaded.
 */
export interface DecodeFromBytesRequest {
    id: number;
    op: "decodeFromBytes";
    bytes: ArrayBuffer | SharedArrayBuffer;
    mime?: string;
}

/**
 * @internal
 * Fetch an image in the worker and decode it.
 */
export interface FetchDecodeRequest {
    id: number;
    op: "fetchDecode";
    url: string;
    setup?: RequestInit;
}

/**
 * @internal
 * Decode encoded bytes with a WebAssembly codec (src/wasm/codecs.ts). The
 * main thread fetches and compiles the module (the worker is a Blob URL and
 * cannot resolve the module's URL itself) and sends it with every request;
 * the worker instantiates it once per codec and keeps the instance until a
 * call traps. `output` asks for an ImageBitmap (8-bit codecs) or for the
 * samples at their own bit depth (`raw`, for TIFF).
 */
export interface DecodeWasmRequest {
    id: number;
    op: "decodeWasm";
    codec: string;
    module: WebAssembly.Module;
    bytes: ArrayBuffer;
    output: "bitmap" | "raw";
}

/**
 * @internal
 * A request to the decode worker.
 */
export type ImageWorkerRequest = DecodeFromBlobRequest | DecodeFromBytesRequest | FetchDecodeRequest | DecodeWasmRequest;

/**
 * @internal
 * The worker's answer: the decoded bitmap (or samples), or the reason it could not be
 * decoded.
 */
export type ImageWorkerResponse =
    { id: number; ok: true; bmp: ImageBitmap } |
    { id: number; ok: true; raw: DecodedSamples } |
    { id: number; ok: false; err: string };
