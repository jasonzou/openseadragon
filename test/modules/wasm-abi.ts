import { beforeEach, describe, expect, test } from "vitest";
import { checkStatus, lastError, view, withAllocations } from "../../src/internal/wasm-abi";
import { loadCore, resetWasmForTest } from "../../src/wasm/loader";
import type { CoreExports } from "../../src/wasm/loader";

// The calling discipline of src/internal/wasm-abi.ts, on osd_core.wasm.

const wasmUrl = "/build/openseadragon/wasm/";
const coreBuilt = await fetch(wasmUrl + "osd_core.wasm", { method: "HEAD" }).then(response => response.ok, () => false);
function withCore(name: string) {
    return coreBuilt ? name : name + " (skipped: build/openseadragon/wasm/osd_core.wasm was not built; no Rust toolchain?)";
}

describe("WasmAbi", function() {
    let core: CoreExports;

    beforeEach(async function() {
        resetWasmForTest();
        if (coreBuilt) {
            core = (await loadCore("auto", wasmUrl))!;
        }
    });

    test.skipIf(!coreBuilt)(withCore("a failed call leaves its message, which checkStatus throws"), function() {
        const lut = new Uint8Array(768);
        expect(() => withAllocations(core, [3, 768], ([pixels, table]) => {
            view(core, table, 768).set(lut);
            checkStatus(core, core.osd_apply_lut(pixels, 3, table), "apply");
        })).toThrow("3 bytes are not RGBA pixels");
        expect(lastError(core, "none")).toBe("3 bytes are not RGBA pixels");
        // A successful call clears it.
        withAllocations(core, [4, 768], ([pixels, table]) => {
            checkStatus(core, core.osd_apply_lut(pixels, 4, table), "apply");
        });
        expect(lastError(core, "none")).toBe("none");
    });

    test.skipIf(!coreBuilt)(withCore("allocations are freed when the body throws"), function() {
        const size = 1 << 20;
        let first = 0;
        expect(() => withAllocations(core, [size], ([pointer]) => {
            first = pointer;
            throw new Error("body failed");
        })).toThrow("body failed");
        // The block was released, so the allocator hands it out again
        // instead of growing the memory.
        const pages = core.memory.buffer.byteLength;
        withAllocations(core, [size], ([pointer]) => {
            expect(pointer).toBe(first);
        });
        expect(core.memory.buffer.byteLength).toBe(pages);
    });

    test.skipIf(!coreBuilt)(withCore("growing the memory detaches older views, so views are taken after the calls"), function() {
        const before = view(core, 0, 16);
        const size = core.memory.buffer.byteLength * 2;
        withAllocations(core, [size], ([pointer]) => {
            // The allocation grew the memory: the old view is detached...
            expect(before.byteLength).toBe(0);
            // ...and a fresh one reaches the new block.
            const fresh = view(core, pointer, size);
            fresh[size - 1] = 42;
            expect(view(core, pointer, size)[size - 1]).toBe(42);
        });
    });

    test.skipIf(!coreBuilt)(withCore("an allocation the memory cannot hold throws"), function() {
        // Past isize::MAX of wasm32: refused without trying to grow.
        expect(() => withAllocations(core, [0x80000000], () => undefined)).toThrow(/memory exhausted/);
    });
});
