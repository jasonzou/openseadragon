import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const stagingDir = path.join(root, "build", ".types");
const outputFile = path.join(root, "build", "openseadragon", "openseadragon.d.ts");
const generatedImport = /^import \{ (\w+) as TS\$\w+ \} from "\.\.\/src\/([^"]+)";\n/gm;
const namespaceTypeReference = /\bimport\("[^"]*types\/index"\)\.OpenSeadragon\./g;
const banner = [
    "// Type definitions for OpenSeadragon",
    "// Generated from types/index.d.ts and the TypeScript sources in src/ by",
    "// scripts/build-types.mjs; do not edit.",
    ""
].join("\n");

function indent(text) {
    return text.split("\n").map(line => line ? "    " + line : line).join("\n");
}

// The top level declarations of an emitted module, minus its imports: once
// inlined into the namespace they resolve against the namespace members.
function readDeclarations(file) {
    const text = fs.readFileSync(file, "utf8");
    const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    return sourceFile.statements
        .filter(node => !ts.isImportDeclaration(node) && !ts.isEmptyStatement(node))
        .map(node => node.getFullText(sourceFile)
            .replace(/^\s*(\/\*\*[\s\S]*?\*\/\s*)?(export\s+)?(declare\s+)?/, "$1")
            .trimEnd());
}

// Replaces, in the hand-written declarations, every `var X`/`type X` alias pair
// with the declarations tsc generated for X in src/, so the published types are
// a single self-contained file with the generated classes inside the namespace.
function inlineGeneratedDeclarations(handWritten, emittedDir) {
    let output = handWritten;
    for (const [, name, source] of handWritten.matchAll(generatedImport)) {
        const marker = "    var " + name + ": typeof TS$" + name + ";\n    type " + name + " = TS$" + name + ";\n";
        if (!output.includes(marker)) {
            throw new Error("types/index.d.ts: missing alias pair for " + name + ":\n" + marker);
        }
        const declarations = readDeclarations(path.join(emittedDir, "src", source + ".d.ts"));
        output = output.replace(marker, declarations.map(indent).join("\n\n") + "\n");
    }
    return output
        .replace(generatedImport, "")
        .replace(namespaceTypeReference, "");
}

// Bundles the hand-written declarations in types/ together with the class
// declarations tsc generates from src/*.ts into a single self-contained file.
export async function buildTypes() {
    const tsc = path.join(path.dirname(require.resolve("typescript/package.json")), "bin", "tsc");

    fs.rmSync(stagingDir, { recursive: true, force: true });
    const emit = spawnSync(process.execPath, [tsc, "-p", "tsconfig.types.json"], {
        cwd: root,
        stdio: "inherit"
    });
    if (emit.status !== 0) {
        throw new Error("tsc failed to emit the declaration files");
    }

    const handWritten = fs.readFileSync(path.join(root, "types", "index.d.ts"), "utf8");
    const bundle = banner + inlineGeneratedDeclarations(handWritten, stagingDir);
    fs.writeFileSync(outputFile, bundle);
    fs.rmSync(stagingDir, { recursive: true, force: true });

    const program = ts.createProgram([outputFile], {
        strict: true,
        noEmit: true,
        target: ts.ScriptTarget.ES2019,
        lib: ["lib.es2019.d.ts", "lib.dom.d.ts"],
        types: []
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    if (diagnostics.length) {
        throw new Error(path.relative(root, outputFile) + " is not valid:\n" +
            ts.formatDiagnosticsWithColorAndContext(diagnostics, {
                getCanonicalName: name => name,
                getCurrentDirectory: () => root,
                getNewLine: () => "\n"
            }));
    }
    console.log("build/openseadragon/openseadragon.d.ts");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    buildTypes().catch(error => {
        console.error(error.message);
        process.exit(1);
    });
}
