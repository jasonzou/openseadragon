import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import MagicString from "magic-string";
import { defineConfig } from "vite";
import ts from "typescript";
import { copyWasm } from "./scripts/build-wasm.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const srcDir = path.join(root, "src") + path.sep;
const namespaceModule = path.join(root, "src", "openseadragon.js");
const helpersModule = path.join(root, "src", "internal", "tslib.ts");
const outputDir = "build/openseadragon";

function pad(number) {
    return String(number).padStart(2, "0");
}

function today() {
    const now = new Date();
    return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
}

function gitDescribe() {
    try {
        return execSync("git describe --always --tags --dirty", {
            cwd: root,
            stdio: ["ignore", "pipe", "ignore"]
        }).toString().trim();
    } catch (error) {
        return "unknown";
    }
}

const banner = "//! " + pkg.name + " " + pkg.version + "\n" +
    "//! Built on " + today() + "\n" +
    "//! Git commit: " + gitDescribe() + "\n" +
    "//! http://openseadragon.github.io\n" +
    "//! License: http://openseadragon.github.io/license/\n\n";

// Replaces the <%= osdVersion.x %> and <%= pkg.x %> placeholders that the
// Grunt concat step used to fill in.
function templateVariables() {
    const [major, minor, revision] = pkg.version.split(".").map(part => parseInt(part, 10));
    const values = {
        "osdVersion.versionStr": pkg.version,
        "osdVersion.major": major,
        "osdVersion.minor": minor,
        "osdVersion.revision": revision,
        "pkg.name": pkg.name,
        "pkg.version": pkg.version
    };
    const pattern = /<%=\s*([\w.]+)\s*%>/g;

    return {
        name: "osd:template-variables",
        enforce: "pre",
        transform(code, id) {
            if (id !== namespaceModule || !code.includes("<%=")) {
                return null;
            }
            const source = new MagicString(code);
            for (const match of code.matchAll(pattern)) {
                const value = values[match[1]];
                if (value === undefined) {
                    throw new Error("Unknown template variable " + match[0] + " in " + id);
                }
                source.overwrite(match.index, match.index + match[0].length, String(value));
            }
            return { code: source.toString(), map: source.generateMap({ source: id, hires: true }) };
        }
    };
}

// Sources not yet migrated to ES modules are plain ES5 scripts wrapped in
// `(function( $ ){ ... }( OpenSeadragon ))` that attach to a global namespace.
// In the bundle that namespace is the default export of openseadragon.js, so
// each such script gets the import prepended and its free `OpenSeadragon`
// identifier resolves to the module export instead.
function legacyNamespace() {
    const importLine = "import OpenSeadragon from './openseadragon.js';\n";

    return {
        name: "osd:legacy-namespace",
        enforce: "pre",
        transform(code, id) {
            const file = id.split("?")[0];
            if (!file.startsWith(srcDir) || !file.endsWith(".js") || file === namespaceModule) {
                return null;
            }
            if (/^\s*(?:import|export)\b/m.test(code)) {
                return null;
            }
            const source = new MagicString(code);
            source.prepend(importLine);
            return { code: source.toString(), map: source.generateMap({ source: file, hires: true }) };
        }
    };
}

// Lowers TypeScript sources to ES5 with TypeScript itself (Rolldown cannot
// target ES5). The remaining ES5 sources inherit from converted classes with
// `$.Base.apply(this, args)` and `$.extend(Sub.prototype, Base.prototype)`,
// which only works for plain constructor functions whose prototype methods are
// enumerable, so converted classes must keep that runtime shape.
//
// The emit helpers (`__extends`, `__values`, ...) are imported from "tslib"
// (`importHelpers`) instead of being repeated in every module, and "tslib"
// resolves to src/internal/tslib.ts, which has only the helpers in use (the
// real tslib would be bundled whole: `treeshake: false`). A helper missing
// from it is a build error.
function typescriptEs5() {
    const helpers = new Set(Array.from(
        fs.readFileSync(helpersModule, "utf8").matchAll(/^export function (\w+)/gm), match => match[1]));
    const configPath = path.join(root, "tsconfig.json");
    const parsed = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: diagnostic => {
            throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
        }
    });
    const compilerOptions = {
        ...parsed.options,
        target: ts.ScriptTarget.ES5,
        // Without it, ES5 for...of and spread become index loops that return
        // nothing for a Set or Map and throw on a string, with no diagnostic
        // (test/modules/es5-lowering.ts). Needs Symbol.iterator at runtime,
        // which every browser in .browserslistrc has.
        downlevelIteration: true,
        importHelpers: true,
        module: ts.ModuleKind.ESNext,
        isolatedModules: true,
        useDefineForClassFields: false,
        noEmit: false,
        sourceMap: true
    };
    return {
        name: "osd:typescript-es5",
        enforce: "pre",
        resolveId(source) {
            return source === "tslib" ? helpersModule : null;
        },
        transform(code, id) {
            const file = id.split("?")[0];
            if (!file.startsWith(srcDir) || !file.endsWith(".ts")) {
                return null;
            }
            const result = ts.transpileModule(code, { fileName: file, compilerOptions });
            const diagnostic = result.diagnostics[0];
            if (diagnostic) {
                this.error(file + ": " + ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
            }
            const needed = result.outputText.match(/^import \{([^}]*)\} from "tslib";$/m);
            if (needed) {
                if (file === helpersModule) {
                    this.error(file + ": the helpers module must not need helpers itself");
                }
                for (const name of needed[1].split(",").map(name => name.trim())) {
                    if (!helpers.has(name)) {
                        this.error(file + ": needs the TypeScript helper " + name + ", which src/internal/tslib.ts does not have yet (copy it from tslib)");
                    }
                }
            }
            return { code: result.outputText, map: result.sourceMapText };
        }
    };
}

// Writes a terser-minified copy of the entry chunk next to it, with its own
// source map, the way the uglify step used to.
function minify() {
    return {
        name: "osd:minify",
        apply: "build",
        async generateBundle(_options, bundle) {
            const entry = Object.values(bundle).find(item => item.type === "chunk" && item.isEntry);
            if (!entry) {
                return;
            }
            const { minify: terserMinify } = await import("terser");
            const result = await terserMinify(entry.code, {
                // eslint-disable-next-line camelcase
                compress: { sequences: false, join_vars: false },
                format: { comments: false },
                sourceMap: {
                    content: typeof entry.map === "string" ? JSON.parse(entry.map) : entry.map,
                    filename: "openseadragon.min.js",
                    url: "openseadragon.min.js.map"
                }
            });
            // The chunk code terser sees has no banner yet, so shift its map
            // by the banner lines prepended below.
            const map = typeof result.map === "string" ? JSON.parse(result.map) : result.map;
            map.mappings = ";".repeat(banner.split("\n").length - 1) + map.mappings;
            this.emitFile({
                type: "asset",
                fileName: "openseadragon.min.js",
                source: banner + result.code
            });
            this.emitFile({
                type: "asset",
                fileName: "openseadragon.min.js.map",
                source: JSON.stringify(map)
            });
        }
    };
}

// Copies the navigation button images next to the bundles.
function copyImages() {
    return {
        name: "osd:copy-images",
        apply: "build",
        closeBundle() {
            fs.cpSync(path.join(root, "images"), path.join(root, outputDir, "images"), { recursive: true });
        }
    };
}

// Copies the WebAssembly modules that scripts/build-wasm.mjs built into
// build/wasm/ to build/openseadragon/wasm/ (none without Rust).
function copyWasmModules() {
    return {
        name: "osd:copy-wasm",
        apply: "build",
        closeBundle() {
            copyWasm(path.join(root, outputDir));
        }
    };
}

export default defineConfig(() => ({
    plugins: [typescriptEs5(), templateVariables(), legacyNamespace(), minify(), copyImages(), copyWasmModules()],
    build: {
        outDir: outputDir,
        emptyOutDir: true,
        sourcemap: true,
        // Both bundles are emitted by a single (unminified) UMD build: the
        // osd:minify plugin derives openseadragon.min.js from it.
        minify: false,
        target: "es2015",
        lib: {
            entry: path.join(root, "src/index.ts"),
            name: "OpenSeadragon",
            formats: ["umd"],
            fileName: () => "openseadragon.js"
        },
        rolldownOptions: {
            // The namespace pattern defeats tree shaking, and the remaining
            // ES5 sources rely on sloppy mode, so keep the whole program and
            // never emit a "use strict" directive.
            treeshake: false,
            output: {
                minify: false,
                strict: false,
                banner
            }
        }
    }
}));
