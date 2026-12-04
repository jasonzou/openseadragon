import { spawnSync } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { build } from "vite";
import { buildTypes } from "./build-types.mjs";
import { buildWasm, checkRust } from "./build-wasm.mjs";
import { moduleArgument, runVitest } from "./vitest.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const configFile = path.join(root, "vite.config.mjs");
const tsc = path.join(path.dirname(require.resolve("typescript/package.json")), "bin", "tsc");
const tsd = path.join(path.dirname(require.resolve("tsd")), "cli.js");
const moduleName = moduleArgument();

function run(label, script, args) {
    console.log("\n=== " + label + " ===");
    const result = spawnSync(process.execPath, [script, ...args], { cwd: root, stdio: "inherit" });
    if (result.status !== 0) {
        throw new Error(label + " failed");
    }
}

async function lint() {
    console.log("\n=== lint ===");
    const eslint = new ESLint({ cwd: root });
    const results = await eslint.lintFiles(["src", "scripts", "test/vitest", "vite.config.mjs", "vitest.config.mjs"]);
    const output = (await eslint.loadFormatter("stylish")).format(results);
    if (output) {
        console.log(output);
    }
    const errors = results.reduce((sum, result) => sum + result.errorCount, 0);
    if (errors) {
        throw new Error("lint failed with " + errors + " error(s)");
    }
}

async function main() {
    await lint();
    run("script tests", "--test", [path.join(root, "scripts", "build-types.test.mjs")]);
    run("namespace aliases", path.join(root, "scripts", "build-types.mjs"), ["--check-aliases"]);
    run("typecheck", tsc, ["--noEmit", "-p", "tsconfig.json"]);
    run("typecheck tests", tsc, ["-p", "tsconfig.test.json"]);
    console.log("\n=== Rust ===");
    checkRust();
    // Before the Vite build, whose osd:copy-wasm plugin copies the modules
    // next to the bundle (npm test does not run `npm run build`).
    buildWasm();
    await build({ root, configFile });
    await buildTypes();
    // The size limits of package.json (bundle and .wasm modules), so they
    // fail the gate instead of drifting.
    run("sizes", path.join(root, "scripts", "check-bundle-size.js"), []);

    // Vitest browser mode (vitest.config.mjs) runs test/modules/*.ts in headless
    // Chromium. It serves the repository on port 8001, which the IIIF fixtures
    // under test/data reference, and uses the images from the build above.
    console.log("\n=== Vitest" + (moduleName ? ' (module "' + moduleName + '")' : "") + " ===");
    const testsPassed = runVitest(root, { moduleName });

    run("dts check", tsc, ["--noEmit", "-p", "tsconfig.dts.json"]);
    run("dts smoke", tsd, []);
    if (!testsPassed) {
        throw new Error("Vitest reported failures");
    }
}

main().catch(error => {
    console.error("\n" + error.message);
    process.exit(1);
});
