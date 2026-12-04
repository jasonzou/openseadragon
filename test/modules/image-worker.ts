import { describe, expect, test } from "vitest";
import { imageWorkerSource } from "../../src/internal/worker-source";
import type { ImageWorkerRequest, ImageWorkerResponse } from "../../src/workers/protocol";

// The decode worker (src/workers/image-worker.ts) is written in TypeScript and
// inlined into the bundle by the osd:inline-worker plugin, so it is linted and
// type-checked like the rest of the sources. These tests run the inlined
// source in a worker of their own, the way src/datatypeconverter.js does.

function createWorker(): Worker {
    const url = URL.createObjectURL(new Blob([imageWorkerSource], { type: "text/javascript" }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    return worker;
}

function ask(worker: Worker, request: ImageWorkerRequest, timeoutMs = 5000): Promise<ImageWorkerResponse> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error("The worker did not answer within " + timeoutMs + " ms."));
        }, timeoutMs);
        worker.onmessage = (event: MessageEvent<ImageWorkerResponse>) => {
            clearTimeout(timer);
            resolve(event.data);
        };
        worker.onerror = (event: ErrorEvent) => {
            clearTimeout(timer);
            reject(new Error("The worker failed: " + event.message));
        };
        worker.postMessage(request);
    });
}

describe("ImageWorker", function() {
    test("the worker source is inlined into the bundle", function() {
        expect(imageWorkerSource.length, "the worker source is not empty").toBeGreaterThan(0);
        expect(imageWorkerSource, "the worker is a classic script").not.toMatch(/^\s*(?:import|export)\b/m);
        expect(imageWorkerSource, "the worker handles the decode ops").toContain("decodeFromBlob");
    });

    test("the worker decodes a blob", async function() {
        const worker = createWorker();
        try {
            const blob = await (await fetch("/test/data/A.png")).blob();
            const answer = await ask(worker, { id: 1, op: "decodeFromBlob", blob });

            expect(answer.ok, "the blob was decoded").toBe(true);
            if (answer.ok && "bmp" in answer) {
                expect(answer.bmp.width, "the bitmap has a width").toBeGreaterThan(0);
                expect(answer.bmp.height, "the bitmap has a height").toBeGreaterThan(0);
                answer.bmp.close();
            }
        } finally {
            worker.terminate();
        }
    });

    test("the worker decodes bytes", async function() {
        const worker = createWorker();
        try {
            const bytes = await (await fetch("/test/data/A.png")).arrayBuffer();
            const answer = await ask(worker, { id: 2, op: "decodeFromBytes", bytes, mime: "image/png" });

            expect(answer.ok, "the bytes were decoded").toBe(true);
            if (answer.ok && "bmp" in answer) {
                expect(answer.bmp.width, "the bitmap has a width").toBeGreaterThan(0);
                answer.bmp.close();
            }
        } finally {
            worker.terminate();
        }
    });

    test("the worker fetches and decodes an image", async function() {
        const worker = createWorker();
        try {
            // The worker comes from a Blob URL, so a relative URL would be
            // resolved against the blob: it has to be absolute.
            const url = new URL("/test/data/A.png", location.href).href;
            const answer = await ask(worker, { id: 3, op: "fetchDecode", url });

            expect(answer.ok, "the image was fetched and decoded").toBe(true);
            if (answer.ok && "bmp" in answer) {
                expect(answer.bmp.width, "the bitmap has a width").toBeGreaterThan(0);
                answer.bmp.close();
            }
        } finally {
            worker.terminate();
        }
    });

    test("the worker reports a failed fetch", async function() {
        const worker = createWorker();
        try {
            const url = new URL("/test/data/this-tile-does-not-exist.png", location.href).href;
            const answer = await ask(worker, { id: 4, op: "fetchDecode", url });

            expect(answer.ok, "a missing image is reported as a failure").toBe(false);
            if (answer.ok === false) {
                expect(answer.err, "the error names the HTTP status").toContain("HTTP 404");
            }
        } finally {
            worker.terminate();
        }
    });

    test("the worker reports an unknown op", async function() {
        const worker = createWorker();
        try {
            const answer = await ask(worker, { id: 5, op: "nope" } as unknown as ImageWorkerRequest);

            expect(answer.ok, "an unknown op is reported as a failure").toBe(false);
            if (answer.ok === false) {
                expect(answer.err, "the error names the op").toContain("nope");
            }
        } finally {
            worker.terminate();
        }
    });

    test("the worker reports data it cannot decode", async function() {
        const worker = createWorker();
        try {
            const garbage = new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/png" });
            const answer = await ask(worker, { id: 6, op: "decodeFromBlob", blob: garbage });

            expect(answer.ok, "undecodable data is reported as a failure").toBe(false);
        } finally {
            worker.terminate();
        }
    });
});
