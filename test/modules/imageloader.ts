import { Dom } from "../helpers/dom";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
/* global $, testLog */

describe('ImageLoader', function() {
    let viewer;
    const baseOptions = {
            id:            'example',
            prefixUrl:     '/build/openseadragon/images/',
            springStiffness: 100 // Faster animation = faster tests
        };

    beforeEach(function () {
        Dom.appendTo('<div id="example"></div>', "#test-fixture");

        testLog.reset();
    });

    afterEach(function () {
        if (viewer){
            viewer.destroy();
        }

        viewer = null;
    });

    // ----------

    test('Default timeout', function() {
        const expected = OpenSeadragon.DEFAULT_SETTINGS.timeout;
        const options = OpenSeadragon.extend(true, baseOptions, {
                imageLoaderLimit: 1
            });
        const viewer = OpenSeadragon(options);
        const imageLoader = viewer.imageLoader;

        let message = 'ImageLoader timeout should be set to the default value of ' + expected + ' when none is specified';
        let actual = imageLoader.timeout;
        expect(actual, message).toBe(expected);

        // Manually seize the ImageLoader
        imageLoader.jobsInProgress = imageLoader.jobLimit;
        imageLoader.addJob({
            src: 'test',
            source: MockSeadragon.getTileSource(),
            loadWithAjax: false,
            crossOriginPolicy: 'test',
            ajaxWithCredentials: false,
            abort: function() {}
        });

        message = 'ImageJob should inherit the ImageLoader timeout value';
        actual = imageLoader.jobQueue.shift().timeout;
        expect(actual, message).toBe(expected);
    });

    // ----------

    test('Configure timeout', function() {
        const expected = 123456;
        const options = OpenSeadragon.extend(true, baseOptions, {
                imageLoaderLimit: 1,
                timeout: expected
            }),
            viewer = OpenSeadragon(options),
            imageLoader = viewer.imageLoader;

        let message = 'ImageLoader timeout should be configurable';
        let actual = imageLoader.timeout;
        expect(actual, message).toBe(expected);

        imageLoader.jobsInProgress = imageLoader.jobLimit;
        imageLoader.addJob({
            src: 'test',
            source: MockSeadragon.getTileSource(),
            loadWithAjax: false,
            crossOriginPolicy: 'test',
            ajaxWithCredentials: false,
            abort: function() {}
        });

        message = 'ImageJob should inherit the ImageLoader timeout value';
        actual = imageLoader.jobQueue.shift().timeout;
        expect(actual, message).toBe(expected);
    });

    // ----------

    test('Timing out a job aborts the underlying request', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        let abortedJob = null;
        // Never call finish/fail, so the only way out is the timeout.
        source.downloadTileStart = function() {};
        source.downloadTileAbort = function(context) {
            abortedJob = context;
        };

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, { timeout: 20 }));

        viewer.imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function(data, errorMsg) {
                expect.soft(errorMsg, 'Timed out job reports an error.').toBeTruthy();
                // Without this the XHR (or Image) keeps holding a connection slot until the server gives up.
                expect.soft(abortedJob, 'Timing out calls downloadTileAbort on the tile source.').toBeTruthy();
                done();
            }
        });
        await finished;
    });

    // ----------

    test('Retrying a failed batched job does not corrupt jobsInProgress', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // Batching is opt-in per tile source, and retries are off by default; the double-decrement only shows
        // up when both are on.
        const source = MockSeadragon.getTileSource();
        source.batchEnabled = function() { return true; };
        source.batchCompatible = function() { return true; };
        source.batchMaxJobs = function() { return 1; };
        source.batchTimeout = function() { return 0; };
        source.downloadTileStart = function(context) {
            context.fail('always fails', null);
        };
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            tileRetryMax: 1,
            tileRetryDelay: 1
        }));
        const imageLoader = viewer.imageLoader;

        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function(data, errorMsg, request, dataType, tries) {
                // The counter is incremented once, for the parent BatchImageJob. A failed child must not
                // decrement it as well, or jobsInProgress drifts negative and jobLimit stops gating.
                expect.soft(imageLoader.jobsInProgress >= 0, 'jobsInProgress stays non-negative, was ' + imageLoader.jobsInProgress).toBeTruthy();
                // The child fails once as part of the batch and once as a standalone retry; the retry is only
                // reported if the batch's finish/fail wrappers were removed when the job left the batch.
                if (tries > 1) {
                    expect.soft(tries, 'The retry of a batched child reports back.').toBe(2);
                    done();
                }
            }
        });
        await finished;
    });

    // ----------

    test('A batch job timing out fails and retries its children', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // The batch never completes its children, so the batch timeout is the only way out. A timed out
        // batch must still report the failure to each child (tile-load-failed, retries), not just release
        // the tiles through their abort callbacks.
        const source = MockSeadragon.getTileSource();
        source.batchEnabled = function() { return true; };
        source.batchCompatible = function() { return true; };
        source.batchMaxJobs = function() { return 1; };
        source.batchTimeout = function() { return 0; };
        source.downloadTileBatchStart = function() {};
        source.downloadTileBatchAbort = function() {};
        source.downloadTileStart = function(context) {
            context.fail('retry also fails', null);
        };
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            timeout: 20,
            tileRetryMax: 1,
            tileRetryDelay: 1
        }));
        const imageLoader = viewer.imageLoader;
        let calls = 0;

        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function(data, errorMsg, request, dataType, tries) {
                calls++;
                expect.soft(errorMsg, 'Child of a timed out batch reports an error.').toBeTruthy();
                if (calls === 1) {
                    expect.soft(tries, 'The batch timeout completes the child once.').toBe(1);
                } else {
                    expect.soft(tries, 'The child of a timed out batch is retried.').toBe(2);
                    // The slot is accounted for the parent batch and for the standalone retry, exactly once
                    // each; a second parent callback would push this negative.
                    expect.soft(imageLoader.jobsInProgress >= 0, 'jobsInProgress stays non-negative, was ' + imageLoader.jobsInProgress).toBeTruthy();
                    done();
                }
            }
        });
        await finished;
    });

    // ----------

    test('Clearing the loader releases staged batch jobs', function() {
        const source = MockSeadragon.getTileSource();
        source.batchEnabled = function() { return true; };
        source.batchCompatible = function() { return true; };
        // Large enough that the bucket is still waiting when we clear it.
        source.batchMaxJobs = function() { return 100; };
        source.batchTimeout = function() { return 10000; };

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions));
        const imageLoader = viewer.imageLoader;

        let released = false;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            // This is the callback TiledImage uses to reset tile.loading.
            abort: function() { released = true; },
            callback: function() {}
        });

        expect(imageLoader._batchBuckets.length, 'Job was staged into a batch bucket.').toBe(1);

        imageLoader.clear();

        // Dropping the bucket without aborting leaves tile.loading === true forever, so the tile is never
        // re-selected for download.
        expect(released, 'Clearing the loader aborts jobs still staged for batching.').toBeTruthy();
        expect(imageLoader._batchBuckets.length, 'Batch buckets are dropped.').toBe(0);
    });

    // ----------

    test('Clearing the loader releases queued, unstarted batch jobs', function() {
        const source = MockSeadragon.getTileSource();
        source.batchEnabled = function() { return true; };
        source.batchCompatible = function() { return true; };
        // Flush immediately, so the batch job goes straight to the (already full) job queue.
        source.batchMaxJobs = function() { return 1; };
        source.batchTimeout = function() { return 0; };

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, { imageLoaderLimit: 1 }));
        const imageLoader = viewer.imageLoader;

        // Manually seize the loader so the flushed batch cannot start.
        imageLoader.jobsInProgress = imageLoader.jobLimit;

        let released = false;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            // This is the callback TiledImage uses to reset tile.loading.
            abort: function() { released = true; },
            callback: function() {}
        });

        expect(imageLoader.jobQueue.length, 'The batch job is waiting in the queue.').toBe(1);

        imageLoader.clear();

        // A batch job only gets its abort in start(), so before this it was dropped without releasing its
        // children and their tiles stayed "loading" forever - never re-selected for download.
        expect(released, 'Clearing the loader releases the children of a queued batch job.').toBeTruthy();
        expect(imageLoader.jobQueue.length, 'The queue is emptied.').toBe(0);
    });

    // ----------

    test('Completing a batch job starts the next waiting job', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        source.batchEnabled = function() { return true; };
        source.batchCompatible = function() { return true; };
        source.batchMaxJobs = function() { return 1; };
        source.batchTimeout = function() { return 0; };
        source.downloadTileBatchStart = function(context) {
            // Fail the child, which parks it in failedTiles while the parent still holds the only slot.
            context.jobs[0].fail('always fails', null);
        };
        source.downloadTileStart = function(context) {
            context.finish({}, null, 'image');
        };
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            imageLoaderLimit: 1,
            tileRetryMax: 1,
            tileRetryDelay: 1
        }));
        const imageLoader = viewer.imageLoader;

        let tries = 0;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function(data, errorMsg, request, dataType, jobTries) {
                tries = jobTries;
                if (tries > 1) {
                    // Only completeJob() used to start waiting work. A batch frees its slot in
                    // completeBatchJob(), so retries queued by its children were stranded permanently.
                    expect.soft(true, 'The retry runs once the batch releases its slot.').toBeTruthy();
                    expect.soft(imageLoader.jobsInProgress >= 0, 'jobsInProgress stays non-negative, was ' + imageLoader.jobsInProgress).toBeTruthy();
                    done();
                }
            }
        });
        await finished;
    });

    // ----------

    test('Retrying a job completes it once per attempt', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        let aborts = 0;
        // Never finish/fail, so every attempt can only end in the timeout.
        source.downloadTileStart = function() {};
        source.downloadTileAbort = function() { aborts++; };

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            timeout: 10,
            tileRetryMax: 2,
            tileRetryDelay: 1
        }));
        const imageLoader = viewer.imageLoader;

        let callbacks = 0, lastTries = 0, releases = 0;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            // This is the callback TiledImage uses to reset tile.loading.
            abort: function() { releases++; },
            callback: function(data, errorMsg, request, dataType, jobTries) {
                callbacks++;
                lastTries = jobTries;
            }
        });

        // 3 attempts (the first plus tileRetryMax retries), each timing out after 10ms and waiting 1ms.
        setTimeout(function() {
            // start() used to re-read this.abort, so attempt 2 wrapped attempt 1's closure and attempt 3
            // wrapped them both: one timeout then called fail() once per attempt already made, giving
            // 1 + 2 + 3 = 6 callbacks and leaving jobsInProgress at -3.
            expect.soft(callbacks, 'One completion per attempt.').toBe(3);
            expect.soft(lastTries, 'The job stops after tileRetryMax retries.').toBe(3);
            expect.soft(aborts, 'The tile source is told to abort once per attempt.').toBe(3);
            expect.soft(releases, 'The tile is released once per attempt.').toBe(3);
            expect.soft(imageLoader.jobsInProgress, 'Every reserved slot is given back exactly once, was ' + imageLoader.jobsInProgress).toBe(0);
            expect.soft(imageLoader.failedTiles.length, 'The job is not queued for retry twice.').toBe(0);
            done();
        }, 300);
        await finished;
    });

    // ----------

    test('A tile source reporting a failure twice completes the job once', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        source.downloadTileStart = function(context) {
            context.fail('first report', null);
            // An aborted XHR fires its error handler from inside downloadTileAbort(), so a source can
            // report the same failure a second time.
            context.fail('second report', null);
        };
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, { tileRetryMax: 1, tileRetryDelay: 1 }));
        const imageLoader = viewer.imageLoader;

        let callbacks = 0;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function() { callbacks++; }
        });

        setTimeout(function() {
            // 2 attempts (the first plus tileRetryMax), one completion each.
            expect.soft(callbacks, 'The duplicate report is ignored.').toBe(2);
            expect.soft(imageLoader.jobsInProgress, 'jobsInProgress is balanced, was ' + imageLoader.jobsInProgress).toBe(0);
            done();
        }, 100);
        await finished;
    });

    // ----------

    // Fails one plain job so it lands in failedTiles and _pumpQueue schedules its retry. All of that is
    // synchronous, because downloadTileStart fails immediately.
    function failOneJob(options, onCallback?) {
        const source = MockSeadragon.getTileSource();
        const calls = { aborts: 0, callbacks: 0 };
        source.downloadTileStart = function(context) {
            context.fail('always fails', null);
        };
        source.downloadTileAbort = function() {
            calls.aborts++;
        };

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, options));
        const imageLoader = viewer.imageLoader;

        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function(data, errorMsg, request, dataType, jobTries) {
                calls.callbacks++;
                if (onCallback) {
                    onCallback(jobTries);
                }
            }
        });

        expect.soft(imageLoader._retryTimers.length, 'The failed tile has a retry scheduled.').toBe(1);
        expect.soft(imageLoader.failedTiles.length, 'It was already taken out of failedTiles.').toBe(0);
        return { imageLoader: imageLoader, calls: calls };
    }

    // ----------

    test('Per-frame clear keeps pending tile retries', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const fixture = failOneJob({ tileRetryMax: 1, tileRetryDelay: 1 }, function(jobTries) {
            if (jobTries > 1) {
                expect.soft(true, 'The retry still ran after a per-frame clear.').toBeTruthy();
                done();
            }
        });

        // drawWorld() calls this on every frame the wanted tile set changes. A failed tile is marked
        // tile.exists = false, and tile selection skips such tiles, so the retry queue is its only way
        // back - dropping it here would leave the tile blank until TiledImage#reset().
        fixture.imageLoader.clear();

        expect(fixture.imageLoader._retryTimers.length, 'The pending retry survives clear().').toBe(1);
        await finished;
    });

    // ----------

    test('Teardown clear cancels pending tile retries', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        // Long enough that the retry is certainly still pending when we clear.
        const fixture = failOneJob({ tileRetryMax: 1, tileRetryDelay: 10000 });
        const imageLoader = fixture.imageLoader;
        const slotsBefore = imageLoader.jobsInProgress;

        imageLoader.clear(true);

        expect(imageLoader._retryTimers.length, 'The pending retry timer is cancelled.').toBe(0);
        expect(imageLoader.failedTiles.length, 'Tiles waiting for a retry are dropped.').toBe(0);
        expect(imageLoader.jobsInProgress, 'The slot the retry had reserved is given back exactly once.').toBe(slotsBefore - 1);
        // Aborting would route the job through fail() -> completeJob(), which re-queues it and decrements
        // jobsInProgress for a job that was never counted as in progress.
        expect(fixture.calls.aborts, 'Dropped retries are not aborted.').toBe(0);

        const callbacksBefore = fixture.calls.callbacks;
        setTimeout(function() {
            expect.soft(fixture.calls.callbacks, 'The cancelled retry never runs.').toBe(callbacksBefore);
            done();
        }, 50);
        await finished;
    });

    // ----------

    test('Teardown stops in-flight jobs from queueing fresh retries', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        // Never finish/fail, so the attempt is still in flight when we tear down and only its timeout
        // completes it - afterwards.
        source.downloadTileStart = function() {};
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            timeout: 20,
            tileRetryMax: 3,
            tileRetryDelay: 5
        }));
        const imageLoader = viewer.imageLoader;

        let callbacks = 0;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function() { callbacks++; }
        });

        expect(imageLoader._retryTimers.length, 'The attempt is in flight, not waiting to retry.').toBe(0);

        // Cancelling the pending timers is not enough on its own: a job that is already running lands
        // later and used to queue a brand new retry, so the loader kept working after close().
        imageLoader.clear(true);

        setTimeout(function() {
            expect.soft(callbacks, 'The in-flight attempt completes exactly once and stops there.').toBe(1);
            expect.soft(imageLoader._retryTimers.length, 'No retry is scheduled after teardown.').toBe(0);
            expect.soft(imageLoader.failedTiles.length, 'The torn-down job is not queued for retry.').toBe(0);
            expect.soft(imageLoader.jobsInProgress, 'jobsInProgress settles at zero, was ' + imageLoader.jobsInProgress).toBe(0);
            done();
        }, 200);
        await finished;
    });

    // ----------

    test('Retries still work for jobs added after a teardown', async function() {
        const { promise: finished, resolve: done } = Promise.withResolvers<void>();

        const source = MockSeadragon.getTileSource();
        source.downloadTileStart = function(context) {
            context.fail('always fails', null);
        };
        source.downloadTileAbort = function() {};

        viewer = OpenSeadragon(OpenSeadragon.extend(true, {}, baseOptions, {
            tileRetryMax: 1,
            tileRetryDelay: 1
        }));
        const imageLoader = viewer.imageLoader;

        // A viewer can be reopened on the same loader, so the generation bump must not disable retries
        // for everything queued afterwards.
        imageLoader.clear(true);

        let callbacks = 0;
        imageLoader.addJob({
            src: 'test',
            source: source,
            loadWithAjax: false,
            crossOriginPolicy: false,
            ajaxWithCredentials: false,
            abort: function() {},
            callback: function() { callbacks++; }
        });

        setTimeout(function() {
            expect.soft(callbacks, 'The new job is retried tileRetryMax times.').toBe(2);
            expect.soft(imageLoader.jobsInProgress, 'jobsInProgress is balanced, was ' + imageLoader.jobsInProgress).toBe(0);
            done();
        }, 100);
        await finished;
    });

    // ----------

    test('Closing the viewer cancels pending tile retries', function() {
        const fixture = failOneJob({ tileRetryMax: 1, tileRetryDelay: 10000 });
        const imageLoader = fixture.imageLoader;

        // close() tears down the world the retry would load into, so it must pass the teardown flag.
        viewer.close();

        expect(imageLoader._retryTimers.length, 'close() cancels pending retry timers.').toBe(0);
        expect(imageLoader.failedTiles.length, 'close() drops tiles waiting for a retry.').toBe(0);
    });

    // ----------

    test('keeps the ES5 runtime shape legacy code and plugins rely on', function() {
        const cases: Array<[string, Function, string[]]> = [
            ['ImageJob', OpenSeadragon.ImageJob, ['fail', 'finish', 'prepareForBatch', 'start']],
            ['BatchImageJob', OpenSeadragon.BatchImageJob, ['_complete', 'abort', 'fail', 'finish', 'start']],
            ['ImageLoader', OpenSeadragon.ImageLoader,
                ['_flushBatchBucket', '_stageJobForBatching', 'addJob', 'canAcceptNewJob', 'clear']],
        ];
        for (const [name, Ctor, methods] of cases) {
            expect(typeof Ctor, name + ' is a constructor function').toBe('function');
            expect(Object.keys(Ctor.prototype).sort(), name + ' methods are own enumerable prototype members')
                .toStrictEqual(methods);
            expect(Ctor.prototype.constructor, name + ' prototype.constructor').toBe(Ctor);
        }

        // Called without new, the way $.Base.apply(this, args) subclasses do.
        const job = {} as Record<string, unknown>;
        expect(() => (OpenSeadragon.ImageJob as Function).apply(job, [{ src: 'a', timeout: 5 }]), 'ImageJob callable without new').not.toThrow();
        expect(job.src, 'ImageJob fields set through apply').toBe('a');
        expect(job.timeout, 'options override the default timeout').toBe(5);
        expect(job.tries, 'tries starts at 0').toBe(0);

        const loader = {} as Record<string, unknown>;
        expect(() => (OpenSeadragon.ImageLoader as Function).apply(loader, [{ jobLimit: 3 }]), 'ImageLoader callable without new').not.toThrow();
        expect(loader.jobLimit, 'ImageLoader options applied').toBe(3);
        expect(loader.tileRetryMax, 'tileRetryMax defaults to DEFAULT_SETTINGS').toBe(OpenSeadragon.DEFAULT_SETTINGS.tileRetryMax);
        expect(loader.tileRetryDelay, 'tileRetryDelay defaults to DEFAULT_SETTINGS').toBe(OpenSeadragon.DEFAULT_SETTINGS.tileRetryDelay);
    });

});
