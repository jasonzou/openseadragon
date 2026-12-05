const js = require("@eslint/js");
const compat = require("eslint-plugin-compat");
const stylistic = require("@stylistic/eslint-plugin");
const globals = require("globals");
const tseslint = require("typescript-eslint");

const typescriptSources = ["src/**/*.ts"];
// Vitest harness (setup files): TypeScript modules that run in the browser test page.
const browserTestModules = ["test/vitest/**/*.ts"];
// Node scripts: plain CommonJS in scripts/*.js, ES modules in .mjs files.
const nodeModules = ["vite.config.mjs", "vitest.config.mjs", "scripts/**/*.mjs"];
const nodeCommonJs = ["scripts/**/*.js"];

module.exports = [
    {
        ignores: [
            "**/*.d.ts",
            "types/",
            "test-dts/**/*.ts",
            "test/lib/*.js",
            "eslint.config.js"
        ]
    },
    js.configs.recommended,
    compat.configs["flat/recommended"],
    {
        // Register @stylistic for every linted file so eslint-disable comments
        // that name its rules resolve. The rules themselves are scoped below.
        files: [
            ...typescriptSources,
            ...browserTestModules,
            ...nodeModules,
            ...nodeCommonJs,
            "src/internal/namespace.js"
        ],
        plugins: {
            "@stylistic": stylistic
        }
    },
    {
        // The only remaining JavaScript source: the callable namespace.
        files: ["src/internal/namespace.js"],
        languageOptions: {
            ecmaVersion: 2015,
            sourceType: "module",
            globals: Object.assign({}, globals.browser, {
                OpenSeadragon: "writable"
            })
        },
        rules: {
            "no-unused-vars": ["error", {"args": "none", "caughtErrors": "none"}],
            "@stylistic/semi": ["error", "always"],
            "@stylistic/no-extra-semi": ["error"],
            "block-scoped-var": ["error"],
            "consistent-return": ["error"],
            "curly": ["error", "all"],
            "eqeqeq": ["error"],
            "no-eval": ["error"],
            "no-implicit-globals": ["error"],
            "no-implied-eval": ["error"],
            "no-invalid-this": ["error"],
            "@stylistic/no-multi-spaces": ["error", {
                "ignoreEOLComments": true,
                "exceptions": {"Property": true, "VariableDeclarator": true, "AssignmentExpression": true}
            }],
            "no-new-wrappers": ["error"],
            "no-new": ["error"],
            "no-return-assign": ["error"],
            "no-self-compare": ["error"],
            "no-unmodified-loop-condition": ["error"],
            "no-unused-expressions": ["error"],
            "no-useless-call": ["error"],
            "no-useless-concat": ["error"],
            "no-useless-escape": ["error"],
            "no-useless-return": ["error"],
            "no-with": ["error"],
            "radix": ["error"],
            "yoda": ["off"],
            "no-undef-init": ["error"],
            "no-use-before-define": ["error", {"functions": false, "classes": true, "variables": true}],
            "camelcase": ["error"],
            "@stylistic/comma-spacing": ["error"],
            "@stylistic/comma-style": ["error"],
            "consistent-this": ["off", "self"],
            "@stylistic/eol-last": ["error"],
            "@stylistic/function-call-spacing": ["error"],
            "func-name-matching": ["error"],
            "@stylistic/key-spacing": ["error", {"mode": "minimum"}],
            "@stylistic/max-statements-per-line": ["error", {"max": 1}],
            "new-cap": ["error"],
            "@stylistic/new-parens": ["error"],
            "no-array-constructor": ["error"],
            "@stylistic/no-mixed-operators": ["error", {
                "groups": [
                    ["&", "|", "^", "~", "<<", ">>", ">>>"],
                    ["==", "!=", "===", "!==", ">", ">=", "<", "<="],
                    ["&&", "||"],
                    ["in", "instanceof"]
                ]
            }],
            "@stylistic/no-tabs": ["error"],
            "@stylistic/no-trailing-spaces": ["error"],
            "no-unneeded-ternary": ["error"],
            "@stylistic/no-whitespace-before-property": ["error"],
            "@stylistic/one-var-declaration-per-line": ["error"],
            "one-var": ["off", "never"],
            "operator-assignment": ["error"],
            "@stylistic/operator-linebreak": ["error", "after"],
            "@stylistic/quote-props": ["error", "as-needed"],
            "@stylistic/semi-spacing": ["error"],
            "@stylistic/space-infix-ops": ["error"],
            "@stylistic/space-unary-ops": ["error", {"words": true, "nonwords": false}],
            "unicode-bom": ["error"],
            "no-caller": ["error"],
            "no-loop-func": ["error"],
            "no-object-constructor": ["error"],
            // Dropped from recommended in ESLint 9.
            "no-inner-declarations": ["error"],
            // Defensive initialisations signal intent, so they are allowed.
            "no-useless-assignment": ["off"]
        }
    },
    ...tseslint.configs.recommended.map(config => Object.assign({ files: [...typescriptSources, ...browserTestModules] }, config)),
    {
        files: [...typescriptSources, ...browserTestModules],
        rules: {
            "@typescript-eslint/no-unused-vars": ["error", {"args": "none", "caughtErrors": "none"}]
        }
    },
    {
        // TypeScript that the bundle lowers to ES5 (osd:typescript-es5 in
        // vite.config.mjs): syntax whose lowered form changes behaviour.
        files: typescriptSources,
        rules: {
            "no-restricted-syntax": ["error",
                {
                    selector: "PrivateIdentifier",
                    message: "Use the TypeScript `private` keyword: ES5 lowers #fields to a module-level WeakMap, which is slower and hides them from plugins."
                },
                {
                    selector: "TSEnumDeclaration",
                    message: "Use an `as const` object: a TS enum adds reverse-mapping keys (Placement[0] === \"CENTER\"), which changes Object.keys."
                }
            ],
            // Allowed while modules are converted, but kept visible; to be
            // tightened once src/ is all TypeScript.
            "@typescript-eslint/no-explicit-any": ["warn"],
            // Temporary type holes must say why.
            "@typescript-eslint/ban-ts-comment": ["error", {
                "ts-expect-error": "allow-with-description",
                "ts-ignore": true,
                "ts-nocheck": true,
                "minimumDescriptionLength": 10
            }]
        }
    },
    {
        files: nodeModules,
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: Object.assign({}, globals.node)
        },
        rules: {
            "compat/compat": "off",
            // Match the previous global setting so catch (error) placeholders stay valid.
            "no-unused-vars": ["error", {"args": "none", "caughtErrors": "none"}]
        }
    },
    {
        files: browserTestModules,
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: Object.assign({}, globals.browser)
        },
        rules: {
            // Only ever loaded by the Vitest browser page (Chromium).
            "compat/compat": "off"
        }
    },
    {
        files: nodeCommonJs,
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "commonjs",
            globals: Object.assign({}, globals.node)
        },
        rules: {
            "compat/compat": "off",
            "no-implicit-globals": "off"
        }
    }
];
