import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const CONTENT_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".dzi": "application/xml; charset=utf-8",
    ".eot": "application/vnd.ms-fontobject",
    ".gif": "image/gif",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".wasm": "application/wasm",
    ".ttf": "font/ttf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".xml": "application/xml; charset=utf-8"
};

// Minimal static file server for the repository root, the way grunt-connect
// used to serve it: the test and demo pages load the built bundle and their
// fixtures through plain script tags, so no module transforming is needed.
export function startServer(root, port = 8001) {
    const rootDir = path.resolve(root);
    const server = http.createServer((request, response) => {
        let pathname;
        try {
            pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
        } catch (error) {
            response.writeHead(400).end("Bad request");
            return;
        }
        const filePath = path.resolve(rootDir, "." + pathname);
        if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
            response.writeHead(403).end("Forbidden");
            return;
        }
        function send(file) {
            fs.stat(file, (error, stats) => {
                if (!error && stats.isDirectory()) {
                    send(path.join(file, "index.html"));
                    return;
                }
                const headers = {
                    "Content-Type": CONTENT_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
                    "Cache-Control": "no-store"
                };
                if (error) {
                    response.writeHead(404, headers).end("Not found");
                    return;
                }
                if (request.method === "HEAD") {
                    response.writeHead(200, headers).end();
                    return;
                }
                response.writeHead(200, headers);
                const stream = fs.createReadStream(file);
                stream.on("error", () => {
                    response.destroy();
                });
                stream.pipe(response);
            });
        }
        send(filePath);
    });
    return new Promise((resolve, reject) => {
        server.once("error", error => reject(error.code === "EADDRINUSE" ?
            new Error("port " + port + " is already in use; the fixtures under test/data expect the server on port 8001") :
            error));
        server.listen(port, () => resolve(server));
    });
}

export function serverUrl(server) {
    return "http://localhost:" + server.address().port;
}
