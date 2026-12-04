import { describe, expect, test } from "vitest";
import { ImageOps, imageOpsTablesForTest } from "../../src/imageops";
import type { RawPixels } from "../../src/imageops";
import { luminance } from "../../src/internal/pixels";

// The TypeScript implementations of OpenSeadragon.ImageOps (the reference
// the WebAssembly kernels are compared with in wasm-imageops.ts).

function image(pixels: number[][]): ImageData {
    const img = new ImageData(pixels.length, 1);
    pixels.forEach((pixel, i) => img.data.set(pixel, 4 * i));
    return img;
}

function pixelsOf(img: ImageData): number[][] {
    const out: number[][] = [];
    for (let i = 0; i < img.data.length; i += 4) {
        out.push(Array.from(img.data.slice(i, i + 4)));
    }
    return out;
}

describe("ImageOps", function() {
    test("is on the namespace", function() {
        expect(OpenSeadragon.ImageOps).toBe(ImageOps);
        expect(ImageOps.wasm).toBe("auto");
    });

    test("brightness adds to the colors, clamps, and keeps alpha", function() {
        const img = image([[10, 200, 250, 7], [0, 0, 0, 255]]);
        expect(ImageOps.brightness(img, 10)).toBe(img);
        expect(pixelsOf(img)).toEqual([[20, 210, 255, 7], [10, 10, 10, 255]]);
        ImageOps.brightness(img, -300);
        expect(pixelsOf(img)).toEqual([[0, 0, 0, 7], [0, 0, 0, 255]]);
    });

    test("contrast 0 changes nothing; more spreads around mid-grey", function() {
        const img = image([[0, 64, 128, 255], [192, 255, 100, 255]]);
        ImageOps.contrast(img, 0);
        expect(pixelsOf(img)).toEqual([[0, 64, 128, 255], [192, 255, 100, 255]]);
        ImageOps.contrast(img, 100);
        const [first, second] = pixelsOf(img);
        expect(first[1]).toBeLessThan(64);
        expect(first[2]).toBe(128);
        expect(second[0]).toBeGreaterThan(192);
        ImageOps.contrast(img, -255);
        expect(pixelsOf(img).map(p => p.slice(0, 3))).toEqual([[128, 128, 128], [128, 128, 128]]);
    });

    test("invert twice is the identity", function() {
        const img = image([[1, 2, 3, 4], [250, 128, 0, 9]]);
        ImageOps.invert(img);
        expect(pixelsOf(img)).toEqual([[254, 253, 252, 4], [5, 127, 255, 9]]);
        ImageOps.invert(img);
        expect(pixelsOf(img)).toEqual([[1, 2, 3, 4], [250, 128, 0, 9]]);
    });

    test("greyscale and threshold use the Rec. 601 grey level", function() {
        expect(luminance(255, 0, 0)).toBe(77);
        expect(luminance(255, 255, 255)).toBe(255);
        const img = image([[255, 0, 0, 200], [0, 255, 0, 255]]);
        ImageOps.greyscale(img);
        expect(pixelsOf(img)).toEqual([[77, 77, 77, 200], [149, 149, 149, 255]]);
        ImageOps.threshold(img, 100);
        expect(pixelsOf(img)).toEqual([[0, 0, 0, 200], [255, 255, 255, 255]]);
    });

    test("levels maps the input range to the full range", function() {
        const img = image([[50, 100, 150, 255], [0, 255, 75, 255]]);
        ImageOps.levels(img, 0, 255, 1);
        expect(pixelsOf(img)).toEqual([[50, 100, 150, 255], [0, 255, 75, 255]]);
        ImageOps.levels(img, 50, 150);
        expect(pixelsOf(img)).toEqual([[0, 128, 255, 255], [0, 255, 64, 255]]);
        ImageOps.levels(img, 0, 255, 2);
        expect(pixelsOf(img)[1][2]).toBe(Math.round(255 * Math.sqrt(64 / 255)));
    });

    test("colormap colors by grey level and checks its table", function() {
        const lut = new Uint8Array(768);
        lut.set([10, 20, 30], 3 * 255);
        const img = image([[255, 255, 255, 1], [0, 0, 0, 2]]);
        ImageOps.colormap(img, lut);
        expect(pixelsOf(img)).toEqual([[10, 20, 30, 1], [0, 0, 0, 2]]);
        expect(() => ImageOps.colormap(img, new Uint8Array(256))).toThrow(/768/);
    });

    test("windowLevel spreads 16-bit samples over the window", function() {
        const raw: RawPixels = { width: 3, height: 1, channels: 1, bitDepth: 16, data: new Uint16Array([0, 32768, 65535]) };
        expect(pixelsOf(ImageOps.windowLevel(raw))).toEqual([[0, 0, 0, 255], [128, 128, 128, 255], [255, 255, 255, 255]]);
        // Window 1000..2000: below is black, above is white.
        expect(pixelsOf(ImageOps.windowLevel(raw, 1500, 1000)).map(p => p[0])).toEqual([0, 255, 255]);
        // A zero width is a step at the center.
        expect(pixelsOf(ImageOps.windowLevel(raw, 32768, 0)).map(p => p[0])).toEqual([0, 255, 255]);
    });

    test("windowLevel keeps alpha (its high byte for 16 bits) and fills opaque alpha", function() {
        const greyAlpha: RawPixels = { width: 1, height: 1, channels: 2, bitDepth: 16, data: new Uint16Array([65535, 0x7F00]) };
        expect(pixelsOf(ImageOps.windowLevel(greyAlpha))).toEqual([[255, 255, 255, 0x7F]]);
        const rgb: RawPixels = { width: 1, height: 1, channels: 3, bitDepth: 8, data: new Uint8Array([1, 2, 3]) };
        expect(pixelsOf(ImageOps.windowLevel(rgb))).toEqual([[1, 2, 3, 255]]);
        const rgba: RawPixels = { width: 1, height: 1, channels: 4, bitDepth: 8, data: new Uint8Array([1, 2, 3, 4]) };
        expect(pixelsOf(ImageOps.windowLevel(rgba))).toEqual([[1, 2, 3, 4]]);
    });

    test("windowLevel refuses samples that do not match the shape", function() {
        expect(() => ImageOps.windowLevel({ width: 2, height: 1, channels: 1, bitDepth: 8, data: new Uint8Array(3) }))
            .toThrow(/do not match/);
        expect(() => ImageOps.windowLevel({ width: 1, height: 1, channels: 1, bitDepth: 16, data: new Uint8Array(1) }))
            .toThrow(/do not match/);
    });

    test("the tables clamp and round", function() {
        const { brightnessLut, windowLut } = imageOpsTablesForTest;
        expect(brightnessLut(1000)[0]).toBe(255);
        expect(brightnessLut(0.5)[0]).toBe(1);
        expect(windowLut(8, 127.5, 255)[255]).toBe(255);
        expect(windowLut(16, 32767.5, 65535).length).toBe(65536);
    });

    test("the async variants give the same bytes", async function() {
        const pixels = [[12, 200, 99, 255], [255, 1, 128, 3], [77, 77, 77, 77]];
        const lut = new Uint8Array(768).map((_, i) => (i * 7) % 256);
        const raw: RawPixels = { width: 2, height: 1, channels: 3, bitDepth: 16, data: new Uint16Array([1, 40000, 65535, 300, 30000, 9]) };
        for (const mode of [false, "auto"] as const) {
            ImageOps.wasm = mode;
            ImageOps.wasmUrl = "/build/openseadragon/wasm/";
            const cases: [(img: ImageData) => ImageData, (img: ImageData) => Promise<ImageData>][] = [
                [img => ImageOps.brightness(img, 33), img => ImageOps.brightnessAsync(img, 33)],
                [img => ImageOps.contrast(img, 50), img => ImageOps.contrastAsync(img, 50)],
                [img => ImageOps.invert(img), img => ImageOps.invertAsync(img)],
                [img => ImageOps.greyscale(img), img => ImageOps.greyscaleAsync(img)],
                [img => ImageOps.threshold(img, 90), img => ImageOps.thresholdAsync(img, 90)],
                [img => ImageOps.levels(img, 10, 200, 1.4), img => ImageOps.levelsAsync(img, 10, 200, 1.4)],
                [img => ImageOps.colormap(img, lut), img => ImageOps.colormapAsync(img, lut)]
            ];
            for (const [sync, async] of cases) {
                expect(pixelsOf(await async(image(pixels)))).toEqual(pixelsOf(sync(image(pixels))));
            }
            expect(pixelsOf(await ImageOps.windowLevelAsync(raw, 30000, 20000)))
                .toEqual(pixelsOf(ImageOps.windowLevel(raw, 30000, 20000)));
        }
        ImageOps.wasm = "auto";
        ImageOps.wasmUrl = null;
    });
});
