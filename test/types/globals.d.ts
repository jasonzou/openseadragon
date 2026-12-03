// Globals the test helpers install on window (see test/vitest/setup.ts), typed
// from the helper modules that define them. jQuery ($) comes from @types/jquery,
// OpenSeadragon from types/index.d.ts (UMD global, tsconfig.test.json).
import type { MockSeadragon as MockSeadragonType } from "../helpers/mocks";
import type { TouchUtil as TouchUtilType } from "../helpers/touch";
import type { Util as UtilType, testConsole as TestConsoleType, testLog as TestLogType } from "../helpers/test";
import type { Dom as DomType } from "../helpers/dom";
import type { simulateMouse as SimulateMouseType, simulateMice as SimulateMiceType } from "../helpers/events";

declare global {
    /** Mouse event properties handed to jQuery simulate(). */
    type SimulatedMouseInit = {
        clientX?: number;
        clientY?: number;
        button?: number;
        relatedTarget?: Element;
        [key: string]: unknown;
    };

    var Util: typeof UtilType;
    var testLog: typeof TestLogType;
    var testConsole: typeof TestConsoleType;
    var MockSeadragon: typeof MockSeadragonType;
    var TouchUtil: typeof TouchUtilType;
    var Dom: typeof DomType;
    var simulateMouse: typeof SimulateMouseType;
    var simulateMice: typeof SimulateMiceType;
}
