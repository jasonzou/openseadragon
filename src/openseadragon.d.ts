/**
 * Type bridge for openseadragon.js, the not yet migrated core module.
 *
 * Its runtime namespace is still plain ES5; the type of that namespace is the
 * hand-written declaration in types/index.d.ts, which TypeScript modules in
 * src/ consume through this default export. Delete this file once
 * openseadragon.js is converted to TypeScript.
 */
import OpenSeadragon from "../types/index";

export default OpenSeadragon;
