import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const libDir = path.join(root, "test", "lib") + path.sep;
const sourceMapComment = /\/\/[#@] sourceMappingURL=\S+/g;

// The vendored jQuery references a jquery.min.map that is not in the repository,
// and Vite logs an error for every failed source map lookup of a file it reads
// itself, so the file is served through this plugin with the reference removed.
function ignoreVendoredSourceMaps() {
    return {
        name: "osd:vendored-source-maps",
        enforce: "pre",
        load(id) {
            const file = id.split("?")[0];
            if (!file.startsWith(libDir) || !file.endsWith(".js")) {
                return null;
            }
            const code = fs.readFileSync(file, "utf8");
            const stripped = code.replace(sourceMapComment, "");
            return stripped === code ? null : { code: stripped, map: null };
        }
    };
}

export default defineConfig(async env => mergeConfig(
    await (typeof viteConfig === "function" ? viteConfig(env) : viteConfig),
    defineConfig({
        plugins: [ignoreVendoredSourceMaps()],
        test: {
            include: ["test/modules/*.js"],
            setupFiles: ["test/vitest/setup.js"],
            // Same per-test limit the QUnit runner used for headless runs.
            testTimeout: 10000,
            silent: "passed-only",
            // `npm run coverage` (scripts/coverage.mjs): same scope and reports as the
            // former nyc setup, written to coverage/ (coverage/index.html).
            coverage: {
                provider: "istanbul",
                include: ["src/**/*.js", "src/**/*.ts"],
                exclude: ["src/**/*.d.ts"],
                reporter: ["text", "text-summary", "lcov", "html"],
                reportsDirectory: "coverage"
            },
            // The IIIF fixtures under test/data reference http://localhost:8000, and
            // the browser page is served from here.
            api: { port: 8000, strictPort: true },
            browser: {
                enabled: true,
                headless: true,
                // 1024x768 is the viewport the tests were written against.
                provider: playwright({
                    launchOptions: { args: ["--no-sandbox", "--disable-dev-shm-usage"] }
                }),
                viewport: { width: 1024, height: 768 },
                instances: [{ browser: "chromium" }],
                screenshotFailures: false,
                traceView: false,
                // The WebGL context-recovery tests raise errors that their own window.onerror
                // handlers catch, so page errors are not fatal; assertions in callbacks use expect.soft and are
                // recorded on the running test.
                trackUnhandledErrors: false
            }
        }
    })
));
