import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const rustDir = path.join(root, "rust");
const target = "wasm32-unknown-unknown";
// Staging folder: `vite build` empties build/openseadragon/, so the modules
// are built here and copied next to the bundle by the osd:copy-wasm plugin
// (vite.config.mjs), or by copyWasm() below.
export const wasmStagingDir = path.join(root, "build", "wasm");

// The WebAssembly features rustc enables for wasm32-unknown-unknown; wasm-opt
// rejects a module that uses a feature it was not told about. All of them are
// in every browser of .browserslistrc ("defaults").
const wasmFeatures = [
    "--enable-bulk-memory",
    "--enable-bulk-memory-opt",
    "--enable-sign-ext",
    "--enable-mutable-globals",
    "--enable-nontrapping-float-to-int",
    "--enable-multivalue",
    "--enable-reference-types"
];

// The workspace members that build a .wasm (crate-type cdylib), e.g.
// "osd-core" → osd_core.wasm.
export function wasmCrates() {
    return fs.readdirSync(rustDir, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => entry.name)
        .filter(name => {
            const manifest = path.join(rustDir, name, "Cargo.toml");
            return fs.existsSync(manifest) && /crate-type\s*=\s*\[[^\]]*"cdylib"/.test(fs.readFileSync(manifest, "utf8"));
        });
}

function hasCargo() {
    const result = spawnSync("cargo", ["--version"], { cwd: rustDir, stdio: "ignore" });
    return !result.error && result.status === 0;
}

function skip(reason) {
    console.warn("build-wasm: " + reason + "; skipping the WebAssembly modules. " +
        "OpenSeadragon works without them (TypeScript fallbacks); the WasmCore tests are skipped.");
    return { skipped: true, files: [] };
}

// Builds the given crates (default: every cdylib member) for the web,
// optimizes them with wasm-opt and writes them to build/wasm/. Without cargo,
// or with OSD_SKIP_WASM=1, prints one warning and builds nothing: `npm
// install` from a git checkout runs `prepare` → `build`, and Rust is optional
// for contributors.
export function buildWasm({ crates = wasmCrates() } = {}) {
    if (process.env.OSD_SKIP_WASM === "1") {
        return skip("OSD_SKIP_WASM=1");
    }
    if (!hasCargo()) {
        return skip("cargo is not on PATH (install Rust with rustup, see rust/rust-toolchain.toml)");
    }
    const args = ["build", "--release", "--target", target];
    for (const crate of crates) {
        args.push("-p", crate);
    }
    const cargo = spawnSync("cargo", args, { cwd: rustDir, stdio: ["ignore", "inherit", "pipe"], encoding: "utf8" });
    process.stderr.write(cargo.stderr || "");
    if (cargo.status !== 0) {
        if (/target may not be installed|can't find crate for `(?:core|std)`/.test(cargo.stderr || "")) {
            return skip("the " + target + " target is not installed (rustup target add " + target + ")");
        }
        throw new Error("cargo build failed");
    }

    const wasmOpt = path.join(path.dirname(require.resolve("binaryen/package.json")), "bin", "wasm-opt");
    fs.mkdirSync(wasmStagingDir, { recursive: true });
    const files = [];
    for (const crate of crates) {
        const name = crate.replace(/-/g, "_") + ".wasm";
        const input = path.join(rustDir, "target", target, "release", name);
        const output = path.join(wasmStagingDir, name);
        const optimize = spawnSync(process.execPath, [
            wasmOpt, "-Oz", "--strip-debug", "--strip-producers", ...wasmFeatures, input, "-o", output
        ], { stdio: "inherit" });
        if (optimize.status !== 0) {
            throw new Error("wasm-opt failed for " + name);
        }
        console.log("build/wasm/" + name + " (" + fs.statSync(output).size + " bytes)");
        files.push(output);
    }
    return { skipped: false, files };
}

// Copies the built modules into <outDir>/wasm/. Does nothing if none were
// built.
export function copyWasm(outDir) {
    if (!fs.existsSync(wasmStagingDir)) {
        return;
    }
    const destination = path.join(outDir, "wasm");
    fs.mkdirSync(destination, { recursive: true });
    for (const file of fs.readdirSync(wasmStagingDir)) {
        if (file.endsWith(".wasm")) {
            fs.copyFileSync(path.join(wasmStagingDir, file), path.join(destination, file));
        }
    }
}

function hasCargoDeny() {
    const result = spawnSync("cargo", ["deny", "--version"], { cwd: rustDir, stdio: "ignore" });
    return !result.error && result.status === 0;
}

// Runs the Rust checks: formatting, clippy with warnings as errors, the host
// unit tests, and (when cargo-deny is installed) `cargo deny check` against
// rust/deny.toml. Returns false (after a warning) without cargo.
export function checkRust() {
    if (process.env.OSD_SKIP_WASM === "1" || !hasCargo()) {
        console.warn("Rust checks skipped (no cargo, or OSD_SKIP_WASM=1).");
        return false;
    }
    for (const args of [
        ["fmt", "--all", "--check"],
        ["clippy", "--workspace", "--all-targets", "--", "-D", "warnings"],
        ["test", "--workspace"]
    ]) {
        const result = spawnSync("cargo", args, { cwd: rustDir, stdio: "inherit" });
        if (result.status !== 0) {
            throw new Error("cargo " + args[0] + " failed");
        }
    }
    // Optional: licences + advisories (covers cargo-audit). Skip with a warning
    // when the tool is missing so contributors without it can still `npm test`.
    if (hasCargoDeny()) {
        const result = spawnSync("cargo", ["deny", "check"], { cwd: rustDir, stdio: "inherit" });
        if (result.status !== 0) {
            throw new Error("cargo deny check failed");
        }
    } else {
        console.warn("cargo-deny not installed; licence/advisory check skipped. " +
            "Install with: cargo install cargo-deny --locked");
    }
    return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        if (process.argv.includes("--check")) {
            checkRust();
        } else {
            buildWasm();
        }
    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
}
