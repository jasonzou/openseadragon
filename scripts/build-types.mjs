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
const generatedImport = /^import \{ ([^}]+) \} from "\.\.\/src\/([^"]+)";\n/gm;
const importedName = /(\w+) as TS\$\w+/g;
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
// inlined into the namespace they resolve against the namespace members. A
// TypeScript source names the types of not yet converted modules through its
// namespace import (`import $ from "./openseadragon.js"`, or for src/util/*
// `import $ from "../internal/namespace.js"`, then `$.Viewer`);
// inside the namespace that is plain `Viewer`, so the qualifier is dropped
// from the declarations (not from their comments).
function readDeclarations(file) {
    const text = fs.readFileSync(file, "utf8");
    const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const namespaceImports = new Set(sourceFile.statements
        .filter(node => ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) &&
            /(^|\/)(openseadragon|internal\/namespace)(\.js)?$/.test(node.moduleSpecifier.text) &&
            node.importClause && node.importClause.name)
        .map(node => node.importClause.name.text));
    const statements = sourceFile.statements
        .filter(node => !ts.isImportDeclaration(node) && !ts.isEmptyStatement(node));
    // tsc emits a declaration the source does not export when an exported one
    // uses it (and then marks the file a module with `export {};`). Inlined
    // into the namespace it would become public under its local name, so
    // refuse: export it on purpose, or keep it out of the public members.
    for (const node of statements) {
        if (ts.isExportDeclaration(node) && !node.moduleSpecifier &&
            node.exportClause && ts.isNamedExports(node.exportClause) && node.exportClause.elements.length === 0) {
            continue;
        }
        if (!(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export)) {
            const name = node.name && ts.isIdentifier(node.name) ? node.name.text : ts.SyntaxKind[node.kind];
            throw new Error(file + ": " + name + " is not exported, but an exported declaration uses it; " +
                "export it (it becomes public) or keep it out of the public members");
        }
    }
    return statements
        .filter(node => !ts.isExportDeclaration(node))
        .map(node => {
            const fullStart = node.getFullStart();
            const removals = [];
            const visit = child => {
                if (ts.isQualifiedName(child) && ts.isIdentifier(child.left) && namespaceImports.has(child.left.text)) {
                    removals.push([child.left.getStart(sourceFile), child.right.getStart(sourceFile)]);
                } else if (ts.isPropertyAccessExpression(child) && ts.isIdentifier(child.expression) &&
                    namespaceImports.has(child.expression.text)) {
                    removals.push([child.expression.getStart(sourceFile), child.name.getStart(sourceFile)]);
                }
                ts.forEachChild(child, visit);
            };
            visit(node);
            let full = node.getFullText(sourceFile);
            for (const [from, to] of removals.sort((a, b) => b[0] - a[0])) {
                full = full.slice(0, from - fullStart) + full.slice(to - fullStart);
            }
            // The leading comments (any number of them) are kept; the
            // `export` and `declare` modifiers after them are dropped.
            const commentsLength = node.getStart(sourceFile) - fullStart;
            const comments = full.slice(0, commentsLength).replace(/^\s+/, "");
            const code = full.slice(commentsLength).replace(/^(export\s+)?(declare\s+)?/, "");
            return (comments + code).trimEnd();
        });
}

// The alias block that stands for a TypeScript export in types/index.d.ts:
//     var X: typeof TS$X;
//     type X = TS$X;                              (a class or an enum object,)
//     type X<K = any> = TS$X<K>;                  (a generic class,)
//                                                 (or no type line: a function)
// or the type line alone, for an interface or a type. Either may be followed
// by a namespace of type aliases for nested types, e.g.
// `namespace X { type Node<K = any> = TS$X.Node<K>; }`. The generated
// declarations contain the real class, enum object, function or namespace.
function aliasBlock(name) {
    const id = name.replace(/\$/g, "\\$");
    const value = "    var " + id + ": typeof TS\\$" + id + ";\\n";
    const type = "    type " + id + "(?:<[^\\n]*>)? = TS\\$" + id + "(?:<[^\\n]*>)?;\\n";
    const namespace = "    namespace " + id + " \\{\\n(?:        [^\\n]*\\n)*?    \\}\\n";
    return new RegExp("^(?:" + value + "(?:" + type + ")?|" + type + ")(?:" + namespace + ")?", "m");
}

// Replaces, in the hand-written declarations, the alias blocks (see
// aliasBlock) with the declarations tsc generated for their source in src/,
// so the published types are a single self-contained file with the generated
// classes inside the namespace. A source is inlined once, in place of its
// first alias block, with all of its top-level declarations; the alias blocks
// of its other exports are dropped.
export function inlineGeneratedDeclarations(handWritten, emittedDir) {
    let output = handWritten;
    for (const [, specifiers, source] of handWritten.matchAll(generatedImport)) {
        const names = [...specifiers.matchAll(importedName)].map(match => match[1]);
        if (!names.length) {
            throw new Error("types/index.d.ts: no `X as TS$X` import from ../src/" + source);
        }
        for (let index = 0; index < names.length; index++) {
            const name = names[index];
            const block = aliasBlock(name);
            if (!block.test(output)) {
                throw new Error("types/index.d.ts: missing alias for " + name + ":\n" +
                    "    var " + name + ": typeof TS$" + name + ";\n" +
                    "    type " + name + " = TS$" + name + ";    (omitted for a function)\n");
            }
            const replacement = index === 0 ?
                readDeclarations(path.join(emittedDir, "src", source + ".d.ts")).map(indent).join("\n\n") + "\n" :
                "";
            output = output.replace(block, replacement.replace(/\$/g, "$$$$"));
        }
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
                getCanonicalFileName: name => name,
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
