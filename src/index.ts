/**
 * Bundle entry for OpenSeadragon.
 *
 * Every module is imported for its side effects: each one attaches its
 * classes to the OpenSeadragon namespace exported by openseadragon.ts. The
 * order of the imports is significant, because modules reference earlier
 * ones while they load, and mirrors the concatenation order of earlier
 * builds. A new source file must be added here to be part of the build.
 *
 * Modules still written as plain ES5 scripts (see the legacy-namespace plugin
 * in vite.config.mjs) are imported by their `.js` file name, converted
 * TypeScript modules without an extension.
 */
import $ from "./openseadragon";
import "./matrix3";
import "./fullscreen";
import "./wasm/loader";
import "./eventsource";
import "./mousetracker";
import "./control";
import "./controldock";
import "./placement";
import "./viewer";
import "./navigator";
import "./strings";
import "./point";
import "./tilesource";
import "./dzitilesource";
import "./iiiftilesource";
import "./iiptilesource";
import "./iristilesource";
import "./osmtilesource";
import "./tmstilesource";
import "./zoomifytilesource";
import "./legacytilesource";
import "./imagetilesource";
import "./tilesourcecollection";
import "./priorityqueue";
import "./datatypeconverter";
import "./imageops";
import "./wasm/codecs";
import "./button";
import "./buttongroup";
import "./rectangle";
import "./referencestrip";
import "./displayrectangle";
import "./spring";
import "./imageloader";
import "./tile";
import "./overlay";
import "./drawerbase";
import "./htmldrawer";
import "./canvasdrawer";
import "./webgldrawer";
import "./viewport";
import "./tiledimage";
import "./tilecache";
import "./world";

// The namespace is the module's only export: the UMD wrapper Vite generates
// exposes it as the `OpenSeadragon` global, CommonJS and AMD export.
export default $;
