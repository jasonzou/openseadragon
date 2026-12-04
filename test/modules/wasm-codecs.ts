import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { decodeWasmInWorker } from "../../src/datatypeconverter";
import { ImageOps } from "../../src/imageops";
import type { RawPixels } from "../../src/imageops";
import { detectEncodedType, encodedTypeForUrl } from "../../src/internal/encoded-types";
import { decodeWithCodec } from "../../src/internal/wasm-abi";
import type { CodecExports, DecodedSamples } from "../../src/internal/wasm-abi";
import { loadCodec, resetWasmForTest } from "../../src/wasm/loader";
/* global testLog */

// The WebAssembly codecs (rust/osd-jxl, osd-jp2, osd-tiff; src/wasm/codecs.ts)
// on the fixtures of test/data/codecs, whose expected samples ImageMagick's
// decoders produced (make-fixtures.py).

const wasmUrl = "/build/openseadragon/wasm/";
const fixtures = "/test/data/codecs/";
const codecsBuilt = await Promise.all(["osd_jxl", "osd_jp2", "osd_tiff"].map(name =>
    fetch(wasmUrl + name + ".wasm", { method: "HEAD" }).then(response => response.ok, () => false)))
    .then(found => found.every(Boolean));
function withCodecs(name: string) {
    return codecsBuilt ? name : name + " (skipped: the codec modules in build/openseadragon/wasm/ were not built; no Rust toolchain?)";
}

interface Expected {
    width: number;
    height: number;
    channels: number;
    bitDepth: number;
    sha256: string;
}
const expected: Record<string, Expected> = await fetch(fixtures + "expected.json").then(response => response.json());

const MODULES: Record<string, string> = { jxl: "osd_jxl", jp2: "osd_jp2", tif: "osd_tiff" };
const TYPES: Record<string, string> = { jxl: "jxlBytes", jp2: "jp2Bytes", tif: "tiffBytes" };

function bytesOf(name: string): Promise<ArrayBuffer> {
    return fetch(fixtures + name).then(response => response.arrayBuffer());
}

async function sha256(data: Uint8Array | Uint16Array): Promise<string> {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function pixelsOf(source: CanvasImageSource & { width: number; height: number }): Uint8ClampedArray {
    const canvas = document.createElement("canvas");
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
    context.drawImage(source, 0, 0);
    return context.getImageData(0, 0, source.width, source.height).data;
}

// What the converter edges receive as their tile.
function fakeTile(viewer: Partial<OpenSeadragon.Viewer>, rawPixelsWindow: OpenSeadragon.RawPixelsWindow | null = null) {
    return { tiledImage: { viewer, rawPixelsWindow } } as unknown as OpenSeadragon.Tile;
}

describe("WasmCodecs", function() {
    let viewer: OpenSeadragon.Viewer | null = null;

    beforeEach(function() {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");
        testLog.reset();
        resetWasmForTest();
    });

    afterEach(async function() {
        if (viewer) {
            await viewer.waitForFinishedJobsForTest();
            viewer.destroy();
            viewer = null;
        }
    });

    test("detects the formats by their first bytes", async function() {
        for (const name of Object.keys(expected)) {
            const ext = name.split(".")[1];
            const bytes = new Uint8Array(await bytesOf(name));
            expect(detectEncodedType(bytes), name).toBe(TYPES[ext]);
        }
        expect(detectEncodedType(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0])), "JPEG").toBeNull();
        expect(detectEncodedType(new Uint8Array([0x89, 0x50, 0x4E, 0x47])), "PNG").toBeNull();
        expect(detectEncodedType(new Uint8Array([0xFF])), "too short").toBeNull();
        expect(detectEncodedType(new Uint8Array([0xFF, 0x4F, 0xFF, 0x51, 0])), "J2K codestream").toBe("jp2Bytes");
        expect(detectEncodedType(new Uint8Array([0x4D, 0x4D, 0, 0x2A])), "big-endian TIFF").toBe("tiffBytes");
    });

    test("detects the formats by the extension of a URL", function() {
        expect(encodedTypeForUrl("/a/b/0_0.jxl")).toBe("jxlBytes");
        expect(encodedTypeForUrl("https://x/iiif/1/full/256,/0/default.JP2?token=1")).toBe("jp2Bytes");
        expect(encodedTypeForUrl("/t/3/1_2.j2k#frag")).toBe("jp2Bytes");
        expect(encodedTypeForUrl("/t/3/1_2.tiff")).toBe("tiffBytes");
        expect(encodedTypeForUrl("/t/3/1_2.jpg")).toBeNull();
        expect(encodedTypeForUrl("/t/3/1_2.jpg?f=x.tif")).toBeNull();
        expect(encodedTypeForUrl("/tif/3/1_2")).toBeNull();
    });

    test("IIIF tiles in a codec format are downloaded as bytes for the codec", async function() {
        const info = await fetch("/test/data/iiif_2_0_tiled/info.json").then(response => response.json());
        for (const [format, type] of [["jxl", "jxlBytes"], ["jp2", "jp2Bytes"], ["tif", "tiffBytes"]]) {
            const source = new OpenSeadragon.IIIFTileSource(Object.assign({}, info, { tileFormat: format }));
            const url = source.getTileUrl(source.maxLevel, 0, 0) as string;
            expect(url, format).toMatch(new RegExp("/default\\." + format + "$"));
            expect(encodedTypeForUrl(url), format).toBe(type);
        }
        // Deep Zoom and IIIF preferredFormats accept the formats.
        expect(OpenSeadragon.imageFormatSupported("jxl")).toBe(true);
        expect(OpenSeadragon.imageFormatSupported("tif")).toBe(true);
    });

    test.skipIf(!codecsBuilt)(withCodecs("decode the fixtures like the reference decoder"), async function() {
        for (const [name, want] of Object.entries(expected)) {
            const loaded = await loadCodec(MODULES[name.split(".")[1]], "auto", wasmUrl);
            expect(loaded, name).not.toBeNull();
            const samples = decodeWithCodec(loaded!.instance.exports as unknown as CodecExports, new Uint8Array(await bytesOf(name)));
            expect([samples.width, samples.height, samples.channels, samples.bitDepth], name)
                .toEqual([want.width, want.height, want.channels, want.bitDepth]);
            expect(samples.data instanceof Uint16Array, name).toBe(want.bitDepth === 16);
            expect(await sha256(samples.data), name).toBe(want.sha256);
        }
        const status = OpenSeadragon.wasmStatus();
        expect(status.codecs).toStrictEqual({ osd_jxl: "ready", osd_jp2: "ready", osd_tiff: "ready" });
    });

    test.skipIf(!codecsBuilt)(withCodecs("decode in the worker like on the main thread"), async function() {
        for (const name of ["rgb8.jxl", "rgb8.jp2", "rgb16.tif", "grey16.tif"]) {
            const ext = name.split(".")[1];
            const loaded = (await loadCodec(MODULES[ext], "auto", wasmUrl))!;
            const bytes = await bytesOf(name);
            const here = decodeWithCodec(loaded.instance.exports as unknown as CodecExports, new Uint8Array(bytes));
            if (ext === "tif") {
                const raw = await decodeWasmInWorker<DecodedSamples>(TYPES[ext], loaded.module, bytes, "raw");
                expect(raw, name).not.toBeNull();
                expect(await sha256(raw!.data), name).toBe(await sha256(here.data));
                expect(raw!.data instanceof Uint16Array, name).toBe(true);
            } else {
                const bmp = await decodeWasmInWorker<ImageBitmap>(TYPES[ext], loaded.module, bytes, "bitmap");
                expect(bmp, name).not.toBeNull();
                const rgba = pixelsOf(bmp!);
                const rgb = Array.from(here.data);
                const fromBitmap: number[] = [];
                for (let i = 0; i < rgba.length; i += 4) {
                    fromBitmap.push(rgba[i], rgba[i + 1], rgba[i + 2]);
                    expect.soft(rgba[i + 3]).toBe(255);
                }
                expect(fromBitmap, name).toEqual(rgb);
            }
        }
    });

    test.skipIf(!codecsBuilt)(withCodecs("the converter reports corrupt tiles with the codec's message"), async function() {
        const tile = fakeTile({ wasm: "auto", wasmUrl });
        for (const ext of ["jxl", "jp2", "tif"]) {
            const label = { jxl: "JPEG XL", jp2: "JPEG 2000", tif: "TIFF" }[ext] as string;
            const target = ext === "tif" ? "rawPixels" : "imageBitmap";
            const attempt = OpenSeadragon.converter.convert(tile, await bytesOf("corrupt." + ext), TYPES[ext], target);
            await expect(attempt, ext).rejects.toThrow(new RegExp("^" + label));
        }
        // The codecs still work afterwards.
        const bmp = await OpenSeadragon.converter.convert<ImageBitmap>(tile, await bytesOf("rgba8.jp2"), "jp2Bytes", "imageBitmap");
        expect(bmp && bmp.width).toBe(64);
    });

    test("without WebAssembly the tile fails with the reason", async function() {
        const off = fakeTile({ wasm: false, wasmUrl });
        await expect(OpenSeadragon.converter.convert(off, await bytesOf("rgb8.jp2"), "jp2Bytes", "imageBitmap"))
            .rejects.toThrow(/JPEG 2000 tiles need WebAssembly, and the wasm option is false/);
        // JPEG 2000: recent Chromium decodes JPEG XL itself, which the
        // fallback then uses.
        const missing = fakeTile({ wasm: "auto", wasmUrl: "/missing/" });
        await expect(OpenSeadragon.converter.convert(missing, await bytesOf("rgb8.jp2"), "jp2Bytes", "imageBitmap"))
            .rejects.toThrow(/osd_jp2\.wasm could not be loaded/);
        expect(OpenSeadragon.wasmStatus().codecs.osd_jp2).toBe("failed");
        // The other conversions are not affected.
        const png = await fetch("/test/data/A.png").then(response => response.blob());
        const bmp = await OpenSeadragon.converter.convert<ImageBitmap>(missing, png, "rasterBlob", "imageBitmap");
        expect(bmp && bmp.width).toBeGreaterThan(0);
    });

    test.skipIf(!codecsBuilt)(withCodecs("16-bit TIFF goes through rawPixels and the image's window"), async function() {
        const bytes = await bytesOf("grey16.tif");
        const tile = fakeTile({ wasm: "auto", wasmUrl });
        const raw = await OpenSeadragon.converter.convert<RawPixels>(tile, bytes, "tiffBytes", "rawPixels");
        expect(raw!.bitDepth).toBe(16);
        expect(raw!.channels).toBe(1);
        expect(await sha256(raw!.data)).toBe(expected["grey16.tif"].sha256);

        const fullRange = await OpenSeadragon.converter.convert<ImageBitmap>(tile, bytes, "tiffBytes", "imageBitmap");
        expect(Array.from(pixelsOf(fullRange!))).toEqual(Array.from(ImageOps.windowLevel(raw!).data));

        const narrow = { center: 30000, width: 4000 };
        const windowed = await OpenSeadragon.converter.convert<ImageBitmap>(fakeTile({ wasm: "auto", wasmUrl }, narrow),
            bytes, "tiffBytes", "imageBitmap");
        expect(Array.from(pixelsOf(windowed!))).toEqual(Array.from(ImageOps.windowLevel(raw!, narrow.center, narrow.width).data));
    });

    for (const ext of ["jxl", "jp2", "tif"]) {
        test.skipIf(!codecsBuilt)(withCodecs("a viewer shows a " + ext + " pyramid"), async function() {
            const failures: string[] = [];
            viewer = OpenSeadragon({
                id: "example",
                prefixUrl: "/build/openseadragon/images/",
                springStiffness: 100,
                wasmUrl,
                tileSources: fixtures + "pyramid-" + ext + ".dzi"
            });
            viewer.addHandler("tile-load-failed", event => {
                failures.push(event.message);
            });
            const { promise: loaded, resolve } = Promise.withResolvers<void>();
            viewer.addHandler("open", () => {
                const tiledImage = viewer!.world.getItemAt(0);
                tiledImage.addHandler("fully-loaded-change", event => {
                    if (event.fullyLoaded) {
                        resolve();
                    }
                });
            });
            viewer.addHandler("open-failed", event => {
                failures.push("open-failed: " + event.message);
                resolve();
            });
            await loaded;
            expect(failures).toEqual([]);
            expect(OpenSeadragon.wasmStatus().codecs[MODULES[ext]]).toBe("ready");
        });
    }

    test.skipIf(!codecsBuilt)(withCodecs("setRawPixelsWindow converts the loaded tiles again"), async function() {
        viewer = OpenSeadragon({
            id: "example",
            prefixUrl: "/build/openseadragon/images/",
            springStiffness: 100,
            drawer: "canvas",
            wasmUrl,
            tileSources: fixtures + "pyramid-tif.dzi"
        });
        const { promise: loaded, resolve } = Promise.withResolvers<void>();
        viewer.addHandler("open", () => {
            viewer!.world.getItemAt(0).addHandler("fully-loaded-change", event => {
                if (event.fullyLoaded) {
                    resolve();
                }
            });
        });
        await loaded;
        await viewer.waitForFinishedJobsForTest();
        const tiledImage = viewer.world.getItemAt(0);
        expect(tiledImage.rawPixelsWindow).toBeNull();

        const brightness = () => {
            viewer!.forceRedraw();
            viewer!.world.draw();
            const canvas = (viewer!.drawer as OpenSeadragon.CanvasDrawer).canvas as HTMLCanvasElement;
            const context = canvas.getContext("2d") as CanvasRenderingContext2D;
            const data = context.getImageData(canvas.width / 4, canvas.height / 4, canvas.width / 2, canvas.height / 2).data;
            let sum = 0;
            for (let i = 0; i < data.length; i += 4) {
                sum += data[i] + data[i + 1] + data[i + 2];
            }
            return sum / (data.length / 4);
        };
        const before = brightness();
        // A window ending at 2: every sample above 1 becomes white.
        const { promise: reloaded, resolve: done } = Promise.withResolvers<void>();
        tiledImage.addHandler("fully-loaded-change", event => {
            if (event.fullyLoaded) {
                done();
            }
        });
        tiledImage.setRawPixelsWindow({ center: 0, width: 2 });
        await reloaded;
        await viewer.waitForFinishedJobsForTest();
        expect(tiledImage.rawPixelsWindow).toEqual({ center: 0, width: 2 });
        const after = brightness();
        expect(after).toBeGreaterThan(before);
    });
});
