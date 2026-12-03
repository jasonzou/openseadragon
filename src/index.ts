/**
 * Bundle entry for OpenSeadragon.
 *
 * Every module is imported for its side effects: each one attaches its
 * classes to the OpenSeadragon namespace exported by openseadragon.js. The
 * order of the imports is significant, because modules reference earlier
 * ones while they load, and mirrors the concatenation order of earlier
 * builds. A new source file must be added here to be part of the build.
 *
 * Modules still written as plain ES5 scripts (see the legacy-namespace plugin
 * in vite.config.mjs) are imported by their `.js` file name, converted
 * TypeScript modules without an extension.
 */
import $ from "./openseadragon.js";
import "./matrix3";
import "./fullscreen";
import "./wasm/loader";
import "./eventsource.js";
import "./mousetracker.js";
import "./control.js";
import "./controldock.js";
import "./placement";
import "./viewer.js";
import "./navigator.js";
import "./strings";
import "./point";
import "./tilesource.js";
import "./dzitilesource.js";
import "./iiiftilesource.js";
import "./iiptilesource.js";
import "./iristilesource.js";
import "./osmtilesource.js";
import "./tmstilesource.js";
import "./zoomifytilesource.js";
import "./legacytilesource.js";
import "./imagetilesource.js";
import "./tilesourcecollection.js";
import "./priorityqueue";
import "./datatypeconverter.js";
import "./button.js";
import "./buttongroup.js";
import "./rectangle";
import "./referencestrip.js";
import "./displayrectangle";
import "./spring";
import "./imageloader.js";
import "./tile.js";
import "./overlay.js";
import "./drawerbase.js";
import "./htmldrawer.js";
import "./canvasdrawer.js";
import "./webgldrawer.js";
import "./viewport.js";
import "./tiledimage.js";
import "./tilecache.js";
import "./world.js";

// The namespace is the module's only export: the UMD wrapper Vite generates
// exposes it as the `OpenSeadragon` global, CommonJS and AMD export.
export default $;
