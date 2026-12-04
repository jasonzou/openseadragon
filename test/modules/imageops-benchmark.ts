import { describe, expect, test } from "vitest";
import { imageOpsTablesForTest, imageOpsWasmForTest, ImageOps } from "../../src/imageops";
import type { RawPixels } from "../../src/imageops";
import { applyLut, colormap, rawToRgba } from "../../src/internal/pixels";

// The W2 go/no-go benchmark (myviewer.md): each ImageOps kernel in
// TypeScript and in osd_core.wasm (copies in and out included), median of
// 40 samples (each the mean of 10 runs) on 256 x 256 and 512 x 512 tiles. A kernel runs in WebAssembly
// (WASM_KERNELS in src/imageops.ts) only if it is at least twice as fast at
// 512 x 512. Not part of npm test; run it with
//   VITE_OSD_BENCH=1 npx vitest run imageops-benchmark --silent=false

const enabled = (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_OSD_BENCH === "1";
// performance.now() is coarsened (0.1 ms): each sample times a batch.
const BATCH = 10;

function median(times: number[]): number {
    const sorted = times.slice().sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

function time(run: () => unknown): number {
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
        run();
    }
    for (let i = 0; i < 40; i++) {
        const start = performance.now();
        for (let j = 0; j < BATCH; j++) {
            run();
        }
        times.push((performance.now() - start) / BATCH);
    }
    return median(times);
}

async function timeAsync(run: () => Promise<unknown>): Promise<number> {
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
        await run();
    }
    for (let i = 0; i < 40; i++) {
        const start = performance.now();
        for (let j = 0; j < BATCH; j++) {
            await run();
        }
        times.push((performance.now() - start) / BATCH);
    }
    return median(times);
}

describe.skipIf(!enabled)("ImageOpsBenchmark", function() {
    test("TypeScript vs WebAssembly", { timeout: 120000 }, async function() {
        ImageOps.wasmUrl = "/build/openseadragon/wasm/";
        const { brightnessLut, greyLut, windowLut } = imageOpsTablesForTest;
        const rows: string[] = [];
        for (const size of [256, 512]) {
            const img = new ImageData(size, size);
            for (let i = 0; i < img.data.length; i++) {
                img.data[i] = (i * 2654435761) >>> 24;
            }
            const raw: RawPixels = { width: size, height: size, channels: 3, bitDepth: 16, data: new Uint16Array(size * size * 3) };
            for (let i = 0; i < raw.data.length; i++) {
                raw.data[i] = (i * 2654435761) >>> 16;
            }
            const lut = brightnessLut(20);
            const grey = greyLut(level => level);
            const window = windowLut(16, 30000, 40000);
            const cases: [string, () => unknown, () => Promise<unknown>][] = [
                ["lut (brightness)", () => applyLut(img.data, lut), () => imageOpsWasmForTest("lut", img, lut)],
                ["colormap (greyscale)", () => colormap(img.data, grey), () => imageOpsWasmForTest("colormap", img, grey)],
                ["raw (16-bit RGB window)", () => rawToRgba(raw.data, 3, window, new ImageData(size, size).data),
                    () => imageOpsWasmForTest("raw", null, window, raw)]
            ];
            for (const [name, ts, wasm] of cases) {
                const tsTime = time(ts);
                const wasmTime = await timeAsync(wasm);
                rows.push(size + "x" + size + "  " + name.padEnd(26) + " ts " + tsTime.toFixed(3) + " ms  wasm " +
                    wasmTime.toFixed(3) + " ms  speed-up " + (tsTime / wasmTime).toFixed(2) + "x");
            }
        }
        console.log("\n" + rows.join("\n"));
        expect(rows.length).toBe(6);
    });
});
