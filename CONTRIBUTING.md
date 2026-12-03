### Contributing

OpenSeadragon is truly a community project; we welcome your involvement!

When contributing, please attempt to match the code style already in the codebase.
However, we are in the process of changing our code style (see issue [#456](https://github.com/openseadragon/openseadragon/issues/456)), so avoid spaces inside parentheses and square brackets. Note that we use four spaces per indentation stop. For easier setup you can also install [EditorConfig](https://editorconfig.org/) if your IDE is supported. For more thoughts on code style, see [idiomatic.js](https://github.com/rwldrn/idiomatic.js/).

When fixing bugs and adding features, when appropriate please also:

* Update related doc comments (we use [JSDoc 3](https://jsdoc.app/))
* Add/update related unit tests

If you're new to the project, check out our [good first issues](https://github.com/openseadragon/openseadragon/issues?labels=good+first+issue&page=1&state=open) for some places to dip your toe in the water.

If you're new to open source in general, check out [GitHub's open source intro guide](https://guides.github.com/activities/contributing-to-open-source/).

### First Time Setup

The build and test tooling is based on [Node.js](https://nodejs.org/) and [Vite](https://vite.dev/). To get set up:

1. Install Node 22.13+ or 24+, if you haven't already (available at the link above)
1. Clone the openseadragon repository
1. On the command line, go in to the openseadragon folder
1. Run `npm install`

You're set, all development dependencies should have been installed and the project built...
continue reading for build and test instructions.

#### Rust (optional)

OpenSeadragon has optional WebAssembly modules, written in Rust in `rust/`. You don't need Rust to work on anything else: without it, the build prints a warning and skips them, the viewer uses its JavaScript fallbacks, and the tests that need the modules are skipped. To build them, [install rustup](https://rustup.rs/); the toolchain and the `wasm32-unknown-unknown` target that `rust/rust-toolchain.toml` pins are installed on first use. `npm run build:wasm` builds the modules into `build/openseadragon/wasm/`, and `npm run test:rust` runs `cargo fmt --check`, `cargo clippy` and `cargo test` (both are part of `npm test` too).

### Building from Source

The library is bundled by Vite from the sources in `src/` (ES5 JavaScript modules that attach to the global `OpenSeadragon` namespace, plus TypeScript modules that are migrated over one by one; see `src/index.ts` for the full, ordered list). To build, just run (on the command line, in the openseadragon folder):

    npm run build

This produces `build/openseadragon/openseadragon.js` (UMD bundle with source map), `openseadragon.min.js` and `openseadragon.d.ts` (the published type declarations, generated from `types/index.d.ts` and the TypeScript sources).

To have the sources watched and rebuilt every time you change one, and also run a server for you to test in:

    npm run dev

The built files appear in the `build` folder.

To also build tar and zip files for distribution (they will also appear in the `build` folder), use (this one task still uses [Grunt](https://gruntjs.com/); run `npm install -g grunt-cli` once if you don't have it):

    npm run package

Note that the `build` folder is masked with .gitignore; it's just for your local use, and won't be checked in to the repository.

You can also publish the built version to the site-build repository. This assumes you have cloned it next to this repository. The command is:

    grunt publish

... which will delete the existing openseadragon folder, along with the .zip and .tar.gz files, out of the site-build folder and replace them with newly built ones from the source in this repository; you'll then need to commit the changes to site-build.

### Migrating a Module to TypeScript

The sources are being migrated from ES5 JavaScript to TypeScript one module at a time, while keeping the `OpenSeadragon` namespace and the single UMD bundle unchanged. To convert `src/foo.js`:

1. Rename it to `src/foo.ts` (keep the license header) and turn the constructor and its prototype into an exported class that imports the namespace: `import $ from "./openseadragon.js"; export class Foo {...}; $.Foo = Foo;`. Keep the JSDoc comments, they are the API documentation. TypeScript is lowered back to ES5 in the build, so the class stays callable without `new` and its prototype methods stay enumerable, which the remaining ES5 sources rely on when they inherit with `$.Base.apply(this, args)` and `$.extend(Sub.prototype, Base.prototype)`.
1. In `src/index.ts`, import the module without the `.js` extension; the file also documents the module order, which is significant.
1. In `types/index.d.ts`, replace the hand-written `class Foo` declaration with an alias pair to the class (`var Foo: typeof TS$Foo; type Foo = TS$Foo;`) and add the matching `import { Foo as TS$Foo } from "../src/foo";` at the top. The build replaces the alias with the declaration generated from the source.
1. Run `npm test`, which lints, type checks, builds, runs the QUnit suite and checks the type declarations.

TypeScript sources get their types from `src/openseadragon.d.ts`, which points at `types/index.d.ts`; it goes away once `openseadragon.js` itself is converted.

### Bundle Size Analysis

To ensure OpenSeadragon stays lean and fast, we track bundle sizes and enforce limits. To check bundle size:

    npm run bundlesize

This will show you the current bundle sizes and whether they're within the limits configured in `package.json`.

**Automated PR Comments**: When you open a PR, a bot will automatically comment with bundle size comparisons showing how your changes affect the bundle size compared to the base branch.

The bundle size check runs automatically in CI/CD, and PRs will fail if bundle sizes exceed these limits. If your changes cause the bundle to grow significantly, consider:
- Removing unused code
- Optimizing imports
- Refactoring large features

### Testing

Our tests run with [Vitest](https://vitest.dev/) in browser mode, in headless Chromium driven by [Playwright](https://playwright.dev/); both are installed when you run `npm install`, apart from the browser itself, which you install once with:

    npx playwright install chromium

To run them against a fresh build (after linting and type checking) on the command line:

    npm test

To test a specific module only (`navigator` here):

    npm test -- --module="navigator"

> [!TIP]
> The argument is the name of a top-level `describe()` block, e.g. `describe('navigator', ...`
> in `test/modules/navigator.ts`. Drawer-specific modules are named after their drawer, e.g. `Drawer-webgl`.

If you wish to work interactively with the tests or test your changes, build once (`npm run build`) and start Vitest in watch mode:

    npm run test:watch

It re-runs the affected tests whenever a source or test file changes; add `-- --browser.headless=false` to watch them run in a visible browser. Vitest serves the tests on port 8000 (the IIIF fixtures in `test/data` refer to `http://localhost:8000`), so stop `npm run dev` first.

To interactively test out your changes in a page, run `npm run dev` and open `http://localhost:8000/test/demo/basic.html`.


You can also get a report of the tests' code coverage:

    npm run coverage

The report shows up at `coverage/index.html` viewable in a browser.

### Building and Testing Documentation

* Clone https://github.com/openseadragon/site-build to your hard drive in a sibling folder named exactly `site-build` next to this repository, and do an `npm install` in it.
* In this repository, do `grunt publish`; that will build the code and send a copy over to the `site-build` folder.
* In this `site-build` folder, do a `grunt doc`. That will build the JSDocs.
* Run `grunt dev` there. That'll start a server at localhost:9000 so you can see the docs.

### Installing from forked Github repo/branch

This project is now compatible with direct installation of forked Github repos/branches via npm/yarn (possible because of the new [prepare](https://docs.npmjs.com/misc/scripts) command).  This enables quick testing of a bugfix or feature addition via a forked repo.  In order to do this:

1. Remove any currently installed openseadragon package via `npm uninstall openseadragon` or `yarn remove openseadragon`
1. Add the specific forked repo/branch by running `npm install git://github.com/username/openseadragon.git#branch-name` or `yarn add git://github.com/username/openseadragon.git#branch-name`. Make sure to replace username and branch-name with proper targets.

During installation, the package should be correctly built via Vite and can then be used via `import Openseadragon from 'openseadragon'` or `var Openseadragon = require('openseadragon')` statements as if the official package were installed.

### Async Debugging
Some things like data loading and processing is asynchronous. To debug, you can use ``OpenSeadragon.trace(...)``
method, which does not force synchronization and preserves the original behavior as much as possible.
Note that you should not publish calls to this method in production code.
