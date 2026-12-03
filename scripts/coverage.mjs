import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { buildWasm } from "./build-wasm.mjs";
import { moduleArgument, runVitest } from "./vitest.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

// Runs the Vitest suite with Istanbul coverage of src/ (vitest.config.mjs
// `test.coverage`) and writes the reports to coverage/ (coverage/index.html).
async function main() {
    fs.rmSync(path.join(root, "coverage"), { recursive: true, force: true });
    // The tests load the navigation images from build/openseadragon/images,
    // and the WebAssembly modules from build/openseadragon/wasm.
    buildWasm();
    await build({ root, configFile: path.join(root, "vite.config.mjs") });

    const moduleName = moduleArgument();
    const passed = runVitest(root, { moduleName, extraArgs: ["--coverage"] });
    console.log("\nCoverage report: coverage/index.html");
    if (!passed) {
        throw new Error("Vitest reported failures");
    }
}

main().catch(error => {
    console.error("\n" + error.message);
    process.exit(1);
});
