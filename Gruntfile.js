/* global module */

/*
 * Release tooling only: building, testing and serving are done by Vite and the
 * scripts in scripts/ (see the npm scripts in package.json). `grunt package`
 * creates the distribution archives and `grunt publish` copies the build into
 * the sibling site-build checkout.
 */
module.exports = function(grunt) {
    /* eslint-disable no-undef */

    const path = require("path");

    // ----------
    grunt.loadNpmTasks("grunt-contrib-compress");
    grunt.loadNpmTasks("grunt-contrib-clean");

    // ----------
    const packageJson = grunt.file.readJSON("package.json"),
        packageDirName = "openseadragon-bin-" + packageJson.version,
        packageDir = "build/" + packageDirName + "/",
        releaseRoot = "../site-build/built-openseadragon/";

    // ----------
    // Project configuration.
    grunt.initConfig({
        pkg: packageJson,
        clean: {
            package: [packageDir],
            release: {
                src: [releaseRoot],
                options: {
                    force: true
                }
            }
        },
        compress: {
            zip: {
                options: {
                    archive: "build/releases/" + packageDirName + ".zip",
                    level: 9
                },
                files: [
                    { expand: true, cwd: "build/", src: [ packageDirName + "/**" ] }
                ]
            },
            tar: {
                options: {
                    archive: "build/releases/" + packageDirName + ".tar.gz",
                    level: 9
                },
                files: [
                    { expand: true, cwd: "build/", src: [ packageDirName + "/**" ] }
                ]
            }
        }
    });

    // ----------
    // Build task.
    // Does the same as `npm run build`: the Vite build followed by the type
    // declarations bundle. Node is spawned directly so that it also works on
    // Windows without going through npm.
    function runNode(args, done) {
        grunt.util.spawn({ cmd: process.execPath, args, opts: { stdio: "inherit" } }, function(error, result, code) {
            done(error || (code ? new Error(args.join(" ") + " exited with code " + code) : null));
        });
    }

    grunt.registerTask("build", "Builds the bundles and type declarations with Vite", function() {
        const done = this.async();
        const vite = path.join(path.dirname(require.resolve("vite/package.json")), "bin", "vite.js");
        runNode([vite, "build"], error => {
            if (error) {
                return grunt.fail.fatal(error);
            }
            runNode([path.resolve("scripts/build-types.mjs")], error => {
                if (error) {
                    return grunt.fail.fatal(error);
                }
                done();
            });
        });
    });

    // ----------
    // Copy:package task.
    // Creates a directory tree to be compressed into a package.
    grunt.registerTask("copy:package", function() {
        grunt.file.recurse("build/openseadragon", function(abspath, rootdir, subdir, filename) {
            const dest = packageDir +
                (subdir ? subdir + "/" : '/') +
                filename;
            grunt.file.copy(abspath, dest);
        });
        grunt.file.copy("changelog.txt", packageDir + "changelog.txt");
        grunt.file.copy("LICENSE.txt", packageDir + "LICENSE.txt");
    });

    // ----------
    // Copy:release task.
    // Copies the contents of the build folder into the release folder.
    grunt.registerTask("copy:release", function() {
        grunt.file.recurse("build", function(abspath, rootdir, subdir, filename) {
            if (subdir === 'releases') {
                return;
            }

            const dest = releaseRoot +
                (subdir ? subdir + "/" : '/') +
                filename;

            grunt.file.copy(abspath, dest);
        });
    });

    // ----------
    // Bower task.
    // Generates the Bower file for site-build.
    grunt.registerTask("bower", function() {
        const path = "../site-build/bower.json";
        const data = grunt.file.readJSON(path);
        data.version = packageJson.version;
        grunt.file.write(path, JSON.stringify(data, null, 2) + "\n");
    });

    // ----------
    // Package task.
    // Builds and creates the .zip and .tar.gz files.
    grunt.registerTask("package", ["build", "copy:package", "compress", "clean:package"]);

    // ----------
    // Publish task.
    // Cleans the built files out of the release folder and copies newly built ones over.
    grunt.registerTask("publish", ["package", "clean:release", "copy:release", "bower"]);

    // ----------
    // Default task.
    grunt.registerTask("default", ["package"]);
};
