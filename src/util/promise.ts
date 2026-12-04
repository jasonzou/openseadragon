/*
 * OpenSeadragon
 *
 * Copyright (C) 2009 CodePlex Foundation
 * Copyright (C) 2010-2025 OpenSeadragon contributors
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are
 * met:
 *
 * - Redistributions of source code must retain the above copyright notice,
 *   this list of conditions and the following disclaimer.
 *
 * - Redistributions in binary form must reproduce the above copyright
 *   notice, this list of conditions and the following disclaimer in the
 *   documentation and/or other materials provided with the distribution.
 *
 * - Neither the name of CodePlex Foundation nor the names of its
 *   contributors may be used to endorse or promote products derived from
 *   this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
 * "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
 * LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
 * A PARTICULAR PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL THE COPYRIGHT
 * OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
 * SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
 * TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
 * PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
 * LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
 * NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * Portions of this source file taken from jQuery:
 *
 * Copyright 2011 John Resig
 *
 * Permission is hereby granted, free of charge, to any person obtaining
 * a copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to
 * the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 * OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 * WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

/*
 * Portions of this source file taken from mattsnider.com:
 *
 * Copyright (c) 2006-2013 Matt Snider
 *
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense,
 * and/or sell copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 * OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
 * IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
 * CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT
 * OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
 * THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */


// The Promise OpenSeadragon uses: window.Promise, or a synchronous stand-in
// where there is none (or async support is turned off).

import $ from "../internal/namespace.js";

/**
 * @template T
 * @typedef {function(): OpenSeadragon.Promise<T>} AsyncNullaryFunction
 * Represents an asynchronous function that takes no arguments and returns a promise of type T.
 */

/**
 * @template T, A
 * @typedef {function(A): OpenSeadragon.Promise<T>} AsyncUnaryFunction
 * Represents an asynchronous function that:
 * @param {A} arg - The single argument of type A.
 * @returns {OpenSeadragon.Promise<T>} A promise that resolves to a value of type T.
 */

/**
 * @template T, A, B
 * @typedef {function(A, B): OpenSeadragon.Promise<T>} AsyncBinaryFunction
 * Represents an asynchronous function that:
 * @param {A} arg1 - The first argument of type A.
 * @param {B} arg2 - The second argument of type B.
 * @returns {OpenSeadragon.Promise<T>} A promise that resolves to a value of type T.
 */

/**
 * A synchronous stand-in for Promise: handlers run at once, in order.
 * @private
 * @internal
 */
export class SyncPromise {
    _error: boolean;
    __value: unknown;

    constructor( handler: ( resolve: ( value?: unknown ) => void, reject: ( error?: unknown ) => void ) => void ) {
        this._error = false;
        this.__value = undefined;

        try {
            handler(
                (value) => this._adopt(value, false),
                (error) => this._adopt(error, true)
            );
        } catch (e) {
            this._adopt(e, true);
        }
    }

    /**
     * Unwrap all nested promises and take over both the value and the rejected state: a handler
     * returning a rejected promise has to reject the chain, as it does natively.
     * @private
     */
    _adopt( value: unknown, isError: boolean ): void {
        while (value instanceof ($.Promise as unknown as typeof SyncPromise)) {
            isError = isError || value._error;
            value = value.__value;
        }
        this.__value = value;
        this._error = !!isError;
    }

    then( handler: ( value: unknown ) => unknown ): this {
        if (!this._error) {
            try {
                this._adopt(handler(this._value), false);
            } catch (e) {
                this._adopt(e, true);
            }
        }
        return this;
    }

    catch( handler: ( error: unknown ) => unknown ): this {
        if (this._error) {
            try {
                this._adopt(handler(this._value), false);
            } catch (e) {
                this._adopt(e, true);
            }
        }
        return this;
    }

    finally( handler: () => unknown ): this {
        // Runs whichever way the chain went, and passes the outcome through untouched: only a throw
        // from the handler, or a rejected promise it returns, replaces it - as natively. A fulfilled
        // result is discarded.
        try {
            const result = handler();
            if (result instanceof ($.Promise as unknown as typeof SyncPromise) && result._error) {
                this._adopt(result, true);
            }
        } catch (e) {
            this._adopt(e, true);
        }
        return this;
    }

    get _value(): unknown {
        return this.__value;
    }
    set _value( val: unknown ) {
        this._adopt(val, this._error);
    }

    static resolve( value?: unknown ): SyncPromise {
        return new this((resolve) => resolve(value));
    }

    static reject( error?: unknown ): SyncPromise {
        return new this((_, reject) => reject(error));
    }

    static all( functions: Array<() => unknown> ): SyncPromise {
        return new this((resolve) => {
            // no async support, just execute them
            return resolve(functions.map(fn => fn()));
        });
    }

    static race( functions: Array<() => unknown> ): SyncPromise {
        if (functions.length < 1) {
            return this.resolve();
        }
        // no async support, just execute the first
        return new this((resolve) => {
            return resolve(functions[0]());
        });
    }
}

/**
 * Promise proxy in OpenSeadragon, enables $.supportsAsync feature.
 * This proxy is also necessary because OperaMini does not implement Promises (checks fail).
 * @member {PromiseConstructor} Promise
 * @memberof OpenSeadragon
 * @type {PromiseConstructor}
 * @internal
 */
export function selectPromise( w: { Promise?: PromiseConstructor }, supportsAsync: boolean ): PromiseConstructor {
    return w["Promise"] && supportsAsync ? w["Promise"] : SyncPromise as unknown as PromiseConstructor;
}
