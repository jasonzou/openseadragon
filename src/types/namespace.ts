/*
 * The namespace members that src/openseadragon.ts computes when it loads
 * (browser detection, feature support, the version, the event helpers chosen
 * for the browser). They have no source of their own, so they are declared
 * here; the members check in src/openseadragon.ts holds the values to them.
 */
import type { EventHandler } from "../eventsource";
import type { BROWSERS } from "../util/enums";

export interface Browser {
    vendor: BROWSERS;
    version: number;
    alpha: boolean;
}

/** The detected browser; an instance, not a constructor. */
export declare let Browser: Browser;

export declare const pixelDensityRatio: number;

export declare const supportsAddEventListener: boolean;

export declare const supportsCanvas: boolean;

export declare const supportsEventListenerOptions: boolean;

export declare const supportsRemoveEventListener: boolean;

export declare const version: {
    versionStr: string;
    major: number;
    minor: number;
    revision: number;
};

export declare function addEvent(
    element: EventTarget | string,
    eventName: string,
    handler: (event: Event) => void,
    useCapture?:
        boolean |
        { capture?: boolean; passive?: boolean; once?: boolean },
): void;

export declare function removeEvent(
    element: EventTarget | string,
    eventName: string,
    handler: EventHandler<any>,
    useCapture?: boolean | { capture?: boolean },
): void;
