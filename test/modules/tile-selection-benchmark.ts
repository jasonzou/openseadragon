import { Dom } from "../helpers/dom";
import { describe, expect, test } from "vitest";

// The W3 profile (myviewer.md): how much of world.update() is tile selection
// (forEachVisibleTile: the scan of the corner box and getTileBounds), the part
// a WebAssembly version could replace. The visit callback (getTile, coverage,
// cache lookups) stays in TypeScript either way. While panning collections of
// N images, every _visitTiles call is recorded; afterwards they are replayed
// with an empty callback, which times the selection alone. Not part of npm
// test; run it with
//   VITE_OSD_BENCH=1 npx vitest run tile-selection-benchmark --silent=false

const enabled = (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_OSD_BENCH === "1";

// A Deep Zoom-like source without a descriptor fetch: the test pattern's tiles.
function source() {
    return {
        width: 1000,
        height: 1000,
        tileSize: 254,
        tileOverlap: 1,
        minLevel: 0,
        maxLevel: 10,
        getTileUrl: (level: number, x: number, y: number) => "/test/data/testpattern_files/" + level + "/" + x + "_" + y + ".jpg"
    };
}

function nextFrame(): Promise<void> {
    return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

describe.skipIf(!enabled)("TileSelectionBenchmark", function() {
    test("share of world.update() spent selecting tiles", { timeout: 600000 }, async function() {
        const rows: string[] = [];
        const proto = OpenSeadragon.TiledImage.prototype as unknown as {
            _visitTiles(level: number, area: OpenSeadragon.Rect, callback: (x: number, y: number, total: number) => unknown): boolean;
        };
        const originalVisit = proto._visitTiles;
        for (const count of [1, 100, 500, 1000]) {
            const element = Dom.appendTo('<div id="bench" style="width:1000px;height:700px"></div>', "#test-fixture");
            const viewer = OpenSeadragon({
                id: "bench",
                prefixUrl: "/build/openseadragon/images/",
                // @ts-expect-error -- types/index.d.ts: an array of inline tile source objects is valid
                tileSources: Array.from({ length: count }, source),
                collectionMode: count > 1,
                collectionRows: Math.max(1, Math.round(Math.sqrt(count))),
                showNavigationControl: false,
                drawer: "canvas"
            });
            await new Promise<void>(resolve => viewer.addHandler("open", () => resolve()));
            // Zoom so a few dozen images fill the view, then let tiles load.
            viewer.viewport.zoomTo(viewer.viewport.getHomeZoom() * Math.max(1, Math.sqrt(count) / 4), undefined, true);
            for (let i = 0; i < 60; i++) {
                await nextFrame();
            }

            const world = viewer.world as unknown as { update(animated?: boolean): boolean };
            const originalUpdate = world.update;
            const updateTimes: number[] = [];
            world.update = function(...args: [boolean?]) {
                const start = performance.now();
                const result = originalUpdate.apply(this, args);
                updateTimes.push(performance.now() - start);
                return result;
            };
            const recorded: [unknown, number, OpenSeadragon.Rect][] = [];
            proto._visitTiles = function(level, area, callback) {
                recorded.push([this, level, area.clone()]);
                return originalVisit.call(this, level, area, callback);
            };

            // Pan for 4 s.
            const frames = 240;
            for (let i = 0; i < frames; i++) {
                viewer.viewport.panBy(new OpenSeadragon.Point(0.002 * Math.cos(i / 40), 0.002 * Math.sin(i / 50)), true);
                await nextFrame();
            }
            proto._visitTiles = originalVisit;
            world.update = originalUpdate;

            // Replay the selection with an empty callback, 5 times for resolution.
            const noop = () => undefined;
            const replayStart = performance.now();
            for (let r = 0; r < 5; r++) {
                for (const [tiledImage, level, area] of recorded) {
                    originalVisit.call(tiledImage, level, area, noop);
                }
            }
            const selection = (performance.now() - replayStart) / 5;
            const update = updateTimes.reduce((a, b) => a + b, 0);
            rows.push(String(count).padStart(5) + " images: world.update " + (update / updateTimes.length).toFixed(3) +
                " ms/frame, selection " + (selection / updateTimes.length).toFixed(3) + " ms/frame (" +
                (100 * selection / update).toFixed(1) + "%), " + (recorded.length / updateTimes.length).toFixed(1) +
                " visits/frame");
            await viewer.waitForFinishedJobsForTest();
            viewer.destroy();
            element.remove();
        }
        console.log("\n" + rows.join("\n"));
        expect(rows.length).toBe(4);
    });
});
