import { afterEach, beforeEach, describe, test } from "vitest";
/* global Util, testLog */

describe('TileSourceCollection', function() {
    beforeEach(function () {
        testLog.reset();
    });

    afterEach(function () {
    });

    // ----------
    test('deprecation', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();
        Util.testDeprecation(OpenSeadragon, 'TileSourceCollection');
        done();
        await finished;
    });

});
