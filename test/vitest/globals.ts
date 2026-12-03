// The test files and helpers use OpenSeadragon as a global, as the page that
// loads the UMD bundle would.
import OpenSeadragon from "../../src/index";

(window as unknown as { OpenSeadragon: typeof OpenSeadragon }).OpenSeadragon = OpenSeadragon;
