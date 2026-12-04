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
    "// Generated from the TypeScript sources in src/ by",
    "// scripts/build-types.mjs; do not edit.",
    ""
].join("\n");

const aliasesFile = path.join(root, "types", "index.d.ts");
const aliasesHeader = [
    "// The published namespace, generated from the sources in src/ by",
    "// scripts/build-types.mjs (`npm run types:aliases`); do not edit.",
    "//",
    "// One alias per export (`var X: typeof TS$X;` for a value, `type X = TS$X;`",
    "// for a type, both for a class or an enum object), for every module that",
    "// src/index.ts lists, every src/util/ module that src/openseadragon.ts",
    "// imports and every src/types/ module; `@internal` exports are left out.",
    "// The TypeScript sources see the namespace through these aliases",
    "// (src/internal/namespace.d.ts); building the published types replaces each",
    "// source's aliases with its generated declarations.",
    ""
].join("\n");
const aliasesFooter = [
    "export as namespace OpenSeadragon;",
    "",
    "declare function OpenSeadragon(",
    "    options: OpenSeadragon.Options,",
    "): OpenSeadragon.Viewer;",
    "",
    "export = OpenSeadragon;",
    ""
].join("\n");

function parseSource(file) {
    return ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
}

function relativeImports(sourceFile, accept) {
    return sourceFile.statements
        .filter(node => ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier))
        .map(node => node.moduleSpecifier.text)
        .filter(accept)
        .map(specifier => specifier.replace(/^\.\//, "").replace(/\.js$/, ""));
}

// The modules whose exports make up the namespace, relative to src/ and
// without extension: the modules src/index.ts lists (in load order), the
// src/util/ modules src/openseadragon.ts imports, and src/types/*.ts.
export function publishedModules(srcDir) {
    const listed = relativeImports(parseSource(path.join(srcDir, "index.ts")),
        specifier => specifier.startsWith("./") && specifier !== "./openseadragon");
    const util = relativeImports(parseSource(path.join(srcDir, "openseadragon.ts")),
        specifier => specifier.startsWith("./util/"));
    const types = fs.readdirSync(path.join(srcDir, "types"))
        .filter(name => name.endsWith(".ts") && !name.endsWith(".d.ts"))
        .sort()
        .map(name => "types/" + name.replace(/\.ts$/, ""));
    return [...listed, ...util, ...types];
}

function isInternal(node) {
    return ts.getJSDocTags(node).some(tag => tag.tagName.text === "internal");
}

function typeParameters(node, sourceFile) {
    if (!node.typeParameters) {
        return { declared: "", passed: "" };
    }
    return {
        declared: "<" + node.typeParameters.map(parameter => parameter.getText(sourceFile)).join(", ") + ">",
        passed: "<" + node.typeParameters.map(parameter => parameter.name.text).join(", ") + ">"
    };
}

// The exports of a source in source order, minus the @internal ones, each
// as { name, value, type, nested }: whether it has a value (class, function,
// variable), its type parameters if it has a type (class, interface, type),
// and the types declared in a namespace of the same name.
export function moduleExports(file) {
    const sourceFile = parseSource(file);
    const byName = new Map();
    const entry = name => {
        if (!byName.has(name)) {
            byName.set(name, { name, value: false, type: null, nested: [] });
        }
        return byName.get(name);
    };
    for (const node of sourceFile.statements) {
        if (ts.isExportAssignment(node) || ts.isExportDeclaration(node)) {
            throw new Error(file + ": `export default`, `export { … }` and `export … from` are not supported " +
                "in a published module; export the declarations themselves");
        }
        if (!(ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export) || isInternal(node)) {
            continue;
        }
        if (ts.isClassDeclaration(node)) {
            Object.assign(entry(node.name.text), { value: true, type: typeParameters(node, sourceFile) });
        } else if (ts.isFunctionDeclaration(node)) {
            entry(node.name.text).value = true;
        } else if (ts.isVariableStatement(node)) {
            for (const declaration of node.declarationList.declarations) {
                entry(declaration.name.text).value = true;
            }
        } else if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) {
            entry(node.name.text).type = typeParameters(node, sourceFile);
        } else if (ts.isModuleDeclaration(node) && node.body && ts.isModuleBlock(node.body)) {
            const parent = entry(node.name.text);
            for (const member of node.body.statements) {
                if (ts.isClassDeclaration(member) || ts.isInterfaceDeclaration(member) || ts.isTypeAliasDeclaration(member)) {
                    parent.nested.push({ name: member.name.text, type: typeParameters(member, sourceFile) });
                }
            }
        } else {
            throw new Error(file + ": unsupported export (" + ts.SyntaxKind[node.kind] + ")");
        }
    }
    return [...byName.values()];
}

function aliasLines({ name, value, type, nested }) {
    const lines = [];
    if (value) {
        lines.push("    var " + name + ": typeof TS$" + name + ";");
    }
    if (type) {
        lines.push("    type " + name + type.declared + " = TS$" + name + type.passed + ";");
    }
    if (nested.length) {
        lines.push("    namespace " + name + " {");
        for (const member of nested) {
            lines.push("        type " + member.name + member.type.declared + " = TS$" + name + "." +
                member.name + member.type.passed + ";");
        }
        lines.push("    }");
    }
    return lines;
}

// The content of types/index.d.ts for the sources in srcDir.
export function generateAliases(srcDir) {
    const imports = [];
    const blocks = [];
    for (const module of publishedModules(srcDir)) {
        const exports = moduleExports(path.join(srcDir, module + ".ts"));
        if (!exports.length) {
            continue;
        }
        imports.push("import { " + exports.map(({ name }) => name + " as TS$" + name).join(", ") +
            " } from \"../src/" + module + "\";");
        blocks.push("    // src/" + module + ".ts\n" + exports.flatMap(aliasLines).join("\n"));
    }
    return aliasesHeader + imports.join("\n") + "\n\ndeclare namespace OpenSeadragon {\n" +
        blocks.join("\n\n") + "\n}\n\n" + aliasesFooter;
}

// Fails when types/index.d.ts is not what the sources generate.
export function checkAliases() {
    const expected = generateAliases(path.join(root, "src"));
    const actual = fs.existsSync(aliasesFile) ? fs.readFileSync(aliasesFile, "utf8") : "";
    if (actual !== expected) {
        throw new Error("types/index.d.ts is out of date with the exports of src/: run `npm run types:aliases`");
    }
}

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

// Replaces, in types/index.d.ts, the alias blocks (see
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
    // The file's leading comment and the `// src/x.ts` markers describe the
    // aliases, which are gone.
    return output
        .replace(/^(?:\/\/[^\n]*\n)+/, "")
        .replace(/^ {4}\/\/ src\/[^\n]*\n/gm, "")
        .replace(generatedImport, "")
        .replace(namespaceTypeReference, "");
}

// Bundles the declarations tsc generates from src/ into a single
// self-contained file, laid out by the aliases in types/index.d.ts (which
// must be up to date: see checkAliases).
export async function buildTypes() {
    checkAliases();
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
    const mode = process.argv[2];
    const task = mode === "--aliases" ?
        async () => {
            fs.writeFileSync(aliasesFile, generateAliases(path.join(root, "src")));
            console.log("types/index.d.ts");
        } :
        mode === "--check-aliases" ? async () => checkAliases() : buildTypes;
    task().catch(error => {
        console.error(error.message);
        process.exit(1);
    });
}
