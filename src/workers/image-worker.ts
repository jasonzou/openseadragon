/*
 * OpenSeadragon - image decoding worker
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

// The decode worker: it fetches and decodes tiles off the main thread, so a
// slow or large tile does not block the user interface.
//
// This file is not part of the bundle. The build (the osd:inline-worker
// plugin in vite.config.mjs) transpiles it and inlines its source as a
// string, which src/datatypeconverter.ts turns into a Blob URL worker.
// Importing this file would install the handler on the main thread instead,
// so it must not be imported: the message types live in protocol.ts for that
// reason. Its value imports (src/internal/wasm-abi.ts, pixels.ts) are inlined
// by the plugin: they are modules without imports or side effects.

import type { DecodeWasmRequest, ImageWorkerRequest, ImageWorkerResponse } from "./protocol";
import type { CodecExports } from "../internal/wasm-abi";
// Inlined into the worker script by the osd:inline-worker plugin.
import { decodeWithCodec, isTrap } from "../internal/wasm-abi";
import { highByteLut, rawToRgba } from "../internal/pixels";

/**
 * @internal
 * The parts of the worker global scope this file uses. The DOM library types
 * the global scope as a Window, whose postMessage() takes a target origin,
 * so the worker scope is spelled out here.
 */
interface ImageWorkerScope {
    onmessage: ((event: MessageEvent<ImageWorkerRequest>) => void) | null;
    postMessage(message: ImageWorkerResponse, transfer?: Transferable[]): void;
}

const scope = globalThis as unknown as ImageWorkerScope;

/**
 * @internal
 * Decodes an image. The color space is left alone: the drawers work on the
 * pixels as the server sent them.
 */
function decode(blob: Blob): Promise<ImageBitmap> {
    return createImageBitmap(blob, { colorSpaceConversion: "none" });
}

// One instance per codec, created from the first module received and dropped
// when a call traps (its allocator may be mid-update).
const codecs = new Map<string, CodecExports>();

/**
 * @internal
 * Decodes with a WebAssembly codec: RGBA as an ImageBitmap, or the samples.
 */
async function decodeWasm(request: DecodeWasmRequest): Promise<ImageWorkerResponse> {
    let codec = codecs.get(request.codec);
    if (!codec) {
        const instance = await WebAssembly.instantiate(request.module, {});
        codec = instance.exports as unknown as CodecExports;
        codecs.set(request.codec, codec);
    }
    let samples;
    try {
        samples = decodeWithCodec(codec, new Uint8Array(request.bytes));
    } catch (error) {
        if (isTrap(error)) {
            codecs.delete(request.codec);
        }
        throw error;
    }
    if (request.output === "raw") {
        return { id: request.id, ok: true, raw: samples };
    }
    const rgba = new Uint8ClampedArray(samples.width * samples.height * 4);
    rawToRgba(samples.data, samples.channels, highByteLut(samples.bitDepth), rgba);
    const bmp = await createImageBitmap(new ImageData(rgba, samples.width, samples.height),
        { colorSpaceConversion: "none" });
    return { id: request.id, ok: true, bmp };
}

scope.onmessage = async (event: MessageEvent<ImageWorkerRequest>) => {
    const request = event.data;
    const id = request.id;
    // The op of an unknown request is reported back, so it is kept as a
    // string: the narrowing below would make it unreachable.
    const op: string = request.op;
    try {
        if (request.op === "decodeFromBlob") {
            const bmp = await decode(request.blob);
            scope.postMessage({ id, ok: true, bmp }, [bmp]);
            return;
        }
        if (request.op === "decodeFromBytes") {
            const source = new Uint8Array(request.bytes);
            // A view on a SharedArrayBuffer cannot be part of a Blob, so the
            // bytes are copied into a plain ArrayBuffer.
            const bytes = new Uint8Array(source.byteLength);
            bytes.set(source);
            const blob = new Blob([bytes], { type: request.mime || "" });
            const bmp = await decode(blob);
            scope.postMessage({ id, ok: true, bmp }, [bmp]);
            return;
        }
        if (request.op === "fetchDecode") {
            const response = await fetch(request.url, request.setup);
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            const bmp = await decode(await response.blob());
            scope.postMessage({ id, ok: true, bmp }, [bmp]);
            return;
        }
        if (request.op === "decodeWasm") {
            const answer = await decodeWasm(request);
            scope.postMessage(answer, "bmp" in answer ? [answer.bmp] : "raw" in answer ? [answer.raw.data.buffer] : []);
            return;
        }
        scope.postMessage({ id, ok: false, err: "Unknown op: " + op });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        scope.postMessage({ id, ok: false, err: message || String(error) });
    }
};
