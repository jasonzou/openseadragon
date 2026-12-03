import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { buildWasm, copyWasm, wasmCrates } from "./build-wasm.mjs";
import { startServer } from "./serve.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const configFile = path.join(root, "vite.config.mjs");

// Rebuilds the bundles whenever sources change and serves the repository at
// http://localhost:8001, e.g. for the demo pages under /test/demo/. (The test
// suite runs through Vitest instead: `npm run test:watch`, which also needs
// port 8001, so stop this server first.)
const server = await startServer(root, 8001);
console.log("Serving http://localhost:8001/test/demo/basic.html (and the other demos under /test/demo/)");

// The WebAssembly modules are not part of the Vite module graph: build them
// once here, and rebuild a crate whenever its Rust sources change.
buildWasm();
const watcher = await build({ root, configFile, build: { watch: {} } });
const rustWatcher = watchRust();
watcher.on("event", event => {
    if (event.code === "ERROR") {
        console.error(String(event.result || event.error || event));
    }
});

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
        if (rustWatcher) {
            rustWatcher.close();
        }
        watcher.close().then(() => server.close(() => process.exit(0)));
    });
}

// Watches rust/ and rebuilds the changed crate (every module when a shared
// crate such as osd-abi changes), then copies it next to the bundle. Returns
// null when the modules were not built (no Rust).
function watchRust() {
    const rustDir = path.join(root, "rust");
    if (!fs.existsSync(path.join(root, "build", "wasm"))) {
        return null;
    }
    const pending = new Set();
    let timer = null;
    return fs.watch(rustDir, { recursive: true }, (eventType, file) => {
        if (!file || file.startsWith("target") || !/\.(rs|toml)$/.test(file)) {
            return;
        }
        pending.add(file.split(path.sep)[0]);
        clearTimeout(timer);
        timer = setTimeout(() => {
            const modules = wasmCrates();
            const changed = [...pending];
            pending.clear();
            const crates = changed.every(crate => modules.includes(crate)) ? changed : modules;
            try {
                buildWasm({ crates });
                copyWasm(path.join(root, "build", "openseadragon"));
            } catch (error) {
                console.error(error.message);
            }
        }, 200);
    });
}
