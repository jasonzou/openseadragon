import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const vitestBin = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");

// The value of --module=<name> (a top-level describe() name, e.g. "navigator"
// or "Drawer-webgl"), if one was passed on the command line.
export function moduleArgument(argv = process.argv.slice(2)) {
    return argv.find(arg => arg.startsWith("--module="))?.slice("--module=".length);
}

// Runs `vitest run` (vitest.config.mjs) in a child process, limited to one
// describe() block when moduleName is given. Returns true when every test passed
// (and, with moduleName, at least one test ran).
export function runVitest(root, { moduleName, extraArgs = [] } = {}) {
    const args = [vitestBin, "run", ...extraArgs];
    let reportFile = null;
    if (moduleName) {
        // Vitest matches -t against "<describe> <test>", so anchor on the describe name.
        const escaped = moduleName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        args.push("-t", "^" + escaped + " ");
        // A name that matches nothing only skips tests, which Vitest counts as a
        // pass; the JSON report tells whether anything actually ran.
        reportFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "osd-vitest-")), "report.json");
        if (!extraArgs.some(arg => arg.startsWith("--reporter"))) {
            args.push("--reporter=default");
        }
        args.push("--reporter=json", "--outputFile.json=" + reportFile);
    }
    const result = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
    if (reportFile) {
        const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
        fs.rmSync(path.dirname(reportFile), { recursive: true, force: true });
        if (report.numPassedTests + report.numFailedTests === 0) {
            console.error('\nno tests matched --module="' + moduleName + '"');
            return false;
        }
    }
    return result.status === 0;
}
