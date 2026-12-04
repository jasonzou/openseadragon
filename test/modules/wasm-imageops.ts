import { afterAll, describe, expect, test } from "vitest";
import { ImageOps, imageOpsTablesForTest, imageOpsWasmForTest } from "../../src/imageops";
import type { RawPixels } from "../../src/imageops";
import { applyLut, colormap, rawToRgba } from "../../src/internal/pixels";
import { resetWasmForTest } from "../../src/wasm/loader";

// Byte-for-byte parity of the ImageOps kernels in osd_core.wasm with their
// TypeScript twins, on random images with fixed seeds (tolerance 0: both
// apply the same tables).

const wasmUrl = "/build/openseadragon/wasm/";
const coreBuilt = await fetch(wasmUrl + "osd_core.wasm", { method: "HEAD" }).then(response => response.ok, () => false);
function withCore(name: string) {
    return coreBuilt ? name : name + " (skipped: build/openseadragon/wasm/osd_core.wasm was not built; no Rust toolchain?)";
}

// Mulberry32: a small seeded generator, so a failure can be replayed.
function random(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function randomImage(seed: number, width: number, height: number): ImageData {
    const next = random(seed);
    const img = new ImageData(width, height);
    for (let i = 0; i < img.data.length; i++) {
        img.data[i] = Math.floor(next() * 256);
    }
    return img;
}

function copy(img: ImageData): ImageData {
    return new ImageData(img.data.slice(), img.width, img.height);
}

describe("WasmImageOps", function() {
    ImageOps.wasmUrl = wasmUrl;
    resetWasmForTest();

    afterAll(function() {
        ImageOps.wasmUrl = null;
    });

    test.skipIf(!coreBuilt)(withCore("per-channel tables match"), async function() {
        const { brightnessLut, contrastLut, levelsLut, channelLut } = imageOpsTablesForTest;
        const tables = [brightnessLut(-40), contrastLut(120), levelsLut(20, 230, 0.7), channelLut(v => 255 - v)];
        for (let seed = 1; seed <= 4; seed++) {
            const img = randomImage(seed, 97, 61);
            for (const lut of tables) {
                const expected = copy(img);
                applyLut(expected.data, lut);
                const actual = await imageOpsWasmForTest("lut", copy(img), lut);
                expect(actual.data).toEqual(expected.data);
            }
        }
    });

    test.skipIf(!coreBuilt)(withCore("grey-level tables match"), async function() {
        const { greyLut } = imageOpsTablesForTest;
        const palette = new Uint8Array(768).map((_, i) => (i * 37 + 11) % 256);
        for (const lut of [greyLut(level => level), greyLut(level => (level >= 90 ? 255 : 0)), palette]) {
            const img = randomImage(42, 128, 128);
            const expected = copy(img);
            colormap(expected.data, lut);
            const actual = await imageOpsWasmForTest("colormap", copy(img), lut);
            expect(actual.data).toEqual(expected.data);
        }
    });

    test.skipIf(!coreBuilt)(withCore("raw samples to RGBA match, every layout"), async function() {
        const { windowLut } = imageOpsTablesForTest;
        for (const bitDepth of [8, 16] as const) {
            for (const channels of [1, 2, 3, 4] as const) {
                const next = random(bitDepth * 10 + channels);
                const width = 33, height = 17;
                const count = width * height * channels;
                const data = bitDepth === 16 ? new Uint16Array(count) : new Uint8Array(count);
                const max = bitDepth === 16 ? 65536 : 256;
                for (let i = 0; i < count; i++) {
                    data[i] = Math.floor(next() * max);
                }
                const raw: RawPixels = { width, height, channels, bitDepth, data };
                const lut = windowLut(bitDepth, max * 0.4, max * 0.5);
                const expected = new ImageData(width, height);
                rawToRgba(data, channels, lut, expected.data);
                const actual = await imageOpsWasmForTest("raw", null, lut, raw);
                expect(actual.data, bitDepth + " bits, " + channels + " channels").toEqual(expected.data);
            }
        }
    });

    test.skipIf(!coreBuilt)(withCore("a large image grows the module memory"), async function() {
        // 2048 x 2048 RGBA is 16 MiB, more than the module starts with: the
        // views must be taken after the allocations that grow it.
        const img = randomImage(7, 2048, 2048);
        const lut = imageOpsTablesForTest.channelLut(v => 255 - v);
        const expected = copy(img);
        applyLut(expected.data, lut);
        const actual = await imageOpsWasmForTest("lut", copy(img), lut);
        expect(actual.data.length).toBe(expected.data.length);
        expect(actual.data).toEqual(expected.data);
    });
});
