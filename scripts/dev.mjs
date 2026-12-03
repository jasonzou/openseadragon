import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { startServer } from "./serve.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const configFile = path.join(root, "vite.config.mjs");

// Rebuilds the bundles whenever sources change and serves the repository at
// http://localhost:8001, e.g. for the demo pages under /test/demo/. (The test
// suite runs through Vitest instead: `npm run test:watch`, which also needs
// port 8001, so stop this server first.)
const server = await startServer(root, 8001);
console.log("Serving http://localhost:8001/test/demo/basic.html (and the other demos under /test/demo/)");

const watcher = await build({ root, configFile, build: { watch: {} } });
watcher.on("event", event => {
    if (event.code === "ERROR") {
        console.error(String(event.result || event.error || event));
    }
});

for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
        watcher.close().then(() => server.close(() => process.exit(0)));
    });
}
