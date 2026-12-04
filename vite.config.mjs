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
const namespaceModule = path.join(root, "src", "openseadragon.ts");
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

// The options the TypeScript sources are lowered with.
function compilerOptions() {
    const configPath = path.join(root, "tsconfig.json");
    const parsed = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: diagnostic => {
            throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
        }
    });
    return {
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
    const options = compilerOptions();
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
            const result = ts.transpileModule(code, { fileName: file, compilerOptions: options });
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

// Inlines the source of the decode worker as a string, so that the worker can
// be written in TypeScript - linted and type-checked like the rest of the
// sources - while the bundle stays a single file: the worker is created from
// a Blob URL (src/datatypeconverter.js).
//
// Vite's own `?worker&inline` would bundle the worker separately and inline it
// as a base64 data URL, which the UMD output cannot use and which costs a
// third more bytes than the source it carries.
function inlineWorker() {
    const workerFile = path.join(root, "src", "workers", "image-worker.ts");
    const virtualId = "virtual:osd/image-worker";
    const resolvedId = "\0" + virtualId;
    return {
        name: "osd:inline-worker",
        enforce: "pre",
        resolveId(id) {
            return id === virtualId ? resolvedId : null;
        },
        async load(id) {
            if (id !== resolvedId) {
                return null;
            }
            const files = [];
            const source = transpileWorker(workerScript(workerFile, files), workerFile);
            for (const file of files) {
                this.addWatchFile(file);
            }
            // Minified here: inside a string, the bundle's minifier cannot
            // reach it. The script's top level is its own scope (a worker),
            // so its names can be mangled too.
            const { minify: terserMinify } = await import("terser");
            const minified = await terserMinify(source, {
                ecma: 2019,
                toplevel: true,
                compress: { passes: 2 },
                format: { comments: false }
            });
            return "export default " + JSON.stringify(minified.code) + ";";
        }
    };
}

// The worker runs in its own thread, in the browsers that have Worker, fetch
// and createImageBitmap - none of which exist in the browsers the bundle
// supports without them - so it is not lowered to ES5: its async functions
// stay async functions instead of becoming generator state machines, which
// would cost a kilobyte of helpers.
//
// The module kind is "none": the worker is a classic script. A file with an
// import is a module for TypeScript, and a module gets a CommonJS marker
// ("exports") that would be a syntax error in the worker, so the type-only
// import is taken out before the transpile - TypeScript erases it anyway.
// The comments are dropped, like the minifier drops them from the rest of the
// bundle: inside a string they would survive it.
function transpileWorker(code, file) {
    const result = ts.transpileModule(code, {
        fileName: file,
        compilerOptions: {
            ...compilerOptions(),
            target: ts.ScriptTarget.ES2019,
            module: ts.ModuleKind.None,
            removeComments: true,
            sourceMap: false
        }
    });
    const diagnostic = result.diagnostics[0];
    if (diagnostic) {
        throw new Error(file + ": " + ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
    }
    // The worker is a classic script: it can neither import nor export, and
    // it has no modules to require. A leftover module marker would be a
    // runtime error in the worker, so the build stops here.
    if (/^\s*(?:import|export)\b/m.test(result.outputText) || /(?:^|[^.\w$])(?:exports|require)\b/m.test(result.outputText)) {
        throw new Error(file + ": the worker must be a script without imports or exports.");
    }
    return result.outputText;
}

// The worker's source with its relative value imports inlined, each imported
// file once and before its importers, with its `export` keywords dropped: a
// small bundler for the helpers the worker shares with the main thread
// (src/internal/wasm-abi.ts, pixels.ts). An inlined file must be a module
// without side effects that only imports such helpers and types, and the
// worker imports names as they are (no `as`): everything lands in one script
// scope. `files` collects the inlined files, for the watcher.
function workerScript(file, files, seen = new Set()) {
    let code = stripTypeOnlyImports(fs.readFileSync(file, "utf8"));
    const inlined = [];
    code = code.replace(/^[ \t]*import\s*\{([^}]*)\}\s*from\s*"(\.{1,2}\/[^"]+)";[ \t]*\r?\n?/gm, (match, names, spec) => {
        if (/\bas\b/.test(names)) {
            throw new Error(file + ": the worker's imports cannot rename (" + match.trim() + ")");
        }
        const dependency = path.resolve(path.dirname(file), spec.replace(/\.js$/, "") + ".ts");
        if (!seen.has(dependency)) {
            seen.add(dependency);
            files.push(dependency);
            inlined.push(workerScript(dependency, files, seen));
        }
        return "";
    });
    if (/^[ \t]*import\b/m.test(code)) {
        throw new Error(file + ": the worker can only import named helpers from relative TypeScript files");
    }
    if (seen.size && file !== path.join(root, "src", "workers", "image-worker.ts")) {
        code = code.replace(/^export\s+(?=(?:declare\s+)?(?:async\s+)?(?:function|const|let|class|interface|type)\b)/gm, "");
    }
    return inlined.join("\n") + code;
}

// Takes the type-only imports out of a source, so that TypeScript treats it
// as a script: they are erased at runtime anyway, but a file with an import
// is a module, and a module is emitted with a CommonJS marker.
function stripTypeOnlyImports(code) {
    return code.replace(/^[ \t]*import\s+type\s[^;]*;[ \t]*\r?\n?/gm, "");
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
    plugins: [typescriptEs5(), templateVariables(), inlineWorker(), minify(), copyImages(), copyWasmModules()],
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
