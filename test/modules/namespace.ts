import { afterEach, describe, expect, test, vi } from "vitest";
import { detectBrowser, selectAnimationFrames, selectConsole, type BrowserInfo } from "../../src/util/browser";
import { getUrlParameter, parseUrlParameters } from "../../src/util/net";
import { SyncPromise, selectPromise } from "../../src/util/promise";

// Tests of the namespace utilities (src/openseadragon.ts and src/util/*),
// first written against the JavaScript before its conversion (T8.1). The
// detection functions that take their environment (browser, animation
// frames, Promise, console) are driven with stubs at the end.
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
        expect(OpenSeadragon.isWindow(window), "the window").toBe(true);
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

    describe("browser detection", function() {
        const B = OpenSeadragon.BROWSERS;
        const detect = (env: Partial<Parameters<typeof detectBrowser>[1]>): BrowserInfo => {
            const browser: BrowserInfo = { vendor: B.UNKNOWN, version: 0, alpha: true };
            detectBrowser(browser, { appName: "Netscape", appVersion: "5.0", userAgent: "", addEventListener: () => {}, ...env });
            return browser;
        };

        test("vendors and versions", function() {
            const cases: Array<[string, Partial<Parameters<typeof detectBrowser>[1]>, number, number]> = [
                ["Chrome", { userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" }, B.CHROME, 120],
                ["Safari", { userAgent: "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15" }, B.SAFARI, 17.1],
                ["Firefox", { userAgent: "Mozilla/5.0 (X11; rv:115.0) Gecko/20100101 Firefox/115.0" }, B.FIREFOX, 115],
                ["legacy Edge", { userAgent: "Mozilla/5.0 Chrome/70.0 Safari/537.36 Edge/18.17763" }, B.EDGE, 18.17763],
                ["Chromium Edge", { userAgent: "Mozilla/5.0 Chrome/120.0 Safari/537.36 Edg/120.0.2210" }, B.CHROMEEDGE, 120],
                ["IE 11", { userAgent: "Mozilla/5.0 (Windows NT 10.0; Trident/7.0; rv:11.0) like Gecko" }, B.IE, 11],
                ["IE 9", { appName: "Microsoft Internet Explorer", userAgent: "Mozilla/5.0 (compatible; MSIE 9.0; Windows NT 6.1)", attachEvent: () => {}, ActiveXObject: function() {} }, B.IE, 9],
                ["Opera", { appName: "Opera", appVersion: "9.80 (Windows NT 6.1)" }, B.OPERA, 9.8],
                ["an unknown agent", { userAgent: "curl/8.0" }, B.UNKNOWN, 0],
                ["Netscape without addEventListener", { userAgent: "Firefox/3.0", addEventListener: undefined }, B.UNKNOWN, 0],
                ["MSIE without ActiveXObject", { appName: "Microsoft Internet Explorer", userAgent: "MSIE 9.0;", attachEvent: () => {} }, B.UNKNOWN, 0],
            ];
            const error = vi.spyOn(OpenSeadragon.console, "error").mockImplementation(() => { /* expected for IE */ });
            for (const [name, env, vendor, version] of cases) {
                const browser = detect(env);
                expect.soft(browser.vendor, name + ": vendor").toBe(vendor);
                expect.soft(browser.version, name + ": version").toBe(version);
                expect.soft(browser.opacity, name + ": opacity").toBe(true);
            }
            expect(error, "IE is reported as unsupported, twice").toHaveBeenCalledTimes(2);
        });

        test("alpha", function() {
            expect(detect({ userAgent: "Chrome/1.0 Safari/1.5" }).alpha, "Chrome 1 has no alpha").toBe(false);
            expect(detect({ userAgent: "Chrome/120.0 Safari/537.36" }).alpha, "later Chrome").toBe(true);
            expect(detect({ userAgent: "Firefox/1.0" }).alpha, "another vendor").toBe(true);
        });
    });

    test("URL parameters", function() {
        const error = vi.spyOn(OpenSeadragon.console, "error").mockImplementation(() => { /* expected */ });
        parseUrlParameters("?osdA=1&osdB=two%20words&osdFlag&=nokey&osdBad=%E0%A4%A&osdC=x=y");
        expect(getUrlParameter("osdA"), "a value").toBe("1");
        expect(OpenSeadragon.getUrlParameter("osdA"), "through the namespace").toBe("1");
        expect(getUrlParameter("osdB"), "decoded").toBe("two words");
        expect(getUrlParameter("osdFlag"), "no '='").toBe(null);
        expect(getUrlParameter("osdC"), "up to the first '='").toBe("x=y");
        expect(getUrlParameter("osdBad"), "a value that does not decode").toBe(null);
        expect(error, "the malformed parameter is logged").toHaveBeenCalledWith(
            "Ignoring malformed URL parameter: %s=%s", "osdBad", "%E0%A4%A");
    });

    test("console", function() {
        const own = { log() {}, debug() {}, info() {}, warn() {}, error() {}, assert() {} };
        expect(selectConsole({ console: own }), "the window's").toBe(own);
        const fallback = selectConsole({});
        for (const method of ["log", "debug", "info", "warn", "error", "assert"] as const) {
            expect(() => (fallback[method] as (...args: unknown[]) => void)("x"), "a no-op " + method).not.toThrow();
        }
    });

    describe("animation frames", function() {
        test("the window's, called on the window", function() {
            const calls: Array<[unknown, unknown]> = [];
            const w = {
                requestAnimationFrame(this: unknown, callback: FrameRequestCallback) { calls.push([this, callback]); return 7; },
                cancelAnimationFrame(this: unknown, id: number) { calls.push([this, id]); },
            };
            const frames = selectAnimationFrames(w);
            const callback = () => {};
            expect(frames.requestAnimationFrame(callback)).toBe(7);
            frames.cancelAnimationFrame(7);
            expect(calls).toEqual([[w, callback], [w, 7]]);
        });

        test("a vendor-prefixed pair", function() {
            const w = { webkitRequestAnimationFrame: () => 3, webkitCancelAnimationFrame: () => {} };
            expect(selectAnimationFrames(w).requestAnimationFrame(() => {})).toBe(3);
        });

        test("the timer-based stand-in", function() {
            vi.useFakeTimers();
            const frames = selectAnimationFrames({});
            const seen: string[] = [];
            const first = frames.requestAnimationFrame(() => seen.push("first"));
            const second = frames.requestAnimationFrame(() => seen.push("second"));
            expect(second, "increasing ids").toBe(first + 1);
            frames.cancelAnimationFrame(second);
            frames.cancelAnimationFrame(12345); // unknown: ignored
            vi.advanceTimersByTime(20);
            expect(seen, "the cancelled one does not run").toEqual(["first"]);

            // A request made in a callback runs in the next frame; one
            // cancelled from a callback in the same frame does not run.
            let third = 0;
            frames.requestAnimationFrame(() => {
                seen.push("a");
                frames.requestAnimationFrame(() => seen.push("next frame"));
                frames.cancelAnimationFrame(third);
            });
            third = frames.requestAnimationFrame(() => seen.push("cancelled"));
            vi.advanceTimersByTime(20);
            expect(seen).toEqual(["first", "a"]);
            vi.advanceTimersByTime(20);
            expect(seen).toEqual(["first", "a", "next frame"]);

            // The interval stops once the queue is empty, and starts again.
            vi.advanceTimersByTime(20);
            expect(vi.getTimerCount(), "no interval left").toBe(0);
            frames.requestAnimationFrame(() => seen.push("again"));
            vi.advanceTimersByTime(20);
            expect(seen[seen.length - 1]).toBe("again");
        });
    });

    describe("Promise", function() {
        test("selection", function() {
            expect(selectPromise({ Promise: window.Promise }, true), "the window's").toBe(window.Promise);
            expect(selectPromise({ Promise: window.Promise }, false), "async turned off").toBe(SyncPromise);
            expect(selectPromise({}, true), "no Promise").toBe(SyncPromise);
            expect(OpenSeadragon.Promise, "the namespace's").toBe(window.Promise);
        });

        // SyncPromise recognizes nested promises through the namespace's Promise.
        const withSyncPromise = (body: () => void) => {
            const native = OpenSeadragon.Promise;
            ns.Promise = SyncPromise;
            try {
                body();
            } finally {
                ns.Promise = native;
            }
        };

        test("the synchronous stand-in: then and catch", function() {
            withSyncPromise(() => {
                const seen: unknown[] = [];
                SyncPromise.resolve(1)
                    .then(value => { seen.push(value); return (value as number) + 1; })
                    .then(value => { seen.push(value); throw new Error("boom"); })
                    .then(() => seen.push("skipped"))
                    .catch(error => { seen.push((error as Error).message); return "recovered"; })
                    .catch(() => seen.push("skipped"))
                    .then(value => seen.push(value));
                expect(seen, "runs at once, in order").toEqual([1, 2, "boom", "recovered"]);

                const nested: unknown[] = [];
                SyncPromise.resolve(SyncPromise.resolve(SyncPromise.resolve("deep"))).then(value => nested.push(value));
                SyncPromise.resolve(1).then(() => SyncPromise.reject("inner")).catch(error => nested.push("caught " + error));
                new SyncPromise(() => { throw "in the executor"; }).catch(error => nested.push(error));
                expect(nested, "nested promises are unwrapped, rejections kept").toEqual(["deep", "caught inner", "in the executor"]);
            });
        });

        test("the synchronous stand-in: finally", function() {
            withSyncPromise(() => {
                const seen: unknown[] = [];
                SyncPromise.resolve("kept").finally(() => "ignored").then(value => seen.push(value));
                SyncPromise.reject("still rejected").finally(() => {}).catch(error => seen.push(error));
                SyncPromise.resolve("x").finally(() => { throw "from finally"; }).catch(error => seen.push(error));
                SyncPromise.resolve("x").finally(() => SyncPromise.reject("rejected in finally")).catch(error => seen.push(error));
                SyncPromise.resolve("x").finally(() => SyncPromise.resolve("fulfilled in finally")).then(value => seen.push(value));
                expect(seen).toEqual(["kept", "still rejected", "from finally", "rejected in finally", "x"]);
            });
        });

        test("the synchronous stand-in: all, race and _value", function() {
            withSyncPromise(() => {
                const seen: unknown[] = [];
                SyncPromise.all([() => 1, () => 2]).then(values => seen.push(values));
                SyncPromise.race([() => "first", () => "second"]).then(value => seen.push(value));
                SyncPromise.race([]).then(value => seen.push(value));
                expect(seen).toEqual([[1, 2], "first", undefined]);

                const promise = SyncPromise.resolve(1);
                promise._value = SyncPromise.resolve(5);
                expect(promise._value, "the setter unwraps").toBe(5);
                const rejected = SyncPromise.reject("no");
                rejected._value = "still";
                expect([rejected._value, rejected._error], "the setter keeps the state").toEqual(["still", true]);
            });
        });
    });
});
