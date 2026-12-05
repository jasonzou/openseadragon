// Compares the current build with the original JavaScript version: bundle sizes
// and runtime performance, measured in headless Chromium.
//
//   npm run build && node scripts/bench-vs-js.mjs [--base=<git ref>] [--rounds=7]
//
// The baseline (default bc76c9a0, the last commit whose sources were all
// JavaScript) is built once in a temporary git worktree, which is then removed;
// its build/openseadragon/ is cached under the OS temp directory by commit.
// Both bundles and test/data/ are served on port 8123. Each scenario runs in a
// fresh page per version, alternating which version goes first, and the
// medians are printed with the spread across rounds. A difference counts as
// real only when the rounds of the two versions do not overlap.
//
// Caveats: headless Chromium renders WebGL with SwiftShader (on the CPU), so
// WebGL draw times are not GPU times; tiles come from a local server, so the
// open times leave out network latency.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const PORT = 8123;

function argument(name, fallback) {
    const prefix = "--" + name + "=";
    const arg = process.argv.find(a => a.startsWith(prefix));
    return arg ? arg.slice(prefix.length) : fallback;
}

function git(...args) {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
}

// Builds the baseline's bundle once per commit and returns its directory.
function baselineBuild(ref) {
    const sha = git("rev-parse", "--short", ref + "^{commit}");
    const cache = path.join(os.tmpdir(), "osd-bench-baseline", sha);
    if (fs.existsSync(path.join(cache, "openseadragon.min.js"))) {
        return { sha, dir: cache };
    }
    const tree = fs.mkdtempSync(path.join(os.tmpdir(), "osd-bench-tree-"));
    fs.rmSync(tree, { recursive: true, force: true });
    console.error(`Building the baseline ${sha} in ${tree} (once; cached in ${cache})`);
    git("worktree", "add", "--detach", tree, sha);
    try {
        const run = (cmd, args) => execFileSync(cmd, args, { cwd: tree, stdio: ["ignore", "ignore", "inherit"] });
        run("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"]);
        run("npm", ["run", "build"]);
        fs.mkdirSync(path.dirname(cache), { recursive: true });
        fs.cpSync(path.join(tree, "build", "openseadragon"), cache, { recursive: true });
    } finally {
        git("worktree", "remove", "--force", tree);
    }
    return { sha, dir: cache };
}

function sizes(dir) {
    const out = {};
    for (const file of ["openseadragon.js", "openseadragon.min.js"]) {
        const data = fs.readFileSync(path.join(dir, file));
        out[file] = {
            raw: data.length,
            gzip: zlib.gzipSync(data, { level: 9 }).length,
            brotli: zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length
        };
    }
    return out;
}

function serve(roots) {
    const types = { ".js": "text/javascript", ".dzi": "application/xml", ".xml": "application/xml", ".png": "image/png",
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json", ".wasm": "application/wasm" };
    const server = http.createServer((req, res) => {
        const url = decodeURIComponent(req.url.split("?")[0]);
        if (url === "/bench.html") {
            res.writeHead(200, { "content-type": "text/html" });
            res.end('<!doctype html><html><body style="margin:0"><div id="v" style="width:1024px;height:768px"></div></body></html>');
            return;
        }
        const prefix = Object.keys(roots).find(p => url.startsWith(p));
        const file = prefix && path.join(roots[prefix], url.slice(prefix.length));
        if (!file || !file.startsWith(roots[prefix])) {
            res.writeHead(404);
            res.end();
            return;
        }
        fs.readFile(file, (err, data) => {
            if (err) {
                res.writeHead(404);
                res.end();
                return;
            }
            res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
            res.end(data);
        });
    });
    return new Promise(resolve => server.listen(PORT, "127.0.0.1", () => resolve(server)));
}

// ---------- in-page code (serialized into the page; no closures over module scope) ----------
/* global OpenSeadragon */

async function loadBundle(version) {
    const code = await (await fetch("/" + version + "/openseadragon.min.js")).text();
    const t0 = performance.now();
    (0, eval)(code);
    return performance.now() - t0;
}

// Times the per-frame hooks, which have the same names in both versions.
function instrument(viewer) {
    const t = { viewport: 0, world: 0, draw: 0 };
    const wrap = (obj, name, key) => {
        const orig = obj[name];
        obj[name] = function() {
            const s = performance.now();
            try {
                return orig.apply(this, arguments);
            } finally {
                t[key] += performance.now() - s;
            }
        };
    };
    wrap(viewer.viewport, "update", "viewport");
    wrap(viewer.world, "update", "world");
    wrap(viewer.world, "draw", "draw");
    return t;
}

function waitAllLoaded(viewer, count, timeout = 60000) {
    return new Promise((resolve, reject) => {
        const start = performance.now();
        (function poll() {
            const n = viewer.world.getItemCount();
            let all = n >= count;
            for (let i = 0; all && i < n; i++) {
                all = viewer.world.getItemAt(i).getFullyLoaded();
            }
            if (all) {
                resolve(performance.now() - start);
            } else if (performance.now() - start > timeout) {
                reject(new Error("timed out with " + n + " items"));
            } else {
                setTimeout(poll, 5);
            }
        })();
    });
}

function frames(n) {
    return new Promise(resolve => {
        let i = 0;
        const step = () => (++i > n ? resolve() : requestAnimationFrame(step));
        requestAnimationFrame(step);
    });
}

async function scenarioLoad({ version }) {
    return { evalMs: await loadBundle(version) };
}

async function scenarioMicro({ version }) {
    await loadBundle(version);
    const P = OpenSeadragon.Point, R = OpenSeadragon.Rect;
    const time = (n, f) => {
        f(1000);
        const s = performance.now();
        f(n);
        return performance.now() - s;
    };
    const out = {};
    out.pointMath = time(2e6, n => {
        let p = new P(1, 2);
        const q = new P(0.5, 0.25);
        for (let i = 0; i < n; i++) {
            p = p.plus(q).times(0.999);
        }
        return p;
    });
    out.rectOps = time(3e5, n => {
        let a = 0;
        const r = new R(0, 0, 10, 10, 30), s = new R(3, 3, 10, 10);
        for (let i = 0; i < n; i++) {
            a += r.getBoundingBox().width;
            const x = r.intersection(s);
            if (x) {
                a += x.x;
            }
        }
        return a;
    });
    out.spring = time(1e6, n => {
        const s = new OpenSeadragon.Spring({ initial: 0, springStiffness: 5, animationTime: 1.5 });
        for (let i = 0; i < n; i++) {
            if (i % 100 === 0) {
                s.springTo(i);
            }
            s.update();
        }
        return s.current.value;
    });
    out.eventRaise = time(3e5, n => {
        const e = new OpenSeadragon.EventSource();
        let c = 0;
        e.addHandler("x", () => c++);
        e.addHandler("x", () => c++, null, 1);
        for (let i = 0; i < n; i++) {
            e.raiseEvent("x", { i });
        }
        return c;
    });
    const viewer = OpenSeadragon({ id: "v", prefixUrl: "/" + version + "/images/", drawer: "canvas" });
    const vp = viewer.viewport;
    out.viewportConvert = time(3e5, n => {
        let a = 0;
        const p = new P(0.3, 0.4);
        for (let i = 0; i < n; i++) {
            a += vp.pointFromPixel(vp.pixelFromPoint(p, true), true).x;
        }
        return a;
    });
    const ts = new OpenSeadragon.TileSource({ width: 100000, height: 80000, tileSize: 256, tileOverlap: 1, minLevel: 0, maxLevel: 17 });
    out.tileSourceMath = time(3e5, n => {
        let a = 0;
        for (let i = 0; i < n; i++) {
            const l = 8 + (i % 10);
            a += ts.getTileBounds(l, i % 7, i % 5).width + ts.getNumTiles(l).x + ts.getLevelScale(l);
        }
        return a;
    });
    viewer.destroy();
    return out;
}

async function scenarioOpen({ version, drawer, images }) {
    await loadBundle(version);
    const t0 = performance.now();
    const sources = Array.from({ length: images }, () => "/test/data/testpattern.dzi");
    const viewer = OpenSeadragon({
        id: "v", prefixUrl: "/" + version + "/images/", drawer,
        tileSources: images === 1 ? sources[0] : sources, collectionMode: images > 1, collectionRows: 10,
        showNavigator: false, animationTime: 1.2, springStiffness: 6.5, imageLoaderLimit: 0
    });
    await waitAllLoaded(viewer, images);
    const openMs = performance.now() - t0;
    window.gc();
    await frames(5);
    window.gc();
    const heapMB = performance.memory.usedJSHeapSize / 1048576;

    // Panning over loaded content, one step per frame: no network involved.
    let t = instrument(viewer);
    for (let i = 0; i < 120; i++) {
        viewer.viewport.panBy(new OpenSeadragon.Point((i % 40 < 20 ? 1 : -1) * 0.004, 0), true);
        await frames(1);
    }
    const pan = { ...t };
    // Animated zoom in and out, which loads new levels on the way.
    t = instrument(viewer);
    viewer.viewport.zoomBy(4);
    await frames(60);
    viewer.viewport.zoomBy(0.25);
    await frames(60);
    await waitAllLoaded(viewer, images);
    const zoom = { ...t };
    // CPU per frame without the browser's frame pacing: synchronous update and draw.
    for (let i = 0; i < 20; i++) {
        viewer.viewport.update();
        viewer.world.update(true);
        viewer.world.draw();
    }
    const c0 = performance.now();
    for (let i = 0; i < 200; i++) {
        viewer.viewport.panBy(new OpenSeadragon.Point((i % 40 < 20 ? 1 : -1) * 0.002, 0), true);
        viewer.viewport.update();
        viewer.world.update(true);
        viewer.world.draw();
    }
    const cpuFrameMs = (performance.now() - c0) / 200;
    viewer.destroy();
    return { openMs, heapMB, cpuFrameMs, pan, zoom };
}

// ---------- driver ----------

const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
};
// The second-lowest and second-highest values: the spread without the outliers.
const spread = values => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.length > 2 ? [sorted[1], sorted[sorted.length - 2]] : [sorted[0], sorted[sorted.length - 1]];
};

function kB(bytes) {
    return (bytes / 1000).toFixed(1).padStart(8) + " kB";
}

async function main() {
    const base = argument("base", "bc76c9a0");
    const rounds = Number(argument("rounds", "7"));
    const current = path.join(root, "build", "openseadragon");
    if (!fs.existsSync(path.join(current, "openseadragon.min.js"))) {
        throw new Error("build/openseadragon/openseadragon.min.js is missing: run npm run build first");
    }
    const baseline = baselineBuild(base);
    const head = git("rev-parse", "--short", "HEAD");

    console.log(`Baseline (js): ${baseline.sha}    current (ts): build/openseadragon/ of ${head}` +
        (git("status", "--porcelain", "--", "src").length ? " (with uncommitted changes in src/)" : ""));
    console.log("\nBundle sizes");
    const jsSizes = sizes(baseline.dir), tsSizes = sizes(current);
    for (const file of Object.keys(jsSizes)) {
        for (const kind of ["raw", "gzip", "brotli"]) {
            const a = jsSizes[file][kind], b = tsSizes[file][kind];
            console.log(`  ${(file + " " + kind).padEnd(30)} js ${kB(a)}   ts ${kB(b)}   ${((b - a) >= 0 ? "+" : "") + ((b - a) / 1000).toFixed(1)} kB (${((b / a - 1) * 100).toFixed(1)}%)`);
        }
    }

    const server = await serve({ "/js/": baseline.dir + path.sep, "/ts/": current + path.sep, "/": root });
    const browser = await chromium.launch({
        args: ["--js-flags=--expose-gc", "--enable-precise-memory-info", "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader", "--disable-renderer-backgrounding", "--disable-background-timer-throttling"]
    });
    const helpers = [loadBundle, instrument, waitAllLoaded, frames].map(String).join("\n");
    async function run(fn, arg) {
        const page = await browser.newPage();
        page.on("pageerror", e => console.error(`pageerror (${arg.version}): ${e.message}`));
        await page.goto(`http://127.0.0.1:${PORT}/bench.html`);
        await page.addScriptTag({ content: helpers });
        const result = await page.evaluate(`(${fn})(${JSON.stringify(arg)})`);
        await page.close();
        return result;
    }

    const results = {};
    const record = (prefix, obj, version) => {
        for (const [key, value] of Object.entries(obj)) {
            if (value && typeof value === "object") {
                record(prefix + "." + key, value, version);
            } else {
                ((results[prefix + "." + key] ??= { js: [], ts: [] })[version]).push(value);
            }
        }
    };
    const scenarios = [
        ["load", scenarioLoad, {}],
        ["micro", scenarioMicro, {}],
        ["canvas-1", scenarioOpen, { drawer: "canvas", images: 1 }],
        ["webgl-1", scenarioOpen, { drawer: "webgl", images: 1 }],
        ["canvas-100", scenarioOpen, { drawer: "canvas", images: 100 }],
        ["webgl-100", scenarioOpen, { drawer: "webgl", images: 100 }]
    ];
    try {
        for (let round = 0; round < rounds; round++) {
            for (const [name, fn, arg] of scenarios) {
                for (const version of round % 2 ? ["ts", "js"] : ["js", "ts"]) {
                    record(name, await run(fn, { ...arg, version }), version);
                }
            }
            console.error(`round ${round + 1}/${rounds} done`);
        }
    } finally {
        await browser.close();
        server.close();
    }

    console.log(`\nPerformance (ms unless noted; median of ${rounds}, [spread]; ts/js < 1 means faster)`);
    for (const [key, { js, ts }] of Object.entries(results)) {
        const [jsLow, jsHigh] = spread(js), [tsLow, tsHigh] = spread(ts);
        const separated = js.length >= 3 && (jsHigh < tsLow || tsHigh < jsLow);
        const ratio = median(js) ? (median(ts) / median(js)).toFixed(2) : "-";
        const fmt = v => v.toFixed(2).padStart(9);
        console.log(`  ${key.padEnd(26)} js ${fmt(median(js))} [${jsLow.toFixed(1)}–${jsHigh.toFixed(1)}]` +
            `   ts ${fmt(median(ts))} [${tsLow.toFixed(1)}–${tsHigh.toFixed(1)}]   ts/js ${ratio}${separated ? "  *" : ""}`);
    }
    console.log("\n  * the rounds do not overlap: a real difference (needs 3 rounds or more). heapMB is in MB.");
}

main().catch(error => {
    console.error("\n" + error.message);
    process.exit(1);
});
