import { expect } from "vitest";
import { Dom } from "./dom";
import { simulateMouse } from "./events";


// ----------
export const Util = {
    // ----------
    simulateViewerClickWithDrag: function ( args: {
        viewer: { element: HTMLElement };
        widthFactor?: number;
        heightFactor?: number;
        dragCount?: number;
        dragDx?: number;
        dragDy?: number;
    } ) {
        // args = { viewer, widthFactor, heightFactor, dragCount, dragDx, dragDy }

        if ( args.hasOwnProperty( 'dragCount' ) ) {
            args.dragDx = args.dragDx || 1;
            args.dragDy = args.dragDy || 1;
        }
        else {
            args.dragCount = 0;
        }

        if ( args.widthFactor === undefined ) {
            args.widthFactor = 0.5;
        }

        //TODO Redefine to be the middle by default
        if ( args.heightFactor === undefined ) {
            args.heightFactor = 0.5;
        }

        args.widthFactor = Math.min( 1, Math.max( 0, args.widthFactor ) );
        //TODO Fix this.  The max height should be 1/AR
        args.heightFactor = Math.min( 1, Math.max( 0, args.heightFactor ) );

        const canvases = Array.from( args.viewer.element.querySelectorAll<HTMLElement>( '.openseadragon-canvas' ) );
        const canvas = canvases.find( element => !element.closest( '.navigator' ) )!;
        const canvasOffset = Dom.offset( canvas );
        const canvasSize = Dom.size( canvas );
        const event = {
            clientX: canvasOffset.left + Math.floor( canvasSize.width * args.widthFactor ),
            clientY: canvasOffset.top + Math.floor( canvasSize.height * args.heightFactor )
        };

        simulateMouse( canvas, 'mouseenter', event );
        simulateMouse( canvas, 'mousedown', event );
        for ( let i = 0; i < args.dragCount; i++ ) {
            event.clientX += args.dragDx;
            event.clientY += args.dragDy;
            simulateMouse( canvas, "mousemove", event );
        }
        simulateMouse( canvas, 'mouseup', event );
        simulateMouse( canvas, 'mouseleave', event );
    },

    // ----------
    initializeTestDOM: function () {
        const fixture = document.getElementById( "test-fixture" )!;
        fixture.insertAdjacentHTML( "beforeend",
            '<div><div id="example"></div><div id="exampleNavigator"></div></div>' +
            '<div id="wideexample"></div>' +
            '<div id="tallexample"></div>' );
    },

    // ----------
    equalsWithVariance: function (actual, expected, variance) {
        return Math.abs(actual - expected) <= variance;
    },

    // ----------
    assessNumericValue: function (actual, expected, variance, message = "") {
        expect.soft(Util.equalsWithVariance(actual, expected, variance), message + " Actual: " + actual + " Expected: " + expected + " Variance: " + variance).toBeTruthy();
    },

    // ----------
    assertPointsEquals: function (actualPoint, expectedPoint, precision, message) {
        Util.assessNumericValue(actualPoint.x, expectedPoint.x, precision, message + " x: ");
        Util.assessNumericValue(actualPoint.y, expectedPoint.y, precision, message + " y: ");
    },

    // ----------
    assertRectangleEquals: function (actualRect, expectedRect, precision, message) {
        Util.assessNumericValue(actualRect.x, expectedRect.x, precision, message + " x: ");
        Util.assessNumericValue(actualRect.y, expectedRect.y, precision, message + " y: ");
        Util.assessNumericValue(actualRect.width, expectedRect.width, precision, message + " width: ");
        Util.assessNumericValue(actualRect.height, expectedRect.height, precision, message + " height: ");
        Util.assessNumericValue(actualRect.degrees, expectedRect.degrees, precision, message + " degrees: ");
    },

    // ----------
    // Fails the running test if done() is not called within `time` ms; the
    // test awaits `finished`, which settles either way.
    timeWatcher: function ( time?: number ) {
        const { promise, resolve } = Promise.withResolvers<void>();
        time = time || 2000;
        let finished = false;

        setTimeout( function () {
            if ( !finished ) {
                finished = true;
                expect.soft(false, 'finishes in ' + time + 'ms').toBeTruthy();
                resolve();
            }
        }, time );

        return {
            finished: promise,
            done: function () {
                if ( !finished ) {
                    finished = true;
                    resolve();
                }
            }
        };
    },

    // ----------
    spyOnce: function(obj, functionName, callback) {
        const original = obj[functionName];
        obj[functionName] = function() {
            obj[functionName] = original;
            let result = callback.apply(this, arguments);
            if (result === undefined) {
                result = original.apply(this, arguments);
            }
            return result;
        };
    },

    // ----------
    testDeprecation: function(obj0, member0, obj1?, member1?) {
        let called = false;
        let errored = false;

        if (obj1 && member1) {
            this.spyOnce(obj1, member1, function() {
                called = true;
                return false;
            });
        } else {
            called = true;
        }

        this.spyOnce(OpenSeadragon.console, 'error', function(message) {
            if (/deprecated/.test(message)) {
                errored = true;
            }
        });

        obj0[member0]();
        expect.soft(called, 'called through for ' + member0).toBe(true);
        expect.soft(errored, 'errored for ' + member0).toBe(true);
    },
};

/*
Test console log capture

1. Only the OpenSeadragon.console logger is touched
2. All log messages are stored in window.testLog in arrays keyed on the logger name (e.g. log,
warning, error, etc.) as JSON-serialized strings to simplify comparisons
3. The captured log arrays have a custom contains() method for ease of testing
4. testLog.reset() will clear all of the message arrays, intended for use in test setup routines
*/
/** One captured console channel: JSON-serialized argument lists, plus contains(). */
export type CapturedLog = string[] & { contains(needle: string): boolean };

const logLevels = ["log", "debug", "info", "warn", "error"] as const;
type LogLevel = typeof logLevels[number];

function createCapturedLog(): CapturedLog {
    const log = [] as unknown as CapturedLog;
    log.contains = function ( needle ) {
        for ( let i = 0; i < this.length; i++ ) {
            if ( this[i] == needle ) {
                return true;
            }
        }
        return false;
    };
    return log;
}

export const testLog = {
    log: createCapturedLog(),
    debug: createCapturedLog(),
    info: createCapturedLog(),
    warn: createCapturedLog(),
    error: createCapturedLog(),
    reset: function () {
        for ( const level of logLevels ) {
            testLog[level].length = 0;
        }
    }
};

// OSD has circular references, if a console log tries to serialize
// certain object, remove these references from a clone (do not delete prop
// on the original object).
// NOTE: this does not work if someone replaces the original class with
// a mock object! Try to mock functions only, or ensure mock objects
// do not hold circular references.
const circularOSDReferences: Record<string, string | string[]> = {
    'Tile': 'tiledImage',
    'CacheRecord': ['_tRef', '_tiles'],
    'World': 'viewer',
    'DrawerBase': ['viewer', 'viewport'],
    'CanvasDrawer': ['viewer', 'viewport'],
    'WebGLDrawer': ['viewer', 'viewport'],
    'TiledImage': ['viewer', '_drawer'],
};
const osdClasses = OpenSeadragon as unknown as Record<string, abstract new (...args: never[]) => unknown>;
const osdCircularStructureReplacer = function (key: string, value: unknown) {
    for (const ClassType in circularOSDReferences) {
        if (value instanceof osdClasses[ClassType]) {
            const instance: Record<string, unknown> = {};
            Object.assign(instance, value);

            let circProps = circularOSDReferences[ClassType];
            if (!Array.isArray(circProps)) circProps = [circProps];
            for (const prop of circProps) {
                instance[prop] = '__circular_reference__';
            }
            return instance;
        }
    }
    return value;
};

export const testConsole = {} as Record<LogLevel, (...args: unknown[]) => void> & {
    assert(condition: unknown, message: string): void;
};
for ( const level of logLevels ) {
    const log = testLog[level];
    testConsole[level] = function ( ...args: unknown[] ) {
        log.push( JSON.stringify( args, osdCircularStructureReplacer ) ); // Store as JSON to avoid tedious array-equality tests
    };
}

testConsole.assert = function(condition, message) {
    if (condition) {
        testConsole.error(message);
    }
};

OpenSeadragon.console = testConsole;

OpenSeadragon.getBuiltInDrawersForTest = function() {
    const drawers: string[] = [];
    for (const property in OpenSeadragon) {
        const drawer = (OpenSeadragon as unknown as Record<string, { prototype?: unknown }>)[ property ],
            proto = drawer.prototype as OpenSeadragon.DrawerBase | undefined;
        if( proto &&
            proto instanceof OpenSeadragon.DrawerBase &&
            OpenSeadragon.isFunction( proto.getType )){
            drawers.push(proto.getType.call( drawer ));
        }
    }
    return drawers;
};

OpenSeadragon.Viewer.prototype.waitForFinishedJobsForTest = function () {
    let finish: () => void;
    setInterval(() => {
        if (this.imageLoader.jobsInProgress < 1) {
            finish();
        }
    }, 50);
    return new OpenSeadragon.Promise<void>((resolve) => finish = resolve);
};

window.Util = Util;
window.testLog = testLog;
window.testConsole = testConsole;
