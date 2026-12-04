/*
 * OpenSeadragon - WebAssembly module loader
 *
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

// Loads OpenSeadragon's optional WebAssembly modules (rust/, built by
// scripts/build-wasm.mjs into build/openseadragon/wasm/). Everything that
// uses one has a TypeScript fallback, so a module that is switched off,
// blocked by a Content Security Policy without 'wasm-unsafe-eval', missing,
// or built for another ABI only changes the status reported by
// OpenSeadragon.wasmStatus().
//
// The modules export plain C-ABI functions (rust/osd-abi): no generated
// glue, whose ES-module loader would not fit the UMD bundle.

import $ from "../openseadragon.js";
import type { AbiExports } from "../internal/wasm-abi";

/**
 * The ABI version the loader accepts; `ABI_VERSION` in rust/osd-abi.
 * @internal
 */
export const ABI_VERSION = 1;

/** Where a WebAssembly module stands. */
export type WasmModuleStatus = "off" | "loading" | "ready" | "failed";

/** The value of {@link OpenSeadragon.wasmStatus}. */
export interface WasmStatus {
    /** The core module, osd_core.wasm. */
    core: WasmModuleStatus;
    /** The codec modules that were requested, by name (`osd_jxl`, `osd_tiff`, `osd_jp2`). */
    codecs: Record<string, WasmModuleStatus>;
}

/**
 * The viewer option `wasm`: never load (`false`), load at once and warn if
 * that fails (`true`), or load when first needed and fall back silently
 * (`"auto"`).
 */
export type WasmMode = boolean | "auto";

/**
 * A compiled and instantiated module. The module can be sent to a worker.
 * @internal
 */
export interface LoadedWasmModule {
    module: WebAssembly.Module;
    instance: WebAssembly.Instance;
}

/**
 * The exports of osd_core.wasm: the ABI, the version, and the kernels of
 * `ImageOps` (rust/osd-core/src/imageops.rs).
 * @internal
 */
export interface CoreExports extends AbiExports {
    version(): number;
    osd_apply_lut(pixels: number, len: number, lut: number): number;
    osd_colormap(pixels: number, len: number, lut: number): number;
    osd_raw_to_rgba(source: number, sourceLen: number, channels: number, bitDepth: number, lut: number,
        target: number, targetLen: number): number;
}

// The folder of the bundle script plus "wasm/", read while the bundle runs:
// document.currentScript is null afterwards, and when OpenSeadragon is
// bundled again by an application (then wasmUrl must be set).
const bundleWasmUrl = currentScriptWasmUrl();

const loaded = new Map<string, Promise<LoadedWasmModule>>();
let coreStatus: WasmModuleStatus = "off";
const codecStatus: Record<string, WasmModuleStatus> = {};
// The modules a warning was given for (wasm: true), so it is given once.
const warned = new Set<string>();

function currentScriptWasmUrl(): string | null {
    // eslint-disable-next-line compat/compat -- undefined where unsupported, which means unknown
    const script = typeof document !== "undefined" ? document.currentScript as HTMLScriptElement | null : null;
    if (!script || !script.src) {
        return null;
    }
    return script.src.slice(0, script.src.lastIndexOf("/") + 1) + "wasm/";
}

/**
 * The folder the modules are loaded from: the `wasmUrl` option, else the
 * `wasm/` folder next to the bundle script; null if neither is known.
 * @internal
 */
export function resolveWasmUrl(wasmUrl?: string | null): string | null {
    const url = wasmUrl || bundleWasmUrl;
    if (!url) {
        return null;
    }
    return url.charAt(url.length - 1) === "/" ? url : url + "/";
}

function compile(response: Response): Promise<WebAssembly.Module> {
    if (!response.ok) {
        throw new Error("HTTP " + response.status + " for " + response.url);
    }
    // compileStreaming needs the application/wasm content type; servers
    // that send another one still work through the buffer.
    const type = response.headers.get("Content-Type") || "";
    if (typeof WebAssembly.compileStreaming === "function" && type.split(";")[0].trim() === "application/wasm") {
        return WebAssembly.compileStreaming(response);
    }
    return response.arrayBuffer().then(bytes => WebAssembly.compile(bytes));
}

function instantiate(module: WebAssembly.Module): Promise<LoadedWasmModule> {
    return WebAssembly.instantiate(module, {}).then(instance => {
        const abiVersion = instance.exports.osd_abi_version;
        if (typeof abiVersion !== "function") {
            throw new Error("not an OpenSeadragon module (no osd_abi_version)");
        }
        const version = (abiVersion as () => number)();
        if (version !== ABI_VERSION) {
            throw new Error("ABI version " + version + ", expected " + ABI_VERSION);
        }
        return { module, instance };
    });
}

/**
 * Fetches, compiles and instantiates `<baseUrl><name>.wasm` once per URL,
 * and checks its ABI version. Rejects if WebAssembly or fetch is missing,
 * WebAssembly is blocked, the file cannot be fetched, or the ABI differs; a
 * rejected load is retried on the next call.
 * @internal
 */
export function loadModule(name: string, baseUrl: string): Promise<LoadedWasmModule> {
    const url = baseUrl + name + ".wasm";
    const cached = loaded.get(url);
    if (cached) {
        return cached;
    }
    const promise = (typeof WebAssembly === "object" && typeof fetch === "function" ?
        // eslint-disable-next-line compat/compat -- guarded by the typeof check above
        fetch(url).then(compile).then(instantiate) :
        $.Promise.reject(new Error(typeof WebAssembly === "object" ? "fetch is not available" : "WebAssembly is not available")));
    loaded.set(url, promise);
    promise.catch(() => {
        loaded.delete(url);
    });
    return promise;
}

/**
 * Loads a module for the `wasm` and `wasmUrl` options and records its status
 * with `setStatus`. Resolves to null when `mode` is false or the module
 * cannot be loaded (with one warning per module when `mode` is true): the
 * caller then uses its fallback.
 */
function loadTracked(name: string, mode: WasmMode, wasmUrl: string | null | undefined,
    getStatus: () => WasmModuleStatus, setStatus: (status: WasmModuleStatus) => void): Promise<LoadedWasmModule | null> {
    if (mode === false) {
        return $.Promise.resolve(null);
    }
    const baseUrl = resolveWasmUrl(wasmUrl);
    const failed = (reason: unknown): null => {
        setStatus("failed");
        if (mode === true && !warned.has(name)) {
            warned.add(name);
            $.console.warn("[OpenSeadragon] WebAssembly is not used for " + name + ": " +
                (reason instanceof Error ? reason.message : String(reason)) +
                ". Set the wasmUrl option to the folder of " + name + ".wasm, or wasm: false.");
        }
        return null;
    };
    if (!baseUrl) {
        return $.Promise.resolve(failed(new Error("the folder of " + name + ".wasm is unknown (wasmUrl)")));
    }
    if (getStatus() !== "ready") {
        setStatus("loading");
    }
    return loadModule(name, baseUrl).then(result => {
        setStatus("ready");
        return result;
    }, failed);
}

/**
 * Loads the core module for the `wasm` and `wasmUrl` viewer options, and
 * updates {@link OpenSeadragon.wasmStatus}. Resolves to null when `mode` is
 * false or the module cannot be loaded (with a warning when `mode` is true):
 * the caller then uses its TypeScript fallback.
 * @internal
 */
export function loadCore(mode: WasmMode, wasmUrl?: string | null): Promise<CoreExports | null> {
    return loadTracked("osd_core", mode, wasmUrl, () => coreStatus, status => {
        coreStatus = status;
    }).then(result => result ? result.instance.exports as unknown as CoreExports : null);
}

/**
 * Loads a codec module (`osd_jxl`, `osd_tiff`, `osd_jp2`) like
 * {@link loadCore}, and reports it under `codecs` in
 * {@link OpenSeadragon.wasmStatus}. The module is sent to the decode worker;
 * the instance is the main-thread fallback.
 * @internal
 */
export function loadCodec(name: string, mode: WasmMode, wasmUrl?: string | null): Promise<LoadedWasmModule | null> {
    return loadTracked(name, mode, wasmUrl, () => codecStatus[name] || "off", status => {
        codecStatus[name] = status;
    });
}

/**
 * Forgets a loaded module after one of its calls trapped (a Rust panic: its
 * allocator may be mid-update), so the next request instantiates it afresh.
 * @internal
 */
export function dropModule(name: string, wasmUrl?: string | null): void {
    const baseUrl = resolveWasmUrl(wasmUrl);
    if (baseUrl) {
        loaded.delete(baseUrl + name + ".wasm");
    }
}

/**
 * Called by every Viewer with its options: `wasm: true` loads the core
 * module at once, so a problem is reported early; `"auto"` waits until a
 * feature needs it; `false` never loads it.
 * @internal
 */
export function prepareWasm(mode: WasmMode, wasmUrl?: string | null): void {
    if (mode === true) {
        loadCore(mode, wasmUrl);
    }
}

/**
 * Forgets the loaded modules, the status and the warning; for tests.
 * @internal
 */
export function resetWasmForTest(): void {
    loaded.clear();
    coreStatus = "off";
    for (const name of Object.keys(codecStatus)) {
        delete codecStatus[name];
    }
    warned.clear();
}

/**
 * The status of OpenSeadragon's optional WebAssembly modules, for
 * diagnostics (the statuses are shared by every viewer of the page): `"off"` (not requested), `"loading"`, `"ready"` or
 * `"failed"` (the TypeScript fallbacks are used).
 * @function wasmStatus
 * @memberof OpenSeadragon
 * @returns {Object} `{ core, codecs }`
 */
export function wasmStatus(): WasmStatus {
    return { core: coreStatus, codecs: $.extend({}, codecStatus) };
}

$.wasmStatus = wasmStatus;
$.prepareWasm = prepareWasm;
