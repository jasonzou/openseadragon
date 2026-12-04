import { afterEach, describe, expect, test, vi } from "vitest";

// Tests of the namespace utilities in src/openseadragon.js, written before
// its conversion to TypeScript (T8.1).
//
// Several utilities replace themselves on their first call with the
// implementation the browser supports (`$.now = Date.now`, ...). Each test
// file runs in a page of its own, so the lazy versions are still in place
// when this module loads: they are kept here so every branch can be driven,
// and each test puts the namespace member back afterwards.

// The namespace as a plain record, to swap members and reach the ones the
// published declarations leave out (isEmptyObject, trace, createFromDZI).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ns = OpenSeadragon as unknown as Record<string, any>;

const lazy = {
    now: ns.now,
    indexOf: ns.indexOf,
    getMousePosition: ns.getMousePosition,
    getWindowSize: ns.getWindowSize,
    getCssPropertyWithVendorPrefix: ns.getCssPropertyWithVendorPrefix,
    trace: ns.trace,
};

describe("Namespace", function() {

    afterEach(function() {
        for (const name of Object.keys(lazy) as Array<keyof typeof lazy>) {
            ns[name] = lazy[name];
        }
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    test("isEmptyObject", function() {
        expect(ns.isEmptyObject({}), "no keys").toBe(true);
        expect(ns.isEmptyObject({ a: 1 }), "an own key").toBe(false);
        expect(ns.isEmptyObject(Object.create({ inherited: 1 })), "an inherited enumerable key counts").toBe(false);
    });

    test("type helpers", function() {
        expect(OpenSeadragon.isFunction(function() { /* empty */ }), "a function").toBe(true);
        expect(OpenSeadragon.isFunction(async function() { /* empty */ }), "an async function").toBe(true);
        expect(OpenSeadragon.isFunction({}), "an object").toBe(false);
        expect(OpenSeadragon.isArray([]), "an array").toBe(true);
        // @ts-expect-error -- types/index.d.ts: isWindow is not declared
        expect(OpenSeadragon.isWindow(window), "the window").toBe(true);
        // @ts-expect-error -- types/index.d.ts: isWindow is not declared
        expect(OpenSeadragon.isWindow({}), "an object").toBe(false);
        expect(OpenSeadragon.type(null), "null").toBe("null");
        expect(OpenSeadragon.type(undefined), "undefined").toBe("undefined");
        expect(OpenSeadragon.type(new Date()), "a date").toBe("date");
        expect(OpenSeadragon.type(/x/), "a regexp").toBe("regexp");
        expect(OpenSeadragon.type(document.createElement("canvas")), "a canvas").toBe("canvas");
        expect(OpenSeadragon.type(Symbol("s")), "an unknown class").toBe("object");
        expect(OpenSeadragon.isPlainObject({}), "a literal").toBe(true);
        expect(OpenSeadragon.isPlainObject(new OpenSeadragon.Point(1, 2)), "a class instance").toBe(false);
        expect(OpenSeadragon.isPlainObject(document.body), "a DOM node").toBe(false);
        expect(OpenSeadragon.isPlainObject(window), "the window").toBe(false);
    });

    test("capitalizeFirstLetter", function() {
        expect(OpenSeadragon.capitalizeFirstLetter("transform")).toBe("Transform");
        expect(OpenSeadragon.capitalizeFirstLetter(""), "an empty string").toBe("");
    });

    test("getCssPropertyWithVendorPrefix", function() {
        const first = ns.getCssPropertyWithVendorPrefix("transform");
        expect(first, "an unprefixed property").toBe("transform");
        expect(ns.getCssPropertyWithVendorPrefix, "replaced by the memoizing version").not.toBe(lazy.getCssPropertyWithVendorPrefix);

        // Chromium only knows this one with a prefix.
        expect(ns.getCssPropertyWithVendorPrefix("textStroke"), "a prefixed property").toMatch(/^[Ww]ebkitTextStroke$/);
        expect(ns.getCssPropertyWithVendorPrefix("notARealProperty"), "an unknown property").toBe(null);
        expect(ns.getCssPropertyWithVendorPrefix("notARealProperty"), "a memoized unknown property").toBe(null);
        expect(ns.getCssPropertyWithVendorPrefix("transform"), "a memoized property").toBe("transform");
    });

    test("positiveModulo", function() {
        expect(OpenSeadragon.positiveModulo(7, 5)).toBe(2);
        expect(OpenSeadragon.positiveModulo(-7, 5)).toBe(3);
        expect(OpenSeadragon.positiveModulo(0, 5)).toBe(0);
    });

    test("pointInElement", function() {
        const element = document.createElement("div");
        element.style.cssText = "position: absolute; left: 10px; top: 20px; width: 30px; height: 40px;";
        document.getElementById("test-fixture").appendChild(element);
        const offset = OpenSeadragon.getElementOffset(element);
        const P = OpenSeadragon.Point;

        expect(OpenSeadragon.pointInElement(element, new P(offset.x, offset.y)), "the top left corner").toBe(true);
        expect(OpenSeadragon.pointInElement(element, new P(offset.x + 29, offset.y + 39)), "inside the bottom right corner").toBe(true);
        expect(OpenSeadragon.pointInElement(element, new P(offset.x + 30, offset.y)), "the right edge is outside").toBe(false);
        expect(OpenSeadragon.pointInElement(element, new P(offset.x, offset.y + 40)), "the bottom edge is outside").toBe(false);
        expect(OpenSeadragon.pointInElement(element, new P(offset.x - 1, offset.y)), "left of it").toBe(false);
        expect(OpenSeadragon.pointInElement(element, new P(offset.x, offset.y - 1)), "above it").toBe(false);
    });

    test("getMousePosition: pageX", function() {
        const position = ns.getMousePosition({ pageX: 5, pageY: 6 });
        expect([position.x, position.y]).toEqual([5, 6]);
        expect(ns.getMousePosition, "replaced by the pageX version").not.toBe(lazy.getMousePosition);
        const next = ns.getMousePosition({ pageX: 7, pageY: 8 });
        expect([next.x, next.y], "the replacement").toEqual([7, 8]);
    });

    test("getMousePosition: clientX", function() {
        const scrollX = document.body.scrollLeft + document.documentElement.scrollLeft;
        const scrollY = document.body.scrollTop + document.documentElement.scrollTop;
        const position = ns.getMousePosition({ clientX: 5, clientY: 6 });
        expect([position.x, position.y], "client position plus the scroll").toEqual([5 + scrollX, 6 + scrollY]);
        expect(ns.getMousePosition, "replaced by the clientX version").not.toBe(lazy.getMousePosition);
    });

    test("getMousePosition: no position", function() {
        expect(() => ns.getMousePosition({})).toThrow("Unknown event mouse position, no known technique.");
        expect(ns.getMousePosition, "not replaced").toBe(lazy.getMousePosition);
    });

    test("getWindowSize", function() {
        const size = ns.getWindowSize();
        expect([size.x, size.y]).toEqual([window.innerWidth, window.innerHeight]);
        expect(ns.getWindowSize, "replaced by the innerWidth version").not.toBe(lazy.getWindowSize);
        expect(ns.getWindowSize().x, "the replacement").toBe(window.innerWidth);
    });

    test("now", function() {
        const before = Date.now();
        const now = ns.now();
        expect(now).toBeGreaterThanOrEqual(before);
        expect(ns.now, "replaced by Date.now").toBe(Date.now);
    });

    test("now without Date.now", function() {
        const dateNow = Date.now;
        let now: number;
        try {
            (Date as { now?: () => number }).now = undefined;
            now = ns.now();
        } finally {
            Date.now = dateNow;
        }
        expect(typeof now, "a number from new Date().getTime()").toBe("number");
        expect(ns.now, "replaced by a fallback").not.toBe(Date.now);
        expect(Math.abs(ns.now() - Date.now()), "the fallback").toBeLessThan(1000);
    });

    test("indexOf", function() {
        const array = ["a", "b", "a"];
        expect(ns.indexOf(array, "a"), "found").toBe(0);
        expect(ns.indexOf, "replaced by the native version").not.toBe(lazy.indexOf);
        expect(ns.indexOf(array, "a", 1), "from an index").toBe(2);
        expect(ns.indexOf(array, "c"), "missing").toBe(-1);
    });

    test("indexOf without Array.prototype.indexOf", function() {
        const native = Array.prototype.indexOf;
        let first: number;
        try {
            (Array.prototype as { indexOf?: unknown }).indexOf = undefined;
            first = ns.indexOf(["a", "b", "a"], "b");
        } finally {
            // eslint-disable-next-line no-extend-native
            Array.prototype.indexOf = native;
        }
        expect(first, "found by the fallback").toBe(1);
        const fallback = ns.indexOf;
        expect(fallback, "replaced by the fallback").not.toBe(lazy.indexOf);
        const array = ["a", "b", "a"];
        expect(fallback(array, "a"), "found").toBe(0);
        expect(fallback(array, "a", 1), "from an index").toBe(2);
        expect(fallback(array, "a", -1), "a negative index counts from the end").toBe(2);
        expect(fallback(array, "c"), "missing").toBe(-1);
        expect(fallback([], "a"), "an empty array").toBe(-1);
        expect(fallback(array, "a", 3), "an index past the end").toBe(-1);
        expect(() => fallback(null, "a"), "no array").toThrow(TypeError);
    });

    test("trace", function() {
        vi.useFakeTimers();
        const log = vi.spyOn(console, "log").mockImplementation(() => { /* silent */ });

        ns.trace("first");
        expect(ns.trace, "replaced after the first call").not.toBe(lazy.trace);
        ns.trace("second", true);

        const record = {
            __invStamp: 3,
            _tiles: [{
                loaded: true,
                loading: false,
                _caches: { a: 1, b: 2 },
                toString: () => "tile-1",
            }],
        };
        ns.trace(record);
        const tile = Object.create(OpenSeadragon.Tile.prototype);
        // originalCacheKey is a guarded accessor on Tile.prototype
        Object.defineProperty(tile, "originalCacheKey", { value: "key" });
        tile.getCache = (key: string) => key === "key" ? record : null;
        ns.trace(tile, true);

        expect(log, "nothing is logged before the interval").not.toHaveBeenCalled();
        vi.advanceTimersByTime(2000);
        expect(log).toHaveBeenCalledTimes(1);
        const lines = (log.mock.calls[0][0] as string).split("\n");
        expect(lines[0]).toBe("first");
        expect(lines[1]).toBe("second");
        expect(lines.length, "stack traces were added").toBeGreaterThan(4);
        const recordLines = lines.filter(line => line.startsWith("Cache "));
        expect(recordLines, "a cache record and a tile").toEqual([
            "Cache tile-1 loaded true loading false cacheCount 2 - CACHE 3",
            "Cache tile-1 loaded true loading false cacheCount 2 - CACHE 3",
        ]);

        vi.advanceTimersByTime(2000);
        expect(log, "an empty log is not printed").toHaveBeenCalledTimes(1);
    });

    test("setElementOpacity", function() {
        const browser = OpenSeadragon.Browser as OpenSeadragon.Browser & { opacity?: boolean };
        const { alpha, opacity } = browser;
        const element = { style: {} as Record<string, unknown> };
        const set = (value: number, usesAlpha?: boolean) =>
            OpenSeadragon.setElementOpacity(element as unknown as Element, value, usesAlpha);
        try {
            set(0.5);
            expect(element.style.opacity, "below 1").toBe(0.5);
            set(1);
            expect(element.style.opacity, "1 clears it").toBe("");

            browser.alpha = false;
            set(0.4, true);
            expect(element.style.opacity, "rounded without alpha support").toBe(0);
            set(0.4, false);
            expect(element.style.opacity, "not rounded when the element doesn't use alpha").toBe(0.4);

            browser.alpha = true;
            browser.opacity = false;
            set(0.5);
            expect(element.style.filter, "the IE filter").toBe("alpha(opacity=50)");
            set(1);
            expect(element.style.filter, "1 clears the filter").toBe("");
        } finally {
            browser.alpha = alpha;
            browser.opacity = opacity;
        }
    });

    test("setElementTouchAction", function() {
        const standard = { style: { touchAction: "" } };
        OpenSeadragon.setElementTouchAction(standard as unknown as Element, "pan-x");
        expect(standard.style.touchAction).toBe("pan-x");

        const ms = { style: { msTouchAction: "" } as Record<string, string> };
        OpenSeadragon.setElementTouchAction(ms as unknown as Element, "none");
        expect(ms.style.msTouchAction, "the IE property").toBe("none");

        const neither = { style: {} as Record<string, string> };
        OpenSeadragon.setElementTouchAction(neither as unknown as Element, "none");
        expect(neither.style, "nothing is set").toEqual({});
    });

    test("normalizeEventListenerOptions", function() {
        const supported = OpenSeadragon.supportsEventListenerOptions;
        const normalize = OpenSeadragon.normalizeEventListenerOptions;
        try {
            ns.supportsEventListenerOptions = true;
            expect(normalize(true), "a boolean").toEqual({ capture: true });
            expect(normalize({ passive: true }), "an object is kept").toEqual({ passive: true });
            // @ts-expect-error -- types/index.d.ts: the options are optional
            expect(normalize(), "nothing").toEqual({ capture: false });

            ns.supportsEventListenerOptions = false;
            expect(normalize(true), "a boolean without options support").toBe(true);
            expect(normalize({ capture: true, passive: true }), "an object's capture").toBe(true);
            expect(normalize({ passive: true }), "an object without capture").toBe(false);
            // @ts-expect-error -- types/index.d.ts: the options are optional
            expect(normalize(), "nothing without options support").toBe(false);
        } finally {
            ns.supportsEventListenerOptions = supported;
        }
    });

    test("getUrlParameter", function() {
        expect(OpenSeadragon.getUrlParameter("osd-test-no-such-parameter"), "a missing parameter").toBe(null);
    });

    test("createFromDZI", function() {
        expect(() => ns.createFromDZI()).toThrow("OpenSeadragon.createFromDZI is deprecated, use Viewer.open.");
    });

    test("image formats", function() {
        expect(OpenSeadragon.imageFormatSupported("png"), "png").toBe(true);
        expect(OpenSeadragon.imageFormatSupported("PNG"), "case-insensitive").toBe(true);
        expect(OpenSeadragon.imageFormatSupported("bmp"), "bmp").toBe(false);
        expect(OpenSeadragon.imageFormatSupported(), "no extension").toBe(false);
        expect(OpenSeadragon.imageFormatSupported("xyz"), "an unknown extension").toBe(false);
        try {
            OpenSeadragon.setImageFormatsSupported({ bmp: true, xyz: true } as unknown as Parameters<typeof OpenSeadragon.setImageFormatsSupported>[0]);
            expect(OpenSeadragon.imageFormatSupported("bmp"), "bmp enabled").toBe(true);
            expect(OpenSeadragon.imageFormatSupported("xyz"), "a new extension").toBe(true);
            expect(OpenSeadragon.imageFormatSupported("png"), "others are kept").toBe(true);
        } finally {
            OpenSeadragon.setImageFormatsSupported({ bmp: false, xyz: false } as unknown as Parameters<typeof OpenSeadragon.setImageFormatsSupported>[0]);
        }
    });

    test("parseXml and parseJSON", function() {
        const xml = OpenSeadragon.parseXml("<a><b c=\"1\"/></a>");
        expect(xml.documentElement.nodeName).toBe("a");
        expect(xml.getElementsByTagName("b")[0].getAttribute("c")).toBe("1");
        expect(OpenSeadragon.parseJSON("{\"a\":[1,2]}")).toEqual({ a: [1, 2] });
    });

    test("version", function() {
        const version = OpenSeadragon.version;
        expect(version.versionStr, "the template was filled in").toBe(version.major + "." + version.minor + "." + version.revision);
    });

    test("the namespace is callable", function() {
        const element = document.createElement("div");
        element.id = "namespace-callable";
        document.getElementById("test-fixture").appendChild(element);
        // eslint-disable-next-line new-cap
        const viewer = OpenSeadragon({ id: "namespace-callable" });
        try {
            expect(viewer, "a Viewer").toBeInstanceOf(OpenSeadragon.Viewer);
            expect(OpenSeadragon.getViewer(element), "registered for its element").toBe(viewer);
        } finally {
            viewer.destroy();
        }
    });

    test("console and Browser", function() {
        // test/helpers replace $.console with a recording one, so only its shape is checked
        for (const method of ["log", "debug", "info", "warn", "error", "assert"]) {
            expect(typeof (OpenSeadragon.console as unknown as Record<string, unknown>)[method], "console." + method).toBe("function");
        }
        expect(OpenSeadragon.Browser.vendor, "Chromium").toBe(OpenSeadragon.BROWSERS.CHROME);
        expect(OpenSeadragon.Browser.version, "a version number").toBeGreaterThan(2);
        expect(OpenSeadragon.Browser.alpha, "alpha support").toBe(true);
    });
});
